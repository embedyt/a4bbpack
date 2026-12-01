import {
  AudioVolumeSettings,
  CrosshairConfig,
  CrosshairStyle,
  CustomHudLayout,
  EndRunSummary,
  EnemyAction,
  EnemyArchetype,
  GameMode,
  GraphicsConfig,
  GraphicsPreset,
  HudControlId,
  HudControlLayout,
  HudInertiaState,
  KeybindAction,
  KeybindMap,
  MatchDifficulty,
  MatchEnemyDensity,
  MatchSetupConfig,
  MatchSupplyMode,
  MuzzleId,
  PlayerProfileStats,
  SandboxMapId,
  TargetHuntZoneId,
  UnderbarrelId,
  WeaponChassisId,
  WeaponLoadout,
  WeaponStats,
} from './types';

export const APP_VERSION = 'alpha 0.1.6';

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

export interface WeaponRecoilProfile {
  pitchBase: number;
  yawAmplitude: number;
  yawBias: number;
  burstEscalation: number;
  burstCap: number;
  pitchRecoverRate: number;
  yawRecoverRate: number;
  uiBloomPerShot: number;
  uiBloomCap: number;
  bloomRecoverRate: number;
}

export const WEAPON_RECOIL_PROFILES: Record<WeaponChassisId, WeaponRecoilProfile> = {
  mk18: {
    pitchBase: 0.036,
    yawAmplitude: 0.014,
    yawBias: 0.0028,
    burstEscalation: 0.15,
    burstCap: 6,
    pitchRecoverRate: 10.6,
    yawRecoverRate: 10.0,
    uiBloomPerShot: 6.4,
    uiBloomCap: 22,
    bloomRecoverRate: 9.0,
  },
  mp7: {
    pitchBase: 0.022,
    yawAmplitude: 0.0185,
    yawBias: 0.0,
    burstEscalation: 0.12,
    burstCap: 8,
    pitchRecoverRate: 12.8,
    yawRecoverRate: 11.5,
    uiBloomPerShot: 4.5,
    uiBloomCap: 18,
    bloomRecoverRate: 10.6,
  },
  benelli: {
    pitchBase: 0.082,
    yawAmplitude: 0.028,
    yawBias: 0.005,
    burstEscalation: 0.18,
    burstCap: 3,
    pitchRecoverRate: 8.2,
    yawRecoverRate: 8.0,
    uiBloomPerShot: 13.5,
    uiBloomCap: 28,
    bloomRecoverRate: 6.8,
  },
  vykhlop: {
    pitchBase: 0.098,
    yawAmplitude: 0.022,
    yawBias: 0.0036,
    burstEscalation: 0.16,
    burstCap: 2,
    pitchRecoverRate: 7.2,
    yawRecoverRate: 7.5,
    uiBloomPerShot: 15.0,
    uiBloomCap: 28,
    bloomRecoverRate: 6.2,
  },
};

export interface WeaponRecoilStepResult {
  pitchKickRad: number;
  yawKickRad: number;
  uiBloomPx: number;
  pitchRecoverRate: number;
  yawRecoverRate: number;
  bloomRecoverRate: number;
  bloomCapPx: number;
}

export function computeWeaponRecoilStep(params: {
  chassis: WeaponChassisId;
  muzzle: MuzzleId;
  underbarrel: UnderbarrelId;
  ads: boolean;
  crouching: boolean;
  burstIndex: number;
  jitterSample?: number; // [0, 1)
}): WeaponRecoilStepResult {
  const profile = WEAPON_RECOIL_PROFILES[params.chassis];
  const burstSteps = Math.max(0, Math.min(profile.burstCap, params.burstIndex));
  const burstScale = 1 + burstSteps * profile.burstEscalation;

  let pitchMult = 1.0;
  let yawMult = 1.0;
  let bloomMult = 1.0;

  if (params.chassis !== 'vykhlop') {
    if (params.muzzle === 'suppressor') {
      pitchMult *= 0.9;
      yawMult *= 0.88;
      bloomMult *= 0.9;
    } else if (params.muzzle === 'compensator') {
      pitchMult *= 0.82;
      yawMult *= 0.64;
      bloomMult *= 0.78;
    } else {
      // Tactical brake
      pitchMult *= 0.76;
      yawMult *= 0.86;
      bloomMult *= 0.86;
    }
  }

  if (params.underbarrel === 'vertical_grip') {
    pitchMult *= 0.78;
    yawMult *= 0.88;
    bloomMult *= 0.88;
  } else if (params.underbarrel === 'angled_grip') {
    pitchMult *= 0.92;
    yawMult *= 0.92;
    bloomMult *= 0.94;
  } else if (params.underbarrel === 'laser') {
    bloomMult *= 0.72;
  }

  const stancePitchMult = (params.ads ? 0.64 : 1.0) * (params.crouching ? 0.74 : 1.0);
  const stanceYawMult = (params.ads ? 0.56 : 1.0) * (params.crouching ? 0.76 : 1.0);
  const stanceBloomMult = (params.ads ? 0.5 : 1.0) * (params.crouching ? 0.78 : 1.0);

  const sample =
    typeof params.jitterSample === 'number' && Number.isFinite(params.jitterSample)
      ? Math.max(0, Math.min(0.9999, params.jitterSample))
      : Math.random();
  // Alternate left/right kick subtly across sustained bursts + continuous jitter
  const sign = burstSteps % 2 === 0 ? 1 : -1;
  const centered = (sample - 0.5) * 2;
  const yawKickRad =
    (profile.yawBias + centered * profile.yawAmplitude * 0.72 + sign * profile.yawAmplitude * 0.28) *
    yawMult *
    stanceYawMult *
    (1 + burstSteps * profile.burstEscalation * 0.55);

  const pitchKickRad = profile.pitchBase * pitchMult * stancePitchMult * burstScale;
  const uiBloomPx = profile.uiBloomPerShot * bloomMult * stanceBloomMult * (1 + burstSteps * 0.08);

  return {
    pitchKickRad: Number(pitchKickRad.toFixed(5)),
    yawKickRad: Number(yawKickRad.toFixed(5)),
    uiBloomPx: Number(uiBloomPx.toFixed(2)),
    pitchRecoverRate: profile.pitchRecoverRate,
    yawRecoverRate: profile.yawRecoverRate,
    bloomRecoverRate: profile.bloomRecoverRate,
    bloomCapPx: profile.uiBloomCap,
  };
}

