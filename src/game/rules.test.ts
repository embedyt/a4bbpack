import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIM_ACCEL_MAX,
  AIM_ACCEL_MIN,
  APP_VERSION,
  CAMERA_SENS_MAX,
  CAMERA_SENS_MIN,
  DECAL_FADE_DURATION_SEC,
  DECAL_LIFETIME_SEC,
  DEFAULT_AUDIO_VOLUMES,
  DEFAULT_HUD_LAYOUT,
  DEFAULT_KEYBINDS,
  DEFAULT_LOADOUT,
  DEFAULT_MATCH_SETUP,
  DEFAULT_PLAYER_PROFILE,
  HUD_CONTROL_IDS,
  MATCH_MAP_ASSETS,
  MAX_SPRINT_BOB_FREQ,
  MOBILE_CAMERA_SENS_ADS,
  MOBILE_CAMERA_SENS_HIP,
  SANDBOX_DUMMY_SPAWNS,
  SANDBOX_STREET_DUMMY_SPAWNS,
  TARGET_HUNT_ENEMY_SPAWNS,
  TARGET_HUNT_PRIORITY_COUNT,
  TARGET_HUNT_RESUPPLY_SPOTS,
  WEAPON_RECOIL_PROFILES,
  advanceDestructibleHealth,
  applyGlassShardBulletImpulse,
  applyGlassShardExplosionImpulse,
  applyMatchDensityToSpawns,
  calculateHitDamage,
  chooseEnemyAction,
  clampAimAcceleration,
  clampAudioVolumes,
  clampCameraSensitivity,
  clampCrosshairConfig,
  clampKeybinds,
  clampMatchSetupConfig,
  clampPlayerProfileStats,
  cloneDefaultHudLayout,
  cloneDefaultKeybinds,
  computeAimAssistAdjustment,
  computeAudioVariation,
  computeCorridorGuidance,
  computeDecalFadeAlpha,
  computeEndlessWaveConfig,
  computeEnemyShotParams,
  computeExtractionGuidance,
  computeHudDragPercent,
  computeKnockbackImpulse,
  computeMatchSupplyMultiplier,
  computeTargetGuidance,
  computeTouchAimLookDelta,
  computeWeaponRecoilStep,
  computeWeaponStats,
  computeWeaponViewModelTransform,
  computeZoomCompensatedViewportRect,
  dampWeaponRecoilState,
  decodeHudLayout,
  encodeHudLayout,
  formatKeyCodeLabel,
  generateEndlessWaveSpawns,
  getDefaultMapForMode,
  getGraphicsConfig,
  GlassShardPhysicsState,
  hasEnemyHeadArmor,
  orientSurfaceNormalTowardRay,
  recordRunToPlayerProfile,
  resolveCircleAABB,
  resolveTargetHuntZone,
  SPRINT_STAMINA_EXHAUST_THRESHOLD,
  SPRINT_STAMINA_RECOVER_THRESHOLD,
  WeaponBobState,
  shouldAlertTargetHuntEnemy,
  stepGlassShardPhysics,
  stepHudInertiaSpring,
  stepSprintStaminaState,
  stepWeaponBobState,
} from './rules';
import {
  SUPPORTED_LANGUAGES,
  detectSystemLocaleLanguage,
  getTranslations,
  mapLocaleTagToLanguage,
  normalizeLanguageCode,
} from './i18n';
import {
  clamp01,
  easeInOutQuad,
  easeOutBack,
  easeOutCubic,
  lerpNumber,
} from './uiTween';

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

