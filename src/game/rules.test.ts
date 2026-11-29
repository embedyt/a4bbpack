import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIM_ACCEL_MAX,
  AIM_ACCEL_MIN,
  APP_VERSION,
  CAMERA_SENS_MAX,
  CAMERA_SENS_MIN,
  DEFAULT_HUD_LAYOUT,
  DEFAULT_LOADOUT,
  MOBILE_CAMERA_SENS_ADS,
  MOBILE_CAMERA_SENS_HIP,
  SANDBOX_DUMMY_SPAWNS,
  TARGET_HUNT_ENEMY_SPAWNS,
  TARGET_HUNT_PRIORITY_COUNT,
  TARGET_HUNT_RESUPPLY_SPOTS,
  advanceDestructibleHealth,
  calculateHitDamage,
  chooseEnemyAction,
  clampAimAcceleration,
  clampCameraSensitivity,
  cloneDefaultHudLayout,
  computeAimAssistAdjustment,
  computeAudioVariation,
  computeCorridorGuidance,
  computeEndlessWaveConfig,
  computeEnemyShotParams,
  computeExtractionGuidance,
  computeKnockbackImpulse,
  computeTargetGuidance,
  computeTouchAimLookDelta,
  computeWeaponStats,
  decodeHudLayout,
  encodeHudLayout,
  generateEndlessWaveSpawns,
  getGraphicsConfig,
  resolveCircleAABB,
  resolveTargetHuntZone,
  shouldAlertTargetHuntEnemy,
  stepHudInertiaSpring,
} from './rules';
import {
  SUPPORTED_LANGUAGES,
  detectSystemLocaleLanguage,
  getTranslations,
  mapLocaleTagToLanguage,
  normalizeLanguageCode,
} from './i18n';

test('computeWeaponStats reflects muzzle suppression, laser hipfire, and optic zoom', () => {
  const suppressedHolo = computeWeaponStats({
    ...DEFAULT_LOADOUT,
    muzzle: 'suppressor',
    optic: 'holo',
    underbarrel: 'laser',
  });

  const brakedIron = computeWeaponStats({
    ...DEFAULT_LOADOUT,
    muzzle: 'brake',
    optic: 'iron',
    underbarrel: 'vertical_grip',
  });

  assert.equal(suppressedHolo.suppressed, true);
  assert.ok(suppressedHolo.soundDb < brakedIron.soundDb - 30);
  assert.ok(suppressedHolo.muzzleFlashScale < 0.3);
  assert.ok(suppressedHolo.hasLaser);
  assert.ok(suppressedHolo.hipSpread < brakedIron.hipSpread);
  assert.ok(suppressedHolo.adsFov < brakedIron.adsFov);
  assert.ok(brakedIron.damage > suppressedHolo.damage);
});

test('getGraphicsConfig enforces simplified physics and thermal caps on mobile eco', () => {
  const ecoMobile = getGraphicsConfig('auto', true, false, 3);
  assert.equal(ecoMobile.resolvedTier, 'eco');
  assert.equal(ecoMobile.shadowsEnabled, false);
  assert.equal(ecoMobile.simplifiedPhysics, true);
  assert.equal(ecoMobile.bodycamPostFx, true);
  assert.ok(ecoMobile.pixelRatio <= 1.25);

  const softGl = getGraphicsConfig('ultra', false, true, 2);
  assert.equal(softGl.pixelRatio, 1);
  assert.equal(softGl.shadowsEnabled, false);
  assert.equal(softGl.bodycamPostFx, false);
});

test('advanceDestructibleHealth transitions intact -> damaged -> destroyed cleanly', () => {
  const hit1 = advanceDestructibleHealth(100, 100, 40);
  assert.equal(hit1.stage, 'intact');
  assert.equal(hit1.justDestroyed, false);

  const hit2 = advanceDestructibleHealth(hit1.hp, 100, 20);
  assert.equal(hit2.stage, 'damaged');
  assert.equal(hit2.justDestroyed, false);

  const hit3 = advanceDestructibleHealth(hit2.hp, 100, 50);
  assert.equal(hit3.stage, 'destroyed');
  assert.equal(hit3.hp, 0);
  assert.equal(hit3.justDestroyed, true);
});

