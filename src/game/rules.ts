import {
  CustomHudLayout,
  EnemyAction,
  EnemyArchetype,
  GraphicsConfig,
  GraphicsPreset,
  HudControlId,
  HudControlLayout,
  HudInertiaState,
  TargetHuntZoneId,
  WeaponLoadout,
  WeaponStats,
} from './types';

export const APP_VERSION = 'alpha 0.1.2';

export const DEFAULT_LOADOUT: WeaponLoadout = {
  chassis: 'mk18',
  optic: 'holo',
  muzzle: 'suppressor',
  underbarrel: 'vertical_grip',
  flashlight: 'high_lumen',
};

export function computeWeaponStats(loadout: WeaponLoadout): WeaponStats {
  // Base chassis parameters
  let name = 'MK-18 MOD 1';
  let caliber = '5.56x45mm NATO';
  let damage = 34;
  let pellets = 1;
  let fireRateRpm = 680;
  let magSize = 30;
  let initialReserve = 180;
  let reloadTimeSec = 1.65;
  let recoilKick = 1.0;
  let hipSpread = 0.028;
  let adsSpread = 0.0045;
  let adsFov = 68;
  let moveSpeedMult = 1.0;
  let soundDb = 158;
  let suppressed = false;
  let muzzleFlashScale = 1.0;
  let hasLaser = false;
  let adsSpeedMult = 1.0;
  let integralSuppressor = false;
  let stoppingPowerPct = 36;
  let stoppingPowerSlowSec = 0.28;
  let stoppingPowerSpeedMult = 0.78;
  let minFalloff = 0.45;

  if (loadout.chassis === 'mp7') {
    name = 'MP7A2 PDW';
    caliber = '4.6x30mm HK';
    damage = 24;
    pellets = 1;
    fireRateRpm = 900;
    magSize = 40;
    initialReserve = 240;
    reloadTimeSec = 1.45;
    recoilKick = 0.72;
    hipSpread = 0.022;
    adsSpread = 0.0065;
    adsFov = 72;
    moveSpeedMult = 1.12;
    soundDb = 152;
    stoppingPowerPct = 22;
    stoppingPowerSlowSec = 0.18;
    stoppingPowerSpeedMult = 0.86;
  } else if (loadout.chassis === 'benelli') {
    name = 'M4 TACTICAL BREACHER';
    caliber = '12-Gauge 00 Buck';
    damage = 19;
    pellets = 7;
    fireRateRpm = 185;
    magSize = 8;
    initialReserve = 48;
    reloadTimeSec = 1.95;
    recoilKick = 1.85;
    hipSpread = 0.062;
    adsSpread = 0.044;
    adsFov = 74;
    moveSpeedMult = 0.96;
    soundDb = 165;
    stoppingPowerPct = 65;
    stoppingPowerSlowSec = 0.7;
    stoppingPowerSpeedMult = 0.52;
  } else if (loadout.chassis === 'vykhlop') {
    name = 'VSSH-12.7 VYKHLOP';
    caliber = '12.7x55mm STs-130';
    damage = 90;
    pellets = 1;
    fireRateRpm = 95;
    magSize = 5;
    initialReserve = 25;
    reloadTimeSec = 2.35;
    recoilKick = 2.15;
    hipSpread = 0.048;
    adsSpread = 0.0012;
    adsFov = 54;
    moveSpeedMult = 0.88;
    soundDb = 118;
    suppressed = true;
    integralSuppressor = true;
    muzzleFlashScale = 0.14;
    adsSpeedMult = 0.84;
    stoppingPowerPct = 85;
    stoppingPowerSlowSec = 1.4;
    stoppingPowerSpeedMult = 0.25;
    minFalloff = 0.94;
  }

  // Optic adjustments
  if (loadout.optic === 'holo') {
    adsFov -= loadout.chassis === 'vykhlop' ? 4 : 6;
    adsSpread *= 0.85;
    adsSpeedMult *= 0.95;
  } else if (loadout.optic === 'red_dot') {
    adsFov -= loadout.chassis === 'vykhlop' ? 2 : 3;
    adsSpread *= 0.92;
    adsSpeedMult *= 1.12;
  } else {
    // Iron sights: widest view, snappy ADS
    adsSpeedMult *= 1.18;
  }

  // Muzzle adjustments (skipped for integral suppressor platforms like Vykhlop)
  if (!integralSuppressor) {
    if (loadout.muzzle === 'suppressor') {
      suppressed = true;
      soundDb -= 32;
      muzzleFlashScale = 0.22;
      recoilKick *= 0.88;
      moveSpeedMult *= 0.97;
      damage = Math.round(damage * 0.96);
      stoppingPowerPct = Math.max(15, stoppingPowerPct - 3);
    } else if (loadout.muzzle === 'compensator') {
      recoilKick *= 0.74;
      adsSpread *= 0.9;
      soundDb += 4;
      muzzleFlashScale = 1.15;
    } else {
      // Tactical brake: fastest follow-up stability, louder bark, higher armor damage
      recoilKick *= 0.8;
      damage = Math.round(damage * 1.07);
      stoppingPowerPct = Math.min(80, stoppingPowerPct + 4);
      soundDb += 7;
      muzzleFlashScale = 1.35;
    }
  }

  // Underbarrel adjustments
  if (loadout.underbarrel === 'vertical_grip') {
    recoilKick *= 0.78;
    hipSpread *= 0.92;
  } else if (loadout.underbarrel === 'angled_grip') {
    adsSpeedMult *= 1.24;
    moveSpeedMult *= 1.04;
    recoilKick *= 0.92;
  } else if (loadout.underbarrel === 'laser') {
    hasLaser = true;
    hipSpread *= 0.62;
    adsSpread *= 0.94;
  }

  return {
    name,
    caliber,
    damage,
    pellets,
    fireRateRpm,
    magSize,
    initialReserve,
    reloadTimeSec,
    recoilKick: Number(recoilKick.toFixed(2)),
    hipSpread: Number(hipSpread.toFixed(4)),
    adsSpread: Number(adsSpread.toFixed(4)),
    adsFov,
    moveSpeedMult: Number(moveSpeedMult.toFixed(2)),
    soundDb,
    suppressed,
    integralSuppressor,
    stoppingPowerPct,
    stoppingPowerSlowSec,
    stoppingPowerSpeedMult,
    minFalloff,
    muzzleFlashScale,
    hasLaser,
    adsSpeedMult: Number(adsSpeedMult.toFixed(2)),
  };
}