test('sandbox dummy spawns cover CQB, flanker, armored shield, and long range targets on both compound and street maps', () => {
  assert.ok(SANDBOX_DUMMY_SPAWNS.length >= 4);
  const archetypes = new Set(SANDBOX_DUMMY_SPAWNS.map((d) => d.archetype));
  assert.ok(archetypes.has('rifleman'));
  assert.ok(archetypes.has('flanker'));
  assert.ok(archetypes.has('heavy'));

  assert.ok(SANDBOX_STREET_DUMMY_SPAWNS.length >= 5);
  const streetArchetypes = new Set(SANDBOX_STREET_DUMMY_SPAWNS.map((d) => d.archetype));
  assert.ok(streetArchetypes.has('rifleman'));
  assert.ok(streetArchetypes.has('flanker'));
  assert.ok(streetArchetypes.has('heavy'));
  for (const d of SANDBOX_STREET_DUMMY_SPAWNS) {
    assert.ok(d.x >= -38 && d.x <= 38);
    assert.ok(d.z >= -30 && d.z <= 36);
  }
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
  custom.adsFireButton = { xPct: 76.5, yPct: 72.0, scale: 1.15, opacity: 0.9 };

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
    assert.deepEqual(decoded.layout.adsFireButton, custom.adsFireButton);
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
  assert.equal(APP_VERSION, 'alpha 0.1.6');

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
    assert.ok(tr.title.mapStreet.length > 0);
    assert.ok(tr.title.mapCompound.length > 0);
    assert.ok(tr.title.play.length > 0);
    assert.ok(tr.title.matchSetupLabel.length > 0);
    assert.ok(tr.title.configureMatch.length > 0);
    assert.ok(tr.matchSetup.title.length > 0);
    assert.ok(tr.matchSetup.startMatch.length > 0);
    assert.ok(tr.matchSetup.backConfirm.length > 0);
    assert.ok(tr.matchSetup.mapCompoundName.length > 0);
    assert.ok(tr.matchSetup.mapStreetName.length > 0);
    assert.ok(tr.matchSetup.mapLockedName.length > 0);
    assert.ok(tr.matchSetup.mapLockedBadge.length > 0);
    assert.ok(tr.matchSetup.diffHardcore.length > 0);
    assert.ok(tr.matchSetup.densityHeavy.length > 0);
    assert.ok(tr.matchSetup.supplyAbundant.length > 0);
    assert.ok(tr.settings.language.length > 0);
    assert.ok(tr.settings.tabGeneral.length > 0);
    assert.ok(tr.settings.tabVideo.length > 0);
    assert.ok(tr.settings.tabControls.length > 0);
    assert.ok(tr.settings.tabAudio.length > 0);
    assert.ok(tr.settings.aimMode.length > 0);
    assert.ok(tr.settings.crouchMode.length > 0);
    assert.ok(tr.settings.crosshairTitle.length > 0);
    assert.ok(tr.settings.editKeybinds.length > 0);
    assert.ok(tr.settings.masterVolume.length > 0);
    assert.ok(tr.settings.sfxVolume.length > 0);
    assert.ok(tr.settings.ambientVolume.length > 0);
    assert.ok(tr.settings.musicVolume.length > 0);
    assert.equal(tr.matchSetup.mapLockedName, tr.matchSetup.mapLockedBadge);
    assert.equal(/депо|subway|zajezdnia|u-bahn/i.test(tr.matchSetup.mapLockedName + tr.matchSetup.mapLockedDesc), false);
    assert.ok(tr.settings.hold.length > 0);
    assert.ok(tr.settings.toggle.length > 0);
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
    assert.ok(tr.hud.adsFire.length > 0);
    assert.ok(tr.hud.ammoLabel.length > 0);
    assert.ok(tr.hud.mapStreet.length > 0);
    assert.ok(tr.hud.priorityTargets.length > 0);
    assert.ok(tr.hud.zones.outer_yard.length > 0);
    assert.ok(tr.hud.zones.warehouse_wing.length > 0);
    assert.ok(tr.hud.zones.command_block.length > 0);
    assert.ok(tr.hud.zones.extraction_zone.length > 0);
    assert.ok(tr.hudEditor.saveLayout.length > 0);
    assert.ok(tr.hudEditor.controls.adsFireButton.length > 0);
    assert.ok(tr.engine.standardStart.length > 0);
    assert.ok(tr.engine.targetHuntStart.length > 0);
    assert.ok(tr.engine.allHvtsEliminated.length > 0);
    assert.ok(tr.engine.sandboxMapStreet.length > 0);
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

test('clampCrosshairConfig, clampAudioVolumes, and clampKeybinds sanitize bounds and defaults cleanly', () => {
  const ch = clampCrosshairConfig({
    style: 'circle',
    size: 99,
    thickness: -2,
    gap: 50,
    opacity: 0.05,
    color: 'not-a-hex',
    centerDot: false,
  });
  assert.equal(ch.style, 'circle');
  assert.equal(ch.size, 18);
  assert.equal(ch.thickness, 1);
  assert.equal(ch.gap, 12);
  assert.equal(ch.opacity, 0.25);
  assert.equal(ch.color, '#f8fafc');
  assert.equal(ch.centerDot, false);

  assert.equal(DEFAULT_AUDIO_VOLUMES.music, 0.5);
  const vol = clampAudioVolumes({ master: 2.5, sfx: -0.4, ambient: 0.65, music: 1.4 });
  assert.equal(vol.master, 1);
  assert.equal(vol.sfx, 0);
  assert.equal(vol.ambient, 0.65);
  assert.equal(vol.music, 1);

  const legacyVol = clampAudioVolumes({ master: 0.9, sfx: 0.8, ambient: 0.7 } as unknown as {
    master: number;
    sfx: number;
    ambient: number;
    music: number;
  });
  assert.equal(legacyVol.music, 0.5);

  const binds = clampKeybinds({ crouch: 'KeyC', forward: '' });
  assert.equal(binds.crouch, 'KeyC');
  assert.equal(binds.forward, cloneDefaultKeybinds().forward);
  assert.equal(formatKeyCodeLabel('ControlLeft'), 'L-CTRL');
  assert.equal(formatKeyCodeLabel('KeyG'), 'G');
});

test('blood and impact decals remain visible for 180s and fade smoothly to zero for cleanup', () => {
  assert.equal(DECAL_LIFETIME_SEC, 180);
  assert.equal(DECAL_FADE_DURATION_SEC, 6);
  assert.equal(computeDecalFadeAlpha(0), 1);
  assert.equal(computeDecalFadeAlpha(173.9), 1);
  assert.equal(computeDecalFadeAlpha(177), 0.5);
  assert.equal(computeDecalFadeAlpha(180), 0);
  assert.equal(computeDecalFadeAlpha(210), 0);

  assert.equal(hasEnemyHeadArmor('heavy', false), true);
  assert.equal(hasEnemyHeadArmor('rifleman', false), true);
  assert.equal(hasEnemyHeadArmor('flanker', false), false);
  assert.equal(hasEnemyHeadArmor('flanker', true), true);
});

test('computeZoomCompensatedViewportRect expands and recenters overlay under WebView 0.9 zoom or scale', () => {
  const native = computeZoomCompensatedViewportRect({
    rectLeft: 0,
    rectTop: 0,
    rectWidth: 1280,
    rectHeight: 720,
    offsetWidth: 1280,
    offsetHeight: 720,
    viewportWidth: 1280,
    viewportHeight: 720,
  });
  assert.equal(native.needsCompensation, false);

  // Simulated 0.9 zoom / centered scale inside APK WebView
  const zoomed = computeZoomCompensatedViewportRect({
    rectLeft: 64,
    rectTop: 36,
    rectWidth: 1152,
    rectHeight: 648,
    offsetWidth: 1280,
    offsetHeight: 720,
    viewportWidth: 1280,
    viewportHeight: 720,
  });
  assert.equal(zoomed.needsCompensation, true);
  assert.ok(zoomed.widthPx >= 1422);
  assert.ok(zoomed.heightPx >= 800);
  assert.ok(zoomed.leftPx < 0);
  assert.ok(zoomed.topPx < 0);

  const oversized = computeZoomCompensatedViewportRect({
    rectLeft: 0,
    rectTop: 0,
    rectWidth: 1422,
    rectHeight: 800,
    offsetWidth: 1280,
    offsetHeight: 720,
    viewportWidth: 1280,
    viewportHeight: 720,
  });
  assert.equal(oversized.needsCompensation, true);
  assert.ok(oversized.widthPx <= 1153);
  assert.ok(oversized.heightPx <= 649);
});

test('computeHudDragPercent tracks pointer deltas accurately to 0-100% edges under 0.9x scale', () => {
  // Container physical bounding rect under 0.9x mobile scaling (e.g. 900x450 rect for 1000x500 logical)
  const scaledWidth = 900;
  const scaledHeight = 450;

  // Moving +450px right in physical screen space equals +50% of 900px width
  const dragToRightEdge = computeHudDragPercent({
    startXPct: 50,
    startYPct: 50,
    startClientX: 450,
    startClientY: 225,
    clientX: 900,
    clientY: 450,
    containerWidth: scaledWidth,
    containerHeight: scaledHeight,
  });
  assert.equal(dragToRightEdge.xPct, 100);
  assert.equal(dragToRightEdge.yPct, 100);

  // Moving past top-left boundary clamps cleanly to 0%
  const dragPastOrigin = computeHudDragPercent({
    startXPct: 20,
    startYPct: 25,
    startClientX: 180,
    startClientY: 112.5,
    clientX: -40,
    clientY: -30,
    containerWidth: scaledWidth,
    containerHeight: scaledHeight,
  });
  assert.equal(dragPastOrigin.xPct, 0);
  assert.equal(dragPastOrigin.yPct, 0);
});

test('uiTween easing curves and lerpNumber behave deterministically across boundaries', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(Number.NaN), 0);

  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);

  assert.equal(easeInOutQuad(0), 0);
  assert.equal(easeInOutQuad(0.5), 0.5);
  assert.equal(easeInOutQuad(1), 1);

  assert.equal(easeOutBack(0), 0);
  assert.equal(easeOutBack(1), 1);
  assert.ok(easeOutBack(0.75) > 1);

  assert.equal(lerpNumber(10, 30, 0.25), 15);
  assert.equal(lerpNumber(10, 30, 1), 30);
});