test('calculateHitDamage applies 2.5x-3x headshot multiplier and distance falloff', () => {
  const closeBody = calculateHitDamage(34, 8, false, 1);
  const closeHead = calculateHitDamage(34, 8, true, 1);
  const farBody = calculateHitDamage(34, 30, false, 1);

  assert.equal(closeBody, 34);
  assert.ok(closeHead >= closeBody * 2.5 && closeHead <= closeBody * 3.0);
  assert.ok(farBody < closeBody);
});

test('chooseEnemyAction diverges between flanker, heavy, and rifleman policies', () => {
  const flankerAction = chooseEnemyAction({
    archetype: 'flanker',
    distanceToPlayer: 12,
    hasLineOfSight: false,
    telegraphTimer: 0,
    cooldownTimer: 1,
    hasAttackToken: false,
    hpRatio: 1,
  });
  const heavyAction = chooseEnemyAction({
    archetype: 'heavy',
    distanceToPlayer: 12,
    hasLineOfSight: false,
    telegraphTimer: 0,
    cooldownTimer: 1,
    hasAttackToken: false,
    hpRatio: 1,
  });
  const injuredRifleman = chooseEnemyAction({
    archetype: 'rifleman',
    distanceToPlayer: 8,
    hasLineOfSight: true,
    telegraphTimer: 0,
    cooldownTimer: 1,
    hasAttackToken: false,
    hpRatio: 0.25,
  });

  assert.equal(flankerAction, 'flank');
  assert.equal(heavyAction, 'advance');
  assert.equal(injuredRifleman, 'hold_cover');
});

test('resolveCircleAABB pushes player smoothly out of cover blocks', () => {
  const res = resolveCircleAABB(0.9, 0.2, 0.4, {
    minX: -1,
    maxX: 1,
    minZ: -1,
    maxZ: 1,
  });
  assert.equal(res.collided, true);
  assert.ok(res.x >= 1.39);
});

test('computeAimAssistAdjustment gently pulls toward nearest target and dampens swipe sensitivity', () => {
  const assist = computeAimAssistAdjustment({
    candidates: [
      { id: 1, yawOffsetRad: 0.05, pitchOffsetRad: -0.02, distance: 10 },
      { id: 2, yawOffsetRad: 0.25, pitchOffsetRad: 0.1, distance: 8 },
    ],
    maxAssistAngleRad: 0.14,
    ads: true,
    activelyAiming: true,
    dt: 0.016,
  });

  assert.equal(assist.lockedTargetId, 1);
  assert.ok(assist.lookSensitivityScale < 0.85);
  assert.ok(assist.yawDeltaRad > 0 && assist.yawDeltaRad < 0.05);
  assert.ok(assist.pitchDeltaRad < 0 && assist.pitchDeltaRad > -0.02);

  const outOfCone = computeAimAssistAdjustment({
    candidates: [{ id: 2, yawOffsetRad: 0.3, pitchOffsetRad: 0.1, distance: 8 }],
    maxAssistAngleRad: 0.14,
    ads: true,
    activelyAiming: true,
    dt: 0.016,
  });
  assert.equal(outOfCone.lockedTargetId, null);
  assert.equal(outOfCone.lookSensitivityScale, 1);
  assert.equal(outOfCone.yawDeltaRad, 0);
});

test('computeKnockbackImpulse pushes enemy in shot direction and tilts backward on frontal hit', () => {
  // Enemy facing +Z (yaw = 0), shot travels -Z (into their chest)
  const frontShot = computeKnockbackImpulse({
    hitDirX: 0,
    hitDirZ: -1,
    enemyFacingYaw: 0,
    damage: 45,
    isHeadshot: true,
    isExplosion: false,
  });

  assert.equal(frontShot.fallSign, -1);
  assert.ok(frontShot.vz < -3.0);

  // Shot from behind (+Z) pitches enemy forward (+1)
  const backShot = computeKnockbackImpulse({
    hitDirX: 0,
    hitDirZ: 1,
    enemyFacingYaw: 0,
    damage: 45,
    isHeadshot: false,
    isExplosion: false,
  });
  assert.equal(backShot.fallSign, 1);
  assert.ok(backShot.vz > 2.5);
});