export function getGraphicsConfig(
  preset: GraphicsPreset,
  isMobile: boolean,
  isSoftwareGl: boolean,
  devicePixelRatio = 1
): GraphicsConfig {
  const resolvedTier: 'eco' | 'balanced' | 'ultra' =
    preset === 'auto' ? (isMobile ? 'eco' : 'balanced') : preset;

  if (isSoftwareGl) {
    return {
      resolvedTier,
      pixelRatio: 1,
      shadowsEnabled: false,
      shadowMapSize: 512,
      maxPointLights: 3,
      maxParticles: resolvedTier === 'eco' ? 80 : 120,
      simplifiedPhysics: isMobile || resolvedTier === 'eco',
      bodycamGrain: resolvedTier !== 'eco',
      bodycamPostFx: false,
    };
  }

  if (resolvedTier === 'eco') {
    return {
      resolvedTier: 'eco',
      pixelRatio: Math.min(devicePixelRatio, 1.2),
      shadowsEnabled: false,
      shadowMapSize: 512,
      maxPointLights: 2,
      maxParticles: 85,
      simplifiedPhysics: true,
      bodycamGrain: true,
      bodycamPostFx: true,
    };
  }

  if (resolvedTier === 'balanced') {
    return {
      resolvedTier: 'balanced',
      pixelRatio: Math.min(devicePixelRatio, isMobile ? 1.45 : 1.75),
      shadowsEnabled: true,
      shadowMapSize: 1024,
      maxPointLights: 4,
      maxParticles: 160,
      simplifiedPhysics: isMobile,
      bodycamGrain: true,
      bodycamPostFx: true,
    };
  }

  return {
    resolvedTier: 'ultra',
    pixelRatio: Math.min(devicePixelRatio, 2),
    shadowsEnabled: true,
    shadowMapSize: 1024,
    maxPointLights: 6,
    maxParticles: 240,
    simplifiedPhysics: false,
    bodycamGrain: true,
    bodycamPostFx: true,
  };
}

export function calculateHitDamage(
  baseDamage: number,
  distance: number,
  isHeadshot: boolean,
  armorMultiplier = 1,
  minFalloff = 0.45
): number {
  const falloff = distance <= 12 ? 1 : Math.max(minFalloff, 1 - (distance - 12) * 0.022);
  const headMult = isHeadshot ? 2.95 : 1.0;
  return Math.max(1, Math.round(baseDamage * falloff * headMult * armorMultiplier));
}

export function advanceDestructibleHealth(
  currentHp: number,
  maxHp: number,
  damage: number
): { hp: number; stage: 'intact' | 'damaged' | 'destroyed'; justDestroyed: boolean } {
  if (currentHp <= 0) {
    return { hp: 0, stage: 'destroyed', justDestroyed: false };
  }
  const nextHp = Math.max(0, currentHp - Math.max(0, damage));
  const stage: 'intact' | 'damaged' | 'destroyed' =
    nextHp <= 0 ? 'destroyed' : nextHp <= maxHp * 0.5 ? 'damaged' : 'intact';
  return {
    hp: nextHp,
    stage,
    justDestroyed: nextHp === 0,
  };
}

export interface EnemyDecisionInput {
  archetype: EnemyArchetype;
  distanceToPlayer: number;
  hasLineOfSight: boolean;
  telegraphTimer: number;
  cooldownTimer: number;
  hasAttackToken: boolean;
  hpRatio: number;
  isStaggered?: boolean;
}

export function chooseEnemyAction(input: EnemyDecisionInput): EnemyAction {
  const {
    archetype,
    distanceToPlayer,
    hasLineOfSight,
    telegraphTimer,
    cooldownTimer,
    hasAttackToken,
    hpRatio,
    isStaggered = false,
  } = input;

  if (telegraphTimer > 0) {
    return 'telegraph';
  }

  if (hasLineOfSight && cooldownTimer <= 0 && hasAttackToken) {
    const engageRange = archetype === 'flanker' ? 16 : archetype === 'heavy' ? 22 : 26;
    if (distanceToPlayer <= engageRange) {
      return 'fire';
    }
  }

  if (archetype === 'flanker') {
    if (isStaggered) {
      return 'hold_cover';
    }
    return distanceToPlayer > 7.5 ? 'flank' : hasLineOfSight ? 'hold_cover' : 'flank';
  }

  if (archetype === 'heavy') {
    return distanceToPlayer > 9 ? 'advance' : 'hold_cover';
  }

  // Rifleman prefers medium range cover & falls back/holds when injured
  if (hpRatio < 0.4 && distanceToPlayer < 10) {
    return 'hold_cover';
  }
  if (!hasLineOfSight || distanceToPlayer > 17) {
    return isStaggered ? 'hold_cover' : 'advance';
  }
  return 'hold_cover';
}