export interface WeaponRecoilRecoveryInput {
  recoilPitch: number;
  recoilYaw: number;
  recoilKickImpulse: number;
  recoilRollImpulse: number;
  recoilFovPunch: number;
  pitchRecoverRate: number;
  yawRecoverRate: number;
  wantsFire: boolean;
  timeSinceLastShotSec: number;
  horizSpeed: number;
  dt: number;
}

export interface WeaponRecoilRecoveryResult {
  recoilPitch: number;
  recoilYaw: number;
  recoilKickImpulse: number;
  recoilRollImpulse: number;
  recoilFovPunch: number;
}

export function dampWeaponRecoilState(
  input: WeaponRecoilRecoveryInput
): WeaponRecoilRecoveryResult {
  const dt = Math.max(0, Math.min(0.1, input.dt));
  const moveBlend =
    !input.wantsFire && input.horizSpeed > 0.25
      ? Math.min(1, Math.max(0, (input.timeSinceLastShotSec - 0.06) / 0.12)) *
        Math.min(1, (input.horizSpeed - 0.25) / 1.5)
      : 0;

  const pitchRate =
    input.pitchRecoverRate + Math.max(0, 20 - input.pitchRecoverRate) * moveBlend;
  const yawRate =
    input.yawRecoverRate + Math.max(0, 20 - input.yawRecoverRate) * moveBlend;
  const kickRate = 12.5 + (28 - 12.5) * moveBlend;
  const rollRate = 14 + (32 - 14) * moveBlend;
  const fovRate = 15 + (28 - 15) * moveBlend;

  let recoilPitch = input.recoilPitch * Math.exp(-pitchRate * dt);
  let recoilYaw = input.recoilYaw * Math.exp(-yawRate * dt);
  let recoilKickImpulse = input.recoilKickImpulse * Math.exp(-kickRate * dt);
  let recoilRollImpulse = input.recoilRollImpulse * Math.exp(-rollRate * dt);
  let recoilFovPunch = input.recoilFovPunch * Math.exp(-fovRate * dt);

  if (Math.abs(recoilPitch) < 0.00025) recoilPitch = 0;
  if (Math.abs(recoilYaw) < 0.00025) recoilYaw = 0;
  if (Math.abs(recoilKickImpulse) < 0.005) recoilKickImpulse = 0;
  if (Math.abs(recoilRollImpulse) < 0.0005) recoilRollImpulse = 0;
  if (recoilFovPunch < 0.01) recoilFovPunch = 0;

  return {
    recoilPitch,
    recoilYaw,
    recoilKickImpulse,
    recoilRollImpulse,
    recoilFovPunch,
  };
}

export interface WeaponBobState {
  bobPhase: number;
  currentBobFreq: number;
  currentBobAmp: number;
  sprintBlend: number;
  sprintVel?: number;
}

export const MAX_SPRINT_BOB_FREQ = 7.6;
export const SPRINT_STAMINA_EXHAUST_THRESHOLD = 5;
export const SPRINT_STAMINA_RECOVER_THRESHOLD = 18;

export interface SprintStaminaStepResult {
  stamina: number;
  staminaExhausted: boolean;
  sprinting: boolean;
}

export function stepSprintStaminaState(params: {
  stamina: number;
  staminaExhausted: boolean;
  sprintRequested: boolean;
  isGrounded: boolean;
  dt: number;
}): SprintStaminaStepResult {
  const dt = Math.max(0, Math.min(0.05, params.dt));
  let stamina = Math.max(0, Math.min(100, params.stamina));
  let staminaExhausted = params.staminaExhausted;

  if (stamina <= SPRINT_STAMINA_EXHAUST_THRESHOLD) {
    staminaExhausted = true;
  } else if (staminaExhausted && stamina >= SPRINT_STAMINA_RECOVER_THRESHOLD) {
    staminaExhausted = false;
  }

  const sprinting = params.sprintRequested && !staminaExhausted;

  if (sprinting && params.isGrounded) {
    stamina = Math.max(0, stamina - dt * 22);
    if (stamina <= SPRINT_STAMINA_EXHAUST_THRESHOLD) {
      staminaExhausted = true;
    }
  } else if (!sprinting) {
    stamina = Math.min(100, stamina + dt * 16);
    if (staminaExhausted && stamina >= SPRINT_STAMINA_RECOVER_THRESHOLD) {
      staminaExhausted = false;
    }
  }

  return {
    stamina,
    staminaExhausted,
    sprinting,
  };
}