test('stepHudInertiaSpring smoothly follows target and clamps safely within viewport margin', () => {
  const state = { x: 0, y: 0, vx: 0, vy: 0, rollDeg: 0, vRoll: 0 };
  for (let i = 0; i < 20; i++) {
    stepHudInertiaSpring(state, 10, -8, 1.8, 0.016);
  }
  assert.ok(state.x > 4 && state.x <= 14);
  assert.ok(state.y < -3 && state.y >= -11);
  assert.ok(state.rollDeg > 0.5 && state.rollDeg <= 2.4);
});

test('computeEnemyShotParams makes bots easier and miss more frequently on phone controls', () => {
  const desktopParams = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: false,
    playerMovingSpeed: 0,
    playerLeaning: false,
    touchEnabled: false,
  });

  const touchStanding = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: false,
    playerMovingSpeed: 0,
    playerLeaning: false,
    touchEnabled: true,
  });

  const touchMovingCrouched = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: true,
    playerMovingSpeed: 3.5,
    playerLeaning: true,
    touchEnabled: true,
  });

  assert.ok(touchStanding.hitChance < desktopParams.hitChance * 0.7);
  assert.ok(touchStanding.damage < desktopParams.damage);
  assert.ok(touchStanding.cooldownSec > desktopParams.cooldownSec);
  assert.ok(touchStanding.telegraphSec > desktopParams.telegraphSec);
  assert.ok(touchMovingCrouched.hitChance < touchStanding.hitChance);
});

test('computeAudioVariation produces distinct randomized playback speed and tonality across shots', () => {
  let seed = 1;
  const rngLow = () => 0.12;
  const rngHigh = () => {
    seed = (seed * 16807) % 2147483647;
    return 0.88;
  };

  const v1 = computeAudioVariation('shot', rngLow);
  const v2 = computeAudioVariation('shot', rngHigh);

  assert.notEqual(v1.playbackRate, v2.playbackRate);
  assert.notEqual(v1.detuneCents, v2.detuneCents);
  assert.notEqual(v1.filterFreqMult, v2.filterFreqMult);
  assert.notEqual(v1.tailSpeedMult, v2.tailSpeedMult);
  assert.ok(v1.playbackRate >= 0.85 && v2.playbackRate <= 1.15);
  assert.ok(Math.abs(v2.detuneCents - v1.detuneCents) > 100);
});

test('computeKnockbackImpulse applies stronger velocity and headSnap on headshots', () => {
  const bodyShot = computeKnockbackImpulse({
    hitDirX: 0,
    hitDirZ: -1,
    enemyFacingYaw: 0,
    damage: 34,
    isHeadshot: false,
    isExplosion: false,
  });
  const headShot = computeKnockbackImpulse({
    hitDirX: 0,
    hitDirZ: -1,
    enemyFacingYaw: 0,
    damage: 100,
    isHeadshot: true,
    isExplosion: false,
  });

  assert.ok(Math.abs(headShot.vz) > Math.abs(bodyShot.vz) * 1.4);
  assert.ok(Math.abs(headShot.headSnap) > Math.abs(bodyShot.headSnap) * 2.5);
});

test('computeExtractionGuidance computes distance, bearing, and extraction zone entry', () => {
  const far = computeExtractionGuidance(0, 0, 0, 0, -23.6);
  assert.equal(far.inZone, false);
  assert.equal(far.distanceM, 24);
  assert.ok(Math.abs(far.bearingRad) < 0.05);

  const beforeThreshold = computeExtractionGuidance(0, -22.0, 0, 0, -23.6);
  assert.equal(beforeThreshold.inZone, false);

  const onThreshold = computeExtractionGuidance(0.4, -22.65, 0, 0, -23.6);
  assert.equal(onThreshold.inZone, true);

  const inside = computeExtractionGuidance(0.4, -23.2, 0, 0, -23.6);
  assert.equal(inside.inZone, true);
});