test('match setup helpers clamp config, scale supply/difficulty/density, and support street endless spawns', () => {
  assert.deepEqual(clampMatchSetupConfig(null), DEFAULT_MATCH_SETUP);
  assert.equal(getDefaultMapForMode('target_hunt'), 'street');
  assert.equal(getDefaultMapForMode('standard'), 'compound');

  const sanitized = clampMatchSetupConfig({
    mode: 'target_hunt',
    difficulty: 'hardcore',
    enemyDensity: 'heavy',
    supplyMode: 'scarce',
    sandboxBots: false,
  });
  assert.equal(sanitized.mode, 'target_hunt');
  assert.equal(sanitized.map, 'street');
  assert.equal(sanitized.difficulty, 'hardcore');
  assert.equal(sanitized.enemyDensity, 'heavy');
  assert.equal(sanitized.supplyMode, 'scarce');
  assert.equal(sanitized.sandboxBots, false);

  assert.equal(computeMatchSupplyMultiplier('scarce'), 0.6);
  assert.equal(computeMatchSupplyMultiplier('standard'), 1.0);
  assert.equal(computeMatchSupplyMultiplier('abundant'), 1.5);

  assert.equal(MATCH_MAP_ASSETS.compound.previewUrl, '/assets/aistudio/night_compound_facfec40.jpg');
  assert.equal(MATCH_MAP_ASSETS.street.previewUrl, '/assets/aistudio/urban_street_774b7dd7.jpg');
  assert.equal(MATCH_MAP_ASSETS.compound.mapCode, 'CMP-01');
  assert.equal(MATCH_MAP_ASSETS.street.mapCode, 'STR-02');

  for (const langCode of ['en', 'uk', 'ru', 'pl', 'de'] as const) {
    const bundle = getTranslations(langCode);
    assert.ok(bundle.title.selectMode.length > 0);
    assert.ok(bundle.title.modeSandbox.length > 0);
    assert.ok(bundle.sidebar.play.length > 0);
    assert.ok(bundle.sidebar.inventory.length > 0);
    assert.ok(bundle.sidebar.profile.length > 0);
    assert.ok(bundle.sidebar.settings.length > 0);
    assert.ok(bundle.profile.title.length > 0);
    assert.ok(bundle.loader.matchLoading.length > 0);
    assert.ok(bundle.armory.actionView3D.length > 0);
    assert.ok(bundle.armory.actionCustomize.length > 0);
    assert.ok(bundle.armory.actionEquip.length > 0);
    assert.ok(bundle.armory.actionProperties.length > 0);
    assert.ok(bundle.hud.jump.length > 0);
    assert.ok(bundle.hudEditor.controls.jumpButton.length > 0);
    assert.ok(bundle.settings.keyActions.jump.length > 0);
  }
  assert.equal(getTranslations('uk').title.modeSandbox, 'Полігон');
  assert.equal(getTranslations('en').title.modeSandbox, 'Shooting Range');

  const lightSpawns = applyMatchDensityToSpawns(TARGET_HUNT_ENEMY_SPAWNS, 'light');
  const heavySpawns = applyMatchDensityToSpawns(TARGET_HUNT_ENEMY_SPAWNS, 'heavy');
  assert.ok(lightSpawns.length < TARGET_HUNT_ENEMY_SPAWNS.length);
  assert.equal(lightSpawns.filter((s) => s.isPriorityTarget).length, TARGET_HUNT_PRIORITY_COUNT);
  assert.ok(heavySpawns.length > TARGET_HUNT_ENEMY_SPAWNS.length);

  const tacticalShot = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: false,
    playerMovingSpeed: 0,
    playerLeaning: false,
    touchEnabled: false,
    difficulty: 'tactical',
  });
  const hardcoreShot = computeEnemyShotParams({
    archetype: 'rifleman',
    distance: 10,
    playerCrouching: false,
    playerMovingSpeed: 0,
    playerLeaning: false,
    touchEnabled: false,
    difficulty: 'hardcore',
  });
  assert.ok(hardcoreShot.hitChance > tacticalShot.hitChance);
  assert.ok(hardcoreShot.damage > tacticalShot.damage);
  assert.ok(hardcoreShot.telegraphSec < tacticalShot.telegraphSec);

  const streetEndlessLight = generateEndlessWaveSpawns(2, 0, 22, () => 0.5, 'street', 'light');
  const streetEndlessHeavy = generateEndlessWaveSpawns(2, 0, 22, () => 0.5, 'street', 'heavy');
  assert.ok(streetEndlessHeavy.length > streetEndlessLight.length);
  for (const s of streetEndlessHeavy) {
    assert.ok(s.x >= -38 && s.x <= 38);
    assert.ok(s.z >= -30 && s.z <= 36);
  }
});

