/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { BodycamHud } from './components/BodycamHud';
import { HudLayoutEditor } from './components/HudLayoutEditor';
import { LobbyNavTab, LobbySidebar } from './components/LobbySidebar';
import { MatchLaunchLoader } from './components/MatchLaunchLoader';
import { MatchSetupModal } from './components/MatchSetupModal';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { useCompactViewport } from './hooks/useCompactViewport';
import { soundEngine } from './game/audio';
import { BodycamGameEngine } from './game/engine';
import {
  LANGUAGE_STORAGE_KEY,
  detectInitialLanguage,
  getTranslations,
} from './game/i18n';
import { mountRainmarkLoader } from './game/RainmarkLoader';
import {
  DEFAULT_AUDIO_VOLUMES,
  DEFAULT_CAMERA_AIM_ACCEL,
  DEFAULT_CAMERA_SENSITIVITY,
  DEFAULT_CROSSHAIR_CONFIG,
  DEFAULT_LOADOUT,
  DEFAULT_MATCH_SETUP,
  DEFAULT_PLAYER_PROFILE,
  clampAimAcceleration,
  clampAudioVolumes,
  clampCameraSensitivity,
  clampCrosshairConfig,
  clampCustomHudLayout,
  clampKeybinds,
  clampMatchSetupConfig,
  clampPlayerProfileStats,
  cloneDefaultHudLayout,
  cloneDefaultKeybinds,
  recordRunToPlayerProfile,
} from './game/rules';
import {
  AudioVolumeSettings,
  CrosshairConfig,
  CustomHudLayout,
  EndRunSummary,
  GameMode,
  GameState,
  GraphicsPreset,
  HudSnapshot,
  InputActivationMode,
  KeybindMap,
  LanguageCode,
  MatchSetupConfig,
  PlayerProfileStats,
  SandboxMapId,
  WeaponLoadout,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  gameMode: 'standard',
  hp: 100,
  maxHp: 100,
  stamina: 100,
  ammo: 30,
  magSize: 30,
  reserveAmmo: 180,
  reloading: false,
  reloadProgress: 0,
  elapsedSec: 0,
  flashlightOn: true,
  irMode: false,
  ads: false,
  adsInputMode: 'hold',
  crouchInputMode: 'hold',
  crouching: false,
  lean: 0,
  hostilesRemaining: 0,
  hostilesTotal: 13,
  priorityTargetsRemaining: 0,
  priorityTargetsTotal: 0,
  currentZoneId: null,
  nextTargetZoneId: null,
  nextTargetDistanceM: null,
  nextTargetBearingRad: null,
  wave: 1,
  maxWaves: 3,
  wavesCleared: 0,
  score: 0,
  headshots: 0,
  coverDestroyed: 0,
  hitMarkerType: 'none',
  hitMarkerHeadshot: false,
  damageFlash: 0,
  damageAngleRad: null,
  statusBanner: '',
  extractionUnlocked: false,
  extractionDistanceM: null,
  extractionBearingRad: null,
  corridorUnlocked: false,
  corridorLabel: '',
  sectorTransitionProgress: 0,
  deathProgress: 0,
  extractionProgress: 0,
  fps: 60,
  postFxActive: false,
  recoilBloom: 0,
  sandbox: null,
};

function loadStoredNumber(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

function loadStoredBoolean(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === '1' || raw === 'true';
  } catch {
    return fallback;
  }
}

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.innerWidth < 820
  );
}

function loadStoredHudLayout(): CustomHudLayout {
  try {
    const raw = localStorage.getItem('axon4_hud_layout_v1');
    if (!raw) return cloneDefaultHudLayout();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return cloneDefaultHudLayout();
    return clampCustomHudLayout(parsed);
  } catch {
    return cloneDefaultHudLayout();
  }
}

function loadStoredInputMode(
  key: string,
  fallback: InputActivationMode = 'hold'
): InputActivationMode {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'toggle' || raw === 'hold') return raw;
    return fallback;
  } catch {
    return fallback;
  }
}

function loadStoredCrosshairConfig(): CrosshairConfig {
  try {
    const raw = localStorage.getItem('axon4_crosshair_v1');
    if (!raw) return { ...DEFAULT_CROSSHAIR_CONFIG };
    return clampCrosshairConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CROSSHAIR_CONFIG };
  }
}