test('mobile camera sensitivity is ~1.6x faster and clampCameraSensitivity enforces bounds', () => {
  assert.ok(MOBILE_CAMERA_SENS_HIP >= 0.0058 && MOBILE_CAMERA_SENS_HIP <= 0.0064);
  assert.ok(MOBILE_CAMERA_SENS_ADS >= 0.0033 && MOBILE_CAMERA_SENS_ADS <= 0.0038);
  assert.equal(clampCameraSensitivity(0.1), CAMERA_SENS_MIN);
  assert.equal(clampCameraSensitivity(5.0), CAMERA_SENS_MAX);
  assert.equal(clampCameraSensitivity(Number.NaN), 1.0);
  assert.equal(clampCameraSensitivity(1.35), 1.35);
});

test('endless mode sectors stay within 4-7 hostiles while durability, speed, and enemy threat scale', () => {
  const w1 = computeEndlessWaveConfig(1);
  const w5 = computeEndlessWaveConfig(5);
  const w10 = computeEndlessWaveConfig(10);
  assert.equal(w1.enemyCount, 4);
  assert.ok(w5.enemyCount > w1.enemyCount && w5.enemyCount <= 7);
  assert.equal(w10.enemyCount, 7);
  assert.ok(w5.hpMultiplier > w1.hpMultiplier);
  assert.ok(w5.speedMultiplier > w1.speedMultiplier);
  assert.ok(w5.heavyCount > w1.heavyCount);

  for (let sector = 1; sector <= 12; sector++) {
    const cfg = computeEndlessWaveConfig(sector);
    assert.ok(cfg.enemyCount >= 4 && cfg.enemyCount <= 7);
    assert.equal(cfg.heavyCount + cfg.flankerCount + cfg.riflemanCount, cfg.enemyCount);
  }

  const spawns = generateEndlessWaveSpawns(4, 0, 18.5, () => 0.5);
  assert.equal(spawns.length, computeEndlessWaveConfig(4).enemyCount);
  for (const s of spawns) {
    assert.ok(Math.hypot(s.x - 0, s.z - 18.5) >= 9.0);
  }

  const wave1Shot = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: false,
    playerMovingSpeed: 0,
    playerLeaning: false,
    touchEnabled: false,
    wave: 1,
    endless: true,
  });
  const wave5Shot = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: false,
    playerMovingSpeed: 0,
    playerLeaning: false,
    touchEnabled: false,
    wave: 5,
    endless: true,
  });
  assert.ok(wave5Shot.hitChance > wave1Shot.hitChance);
  assert.ok(wave5Shot.damage > wave1Shot.damage);
  assert.ok(wave5Shot.telegraphSec < wave1Shot.telegraphSec);
});

test('sandbox dummy spawns cover CQB, flanker, armored shield, and long range targets', () => {
  assert.ok(SANDBOX_DUMMY_SPAWNS.length >= 4);
  const archetypes = new Set(SANDBOX_DUMMY_SPAWNS.map((d) => d.archetype));
  assert.ok(archetypes.has('rifleman'));
  assert.ok(archetypes.has('flanker'));
  assert.ok(archetypes.has('heavy'));
});

test('computeCorridorGuidance transitions from arena guidance to airlock corridor and next-sector doorway', () => {
  const inArena = computeCorridorGuidance(0, 5, 0);
  assert.equal(inArena.inCorridor, false);
  assert.equal(inArena.inNextSectorZone, false);
  assert.ok(inArena.distanceM >= 28);

  const inCorridor = computeCorridorGuidance(0, -26.0, 0);
  assert.equal(inCorridor.inCorridor, true);
  assert.equal(inCorridor.inNextSectorZone, false);
  assert.ok(inCorridor.distanceM <= 5);

  const atNextDoor = computeCorridorGuidance(0.2, -29.8, 0);
  assert.equal(atNextDoor.inCorridor, true);
  assert.equal(atNextDoor.inNextSectorZone, true);
});