test('jump button HUD layout, keybind default, weapon recoil curves, and player profile persistence work accurately', () => {
  assert.ok(HUD_CONTROL_IDS.includes('jumpButton'));
  assert.equal(HUD_CONTROL_IDS.length, 12);
  assert.equal(DEFAULT_KEYBINDS.jump, 'Space');

  // Current 12-item layout encodes and decodes round-trip cleanly
  const defaultCode = encodeHudLayout(cloneDefaultHudLayout());
  const decodedCurrent = decodeHudLayout(defaultCode);
  assert.equal(decodedCurrent.ok, true);
  if (decodedCurrent.ok) {
    assert.equal(decodedCurrent.layout.jumpButton.xPct, DEFAULT_HUD_LAYOUT.jumpButton.xPct);
  }

  // Legacy 11-item share code still imports cleanly with default jumpButton
  const rows11 = HUD_CONTROL_IDS.slice(0, 11).map((id) => {
    const cfg = DEFAULT_HUD_LAYOUT[id];
    return [
      Math.round(cfg.xPct * 10),
      Math.round(cfg.yPct * 10),
      Math.round(cfg.scale * 100),
      Math.round(cfg.opacity * 100),
    ];
  });
  const encoder = new TextEncoder();
  const dataBytes = encoder.encode(JSON.stringify(rows11));
  let checksum = 0x811c9dc5;
  for (let i = 0; i < dataBytes.length; i++) {
    checksum ^= dataBytes[i];
    checksum = Math.imul(checksum, 0x01000193) >>> 0;
  }
  const payloadBytes = encoder.encode(JSON.stringify({ v: 1, d: rows11, s: checksum >>> 0 }));
  const key = 'AXON4_TACTICAL_HUD_V1_XOR_93';
  let bin = '';
  for (let i = 0; i < payloadBytes.length; i++) {
    bin += String.fromCharCode(payloadBytes[i] ^ key.charCodeAt(i % key.length));
  }
  const legacyCode = `AX4HUD:${btoa(bin)}`;
  const decodedLegacy = decodeHudLayout(legacyCode);
  assert.equal(decodedLegacy.ok, true);
  if (decodedLegacy.ok) {
    assert.equal(decodedLegacy.layout.jumpButton.xPct, DEFAULT_HUD_LAYOUT.jumpButton.xPct);
  }

  // Weapon-specific recoil curves
  assert.ok(WEAPON_RECOIL_PROFILES.vykhlop.pitchBase > WEAPON_RECOIL_PROFILES.mk18.pitchBase);
  assert.ok(WEAPON_RECOIL_PROFILES.mk18.pitchBase > WEAPON_RECOIL_PROFILES.mp7.pitchBase);

  const mp7HipShot1 = computeWeaponRecoilStep({
    chassis: 'mp7',
    muzzle: 'suppressor',
    underbarrel: 'angled_grip',
    ads: false,
    crouching: false,
    burstIndex: 0,
    jitterSample: 0.5,
  });
  const mk18HipShot1 = computeWeaponRecoilStep({
    chassis: 'mk18',
    muzzle: 'suppressor',
    underbarrel: 'angled_grip',
    ads: false,
    crouching: false,
    burstIndex: 0,
    jitterSample: 0.5,
  });
  const mk18BurstShot = computeWeaponRecoilStep({
    chassis: 'mk18',
    muzzle: 'suppressor',
    underbarrel: 'angled_grip',
    ads: false,
    crouching: false,
    burstIndex: 5,
    jitterSample: 0.5,
  });
  const mk18AdsGripCrouch = computeWeaponRecoilStep({
    chassis: 'mk18',
    muzzle: 'brake',
    underbarrel: 'vertical_grip',
    ads: true,
    crouching: true,
    burstIndex: 0,
    jitterSample: 0.5,
  });

  assert.ok(mk18HipShot1.pitchKickRad > mp7HipShot1.pitchKickRad);
  assert.ok(mk18BurstShot.pitchKickRad > mk18HipShot1.pitchKickRad);
  assert.ok(mk18BurstShot.uiBloomPx > mk18HipShot1.uiBloomPx);
  assert.ok(mk18AdsGripCrouch.pitchKickRad < mk18HipShot1.pitchKickRad);
  assert.ok(mk18AdsGripCrouch.uiBloomPx < mk18HipShot1.uiBloomPx);

  // Player Profile accumulation
  const baseProfile = clampPlayerProfileStats(null);
  assert.equal(baseProfile.playerName, DEFAULT_PLAYER_PROFILE.playerName);
  assert.equal(baseProfile.playerId, 0);

  const updatedProfile = recordRunToPlayerProfile(baseProfile, {
    gameMode: 'standard',
    victory: true,
    score: 2450,
    bestScore: 2450,
    timeSec: 95,
    hostilesNeutralized: 13,
    hostilesTotal: 13,
    coverDestroyed: 4,
    accuracyPct: 64,
    headshots: 7,
    shotsFired: 50,
    shotsHit: 32,
    waveReached: 1,
    wavesCleared: 1,
  });
  assert.equal(updatedProfile.matchesPlayed, 1);
  assert.equal(updatedProfile.victories, 1);
  assert.equal(updatedProfile.eliminations, 13);
  assert.equal(updatedProfile.headshots, 7);
  assert.equal(updatedProfile.shotsFired, 50);
  assert.equal(updatedProfile.shotsHit, 32);
  assert.equal(updatedProfile.bestScore, 2450);
});