export function stepWeaponBobState(
  state: WeaponBobState,
  params: {
    horizSpeed: number;
    isGrounded: boolean;
    sprinting: boolean;
    reloading: boolean;
    ads: boolean;
    adsBlend?: number;
    dt: number;
  }
): void {
  const dt = Math.max(0, Math.min(0.05, params.dt));
  const groundSpeed = params.isGrounded ? Math.max(0, params.horizSpeed) : 0;
  const moveRatio = Math.min(1, groundSpeed / 4.2);
  const adsWeight = Math.max(0, Math.min(1, params.adsBlend ?? (params.ads ? 1 : 0)));

  // Target frequency capped at MAX_SPRINT_BOB_FREQ so Shift speed changes stay weighted and jitter-free
  const rawTargetFreq =
    groundSpeed > 0.15
      ? params.sprinting
        ? Math.min(MAX_SPRINT_BOB_FREQ, 5.9 + (groundSpeed / 6.4) * 1.7)
        : 4.8 + moveRatio * 1.6
      : 0;
  const targetFreq = Math.min(MAX_SPRINT_BOB_FREQ, rawTargetFreq);

  const rawTargetAmp =
    groundSpeed > 0.15
      ? (params.sprinting ? 1.12 : 1.0) * moveRatio * (1 - 0.72 * adsWeight)
      : 0;

  const targetSprintBlend =
    params.sprinting && !params.reloading && groundSpeed > 0.85 ? 1 : 0;

  const freqK = 1 - Math.exp(-5.5 * dt);
  const ampK = 1 - Math.exp(-6.0 * dt);

  state.currentBobFreq =
    state.currentBobFreq + (targetFreq - state.currentBobFreq) * freqK;
  state.currentBobAmp =
    state.currentBobAmp + (rawTargetAmp - state.currentBobAmp) * ampK;

  // Critically-damped 2nd-order spring for sprint pose blend: C1 velocity continuity
  // prevents sawtooth direction snaps when Shift is tapped or spammed mid-stride.
  const omega = 8.5;
  const offset0 = state.sprintBlend - targetSprintBlend;
  const vel0 = state.sprintVel ?? 0;
  const expTerm = Math.exp(-omega * dt);
  const nextOffset = (offset0 + (vel0 + omega * offset0) * dt) * expTerm;
  let nextVel = (vel0 - (vel0 + omega * offset0) * omega * dt) * expTerm;
  let nextSprintBlend = targetSprintBlend + nextOffset;

  if (nextSprintBlend <= 0) {
    nextSprintBlend = 0;
    if (nextVel < 0) nextVel = 0;
  } else if (nextSprintBlend >= 1) {
    nextSprintBlend = 1;
    if (nextVel > 0) nextVel = 0;
  }

  if (
    Math.abs(nextSprintBlend - targetSprintBlend) < 0.001 &&
    Math.abs(nextVel) < 0.004
  ) {
    nextSprintBlend = targetSprintBlend;
    nextVel = 0;
  }

  state.sprintBlend = nextSprintBlend;
  state.sprintVel = nextVel;

  if (state.currentBobFreq < 0.01 && targetFreq === 0) state.currentBobFreq = 0;
  if (state.currentBobAmp < 0.002 && rawTargetAmp === 0) state.currentBobAmp = 0;

  // Incremental phase accumulation prevents any phase jump when toggling/spamming Shift
  state.bobPhase += state.currentBobFreq * dt;
  const periodWrap = Math.PI * 200; // Exact multiple of 4*PI so 0.5x & 1x trig stay continuous
  if (state.bobPhase >= periodWrap) {
    state.bobPhase -= periodWrap;
  }
}

export interface WeaponViewModelTransformInput {
  adsOffsetX: number;
  adsOffsetY: number;
  adsOffsetZ: number;
  adsBlend: number;
  reloading: boolean;
  reloadProgress: number;
  bobState: WeaponBobState;
  camYawVel: number;
  camPitchVel: number;
  recoilPitch: number;
  recoilKickImpulse: number;
  recoilRollImpulse: number;
}

export interface WeaponViewModelTransform {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

export function computeWeaponViewModelTransform(
  input: WeaponViewModelTransformInput
): WeaponViewModelTransform {
  const adsWeight = Math.max(0, Math.min(1, input.adsBlend));
  const lerpVal = (a: number, b: number, t: number) => a + (b - a) * t;
  const clampVal = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(max, v));

  // 1. Hip <-> ADS base carry pose
  let x = lerpVal(0.16, input.adsOffsetX, adsWeight);
  let y = lerpVal(-0.15, input.adsOffsetY, adsWeight);
  let z = lerpVal(-0.32, input.adsOffsetZ, adsWeight);
  let rx = 0;
  let ry = 0;
  let rz = 0;

  // 2. Reload dip vs critically-damped tactical sprint carry pose
  if (input.reloading) {
    const p = clampVal(input.reloadProgress, 0, 1);
    const dip = Math.sin(p * Math.PI);
    y -= dip * 0.09;
    rx = -dip * 0.35;
    rz = dip * 0.42;
  } else {
    const sb = clampVal(input.bobState.sprintBlend, 0, 1);
    if (sb > 0.0005) {
      x = lerpVal(x, 0.115, sb);
      y = lerpVal(y, -0.178, sb);
      z = lerpVal(z, -0.275, sb);
      rx = lerpVal(rx, -0.16, sb);
      ry = lerpVal(ry, 0.30, sb);
      rz = lerpVal(rz, 0.14, sb);
    }
  }

  // 3. Smooth turn-lag inertia (continuous adsWeight scaling)
  const lagScale = lerpVal(1.0, 0.32, adsWeight);
  const lagYaw = clampVal(-input.camYawVel * 0.0065, -0.045, 0.045) * lagScale;
  const lagPitch = clampVal(input.camPitchVel * 0.0055, -0.035, 0.035) * lagScale;
  x += lagYaw * 0.35;
  y -= lagPitch * 0.25;
  ry += lagYaw;
  rx += lagPitch;

  // 4. Continuous incremental-phase figure-8 stride sway
  const swayAmt = input.bobState.currentBobAmp * lerpVal(0.011, 0.003, adsWeight);
  x += Math.cos(input.bobState.bobPhase * 0.5) * swayAmt;
  y += Math.sin(input.bobState.bobPhase) * 0.55 * swayAmt;