test('encodeHudLayout / decodeHudLayout XOR+Base64 round-trips cleanly and rejects invalid or plain JSON input', () => {
  const custom = cloneDefaultHudLayout();
  custom.fireButton = { xPct: 78.5, yPct: 71.2, scale: 1.65, opacity: 0.45 };
  custom.moveJoystick = { xPct: 18.0, yPct: 80.5, scale: 0.85, opacity: 0.75 };
  custom.utilityBar = { xPct: 52.0, yPct: 12.5, scale: 1.25, opacity: 0.3 };
  custom.inspectButton = { xPct: 88.5, yPct: 44.0, scale: 1.15, opacity: 0.9 };

  const encoded = encodeHudLayout(custom);
  assert.ok(encoded.startsWith('AX4HUD:'));
  assert.equal(encoded.includes('fireButton'), false);
  assert.equal(encoded.includes('{'), false);

  const decoded = decodeHudLayout(encoded);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.deepEqual(decoded.layout.fireButton, custom.fireButton);
    assert.deepEqual(decoded.layout.moveJoystick, custom.moveJoystick);
    assert.deepEqual(decoded.layout.utilityBar, custom.utilityBar);
    assert.deepEqual(decoded.layout.inspectButton, custom.inspectButton);
    assert.deepEqual(decoded.layout.pauseButton, DEFAULT_HUD_LAYOUT.pauseButton);
  }

  // Reject plain JSON, malformed prefixes, and tampered payloads
  assert.equal(decodeHudLayout(JSON.stringify(custom)).ok, false);
  assert.equal(decodeHudLayout('AX4HUD:!!!badbase64!!!').ok, false);
  const tampered = encoded.slice(0, -3) + (encoded.endsWith('AAA') ? 'BBB' : 'AAA');
  assert.equal(decodeHudLayout(tampered).ok, false);
});

test('computeTouchAimLookDelta preserves 1:1 slow precision while accelerating fast flick swipes', () => {
  assert.equal(clampAimAcceleration(-1), AIM_ACCEL_MIN);
  assert.equal(clampAimAcceleration(5), AIM_ACCEL_MAX);

  // Slow precise micro-aim (~100 px/s) stays 1.0x even with high acceleration
  const slowSwipe = computeTouchAimLookDelta({
    dx: 1.6,
    dy: 0,
    dtSec: 0.016,
    baseSens: MOBILE_CAMERA_SENS_HIP,
    userSensitivity: 1.0,
    aimSensitivityScale: 1.0,
    aimAcceleration: 1.5,
  });
  assert.equal(slowSwipe.multiplier, 1);

  // Fast flick swipe (~1875 px/s) scales up noticeably when aimAcceleration > 0
  const fastFlick = computeTouchAimLookDelta({
    dx: 30,
    dy: 0,
    dtSec: 0.016,
    baseSens: MOBILE_CAMERA_SENS_HIP,
    userSensitivity: 1.0,
    aimSensitivityScale: 1.0,
    aimAcceleration: 1.5,
  });
  assert.ok(fastFlick.multiplier > 2.2);
  assert.ok(Math.abs(fastFlick.yawDelta) > Math.abs(slowSwipe.yawDelta) * 20);

  // aimAcceleration = 0 remains strictly 1.0x linear regardless of swipe speed
  const linearFlick = computeTouchAimLookDelta({
    dx: 30,
    dy: 0,
    dtSec: 0.016,
    baseSens: MOBILE_CAMERA_SENS_HIP,
    userSensitivity: 1.0,
    aimSensitivityScale: 1.0,
    aimAcceleration: 0,
  });
  assert.equal(linearFlick.multiplier, 1);
});