test('dampWeaponRecoilState settles residual post-fire weapon shake quickly when walking and snaps cleanly to zero', () => {
  const stationary = dampWeaponRecoilState({
    recoilPitch: 0.04,
    recoilYaw: 0.015,
    recoilKickImpulse: 0.9,
    recoilRollImpulse: 0.02,
    recoilFovPunch: 1.2,
    pitchRecoverRate: 8.2,
    yawRecoverRate: 8.0,
    wantsFire: false,
    timeSinceLastShotSec: 0.16,
    horizSpeed: 0,
    dt: 0.05,
  });

  const walkingAfterFire = dampWeaponRecoilState({
    recoilPitch: 0.04,
    recoilYaw: 0.015,
    recoilKickImpulse: 0.9,
    recoilRollImpulse: 0.02,
    recoilFovPunch: 1.2,
    pitchRecoverRate: 8.2,
    yawRecoverRate: 8.0,
    wantsFire: false,
    timeSinceLastShotSec: 0.16,
    horizSpeed: 3.6,
    dt: 0.05,
  });

  assert.ok(walkingAfterFire.recoilPitch < stationary.recoilPitch);
  assert.ok(walkingAfterFire.recoilYaw < stationary.recoilYaw);
  assert.ok(walkingAfterFire.recoilKickImpulse < stationary.recoilKickImpulse);
  assert.ok(Math.abs(walkingAfterFire.recoilRollImpulse) < Math.abs(stationary.recoilRollImpulse));
  assert.ok(walkingAfterFire.recoilFovPunch < stationary.recoilFovPunch);

  const settled = dampWeaponRecoilState({
    recoilPitch: 0.0002,
    recoilYaw: -0.0002,
    recoilKickImpulse: 0.004,
    recoilRollImpulse: -0.0004,
    recoilFovPunch: 0.008,
    pitchRecoverRate: 8.2,
    yawRecoverRate: 8.0,
    wantsFire: false,
    timeSinceLastShotSec: 0.25,
    horizSpeed: 3.6,
    dt: 0.016,
  });

  assert.equal(settled.recoilPitch, 0);
  assert.equal(settled.recoilYaw, 0);
  assert.equal(settled.recoilKickImpulse, 0);
  assert.equal(settled.recoilRollImpulse, 0);
  assert.equal(settled.recoilFovPunch, 0);
});

