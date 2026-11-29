import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { BodycamPostPipeline } from './bodycamPost';
import {
  CompoundLevelData,
  DestructibleEntity,
  buildCompoundLevel,
  buildCorridorPickupMesh,
  buildTargetHuntLevel,
} from './level';
import { EnemyRig, WeaponViewRig, buildEnemyRig, buildWeaponViewModel } from './models';
import {
  AimAssistCandidate,
  DEFAULT_CAMERA_AIM_ACCEL,
  DEFAULT_CAMERA_SENSITIVITY,
  DEFAULT_LOADOUT,
  MOBILE_CAMERA_SENS_ADS,
  MOBILE_CAMERA_SENS_HIP,
  SANDBOX_DUMMY_SPAWNS,
  TARGET_HUNT_PRIORITY_COUNT,
  TARGET_HUNT_RESUPPLY_SPOTS,
  advanceDestructibleHealth,
  calculateHitDamage,
  chooseEnemyAction,
  clampAimAcceleration,
  clampCameraSensitivity,
  computeAimAssistAdjustment,
  computeCorridorGuidance,
  computeEndlessWaveConfig,
  computeEnemyShotParams,
  computeExtractionGuidance,
  computeKnockbackImpulse,
  computeTargetGuidance,
  computeTouchAimLookDelta,
  computeWeaponStats,
  generateEndlessWaveSpawns,
  getGraphicsConfig,
  resolveCircleAABB,
  resolveTargetHuntZone,
  shouldAlertTargetHuntEnemy,
  stepHudInertiaSpring,
} from './rules';
import { ProceduralTextureSet, createProceduralTextures } from './textures';
import { detectInitialLanguage, getTranslations } from './i18n';
import {
  EndRunSummary,
  EnemyArchetype,
  GameMode,
  GameState,
  GraphicsPreset,
  HudInertiaState,
  HudSnapshot,
  LanguageCode,
  SandboxTelemetry,
  TargetHuntZoneId,
  WeaponLoadout,
  WeaponStats,
} from './types';

// Zero-GC scratch objects at module scope
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _hitNorm = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _normalMat = new THREE.Matrix3();
const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _spinQuat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _raycaster = new THREE.Raycaster();
const _color = new THREE.Color();

interface ActiveEnemy {
  id: number;
  archetype: EnemyArchetype;
  rig: EnemyRig;
  position: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  cooldownTimer: number;
  telegraphTimer: number;
  hitFlashTimer: number;
  muzzleTimer: number;
  flinchPitch: number;
  flinchYaw: number;
  ragdollElapsed: number;
  kbVelX: number;
  kbVelZ: number;
  fallSign: -1 | 1;
  torsoTwist: number;
  headSnap: number;
  collapseSide: -1 | 1;
  dead: boolean;
  stridePhase: number;
  flankDir: number;
  patrolSeed: number;
  slowTimer: number;
  slowMult: number;
  staggerTimer: number;
  isPriorityTarget: boolean;
  zoneId?: TargetHuntZoneId;
  alerted: boolean;
  patrolOrigin: THREE.Vector3;
  isDummy?: boolean;
  firstHitTimeSec?: number | null;
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  size: number;
  gravity: number;
  colorHex: number;
}

interface ShellCasingSlot {
  active: boolean;
  life: number;
  px: number;
  py: number;
  pz: number;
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
  scaleY: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onHudInertia?: (x: number, y: number, rollDeg: number) => void;
  onGameStateChange: (state: GameState) => void;
  onGameOver: (summary: EndRunSummary) => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class BodycamGameEngine {
  private mountEl: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private graphicsPreset: GraphicsPreset = 'auto';

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private level: CompoundLevelData | null = null;
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private muzzleLight!: THREE.PointLight;

  private weaponRig: WeaponViewRig | null = null;
  private weaponAnchor = new THREE.Group();
  private loadout: WeaponLoadout = { ...DEFAULT_LOADOUT };
  private weaponStats: WeaponStats = computeWeaponStats(DEFAULT_LOADOUT);

  // Pooled particle InstancedMesh
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private maxParticles = 160;

  // Pooled surface / hit impact decals (1 draw call)
  private impactMarksMesh!: THREE.InstancedMesh;
  private impactMarkCursor = 0;
  private readonly maxImpactMarks = 64;

  // Pooled 3D ejected shell casings (1 draw call)
  private casingMesh!: THREE.InstancedMesh;
  private casings: ShellCasingSlot[] = [];
  private casingCursor = 0;
  private readonly maxCasings = 64;

  // Soft atmospheric dust motes
  private dustPoints: THREE.Points | null = null;
  private dustMaterial: THREE.ShaderMaterial | null = null;

  // Lightweight single-pass bodycam optical post-FX
  private postPass: BodycamPostPipeline | null = null;
  private postFxActive = false;
  private bodycamGrainAmount = 0.028;

  // Enemies
  private enemies: ActiveEnemy[] = [];
  private enemyShootTargets: THREE.Object3D[] = [];
  private enemyTouchProxies: THREE.Object3D[] = [];
  private nextEnemyId = 1;

  // Game State
  private gameState: GameState = 'title';
  private gameMode: GameMode = 'standard';
  private armoryInspect = false;
  private armoryOrbitYaw = -0.68;
  private armoryOrbitPitch = 0.08;
  private armoryOrbitTargetYaw = -0.68;
  private armoryOrbitTargetPitch = 0.08;
  private armoryUserOrbited = false;
  private pausedCamBackup: { pos: THREE.Vector3; rot: THREE.Euler; fov: number } | null = null;
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private hudEmitTimer = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private hitstopTimer = 0;
  private trauma = 0;

  // Player kinematics
  private playerPos = new THREE.Vector3(0, 0, 18.5);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private eyeHeight = 1.62;
  private targetEyeHeight = 1.62;
  private leanAmount = 0; // -1..1
  private targetLean: -1 | 0 | 1 = 0;
  private crouching = false;
  private ads = false;
  private adsBlend = 0;
  private flashlightOn = true;
  private irMode = false;
  private strideDistance = 0;
  private lastFootstepCycle = 0;

  // Combat & Mission state
  private hp = 100;
  private maxHp = 100;
  private stamina = 100;
  private ammo = 30;
  private reserveAmmo = 180;
  private reloading = false;
  private reloadTimer = 0;
  private inspectTimer = 0;
  private readonly inspectDuration = 1.85;
  private fireCooldown = 0;
  private muzzleFlashTimer = 0;
  private recoilKickImpulse = 0;
  private footstepPulse = 0;
  private camYawVel = 0;
  private camPitchVel = 0;
  private wave = 1;
  private maxWaves = 3;
  private wavesCleared = 0;
  private hostilesNeutralized = 0;
  private hostilesTotal = 0;
  private coverDestroyed = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private headshots = 0;
  private score = 0;
  private bestScore = 0;
  private bestScoreEndless = 0;
  private bestScoreHunt = 0;
  private priorityTargetsTotal = 0;
  private priorityTargetsEliminated = 0;
  private runTimeSec = 0;
  private hitMarkerTimer = 0;
  private hitMarkerType: 'none' | 'hit' | 'kill' = 'none';
  private hitMarkerHeadshot = false;
  private damageFlash = 0;
  private damageAngleRad: number | null = null;
  private statusBanner = '';
  private statusBannerTimer = 0;
  private extractionUnlocked = false;
  private extractionDoorOpen = 0;
  private extractionElapsed = 0;
  private readonly extractionDuration = 1.35;
  private sectorDoorUnlocked = false;
  private sectorTransitionTimer = 0;
  private readonly sectorTransitionDuration = 0.62;
  private corridorPickups: Array<{
    kind: 'medkit' | 'ammo';
    position: THREE.Vector3;
    mesh: THREE.Group;
    collected: boolean;
  }> = [];
  private deathElapsed = 0;
  private readonly deathDuration = 2.8;
  private deathRollSide: -1 | 1 = -1;
  private deathStartEyeY = 1.62;
  private deathStartPitch = 0;
  private deathStartYaw = 0;

  // Sandbox Range Telemetry
  private sandboxLastDamage = 0;
  private sandboxLastZone: 'none' | 'body' | 'head' | 'shield' = 'none';
  private sandboxLastDistanceM = 0;
  private sandboxShotsHit = 0;
  private sandboxTotalDamage = 0;
  private sandboxBurstDamage = 0;
  private sandboxBurstStartSec = 0;
  private sandboxLastHitSec = -10;
  private sandboxLastTtkSec: number | null = null;

  // Input state
  private keysHeld = new Set<string>();
  private mouseFireHeld = false;
  private mouseAdsHeld = false;
  private mouseDragLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchEnabled: boolean;
  private touchMove = { x: 0, y: 0, sprint: false };
  private touchFireHeld = false;
  private touchAdsHeld = false;
  private touchLookActiveTimer = 0;
  private touchLookSensitivityScale = 1;
  private cameraSensitivity = DEFAULT_CAMERA_SENSITIVITY;
  private aimAcceleration = DEFAULT_CAMERA_AIM_ACCEL;
  private lastTouchLookMs = 0;
  private simplifiedPhysics = false;

  // HUD inertia spring state
  private prevYaw = 0;
  private prevPitch = 0;
  private hudInertia: HudInertiaState = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rollDeg: 0,
    vRoll: 0,
  };

  // Flyover clock for title screen
  private titleClock = 0;
  private levelDirty = false;
  private builtLevelMode: GameMode | null = null;
  private language: LanguageCode = 'en';

  constructor(
    mountEl: HTMLElement,
    callbacks: EngineCallbacks,
    isMobileDevice: boolean,
    graphicsPreset: GraphicsPreset
  ) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;
    this.isMobileDevice = isMobileDevice;
    this.touchEnabled = isMobileDevice;
    this.graphicsPreset = graphicsPreset;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.language = detectInitialLanguage();

    try {
      const saved = localStorage.getItem('axon4_best_score');
      if (saved) this.bestScore = Number(saved) || 0;
      const savedEndless = localStorage.getItem('axon4_endless_best_score');
      if (savedEndless) this.bestScoreEndless = Number(savedEndless) || 0;
      const savedHunt = localStorage.getItem('axon4_hunt_best_score');
      if (savedHunt) this.bestScoreHunt = Number(savedHunt) || 0;
      const savedSens = localStorage.getItem('axon4_camera_sensitivity');
      if (savedSens) this.cameraSensitivity = clampCameraSensitivity(Number(savedSens));
      const savedAccel = localStorage.getItem('axon4_aim_acceleration');
      if (savedAccel) this.aimAcceleration = clampAimAcceleration(Number(savedAccel));
    } catch {
      // ignore storage errors
    }

    this.initScene();
    this.bindEvents();
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private initScene(): void {
    const gfx = getGraphicsConfig(
      this.graphicsPreset,
      this.isMobileDevice,
      this.isSoftwareGl,
      window.devicePixelRatio || 1
    );
    this.simplifiedPhysics = gfx.simplifiedPhysics;
    this.maxParticles = gfx.maxParticles;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && gfx.resolvedTier !== 'eco',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(gfx.pixelRatio);
    this.renderer.setSize(this.mountEl.clientWidth || window.innerWidth, this.mountEl.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = gfx.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111924);
    this.scene.fog = new THREE.FogExp2(0x111924, 0.021);

    // Mandatory studio environment reflection via PMREMGenerator + RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect =
      (this.mountEl.clientWidth || window.innerWidth) /
      Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(90, aspect, 0.06, 135);
    this.scene.add(this.camera);

    // Warm/cool contrast lighting
    this.hemiLight = new THREE.HemisphereLight(0x526b8c, 0x1d2228, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffd7a3, 1.45);
    this.keyLight.position.set(16, 28, 18);
    this.keyLight.castShadow = gfx.shadowsEnabled;
    this.keyLight.shadow.mapSize.set(gfx.shadowMapSize, gfx.shadowMapSize);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    // Tactical Weapon-Mounted Flashlight
    this.flashlight = new THREE.SpotLight(0xfff1d6, 38, 38, Math.PI / 4.8, 0.45, 1.4);
    this.flashlight.castShadow = false; // Keep shadow casters <= 1 for mobile thermal optimization
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, 0, -10);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.position.set(-0.08, -0.06, -0.2);
    this.flashlight.target = this.flashlightTarget;

    // Dynamic Muzzle Flash PointLight (positioned cleanly ahead of lens without clipping thin cover)
    this.muzzleLight = new THREE.PointLight(0xffb45c, 0, 22, 1.45);
    this.camera.add(this.muzzleLight);
    this.muzzleLight.position.set(0.12, -0.06, -0.45);

    // Procedural Textures & Level
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.rebuildLevel();

    // Weapon Rig attached to camera
    this.camera.add(this.weaponAnchor);
    this.rebuildWeapon(this.loadout);