test('vykhlop heavy bullpup sniper features 5-round mag, integral suppressor, 90 DMG, 1-shot headshot, and 85% stopping power', () => {
  assert.equal(APP_VERSION, 'alpha 0.1.2');

  const suppressedVyk = computeWeaponStats({
    ...DEFAULT_LOADOUT,
    chassis: 'vykhlop',
    muzzle: 'suppressor',
  });
  const brakeVyk = computeWeaponStats({
    ...DEFAULT_LOADOUT,
    chassis: 'vykhlop',
    muzzle: 'brake',
  });
  const mp7Stats = computeWeaponStats({
    ...DEFAULT_LOADOUT,
    chassis: 'mp7',
  });

  assert.equal(suppressedVyk.magSize, 5);
  assert.equal(suppressedVyk.initialReserve, 25);
  assert.equal(suppressedVyk.damage, 90);
  assert.equal(suppressedVyk.suppressed, true);
  assert.equal(suppressedVyk.integralSuppressor, true);
  assert.equal(suppressedVyk.stoppingPowerPct, 85);
  assert.ok(suppressedVyk.stoppingPowerSlowSec >= 1.0 && suppressedVyk.stoppingPowerSlowSec <= 1.5);
  assert.ok(suppressedVyk.stoppingPowerSpeedMult <= 0.35);
  assert.ok(mp7Stats.stoppingPowerPct < 40);
  assert.equal(brakeVyk.damage, suppressedVyk.damage);
  assert.equal(brakeVyk.suppressed, true);
  assert.equal(brakeVyk.soundDb, suppressedVyk.soundDb);

  // Stopping power interrupts flanker sprinting
  const flankerRushing = chooseEnemyAction({
    archetype: 'flanker',
    distanceToPlayer: 14,
    hasLineOfSight: false,
    telegraphTimer: 0,
    cooldownTimer: 1.0,
    hasAttackToken: false,
    hpRatio: 1,
    isStaggered: false,
  });
  const flankerStaggered = chooseEnemyAction({
    archetype: 'flanker',
    distanceToPlayer: 14,
    hasLineOfSight: false,
    telegraphTimer: 0,
    cooldownTimer: 1.0,
    hasAttackToken: false,
    hpRatio: 1,
    isStaggered: true,
  });
  assert.equal(flankerRushing, 'flank');
  assert.equal(flankerStaggered, 'hold_cover');

  const bodyClose = calculateHitDamage(
    suppressedVyk.damage,
    8,
    false,
    1,
    suppressedVyk.minFalloff ?? 0.45
  );
  const bodyFar = calculateHitDamage(
    suppressedVyk.damage,
    28,
    false,
    1,
    suppressedVyk.minFalloff ?? 0.45
  );
  const headFar = calculateHitDamage(
    suppressedVyk.damage,
    28,
    true,
    1,
    suppressedVyk.minFalloff ?? 0.45
  );

  assert.equal(bodyClose, 90);
  assert.ok(bodyFar >= 84 && bodyFar <= 90);
  assert.ok(headFar > 200);
});

test('i18n supports uk, ru, en, pl, de with locale/region auto-detection and complete translation bundles', () => {
  assert.equal(normalizeLanguageCode('uk-UA'), 'uk');
  assert.equal(normalizeLanguageCode('ru-RU'), 'ru');
  assert.equal(normalizeLanguageCode('pl-PL'), 'pl');
  assert.equal(normalizeLanguageCode('de-DE'), 'de');
  assert.equal(normalizeLanguageCode('en-US'), 'en');
  assert.equal(normalizeLanguageCode('fr-FR'), 'en');

  // Region subtag fallback when primary language is unsupported/regional
  assert.equal(mapLocaleTagToLanguage('rue-UA'), 'uk');
  assert.equal(mapLocaleTagToLanguage('szl-PL'), 'pl');
  assert.equal(mapLocaleTagToLanguage('gsw-DE'), 'de');
  assert.equal(mapLocaleTagToLanguage('be-BY'), 'ru');
  assert.equal(mapLocaleTagToLanguage('fr-FR'), null);

  // Ordered candidate locale fallback resolution
  assert.equal(detectSystemLocaleLanguage(['fr-FR', 'uk-UA', 'en-US']), 'uk');
  assert.equal(detectSystemLocaleLanguage(['ja-JP', 'szl-PL']), 'pl');
  assert.equal(detectSystemLocaleLanguage(['es-ES', 'fr-FR']), 'en');

  assert.equal(SUPPORTED_LANGUAGES.length, 5);
  for (const item of SUPPORTED_LANGUAGES) {
    const tr = getTranslations(item.code);
    assert.ok(tr.loader.shaders.length > 0);
    assert.ok(tr.loader.audio.length > 0);
    assert.ok(tr.loader.weaponsLevel.length > 0);
    assert.ok(tr.loader.tacticalHud.length > 0);
    assert.ok(tr.title.modeEndless.length > 0);
    assert.ok(tr.title.modeTargetHunt.length > 0);
    assert.ok(tr.title.deployTargetHunt.length > 0);
    assert.ok(tr.settings.language.length > 0);
    assert.ok(tr.armory.chassis.vykhlopLabel.length > 0);
    assert.ok(tr.armory.damage.length > 0);
    assert.ok(tr.armory.stoppingPower.length > 0);
    assert.ok(tr.armory.magazine.length > 0);
    assert.ok(tr.armory.roundsShort.length > 0);
    assert.ok(tr.armory.powerHigh.length > 0);
    assert.ok(tr.armory.powerMed.length > 0);
    assert.ok(tr.armory.powerLow.length > 0);
    assert.ok(tr.armory.integralMuzzleTag.length > 0);
    assert.ok(tr.hud.fire.length > 0);
    assert.ok(tr.hud.chk.length > 0);
    assert.ok(tr.hud.inspectingMag.length > 0);
    assert.ok(tr.hud.priorityTargets.length > 0);
    assert.ok(tr.hud.zones.outer_yard.length > 0);
    assert.ok(tr.hud.zones.warehouse_wing.length > 0);
    assert.ok(tr.hud.zones.command_block.length > 0);
    assert.ok(tr.hud.zones.extraction_zone.length > 0);
    assert.ok(tr.hudEditor.saveLayout.length > 0);
    assert.ok(tr.hudEditor.controls.inspectButton.length > 0);
    assert.ok(tr.engine.standardStart.length > 0);
    assert.ok(tr.engine.targetHuntStart.length > 0);
    assert.ok(tr.engine.allHvtsEliminated.length > 0);
    assert.ok(tr.status.huntVictoryTitle.length > 0);
  }
});