function loadStoredAudioVolumes(): AudioVolumeSettings {
  try {
    const raw = localStorage.getItem('axon4_audio_volumes_v1');
    if (!raw) return { ...DEFAULT_AUDIO_VOLUMES };
    return clampAudioVolumes(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUDIO_VOLUMES };
  }
}

function loadStoredKeybinds(): KeybindMap {
  try {
    const raw = localStorage.getItem('axon4_keybinds_v1');
    if (!raw) return cloneDefaultKeybinds();
    return clampKeybinds(JSON.parse(raw));
  } catch {
    return cloneDefaultKeybinds();
  }
}

function loadStoredSandboxMap(): SandboxMapId {
  try {
    return localStorage.getItem('axon4_sandbox_map') === 'street' ? 'street' : 'compound';
  } catch {
    return 'compound';
  }
}

function loadStoredMatchSetup(): MatchSetupConfig {
  try {
    const raw = localStorage.getItem('axon4_match_setup_v1');
    if (raw) {
      return clampMatchSetupConfig(JSON.parse(raw));
    }
    const legacyMap = loadStoredSandboxMap();
    return clampMatchSetupConfig({ ...DEFAULT_MATCH_SETUP, map: legacyMap });
  } catch {
    return { ...DEFAULT_MATCH_SETUP };
  }
}