  // 5. Crisp weapon-distinct bolt kickback & muzzle rise (decoupled from Shift)
  const kickScale = lerpVal(0.058, 0.036, adsWeight);
  const liftScale = lerpVal(0.012, 0.006, adsWeight);
  const riseScale = lerpVal(0.135, 0.068, adsWeight);
  const kick = Math.min(0.11, input.recoilPitch * 0.68) + input.recoilKickImpulse * kickScale;
  z += kick;
  y += input.recoilKickImpulse * liftScale;
  rx += input.recoilPitch * 1.45 + input.recoilKickImpulse * riseScale;
  rz += input.recoilRollImpulse * 1.1;

  return { x, y, z, rx, ry, rz };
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
  difficulty?: MatchDifficulty;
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
    difficulty = 'veteran',
  } = params;

  const diffAccMult = difficulty === 'hardcore' ? 1.24 : difficulty === 'tactical' ? 0.78 : 1.0;
  const diffDmgMult = difficulty === 'hardcore' ? 1.3 : difficulty === 'tactical' ? 0.78 : 1.0;
  const diffPaceMult = difficulty === 'hardcore' ? 0.84 : difficulty === 'tactical' ? 1.16 : 1.0;

  const baseAcc = Math.max(0.1, Math.min(0.46, 0.46 - distance * 0.013));
  const crouchMult = playerCrouching ? 0.66 : 1.0;
  const moveMult = playerMovingSpeed > 2.0 ? 0.76 : 1.0;
  const leanMult = playerLeaning ? 0.8 : 1.0;
  // Phone/touch controls retain fairer bot miss rates while staying tense
  const touchMult = touchEnabled ? 0.56 : 0.86;
  const waveAccBonus = endless && wave > 1 ? Math.min(0.14, (wave - 1) * 0.018) : 0;

  const hitChance = Math.max(
    0.06,
    Math.min(0.62, (baseAcc * crouchMult * moveMult * leanMult * touchMult + waveAccBonus) * diffAccMult)
  );

  const baseDmg = archetype === 'heavy' ? 13 : archetype === 'flanker' ? 8 : 10;
  const waveDmgBonus = endless && wave > 1 ? Math.min(6, Math.floor((wave - 1) * 0.85)) : 0;
  const rawDmg = (baseDmg + waveDmgBonus) * diffDmgMult;
  const damage = touchEnabled ? Math.max(5, Math.round(rawDmg * 0.76)) : Math.max(6, Math.round(rawDmg));

  const baseCooldown = archetype === 'heavy' ? 1.65 : archetype === 'flanker' ? 1.2 : 1.4;
  const wavePaceScale = endless && wave > 1 ? Math.max(0.76, 1 - (wave - 1) * 0.03) : 1;
  const cooldownSec = (touchEnabled ? baseCooldown * 1.24 : baseCooldown) * wavePaceScale * diffPaceMult;

  const baseTelegraph = archetype === 'heavy' ? 0.54 : 0.42;
  const telegraphSec = (touchEnabled ? baseTelegraph + 0.14 : baseTelegraph) * wavePaceScale * diffPaceMult;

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

export const SANDBOX_STREET_DUMMY_SPAWNS: ReadonlyArray<{
  x: number;
  z: number;
  archetype: EnemyArchetype;
  label: string;
}> = [
  { x: 2.6, z: 33.2, archetype: 'rifleman', label: 'Avenue 7.5m' },
  { x: -1.8, z: 25.0, archetype: 'flanker', label: 'Sedan 15.5m' },
  { x: -3.2, z: 16.5, archetype: 'heavy', label: 'Armored 24m' },
  { x: 1.8, z: 4.0, archetype: 'rifleman', label: 'Crosswalk 36m' },
  { x: -16.8, z: 2.0, archetype: 'flanker', label: 'West Alley' },
  { x: 15.0, z: 8.2, archetype: 'rifleman', label: 'Storefront Glass' },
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

const ENDLESS_STREET_SPAWNS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -15.5, z: 19.5 },
  { x: 0.0, z: 21.0 },
  { x: 14.0, z: 20.0 },
  { x: 4.0, z: 29.0 },
  { x: -30.5, z: 6.0 },
  { x: -15.5, z: 2.5 },
  { x: -21.0, z: -7.0 },
  { x: -32.0, z: -26.0 },
  { x: -21.5, z: -17.5 },
  { x: -11.5, z: -24.5 },
  { x: 31.5, z: 2.5 },
  { x: 13.0, z: 2.0 },
  { x: 16.5, z: -7.2 },
  { x: 32.5, z: -24.5 },
  { x: 14.5, z: -24.5 },
  { x: 21.5, z: -24.5 },
  { x: -3.2, z: -7.0 },
  { x: 3.2, z: -21.5 },
];