export interface AABB2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  box: AABB2D
): { x: number; z: number; collided: boolean } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      z: z + (dz / dist) * overlap,
      collided: true,
    };
  }

  // Center is inside box: push out along nearest edge
  const leftPen = x - box.minX;
  const rightPen = box.maxX - x;
  const topPen = z - box.minZ;
  const bottomPen = box.maxZ - z;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: box.minX - radius, z, collided: true };
  if (minPen === rightPen) return { x: box.maxX + radius, z, collided: true };
  if (minPen === topPen) return { x, z: box.minZ - radius, collided: true };
  return { x, z: box.maxZ + radius, collided: true };
}

export interface AimAssistCandidate {
  id: number;
  yawOffsetRad: number;
  pitchOffsetRad: number;
  distance: number;
}

export interface AimAssistResult {
  yawDeltaRad: number;
  pitchDeltaRad: number;
  lookSensitivityScale: number;
  lockedTargetId: number | null;
}

export function computeAimAssistAdjustment(params: {
  candidates: AimAssistCandidate[];
  maxAssistAngleRad: number;
  ads: boolean;
  activelyAiming: boolean;
  dt: number;
}): AimAssistResult {
  const { candidates, maxAssistAngleRad, ads, activelyAiming, dt } = params;
  if (candidates.length === 0 || maxAssistAngleRad <= 0 || dt <= 0) {
    return {
      yawDeltaRad: 0,
      pitchDeltaRad: 0,
      lookSensitivityScale: 1,
      lockedTargetId: null,
    };
  }

  let best: AimAssistCandidate | null = null;
  let bestAngle = maxAssistAngleRad;

  for (const c of candidates) {
    const ang = Math.hypot(c.yawOffsetRad, c.pitchOffsetRad);
    if (ang <= bestAngle) {
      bestAngle = ang;
      best = c;
    }
  }

  if (!best) {
    return {
      yawDeltaRad: 0,
      pitchDeltaRad: 0,
      lookSensitivityScale: 1,
      lockedTargetId: null,
    };
  }

  const proximity = Math.max(0, Math.min(1, 1 - bestAngle / maxAssistAngleRad));
  // Gently dampen swipe speed near target to prevent thumb overshoot
  const minScale = ads ? 0.58 : 0.72;
  const lookSensitivityScale = 1 - (1 - minScale) * proximity;

  // Light soft pull only when player is actively aiming/ADS/firing and not already dead-center
  if (!activelyAiming && !ads) {
    return {
      yawDeltaRad: 0,
      pitchDeltaRad: 0,
      lookSensitivityScale,
      lockedTargetId: best.id,
    };
  }

  const deadzone = 0.005;
  if (bestAngle <= deadzone) {
    return {
      yawDeltaRad: 0,
      pitchDeltaRad: 0,
      lookSensitivityScale,
      lockedTargetId: best.id,
    };
  }

  const pullStrength = (ads ? 5.2 : 3.2) * proximity;
  const stepFactor = Math.min(0.45, pullStrength * dt);

  return {
    yawDeltaRad: best.yawOffsetRad * stepFactor,
    pitchDeltaRad: best.pitchOffsetRad * stepFactor,
    lookSensitivityScale,
    lockedTargetId: best.id,
  };
}

export interface KnockbackImpulse {
  vx: number;
  vz: number;
  fallSign: -1 | 1;
  torsoTwist: number;
  headSnap: number;
}

export function computeKnockbackImpulse(params: {
  hitDirX: number;
  hitDirZ: number;
  enemyFacingYaw: number;
  damage: number;
  isHeadshot: boolean;
  isExplosion: boolean;
  lateralOffset?: number;
}): KnockbackImpulse {
  const {
    hitDirX,
    hitDirZ,
    enemyFacingYaw,
    damage,
    isHeadshot,
    isExplosion,
    lateralOffset = 0,
  } = params;

  const len = Math.hypot(hitDirX, hitDirZ);
  const nx = len > 1e-5 ? hitDirX / len : 0;
  const nz = len > 1e-5 ? hitDirZ / len : 1;

  const baseSpeed = isExplosion ? 6.8 : Math.min(5.6, 2.4 + damage * 0.048);
  const mult = isHeadshot ? 1.55 : 1.0;
  const speed = baseSpeed * mult;

  // Enemy faces (+sin(yaw), +cos(yaw)). Dot > 0 means shot came from behind -> pitch forward (+1),
  // Dot <= 0 means shot came from front -> knock backward (-1).
  const fx = Math.sin(enemyFacingYaw);
  const fz = Math.cos(enemyFacingYaw);
  const dot = nx * fx + nz * fz;
  const fallSign: -1 | 1 = dot > 0.25 ? 1 : -1;

  // Cross product gives left/right twist impulse from off-center shots
  const cross = fx * nz - fz * nx;
  const torsoTwist = Math.max(-0.65, Math.min(0.65, cross * 0.75 + lateralOffset * 0.35));

  return {
    vx: nx * speed,
    vz: nz * speed,
    fallSign,
    torsoTwist,
    headSnap: isHeadshot ? fallSign * 1.15 : fallSign * 0.32,
  };
}

