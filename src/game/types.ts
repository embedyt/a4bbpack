export type GameState = 'title' | 'playing' | 'dying' | 'extracting' | 'paused' | 'gameover';
export type GameMode = 'standard' | 'target_hunt' | 'endless' | 'sandbox';
export type TargetHuntZoneId =
  | 'outer_yard'
  | 'warehouse_wing'
  | 'command_block'
  | 'extraction_zone';
export type LanguageCode = 'uk' | 'ru' | 'en' | 'pl' | 'de';

export type WeaponChassisId = 'mk18' | 'mp7' | 'benelli' | 'vykhlop';
export type OpticId = 'holo' | 'red_dot' | 'iron';
export type MuzzleId = 'suppressor' | 'compensator' | 'brake';
export type UnderbarrelId = 'vertical_grip' | 'angled_grip' | 'laser';
export type FlashlightMode = 'high_lumen' | 'strobe';

export interface WeaponLoadout {
  chassis: WeaponChassisId;
  optic: OpticId;
  muzzle: MuzzleId;
  underbarrel: UnderbarrelId;
  flashlight: FlashlightMode;
}

export interface WeaponStats {
  name: string;
  caliber: string;
  damage: number;
  pellets: number;
  fireRateRpm: number;
  magSize: number;
  initialReserve: number;
  reloadTimeSec: number;
  recoilKick: number;
  hipSpread: number;
  adsSpread: number;
  adsFov: number;
  moveSpeedMult: number;
  soundDb: number;
  suppressed: boolean;
  integralSuppressor?: boolean;
  stoppingPowerPct: number;
  stoppingPowerSlowSec: number;
  stoppingPowerSpeedMult: number;
  minFalloff?: number;
  muzzleFlashScale: number;
  hasLaser: boolean;
  adsSpeedMult: number;
}

export type GraphicsPreset = 'auto' | 'eco' | 'balanced' | 'ultra';

export interface GraphicsConfig {
  resolvedTier: 'eco' | 'balanced' | 'ultra';
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  maxPointLights: number;
  maxParticles: number;
  simplifiedPhysics: boolean;
  bodycamGrain: boolean;
  bodycamPostFx: boolean;
}

export interface HudInertiaState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rollDeg: number;
  vRoll: number;
}

export type DestructibleKind = 'crate' | 'barrier' | 'glass' | 'drum' | 'door';

export type EnemyArchetype = 'rifleman' | 'flanker' | 'heavy';

export type EnemyAction = 'advance' | 'flank' | 'hold_cover' | 'telegraph' | 'fire';

export interface SandboxTelemetry {
  lastDamage: number;
  lastZone: 'none' | 'body' | 'head' | 'shield';
  lastDistanceM: number;
  shotsHit: number;
  totalDamage: number;
  dps: number;
  lastTtkSec: number | null;
  dummiesAlive: number;
  dummiesTotal: number;
}

export interface HudSnapshot {
  gameMode: GameMode;
  hp: number;
  maxHp: number;
  stamina: number;
  ammo: number;
  magSize: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  inspectingMag: boolean;
  elapsedSec: number;
  flashlightOn: boolean;
  irMode: boolean;
  ads: boolean;
  crouching: boolean;
  lean: -1 | 0 | 1;
  hostilesRemaining: number;
  hostilesTotal: number;
  priorityTargetsRemaining: number;
  priorityTargetsTotal: number;
  currentZoneId: TargetHuntZoneId | null;
  nextTargetZoneId: TargetHuntZoneId | null;
  nextTargetDistanceM: number | null;
  nextTargetBearingRad: number | null;
  wave: number;
  maxWaves: number;
  wavesCleared: number;
  score: number;
  headshots: number;
  coverDestroyed: number;
  hitMarkerType: 'none' | 'hit' | 'kill';
  hitMarkerHeadshot: boolean;
  damageFlash: number;
  damageAngleRad: number | null;
  statusBanner: string;
  extractionUnlocked: boolean;
  extractionDistanceM: number | null;
  extractionBearingRad: number | null;
  corridorUnlocked: boolean;
  corridorLabel: string;
  sectorTransitionProgress: number;
  deathProgress: number;
  extractionProgress: number;
  fps: number;
  postFxActive: boolean;
  sandbox: SandboxTelemetry | null;
}

export interface EndRunSummary {
  gameMode: GameMode;
  victory: boolean;
  score: number;
  bestScore: number;
  timeSec: number;
  hostilesNeutralized: number;
  hostilesTotal: number;
  priorityTargetsEliminated?: number;
  priorityTargetsTotal?: number;
  coverDestroyed: number;
  accuracyPct: number;
  headshots: number;
  waveReached: number;
  wavesCleared: number;
}

export type HudControlId =
  | 'fireZone'
  | 'moveJoystick'
  | 'fireButton'
  | 'adsButton'
  | 'reloadButton'
  | 'crouchButton'
  | 'leanLeftButton'
  | 'leanRightButton'
  | 'utilityBar'
  | 'pauseButton'
  | 'inspectButton';

export interface HudControlLayout {
  xPct: number;
  yPct: number;
  scale: number;
  opacity: number;
}

export type CustomHudLayout = Record<HudControlId, HudControlLayout>;

