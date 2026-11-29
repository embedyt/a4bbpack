/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { BodycamHud } from './components/BodycamHud';
import { HudLayoutEditor } from './components/HudLayoutEditor';
import { SettingsModal } from './components/SettingsModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { BodycamGameEngine } from './game/engine';
import {
  LANGUAGE_STORAGE_KEY,
  detectInitialLanguage,
  getTranslations,
} from './game/i18n';
import { mountRainmarkLoader } from './game/RainmarkLoader';
import {
  DEFAULT_CAMERA_AIM_ACCEL,
  DEFAULT_CAMERA_SENSITIVITY,
  DEFAULT_LOADOUT,
  clampAimAcceleration,
  clampCameraSensitivity,
  clampCustomHudLayout,
  cloneDefaultHudLayout,
} from './game/rules';
import {
  CustomHudLayout,
  EndRunSummary,
  GameMode,
  GameState,
  GraphicsPreset,
  HudSnapshot,
  LanguageCode,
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
  inspectingMag: false,
  elapsedSec: 0,
  flashlightOn: true,
  irMode: false,
  ads: false,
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

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BodycamGameEngine | null>(null);

  const [lang, setLang] = useState<LanguageCode>(() => detectInitialLanguage());
  const [gameState, setGameState] = useState<GameState>('title');
  const [gameMode, setGameMode] = useState<GameMode>('standard');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [loadout, setLoadout] = useState<WeaponLoadout>(DEFAULT_LOADOUT);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [hudLayout, setHudLayout] = useState<CustomHudLayout>(() => loadStoredHudLayout());
  const [hudVisible, setHudVisible] = useState<boolean>(() =>
    loadStoredBoolean('axon4_hud_visible', true)
  );
  const [muted, setMuted] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => detectTouchCapable());
  const [rightFireZoneEnabled, setRightFireZoneEnabled] = useState<boolean>(true);
  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsPreset>('auto');
  const [cameraSensitivity, setCameraSensitivity] = useState<number>(() =>
    clampCameraSensitivity(loadStoredNumber('axon4_camera_sensitivity', DEFAULT_CAMERA_SENSITIVITY))
  );
  const [aimAcceleration, setAimAcceleration] = useState<number>(() =>
    clampAimAcceleration(loadStoredNumber('axon4_aim_acceleration', DEFAULT_CAMERA_AIM_ACCEL))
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
  const [startupStage, setStartupStage] = useState<'cover' | 'revealing' | 'ready'>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      if (p.get('autostart') === '1') return 'ready';
    }
    return 'cover';
  });
  const revealTimerRef = useRef<number | null>(null);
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
    engine.setGameMode(gameMode);

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const waitPace = (ms: number) =>
      new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    const unmountLoader = mountRainmarkLoader({
      skipIntro: autostart,
      onPhaseChange: (phase) => {
        if (phase === 'done') {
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
      setGameMode(paramMode);
      engine.startNewMission(paramMode);
    }

    return () => {
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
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
    engineRef.current?.setGameMode(gameMode);
  }, [gameMode]);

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

  const handleStartMission = useCallback(() => {
    setArmoryOpen(false);
    setSettingsOpen(false);
    setEndSummary(null);
    engineRef.current?.setArmoryInspect(false);
    engineRef.current?.startNewMission(gameMode);
  }, [gameMode]);

  // Keyboard shortcuts for Title start, Mute [M], HUD visibility [H], and closing Settings [Esc]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (settingsOpen && e.code === 'Escape') {
        e.preventDefault();
        setSettingsOpen(false);
        return;
      }
      if (
        gameState === 'title' &&
        startupStage === 'ready' &&
        !armoryOpen &&
        !settingsOpen &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handleStartMission();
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
  }, [gameState, startupStage, armoryOpen, settingsOpen, handleStartMission, handleToggleHudVisible]);

  const handleChangeLoadout = useCallback((next: WeaponLoadout) => {
    setLoadout(next);
    engineRef.current?.rebuildWeapon(next);
  }, []);

  const handleOpenArmory = useCallback(() => {
    setSettingsOpen(false);
    setArmoryOpen(true);
    engineRef.current?.setArmoryInspect(true);
  }, []);

  const handleCloseArmory = useCallback(() => {
    setArmoryOpen(false);
    engineRef.current?.setArmoryInspect(false);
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

  const showActiveHud =
    (gameState === 'playing' || gameState === 'dying' || gameState === 'extracting') &&
    !armoryOpen;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090c10]">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="game-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen (activated only once startup loader finishes so menu never flashes) */}
      {gameState === 'title' && !armoryOpen && startupStage !== 'cover' && (
        <TitleScreen
          lang={lang}
          onStart={handleStartMission}
          onOpenArmory={handleOpenArmory}
          onOpenSettings={() => setSettingsOpen(true)}
          loadout={loadout}
          gameMode={gameMode}
          onChangeGameMode={setGameMode}
          bestScoreStandard={bestScoreStandard}
          bestScoreEndless={bestScoreEndless}
          bestScoreHunt={bestScoreHunt}
          touchEnabled={touchEnabled}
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
          inertiaRefs={hudInertiaRefs}
          hudVisible={hudVisible}
          onToggleHudVisible={handleToggleHudVisible}
          onResetSandboxDummies={() => engineRef.current?.resetSandboxDummies()}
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
          onTouchCrouch={() => engineRef.current?.toggleCrouch()}
          onTouchLean={(dir) => engineRef.current?.toggleLean(dir)}
          onTouchReload={() => engineRef.current?.triggerReload()}
          onTouchInspect={() => engineRef.current?.triggerInspect()}
        />
      )}

      {/* Pause & End-of-Mission Modals */}
      {(gameState === 'paused' || gameState === 'gameover') && !armoryOpen && (
        <StatusModal
          lang={lang}
          mode={gameState}
          summary={endSummary}
          onResume={() => engineRef.current?.resumeMission()}
          onRestart={handleStartMission}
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
          hudVisible={hudVisible}
          onToggleHudVisible={handleToggleHudVisible}
          onOpenHudEditor={() => setHudEditorOpen(true)}
          touchEnabled={touchEnabled}
          onToggleTouch={() => setTouchEnabled((p) => !p)}
          rightFireZoneEnabled={rightFireZoneEnabled}
          onToggleRightFireZone={() => setRightFireZoneEnabled((p) => !p)}
          muted={muted}
          onToggleMute={handleToggleMute}
          graphicsPreset={graphicsPreset}
          onChangeGraphics={handleChangeGraphics}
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
          onOrbitWeapon={(dx, dy) => engineRef.current?.addArmoryOrbitDelta(dx, dy)}
          onClose={handleCloseArmory}
          onDeploy={gameState === 'title' ? handleStartMission : undefined}
        />
      )}
    </main>
  );
}