export function stepHudInertiaSpring(
  state: HudInertiaState,
  targetX: number,
  targetY: number,
  targetRollDeg: number,
  dt: number
): void {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.04);
  const stiffness = 135;
  const damping = 16.5;

  const ax = (targetX - state.x) * stiffness - state.vx * damping;
  const ay = (targetY - state.y) * stiffness - state.vy * damping;
  const aRoll = (targetRollDeg - state.rollDeg) * stiffness - state.vRoll * damping;

  state.vx += ax * clampedDt;
  state.vy += ay * clampedDt;
  state.vRoll += aRoll * clampedDt;

  state.x = Math.max(-14, Math.min(14, state.x + state.vx * clampedDt));
  state.y = Math.max(-11, Math.min(11, state.y + state.vy * clampedDt));
  state.rollDeg = Math.max(-2.4, Math.min(2.4, state.rollDeg + state.vRoll * clampedDt));
}

export const DEFAULT_CAMERA_SENSITIVITY = 1.0;
export const CAMERA_SENS_MIN = 0.4;
export const CAMERA_SENS_MAX = 2.5;

// Mobile swipe sensitivity (~1.6x faster than legacy 0.0038 / 0.0022 for single-swipe turns)
export const MOBILE_CAMERA_SENS_HIP = 0.0061;
export const MOBILE_CAMERA_SENS_ADS = 0.0035;

export function clampCameraSensitivity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CAMERA_SENSITIVITY;
  return Number(Math.max(CAMERA_SENS_MIN, Math.min(CAMERA_SENS_MAX, value)).toFixed(2));
}

export const DEFAULT_CAMERA_AIM_ACCEL = 0.65;
export const AIM_ACCEL_MIN = 0.0;
export const AIM_ACCEL_MAX = 2.0;

export function clampAimAcceleration(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CAMERA_AIM_ACCEL;
  return Number(Math.max(AIM_ACCEL_MIN, Math.min(AIM_ACCEL_MAX, value)).toFixed(2));
}

export function computeTouchAimLookDelta(params: {
  dx: number;
  dy: number;
  dtSec: number;
  baseSens: number;
  userSensitivity: number;
  aimSensitivityScale: number;
  aimAcceleration: number;
}): { yawDelta: number; pitchDelta: number; multiplier: number } {
  const {
    dx,
    dy,
    dtSec,
    baseSens,
    userSensitivity,
    aimSensitivityScale,
    aimAcceleration,
  } = params;

  const dt = Math.max(0.004, Math.min(0.08, Number.isFinite(dtSec) ? dtSec : 0.016));
  const speedPxPerSec = Math.hypot(dx, dy) / dt;
  const accel = clampAimAcceleration(aimAcceleration);

  // Preserve 1:1 headshot precision below ~160 px/s; ramp smoothly on fast flick swipes
  const normalized = Math.max(0, Math.min(1, (speedPxPerSec - 160) / 1440));
  const curve = normalized * normalized * (3 - 2 * normalized);
  const multiplier = Number((1 + accel * 1.15 * curve).toFixed(4));

  const effectiveSens = baseSens * userSensitivity * aimSensitivityScale * multiplier;
  return {
    yawDelta: -dx * effectiveSens,
    pitchDelta: -dy * effectiveSens,
    multiplier,
  };
}

export interface EnemyShotParams {
  hitChance: number;
  damage: number;
  cooldownSec: number;
  telegraphSec: number;
}

export function computeEnemyShotParams(params: {
  archetype: EnemyArchetype;
  distance: number;
  playerCrouching: boolean;
  playerMovingSpeed: number;
  playerLeaning: boolean;
  touchEnabled: boolean;
  wave?: number;
  endless?: boolean;
}): EnemyShotParams {
  const {
    archetype,
    distance,
    playerCrouching,
    playerMovingSpeed,
    playerLeaning,
    touchEnabled,
    wave = 1,
    endless = false,
  } = params;

  const baseAcc = Math.max(0.1, Math.min(0.46, 0.46 - distance * 0.013));
  const crouchMult = playerCrouching ? 0.66 : 1.0;
  const moveMult = playerMovingSpeed > 2.0 ? 0.76 : 1.0;
  const leanMult = playerLeaning ? 0.8 : 1.0;
  // Phone/touch controls retain fairer bot miss rates while staying tense
  const touchMult = touchEnabled ? 0.56 : 0.86;
  const waveAccBonus = endless && wave > 1 ? Math.min(0.14, (wave - 1) * 0.018) : 0;

  const hitChance = Math.max(
    0.08,
    Math.min(0.5, baseAcc * crouchMult * moveMult * leanMult * touchMult + waveAccBonus)
  );

  const baseDmg = archetype === 'heavy' ? 13 : archetype === 'flanker' ? 8 : 10;
  const waveDmgBonus = endless && wave > 1 ? Math.min(6, Math.floor((wave - 1) * 0.85)) : 0;
  const rawDmg = baseDmg + waveDmgBonus;
  const damage = touchEnabled ? Math.max(6, Math.round(rawDmg * 0.76)) : rawDmg;

  const baseCooldown = archetype === 'heavy' ? 1.65 : archetype === 'flanker' ? 1.2 : 1.4;
  const wavePaceScale = endless && wave > 1 ? Math.max(0.76, 1 - (wave - 1) * 0.03) : 1;
  const cooldownSec = (touchEnabled ? baseCooldown * 1.24 : baseCooldown) * wavePaceScale;

  const baseTelegraph = archetype === 'heavy' ? 0.54 : 0.42;
  const telegraphSec = (touchEnabled ? baseTelegraph + 0.14 : baseTelegraph) * wavePaceScale;

  return {
    hitChance,
    damage,
    cooldownSec,
    telegraphSec,
  };
}