test('stepWeaponBobState accumulates phase monotonically without jumping on sprint toggle and caps frequency', () => {
  const bob: WeaponBobState = {
    bobPhase: 0,
    currentBobFreq: 0,
    currentBobAmp: 0,
    sprintBlend: 0,
  };

  let prevPhase = 0;
  // Simulate rapid Shift sprint spamming while moving
  for (let i = 0; i < 40; i++) {
    const sprinting = i % 2 === 0;
    const speed = sprinting ? 6.4 : 4.2;
    stepWeaponBobState(bob, {
      horizSpeed: speed,
      isGrounded: true,
      sprinting,
      reloading: false,
      ads: false,
      dt: 0.016,
    });
    const phaseStep = bob.bobPhase - prevPhase;
    assert.ok(phaseStep >= 0, 'bobPhase must accumulate smoothly forward');
    assert.ok(phaseStep <= MAX_SPRINT_BOB_FREQ * 0.016 + 1e-6, 'phase step bounded by max frequency');
    assert.ok(bob.currentBobFreq <= MAX_SPRINT_BOB_FREQ + 1e-6, 'frequency capped at tactical sprint limit');
    assert.ok(bob.sprintBlend >= 0 && bob.sprintBlend <= 1);
    prevPhase = bob.bobPhase;
  }

  // Sustained sprint also caps frequency cleanly
  for (let i = 0; i < 80; i++) {
    stepWeaponBobState(bob, {
      horizSpeed: 9.0,
      isGrounded: true,
      sprinting: true,
      reloading: false,
      ads: false,
      dt: 0.016,
    });
  }
  assert.ok(bob.currentBobFreq <= MAX_SPRINT_BOB_FREQ + 1e-6);
  assert.ok(bob.sprintBlend > 0.98);
});