export function generateEndlessWaveSpawns(
  wave: number,
  playerX: number,
  playerZ: number,
  rng: () => number = Math.random,
  map: SandboxMapId = 'compound',
  density: MatchEnemyDensity = 'standard'
): EndlessSpawnPoint[] {
  const cfg = computeEndlessWaveConfig(wave);
  const archetypes: EnemyArchetype[] = [];
  for (let i = 0; i < cfg.heavyCount; i++) archetypes.push('heavy');
  for (let i = 0; i < cfg.flankerCount; i++) archetypes.push('flanker');
  for (let i = 0; i < cfg.riflemanCount; i++) archetypes.push('rifleman');

  if (density === 'light' && archetypes.length > 3) {
    archetypes.pop();
  } else if (density === 'heavy') {
    archetypes.push(wave % 2 === 0 ? 'flanker' : 'rifleman');
    if (wave >= 3) archetypes.push('rifleman');
  }

  const baseSpots = map === 'street' ? ENDLESS_STREET_SPAWNS : ENDLESS_ARENA_SPAWNS;

  // Prefer spawn points at least 9.5m from player; fall back to farthest spots if needed
  const sortedByDist = [...baseSpots]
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
  'adsFireButton',
  'jumpButton',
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
  adsFireButton: 'Fire While Aiming',
  jumpButton: 'Jump [SPACE]',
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
  adsFireButton: { xPct: 75, yPct: 74, scale: 1.0, opacity: 1.0 },
  jumpButton: { xPct: 90, yPct: 48, scale: 1.0, opacity: 1.0 },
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
      (parsed.d.length !== HUD_CONTROL_IDS.length &&
        parsed.d.length !== 10 &&
        parsed.d.length !== 11) ||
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

export const DEFAULT_CROSSHAIR_CONFIG: CrosshairConfig = {
  style: 'cross',
  size: 6,
  thickness: 1.5,
  gap: 5,
  color: '#f8fafc',
  centerDot: true,
  opacity: 0.85,
};

export const CROSSHAIR_STYLES: ReadonlyArray<CrosshairStyle> = [
  'cross',
  'dot',
  't_cross',
  'circle',
];

export function clampCrosshairConfig(
  raw?: Partial<CrosshairConfig> | null
): CrosshairConfig {
  const style: CrosshairStyle =
    raw?.style && CROSSHAIR_STYLES.includes(raw.style)
      ? raw.style
      : DEFAULT_CROSSHAIR_CONFIG.style;
  const size =
    typeof raw?.size === 'number' && Number.isFinite(raw.size)
      ? Number(Math.max(3, Math.min(18, raw.size)).toFixed(1))
      : DEFAULT_CROSSHAIR_CONFIG.size;
  const thickness =
    typeof raw?.thickness === 'number' && Number.isFinite(raw.thickness)
      ? Number(Math.max(1, Math.min(4, raw.thickness)).toFixed(1))
      : DEFAULT_CROSSHAIR_CONFIG.thickness;
  const gap =
    typeof raw?.gap === 'number' && Number.isFinite(raw.gap)
      ? Number(Math.max(0, Math.min(12, raw.gap)).toFixed(1))
      : DEFAULT_CROSSHAIR_CONFIG.gap;
  const opacity =
    typeof raw?.opacity === 'number' && Number.isFinite(raw.opacity)
      ? Number(Math.max(0.25, Math.min(1.0, raw.opacity)).toFixed(2))
      : DEFAULT_CROSSHAIR_CONFIG.opacity;
  const color =
    typeof raw?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color
      : DEFAULT_CROSSHAIR_CONFIG.color;
  const centerDot =
    typeof raw?.centerDot === 'boolean'
      ? raw.centerDot
      : DEFAULT_CROSSHAIR_CONFIG.centerDot;

  return { style, size, thickness, gap, color, centerDot, opacity };
}

export const DEFAULT_AUDIO_VOLUMES: AudioVolumeSettings = {
  master: 0.85,
  sfx: 1.0,
  ambient: 1.0,
  music: 0.5,
};

export function clampAudioVolumes(
  raw?: Partial<AudioVolumeSettings> | null
): AudioVolumeSettings {
  const clamp01 = (v: unknown, fb: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Number(Math.max(0, Math.min(1, v)).toFixed(2))
      : fb;

  return {
    master: clamp01(raw?.master, DEFAULT_AUDIO_VOLUMES.master),
    sfx: clamp01(raw?.sfx, DEFAULT_AUDIO_VOLUMES.sfx),
    ambient: clamp01(raw?.ambient, DEFAULT_AUDIO_VOLUMES.ambient),
    music: clamp01(raw?.music, DEFAULT_AUDIO_VOLUMES.music),
  };
}

export const KEYBIND_ACTIONS: ReadonlyArray<KeybindAction> = [
  'forward',
  'backward',
  'left',
  'right',
  'jump',
  'sprint',
  'crouch',
  'leanLeft',
  'leanRight',
  'reload',
  'flashlight',
  'irVision',
  'pause',
  'resetDummies',
];

export const DEFAULT_KEYBINDS: KeybindMap = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  leanLeft: 'KeyQ',
  leanRight: 'KeyE',
  reload: 'KeyR',
  flashlight: 'KeyF',
  irVision: 'KeyV',
  pause: 'Escape',
  resetDummies: 'KeyG',
};

export function cloneDefaultKeybinds(): KeybindMap {
  return { ...DEFAULT_KEYBINDS };
}

export function clampKeybinds(
  raw?: Partial<Record<KeybindAction, unknown>> | null
): KeybindMap {
  const out = cloneDefaultKeybinds();
  if (!raw || typeof raw !== 'object') return out;
  for (const action of KEYBIND_ACTIONS) {
    const val = raw[action];
    if (typeof val === 'string' && val.trim().length > 0 && val.length <= 24) {
      out[action] = val.trim();
    }
  }
  return out;
}

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '---';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  const map: Record<string, string> = {
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Space: 'SPACE',
    Escape: 'ESC',
    Tab: 'TAB',
    CapsLock: 'CAPS',
    Enter: 'ENTER',
    Backspace: 'BKSP',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
  };
  return map[code] ?? code.toUpperCase();
}

export const DECAL_LIFETIME_SEC = 180;
export const DECAL_FADE_DURATION_SEC = 6;

export function computeDecalFadeAlpha(
  ageSec: number,
  lifetimeSec = DECAL_LIFETIME_SEC,
  fadeSec = DECAL_FADE_DURATION_SEC
): number {
  if (!Number.isFinite(ageSec) || ageSec < 0) return 1;
  if (ageSec >= lifetimeSec) return 0;
  const fadeStart = Math.max(0, lifetimeSec - Math.max(0.01, fadeSec));
  if (ageSec <= fadeStart) return 1;
  const remaining = Math.max(0, lifetimeSec - ageSec);
  return Number(Math.max(0, Math.min(1, remaining / Math.max(0.01, fadeSec))).toFixed(4));
}