export interface EndlessWaveConfig {
  wave: number;
  enemyCount: number;
  hpMultiplier: number;
  speedMultiplier: number;
  heavyCount: number;
  flankerCount: number;
  riflemanCount: number;
}

export function computeEndlessWaveConfig(wave: number): EndlessWaveConfig {
  const safeWave = Math.max(1, Math.floor(wave));
  // Continuous sectors: 4 hostiles in Sector 1, scaling gradually within 4-7 across sectors
  const enemyCount = Math.min(7, 4 + Math.floor(safeWave / 2));
  const hpMultiplier = Number((1 + Math.min(1.25, (safeWave - 1) * 0.12)).toFixed(2));
  const speedMultiplier = Number((1 + Math.min(0.32, (safeWave - 1) * 0.035)).toFixed(2));

  const heavyCount =
    safeWave === 1
      ? 0
      : Math.min(Math.floor(enemyCount * 0.43), 1 + Math.floor((safeWave - 2) * 0.45));
  const flankerCount = Math.min(
    enemyCount - heavyCount,
    1 + Math.floor(safeWave * 0.45)
  );
  const riflemanCount = Math.max(0, enemyCount - heavyCount - flankerCount);

  return {
    wave: safeWave,
    enemyCount,
    hpMultiplier,
    speedMultiplier,
    heavyCount,
    flankerCount,
    riflemanCount,
  };
}

export const SANDBOX_DUMMY_SPAWNS: ReadonlyArray<{
  x: number;
  z: number;
  archetype: EnemyArchetype;
  label: string;
}> = [
  { x: -2.2, z: 13.0, archetype: 'rifleman', label: 'CQB 5.5m' },
  { x: 2.4, z: 10.0, archetype: 'flanker', label: 'Agile 8.5m' },
  { x: -5.2, z: 7.4, archetype: 'heavy', label: 'Armored 12m' },
  { x: 0.0, z: 5.0, archetype: 'rifleman', label: 'Mid 13.5m' },
  { x: 0.0, z: -1.5, archetype: 'rifleman', label: 'Long 20m' },
];

export interface EndlessSpawnPoint {
  x: number;
  z: number;
  archetype: EnemyArchetype;
}

const ENDLESS_ARENA_SPAWNS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -5.5, z: 3.5 },
  { x: 5.5, z: 3.2 },
  { x: 11.5, z: 6.5 },
  { x: -11.5, z: 5.5 },
  { x: 0, z: -0.5 },
  { x: -18.5, z: 11.0 },
  { x: 18.5, z: 11.0 },
  { x: -8.5, z: -8.5 },
  { x: 8.5, z: -8.5 },
  { x: 0, z: -13.2 },
  { x: -16.5, z: -10.5 },
  { x: 16.5, z: -10.5 },
  { x: -14.5, z: -17.5 },
  { x: 14.5, z: -17.5 },
  { x: -4.5, z: -18.5 },
  { x: 4.5, z: -18.5 },
  { x: 11.0, z: -4.5 },
  { x: -11.0, z: -4.5 },
  { x: 0, z: -19.5 },
  { x: -8.0, z: 14.0 },
  { x: 8.0, z: 14.0 },
];

export function generateEndlessWaveSpawns(
  wave: number,
  playerX: number,
  playerZ: number,
  rng: () => number = Math.random
): EndlessSpawnPoint[] {
  const cfg = computeEndlessWaveConfig(wave);
  const archetypes: EnemyArchetype[] = [];
  for (let i = 0; i < cfg.heavyCount; i++) archetypes.push('heavy');
  for (let i = 0; i < cfg.flankerCount; i++) archetypes.push('flanker');
  for (let i = 0; i < cfg.riflemanCount; i++) archetypes.push('rifleman');

  // Prefer spawn points at least 9.5m from player; fall back to farthest spots if needed
  const sortedByDist = [...ENDLESS_ARENA_SPAWNS]
    .map((pt) => ({
      ...pt,
      dist: Math.hypot(pt.x - playerX, pt.z - playerZ),
    }))
    .sort((a, b) => b.dist - a.dist);

  const safePool = sortedByDist.filter((pt) => pt.dist >= 9.5);
  const candidatePool = safePool.length >= archetypes.length ? safePool : sortedByDist;

  // Shuffle top candidates lightly for variety while preserving safety distance
  const pool = candidatePool.slice(0, Math.max(archetypes.length + 3, Math.min(candidatePool.length, 16)));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return archetypes.map((archetype, idx) => {
    const spot = pool[idx % pool.length];
    return {
      x: spot.x,
      z: spot.z,
      archetype,
    };
  });
}

export type AudioVariationKind =
  | 'shot'
  | 'enemy_shot'
  | 'impact'
  | 'footstep'
  | 'reload'
  | 'explosion'
  | 'gear';

export interface AudioVariation {
  playbackRate: number;
  detuneCents: number;
  filterFreqMult: number;
  filterQ: number;
  gainMult: number;
  tailSpeedMult: number;
}