    // Pooled InstancedMesh Particles (debris, sparks, smoke chunks)
    const partGeo = new THREE.BoxGeometry(1, 1, 1);
    const partMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.15,
    });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, 240);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 240; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        px: 0,
        py: -50,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        size: 0.05,
        gravity: 9.8,
        colorHex: 0xffffff,
      });
      _m4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _m4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Pooled Hit / Bullet Impact Marks (1 draw call)
    const markGeo = new THREE.PlaneGeometry(1, 1);
    const markMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.textures.impactMarkMap,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.impactMarksMesh = new THREE.InstancedMesh(markGeo, markMat, this.maxImpactMarks);
    this.impactMarksMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.impactMarksMesh.frustumCulled = false;
    this.clearImpactMarks();
    this.scene.add(this.impactMarksMesh);

    // Pooled 3D Ejected Brass / 12G Shell Casings (1 draw call)
    const casingGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.044, 8);
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.85,
    });
    this.casingMesh = new THREE.InstancedMesh(casingGeo, casingMat, this.maxCasings);
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.frustumCulled = false;
    for (let i = 0; i < this.maxCasings; i++) {
      this.casings.push({
        active: false,
        life: 0,
        px: 0,
        py: -50,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        bounces: 0,
        scaleY: 1,
      });
      _m4.makeScale(0, 0, 0);
      this.casingMesh.setMatrixAt(i, _m4);
      this.casingMesh.setColorAt(i, _color.setHex(0xd4a843));
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;
    if (this.casingMesh.instanceColor) this.casingMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.casingMesh);

    // Soft GPU-animated Atmospheric Fog/Dust Motes (1 draw call, zero JS loop)
    this.initAtmosphericDust(gfx.resolvedTier === 'eco' ? 60 : 115);

    // Lightweight Single-Pass Bodycam Optical Post-FX (GPU devices only)
    const viewW = this.mountEl.clientWidth || window.innerWidth;
    const viewH = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.postFxActive = gfx.bodycamPostFx;
    this.bodycamGrainAmount = gfx.bodycamGrain ? (gfx.resolvedTier === 'eco' ? 0.02 : 0.032) : 0;
    if (gfx.bodycamPostFx) {
      this.postPass = new BodycamPostPipeline(viewW, viewH, gfx.pixelRatio);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    // Render frame 0 immediately so initial paint is never blank
    this.updateTitleFlyover(0.016);
    this.renderFrame();
  }

  private initAtmosphericDust(count: number): void {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 38;
      positions[i * 3 + 1] = 0.4 + Math.random() * 3.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 38;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.dustMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xb8c7d9) },
        uPointScale: { value: this.isMobileDevice ? 26.0 : 34.0 },
      },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPointScale;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.32 + aPhase) * 0.55;
          p.y += sin(uTime * 0.45 + aPhase * 1.7) * 0.25;
          p.z += cos(uTime * 0.28 + aPhase * 1.3) * 0.55;
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          float dist = max(1.0, -mvPos.z);
          vAlpha = smoothstep(32.0, 6.0, dist) * 0.24;
          gl_PointSize = clamp(uPointScale / dist, 1.5, 7.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float soft = exp(-r2 * 14.0);
          gl_FragColor = vec4(uColor, soft * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.dustPoints = new THREE.Points(geo, this.dustMaterial);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  private renderFrame(): void {
    if (this.postPass && this.postFxActive && !this.isSoftwareGl) {
      const muzzleBoost = this.muzzleFlashTimer > 0 ? this.muzzleFlashTimer / 0.045 : 0;
      const distortion =
        this.gameState === 'playing'
          ? THREE.MathUtils.lerp(0.068, 0.036, this.adsBlend) + this.trauma * 0.02
          : 0.052;
      const chromatic =
        0.0022 + this.trauma * 0.0045 + muzzleBoost * 0.0028;

      const deathP =
        this.gameState === 'dying'
          ? Math.min(1, this.deathElapsed / this.deathDuration)
          : 0;
      const extractP =
        this.gameState === 'extracting'
          ? Math.min(1, this.extractionElapsed / this.extractionDuration)
          : 0;
      const transitionP =
        this.sectorTransitionTimer > 0
          ? Math.min(1, this.sectorTransitionTimer / this.sectorTransitionDuration)
          : 0;
      const fadeBlack =
        this.gameState === 'dying'
          ? Math.max(0, (deathP - 0.52) / 0.48)
          : this.gameState === 'extracting'
            ? Math.max(0, (extractP - 0.15) / 0.85)
            : transitionP > 0
              ? Math.min(1, transitionP * 1.15)
              : 0;

      this.postPass.render(this.renderer, this.scene, this.camera, {
        time: this.runTimeSec + this.deathElapsed + this.extractionElapsed + this.titleClock,
        aspect: this.camera.aspect,
        distortion,
        chromatic,
        grain: this.bodycamGrainAmount,
        vignette: 0.44,
        muzzleBoost,
        irMode: this.irMode,
        signalLoss: deathP,
        fadeBlack,
      });
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private rebuildLevel(sectorVariant = 0): void {
    if (this.level) {
      this.level.dispose();
    }
    const gfx = getGraphicsConfig(
      this.graphicsPreset,
      this.isMobileDevice,
      this.isSoftwareGl,
      window.devicePixelRatio || 1
    );
    const isTargetHunt = this.gameMode === 'target_hunt';
    this.level = isTargetHunt
      ? buildTargetHuntLevel(
          this.scene,
          this.textures,
          gfx.shadowsEnabled,
          gfx.maxPointLights
        )
      : buildCompoundLevel(
          this.scene,
          this.textures,
          gfx.shadowsEnabled,
          gfx.maxPointLights,
          sectorVariant
        );
    this.builtLevelMode = this.gameMode;
    const shadowHalf = isTargetHunt ? 52 : 26;
    this.keyLight.shadow.camera.left = -shadowHalf;
    this.keyLight.shadow.camera.right = shadowHalf;
    this.keyLight.shadow.camera.top = shadowHalf;
    this.keyLight.shadow.camera.bottom = -shadowHalf;
    this.keyLight.shadow.camera.far = isTargetHunt ? 115 : 70;
    this.keyLight.shadow.camera.updateProjectionMatrix();
    if (this.gameMode === 'standard' || isTargetHunt) {
      this.hostilesTotal = this.level.enemySpawns.length;
    }
  }

  public rebuildWeapon(loadout: WeaponLoadout): void {
    this.loadout = { ...loadout };
    this.weaponStats = computeWeaponStats(this.loadout);

    if (this.weaponRig) {
      this.weaponAnchor.remove(this.weaponRig.root);
      if (this.weaponRig.laserDot) {
        this.scene.remove(this.weaponRig.laserDot);
      }
    }

    this.weaponRig = buildWeaponViewModel(this.loadout, this.textures);
    if (this.armoryInspect) {
      this.weaponRig.root.position.set(0, 0, 0.14);
    }
    this.weaponAnchor.add(this.weaponRig.root);
    if (this.weaponRig.laserDot) {
      this.weaponRig.laserDot.visible = false;
      this.scene.add(this.weaponRig.laserDot);
    }

    // Update mag & reserve if starting or swapping in armory
    if (this.gameState !== 'playing') {
      this.ammo = this.weaponStats.magSize;
      this.reserveAmmo =
        this.gameMode === 'sandbox' ? 999 : this.weaponStats.initialReserve;
    } else {
      this.ammo = Math.min(this.ammo, this.weaponStats.magSize);
      if (this.gameMode === 'sandbox') {
        this.reserveAmmo = 999;
      }
    }
    this.emitHud();
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    const gfx = getGraphicsConfig(
      preset,
      this.isMobileDevice,
      this.isSoftwareGl,
      window.devicePixelRatio || 1
    );
    this.simplifiedPhysics = gfx.simplifiedPhysics;
    this.maxParticles = gfx.maxParticles;
    this.renderer.setPixelRatio(gfx.pixelRatio);
    this.renderer.shadowMap.enabled = gfx.shadowsEnabled;
    this.keyLight.castShadow = gfx.shadowsEnabled;
    this.postFxActive = gfx.bodycamPostFx;
    this.bodycamGrainAmount = gfx.bodycamGrain ? (gfx.resolvedTier === 'eco' ? 0.02 : 0.032) : 0;

    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    if (gfx.bodycamPostFx) {
      if (!this.postPass) {
        this.postPass = new BodycamPostPipeline(w, h, gfx.pixelRatio);
      } else {
        this.postPass.setSize(w, h, gfx.pixelRatio);
      }
    }
  }

  public setTouchEnabled(enabled: boolean): void {
    this.touchEnabled = enabled;
  }

  public setCameraSensitivity(sens: number): void {
    this.cameraSensitivity = clampCameraSensitivity(sens);
    try {
      localStorage.setItem('axon4_camera_sensitivity', String(this.cameraSensitivity));
    } catch {
      // ignore
    }
  }

  public setAimAcceleration(accel: number): void {
    this.aimAcceleration = clampAimAcceleration(accel);
    try {
      localStorage.setItem('axon4_aim_acceleration', String(this.aimAcceleration));
    } catch {
      // ignore
    }
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
  }

  public setLanguage(lang: LanguageCode): void {
    this.language = lang;
  }

  public async prewarmShadersAndTextures(): Promise<void> {
    if (this.disposed) return;
    await this.textures.warmHighResPbrTextures();
    if (this.disposed) return;
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // Ignore non-fatal compile warnings on fallback drivers
    }
    this.updateCameraRig(0.016, 0);
    this.renderFrame();
  }

  public warmWeaponAndLevel(): void {
    if (this.disposed) return;
    if (!this.level) {
      this.rebuildLevel(0);
    }
    if (!this.weaponRig) {
      this.rebuildWeapon(this.loadout);
    }
    this.updateWeaponViewModel(0.016, 0, false);
    this.emitHud();
  }

  public setArmoryInspect(active: boolean): void {
    if (active && !this.armoryInspect) {
      this.armoryOrbitYaw = -0.68;
      this.armoryOrbitPitch = 0.08;
      this.armoryOrbitTargetYaw = -0.68;
      this.armoryOrbitTargetPitch = 0.08;
      this.armoryUserOrbited = false;
      if (this.gameState === 'paused') {
        this.pausedCamBackup = {
          pos: this.camera.position.clone(),
          rot: this.camera.rotation.clone(),
          fov: this.camera.fov,
        };
      }
    } else if (!active && this.armoryInspect) {
      if (this.weaponRig) {
        this.weaponRig.root.position.set(0, 0, 0);
      }
      this.weaponAnchor.rotation.order = 'XYZ';
      if (this.pausedCamBackup) {
        this.camera.position.copy(this.pausedCamBackup.pos);
        this.camera.rotation.copy(this.pausedCamBackup.rot);
        this.camera.fov = this.pausedCamBackup.fov;
        this.camera.updateProjectionMatrix();
        this.pausedCamBackup = null;
      } else if (this.gameState === 'title') {
        this.camera.fov = 90;
        this.camera.updateProjectionMatrix();
      }
    }
    this.armoryInspect = active;
  }

  public addArmoryOrbitDelta(dx: number, dy: number): void {
    if (!this.armoryInspect) return;
    this.armoryUserOrbited = true;
    this.armoryOrbitTargetYaw += dx * 0.011;
    this.armoryOrbitTargetPitch = THREE.MathUtils.clamp(
      this.armoryOrbitTargetPitch + dy * 0.0085,
      -1.08,
      1.08
    );
  }

  public startNewMission(modeOverride?: GameMode): void {
    if (modeOverride) {
      this.gameMode = modeOverride;
    }
    this.clearHeldInputs();
    this.clearEnemies();
    this.clearCorridorPickups();
    this.clearImpactMarks();
    this.clearShellCasings();
    if (this.levelDirty || this.builtLevelMode !== this.gameMode) {
      this.rebuildLevel(0);
    }
    this.levelDirty = true;

    const spawn = this.level!.playerSpawn;
    this.playerPos.set(spawn.x, 0, spawn.z);
    this.playerVel.set(0, 0, 0);
    this.yaw = spawn.yaw;
    this.pitch = 0;
    this.prevYaw = spawn.yaw;
    this.prevPitch = 0;
    this.hudInertia = { x: 0, y: 0, vx: 0, vy: 0, rollDeg: 0, vRoll: 0 };
    this.callbacks.onHudInertia?.(0, 0, 0);
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.eyeHeight = 1.62;
    this.targetEyeHeight = 1.62;
    this.crouching = false;
    this.targetLean = 0;
    this.leanAmount = 0;
    this.ads = false;
    this.adsBlend = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.stamina = 100;
    this.ammo = this.weaponStats.magSize;
    this.reserveAmmo =
      this.gameMode === 'sandbox' ? 999 : this.weaponStats.initialReserve;
    this.reloading = false;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.fireCooldown = 0;
    this.wave = 1;
    this.wavesCleared = 0;
    this.maxWaves =
      this.gameMode === 'endless'
        ? 99
        : this.gameMode === 'sandbox' || this.gameMode === 'target_hunt'
          ? 1
          : 3;
    this.hostilesNeutralized = 0;
    this.hostilesTotal =
      this.gameMode === 'endless'
        ? 0
        : this.gameMode === 'sandbox'
          ? SANDBOX_DUMMY_SPAWNS.length
          : this.level?.enemySpawns.length ?? 0;
    this.priorityTargetsTotal =
      this.gameMode === 'target_hunt' ? TARGET_HUNT_PRIORITY_COUNT : 0;
    this.priorityTargetsEliminated = 0;
    this.coverDestroyed = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.headshots = 0;
    this.score = 0;
    this.runTimeSec = 0;
    this.damageFlash = 0;
    this.damageAngleRad = null;
    this.hitMarkerType = 'none';
    this.hitMarkerHeadshot = false;
    this.hitMarkerTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.extractionUnlocked = false;
    this.sectorDoorUnlocked = false;
    this.sectorTransitionTimer = 0;
    this.extractionDoorOpen = 0;
    this.extractionElapsed = 0;
    this.deathElapsed = 0;
    this.armoryInspect = false;
    this.resetSandboxTelemetry();
    soundEngine.setMuffleAmount(0);

    const tr = getTranslations(this.language).engine;
    if (this.gameMode === 'sandbox') {
      this.spawnSandboxDummies();
      this.setStatusBanner(tr.sandboxBanner);
    } else if (this.gameMode === 'target_hunt') {
      this.spawnWave(1);
      this.spawnTargetHuntPickups();
      this.setStatusBanner(tr.targetHuntStart);
    } else {
      this.spawnWave(1);
      this.setStatusBanner(
        this.gameMode === 'endless' ? tr.endlessStart : tr.standardStart
      );
    }
    soundEngine.playRadioChirp(true);
    soundEngine.startAmbient();

    this.recoilKickImpulse = 0;
    this.footstepPulse = 0;
    this.camYawVel = 0;
    this.camPitchVel = 0;
    this.setGameState('playing');
    this.weaponAnchor.visible = true;
    this.updateCameraRig(0.016, 0);
    this.updateWeaponViewModel(0.016, 0, false);
    this.renderFrame();
    this.emitHud();
  }

  public resumeMission(): void {
    if (this.gameState !== 'paused') return;
    soundEngine.unlock();
    soundEngine.startAmbient();
    this.armoryInspect = false;
    this.pausedCamBackup = null;
    if (this.weaponRig) {
      this.weaponRig.root.position.set(0, 0, 0);
    }
    this.weaponAnchor.rotation.order = 'XYZ';
    this.camera.fov = 90;
    this.camera.updateProjectionMatrix();
    this.clearHeldInputs();
    this.setGameState('playing');
  }

  public pauseMission(): void {
    if (this.gameState !== 'playing') return;
    this.clearHeldInputs();
    this.exitPointerLock();
    soundEngine.stopAmbient();
    this.setGameState('paused');
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
    this.exitPointerLock();
    soundEngine.setMuffleAmount(0);
    soundEngine.stopAmbient();
    this.setGameState('title');
  }

  private setGameState(state: GameState): void {
    this.gameState = state;
    document.body.dataset.state = state;
    this.callbacks.onGameStateChange(state);
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }

  private setStatusBanner(text: string): void {
    this.statusBanner = text;
    this.statusBannerTimer = 2.8;
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.group);
    }
    this.enemies = [];
    this.enemyShootTargets = [];
    this.enemyTouchProxies = [];
  }

  private clearImpactMarks(): void {
    this.impactMarkCursor = 0;
    for (let i = 0; i < this.maxImpactMarks; i++) {
      _m4.makeScale(0, 0, 0);
      this.impactMarksMesh.setMatrixAt(i, _m4);
      this.impactMarksMesh.setColorAt(i, _color.setHex(0x1f242c));
    }
    this.impactMarksMesh.instanceMatrix.needsUpdate = true;
    if (this.impactMarksMesh.instanceColor) {
      this.impactMarksMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnImpactMark(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    size: number,
    colorHex: number
  ): void {
    const idx = this.impactMarkCursor;
    this.impactMarkCursor = (this.impactMarkCursor + 1) % this.maxImpactMarks;

    _v1.copy(point).addScaledVector(normal, 0.016);
    _quat.setFromUnitVectors(_zAxis, normal);
    _spinQuat.setFromAxisAngle(_zAxis, Math.random() * Math.PI * 2);
    _quat.multiply(_spinQuat);
    _scale.set(size, size, 1);
    _m4.compose(_v1, _quat, _scale);

    this.impactMarksMesh.setMatrixAt(idx, _m4);
    this.impactMarksMesh.setColorAt(idx, _color.setHex(colorHex));
    this.impactMarksMesh.instanceMatrix.needsUpdate = true;
    if (this.impactMarksMesh.instanceColor) {
      this.impactMarksMesh.instanceColor.needsUpdate = true;
    }
  }

  private pruneDeadEnemies(): void {
    if (this.enemies.length === 0) return;
    const alive: ActiveEnemy[] = [];
    for (const e of this.enemies) {
      if (e.dead) {
        this.scene.remove(e.rig.group);
      } else {
        alive.push(e);
      }
    }
    this.enemies = alive;
    this.enemyShootTargets = [];
    this.enemyTouchProxies = [];
    for (const e of alive) {
      if (e.rig.shieldMesh) {
        this.enemyShootTargets.push(e.rig.shieldMesh);
      }
      this.enemyShootTargets.push(e.rig.headMesh, e.rig.visorMesh, e.rig.torsoMesh);
      this.enemyTouchProxies.push(e.rig.touchHeadProxy, e.rig.touchTorsoProxy);
    }
  }

  private spawnWave(waveNum: number): void {
    if (!this.level) return;

    const isEndless = this.gameMode === 'endless';
    if (isEndless && waveNum > 1) {
      this.pruneDeadEnemies();
    }

    const endlessCfg = isEndless ? computeEndlessWaveConfig(waveNum) : null;
    const specs = isEndless
      ? generateEndlessWaveSpawns(waveNum, this.playerPos.x, this.playerPos.z)
      : this.level.enemySpawns.filter((s) => s.wave === waveNum);

    if (isEndless) {
      this.hostilesTotal += specs.length;
    }

    const hpMult = endlessCfg ? endlessCfg.hpMultiplier : 1;
    const spdMult = endlessCfg ? endlessCfg.speedMultiplier : 1;

    for (const spec of specs) {
      const isPriority = 'isPriorityTarget' in spec && Boolean(spec.isPriorityTarget);
      const zoneId = 'zoneId' in spec ? (spec.zoneId as TargetHuntZoneId | undefined) : undefined;
      const rig = buildEnemyRig(spec.archetype, this.textures.contactShadowMap, isPriority);
      rig.group.position.set(spec.x, 0, spec.z);
      this.scene.add(rig.group);

      const id = this.nextEnemyId++;
      rig.headMesh.userData.enemyId = id;
      rig.headMesh.userData.isHead = true;
      rig.visorMesh.userData.enemyId = id;
      rig.visorMesh.userData.isHead = true;
      rig.torsoMesh.userData.enemyId = id;
      rig.torsoMesh.userData.isHead = false;
      rig.touchHeadProxy.userData.enemyId = id;
      rig.touchHeadProxy.userData.isHead = true;
      rig.touchTorsoProxy.userData.enemyId = id;
      rig.touchTorsoProxy.userData.isHead = false;

      if (rig.shieldMesh) {
        rig.shieldMesh.userData.enemyId = id;
        rig.shieldMesh.userData.isShield = true;
        this.enemyShootTargets.push(rig.shieldMesh);
      }
      this.enemyShootTargets.push(rig.headMesh, rig.visorMesh, rig.torsoMesh);
      this.enemyTouchProxies.push(rig.touchHeadProxy, rig.touchTorsoProxy);

      const baseHp = spec.archetype === 'heavy' ? 165 : spec.archetype === 'flanker' ? 85 : 100;
      const baseSpeed = spec.archetype === 'flanker' ? 4.4 : spec.archetype === 'heavy' ? 2.1 : 3.0;
      const maxHp = Math.round(baseHp * hpMult * (isPriority ? 1.35 : 1));
      const speed = baseSpeed * spdMult;

      // Fairer initial first-shot reaction delay before bots open fire
      const initDelay = isEndless
        ? Math.max(0.32, 0.58 - (waveNum - 1) * 0.025)
        : 0.55;

      this.enemies.push({
        id,
        archetype: spec.archetype,
        rig,
        position: new THREE.Vector3(spec.x, 0, spec.z),
        yaw: 0,
        hp: maxHp,
        maxHp,
        speed,
        cooldownTimer: initDelay + Math.random() * 0.55,
        telegraphTimer: 0,
        hitFlashTimer: 0,
        muzzleTimer: 0,
        flinchPitch: 0,
        flinchYaw: 0,
        ragdollElapsed: 0,
        kbVelX: 0,
        kbVelZ: 0,
        fallSign: -1,
        torsoTwist: 0,
        headSnap: 0,
        collapseSide: Math.random() < 0.5 ? -1 : 1,
        dead: false,
        stridePhase: Math.random() * Math.PI * 2,
        flankDir: Math.random() < 0.5 ? -1 : 1,
        patrolSeed: Math.random() * 10,
        slowTimer: 0,
        slowMult: 1,
        staggerTimer: 0,
        isPriorityTarget: isPriority,
        zoneId,
        alerted: this.gameMode !== 'target_hunt',
        patrolOrigin: new THREE.Vector3(spec.x, 0, spec.z),
      });
    }
  }

  private resetSandboxTelemetry(): void {
    this.sandboxLastDamage = 0;
    this.sandboxLastZone = 'none';
    this.sandboxLastDistanceM = 0;
    this.sandboxShotsHit = 0;
    this.sandboxTotalDamage = 0;
    this.sandboxBurstDamage = 0;
    this.sandboxBurstStartSec = 0;
    this.sandboxLastHitSec = -10;
    this.sandboxLastTtkSec = null;
  }

  private spawnSandboxDummies(): void {
    if (!this.level) return;
    this.clearEnemies();
    for (const spec of SANDBOX_DUMMY_SPAWNS) {
      const rig = buildEnemyRig(spec.archetype, this.textures.contactShadowMap);
      rig.group.position.set(spec.x, 0, spec.z);
      this.scene.add(rig.group);

      const id = this.nextEnemyId++;
      rig.headMesh.userData.enemyId = id;
      rig.headMesh.userData.isHead = true;
      rig.visorMesh.userData.enemyId = id;
      rig.visorMesh.userData.isHead = true;
      rig.torsoMesh.userData.enemyId = id;
      rig.torsoMesh.userData.isHead = false;
      rig.touchHeadProxy.userData.enemyId = id;
      rig.touchHeadProxy.userData.isHead = true;
      rig.touchTorsoProxy.userData.enemyId = id;
      rig.touchTorsoProxy.userData.isHead = false;

      if (rig.shieldMesh) {
        rig.shieldMesh.userData.enemyId = id;
        rig.shieldMesh.userData.isShield = true;
        this.enemyShootTargets.push(rig.shieldMesh);
      }
      this.enemyShootTargets.push(rig.headMesh, rig.visorMesh, rig.torsoMesh);
      this.enemyTouchProxies.push(rig.touchHeadProxy, rig.touchTorsoProxy);

      const maxHp = spec.archetype === 'heavy' ? 165 : spec.archetype === 'flanker' ? 85 : 100;
      this.enemies.push({
        id,
        archetype: spec.archetype,
        rig,
        position: new THREE.Vector3(spec.x, 0, spec.z),
        yaw: 0,
        hp: maxHp,
        maxHp,
        speed: 0,
        cooldownTimer: 999,
        telegraphTimer: 0,
        hitFlashTimer: 0,
        muzzleTimer: 0,
        flinchPitch: 0,
        flinchYaw: 0,
        ragdollElapsed: 0,
        kbVelX: 0,
        kbVelZ: 0,
        fallSign: -1,
        torsoTwist: 0,
        headSnap: 0,
        collapseSide: Math.random() < 0.5 ? -1 : 1,
        dead: false,
        stridePhase: 0,
        flankDir: 1,
        patrolSeed: 0,
        slowTimer: 0,
        slowMult: 1,
        staggerTimer: 0,
        isPriorityTarget: false,
        alerted: true,
        patrolOrigin: new THREE.Vector3(spec.x, 0, spec.z),
        isDummy: true,
        firstHitTimeSec: null,
      });
    }
  }

  public resetSandboxDummies(): void {
    if (this.gameMode !== 'sandbox') return;
    this.resetSandboxTelemetry();
    this.spawnSandboxDummies();
    this.ammo = this.weaponStats.magSize;
    this.reserveAmmo = 999;
    this.reloading = false;
    this.reloadTimer = 0;
    this.setStatusBanner(getTranslations(this.language).engine.rangeReset);
    soundEngine.playGearClick(1.15);
    this.emitHud();
  }

  // === TOUCH & EXTERNAL CONTROL METHODS ===
  public setTouchMove(x: number, y: number, sprint: boolean): void {
    this.touchMove.x = x;
    this.touchMove.y = y;
    this.touchMove.sprint = sprint;
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.gameState !== 'playing') return;
    const now = performance.now();
    const gapSec = (now - this.lastTouchLookMs) / 1000;
    const dtSec = this.lastTouchLookMs > 0 && gapSec > 0 && gapSec < 0.09 ? gapSec : 0.016;
    this.lastTouchLookMs = now;
    this.touchLookActiveTimer = 0.22;

    const baseSens = this.ads ? MOBILE_CAMERA_SENS_ADS : MOBILE_CAMERA_SENS_HIP;
    const { yawDelta, pitchDelta } = computeTouchAimLookDelta({
      dx,
      dy,
      dtSec,
      baseSens,
      userSensitivity: this.cameraSensitivity,
      aimSensitivityScale: this.touchLookSensitivityScale,
      aimAcceleration: this.aimAcceleration,
    });
    this.yaw += yawDelta;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitchDelta, -1.38, 1.38);
  }

  public setTouchFire(held: boolean): void {
    soundEngine.unlock();
    this.touchFireHeld = held;
  }

  public setTouchAds(held: boolean): void {
    this.touchAdsHeld = held;
  }

  public toggleCrouch(): void {
    if (this.gameState !== 'playing') return;
    this.crouching = !this.crouching;
    this.targetEyeHeight = this.crouching ? 1.02 : 1.62;
    soundEngine.playGearClick(this.crouching ? 0.85 : 1.1);
  }

  public toggleLean(dir: -1 | 1): void {
    if (this.gameState !== 'playing') return;
    this.targetLean = this.targetLean === dir ? 0 : dir;
    soundEngine.playGearClick(0.95);
  }

  public triggerReload(): void {
    if (this.gameState !== 'playing') return;
    if (this.reloading || this.ammo >= this.weaponStats.magSize || this.reserveAmmo <= 0) return;
    this.inspectTimer = 0;
    this.reloading = true;
    this.reloadTimer = this.weaponStats.reloadTimeSec;
    soundEngine.playReload(this.weaponStats.reloadTimeSec, this.loadout.chassis === 'benelli');
  }

  public triggerInspect(): void {
    if (this.gameState !== 'playing' || this.reloading || this.ads) return;
    if (this.inspectTimer > 0) {
      this.inspectTimer = 0;
    } else {
      this.inspectTimer = this.inspectDuration;
      soundEngine.playGearClick(1.16);
    }
    this.emitHud();
  }

  public toggleFlashlight(): void {
    this.flashlightOn = !this.flashlightOn;
    soundEngine.playGearClick(1.25);
    this.emitHud();
  }

  public toggleIrMode(): void {
    this.irMode = !this.irMode;
    this.renderer.toneMappingExposure = this.irMode ? 1.65 : 1.15;
    this.hemiLight.intensity = this.irMode ? 1.55 : 0.92;
    if (this.dustMaterial) {
      this.dustMaterial.uniforms.uColor.value.setHex(this.irMode ? 0x8be9b5 : 0xb8c7d9);
    }
    soundEngine.playGearClick(1.4);
    this.emitHud();
  }

  private clearHeldInputs(): void {
    this.keysHeld.clear();
    this.mouseFireHeld = false;
    this.mouseAdsHeld = false;
    this.mouseDragLook = false;
    this.touchFireHeld = false;
    this.touchAdsHeld = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchMove.sprint = false;
  }

  // === INPUT EVENT LISTENERS ===
  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.gameState === 'playing') {
        e.preventDefault();
        this.pauseMission();
        return;
      } else if (this.gameState === 'paused') {
        e.preventDefault();
        this.resumeMission();
        return;
      }
    }

    if (this.gameState !== 'playing') return;
    soundEngine.unlock();
    this.keysHeld.add(e.code);

    if (e.repeat) return;
    if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.toggleCrouch();
    } else if (e.code === 'KeyQ') {
      this.targetLean = this.targetLean === -1 ? 0 : -1;
      soundEngine.playGearClick(0.92);
    } else if (e.code === 'KeyE') {
      this.targetLean = this.targetLean === 1 ? 0 : 1;
      soundEngine.playGearClick(0.98);
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyT') {
      this.triggerInspect();
    } else if (e.code === 'KeyF') {
      this.toggleFlashlight();
    } else if (e.code === 'KeyV') {
      this.toggleIrMode();
    } else if (e.code === 'KeyG' && this.gameMode === 'sandbox') {
      this.resetSandboxDummies();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    soundEngine.unlock();

    // Request PointerLock on desktop if not active
    if (!this.isMobileDevice && !document.pointerLockElement && this.renderer.domElement.requestPointerLock) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // fallback to drag look
      }
    }

    if (e.button === 0) {
      this.mouseFireHeld = true;
      this.mouseDragLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.mouseAdsHeld = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseFireHeld = false;
      this.mouseDragLook = false;
    } else if (e.button === 2) {
      this.mouseAdsHeld = false;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    const sens = (this.ads ? 0.0016 : 0.0024) * this.cameraSensitivity;
    if (document.pointerLockElement === this.renderer.domElement) {
      const mx = THREE.MathUtils.clamp(e.movementX, -60, 60);
      const my = THREE.MathUtils.clamp(e.movementY, -60, 60);
      this.yaw -= mx * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - my * sens, -1.38, 1.38);
    } else if (this.mouseDragLook) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastPointerX, -60, 60);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastPointerY, -60, 60);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.4, -1.38, 1.38);
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.gameState === 'playing') {
      e.preventDefault();
    }
  };

  private onWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private onResize = (): void => {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postPass) {
      this.postPass.setSize(w, h, this.renderer.getPixelRatio());
    }
    this.renderFrame();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.onResize);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.fpsSamples++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    if (this.dustMaterial) {
      this.dustMaterial.uniforms.uTime.value = this.runTimeSec + this.titleClock;
    }

    if (this.gameState === 'title') {
      this.updateTitleFlyover(dt);
    } else if (this.armoryInspect && this.weaponRig) {
      this.updateArmoryInspectStage(dt);
    } else if (this.gameState === 'playing') {
      this.updatePlaying(dt);
    } else if (this.gameState === 'dying') {
      this.updateDying(dt);
    } else if (this.gameState === 'extracting') {
      this.updateExtracting(dt);
    }

    this.updateParticles(dt);
    this.updateShellCasings(dt);
    this.renderFrame();
    this.scheduleNextFrame();
  };

  private updateArmoryInspectStage(dt: number): void {
    if (!this.weaponRig) return;
    this.titleClock += dt;

    // Frame the full weapon (buttstock to suppressor/barrel tip) inside the open left viewport
    const inspectFov = 56;
    if (Math.abs(this.camera.fov - inspectFov) > 0.1) {
      this.camera.fov = inspectFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(0, 1.85, 16.5);
    this.camera.rotation.set(-0.08, 0.05, 0);

    const viewW = this.mountEl.clientWidth || window.innerWidth;
    const viewH = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    const panelWidthPx =
      viewW < 640 ? Math.min(248, viewW * 0.56) : Math.min(420, viewW * 0.44);
    const openLeftW = Math.max(120, viewW - panelWidthPx - 24);
    const targetCenterNdcX = ((openLeftW * 0.5) / viewW) * 2 - 1;

    const halfHPerM = Math.tan(THREE.MathUtils.degToRad(inspectFov * 0.5));
    const halfWPerM = halfHPerM * (viewW / viewH);
    const availHalfNdc = (openLeftW * 0.41) / (viewW * 0.5);
    const dist = THREE.MathUtils.clamp(
      0.52 / Math.max(0.16, availHalfNdc * halfWPerM),
      1.15,
      2.75
    );
    const anchorX = targetCenterNdcX * dist * halfWPerM;
    const anchorY = -0.02;

    const smoothK = 1 - Math.exp(-14 * dt);
    this.armoryOrbitYaw = THREE.MathUtils.lerp(
      this.armoryOrbitYaw,
      this.armoryOrbitTargetYaw,
      smoothK
    );
    this.armoryOrbitPitch = THREE.MathUtils.lerp(
      this.armoryOrbitPitch,
      this.armoryOrbitTargetPitch,
      smoothK
    );

    const idleYawOffset = this.armoryUserOrbited ? 0 : Math.sin(this.titleClock * 0.75) * 0.12;
    const idlePitchOffset = this.armoryUserOrbited ? 0 : Math.sin(this.titleClock * 1.05) * 0.035;

    this.weaponAnchor.visible = true;
    this.weaponAnchor.position.set(anchorX, anchorY, -dist);
    this.weaponAnchor.rotation.order = 'YXZ';
    this.weaponAnchor.rotation.set(
      this.armoryOrbitPitch + idlePitchOffset,
      this.armoryOrbitYaw + idleYawOffset,
      0
    );
    this.weaponRig.root.position.set(0, 0, 0.14);
    this.flashlight.intensity = 44;
  }

  private updateTitleFlyover(dt: number): void {
    this.titleClock += dt;
    if (this.armoryInspect && this.weaponRig) {
      this.updateArmoryInspectStage(dt);
      return;
    }

    if (Math.abs(this.camera.fov - 90) > 0.1) {
      this.camera.fov = 90;
      this.camera.updateProjectionMatrix();
    }
    // Smooth atmospheric bodycam drone/patrol tour over courtyard
    this.weaponAnchor.visible = false;
    const t = this.titleClock * 0.22;
    const cx = Math.sin(t) * 8.5;
    const cz = 9.5 + Math.cos(t * 0.8) * 6.5;
    this.camera.position.set(cx, 3.1 + Math.sin(t * 1.4) * 0.35, cz);
    this.camera.lookAt(Math.sin(t * 0.5) * 3.0, 1.2, -5.5);
    this.flashlight.intensity = 42;
  }

  private updatePlaying(dt: number): void {
    this.weaponAnchor.visible = !this.armoryInspect;

    // Hitstop pauses gameplay sim briefly while camera shake/flashes continue
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraRig(dt, 0);
      return;
    }

    this.runTimeSec += dt;

    // Decay UI feedback timers
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) {
        this.hitMarkerType = 'none';
        this.hitMarkerHeadshot = false;
      }
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    }
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = '';
    }

    if (this.corridorPickups.length > 0) {
      this.updateCorridorPickups(dt);
    }

    // Extraction / Transition Corridor door opening animation + progression trigger
    if ((this.extractionUnlocked || this.sectorDoorUnlocked) && this.level) {
      if (this.sectorTransitionTimer > 0) {
        this.sectorTransitionTimer += dt;
        const p = Math.min(1, this.sectorTransitionTimer / this.sectorTransitionDuration);
        this.level.extractionDoor.setOpenAmount(Math.max(0, 1 - p * 2.1));
        this.updateCameraRig(dt, 0);
        this.hudEmitTimer += dt;
        if (this.hudEmitTimer >= 0.05) {
          this.hudEmitTimer = 0;
          this.emitHud();
        }
        if (p >= 1) {
          this.advanceToNextEndlessSector();
        }
        return;
      }

      if (this.extractionDoorOpen < 1) {
        this.extractionDoorOpen = Math.min(1, this.extractionDoorOpen + dt * 0.95);
        // Smooth ease-out door swing
        const ease = 1 - Math.pow(1 - this.extractionDoorOpen, 2.2);
        this.level.extractionDoor.setOpenAmount(ease);
      }

      if (this.extractionUnlocked) {
        const ext = this.level.extractionDoor.zoneCenter;
        const guide = computeExtractionGuidance(
          this.playerPos.x,
          this.playerPos.z,
          this.yaw,
          ext.x,
          ext.z
        );
        if (guide.inZone) {
          this.beginExtractionSequence();
          return;
        }
      } else if (this.sectorDoorUnlocked) {
        const guide = computeCorridorGuidance(
          this.playerPos.x,
          this.playerPos.z,
          this.yaw,
          this.level.extractionDoor.zoneCenter.z,
          this.level.extractionDoor.corridorNextDoorCenter.z
        );
        if (guide.inNextSectorZone) {
          this.clearHeldInputs();
          this.sectorTransitionTimer = 0.001;
          const tr = getTranslations(this.language).engine;
          this.setStatusBanner(
            `${tr.airlockSealingSector} ${String(this.wave + 1).padStart(2, '0')}`
          );
          soundEngine.playGearClick(0.72);
          this.emitHud();
          return;
        }
      }
    }

    // 1. Movement & Stamina
    let moveForward =
      (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
      (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0) -
      this.touchMove.y;
    let moveRight =
      (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) +
      this.touchMove.x;

    const inputLen = Math.hypot(moveForward, moveRight);
    if (inputLen > 1) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    const wantsSprint =
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.touchMove.sprint) &&
      moveForward > 0.25 &&
      !this.ads &&
      !this.crouching &&
      this.stamina > 5;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 16);
    }

    const baseSpeed = wantsSprint ? 6.4 : this.crouching ? 2.6 : 4.2;
    const speed = baseSpeed * this.weaponStats.moveSpeedMult * (this.ads ? 0.72 : 1.0);

    // Forward & Right vectors in XZ plane
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const wishX = (-sinY * moveForward + cosY * moveRight) * speed;
    const wishZ = (-cosY * moveForward - sinY * moveRight) * speed;

    const dampK = 1 - Math.exp(-14 * dt);
    this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, wishX, dampK);
    this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, wishZ, dampK);

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;

    this.resolvePlayerCollisions();

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.strideDistance += horizSpeed * dt;
    const stepPeriod = wantsSprint ? 1.55 : 1.85;
    const cycle = Math.floor(this.strideDistance / stepPeriod);
    if (cycle !== this.lastFootstepCycle && horizSpeed > 0.7) {
      this.lastFootstepCycle = cycle;
      this.footstepPulse = wantsSprint ? 1.0 : 0.65;
      soundEngine.playFootstep(wantsSprint, this.crouching);
    }
    this.footstepPulse = Math.max(0, this.footstepPulse - dt * 5.2);
    this.recoilKickImpulse = Math.max(0, this.recoilKickImpulse - dt * 11.5);

    // 2. Touch Aim Assist + Camera Rig (Bodycam Chest/Helmet Perspective, Lean, Crouch, ADS, Trauma)
    this.ads = (this.mouseAdsHeld || this.touchAdsHeld) && !this.reloading && !wantsSprint;
    const adsK = 1 - Math.exp(-(12 * this.weaponStats.adsSpeedMult) * dt);
    this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, this.ads ? 1 : 0, adsK);

    if (this.touchLookActiveTimer > 0) {
      this.touchLookActiveTimer = Math.max(0, this.touchLookActiveTimer - dt);
    }
    this.applyTouchAimAssist(dt);

    this.eyeHeight = THREE.MathUtils.lerp(
      this.eyeHeight,
      this.targetEyeHeight,
      1 - Math.exp(-12 * dt)
    );
    this.leanAmount = THREE.MathUtils.lerp(
      this.leanAmount,
      this.targetLean,
      1 - Math.exp(-11 * dt)
    );

    this.updateCameraRig(dt, horizSpeed);
    soundEngine.updateListener(this.camera.position.x, this.camera.position.y, this.camera.position.z, this.yaw);

    // 3. Weapon Fire & Reload
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = this.weaponStats.magSize - this.ammo;
        const transfer = Math.min(needed, this.reserveAmmo);
        this.ammo += transfer;
        this.reserveAmmo =
          this.gameMode === 'sandbox' ? 999 : this.reserveAmmo - transfer;
        this.reloading = false;
      }
    }

    if (this.fireCooldown > 0) {
      this.fireCooldown -= dt;
    }

    const wantsFire = (this.mouseFireHeld || this.touchFireHeld) && !this.armoryInspect;
    if (this.inspectTimer > 0) {
      if (this.reloading || this.ads || wantsSprint || wantsFire) {
        this.inspectTimer = 0;
      } else {
        this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      }
    }

    if (wantsFire && !this.reloading && this.fireCooldown <= 0) {
      if (this.ammo > 0) {
        this.fireWeapon();
      } else {
        this.triggerReload();
      }
    }

    // Flashlight & Strobe mode
    if (this.flashlightOn) {
      const strobeActive =
        this.loadout.flashlight === 'strobe' && (wantsFire || Math.sin(this.runTimeSec * 42) > 0.1);
      const baseInt = this.irMode ? 54 : 38;
      this.flashlight.intensity =
        this.loadout.flashlight === 'strobe' ? (strobeActive ? baseInt * 1.25 : 8) : baseInt;
    } else {
      this.flashlight.intensity = 0;
    }

    // Muzzle flash decay + dynamic weapon-anchored illumination onto nearby surfaces
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      const flashRatio = Math.max(0, this.muzzleFlashTimer / 0.045);
      if (this.weaponRig) {
        const mat = this.weaponRig.muzzleFlashMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = flashRatio;
      }
      const peakIntensity = Math.max(6.0, 34 * this.weaponStats.muzzleFlashScale);
      this.muzzleLight.intensity = flashRatio * peakIntensity;
    } else {
      if (this.weaponRig) {
        (this.weaponRig.muzzleFlashMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      this.muzzleLight.intensity = 0;
    }

    // 4. Update Weapon Viewmodel Sway, ADS & Reload Animation
    this.updateWeaponViewModel(dt, horizSpeed, wantsSprint);

    // 5. Update Enemies AI, Ragdolls & Projectiles
    this.updateEnemies(dt);

    // 6. Periodic HUD React snapshot (<= 10Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private applyTouchAimAssist(dt: number): void {
    if (!this.touchEnabled) {
      this.touchLookSensitivityScale = 1;
      return;
    }

    const candidates: AimAssistCandidate[] = [];
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const targetY = 1.18 * enemy.rig.scale;
      const dx = enemy.position.x - this.camera.position.x;
      const dy = targetY - this.camera.position.y;
      const dz = enemy.position.z - this.camera.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 28 || dist < 0.8) continue;

      // Target yaw & pitch in our YXZ camera frame (camera looks down -Z at yaw=0)
      const desiredYaw = Math.atan2(-dx, -dz);
      const yawOffsetRad = Math.atan2(
        Math.sin(desiredYaw - this.yaw),
        Math.cos(desiredYaw - this.yaw)
      );
      const desiredPitch = Math.atan2(dy, dist);
      const pitchOffsetRad = desiredPitch - this.pitch;

      if (Math.hypot(yawOffsetRad, pitchOffsetRad) <= 0.17) {
        if (this.checkEnemyLineOfSight(enemy.position, dist)) {
          candidates.push({
            id: enemy.id,
            yawOffsetRad,
            pitchOffsetRad,
            distance: dist,
          });
        }
      }
    }

    const assist = computeAimAssistAdjustment({
      candidates,
      maxAssistAngleRad: 0.16,
      ads: this.ads,
      activelyAiming: this.touchLookActiveTimer > 0 || this.touchFireHeld,
      dt,
    });

    this.touchLookSensitivityScale = assist.lookSensitivityScale;
    if (assist.yawDeltaRad !== 0 || assist.pitchDeltaRad !== 0) {
      this.yaw += assist.yawDeltaRad;
      this.pitch = THREE.MathUtils.clamp(this.pitch + assist.pitchDeltaRad, -1.38, 1.38);
    }
  }

  private updateCameraRig(dt: number, horizSpeed: number): void {
    // Recoil recovery
    const recDecay = 1 - Math.exp(-11 * dt);
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, recDecay);
    this.recoilYaw = THREE.MathUtils.lerp(this.recoilYaw, 0, recDecay);

    // Trauma shake
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() * 2 - 1) * 0.035 * shake;
    const shakeY = (Math.random() * 2 - 1) * 0.035 * shake;
    const shakeRoll = (Math.random() * 2 - 1) * 0.04 * shake;

    // Lateral lean peek (with collision guard against walls)
    const leanLateral = this.leanAmount * 0.42;
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    let camX = this.playerPos.x + rightX * leanLateral;
    let camZ = this.playerPos.z + rightZ * leanLateral;

    // Prevent leaning camera inside static wall
    if (this.level) {
      for (const obs of this.level.staticObstacles) {
        const res = resolveCircleAABB(camX, camZ, 0.22, obs.aabb);
        camX = res.x;
        camZ = res.z;
      }
    }

    // Distance-synced bodycam walk bob + subtle footstep vertical cadence dip
    const bobAmp = Math.min(1, horizSpeed / 4.5) * (this.ads ? 0.012 : 0.032);
    const bobY = Math.sin(this.strideDistance * 3.4) * bobAmp - this.footstepPulse * (this.ads ? 0.004 : 0.011);
    const bobX = Math.cos(this.strideDistance * 1.7) * bobAmp * 0.65;
    const stepRoll = Math.sin(this.strideDistance * 1.7) * this.footstepPulse * (this.ads ? 0.003 : 0.0085);

    this.camera.position.set(
      camX + rightX * bobX + shakeX,
      this.eyeHeight + bobY + shakeY,
      camZ + rightZ * bobX
    );

    const leanRoll = -this.leanAmount * 0.22; // ~12.6 degrees authentic bodycam peek tilt
    _euler.set(
      this.pitch + this.recoilPitch,
      this.yaw + this.recoilYaw,
      leanRoll + shakeRoll + stepRoll,
      'YXZ'
    );
    this.camera.quaternion.setFromEuler(_euler);

    // Bodycam wide-angle FOV (90 hip -> ADS optic FOV)
    const targetFov = THREE.MathUtils.lerp(90, this.weaponStats.adsFov, this.adsBlend);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Drive HUD indicator spring inertia from camera angular motion, lean, and recoil
    const invDt = 1 / Math.max(0.008, dt);
    const yawRate = Math.atan2(
      Math.sin(this.yaw - this.prevYaw),
      Math.cos(this.yaw - this.prevYaw)
    ) * invDt;
    const pitchRate = (this.pitch - this.prevPitch) * invDt;
    this.prevYaw = this.yaw;
    this.prevPitch = this.pitch;
    this.camYawVel = THREE.MathUtils.lerp(this.camYawVel, yawRate, 1 - Math.exp(-12 * dt));
    this.camPitchVel = THREE.MathUtils.lerp(this.camPitchVel, pitchRate, 1 - Math.exp(-12 * dt));

    const strafeVel = this.playerVel.x * rightX + this.playerVel.z * rightZ;
    const targetHudX = THREE.MathUtils.clamp(
      -yawRate * 2.1 - this.leanAmount * 4.5 - strafeVel * 0.65,
      -13,
      13
    );
    const targetHudY = THREE.MathUtils.clamp(
      pitchRate * 1.9 + this.recoilPitch * 55 + bobY * 95,
      -10,
      10
    );
    const targetHudRoll = THREE.MathUtils.clamp(
      -this.leanAmount * 1.4 - yawRate * 0.22,
      -2.2,
      2.2
    );
    stepHudInertiaSpring(this.hudInertia, targetHudX, targetHudY, targetHudRoll, dt);
    this.callbacks.onHudInertia?.(this.hudInertia.x, this.hudInertia.y, this.hudInertia.rollDeg);
  }

  private updateWeaponViewModel(dt: number, horizSpeed: number, sprinting: boolean): void {
    if (!this.weaponRig) return;

    // Hip vs ADS target position relative to camera
    const hipX = 0.16;
    const hipY = -0.15;
    const hipZ = -0.32;
    const adsPos = this.weaponRig.adsOffset;

    let tx = THREE.MathUtils.lerp(hipX, adsPos.x, this.adsBlend);
    let ty = THREE.MathUtils.lerp(hipY, adsPos.y, this.adsBlend);
    let tz = THREE.MathUtils.lerp(hipZ, adsPos.z, this.adsBlend);

    let rx = 0;
    let ry = 0;
    let rz = 0;

    const inspectBlend =
      this.inspectTimer > 0
        ? Math.sin((1 - this.inspectTimer / this.inspectDuration) * Math.PI)
        : 0;

    if (sprinting && !this.reloading) {
      tx = 0.1;
      ty = -0.19;
      tz = -0.26;
      rx = -0.22;
      ry = 0.45;
      rz = 0.18;
    } else if (this.reloading) {
      const p = 1 - this.reloadTimer / this.weaponStats.reloadTimeSec;
      const dip = Math.sin(p * Math.PI);
      ty -= dip * 0.09;
      rx = -dip * 0.35;
      rz = dip * 0.42;
      this.weaponRig.magazineMesh.position.y = this.weaponRig.magBaseY - dip * 0.14;
    } else if (inspectBlend > 0.01) {
      tx = THREE.MathUtils.lerp(tx, 0.04, inspectBlend);
      ty = THREE.MathUtils.lerp(ty, -0.09, inspectBlend);
      tz = THREE.MathUtils.lerp(tz, -0.25, inspectBlend);
      rx = 0.24 * inspectBlend;
      ry = 0.72 * inspectBlend;
      rz = -0.44 * inspectBlend;
      this.weaponRig.magazineMesh.position.y = this.weaponRig.magBaseY;
    } else {
      this.weaponRig.magazineMesh.position.y = this.weaponRig.magBaseY;
    }

    this.weaponRig.updateAmmoVisual(this.ammo, this.weaponStats.magSize, inspectBlend);

    // Subtle tactical breathing + turn-lag inertia + footstep cadence drop
    const breathScale = this.ads ? 0.22 : 1.0;
    tx += Math.cos(this.runTimeSec * 1.35) * 0.0024 * breathScale;
    ty += Math.sin(this.runTimeSec * 2.15) * 0.0022 * breathScale - this.footstepPulse * (this.ads ? 0.0025 : 0.0075);

    const swayLagScale = this.ads ? 0.32 : 1.0;
    const lagYaw = THREE.MathUtils.clamp(-this.camYawVel * 0.0065, -0.045, 0.045) * swayLagScale;
    const lagPitch = THREE.MathUtils.clamp(this.camPitchVel * 0.0055, -0.035, 0.035) * swayLagScale;
    tx += lagYaw * 0.35;
    ty -= lagPitch * 0.25;
    ry += lagYaw;
    rx += lagPitch;

    // Stride sway on weapon
    const swayAmt = Math.min(1, horizSpeed / 4.2) * (this.ads ? 0.0025 : 0.011);
    tx += Math.cos(this.strideDistance * 1.7) * swayAmt;
    ty += Math.abs(Math.sin(this.strideDistance * 1.7)) * swayAmt;

    // Snappy bolt recoil kickback impulse
    const kick = Math.min(0.065, this.recoilPitch * 0.55) + this.recoilKickImpulse * (this.ads ? 0.022 : 0.038);
    tz += kick;
    rx += this.recoilPitch * 1.2 + this.recoilKickImpulse * (this.ads ? 0.045 : 0.095);

    const k = 1 - Math.exp(-16 * dt);
    this.weaponAnchor.position.x = THREE.MathUtils.lerp(this.weaponAnchor.position.x, tx, k);
    this.weaponAnchor.position.y = THREE.MathUtils.lerp(this.weaponAnchor.position.y, ty, k);
    this.weaponAnchor.position.z = THREE.MathUtils.lerp(this.weaponAnchor.position.z, tz, k);
    this.weaponAnchor.rotation.x = THREE.MathUtils.lerp(this.weaponAnchor.rotation.x, rx, k);
    this.weaponAnchor.rotation.y = THREE.MathUtils.lerp(this.weaponAnchor.rotation.y, ry, k);
    this.weaponAnchor.rotation.z = THREE.MathUtils.lerp(this.weaponAnchor.rotation.z, rz, k);

    // Laser sight dot projection
    if (this.weaponRig.laserDot && this.weaponRig.laserBeam) {
      if (this.gameState === 'playing' && !this.reloading && !sprinting && this.level) {
        this.camera.getWorldDirection(_v1);
        _raycaster.set(this.camera.position, _v1);
        _raycaster.far = 36;
        const targets = [...this.level.shootableMeshes, ...this.enemyShootTargets];
        const hits = _raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          this.weaponRig.laserDot.visible = true;
          this.weaponRig.laserDot.position.copy(hits[0].point);
        } else {
          this.weaponRig.laserDot.visible = false;
        }
      } else {
        this.weaponRig.laserDot.visible = false;
      }
    }
  }

  private fireWeapon(): void {
    if (!this.level) return;
    this.ammo--;
    this.fireCooldown = 60 / this.weaponStats.fireRateRpm;
    this.shotsFired++;

    soundEngine.playPlayerShot(this.loadout);

    if (this.gameMode === 'target_hunt') {
      const soundRadius = this.weaponStats.suppressed ? 14 : 30;
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.alerted) continue;
        const dist = enemy.position.distanceTo(this.playerPos);
        if (
          shouldAlertTargetHuntEnemy({
            alreadyAlerted: false,
            distanceToPlayer: dist,
            hasLineOfSight: false,
            playerSoundRadiusM: soundRadius,
          })
        ) {
          enemy.alerted = true;
        }
      }
    }

    // Recoil kick & snappy bolt kickback impulse
    const kickMult = this.ads ? 0.65 : 1.0;
    const crouchMult = this.crouching ? 0.72 : 1.0;
    const kick = 0.022 * this.weaponStats.recoilKick * kickMult * crouchMult;
    this.recoilPitch += kick;
    this.recoilKickImpulse = Math.min(1.4, (0.55 + this.weaponStats.recoilKick * 0.45) * (this.ads ? 0.72 : 1.0));

    // Muzzle flash & physical 3D ejected shell casing
    this.muzzleFlashTimer = 0.045;
    if (this.weaponRig) {
      this.weaponRig.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
      this.weaponRig.muzzleFlashMesh.scale.setScalar(this.weaponStats.muzzleFlashScale);
    }
    this.spawnShellCasing();

    // Raycast pellets
    const spread = this.ads ? this.weaponStats.adsSpread : this.weaponStats.hipSpread;
    const crouchSpread = this.crouching ? spread * 0.78 : spread;

    const shootables = [...this.level.shootableMeshes, ...this.enemyShootTargets];

    let registeredHitThisShot = false;
    for (let p = 0; p < this.weaponStats.pellets; p++) {
      this.camera.getWorldDirection(_v1);
      // Apply spread perturbation
      _v2.set(
        (Math.random() - 0.5) * 2 * crouchSpread,
        (Math.random() - 0.5) * 2 * crouchSpread,
        (Math.random() - 0.5) * 2 * crouchSpread
      );
      _v1.add(_v2).normalize();

      _raycaster.set(this.camera.position, _v1);
      _raycaster.far = 65;

      const hits = _raycaster.intersectObjects(shootables, false);

      // Find first non-destroyed hit
      let hit = hits.find((h) => {
        const destId = h.object.userData.destructibleId as string | undefined;
        if (destId) {
          const ent = this.level!.destructibles.find((d) => d.id === destId);
          return ent && !ent.destroyed;
        }
        const eId = h.object.userData.enemyId as number | undefined;
        if (eId) {
          const enemy = this.enemies.find((e) => e.id === eId);
          return enemy && !enemy.dead;
        }
        return true;
      });

      // On touch controls: check expanded layer-2 hitboxes if core visual mesh missed
      if (this.touchEnabled && (!hit || hit.object.userData.enemyId === undefined)) {
        const maxDist = hit ? hit.distance : 65;
        _raycaster.layers.set(2);
        const proxyHits = _raycaster.intersectObjects(this.enemyTouchProxies, false);
        _raycaster.layers.set(0);
        const validProxy = proxyHits.find((h) => {
          if (h.distance >= maxDist) return false;
          const eId = h.object.userData.enemyId as number | undefined;
          const enemy = eId ? this.enemies.find((e) => e.id === eId) : undefined;
          return Boolean(enemy && !enemy.dead);
        });
        if (validProxy) {
          hit = validProxy;
        }
      }

      if (!hit) continue;

      const enemyId = hit.object.userData.enemyId as number | undefined;
      if (enemyId !== undefined) {
        const enemy = this.enemies.find((e) => e.id === enemyId);
        if (enemy && !enemy.dead) {
          if (hit.object.userData.isShield) {
            // Ballistic shield deflects with metallic sparks!
            this.spawnImpactParticles(hit.point, 0x93c5fd, 5, 0.03);
            soundEngine.playImpact('drum', hit.point.x, hit.point.z, false);
            if (enemy.isDummy) {
              this.sandboxLastDamage = 0;
              this.sandboxLastZone = 'shield';
              this.sandboxLastDistanceM = Math.round(hit.distance);
            }
          } else {
            const isHead = Boolean(hit.object.userData.isHead);
            const dmg = calculateHitDamage(
              this.weaponStats.damage,
              hit.distance,
              isHead,
              1,
              this.weaponStats.minFalloff ?? 0.45
            );
            this.damageEnemy(enemy, dmg, isHead, hit.point, _v1.x, _v1.z);
            if (!registeredHitThisShot) {
              this.shotsHit++;
              registeredHitThisShot = true;
            }
          }
        }
        continue;
      }

      const destructibleId = hit.object.userData.destructibleId as string | undefined;
      if (destructibleId) {
        const ent = this.level.destructibles.find((d) => d.id === destructibleId);
        if (ent && !ent.destroyed) {
          this.damageDestructible(ent, this.weaponStats.damage, hit.point);
          if (!registeredHitThisShot) {
            this.shotsHit++;
            registeredHitThisShot = true;
          }
        }
        continue;
      }

      // Concrete / container wall dust, hot bright sparks & persistent impact decal mark
      this.spawnImpactParticles(hit.point, 0x9ca3af, 4, 0.036);
      this.spawnImpactParticles(hit.point, 0xffb74d, 3, 0.019);
      if (hit.face) {
        _normalMat.getNormalMatrix(hit.object.matrixWorld);
        _hitNorm.copy(hit.face.normal).applyMatrix3(_normalMat).normalize();
        this.spawnImpactMark(hit.point, _hitNorm, 0.16, 0x16191f);
      }
      soundEngine.playImpact('wall', hit.point.x, hit.point.z, false);
    }

    if (this.ammo <= 0 && this.reserveAmmo > 0 && !this.reloading) {
      this.triggerReload();
    }

    this.emitHud();
  }

  private damageEnemy(
    enemy: ActiveEnemy,
    damage: number,
    isHeadshot: boolean,
    hitPoint: THREE.Vector3,
    hitDirX = 0,
    hitDirZ = 0,
    isExplosion = false
  ): void {
    if (enemy.isDummy && enemy.firstHitTimeSec == null) {
      enemy.firstHitTimeSec = this.runTimeSec;
    }

    if (this.gameMode === 'target_hunt') {
      enemy.alerted = true;
      for (const ally of this.enemies) {
        if (!ally.dead && !ally.alerted && ally.position.distanceTo(enemy.position) <= 10.5) {
          ally.alerted = true;
        }
      }
    }

    enemy.hp -= damage;
    enemy.hitFlashTimer = 0.06;
    for (const mat of enemy.rig.hitFlashMaterials) {
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.65;
    }

    if (enemy.isDummy) {
      this.sandboxLastDamage = damage;
      this.sandboxLastZone = isHeadshot ? 'head' : 'body';
      this.sandboxLastDistanceM = Math.max(1, Math.round(enemy.position.distanceTo(this.playerPos)));
      this.sandboxShotsHit++;
      this.sandboxTotalDamage += damage;
      if (this.runTimeSec - this.sandboxLastHitSec > 3.0) {
        this.sandboxBurstStartSec = this.runTimeSec;
        this.sandboxBurstDamage = damage;
      } else {
        this.sandboxBurstDamage += damage;
      }
      this.sandboxLastHitSec = this.runTimeSec;
    }

    // Immediate upper-body flinch + ground hit mark
    enemy.flinchPitch = isHeadshot ? -0.58 : -0.22;
    enemy.flinchYaw = (Math.random() - 0.5) * (isHeadshot ? 0.42 : 0.24);
    this.spawnImpactParticles(hitPoint, 0xef4444, isHeadshot ? 13 : 6, isHeadshot ? 0.048 : 0.04);
    if (isHeadshot) {
      this.spawnImpactParticles(hitPoint, 0xfbbf24, 5, 0.028);
      soundEngine.playHeadshotImpact(hitPoint.x, hitPoint.z);
    }
    _v3.set(hitPoint.x, 0.02, hitPoint.z);
    _hitNorm.set(0, 1, 0);
    this.spawnImpactMark(_v3, _hitNorm, isHeadshot || enemy.hp <= 0 ? 0.55 : 0.34, 0x4b0d10);
    soundEngine.playImpact('flesh', hitPoint.x, hitPoint.z, enemy.hp <= 0);

    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      enemy.ragdollElapsed = 0;
      enemy.rig.telegraphLaser.visible = false;
      if (enemy.rig.priorityMarker) {
        enemy.rig.priorityMarker.visible = false;
      }

      if (enemy.isDummy) {
        this.sandboxLastTtkSec = Number(
          Math.max(0, this.runTimeSec - (enemy.firstHitTimeSec ?? this.runTimeSec)).toFixed(2)
        );
      }

      const lateral = hitPoint.x - enemy.position.x;
      const kb = computeKnockbackImpulse({
        hitDirX,
        hitDirZ,
        enemyFacingYaw: enemy.yaw,
        damage,
        isHeadshot,
        isExplosion,
        lateralOffset: lateral,
      });
      enemy.kbVelX = kb.vx;
      enemy.kbVelZ = kb.vz;
      enemy.fallSign = kb.fallSign;
      enemy.torsoTwist = kb.torsoTwist;
      enemy.headSnap = kb.headSnap;

      this.hostilesNeutralized++;
      if (isHeadshot) this.headshots++;
      this.score +=
        (enemy.archetype === 'heavy' ? 250 : enemy.archetype === 'flanker' ? 175 : 140) +
        (enemy.isPriorityTarget ? 350 : 0) +
        (isHeadshot ? 85 : 0);
      if (enemy.isPriorityTarget) {
        this.priorityTargetsEliminated++;
        const remainingHvts = Math.max(0, this.priorityTargetsTotal - this.priorityTargetsEliminated);
        if (remainingHvts > 0) {
          const tr = getTranslations(this.language).engine;
          this.setStatusBanner(
            `${tr.hvtEliminated} (${this.priorityTargetsEliminated}/${this.priorityTargetsTotal})`
          );
        }
      }
      this.hitMarkerType = 'kill';
      this.hitMarkerHeadshot = isHeadshot;
      this.hitMarkerTimer = isHeadshot ? 0.32 : 0.25;
      this.hitstopTimer = isHeadshot || enemy.archetype === 'heavy' || enemy.isPriorityTarget ? 0.042 : 0;
      soundEngine.playHitMarker(true, isHeadshot);
      this.checkWaveProgression();
    } else {
      this.hitMarkerType = 'hit';
      this.hitMarkerHeadshot = isHeadshot;
      this.hitMarkerTimer = isHeadshot ? 0.24 : 0.14;

      // Stopping power: slow moving hostiles, interrupt sprinting/telegraph, and stagger back
      const slowSec = this.weaponStats.stoppingPowerSlowSec;
      if (slowSec > 0 && !isExplosion) {
        enemy.slowTimer = Math.max(enemy.slowTimer, slowSec);
        enemy.slowMult = Math.min(enemy.slowMult, this.weaponStats.stoppingPowerSpeedMult);
        if (this.weaponStats.stoppingPowerPct >= 60) {
          enemy.staggerTimer = Math.max(
            enemy.staggerTimer,
            this.weaponStats.stoppingPowerPct >= 80 ? 0.24 : 0.14
          );
        }
        if (enemy.telegraphTimer > 0 && this.weaponStats.stoppingPowerPct >= 60) {
          enemy.telegraphTimer = 0;
          (enemy.rig.telegraphLaser.material as THREE.MeshBasicMaterial).opacity = 0;
          enemy.cooldownTimer = Math.max(enemy.cooldownTimer, 0.55);
        }
        if (this.weaponStats.stoppingPowerPct >= 60) {
          enemy.flinchPitch = isHeadshot ? -0.68 : -0.44;
          const dirLen = Math.hypot(hitDirX, hitDirZ);
          if (dirLen > 0.001 && !enemy.isDummy) {
            enemy.position.x += (hitDirX / dirLen) * 0.24;
            enemy.position.z += (hitDirZ / dirLen) * 0.24;
            this.resolveEntityCollisions(enemy.position, 0.48);
            enemy.rig.group.position.copy(enemy.position);
          }
        }
      }

      soundEngine.playHitMarker(false, isHeadshot);
    }
  }

  private damageDestructible(
    ent: DestructibleEntity,
    damage: number,
    hitPoint: THREE.Vector3
  ): void {
    const res = advanceDestructibleHealth(ent.hp, ent.maxHp, damage);
    ent.hp = res.hp;

    const colorMap: Record<string, number> = {
      crate: 0xa16207,
      door: 0x92400e,
      barrier: 0x6b7280,
      glass: 0x7dd3fc,
      drum: 0xef4444,
    };
    this.spawnImpactParticles(
      hitPoint,
      colorMap[ent.kind] ?? 0x9ca3af,
      res.justDestroyed ? 18 : 5,
      res.justDestroyed ? 0.075 : 0.035
    );
    soundEngine.playImpact(ent.kind, hitPoint.x, hitPoint.z, res.justDestroyed);

    if (res.stage === 'damaged' && !res.justDestroyed) {
      // Visual wear: barriers chip down, crates lean/darken
      if (ent.kind === 'barrier') {
        ent.mesh.scale.y = 0.72;
      } else if (ent.kind === 'crate' || ent.kind === 'door') {
        (ent.primaryMesh.material as THREE.MeshStandardMaterial).color.setHex(0xb49a7e);
      } else if (ent.kind === 'drum') {
        (ent.primaryMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xff4500);
        (ent.primaryMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
      }
    }

    if (res.justDestroyed) {
      ent.destroyed = true;
      ent.mesh.visible = false;
      this.coverDestroyed++;
      this.score += ent.kind === 'drum' ? 120 : 45;

      if (ent.kind === 'drum' && ent.explosionRadius) {
        this.triggerExplosion(ent.position, ent.explosionRadius);
      }
    }
  }

  private triggerExplosion(center: THREE.Vector3, radius: number): void {
    this.hitstopTimer = 0.055;
    const distToPlayer = center.distanceTo(this.playerPos);
    if (distToPlayer < 16) {
      this.trauma = Math.min(1, this.trauma + (1 - distToPlayer / 16) * 0.75);
    }

    this.spawnImpactParticles(center, 0xf97316, 26, 0.12);
    this.spawnImpactParticles(center, 0x374151, 14, 0.16);
    _v3.set(center.x, 0.022, center.z);
    _hitNorm.set(0, 1, 0);
    this.spawnImpactMark(_v3, _hitNorm, 2.2, 0x151518);

    // Damage & blast-knockback nearby enemies
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const d = enemy.position.distanceTo(center);
      if (d <= radius) {
        const dmg = Math.round(180 * (1 - d / (radius + 0.5)));
        this.damageEnemy(
          enemy,
          dmg,
          false,
          enemy.position.clone().setY(1.1),
          enemy.position.x - center.x,
          enemy.position.z - center.z,
          true
        );
      }
    }

    // Chain-detonate / destroy nearby crates or glass
    if (this.level) {
      for (const other of this.level.destructibles) {
        if (other.destroyed) continue;
        const d = other.position.distanceTo(center);
        if (d <= radius * 0.85) {
          this.damageDestructible(other, 140, other.position);
        }
      }
    }

    // Hurt player if too close
    if (distToPlayer < radius * 0.75) {
      const pDmg = Math.round(35 * (1 - distToPlayer / radius));
      this.applyPlayerDamage(pDmg, center.x, center.z);
    }
  }

  private checkWaveProgression(): void {
    const tr = getTranslations(this.language).engine;

    if (this.gameMode === 'target_hunt') {
      const hvtsAlive = this.enemies.some((e) => !e.dead && e.isPriorityTarget);
      if (!hvtsAlive && !this.extractionUnlocked) {
        this.extractionUnlocked = true;
        this.wavesCleared = 1;
        this.level?.extractionDoor.unlock();
        this.setStatusBanner(tr.allHvtsEliminated);
        soundEngine.playExtractionUnlock();
        this.emitHud();
      }
      return;
    }

    const alive = this.enemies.some((e) => !e.dead);
    if (alive) return;

    if (this.gameMode === 'sandbox') {
      this.setStatusBanner(tr.allTargetsDown);
      this.emitHud();
      return;
    }

    this.wavesCleared++;

    if (this.gameMode === 'endless') {
      if (this.sectorDoorUnlocked) return;
      this.score += 150 * this.wavesCleared;
      this.sectorDoorUnlocked = true;
      this.extractionDoorOpen = 0;
      this.level?.extractionDoor.unlock();
      this.spawnCorridorPickups();
      this.setStatusBanner(tr.sectorClearCorridor);
      soundEngine.playExtractionUnlock();
      this.emitHud();
      return;
    }

    if (this.wave < this.maxWaves) {
      this.wave++;
      this.hp = Math.min(this.maxHp, this.hp + 20);
      this.reserveAmmo += this.weaponStats.magSize * 2;
      this.spawnWave(this.wave);
      this.setStatusBanner(`SECTOR 0${this.wave} · ${tr.sectorReinforcements}`);
      soundEngine.playRadioChirp(true);
    } else if (!this.extractionUnlocked) {
      this.extractionUnlocked = true;
      this.level?.extractionDoor.unlock();
      this.setStatusBanner(tr.areaClearExtraction);
      soundEngine.playExtractionUnlock();
      this.emitHud();
    }
  }

  private clearCorridorPickups(): void {
    for (const p of this.corridorPickups) {
      this.scene.remove(p.mesh);
      p.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
    this.corridorPickups = [];
  }

  private spawnCorridorPickups(): void {
    this.clearCorridorPickups();
    const specs: Array<{ kind: 'medkit' | 'ammo'; x: number; z: number }> = [
      { kind: 'medkit', x: -0.85, z: -25.8 },
      { kind: 'ammo', x: 0.85, z: -27.7 },
    ];
    for (const s of specs) {
      const mesh = buildCorridorPickupMesh(s.kind);
      mesh.position.set(s.x, 0, s.z);
      this.scene.add(mesh);
      this.corridorPickups.push({
        kind: s.kind,
        position: new THREE.Vector3(s.x, 0, s.z),
        mesh,
        collected: false,
      });
    }
  }

  private spawnTargetHuntPickups(): void {
    this.clearCorridorPickups();
    for (const s of TARGET_HUNT_RESUPPLY_SPOTS) {
      const mesh = buildCorridorPickupMesh(s.kind);
      mesh.position.set(s.x, 0, s.z);
      this.scene.add(mesh);
      this.corridorPickups.push({
        kind: s.kind,
        position: new THREE.Vector3(s.x, 0, s.z),
        mesh,
        collected: false,
      });
    }
  }

  private updateCorridorPickups(dt: number): void {
    for (const p of this.corridorPickups) {
      if (p.collected) continue;
      p.mesh.rotation.y += dt * 1.4;
      p.mesh.position.y = Math.sin(this.runTimeSec * 3.2) * 0.05;
      const dist = Math.hypot(this.playerPos.x - p.position.x, this.playerPos.z - p.position.z);
      if (dist <= 1.35) {
        const tr = getTranslations(this.language).engine;
        p.collected = true;
        p.mesh.visible = false;
        if (p.kind === 'medkit') {
          if (this.hp < this.maxHp) {
            const healed = Math.min(45, this.maxHp - this.hp);
            this.hp = Math.min(this.maxHp, this.hp + 45);
            this.setStatusBanner(`${tr.medkitAcquired} · +${Math.round(healed)} HP`);
          } else {
            this.score += 50;
            this.setStatusBanner(tr.medkitOptimal);
          }
          soundEngine.playGearClick(1.45);
        } else {
          this.ammo = this.weaponStats.magSize;
          this.reloading = false;
          this.reloadTimer = 0;
          this.reserveAmmo = Math.max(
            this.reserveAmmo + this.weaponStats.magSize * 3,
            this.weaponStats.initialReserve
          );
          this.setStatusBanner(tr.ammoResupply);
          soundEngine.playGearClick(1.1);
        }
        this.emitHud();
      }
    }
  }

  private advanceToNextEndlessSector(): void {
    this.sectorTransitionTimer = 0;
    this.sectorDoorUnlocked = false;
    this.extractionDoorOpen = 0;
    this.clearCorridorPickups();
    this.clearEnemies();
    this.clearImpactMarks();

    this.wave++;
    this.rebuildLevel(this.wave - 1);

    const spawn = this.level!.playerSpawn;
    this.playerPos.set(spawn.x, 0, spawn.z);
    this.playerVel.set(0, 0, 0);
    this.yaw = spawn.yaw;
    this.pitch = 0;
    this.prevYaw = spawn.yaw;
    this.prevPitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;

    this.spawnWave(this.wave);
    const tr = getTranslations(this.language).engine;
    this.setStatusBanner(
      `SECTOR ${String(this.wave).padStart(2, '0')} · ${tr.escalatingHostiles}`
    );
    soundEngine.playRadioChirp(true);
    this.updateCameraRig(0.016, 0);
    this.emitHud();
  }

  private applyPlayerDamage(amount: number, sourceX: number, sourceZ: number): void {
    if (this.hp <= 0 || this.gameState !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.damageFlash = 0.85;
    this.trauma = Math.min(0.85, this.trauma + 0.35);

    const dx = sourceX - this.playerPos.x;
    const dz = sourceZ - this.playerPos.z;
    const worldAngle = Math.atan2(dx, -dz);
    this.damageAngleRad = worldAngle - (-this.yaw);

    soundEngine.playPlayerHurt();

    if (this.hp <= 0) {
      this.beginDeathSequence();
    }
  }

  private beginDeathSequence(): void {
    this.clearHeldInputs();
    this.exitPointerLock();
    this.deathElapsed = 0;
    this.deathRollSide = Math.random() < 0.5 ? -1 : 1;
    this.deathStartEyeY = this.eyeHeight;
    this.deathStartPitch = this.pitch;
    this.deathStartYaw = this.yaw;
    this.ads = false;
    this.adsBlend = 0;
    this.flashlight.intensity = 14;
    this.setStatusBanner(getTranslations(this.language).engine.vitalsCritical);
    soundEngine.playDeathSequence();
    soundEngine.setMuffleAmount(0.35);
    soundEngine.stopAmbient();
    this.setGameState('dying');
    this.emitHud();
  }

  private updateDying(dt: number): void {
    this.deathElapsed += dt;
    const p = Math.min(1, this.deathElapsed / this.deathDuration);

    // Muffle world audio progressively as operator loses consciousness
    soundEngine.setMuffleAmount(Math.min(1, p * 1.35));

    // Camera drops from eye height onto concrete and rolls sideways (first 0.65s + floor impact bounce)
    const dropT = Math.min(1, this.deathElapsed / 0.62);
    const dropEase =
      dropT < 1
        ? Math.pow(dropT, 2.05)
        : 1 - Math.sin(Math.min(1, (this.deathElapsed - 0.62) / 0.24) * Math.PI) * 0.06;

    const camY = THREE.MathUtils.lerp(this.deathStartEyeY, 0.22, dropEase);
    const roll = this.deathRollSide * 1.14 * dropEase;
    const pitch = THREE.MathUtils.lerp(this.deathStartPitch, 0.25, dropEase);
    const yaw = this.deathStartYaw + this.deathRollSide * 0.22 * dropEase;

    this.camera.position.set(this.playerPos.x, camY, this.playerPos.z);
    _euler.set(pitch, yaw, roll, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Lower weapon aside onto the floor
    this.weaponAnchor.position.y = THREE.MathUtils.lerp(this.weaponAnchor.position.y, -0.34, 1 - Math.exp(-6 * dt));
    this.weaponAnchor.rotation.z = THREE.MathUtils.lerp(this.weaponAnchor.rotation.z, this.deathRollSide * 0.6, 1 - Math.exp(-6 * dt));

    // Step dead enemy ragdolls & decay enemy muzzle flashes without firing further shots
    for (const enemy of this.enemies) {
      if (enemy.dead) {
        this.stepDeadEnemyRagdoll(enemy, dt);
      } else if (enemy.muzzleTimer > 0) {
        enemy.muzzleTimer = Math.max(0, enemy.muzzleTimer - dt);
        (enemy.rig.muzzleFlash.material as THREE.MeshBasicMaterial).opacity = enemy.muzzleTimer / 0.05;
      }
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (p >= 1) {
      soundEngine.setMuffleAmount(0);
      this.finalizeGameOver(false);
    }
  }

  private beginExtractionSequence(): void {
    this.clearHeldInputs();
    this.exitPointerLock();
    this.extractionElapsed = 0;
    this.ads = false;
    this.adsBlend = 0;
    this.setStatusBanner(getTranslations(this.language).engine.extractionConfirmed);
    soundEngine.playRadioChirp(true);
    this.setGameState('extracting');
    this.emitHud();
  }

  private updateExtracting(dt: number): void {
    this.extractionElapsed += dt;
    const p = Math.min(1, this.extractionElapsed / this.extractionDuration);

    // Smoothly walk forward into the open extraction corridor / pad while fading out
    const walkTargetZ = this.level
      ? this.level.extractionDoor.zoneCenter.z - 2.6
      : -26.8;
    this.playerPos.z = Math.max(walkTargetZ, this.playerPos.z - dt * 1.9);
    this.playerPos.x = THREE.MathUtils.lerp(this.playerPos.x, 0, 1 - Math.exp(-4 * dt));
    this.strideDistance += 1.9 * dt;
    this.updateCameraRig(dt, 1.9);
    this.updateWeaponViewModel(dt, 1.9, false);
    this.weaponAnchor.position.y -= 0.05 * p;

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (p >= 1) {
      this.finalizeGameOver(true);
    }
  }

  private updateEnemies(dt: number): void {
    if (!this.level) return;

    // Attack token pool: max 2 simultaneous attackers so firefights stay tactical & fair
    let activeAttackers = this.enemies.filter((e) => !e.dead && e.telegraphTimer > 0).length;

    for (const enemy of this.enemies) {
      if (enemy.dead) {
        this.stepDeadEnemyRagdoll(enemy, dt);
        continue;
      }

      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer -= dt;
        if (enemy.hitFlashTimer <= 0) {
          for (const mat of enemy.rig.hitFlashMaterials) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      }

      // Recover non-lethal hit flinch smoothly
      const flinchDecay = 1 - Math.exp(-12 * dt);
      enemy.flinchPitch = THREE.MathUtils.lerp(enemy.flinchPitch, 0, flinchDecay);
      enemy.flinchYaw = THREE.MathUtils.lerp(enemy.flinchYaw, 0, flinchDecay);
      enemy.rig.torsoPivot.rotation.x = enemy.flinchPitch;
      enemy.rig.torsoPivot.rotation.y = enemy.flinchYaw;

      if (enemy.muzzleTimer > 0) {
        enemy.muzzleTimer -= dt;
        (enemy.rig.muzzleFlash.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0,
          enemy.muzzleTimer / 0.05
        );
      }

      if (enemy.rig.priorityMarker) {
        enemy.rig.priorityMarker.rotation.y += dt * 2.2;
        enemy.rig.priorityMarker.position.y =
          2.12 * enemy.rig.scale + Math.sin(this.runTimeSec * 3.4 + enemy.patrolSeed) * 0.06;
      }

      if (enemy.isDummy) {
        continue;
      }

      if (enemy.cooldownTimer > 0) enemy.cooldownTimer -= dt;

      const dx = this.playerPos.x - enemy.position.x;
      const dz = this.playerPos.z - enemy.position.z;
      const dist = Math.hypot(dx, dz);

      // Line of sight check
      const hasLos = this.checkEnemyLineOfSight(enemy.position, dist);

      // Target Hunt enemies hold local zone patrol until player enters proximity, LOS, or fires nearby
      if (this.gameMode === 'target_hunt' && !enemy.alerted) {
        if (
          shouldAlertTargetHuntEnemy({
            alreadyAlerted: false,
            distanceToPlayer: dist,
            hasLineOfSight: hasLos,
          })
        ) {
          enemy.alerted = true;
        } else {
          const orbitAngle = this.runTimeSec * 0.75 + enemy.patrolSeed;
          const targetPx = enemy.patrolOrigin.x + Math.cos(orbitAngle) * 1.25;
          const targetPz = enemy.patrolOrigin.z + Math.sin(orbitAngle) * 1.25;
          const pdx = targetPx - enemy.position.x;
          const pdz = targetPz - enemy.position.z;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist > 0.15) {
            const pSpeed = enemy.speed * 0.34;
            enemy.position.x += (pdx / pDist) * pSpeed * dt;
            enemy.position.z += (pdz / pDist) * pSpeed * dt;
            this.resolveEntityCollisions(enemy.position, 0.48);
            enemy.rig.group.position.copy(enemy.position);

            const pYaw = Math.atan2(pdx, pdz);
            const pDiff = Math.atan2(Math.sin(pYaw - enemy.yaw), Math.cos(pYaw - enemy.yaw));
            enemy.yaw += pDiff * Math.min(1, 5 * dt);
            enemy.rig.group.rotation.y = enemy.yaw;

            enemy.stridePhase += dt * pSpeed * 3.0;
            enemy.rig.leftLegPivot.rotation.x = Math.sin(enemy.stridePhase) * 0.32;
            enemy.rig.rightLegPivot.rotation.x = -Math.sin(enemy.stridePhase) * 0.32;
          }
          continue;
        }
      }

      // Face player smoothly
      const targetYaw = Math.atan2(dx, dz);
      const yawDiff = Math.atan2(Math.sin(targetYaw - enemy.yaw), Math.cos(targetYaw - enemy.yaw));
      enemy.yaw += yawDiff * Math.min(1, 7 * dt);
      enemy.rig.group.rotation.y = enemy.yaw;

      // Telegraph windup countdown
      if (enemy.telegraphTimer > 0) {
        enemy.telegraphTimer -= dt;
        const laserMat = enemy.rig.telegraphLaser.material as THREE.MeshBasicMaterial;
        laserMat.opacity = 0.65;
        if (enemy.telegraphTimer <= 0) {
          laserMat.opacity = 0;
          this.executeEnemyShot(enemy, dist, hasLos);
        }
        continue;
      }

      if (enemy.staggerTimer > 0) {
        enemy.staggerTimer = Math.max(0, enemy.staggerTimer - dt);
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer <= 0) {
          enemy.slowMult = 1;
        }
      }

      const action = chooseEnemyAction({
        archetype: enemy.archetype,
        distanceToPlayer: dist,
        hasLineOfSight: hasLos,
        telegraphTimer: enemy.telegraphTimer,
        cooldownTimer: enemy.cooldownTimer,
        hasAttackToken: activeAttackers < 2,
        hpRatio: enemy.hp / enemy.maxHp,
        isStaggered: enemy.slowTimer > 0 && enemy.slowMult <= 0.6,
      });

      if (action === 'fire') {
        activeAttackers++;
        const shotParams = computeEnemyShotParams({
          archetype: enemy.archetype,
          distance: dist,
          playerCrouching: this.crouching,
          playerMovingSpeed: Math.hypot(this.playerVel.x, this.playerVel.z),
          playerLeaning: this.targetLean !== 0,
          touchEnabled: this.touchEnabled,
          wave: this.wave,
          endless: this.gameMode === 'endless',
        });
        enemy.telegraphTimer = shotParams.telegraphSec;
        soundEngine.playEnemyTelegraph(enemy.position.x, enemy.position.z);
        continue;
      }

      let moveX = 0;
      let moveZ = 0;
      if (action === 'advance') {
        moveX = dx / Math.max(0.1, dist);
        moveZ = dz / Math.max(0.1, dist);
      } else if (action === 'flank') {
        const nx = dx / Math.max(0.1, dist);
        const nz = dz / Math.max(0.1, dist);
        // Lateral + forward diagonal rush
        moveX = nx * 0.55 + -nz * enemy.flankDir * 0.83;
        moveZ = nz * 0.55 + nx * enemy.flankDir * 0.83;
      } else {
        // Strafe slowly behind cover
        const nx = dx / Math.max(0.1, dist);
        const nz = dz / Math.max(0.1, dist);
        const sway = Math.sin(this.runTimeSec * 1.6 + enemy.patrolSeed);
        moveX = -nz * sway * 0.35;
        moveZ = nx * sway * 0.35;
      }

      const effectiveSpeed =
        enemy.staggerTimer > 0
          ? 0
          : enemy.speed * (enemy.slowTimer > 0 ? enemy.slowMult : 1);
      enemy.position.x += moveX * effectiveSpeed * dt;
      enemy.position.z += moveZ * effectiveSpeed * dt;
      this.resolveEntityCollisions(enemy.position, 0.48);
      enemy.rig.group.position.copy(enemy.position);

      // Hip-pivoted leg stride animation
      const moving = Math.hypot(moveX, moveZ) > 0.1;
      if (moving) {
        enemy.stridePhase += dt * effectiveSpeed * 3.1;
        enemy.rig.leftLegPivot.rotation.x = Math.sin(enemy.stridePhase) * 0.45;
        enemy.rig.rightLegPivot.rotation.x = -Math.sin(enemy.stridePhase) * 0.45;
      }
    }
  }

  private stepDeadEnemyRagdoll(enemy: ActiveEnemy, dt: number): void {
    const duration = 0.85;
    if (enemy.ragdollElapsed >= duration && Math.hypot(enemy.kbVelX, enemy.kbVelZ) < 0.04) {
      return;
    }

    // Fade hit flash if killed mid-flash
    if (enemy.hitFlashTimer > 0) {
      enemy.hitFlashTimer -= dt;
      if (enemy.hitFlashTimer <= 0) {
        for (const mat of enemy.rig.hitFlashMaterials) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    }

    // Slide body with knockback velocity & ground friction, colliding with walls/cover
    if (Math.hypot(enemy.kbVelX, enemy.kbVelZ) > 0.03) {
      enemy.position.x += enemy.kbVelX * dt;
      enemy.position.z += enemy.kbVelZ * dt;
      this.resolveEntityCollisions(enemy.position, 0.48);
      enemy.rig.group.position.copy(enemy.position);
      const drag = Math.exp(-5.4 * dt);
      enemy.kbVelX *= drag;
      enemy.kbVelZ *= drag;
    }

    enemy.ragdollElapsed = Math.min(duration, enemy.ragdollElapsed + dt);
    const t = enemy.ragdollElapsed / duration;
    // Accelerating gravity drop with subtle bounce on impact around t = 0.68
    const fallEase = t < 0.68 ? Math.pow(t / 0.68, 1.85) : 1.0 - Math.sin(((t - 0.68) / 0.32) * Math.PI) * 0.07;

    const rig = enemy.rig;
    const s = rig.scale;
    const restY = 0.16 * s;
    rig.pelvisGroup.position.y = THREE.MathUtils.lerp(0.78 * s, restY, fallEase);
    rig.pelvisGroup.rotation.x = enemy.fallSign * (Math.PI * 0.47) * fallEase;
    rig.pelvisGroup.rotation.z = enemy.torsoTwist * 0.42 * fallEase;

    // Upper torso whips back then settles limp
    rig.torsoPivot.rotation.x = enemy.fallSign * 0.24 * Math.sin(t * Math.PI);
    rig.torsoPivot.rotation.y = enemy.torsoTwist * 0.65 * Math.min(1, t * 1.4);

    // Head snaps back/side on lethal impact
    rig.headPivot.rotation.x = enemy.headSnap * Math.min(1, t * 1.6);
    rig.headPivot.rotation.z = enemy.collapseSide * 0.28 * fallEase;

    // Legs bend & splay naturally
    rig.leftLegPivot.rotation.x = -enemy.fallSign * 0.34 * fallEase;
    rig.rightLegPivot.rotation.x = enemy.fallSign * 0.14 * fallEase;
    rig.leftLegPivot.rotation.z = -0.18 * fallEase;
    rig.rightLegPivot.rotation.z = 0.22 * fallEase;

    // Arms flop outward toward floor
    rig.armGroup.rotation.x = enemy.fallSign * 0.52 * fallEase;
    rig.armGroup.rotation.z = 0.48 * enemy.collapseSide * fallEase;
    rig.leftArmPivot.rotation.x = -enemy.fallSign * 0.45 * fallEase;
    rig.leftArmPivot.rotation.z = -0.55 * fallEase;

    // Ground shadow stretches softly under collapsed silhouette
    rig.shadowPlane.scale.set(1.15, 1.45, 1);
    (rig.shadowPlane.material as THREE.MeshBasicMaterial).opacity = 0.45 - 0.14 * fallEase;
  }

  private checkEnemyLineOfSight(enemyPos: THREE.Vector3, dist: number): boolean {
    if (!this.level || dist > 32) return false;
    _v1.set(enemyPos.x, 1.35, enemyPos.z);
    _v2.set(this.camera.position.x, this.camera.position.y, this.camera.position.z);
    _v3.subVectors(_v2, _v1).normalize();
    _raycaster.set(_v1, _v3);
    _raycaster.far = dist;

    const hits = _raycaster.intersectObjects(this.level.shootableMeshes, false);
    for (const hit of hits) {
      const destId = hit.object.userData.destructibleId as string | undefined;
      if (destId) {
        const ent = this.level.destructibles.find((d) => d.id === destId);
        if (!ent || ent.destroyed || !ent.blocksSight) continue;
      }
      return false;
    }
    return true;
  }

  private executeEnemyShot(enemy: ActiveEnemy, dist: number, hasLos: boolean): void {
    const shotParams = computeEnemyShotParams({
      archetype: enemy.archetype,
      distance: dist,
      playerCrouching: this.crouching,
      playerMovingSpeed: Math.hypot(this.playerVel.x, this.playerVel.z),
      playerLeaning: this.targetLean !== 0,
      touchEnabled: this.touchEnabled,
      wave: this.wave,
      endless: this.gameMode === 'endless',
    });
    enemy.muzzleTimer = 0.05;
    enemy.cooldownTimer = shotParams.cooldownSec;
    soundEngine.playEnemyShot(enemy.position.x, enemy.position.z, enemy.archetype === 'heavy');

    if (!hasLos) return;
    if (Math.random() <= shotParams.hitChance) {
      this.applyPlayerDamage(shotParams.damage, enemy.position.x, enemy.position.z);
    } else {
      // Audible/visual near-miss beside player so missed enemy shots feel tense & physical
      const dx = this.playerPos.x - enemy.position.x;
      const dz = this.playerPos.z - enemy.position.z;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      const perpX = -dz / len;
      const perpZ = dx / len;
      const lateral = (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.5);
      const depth = 0.4 + Math.random() * 1.8;
      const missX = this.playerPos.x + perpX * lateral + (dx / len) * depth;
      const missZ = this.playerPos.z + perpZ * lateral + (dz / len) * depth;

      soundEngine.playNearMiss(missX, missZ);
      _v3.set(missX, 0.25 + Math.random() * 1.1, missZ);
      this.spawnImpactParticles(_v3, 0xfbbf24, 3, 0.025);
      _v3.set(missX, 0.02, missZ);
      _hitNorm.set(0, 1, 0);
      this.spawnImpactMark(_v3, _hitNorm, 0.14, 0x16191f);
    }
  }

  private resolvePlayerCollisions(): void {
    this.resolveEntityCollisions(this.playerPos, 0.42);
  }

  private resolveEntityCollisions(pos: THREE.Vector3, radius: number): void {
    if (!this.level) return;
    for (const obs of this.level.staticObstacles) {
      const res = resolveCircleAABB(pos.x, pos.z, radius, obs.aabb);
      pos.x = res.x;
      pos.z = res.z;
    }
    for (const dest of this.level.destructibles) {
      if (dest.destroyed) continue;
      const res = resolveCircleAABB(pos.x, pos.z, radius, dest.aabb);
      pos.x = res.x;
      pos.z = res.z;
    }
    const b = this.level.bounds;
    pos.x = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
    const corridorOpen = this.extractionUnlocked || this.sectorDoorUnlocked;
    if (this.gameMode === 'target_hunt') {
      const gateLockZ = this.level.extractionDoor.pivot.position.z + 0.9;
      const minZ = corridorOpen ? b.minZ : gateLockZ;
      pos.z = THREE.MathUtils.clamp(pos.z, minZ, b.maxZ);
    } else {
      const minZ = corridorOpen && Math.abs(pos.x) < 1.85 ? -30.5 : b.minZ;
      pos.z = THREE.MathUtils.clamp(pos.z, minZ, b.maxZ);
    }
  }

  private spawnImpactParticles(
    origin: THREE.Vector3,
    colorHex: number,
    count: number,
    baseSize: number
  ): void {
    const cap = this.simplifiedPhysics ? Math.ceil(count * 0.55) : count;
    for (let i = 0; i < cap; i++) {
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      const slot = this.particles[idx];
      slot.active = true;
      slot.maxLife = 0.35 + Math.random() * 0.5;
      slot.life = slot.maxLife;
      slot.px = origin.x + (Math.random() - 0.5) * 0.15;
      slot.py = Math.max(0.08, origin.y + (Math.random() - 0.5) * 0.15);
      slot.pz = origin.z + (Math.random() - 0.5) * 0.15;
      slot.vx = (Math.random() - 0.5) * 5.2;
      slot.vy = 1.4 + Math.random() * 4.5;
      slot.vz = (Math.random() - 0.5) * 5.2;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.size = baseSize * (0.7 + Math.random() * 0.8);
      slot.gravity = 11.5;
      slot.colorHex = colorHex;
      this.particleMesh.setColorAt(idx, _color.setHex(colorHex));
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateParticles(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _m4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _m4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      if (p.py < 0.03) {
        p.py = 0.03;
        p.vy *= -0.35;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      p.rx += dt * 7;
      p.ry += dt * 5;
      const s = p.size * Math.min(1, (p.life / p.maxLife) * 1.4);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _v1.set(p.px, p.py, p.pz);
      _scale.set(s, s, s);
      _m4.compose(_v1, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _m4);
    }
    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private clearShellCasings(): void {
    this.casingCursor = 0;
    for (let i = 0; i < this.maxCasings; i++) {
      this.casings[i].active = false;
      _m4.makeScale(0, 0, 0);
      this.casingMesh.setMatrixAt(i, _m4);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;
  }

  private spawnShellCasing(): void {
    if (!this.casingMesh) return;
    const idx = this.casingCursor;
    this.casingCursor = (this.casingCursor + 1) % this.maxCasings;
    const slot = this.casings[idx];

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    const isShotgun = this.loadout.chassis === 'benelli';
    const isVykhlop = this.loadout.chassis === 'vykhlop';
    const sideOffset = this.ads ? 0.11 : 0.21;

    slot.active = true;
    slot.life = 4.2;
    slot.px = this.camera.position.x + rightX * sideOffset + fwdX * 0.26;
    slot.py = this.camera.position.y - 0.11;
    slot.pz = this.camera.position.z + rightZ * sideOffset + fwdZ * 0.26;

    const ejectRight = 2.1 + Math.random() * 1.1;
    const ejectUp = 1.6 + Math.random() * 0.8;
    const ejectBack = -0.35 + (Math.random() - 0.5) * 0.5;
    slot.vx = rightX * ejectRight + fwdX * ejectBack;
    slot.vy = ejectUp;
    slot.vz = rightZ * ejectRight + fwdZ * ejectBack;

    slot.rx = Math.random() * Math.PI;
    slot.ry = Math.random() * Math.PI;
    slot.rz = Math.random() * Math.PI;
    slot.vrx = 12 + Math.random() * 14;
    slot.vry = 9 + Math.random() * 11;
    slot.vrz = 14 + Math.random() * 12;
    slot.bounces = 0;
    slot.scaleY = isShotgun ? 1.35 : isVykhlop ? 1.5 : 1.0;

    this.casingMesh.setColorAt(
      idx,
      _color.setHex(isShotgun ? 0xb91c1c : isVykhlop ? 0xc29a3b : 0xd9ad42)
    );
    if (this.casingMesh.instanceColor) {
      this.casingMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateShellCasings(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < this.maxCasings; i++) {
      const c = this.casings[i];
      if (!c.active) continue;
      anyUpdated = true;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        _m4.makeScale(0, 0, 0);
        this.casingMesh.setMatrixAt(i, _m4);
        continue;
      }
      if (c.py > 0.016 || c.vy > 0.05) {
        c.vy -= 12.2 * dt;
        c.px += c.vx * dt;
        c.py += c.vy * dt;
        c.pz += c.vz * dt;
        c.rx += c.vrx * dt;
        c.ry += c.vry * dt;
        c.rz += c.vrz * dt;
        if (c.py <= 0.015) {
          c.py = 0.015;
          if (c.bounces < 2 && Math.abs(c.vy) > 0.45) {
            c.vy = -c.vy * 0.36;
            c.vx *= 0.58;
            c.vz *= 0.58;
            c.vrx *= 0.45;
            c.vrz *= 0.45;
            c.bounces++;
          } else {
            c.vy = 0;
            c.vx = 0;
            c.vz = 0;
            c.vrx = 0;
            c.vry = 0;
            c.vrz = 0;
            c.rx = Math.PI * 0.5;
          }
        }
      }
      const radiusScale = c.scaleY > 1.25 ? 1.2 : 1.0;
      _euler.set(c.rx, c.ry, c.rz);
      _quat.setFromEuler(_euler);
      _v1.set(c.px, c.py, c.pz);
      _scale.set(radiusScale, c.scaleY, radiusScale);
      _m4.compose(_v1, _quat, _scale);
      this.casingMesh.setMatrixAt(i, _m4);
    }
    if (anyUpdated) {
      this.casingMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private finalizeGameOver(victory: boolean): void {
    this.clearHeldInputs();
    this.exitPointerLock();
    soundEngine.stopAmbient();

    const accuracyPct =
      this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0;
    const timeBonus = victory ? Math.max(0, Math.round(500 - this.runTimeSec * 4)) : 0;
    const finalScore = this.score + timeBonus + (victory ? this.hp * 5 : 0);

    const isEndless = this.gameMode === 'endless';
    const isTargetHunt = this.gameMode === 'target_hunt';
    let modeBest = isEndless
      ? this.bestScoreEndless
      : isTargetHunt
        ? this.bestScoreHunt
        : this.bestScore;
    if (finalScore > modeBest) {
      modeBest = finalScore;
      if (isEndless) {
        this.bestScoreEndless = finalScore;
      } else if (isTargetHunt) {
        this.bestScoreHunt = finalScore;
      } else {
        this.bestScore = finalScore;
      }
      try {
        localStorage.setItem(
          isEndless
            ? 'axon4_endless_best_score'
            : isTargetHunt
              ? 'axon4_hunt_best_score'
              : 'axon4_best_score',
          String(finalScore)
        );
      } catch {
        // ignore
      }
    }

    this.setGameState('gameover');
    this.callbacks.onGameOver({
      gameMode: this.gameMode,
      victory,
      score: finalScore,
      bestScore: modeBest,
      timeSec: Math.round(this.runTimeSec),
      hostilesNeutralized: this.hostilesNeutralized,
      hostilesTotal: this.hostilesTotal,
      coverDestroyed: this.coverDestroyed,
      accuracyPct,
      headshots: this.headshots,
      waveReached: this.wave,
      wavesCleared: this.wavesCleared,
      priorityTargetsEliminated: isTargetHunt ? this.priorityTargetsEliminated : undefined,
      priorityTargetsTotal: isTargetHunt ? this.priorityTargetsTotal : undefined,
    });
  }

  private emitHud(): void {
    const alive = this.enemies.filter((e) => !e.dead).length;
    const priorityTargetsRemaining =
      this.gameMode === 'target_hunt'
        ? this.enemies.filter((e) => !e.dead && e.isPriorityTarget).length
        : 0;

    let currentZoneId: TargetHuntZoneId | null = null;
    let nextTargetZoneId: TargetHuntZoneId | null = null;
    let nextTargetDistanceM: number | null = null;
    let nextTargetBearingRad: number | null = null;

    if (this.gameMode === 'target_hunt') {
      currentZoneId = resolveTargetHuntZone(this.playerPos.x, this.playerPos.z);
      let nearestHvt: ActiveEnemy | null = null;
      let nearestDist = Infinity;
      for (const e of this.enemies) {
        if (e.dead || !e.isPriorityTarget) continue;
        const d = Math.hypot(e.position.x - this.playerPos.x, e.position.z - this.playerPos.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestHvt = e;
        }
      }
      if (nearestHvt) {
        nextTargetZoneId =
          nearestHvt.zoneId ?? resolveTargetHuntZone(nearestHvt.position.x, nearestHvt.position.z);
        const guide = computeTargetGuidance(
          this.playerPos.x,
          this.playerPos.z,
          this.yaw,
          nearestHvt.position.x,
          nearestHvt.position.z
        );
        nextTargetDistanceM = guide.distanceM;
        nextTargetBearingRad = guide.bearingRad;
      }
    }

    let extractionDistanceM: number | null = null;
    let extractionBearingRad: number | null = null;
    let corridorLabel = '';
    if (this.extractionUnlocked && this.level) {
      const ext = this.level.extractionDoor.zoneCenter;
      const guide = computeExtractionGuidance(
        this.playerPos.x,
        this.playerPos.z,
        this.yaw,
        ext.x,
        ext.z
      );
      extractionDistanceM = guide.distanceM;
      extractionBearingRad = guide.bearingRad;
    } else if (this.sectorDoorUnlocked && this.level) {
      const guide = computeCorridorGuidance(
        this.playerPos.x,
        this.playerPos.z,
        this.yaw,
        this.level.extractionDoor.zoneCenter.z,
        this.level.extractionDoor.corridorNextDoorCenter.z
      );
      extractionDistanceM = guide.distanceM;
      extractionBearingRad = guide.bearingRad;
      const tr = getTranslations(this.language).engine;
      corridorLabel = guide.inCorridor
        ? `${tr.collectSuppliesSector} ${String(this.wave + 1).padStart(2, '0')}`
        : tr.sectorClearCorridor;
    }

    let sandbox: SandboxTelemetry | null = null;
    if (this.gameMode === 'sandbox') {
      const shotInterval = 60 / Math.max(60, this.weaponStats.fireRateRpm);
      const burstElapsed =
        this.sandboxBurstDamage > 0
          ? Math.max(shotInterval, this.sandboxLastHitSec - this.sandboxBurstStartSec + shotInterval)
          : 0;
      const dps =
        this.sandboxBurstDamage > 0 && burstElapsed > 0
          ? Math.round(this.sandboxBurstDamage / burstElapsed)
          : 0;
      sandbox = {
        lastDamage: this.sandboxLastDamage,
        lastZone: this.sandboxLastZone,
        lastDistanceM: this.sandboxLastDistanceM,
        shotsHit: this.sandboxShotsHit,
        totalDamage: this.sandboxTotalDamage,
        dps,
        lastTtkSec: this.sandboxLastTtkSec,
        dummiesAlive: alive,
        dummiesTotal: SANDBOX_DUMMY_SPAWNS.length,
      };
    }

    this.callbacks.onHudUpdate({
      gameMode: this.gameMode,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      ammo: this.ammo,
      magSize: this.weaponStats.magSize,
      reserveAmmo: this.reserveAmmo,
      reloading: this.reloading,
      reloadProgress: this.reloading
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / this.weaponStats.reloadTimeSec))
        : 0,
      inspectingMag: this.inspectTimer > 0,
      elapsedSec: this.runTimeSec,
      flashlightOn: this.flashlightOn,
      irMode: this.irMode,
      ads: this.ads,
      crouching: this.crouching,
      lean: this.targetLean,
      hostilesRemaining: alive,
      hostilesTotal: this.hostilesTotal,
      priorityTargetsRemaining,
      priorityTargetsTotal: this.priorityTargetsTotal,
      currentZoneId,
      nextTargetZoneId,
      nextTargetDistanceM,
      nextTargetBearingRad,
      wave: this.wave,
      maxWaves: this.maxWaves,
      wavesCleared: this.wavesCleared,
      score: this.score,
      headshots: this.headshots,
      coverDestroyed: this.coverDestroyed,
      hitMarkerType: this.hitMarkerType,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      damageFlash: this.damageFlash,
      damageAngleRad: this.damageAngleRad,
      statusBanner: this.statusBanner,
      extractionUnlocked: this.extractionUnlocked,
      extractionDistanceM,
      extractionBearingRad,
      corridorUnlocked: this.sectorDoorUnlocked,
      corridorLabel,
      sectorTransitionProgress:
        this.sectorTransitionTimer > 0
          ? Math.min(1, this.sectorTransitionTimer / this.sectorTransitionDuration)
          : 0,
      deathProgress:
        this.gameState === 'dying'
          ? Math.min(1, this.deathElapsed / this.deathDuration)
          : 0,
      extractionProgress:
        this.gameState === 'extracting'
          ? Math.min(1, this.extractionElapsed / this.extractionDuration)
          : 0,
      fps: this.currentFps,
      postFxActive: this.postFxActive && !this.isSoftwareGl,
      sandbox,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.onResize);

    this.exitPointerLock();
    soundEngine.stopAmbient();
    this.clearEnemies();
    this.clearCorridorPickups();
    this.level?.dispose();
    this.textures?.dispose();
    this.postPass?.dispose();
    this.dustPoints?.geometry.dispose();
    this.dustMaterial?.dispose();
    this.impactMarksMesh?.geometry.dispose();
    (this.impactMarksMesh?.material as THREE.Material)?.dispose();
    this.casingMesh?.geometry.dispose();
    (this.casingMesh?.material as THREE.Material)?.dispose();
    this.particleMesh?.geometry.dispose();
    (this.particleMesh?.material as THREE.Material)?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}