export function hasEnemyHeadArmor(
  archetype: EnemyArchetype,
  isPriorityTarget = false
): boolean {
  return archetype === 'heavy' || archetype === 'rifleman' || isPriorityTarget;
}

export interface ViewportCompensationResult {
  needsCompensation: boolean;
  leftPx: number;
  topPx: number;
  widthPx: number;
  heightPx: number;
}

export function computeZoomCompensatedViewportRect(params: {
  rectLeft: number;
  rectTop: number;
  rectWidth: number;
  rectHeight: number;
  offsetWidth: number;
  offsetHeight: number;
  viewportWidth: number;
  viewportHeight: number;
}): ViewportCompensationResult {
  const {
    rectLeft,
    rectTop,
    rectWidth,
    rectHeight,
    offsetWidth,
    offsetHeight,
    viewportWidth,
    viewportHeight,
  } = params;

  if (
    rectWidth <= 0 ||
    rectHeight <= 0 ||
    offsetWidth <= 0 ||
    offsetHeight <= 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return {
      needsCompensation: false,
      leftPx: 0,
      topPx: 0,
      widthPx: Math.max(0, viewportWidth),
      heightPx: Math.max(0, viewportHeight),
    };
  }

  const needsCompensation =
    Math.abs(rectWidth - viewportWidth) > 0.5 ||
    Math.abs(rectHeight - viewportHeight) > 0.5 ||
    Math.abs(rectLeft) > 0.5 ||
    Math.abs(rectTop) > 0.5;

  if (!needsCompensation) {
    return {
      needsCompensation: false,
      leftPx: 0,
      topPx: 0,
      widthPx: viewportWidth,
      heightPx: viewportHeight,
    };
  }

  const pxPerCssX = rectWidth / offsetWidth;
  const pxPerCssY = rectHeight / offsetHeight;
  return {
    needsCompensation: true,
    leftPx: Number((-rectLeft / pxPerCssX).toFixed(2)),
    topPx: Number((-rectTop / pxPerCssY).toFixed(2)),
    widthPx: Math.ceil(viewportWidth / pxPerCssX),
    heightPx: Math.ceil(viewportHeight / pxPerCssY),
  };
}

export function computeHudDragPercent(params: {
  startXPct: number;
  startYPct: number;
  startClientX: number;
  startClientY: number;
  clientX: number;
  clientY: number;
  containerWidth: number;
  containerHeight: number;
}): { xPct: number; yPct: number } {
  const w = Math.max(1, params.containerWidth);
  const h = Math.max(1, params.containerHeight);
  const dxPct = ((params.clientX - params.startClientX) / w) * 100;
  const dyPct = ((params.clientY - params.startClientY) / h) * 100;
  const xPct = Math.max(0, Math.min(100, params.startXPct + dxPct));
  const yPct = Math.max(0, Math.min(100, params.startYPct + dyPct));
  return {
    xPct: Number(xPct.toFixed(2)),
    yPct: Number(yPct.toFixed(2)),
  };
}

export const MATCH_MAP_IDS: ReadonlyArray<SandboxMapId> = ['compound', 'street'];
export const MATCH_DIFFICULTIES: ReadonlyArray<MatchDifficulty> = ['tactical', 'veteran', 'hardcore'];
export const MATCH_ENEMY_DENSITIES: ReadonlyArray<MatchEnemyDensity> = ['light', 'standard', 'heavy'];
export const MATCH_SUPPLY_MODES: ReadonlyArray<MatchSupplyMode> = ['scarce', 'standard', 'abundant'];

export const MATCH_MAP_ASSETS: Record<
  SandboxMapId,
  { previewUrl: string; mapCode: string; gridDimensions: string }
> = {
  compound: {
    previewUrl: '/assets/aistudio/night_compound_facfec40.jpg',
    mapCode: 'CMP-01',
    gridDimensions: '45 × 45m',
  },
  street: {
    previewUrl: '/assets/aistudio/urban_street_774b7dd7.jpg',
    mapCode: 'STR-02',
    gridDimensions: '80 × 90m',
  },
};

export const DEFAULT_MATCH_SETUP: MatchSetupConfig = {
  mode: 'standard',
  map: 'compound',
  difficulty: 'veteran',
  enemyDensity: 'standard',
  supplyMode: 'standard',
  sandboxBots: true,
};

export function getDefaultMapForMode(mode: GameMode): SandboxMapId {
  return mode === 'target_hunt' ? 'street' : 'compound';
}

export function clampMatchSetupConfig(
  raw: Partial<MatchSetupConfig> | null | undefined
): MatchSetupConfig {
  const mode: GameMode =
    raw?.mode === 'target_hunt' ||
    raw?.mode === 'endless' ||
    raw?.mode === 'sandbox' ||
    raw?.mode === 'standard'
      ? raw.mode
      : DEFAULT_MATCH_SETUP.mode;
  const map: SandboxMapId =
    raw?.map === 'street' || raw?.map === 'compound' ? raw.map : getDefaultMapForMode(mode);
  const difficulty: MatchDifficulty =
    raw?.difficulty === 'tactical' ||
    raw?.difficulty === 'hardcore' ||
    raw?.difficulty === 'veteran'
      ? raw.difficulty
      : DEFAULT_MATCH_SETUP.difficulty;
  const enemyDensity: MatchEnemyDensity =
    raw?.enemyDensity === 'light' ||
    raw?.enemyDensity === 'heavy' ||
    raw?.enemyDensity === 'standard'
      ? raw.enemyDensity
      : DEFAULT_MATCH_SETUP.enemyDensity;
  const supplyMode: MatchSupplyMode =
    raw?.supplyMode === 'scarce' ||
    raw?.supplyMode === 'abundant' ||
    raw?.supplyMode === 'standard'
      ? raw.supplyMode
      : DEFAULT_MATCH_SETUP.supplyMode;
  const sandboxBots =
    typeof raw?.sandboxBots === 'boolean' ? raw.sandboxBots : DEFAULT_MATCH_SETUP.sandboxBots;

  return {
    mode,
    map,
    difficulty,
    enemyDensity,
    supplyMode,
    sandboxBots,
  };
}