export function computeAudioVariation(
  kind: AudioVariationKind,
  rng: () => number = Math.random
): AudioVariation {
  const r = () => rng() * 2 - 1; // [-1, 1]

  if (kind === 'shot' || kind === 'enemy_shot') {
    return {
      playbackRate: 1 + r() * 0.09,      // ~0.91x - 1.09x speed variation
      detuneCents: r() * 140,            // ±140 cents pitch/tonality shift
      filterFreqMult: 1 + r() * 0.24,    // 0.76x - 1.24x brightness variation
      filterQ: 0.9 + rng() * 1.1,        // subtle formant resonance jitter
      gainMult: 0.9 + rng() * 0.18,
      tailSpeedMult: 1 + r() * 0.16,
    };
  }

  if (kind === 'footstep') {
    return {
      playbackRate: 1 + r() * 0.14,
      detuneCents: r() * 180,
      filterFreqMult: 1 + r() * 0.28,
      filterQ: 0.8 + rng() * 0.9,
      gainMult: 0.84 + rng() * 0.26,
      tailSpeedMult: 1 + r() * 0.12,
    };
  }

  if (kind === 'reload' || kind === 'gear') {
    return {
      playbackRate: 1 + r() * 0.07,
      detuneCents: r() * 95,
      filterFreqMult: 1 + r() * 0.18,
      filterQ: 0.85 + rng() * 0.7,
      gainMult: 0.92 + rng() * 0.14,
      tailSpeedMult: 1 + r() * 0.08,
    };
  }

  return {
    playbackRate: 1 + r() * 0.13,
    detuneCents: r() * 165,
    filterFreqMult: 1 + r() * 0.26,
    filterQ: 0.8 + rng() * 1.2,
    gainMult: 0.88 + rng() * 0.22,
    tailSpeedMult: 1 + r() * 0.18,
  };
}

export function computeExtractionGuidance(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  doorX: number,
  doorZ: number
): { distanceM: number; bearingRad: number; inZone: boolean } {
  const dx = doorX - playerX;
  const dz = doorZ - playerZ;
  const distanceM = Math.max(0, Math.round(Math.hypot(dx, dz)));

  // Camera looks along (-sin(yaw), -cos(yaw)); target direction yaw is atan2(-dx, -dz)
  const targetYaw = Math.atan2(-dx, -dz);
  // Signed relative bearing: negative = left, 0 = straight ahead, positive = right
  const bearingRad = Math.atan2(
    Math.sin(playerYaw - targetYaw),
    Math.cos(playerYaw - targetYaw)
  );

  const inZone = Math.abs(playerX - doorX) <= 1.75 && playerZ <= doorZ + 1.05;
  return { distanceM, bearingRad, inZone };
}

export function computeCorridorGuidance(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  entryDoorZ = -23.6,
  nextDoorZ = -30.2
): {
  inCorridor: boolean;
  inNextSectorZone: boolean;
  distanceM: number;
  bearingRad: number;
} {
  const inCorridor = Math.abs(playerX) <= 2.1 && playerZ <= entryDoorZ + 0.1;
  const inNextSectorZone = Math.abs(playerX) <= 1.85 && playerZ <= nextDoorZ + 0.7;
  const targetZ = inCorridor ? nextDoorZ : entryDoorZ - 0.5;
  const dx = 0 - playerX;
  const dz = targetZ - playerZ;
  const distanceM = Math.max(0, Math.round(Math.hypot(dx, dz)));
  const targetYaw = Math.atan2(-dx, -dz);
  const bearingRad = Math.atan2(
    Math.sin(playerYaw - targetYaw),
    Math.cos(playerYaw - targetYaw)
  );
  return {
    inCorridor,
    inNextSectorZone,
    distanceM,
    bearingRad,
  };
}

export interface TargetHuntSpawnSpec {
  x: number;
  z: number;
  archetype: EnemyArchetype;
  isPriorityTarget: boolean;
  zoneId: TargetHuntZoneId;
  callsign?: string;
}

export const TARGET_HUNT_ENEMY_SPAWNS: ReadonlyArray<TargetHuntSpawnSpec> = [
  // Zone 1: Main Ave · South Checkpoint (Z: 12..44)
  { x: -15.5, z: 19.5, archetype: 'rifleman', isPriorityTarget: true, zoneId: 'outer_yard', callsign: 'HVT-01' },
  { x: 0.0, z: 21.0, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'outer_yard' },
  { x: 14.0, z: 20.0, archetype: 'flanker', isPriorityTarget: false, zoneId: 'outer_yard' },
  { x: 4.0, z: 29.0, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'outer_yard' },

  // Zone 2: West Alley & Garages (X: -41..-7, Z: -32..12)
  { x: -30.5, z: 6.0, archetype: 'flanker', isPriorityTarget: true, zoneId: 'warehouse_wing', callsign: 'HVT-02' },
  { x: -15.5, z: 2.5, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'warehouse_wing' },
  { x: -21.0, z: -7.0, archetype: 'flanker', isPriorityTarget: false, zoneId: 'warehouse_wing' },
  { x: -32.0, z: -26.0, archetype: 'heavy', isPriorityTarget: true, zoneId: 'warehouse_wing', callsign: 'HVT-03' },
  { x: -21.5, z: -17.5, archetype: 'flanker', isPriorityTarget: false, zoneId: 'warehouse_wing' },
  { x: -11.5, z: -24.5, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'warehouse_wing' },

  // Zone 3: East Plaza & Storefronts (X: 7..41, Z: -32..12)
  { x: 31.5, z: 2.5, archetype: 'flanker', isPriorityTarget: true, zoneId: 'command_block', callsign: 'HVT-04' },
  { x: 13.0, z: 2.0, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'command_block' },
  { x: 16.5, z: -7.2, archetype: 'flanker', isPriorityTarget: false, zoneId: 'command_block' },
  { x: 32.5, z: -24.5, archetype: 'heavy', isPriorityTarget: true, zoneId: 'command_block', callsign: 'HVT-05' },
  { x: 14.5, z: -24.5, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'command_block' },
  { x: 21.5, z: -24.5, archetype: 'flanker', isPriorityTarget: false, zoneId: 'command_block' },

  // Main Avenue & Cross-Street Intersection Patrols
  { x: -3.2, z: -7.0, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'outer_yard' },
  { x: 3.2, z: -21.5, archetype: 'rifleman', isPriorityTarget: false, zoneId: 'command_block' },
];