function loadStoredPlayerProfile(): PlayerProfileStats {
  try {
    const raw = localStorage.getItem('axon4_player_profile_v1');
    if (!raw) return { ...DEFAULT_PLAYER_PROFILE };
    return clampPlayerProfileStats(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PLAYER_PROFILE };
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BodycamGameEngine | null>(null);

  const [lang, setLang] = useState<LanguageCode>(() => detectInitialLanguage());
  const [gameState, setGameState] = useState<GameState>('title');
  const [matchSetup, setMatchSetup] = useState<MatchSetupConfig>(() => loadStoredMatchSetup());
  const [profile, setProfile] = useState<PlayerProfileStats>(() => loadStoredPlayerProfile());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [loadout, setLoadout] = useState<WeaponLoadout>(DEFAULT_LOADOUT);
  const [matchSetupOpen, setMatchSetupOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [hudLayout, setHudLayout] = useState<CustomHudLayout>(() => loadStoredHudLayout());
  const [hudVisible, setHudVisible] = useState<boolean>(() =>
    loadStoredBoolean('axon4_hud_visible', true)
  );
  const [muted, setMuted] = useState(false);
  const [audioVolumes, setAudioVolumes] = useState<AudioVolumeSettings>(() =>
    loadStoredAudioVolumes()
  );
  const [crosshairConfig, setCrosshairConfig] = useState<CrosshairConfig>(() =>
    loadStoredCrosshairConfig()
  );
  const [keybinds, setKeybinds] = useState<KeybindMap>(() => loadStoredKeybinds());
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => detectTouchCapable());
  const [rightFireZoneEnabled, setRightFireZoneEnabled] = useState<boolean>(true);
  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsPreset>('auto');
  const [cameraSensitivity, setCameraSensitivity] = useState<number>(() =>
    clampCameraSensitivity(loadStoredNumber('axon4_camera_sensitivity', DEFAULT_CAMERA_SENSITIVITY))
  );
  const [aimAcceleration, setAimAcceleration] = useState<number>(() =>
    clampAimAcceleration(loadStoredNumber('axon4_aim_acceleration', DEFAULT_CAMERA_AIM_ACCEL))
  );
  const [adsInputMode, setAdsInputMode] = useState<InputActivationMode>(() =>
    loadStoredInputMode('axon4_ads_mode', 'hold')
  );
  const [crouchInputMode, setCrouchInputMode] = useState<InputActivationMode>(() =>
    loadStoredInputMode('axon4_crouch_mode', detectTouchCapable() ? 'toggle' : 'hold')
  );
  const [bestScoreStandard, setBestScoreStandard] = useState<number>(() =>
    loadStoredNumber('axon4_best_score', 0)
  );
  const [bestScoreEndless, setBestScoreEndless] = useState<number>(() =>
    loadStoredNumber('axon4_endless_best_score', 0)
  );
  const [bestScoreHunt, setBestScoreHunt] = useState<number>(() =>
    loadStoredNumber('axon4_hunt_best_score', 0)
  );
  const [endSummary, setEndSummary] = useState<EndRunSummary | null>(null);
  const [matchLaunchState, setMatchLaunchState] = useState<{
    setup: MatchSetupConfig;
    phase: 'entering' | 'exiting';
  } | null>(null);
  const [startupStage, setStartupStage] = useState<'cover' | 'revealing' | 'ready'>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      if (p.get('autostart') === '1') return 'ready';
    }
    return 'cover';
  });
  const revealTimerRef = useRef<number | null>(null);
  const launchingMatchRef = useRef(false);
  const launchTimersRef = useRef<number[]>([]);
  const hudInertiaRefs = useRef<{
    topLeft: HTMLDivElement | null;
    bottomLeft: HTMLDivElement | null;
    topCenter?: HTMLDivElement | null;
    sandboxPanel?: HTMLDivElement | null;
  }>({ topLeft: null, bottomLeft: null, topCenter: null, sandboxPanel: null });

  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const isMobile = detectTouchCapable();
    const engine = new BodycamGameEngine(
      mountEl,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onHudInertia: (x, y, rollDeg) => {
          const sx = x * 1.65;
          const sy = y * 1.55;
          const xf = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) rotate(${rollDeg.toFixed(2)}deg)`;
          const bannerXf = `translate3d(${(sx * 0.9).toFixed(2)}px, ${(sy * 0.85).toFixed(2)}px, 0)`;
          if (hudInertiaRefs.current.topLeft) {
            hudInertiaRefs.current.topLeft.style.transform = xf;
          }
          if (hudInertiaRefs.current.bottomLeft) {
            hudInertiaRefs.current.bottomLeft.style.transform = xf;
          }
          if (hudInertiaRefs.current.sandboxPanel) {
            hudInertiaRefs.current.sandboxPanel.style.transform = xf;
          }
          if (hudInertiaRefs.current.topCenter) {
            hudInertiaRefs.current.topCenter.style.transform = bannerXf;
          }
        },
        onGameStateChange: (next) => setGameState(next),
        onGameOver: (summary) => {
          setEndSummary(summary);
          if (summary.gameMode !== 'sandbox') {
            setProfile((prev) => {
              const next = recordRunToPlayerProfile(prev, summary);
              try {
                localStorage.setItem('axon4_player_profile_v1', JSON.stringify(next));
              } catch {
                // ignore storage errors
              }
              return next;
            });
          }
          if (summary.gameMode === 'endless') {
            setBestScoreEndless((prev) => Math.max(prev, summary.bestScore));
          } else if (summary.gameMode === 'target_hunt') {
            setBestScoreHunt((prev) => Math.max(prev, summary.bestScore));
          } else if (summary.gameMode === 'standard') {
            setBestScoreStandard((prev) => Math.max(prev, summary.bestScore));
          }
        },
      },
      isMobile,
      graphicsPreset
    );
    const initialLang = detectInitialLanguage();
    engineRef.current = engine;
    engine.setLanguage(initialLang);
    engine.setCameraSensitivity(cameraSensitivity);
    engine.setAimAcceleration(aimAcceleration);
    engine.setAdsInputMode(adsInputMode);
    engine.setCrouchInputMode(crouchInputMode);
    engine.setKeybinds(keybinds);
    soundEngine.setVolumes(audioVolumes);
    engine.setMatchSetup(matchSetup);

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const waitPace = (ms: number) =>
      new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    const unmountLoader = mountRainmarkLoader({
      skipIntro: autostart,
      onPhaseChange: (phase) => {
        if (phase === 'done') {
          if (!autostart) {
            soundEngine.startMenuMusic();
            soundEngine.setMenuMusicMuffled(false);
          }
          setStartupStage((prev) => (prev === 'ready' ? 'ready' : 'revealing'));
          if (revealTimerRef.current !== null) {
            window.clearTimeout(revealTimerRef.current);
          }
          revealTimerRef.current = window.setTimeout(() => {
            setStartupStage('ready');
            revealTimerRef.current = null;
          }, 340);
        }
      },
      loadTask: async (setProgressText) => {
        const tr = getTranslations(detectInitialLanguage()).loader;

        setProgressText(tr.shaders);
        await engine.prewarmShadersAndTextures();
        if (!autostart) await waitPace(820);

        setProgressText(tr.audio);
        await soundEngine.warmAssets();
        if (!autostart) await waitPace(800);

        setProgressText(tr.weaponsLevel);
        engine.warmWeaponAndLevel();
        if (!autostart) await waitPace(800);

        setProgressText(tr.tacticalHud);
        clampCustomHudLayout(hudLayout);
        if (!autostart) await waitPace(780);

        setProgressText(tr.ready);
      },
    });

    if (autostart) {
      setStartupStage('ready');
      const m = params.get('mode');
      const paramMode: GameMode =
        m === 'endless'
          ? 'endless'
          : m === 'sandbox'
            ? 'sandbox'
            : m === 'target_hunt'
              ? 'target_hunt'
              : 'standard';
      const paramSetup = clampMatchSetupConfig({ ...matchSetup, mode: paramMode });
      setMatchSetup(paramSetup);
      engine.startNewMission(paramMode, paramSetup);
    }

    return () => {
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      for (const id of launchTimersRef.current) {
        window.clearTimeout(id);
      }
      launchTimersRef.current = [];
      launchingMatchRef.current = false;
      unmountLoader();
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL scene once; mutable settings sync via dedicated engine methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangeLang = useCallback((nextLang: LanguageCode) => {
    setLang(nextLang);
    engineRef.current?.setLanguage(nextLang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchEnabled(touchEnabled);
  }, [touchEnabled]);

  useEffect(() => {
    engineRef.current?.setCameraSensitivity(cameraSensitivity);
  }, [cameraSensitivity]);

  useEffect(() => {
    engineRef.current?.setAimAcceleration(aimAcceleration);
  }, [aimAcceleration]);

  useEffect(() => {
    engineRef.current?.setMatchSetup(matchSetup);
  }, [matchSetup]);

  // Unlock Web Audio on first user interaction anywhere (desktop/mobile autoplay compliance)
  useEffect(() => {
    const handleUnlock = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { capture: true, passive: true });
    window.addEventListener('touchstart', handleUnlock, { capture: true, passive: true });
    window.addEventListener('mousedown', handleUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock, { capture: true });
      window.removeEventListener('touchstart', handleUnlock, { capture: true });
      window.removeEventListener('mousedown', handleUnlock, { capture: true });
      window.removeEventListener('keydown', handleUnlock, { capture: true });
    };
  }, []);

  const isMenuMusicAllowed =
    gameState === 'title' &&
    startupStage !== 'cover' &&
    !matchLaunchState;
  const isSubmenuOverlayOpen =
    matchSetupOpen ||
    profileOpen ||
    armoryOpen ||
    settingsOpen ||
    hudEditorOpen;

  // Menu background music: clear on Main Menu, muffled behind a wall in submenus, silent during matches
  useEffect(() => {
    if (isMenuMusicAllowed) {
      soundEngine.startMenuMusic();
      soundEngine.setMenuMusicMuffled(isSubmenuOverlayOpen);
    } else {
      soundEngine.setMenuMusicMuffled(false);
      soundEngine.stopMenuMusic(0.45);
    }
  }, [isMenuMusicAllowed, isSubmenuOverlayOpen]);

  const handleToggleHudVisible = useCallback(() => {
    setHudVisible((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('axon4_hud_visible', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const handleChangeMatchSetup = useCallback((next: MatchSetupConfig) => {
    const clamped = clampMatchSetupConfig(next);
    setMatchSetup(clamped);
    engineRef.current?.setMatchSetup(clamped);
  }, []);

  const handleMatchLaunchExited = useCallback(() => {
    setMatchLaunchState(null);
    launchingMatchRef.current = false;
  }, []);

  const handleStartMission = useCallback(
    (setupOverride?: MatchSetupConfig) => {
      if (launchingMatchRef.current) return;
      launchingMatchRef.current = true;

      const effective = setupOverride ? clampMatchSetupConfig(setupOverride) : matchSetup;
      if (setupOverride) {
        setMatchSetup(effective);
        engineRef.current?.setMatchSetup(effective);
      }
      setMatchSetupOpen(false);
      setProfileOpen(false);
      setArmoryOpen(false);
      setSettingsOpen(false);
      setEndSummary(null);
      engineRef.current?.setArmoryInspect(false);

      for (const id of launchTimersRef.current) {
        window.clearTimeout(id);
      }
      launchTimersRef.current = [];

      setMatchLaunchState({ setup: effective, phase: 'entering' });

      const startTimer = window.setTimeout(() => {
        engineRef.current?.startNewMission(effective.mode, effective);
        const exitTimer = window.setTimeout(() => {
          setMatchLaunchState((prev) => (prev ? { ...prev, phase: 'exiting' } : null));
        }, 80);
        launchTimersRef.current.push(exitTimer);
      }, 1750);
      launchTimersRef.current.push(startTimer);
    },
    [matchSetup]
  );

  // Keyboard shortcuts for Title start, Mute [M], HUD visibility [H], and closing Settings [Esc]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (matchLaunchState) return;
      if (settingsOpen && e.code === 'Escape') {
        e.preventDefault();
        setSettingsOpen(false);
        return;
      }
      if (
        gameState === 'title' &&
        startupStage === 'ready' &&
        !matchSetupOpen &&
        !profileOpen &&
        !armoryOpen &&
        !settingsOpen &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        setMatchSetupOpen(true);
      } else if (e.code === 'KeyM' && gameState === 'playing') {
        setMuted((prev) => {
          const next = !prev;
          soundEngine.setMuted(next);
          return next;
        });
      } else if (e.code === 'KeyH' && gameState === 'playing' && !e.repeat) {
        handleToggleHudVisible();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    gameState,
    startupStage,
    matchSetupOpen,
    profileOpen,
    armoryOpen,
    settingsOpen,
    matchLaunchState,
    handleToggleHudVisible,
  ]);

  const handleChangeLoadout = useCallback((next: WeaponLoadout) => {
    setLoadout(next);
    engineRef.current?.rebuildWeapon(next);
  }, []);

  const handlePreviewLoadout = useCallback((preview: WeaponLoadout) => {
    engineRef.current?.rebuildWeapon(preview);
  }, []);

  const handleSetArmoryInspect3D = useCallback((active: boolean) => {
    engineRef.current?.setArmoryInspect(active);
  }, []);

  const handleOpenArmory = useCallback(() => {
    setMatchSetupOpen(false);
    setProfileOpen(false);
    setSettingsOpen(false);
    setArmoryOpen(true);
    engineRef.current?.setArmoryInspect(false);
  }, []);

  const handleCloseArmory = useCallback(() => {
    setArmoryOpen(false);
    engineRef.current?.setArmoryInspect(false);
  }, []);

  const handleSelectLobbyTab = useCallback((tab: LobbyNavTab) => {
    if (launchingMatchRef.current) return;
    if (tab === 'play') {
      setMatchSetupOpen(false);
      setArmoryOpen(false);
      engineRef.current?.setArmoryInspect(false);
      setProfileOpen(false);
      setSettingsOpen(false);
    } else if (tab === 'inventory') {
      setMatchSetupOpen(false);
      setProfileOpen(false);
      setSettingsOpen(false);
      setArmoryOpen(true);
      engineRef.current?.setArmoryInspect(false);
    } else if (tab === 'profile') {
      setMatchSetupOpen(false);
      setArmoryOpen(false);
      engineRef.current?.setArmoryInspect(false);
      setSettingsOpen(false);
      setProfileOpen(true);
    } else if (tab === 'settings') {
      setMatchSetupOpen(false);
      setArmoryOpen(false);
      engineRef.current?.setArmoryInspect(false);
      setProfileOpen(false);
      setSettingsOpen(true);
    }
  }, []);

  const handleChangeGraphics = useCallback((preset: GraphicsPreset) => {
    setGraphicsPreset(preset);
    engineRef.current?.setGraphicsPreset(preset);
  }, []);

  const handleChangeCameraSensitivity = useCallback((sens: number) => {
    const clamped = clampCameraSensitivity(sens);
    setCameraSensitivity(clamped);
    engineRef.current?.setCameraSensitivity(clamped);
  }, []);

  const handleChangeAimAcceleration = useCallback((accel: number) => {
    const clamped = clampAimAcceleration(accel);
    setAimAcceleration(clamped);
    engineRef.current?.setAimAcceleration(clamped);
  }, []);

  const handleChangeAdsInputMode = useCallback((mode: InputActivationMode) => {
    setAdsInputMode(mode);
    engineRef.current?.setAdsInputMode(mode);
  }, []);

  const handleChangeCrouchInputMode = useCallback((mode: InputActivationMode) => {
    setCrouchInputMode(mode);
    engineRef.current?.setCrouchInputMode(mode);
  }, []);

  const handleChangeCrosshairConfig = useCallback((next: CrosshairConfig) => {
    const clamped = clampCrosshairConfig(next);
    setCrosshairConfig(clamped);
    try {
      localStorage.setItem('axon4_crosshair_v1', JSON.stringify(clamped));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleChangeAudioVolumes = useCallback((patch: Partial<AudioVolumeSettings>) => {
    setAudioVolumes((prev) => {
      const merged = clampAudioVolumes({ ...prev, ...patch });
      soundEngine.setVolumes(merged);
      try {
        localStorage.setItem('axon4_audio_volumes_v1', JSON.stringify(merged));
      } catch {
        // ignore storage errors
      }
      return merged;
    });
  }, []);

  const handleChangeKeybinds = useCallback((next: KeybindMap) => {
    const clamped = clampKeybinds(next);
    setKeybinds(clamped);
    engineRef.current?.setKeybinds(clamped);
  }, []);

  const handleResetAllSettings = useCallback(() => {
    handleChangeCameraSensitivity(DEFAULT_CAMERA_SENSITIVITY);
    handleChangeAimAcceleration(DEFAULT_CAMERA_AIM_ACCEL);
    handleChangeAdsInputMode('hold');
    handleChangeCrouchInputMode(touchEnabled ? 'toggle' : 'hold');
    handleChangeCrosshairConfig({ ...DEFAULT_CROSSHAIR_CONFIG });
    handleChangeAudioVolumes({ ...DEFAULT_AUDIO_VOLUMES });
    handleChangeKeybinds(cloneDefaultKeybinds());
    handleChangeGraphics('auto');
    setMuted(false);
    soundEngine.setMuted(false);
    setHudVisible(true);
    try {
      localStorage.setItem('axon4_hud_visible', '1');
    } catch {
      // ignore storage errors
    }
  }, [
    handleChangeAimAcceleration,
    handleChangeAdsInputMode,
    handleChangeAudioVolumes,
    handleChangeCameraSensitivity,
    handleChangeCrosshairConfig,
    handleChangeCrouchInputMode,
    handleChangeGraphics,
    handleChangeKeybinds,
    touchEnabled,
  ]);

  const handleChangeSandboxMap = useCallback((map: SandboxMapId, liveSwitch = false) => {
    setMatchSetup((prev) => ({ ...prev, map }));
    engineRef.current?.setSandboxMap(map, liveSwitch);
  }, []);

  const handleToggleSandboxBots = useCallback(() => {
    setMatchSetup((prev) => ({ ...prev, sandboxBots: !prev.sandboxBots }));
    engineRef.current?.toggleSandboxBots();
  }, []);

  const handleSaveHudLayout = useCallback((nextLayout: CustomHudLayout) => {
    const clamped = clampCustomHudLayout(nextLayout);
    setHudLayout(clamped);
    try {
      localStorage.setItem('axon4_hud_layout_v1', JSON.stringify(clamped));
    } catch {
      // ignore storage errors
    }
    setHudEditorOpen(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const isCompactUi = useCompactViewport(touchEnabled);

  const showActiveHud =
    (gameState === 'playing' || gameState === 'dying' || gameState === 'extracting') &&
    !armoryOpen &&
    !settingsOpen &&
    !hudEditorOpen;

  const showLobbySidebar =
    gameState === 'title' &&
    startupStage !== 'cover' &&
    !hudEditorOpen &&
    !matchLaunchState;

  const activeLobbyTab: LobbyNavTab = settingsOpen
    ? 'settings'
    : profileOpen
      ? 'profile'
      : armoryOpen
        ? 'inventory'
        : 'play';

  return (
    <main className="fixed inset-0 w-[100dvw] h-[100dvh] min-w-[100vw] min-h-[100vh] overflow-hidden bg-[#090c10]">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="game-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {/* Persistent Icon-Only Lobby Navigation Sidebar (hidden inside HUD Editor & Match Launch Loader) */}
      {showLobbySidebar && (
        <LobbySidebar
          lang={lang}
          activeTab={activeLobbyTab}
          compact={isCompactUi}
          touchEnabled={touchEnabled}
          onSelectTab={handleSelectLobbyTab}
        />
      )}

      {/* Title Screen (hidden while Match Setup, Profile, Armory, Settings, HUD Editor, or Match Launch are active) */}
      {gameState === 'title' &&
        !matchSetupOpen &&
        !profileOpen &&
        !armoryOpen &&
        !settingsOpen &&
        !hudEditorOpen &&
        !matchLaunchState &&
        startupStage !== 'cover' && (
          <TitleScreen
            lang={lang}
            matchSetup={matchSetup}
            profile={profile}
            onOpenMatchSetup={() => setMatchSetupOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
            loadout={loadout}
            bestScoreStandard={bestScoreStandard}
            bestScoreEndless={bestScoreEndless}
            bestScoreHunt={bestScoreHunt}
            touchEnabled={touchEnabled}
            hasLobbySidebar={showLobbySidebar}
            musicEnabled={!muted && audioVolumes.music > 0.005 && audioVolumes.master > 0.005}
          />
        )}

      {/* Fullscreen Match Setup Screen */}
      {gameState === 'title' &&
        matchSetupOpen &&
        !profileOpen &&
        !armoryOpen &&
        !settingsOpen &&
        !hudEditorOpen &&
        !matchLaunchState && (
          <MatchSetupModal
            lang={lang}
            setup={matchSetup}
            loadout={loadout}
            bestScoreStandard={bestScoreStandard}
            bestScoreEndless={bestScoreEndless}
            bestScoreHunt={bestScoreHunt}
            touchEnabled={touchEnabled}
            hasLobbySidebar={showLobbySidebar}
            launching={Boolean(matchLaunchState)}
            onChangeSetup={handleChangeMatchSetup}
            onStartMatch={(nextSetup) => handleStartMission(nextSetup)}
            onClose={() => setMatchSetupOpen(false)}
          />
        )}

      {/* Operator Profile Modal */}
      {gameState === 'title' &&
        profileOpen &&
        !armoryOpen &&
        !settingsOpen &&
        !hudEditorOpen &&
        !matchLaunchState && (
          <ProfileModal
            lang={lang}
            profile={profile}
            loadout={loadout}
            bestScoreStandard={bestScoreStandard}
            bestScoreEndless={bestScoreEndless}
            bestScoreHunt={bestScoreHunt}
            hasLobbySidebar={showLobbySidebar}
            compact={isCompactUi}
            onClose={() => setProfileOpen(false)}
          />
        )}

      {/* Immediate Full-Screen Black Cover above main menu UI (below RainmarkLoader z-[9999]) */}
      {startupStage !== 'ready' && (
        <div
          aria-hidden="true"
          data-testid="startup-black-cover"
          className={`fixed inset-0 z-[9990] bg-[#07090c] transition-opacity duration-300 ease-out ${
            startupStage === 'revealing'
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100 pointer-events-auto'
          }`}
        />
      )}

      {/* Active Bodycam Gameplay, Collapse & Extraction HUD */}
      {showActiveHud && (
        <BodycamHud
          lang={lang}
          gameState={gameState}
          hud={hud}
          hudLayout={hudLayout}
          crosshairConfig={crosshairConfig}
          inertiaRefs={hudInertiaRefs}
          hudVisible={hudVisible}
          onToggleHudVisible={handleToggleHudVisible}
          onResetSandboxDummies={() => engineRef.current?.resetSandboxDummies()}
          onChangeSandboxMap={(map) => handleChangeSandboxMap(map, true)}
          onToggleSandboxBots={handleToggleSandboxBots}
          muted={muted}
          touchEnabled={touchEnabled}
          rightFireZoneEnabled={rightFireZoneEnabled}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pauseMission()}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onToggleIr={() => engineRef.current?.toggleIrMode()}
          onToggleTouch={() => setTouchEnabled((p) => !p)}
          onToggleRightFireZone={() => setRightFireZoneEnabled((p) => !p)}
          onTouchMove={(x, y, sprint) => engineRef.current?.setTouchMove(x, y, sprint)}
          onTouchLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onTouchFire={(held) => engineRef.current?.setTouchFire(held)}
          onTouchAds={(held) => engineRef.current?.setTouchAds(held)}
          onTouchAdsFire={(held) => engineRef.current?.setTouchAdsFire(held)}
          onTouchCrouch={(held) => engineRef.current?.setTouchCrouch(held)}
          onTouchJump={() => engineRef.current?.triggerJump()}
          onTouchLean={(dir) => engineRef.current?.toggleLean(dir)}
          onTouchReload={() => engineRef.current?.triggerReload()}
        />
      )}

      {/* Pause & End-of-Mission Modals (hidden while Armory, Settings, or HUD Editor are open) */}
      {(gameState === 'paused' || gameState === 'gameover') && !armoryOpen && !settingsOpen && !hudEditorOpen && (
        <StatusModal
          lang={lang}
          mode={gameState}
          summary={endSummary}
          onResume={() => engineRef.current?.resumeMission()}
          onRestart={() => handleStartMission()}
          onOpenArmory={handleOpenArmory}
          onOpenSettings={() => setSettingsOpen(true)}
          onTitle={() => {
            setSettingsOpen(false);
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Dedicated Settings Modal */}
      {settingsOpen && !hudEditorOpen && (
        <SettingsModal
          lang={lang}
          onChangeLang={handleChangeLang}
          cameraSensitivity={cameraSensitivity}
          onChangeCameraSensitivity={handleChangeCameraSensitivity}
          aimAcceleration={aimAcceleration}
          onChangeAimAcceleration={handleChangeAimAcceleration}
          adsInputMode={adsInputMode}
          onChangeAdsInputMode={handleChangeAdsInputMode}
          crouchInputMode={crouchInputMode}
          onChangeCrouchInputMode={handleChangeCrouchInputMode}
          hudVisible={hudVisible}
          onToggleHudVisible={handleToggleHudVisible}
          onOpenHudEditor={() => setHudEditorOpen(true)}
          touchEnabled={touchEnabled}
          onToggleTouch={() => setTouchEnabled((p) => !p)}
          rightFireZoneEnabled={rightFireZoneEnabled}
          onToggleRightFireZone={() => setRightFireZoneEnabled((p) => !p)}
          muted={muted}
          onToggleMute={handleToggleMute}
          audioVolumes={audioVolumes}
          onChangeAudioVolumes={handleChangeAudioVolumes}
          crosshairConfig={crosshairConfig}
          onChangeCrosshairConfig={handleChangeCrosshairConfig}
          keybinds={keybinds}
          onChangeKeybinds={handleChangeKeybinds}
          graphicsPreset={graphicsPreset}
          onChangeGraphics={handleChangeGraphics}
          onResetAllSettings={handleResetAllSettings}
          hasLobbySidebar={showLobbySidebar}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Full-Screen Custom HUD Layout Editor */}
      {hudEditorOpen && (
        <HudLayoutEditor
          lang={lang}
          initialLayout={hudLayout}
          onSave={handleSaveHudLayout}
          onCancel={() => setHudEditorOpen(false)}
        />
      )}

      {/* Weapon Customization Workbench */}
      {armoryOpen && (
        <ArmoryModal
          lang={lang}
          loadout={loadout}
          onChangeLoadout={handleChangeLoadout}
          onPreviewLoadout={handlePreviewLoadout}
          onSetInspect3D={handleSetArmoryInspect3D}
          onOrbitWeapon={(dx, dy) => engineRef.current?.addArmoryOrbitDelta(dx, dy)}
          onClose={handleCloseArmory}
          onDeploy={gameState === 'title' ? () => handleStartMission() : undefined}
          hasLobbySidebar={showLobbySidebar}
          deployDisabled={Boolean(matchLaunchState)}
          compact={isCompactUi}
        />
      )}

      {/* Match Launch Loading Screen (~2s with RainmarkLoader spinner) */}
      {matchLaunchState && (
        <MatchLaunchLoader
          lang={lang}
          setup={matchLaunchState.setup}
          phase={matchLaunchState.phase}
          onExited={handleMatchLaunchExited}
        />
      )}
    </main>
  );
}