test('target hunt mission spaces 5 priority targets across multiple zones with mid-route resupply and stealth alert rules', () => {
  assert.equal(TARGET_HUNT_PRIORITY_COUNT, 5);
  const hvts = TARGET_HUNT_ENEMY_SPAWNS.filter((s) => s.isPriorityTarget);
  assert.equal(hvts.length, 5);
  const hvtZones = new Set(hvts.map((h) => h.zoneId));
  assert.ok(hvtZones.has('outer_yard'));
  assert.ok(hvtZones.has('warehouse_wing'));
  assert.ok(hvtZones.has('command_block'));

  assert.ok(TARGET_HUNT_RESUPPLY_SPOTS.some((s) => s.kind === 'medkit'));
  assert.ok(TARGET_HUNT_RESUPPLY_SPOTS.some((s) => s.kind === 'ammo'));

  assert.equal(resolveTargetHuntZone(0, 22), 'outer_yard');
  assert.equal(resolveTargetHuntZone(-22, -4), 'warehouse_wing');
  assert.equal(resolveTargetHuntZone(22, -4), 'command_block');
  assert.equal(resolveTargetHuntZone(0, -34), 'extraction_zone');

  for (const s of TARGET_HUNT_ENEMY_SPAWNS) {
    assert.ok(s.x >= -38 && s.x <= 38, `Spawn x out of street bounds: ${s.x}`);
    assert.ok(s.z >= -30 && s.z <= 34, `Spawn z out of street bounds: ${s.z}`);
  }

  const guidance = computeTargetGuidance(0, 0, 0, 10, -10);
  assert.equal(guidance.distanceM, 14);
  assert.ok(guidance.bearingRad > 0);

  assert.equal(
    shouldAlertTargetHuntEnemy({ alreadyAlerted: false, distanceToPlayer: 32, hasLineOfSight: false }),
    false
  );
  assert.equal(
    shouldAlertTargetHuntEnemy({ alreadyAlerted: false, distanceToPlayer: 20, hasLineOfSight: true }),
    true
  );
  assert.equal(
    shouldAlertTargetHuntEnemy({ alreadyAlerted: false, distanceToPlayer: 12, hasLineOfSight: false }),
    true
  );
  assert.equal(
    shouldAlertTargetHuntEnemy({
      alreadyAlerted: false,
      distanceToPlayer: 22,
      hasLineOfSight: false,
      playerSoundRadiusM: 30,
    }),
    true
  );
  assert.equal(
    shouldAlertTargetHuntEnemy({
      alreadyAlerted: false,
      distanceToPlayer: 22,
      hasLineOfSight: false,
      playerSoundRadiusM: 14,
    }),
    false
  );
});