export const TARGET_HUNT_PRIORITY_COUNT = TARGET_HUNT_ENEMY_SPAWNS.filter(
  (s) => s.isPriorityTarget
).length;

export const TARGET_HUNT_RESUPPLY_SPOTS: ReadonlyArray<{
  kind: 'medkit' | 'ammo';
  x: number;
  z: number;
}> = [
  // Mid-mission Resupply Spot A: Tucked behind South Crosswalk concrete roadblock
  { kind: 'medkit', x: -2.2, z: 9.0 },
  { kind: 'ammo', x: 2.2, z: 9.0 },
  // Mid-mission Resupply Spot B: Tucked behind North Avenue barricade cover
  { kind: 'medkit', x: -2.2, z: -17.0 },
  { kind: 'ammo', x: 2.2, z: -17.0 },
];

export function resolveTargetHuntZone(x: number, z: number): TargetHuntZoneId {
  if (z < -32) return 'extraction_zone';
  if (z >= 12) return 'outer_yard';
  if (x <= -7) return 'warehouse_wing';
  if (x >= 7) return 'command_block';
  return z <= -16 ? 'extraction_zone' : 'outer_yard';
}

export function computeTargetGuidance(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  targetX: number,
  targetZ: number
): { distanceM: number; bearingRad: number } {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const distanceM = Math.max(0, Math.round(Math.hypot(dx, dz)));
  const targetYaw = Math.atan2(-dx, -dz);
  const bearingRad = Math.atan2(
    Math.sin(playerYaw - targetYaw),
    Math.cos(playerYaw - targetYaw)
  );
  return { distanceM, bearingRad };
}

export function shouldAlertTargetHuntEnemy(params: {
  alreadyAlerted: boolean;
  distanceToPlayer: number;
  hasLineOfSight: boolean;
  playerSoundRadiusM?: number;
  damaged?: boolean;
}): boolean {
  if (params.alreadyAlerted || params.damaged) return true;
  if (params.hasLineOfSight && params.distanceToPlayer <= 28) return true;
  if (params.distanceToPlayer <= 13.5) return true;
  if (
    params.playerSoundRadiusM !== undefined &&
    params.distanceToPlayer <= params.playerSoundRadiusM
  ) {
    return true;
  }
  return false;
}

export const HUD_CONTROL_IDS: ReadonlyArray<HudControlId> = [
  'fireZone',
  'moveJoystick',
  'fireButton',
  'adsButton',
  'reloadButton',
  'crouchButton',
  'leanLeftButton',
  'leanRightButton',
  'utilityBar',
  'pauseButton',
  'inspectButton',
];

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  fireZone: 'Fire Zone (Hold)',
  moveJoystick: 'Move Joystick',
  fireButton: 'Fire Button',
  adsButton: 'ADS Aim',
  reloadButton: 'Reload [RLD]',
  crouchButton: 'Crouch [CRCH]',
  leanLeftButton: 'Lean Left [Q]',
  leanRightButton: 'Lean Right [E]',
  utilityBar: 'Flashlight / IR',
  pauseButton: 'Pause / Menu',
  inspectButton: 'Check Mag [T]',
};

export const HUD_SCALE_MIN = 0.5;
export const HUD_SCALE_MAX = 2.0;
export const HUD_OPACITY_MIN = 0.1;
export const HUD_OPACITY_MAX = 1.0;

export const DEFAULT_HUD_LAYOUT: CustomHudLayout = {
  fireZone: { xPct: 22, yPct: 22, scale: 1.0, opacity: 1.0 },
  moveJoystick: { xPct: 16, yPct: 83, scale: 1.0, opacity: 1.0 },
  fireButton: { xPct: 86, yPct: 82, scale: 1.0, opacity: 1.0 },
  adsButton: { xPct: 65, yPct: 84, scale: 1.0, opacity: 1.0 },
  reloadButton: { xPct: 90, yPct: 64, scale: 1.0, opacity: 1.0 },
  crouchButton: { xPct: 73, yPct: 64, scale: 1.0, opacity: 1.0 },
  leanLeftButton: { xPct: 44, yPct: 64, scale: 1.0, opacity: 1.0 },
  leanRightButton: { xPct: 57, yPct: 64, scale: 1.0, opacity: 1.0 },
  utilityBar: { xPct: 76, yPct: 7, scale: 1.0, opacity: 0.9 },
  pauseButton: { xPct: 93, yPct: 7, scale: 1.0, opacity: 0.9 },
  inspectButton: { xPct: 90, yPct: 48, scale: 1.0, opacity: 1.0 },
};