test('stepGlassShardPhysics falls to ground, settles flat without mid-air hang, and reacts to gunfire impulse', () => {
  const shard: GlassShardPhysicsState = {
    x: 0,
    y: 1.8,
    z: 0,
    vx: 1.2,
    vy: 0.4,
    vz: -2.5,
    rx: 0.2,
    ry: 1.1,
    rz: 0.35,
    vrx: 3.2,
    vry: 2.1,
    vrz: -1.8,
    bounces: 0,
    settled: false,
    halfThick: 0.016,
    ageSec: 0,
    lifeSec: 30,
  };

  const sidewalkY = 0.07;
  // Simulate 2.5 seconds of gravity, bounce, and ground friction until settled
  for (let i = 0; i < 160; i++) {
    const step = stepGlassShardPhysics(shard, sidewalkY, 0.016);
    assert.equal(step.expired, false);
  }

  assert.equal(shard.settled, true);
  assert.ok(Math.abs(shard.y - (sidewalkY + 0.018)) < 1e-4, 'shard rests flush on sidewalk elevation');
  assert.ok(Math.abs(Math.abs(shard.rx) - Math.PI * 0.5) < 1e-4, 'shard lies flat broadside on floor');
  assert.equal(shard.rz, 0);

  const settledX = shard.x;
  const settledZ = shard.z;

  // Shooting the settled shard on the floor wakes it and pushes/slides it along shot vector
  applyGlassShardBulletImpulse(shard, {
    dirX: 1,
    dirZ: 0.5,
    impulseSpeed: 6.0,
    popVy: 1.3,
    spinVrx: 4.0,
    spinVry: 8.5,
    spinVrz: -3.0,
  });

  assert.equal(shard.settled, false);
  assert.ok(shard.vx > 0 && shard.vz > 0 && shard.vy >= 1.3);

  for (let i = 0; i < 140; i++) {
    stepGlassShardPhysics(shard, sidewalkY, 0.016);
  }

  assert.equal(shard.settled, true);
  assert.ok(shard.x > settledX + 0.3, 'shard slid noticeably along floor after gunfire');
  assert.ok(shard.z > settledZ + 0.15);
  assert.ok(Math.abs(shard.y - (sidewalkY + 0.018)) < 1e-4);

  // Expiry fades and removes shard past lifeSec
  shard.ageSec = 29.6;
  const fading = stepGlassShardPhysics(shard, sidewalkY, 0.1);
  assert.equal(fading.expired, false);
  assert.ok(fading.scale > 0 && fading.scale < 1);

  shard.ageSec = 30.0;
  const expired = stepGlassShardPhysics(shard, sidewalkY, 0.016);
  assert.equal(expired.expired, true);
  assert.equal(expired.scale, 0);
});

test('orientSurfaceNormalTowardRay flips backfacing surface normals to face incoming ray', () => {
  const flipped = orientSurfaceNormalTowardRay(0, 0, -1, 0, 0, -1);
  assert.deepEqual(flipped, { x: 0, y: 0, z: 1 });

  const kept = orientSurfaceNormalTowardRay(0, 0, 1, 0, 0, -1);
  assert.deepEqual(kept, { x: 0, y: 0, z: 1 });
});

test('applyGlassShardExplosionImpulse launches nearby grounded shards radially while ignoring out-of-range shards', () => {
  const nearShard: GlassShardPhysicsState = {
    x: 2.0,
    y: 0.018,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: Math.PI * 0.5,
    ry: 0.3,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    bounces: 2,
    settled: true,
    halfThick: 0.016,
    ageSec: 5.0,
    lifeSec: 30,
  };
  const farShard: GlassShardPhysicsState = {
    ...nearShard,
    x: 15.0,
    z: 15.0,
  };

  const nearHit = applyGlassShardExplosionImpulse(nearShard, {
    centerX: 0,
    centerZ: 0,
    blastRadius: 7.4,
    speedJitter: 0.5,
    liftJitter: 0.5,
    spinSampleX: 0.9,
    spinSampleY: 0.1,
    spinSampleZ: 0.8,
  });
  const farHit = applyGlassShardExplosionImpulse(farShard, {
    centerX: 0,
    centerZ: 0,
    blastRadius: 7.4,
  });

  assert.equal(nearHit, true);
  assert.equal(nearShard.settled, false);
  assert.ok(nearShard.vx > 4.0, 'near shard launched outward along +X from explosion center');
  assert.ok(nearShard.vy > 1.5, 'near shard lifted upward into the air');
  assert.ok(Math.abs(nearShard.vry) > 1.0, 'near shard receives angular spin');

  assert.equal(farHit, false);
  assert.equal(farShard.settled, true);
  assert.equal(farShard.vx, 0);
  assert.equal(farShard.vy, 0);
});