export function computeMatchSupplyMultiplier(supplyMode: MatchSupplyMode): number {
  if (supplyMode === 'scarce') return 0.6;
  if (supplyMode === 'abundant') return 1.5;
  return 1.0;
}

export function applyMatchDensityToSpawns<
  T extends { x: number; z: number; archetype: EnemyArchetype; isPriorityTarget?: boolean },
>(spawns: ReadonlyArray<T>, density: MatchEnemyDensity): T[] {
  const cloned = spawns.map((s) => ({ ...s }));
  if (density === 'standard' || cloned.length === 0) {
    return cloned;
  }

  if (density === 'light') {
    const priority = cloned.filter((s) => s.isPriorityTarget);
    const regular = cloned.filter((s) => !s.isPriorityTarget);
    if (regular.length <= 2) return cloned;
    const keepRegularCount = Math.max(
      priority.length > 0 ? Math.max(1, Math.floor(regular.length * 0.6)) : 3,
      Math.ceil(regular.length * 0.72)
    );
    return [...priority, ...regular.slice(0, keepRegularCount)];
  }

  // 'heavy': add tactical flanking/rifleman reinforcements around non-priority anchor points
  const regular = cloned.filter((s) => !s.isPriorityTarget);
  const anchors = regular.length > 0 ? regular : cloned;
  const extraCount = Math.max(1, Math.min(4, Math.ceil(cloned.length * 0.35)));
  const extras: T[] = [];
  for (let i = 0; i < extraCount; i++) {
    const anchor = anchors[i % anchors.length];
    const signX = i % 2 === 0 ? 1 : -1;
    extras.push({
      ...anchor,
      x: Number((anchor.x + signX * 1.45).toFixed(2)),
      z: Number((anchor.z - 0.85).toFixed(2)),
      archetype: i % 3 === 1 ? 'flanker' : 'rifleman',
      isPriorityTarget: false,
    });
  }
  return [...cloned, ...extras];
}

export const DEFAULT_PLAYER_PROFILE: PlayerProfileStats = {
  playerName: 'Player',
  playerId: 0,
  matchesPlayed: 0,
  victories: 0,
  eliminations: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  bestScore: 0,
};

export function clampPlayerProfileStats(
  raw?: Partial<PlayerProfileStats> | null
): PlayerProfileStats {
  const nonNegInt = (v: unknown, fb = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : fb;

  return {
    playerName:
      typeof raw?.playerName === 'string' && raw.playerName.trim().length > 0
        ? raw.playerName.trim().slice(0, 24)
        : DEFAULT_PLAYER_PROFILE.playerName,
    playerId:
      typeof raw?.playerId === 'number' && Number.isFinite(raw.playerId)
        ? Math.max(0, Math.round(raw.playerId))
        : DEFAULT_PLAYER_PROFILE.playerId,
    matchesPlayed: nonNegInt(raw?.matchesPlayed),
    victories: nonNegInt(raw?.victories),
    eliminations: nonNegInt(raw?.eliminations),
    headshots: nonNegInt(raw?.headshots),
    shotsFired: nonNegInt(raw?.shotsFired),
    shotsHit: nonNegInt(raw?.shotsHit),
    bestScore: nonNegInt(raw?.bestScore),
  };
}

export function recordRunToPlayerProfile(
  current: PlayerProfileStats,
  summary: EndRunSummary
): PlayerProfileStats {
  const base = clampPlayerProfileStats(current);
  const runFired = Math.max(0, Math.round(summary.shotsFired ?? 0));
  const runHit = Math.max(0, Math.min(runFired, Math.round(summary.shotsHit ?? 0)));
  return {
    ...base,
    matchesPlayed: base.matchesPlayed + 1,
    victories: base.victories + (summary.victory ? 1 : 0),
    eliminations: base.eliminations + Math.max(0, Math.round(summary.hostilesNeutralized)),
    headshots: base.headshots + Math.max(0, Math.round(summary.headshots)),
    shotsFired: base.shotsFired + runFired,
    shotsHit: base.shotsHit + runHit,
    bestScore: Math.max(base.bestScore, Math.round(summary.score), Math.round(summary.bestScore)),
  };
}

export interface GlassShardPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  bounces: number;
  settled: boolean;
  halfThick: number;
  ageSec: number;
  lifeSec: number;
}

export interface GlassShardStepResult {
  expired: boolean;
  scale: number;
  landedOnFloor: boolean;
}

export const GLASS_SHARD_GRAVITY = 14.5;
export const GLASS_SHARD_DEFAULT_LIFE_SEC = 30;
export const GLASS_SHARD_FADE_SEC = 0.85;