export function clampHudControlLayout(
  ctrl: Partial<HudControlLayout> | undefined,
  fallback: HudControlLayout
): HudControlLayout {
  const x = typeof ctrl?.xPct === 'number' && Number.isFinite(ctrl.xPct) ? ctrl.xPct : fallback.xPct;
  const y = typeof ctrl?.yPct === 'number' && Number.isFinite(ctrl.yPct) ? ctrl.yPct : fallback.yPct;
  const s = typeof ctrl?.scale === 'number' && Number.isFinite(ctrl.scale) ? ctrl.scale : fallback.scale;
  const o = typeof ctrl?.opacity === 'number' && Number.isFinite(ctrl.opacity) ? ctrl.opacity : fallback.opacity;

  return {
    xPct: Number(Math.max(4, Math.min(96, x)).toFixed(1)),
    yPct: Number(Math.max(4, Math.min(96, y)).toFixed(1)),
    scale: Number(Math.max(HUD_SCALE_MIN, Math.min(HUD_SCALE_MAX, s)).toFixed(2)),
    opacity: Number(Math.max(HUD_OPACITY_MIN, Math.min(HUD_OPACITY_MAX, o)).toFixed(2)),
  };
}

export function cloneDefaultHudLayout(): CustomHudLayout {
  const out = {} as CustomHudLayout;
  for (const id of HUD_CONTROL_IDS) {
    out[id] = { ...DEFAULT_HUD_LAYOUT[id] };
  }
  return out;
}

export function clampCustomHudLayout(raw: Partial<Record<HudControlId, Partial<HudControlLayout>>> | null | undefined): CustomHudLayout {
  const out = {} as CustomHudLayout;
  for (const id of HUD_CONTROL_IDS) {
    out[id] = clampHudControlLayout(raw?.[id], DEFAULT_HUD_LAYOUT[id]);
  }
  return out;
}

const HUD_CODEC_PREFIX = 'AX4HUD:';
const HUD_XOR_KEY = 'AXON4_TACTICAL_HUD_V1_XOR_93';

function fnv1aChecksum(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function xorBytes(bytes: Uint8Array, key: string): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] ^ key.charCodeAt(i % key.length);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function encodeHudLayout(layout: CustomHudLayout): string {
  const clean = clampCustomHudLayout(layout);
  const rows = HUD_CONTROL_IDS.map((id) => {
    const c = clean[id];
    return [
      Math.round(c.xPct * 10),
      Math.round(c.yPct * 10),
      Math.round(c.scale * 100),
      Math.round(c.opacity * 100),
    ];
  });

  const dataStr = JSON.stringify(rows);
  const encoder = new TextEncoder();
  const checksum = fnv1aChecksum(encoder.encode(dataStr));
  const payload = JSON.stringify({ v: 1, d: rows, s: checksum });
  const obfuscated = xorBytes(encoder.encode(payload), HUD_XOR_KEY);
  return `${HUD_CODEC_PREFIX}${bytesToBase64(obfuscated)}`;
}

export function decodeHudLayout(
  rawCode: string
): { ok: true; layout: CustomHudLayout } | { ok: false; error: string } {
  if (typeof rawCode !== 'string') {
    return { ok: false, error: 'Layout code must be a string.' };
  }
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith(HUD_CODEC_PREFIX)) {
    return { ok: false, error: 'Invalid layout code: missing AX4HUD: header.' };
  }
  const b64 = trimmed.slice(HUD_CODEC_PREFIX.length).trim();
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) {
    return { ok: false, error: 'Invalid layout code: malformed Base64 payload.' };
  }

  try {
    const obfuscated = base64ToBytes(b64);
    const plainBytes = xorBytes(obfuscated, HUD_XOR_KEY);
    const decodedText = new TextDecoder('utf-8', { fatal: true }).decode(plainBytes);
    const parsed = JSON.parse(decodedText) as {
      v?: unknown;
      d?: unknown;
      s?: unknown;
    };

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.v !== 1 ||
      !Array.isArray(parsed.d) ||
      (parsed.d.length !== HUD_CONTROL_IDS.length && parsed.d.length !== 10) ||
      typeof parsed.s !== 'number'
    ) {
      return { ok: false, error: 'Corrupted or unsupported HUD layout version.' };
    }

    const expectedChecksum = fnv1aChecksum(new TextEncoder().encode(JSON.stringify(parsed.d)));
    if (parsed.s !== expectedChecksum) {
      return { ok: false, error: 'Layout checksum mismatch: code is damaged.' };
    }

    const mapped = {} as Partial<Record<HudControlId, Partial<HudControlLayout>>>;
    for (let i = 0; i < parsed.d.length; i++) {
      const tuple = parsed.d[i];
      if (!Array.isArray(tuple) || tuple.length !== 4) {
        return { ok: false, error: 'Invalid control entry in HUD layout.' };
      }
      const [x10, y10, s100, o100] = tuple;
      if (
        typeof x10 !== 'number' ||
        typeof y10 !== 'number' ||
        typeof s100 !== 'number' ||
        typeof o100 !== 'number' ||
        !Number.isFinite(x10) ||
        !Number.isFinite(y10) ||
        !Number.isFinite(s100) ||
        !Number.isFinite(o100)
      ) {
        return { ok: false, error: 'Non-numeric coordinates in HUD layout.' };
      }
      mapped[HUD_CONTROL_IDS[i]] = {
        xPct: x10 / 10,
        yPct: y10 / 10,
        scale: s100 / 100,
        opacity: o100 / 100,
      };
    }

    return { ok: true, layout: clampCustomHudLayout(mapped) };
  } catch {
    return { ok: false, error: 'Unable to decode AX4HUD layout payload.' };
  }
}