test('dampWeaponRecoilState decays monotonically without spikes while toggling Shift mid-stride', () => {
  let state = {
    recoilPitch: 0.06,
    recoilYaw: 0.02,
    recoilKickImpulse: 1.0,
    recoilRollImpulse: 0.03,
    recoilFovPunch: 1.5,
  };

  for (let i = 0; i < 30; i++) {
    const prevPitch = state.recoilPitch;
    const prevKick = state.recoilKickImpulse;
    state = dampWeaponRecoilState({
      ...state,
      pitchRecoverRate: 10.6,
      yawRecoverRate: 10.0,
      wantsFire: false,
      timeSinceLastShotSec: 0.05 + i * 0.016,
      horizSpeed: i % 2 === 0 ? 6.4 : 4.2,
      dt: 0.016,
    });
    assert.ok(state.recoilPitch <= prevPitch);
    assert.ok(state.recoilKickImpulse <= prevKick);
  }
  assert.ok(state.recoilPitch < 0.005);
});

test('stepSprintStaminaState prevents 20Hz sprint chattering around exhaustion threshold when holding Shift', () => {
  let stamina = 8.0;
  let staminaExhausted = false;
  let transitions = 0;
  let prevSprinting = true;

  // Hold Shift continuously for 1.5s across the 5.0 exhaustion threshold
  for (let i = 0; i < 90; i++) {
    const res = stepSprintStaminaState({
      stamina,
      staminaExhausted,
      sprintRequested: true,
      isGrounded: true,
      dt: 0.016,
    });
    if (i > 0 && res.sprinting !== prevSprinting) {
      transitions++;
    }
    stamina = res.stamina;
    staminaExhausted = res.staminaExhausted;
    prevSprinting = res.sprinting;
  }

  // Must transition cleanly once (sprint -> walk -> eventually recover), never oscillate repeatedly around 5
  assert.ok(transitions <= 2, `Expected <= 2 state transitions during sustained Shift hold, got ${transitions}`);
  assert.ok(SPRINT_STAMINA_RECOVER_THRESHOLD > SPRINT_STAMINA_EXHAUST_THRESHOLD);
});

test('computeWeaponViewModelTransform stays smooth without snapping or overshooting when spamming Shift mid-stride', () => {
  const bob: WeaponBobState = {
    bobPhase: 0,
    currentBobFreq: 5.8,
    currentBobAmp: 1.0,
    sprintBlend: 0,
    sprintVel: 0,
  };

  let adsBlend = 0.7;
  let recoilPitch = 0.04;
  let recoilKickImpulse = 0.6;
  let recoilRollImpulse = 0.015;
  let prevXf = computeWeaponViewModelTransform({
    adsOffsetX: 0,
    adsOffsetY: -0.08,
    adsOffsetZ: -0.24,
    adsBlend,
    reloading: false,
    reloadProgress: 0,
    bobState: bob,
    camYawVel: 0.4,
    camPitchVel: -0.2,
    recoilPitch,
    recoilKickImpulse,
    recoilRollImpulse,
  });

  for (let i = 0; i < 60; i++) {
    const sprinting = i % 2 === 0;
    const speed = sprinting ? 6.4 : 4.2;
    adsBlend += (0 - adsBlend) * (1 - Math.exp(-12 * 0.016));
    const damped = dampWeaponRecoilState({
      recoilPitch,
      recoilYaw: 0,
      recoilKickImpulse,
      recoilRollImpulse,
      recoilFovPunch: 0,
      pitchRecoverRate: 10.6,
      yawRecoverRate: 10.0,
      wantsFire: false,
      timeSinceLastShotSec: 0.1 + i * 0.016,
      horizSpeed: speed,
      dt: 0.016,
    });
    recoilPitch = damped.recoilPitch;
    recoilKickImpulse = damped.recoilKickImpulse;
    recoilRollImpulse = damped.recoilRollImpulse;

    stepWeaponBobState(bob, {
      horizSpeed: speed,
      isGrounded: true,
      sprinting,
      reloading: false,
      ads: false,
      adsBlend,
      dt: 0.016,
    });

    assert.ok(bob.sprintBlend >= 0 && bob.sprintBlend <= 1, 'critically-damped sprintBlend stays in [0, 1]');

    const xf = computeWeaponViewModelTransform({
      adsOffsetX: 0,
      adsOffsetY: -0.08,
      adsOffsetZ: -0.24,
      adsBlend,
      reloading: false,
      reloadProgress: 0,
      bobState: bob,
      camYawVel: 0.4,
      camPitchVel: -0.2,
      recoilPitch,
      recoilKickImpulse,
      recoilRollImpulse,
    });

    // Per-frame deltas stay tightly bounded with zero abrupt snap
    assert.ok(Math.abs(xf.x - prevXf.x) < 0.025, `x delta too large: ${Math.abs(xf.x - prevXf.x)}`);
    assert.ok(Math.abs(xf.y - prevXf.y) < 0.015, `y delta too large: ${Math.abs(xf.y - prevXf.y)}`);
    assert.ok(Math.abs(xf.ry - prevXf.ry) < 0.025, `ry delta too large: ${Math.abs(xf.ry - prevXf.ry)}`);
    prevXf = xf;
  }
});