export function stepGlassShardPhysics(
  shard: GlassShardPhysicsState,
  groundY: number,
  rawDt: number
): GlassShardStepResult {
  const dt = Math.max(0, Math.min(0.05, rawDt));
  shard.ageSec += dt;

  if (shard.ageSec >= shard.lifeSec) {
    return { expired: true, scale: 0, landedOnFloor: false };
  }

  const remaining = shard.lifeSec - shard.ageSec;
  const scale =
    remaining < GLASS_SHARD_FADE_SEC
      ? Math.max(0, Math.min(1, remaining / GLASS_SHARD_FADE_SEC))
      : 1;

  const restY = groundY + Math.max(0.008, shard.halfThick) + 0.002;
  let landedOnFloor = false;

  if (shard.settled) {
    if (shard.y > restY + 0.03) {
      shard.settled = false;
    } else {
      shard.y = restY;
      return { expired: false, scale, landedOnFloor: false };
    }
  }

  shard.vy -= GLASS_SHARD_GRAVITY * dt;
  shard.x += shard.vx * dt;
  shard.y += shard.vy * dt;
  shard.z += shard.vz * dt;

  shard.rx += shard.vrx * dt;
  shard.ry += shard.vry * dt;
  shard.rz += shard.vrz * dt;

  if (shard.y <= restY) {
    shard.y = restY;
    if (shard.bounces < 2 && shard.vy < -0.75) {
      shard.vy = -shard.vy * 0.28;
      shard.vx *= 0.62;
      shard.vz *= 0.62;
      shard.vrx *= 0.45;
      shard.vry *= 0.55;
      shard.vrz *= 0.45;
      shard.bounces++;
      landedOnFloor = true;
    } else {
      shard.vy = 0;
      const targetRx = shard.rx >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const alignK = 1 - Math.exp(-16 * dt);
      shard.rx += (targetRx - shard.rx) * alignK;
      shard.rz += (0 - shard.rz) * alignK;

      const spinDamp = Math.exp(-12 * dt);
      shard.vrx *= spinDamp;
      shard.vrz *= spinDamp;
      shard.vry *= Math.exp(-5.5 * dt);

      const floorFric = Math.exp(-6.2 * dt);
      shard.vx *= floorFric;
      shard.vz *= floorFric;

      const horizSpeed = Math.hypot(shard.vx, shard.vz);
      if (horizSpeed < 0.075 && Math.abs(shard.vry) < 0.16) {
        shard.settled = true;
        shard.vx = 0;
        shard.vy = 0;
        shard.vz = 0;
        shard.vrx = 0;
        shard.vrz = 0;
        shard.vry = 0;
        shard.rx = targetRx;
        shard.rz = 0;
        shard.y = restY;
        landedOnFloor = true;
      }
    }
  } else {
    const airDrag = Math.exp(-0.45 * dt);
    shard.vx *= airDrag;
    shard.vz *= airDrag;
  }

  return { expired: false, scale, landedOnFloor };
}

export function applyGlassShardBulletImpulse(
  shard: GlassShardPhysicsState,
  params: {
    dirX: number;
    dirZ: number;
    impulseSpeed: number;
    popVy: number;
    spinVrx: number;
    spinVry: number;
    spinVrz: number;
  }
): void {
  let nx = params.dirX;
  let nz = params.dirZ;
  const len = Math.hypot(nx, nz);
  if (len > 1e-4) {
    nx /= len;
    nz /= len;
  } else {
    nx = 0;
    nz = -1;
  }

  shard.settled = false;
  shard.bounces = 0;
  shard.ageSec = Math.min(shard.ageSec, Math.max(0, shard.lifeSec - 12));
  shard.vx += nx * Math.max(0, params.impulseSpeed);
  shard.vz += nz * Math.max(0, params.impulseSpeed);
  shard.vy = Math.max(shard.vy, Math.max(0.2, params.popVy));
  shard.vrx += params.spinVrx;
  shard.vry += params.spinVry;
  shard.vrz += params.spinVrz;
}

export function orientSurfaceNormalTowardRay(
  nx: number,
  ny: number,
  nz: number,
  rayDirX: number,
  rayDirY: number,
  rayDirZ: number
): { x: number; y: number; z: number } {
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) return { x: 0, y: 1, z: 0 };
  let ox = nx / len;
  let oy = ny / len;
  let oz = nz / len;
  const dot = ox * rayDirX + oy * rayDirY + oz * rayDirZ;
  if (dot > 0) {
    ox = -ox;
    oy = -oy;
    oz = -oz;
  }
  return { x: ox || 0, y: oy || 0, z: oz || 0 };
}

export function applyGlassShardExplosionImpulse(
  shard: GlassShardPhysicsState,
  params: {
    centerX: number;
    centerZ: number;
    blastRadius: number;
    speedJitter?: number; // [0, 1)
    liftJitter?: number; // [0, 1)
    spinSampleX?: number; // [0, 1)
    spinSampleY?: number; // [0, 1)
    spinSampleZ?: number; // [0, 1)
    fallbackAngleRad?: number;
  }
): boolean {
  const dx = shard.x - params.centerX;
  const dz = shard.z - params.centerZ;
  const dist = Math.hypot(dx, dz);
  if (dist > params.blastRadius) return false;

  let nx = 0;
  let nz = 0;
  if (dist > 0.04) {
    nx = dx / dist;
    nz = dz / dist;
  } else {
    const angle = params.fallbackAngleRad ?? Math.random() * Math.PI * 2;
    nx = Math.cos(angle);
    nz = Math.sin(angle);
  }

  const falloff = Math.max(0.22, 1 - dist / (params.blastRadius + 0.5));
  const speedJ = params.speedJitter ?? Math.random();
  const liftJ = params.liftJitter ?? Math.random();
  const radialSpeed = (6.8 + speedJ * 4.4) * falloff;
  const liftVy = (2.6 + liftJ * 2.8) * falloff;

  const spinBase = 16 * falloff;
  const sx = ((params.spinSampleX ?? Math.random()) - 0.5) * spinBase;
  const sy = ((params.spinSampleY ?? Math.random()) - 0.5) * spinBase * 1.25;
  const sz = ((params.spinSampleZ ?? Math.random()) - 0.5) * spinBase;

  applyGlassShardBulletImpulse(shard, {
    dirX: nx,
    dirZ: nz,
    impulseSpeed: radialSpeed,
    popVy: liftVy,
    spinVrx: sx,
    spinVry: sy,
    spinVrz: sz,
  });

  return true;
}







