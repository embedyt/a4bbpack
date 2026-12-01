import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  Crosshair,
  Flame,
  Lock,
  MapPin,
  Play,
  Shield,
  Target,
  Users,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations } from '../game/i18n';
import {
  MATCH_DIFFICULTIES,
  MATCH_ENEMY_DENSITIES,
  MATCH_MAP_ASSETS,
  MATCH_MAP_IDS,
  MATCH_SUPPLY_MODES,
  computeWeaponStats,
  getDefaultMapForMode,
} from '../game/rules';
import {
  GameMode,
  LanguageCode,
  MatchDifficulty,
  MatchEnemyDensity,
  MatchSetupConfig,
  MatchSupplyMode,
  SandboxMapId,
  WeaponLoadout,
} from '../game/types';
import {
  TweenHandle,
  easeInOutQuad,
  easeOutBack,
  easeOutCubic,
  tweenValue,
  tweenValues,
} from '../game/uiTween';
import { useLobbySidebarLayout } from '../hooks/useCompactViewport';
import { useFullViewportLock } from '../hooks/useFullViewportLock';

interface MatchSetupModalProps {
  lang: LanguageCode;
  setup: MatchSetupConfig;
  loadout: WeaponLoadout;
  bestScoreStandard: number;
  bestScoreEndless: number;
  bestScoreHunt: number;
  touchEnabled: boolean;
  hasLobbySidebar?: boolean;
  launching?: boolean;
  onChangeSetup: (next: MatchSetupConfig) => void;
  onStartMatch: (setup: MatchSetupConfig) => void;
  onClose: () => void;
}

const MODE_ORDER: ReadonlyArray<GameMode> = ['standard', 'target_hunt', 'endless', 'sandbox'];

export const MapPreviewThumbnail: React.FC<{
  mapId: SandboxMapId;
  alt: string;
  compact?: boolean;
  className?: string;
}> = ({ mapId, alt, className = '' }) => {
  const [imgError, setImgError] = useState(false);
  const asset = MATCH_MAP_ASSETS[mapId];
  const hasPreview = Boolean(asset.previewUrl) && !imgError;

  useEffect(() => {
    setImgError(false);
  }, [mapId, asset.previewUrl]);

  return (
    <div
      data-testid={`map-slot-${mapId}`}
      className={`relative overflow-hidden bg-[#090d14] ${className}`}
      aria-label={alt}
    >
      {hasPreview && asset.previewUrl ? (
        <img
          src={asset.previewUrl}
          alt={alt}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0e131b] via-[#090d14] to-[#141b26]">
          <svg
            viewBox="0 0 160 90"
            className="w-full h-full opacity-80"
            aria-hidden="true"
          >
            <g stroke="#f59e0b" strokeOpacity="0.24" strokeWidth="0.7" fill="none">
              <path d="M0 22.5 H160 M0 45 H160 M0 67.5 H160 M32 0 V90 M64 0 V90 M96 0 V90 M128 0 V90" />
              {mapId === 'compound' ? (
                <>
                  <rect x="24" y="16" width="44" height="24" fill="#18202c" fillOpacity="0.65" stroke="#f59e0b" strokeOpacity="0.4" />
                  <rect x="92" y="18" width="40" height="44" fill="#18202c" fillOpacity="0.65" stroke="#f59e0b" strokeOpacity="0.4" />
                  <rect x="30" y="52" width="46" height="20" fill="#18202c" fillOpacity="0.65" stroke="#f59e0b" strokeOpacity="0.35" />
                  <line x1="76" y1="12" x2="76" y2="76" strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity="0.35" />
                </>
              ) : (
                <>
                  <rect x="14" y="14" width="34" height="60" fill="#18202c" fillOpacity="0.65" stroke="#f59e0b" strokeOpacity="0.4" />
                  <rect x="112" y="14" width="34" height="60" fill="#18202c" fillOpacity="0.65" stroke="#f59e0b" strokeOpacity="0.4" />
                  <rect x="64" y="28" width="32" height="14" fill="#18202c" fillOpacity="0.55" stroke="#94a3b8" strokeOpacity="0.35" />
                  <line x1="80" y1="8" x2="80" y2="82" strokeDasharray="5 4" stroke="#f59e0b" strokeOpacity="0.48" />
                </>
              )}
              <path d="M6 12 V6 H12 M148 6 H154 V12 M6 78 V84 H12 M148 84 H154 V78" stroke="#f59e0b" strokeOpacity="0.5" strokeWidth="1" />
            </g>
          </svg>
        </div>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#080c12]/88 via-transparent to-[#080c12]/25"
      />
    </div>
  );
};

export const MatchSetupModal: React.FC<MatchSetupModalProps> = ({
  lang,
  setup,
  loadout,
  bestScoreStandard,
  bestScoreEndless,
  bestScoreHunt,
  touchEnabled,
  hasLobbySidebar = false,
  launching = false,
  onChangeSetup,
  onStartMatch,
  onClose,
}) => {
  const tr = getTranslations(lang);
  const weaponStats = computeWeaponStats(loadout);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const mapPreviewPanelRef = useRef<HTMLDivElement | null>(null);
  const optionsPanelRef = useRef<HTMLDivElement | null>(null);
  const selectionTweenRef = useRef<TweenHandle | null>(null);
  const closingRef = useRef(false);
  const lockedNudgeTimerRef = useRef<number | null>(null);
  const [lockedMapNudge, setLockedMapNudge] = useState(false);

  const sidebarLayout = useLobbySidebarLayout(touchEnabled);
  const isCompact = sidebarLayout.isCompact;

  useFullViewportLock(dialogRef);

  // Entrance tween matching SettingsModal's full-screen lock + inner scale/fade
  useLayoutEffect(() => {
    const dialogEl = dialogRef.current;
    const contentEl = contentRef.current;
    if (!dialogEl || !contentEl) return;

    dialogEl.style.opacity = '0';
    contentEl.style.transform = 'scale(0.96)';
    const handle = tweenValues({
      from: { opacity: 0, progress: 0 },
      to: { opacity: 1, progress: 1 },
      durationMs: 210,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!dialogRef.current || !contentRef.current) return;
        dialogRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.96 + 0.04 * easeOutBack(raw, 1.15);
        contentRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (dialogRef.current) dialogRef.current.style.opacity = '1';
        if (contentRef.current) contentRef.current.style.transform = '';
      },
    });
    return () => handle.cancel();
  }, []);

  const triggerSelectionPulse = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    selectionTweenRef.current?.cancel();
    selectionTweenRef.current = tweenValue({
      from: 0,
      to: 1,
      durationMs: 190,
      easing: easeOutCubic,
      onUpdate: (v) => {
        const scale = 0.988 + 0.012 * v;
        el.style.transform = `scale(${scale.toFixed(4)})`;
        el.style.opacity = (0.72 + 0.28 * v).toFixed(3);
      },
      onComplete: () => {
        el.style.transform = '';
        el.style.opacity = '';
      },
    });
  }, []);

  useEffect(() => {
    return () => {
      selectionTweenRef.current?.cancel();
      if (lockedNudgeTimerRef.current !== null) {
        window.clearTimeout(lockedNudgeTimerRef.current);
        lockedNudgeTimerRef.current = null;
      }
    };
  }, []);

  const triggerAnimatedClose = useCallback(
    (after?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;
      if (!after) {
        soundEngine.playUiPanelToggle(false);
      }
      const dialogEl = dialogRef.current;
      const contentEl = contentRef.current;
      const done = after ?? onClose;
      if (!dialogEl || !contentEl) {
        done();
        return;
      }
      tweenValues({
        from: { opacity: 1, scale: 1 },
        to: { opacity: 0, scale: 0.965 },
        durationMs: 145,
        easing: easeInOutQuad,
        onUpdate: ({ opacity, scale }) => {
          if (dialogRef.current) dialogRef.current.style.opacity = opacity.toFixed(3);
          if (contentRef.current) contentRef.current.style.transform = `scale(${scale.toFixed(4)})`;
        },
        onComplete: done,
      });
    },
    [onClose]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        triggerAnimatedClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [triggerAnimatedClose]);

  const handleSelectMode = (nextMode: GameMode) => {
    soundEngine.playUiSelect();
    const nextMap =
      nextMode === 'target_hunt' && setup.mode !== 'target_hunt'
        ? getDefaultMapForMode(nextMode)
        : setup.mode === 'target_hunt' && nextMode !== 'target_hunt' && setup.map === 'street'
          ? getDefaultMapForMode(nextMode)
          : setup.map;
    onChangeSetup({ ...setup, mode: nextMode, map: nextMap });
    triggerSelectionPulse(optionsPanelRef.current);
  };

  const handleSelectMap = (nextMap: SandboxMapId) => {
    soundEngine.playUiSelect();
    onChangeSetup({ ...setup, map: nextMap });
    triggerSelectionPulse(mapPreviewPanelRef.current);
  };

  const handleClickLockedMap = () => {
    soundEngine.playUiLocked();
    setLockedMapNudge(false);
    window.requestAnimationFrame(() => {
      setLockedMapNudge(true);
    });
    if (lockedNudgeTimerRef.current !== null) {
      window.clearTimeout(lockedNudgeTimerRef.current);
    }
    lockedNudgeTimerRef.current = window.setTimeout(() => {
      setLockedMapNudge(false);
      lockedNudgeTimerRef.current = null;
    }, 260);
  };

  const getModeMeta = (mode: GameMode) => {
    switch (mode) {
      case 'standard':
        return {
          title: tr.title.modeStandard,
          sub: tr.title.modeStandardSub,
          best: bestScoreStandard,
          bestLabel: tr.title.best,
          Icon: Shield,
        };
      case 'target_hunt':
        return {
          title: tr.title.modeTargetHunt,
          sub: tr.title.modeTargetHuntSub,
          best: bestScoreHunt,
          bestLabel: tr.title.huntBest,
          Icon: Target,
        };
      case 'endless':
        return {
          title: tr.title.modeEndless,
          sub: tr.title.modeEndlessSub,
          best: bestScoreEndless,
          bestLabel: tr.title.endlessBest,
          Icon: Flame,
        };
      case 'sandbox':
        return {
          title: tr.title.modeSandbox,
          sub: tr.title.modeSandboxSub,
          best: 0,
          bestLabel: '',
          Icon: Crosshair,
        };
    }
  };

  const getMapMeta = (mapId: SandboxMapId) => {
    if (mapId === 'street') {
      return {
        name: tr.matchSetup.mapStreetName,
        tag: tr.matchSetup.mapStreetTag,
        desc: tr.matchSetup.mapStreetDesc,
        dims: MATCH_MAP_ASSETS.street.gridDimensions,
      };
    }
    return {
      name: tr.matchSetup.mapCompoundName,
      tag: tr.matchSetup.mapCompoundTag,
      desc: tr.matchSetup.mapCompoundDesc,
      dims: MATCH_MAP_ASSETS.compound.gridDimensions,
    };
  };

  const getDifficultyLabel = (diff: MatchDifficulty) => {
    if (diff === 'tactical') return { label: tr.matchSetup.diffTactical, sub: tr.matchSetup.diffTacticalSub };
    if (diff === 'hardcore') return { label: tr.matchSetup.diffHardcore, sub: tr.matchSetup.diffHardcoreSub };
    return { label: tr.matchSetup.diffVeteran, sub: tr.matchSetup.diffVeteranSub };
  };

  const getDensityLabel = (d: MatchEnemyDensity) => {
    if (d === 'light') return tr.matchSetup.densityLight;
    if (d === 'heavy') return tr.matchSetup.densityHeavy;
    return tr.matchSetup.densityStandard;
  };

  const getSupplyLabel = (s: MatchSupplyMode) => {
    if (s === 'scarce') return tr.matchSetup.supplyScarce;
    if (s === 'abundant') return tr.matchSetup.supplyAbundant;
    return tr.matchSetup.supplyStandard;
  };

  const activeDifficultyInfo = getDifficultyLabel(setup.difficulty);
  const activeModeMeta = getModeMeta(setup.mode);
  const activeMapMeta = getMapMeta(setup.map);

  const modalContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={tr.matchSetup.title}
      data-testid="match-setup-modal"
      style={hasLobbySidebar ? { paddingLeft: sidebarLayout.contentPaddingLeftCss } : undefined}
      className="fixed inset-0 z-[9995] flex flex-col w-full h-full bg-[#06090f]/82 backdrop-blur-md overflow-hidden"
    >
      {/* Subtle warm amber tactical ambient vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 70% at 18% 12%, rgba(245, 158, 11, 0.08) 0%, rgba(15, 23, 42, 0.0) 60%)',
        }}
      />

      <div
        ref={contentRef}
        className="relative z-10 flex flex-col w-full h-full max-w-[1440px] mx-auto"
      >
        {/* Top Header */}
        <header
          className={`shrink-0 flex items-center justify-between border-b border-zinc-800/80 bg-[#080c12]/80 ${
            isCompact
              ? 'gap-2 px-2.5 py-1.5 pt-[max(0.35rem,env(safe-area-inset-top))]'
              : 'gap-3 px-6 sm:px-8 py-3.5 pt-[max(0.9rem,env(safe-area-inset-top))]'
          }`}
        >
          <div className={`min-w-0 flex items-center ${isCompact ? 'gap-2' : 'gap-3'}`}>
            <button
              type="button"
              data-testid="match-setup-header-back"
              onClick={() => triggerAnimatedClose()}
              className={`ui-press-tween shrink-0 flex items-center justify-center rounded border border-zinc-700/80 bg-[#0e131b] hover:bg-[#17202d] text-zinc-300 hover:text-white cursor-pointer ${
                isCompact ? 'w-8 h-8' : 'w-10 h-10'
              }`}
              aria-label={tr.matchSetup.backConfirm}
            >
              <ChevronLeft className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
            <div className="min-w-0">
              <div
                className={`flex items-center gap-1.5 font-mono-hud tracking-[0.14em] uppercase text-amber-400 ${
                  isCompact ? 'text-[9px]' : 'text-[10px]'
                }`}
              >
                <span>AXON-4</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="truncate text-zinc-400">
                  {activeModeMeta.title} · {activeMapMeta.name}
                </span>
              </div>
              <h1
                className={`font-display font-bold uppercase tracking-wider text-zinc-50 truncate leading-tight ${
                  isCompact ? 'text-sm' : 'text-xl sm:text-2xl'
                }`}
              >
                {tr.matchSetup.title}
              </h1>
              {!isCompact && (
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {tr.matchSetup.subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="match-setup-close-btn"
            onClick={() => triggerAnimatedClose()}
            className={`ui-press-tween shrink-0 flex items-center justify-center rounded border border-slate-700/80 bg-[#0e1622]/90 hover:bg-[#172335] text-slate-300 hover:text-white cursor-pointer ${
              isCompact ? 'w-8 h-8' : 'w-10 h-10'
            }`}
            aria-label={tr.matchSetup.backConfirm}
          >
            <X className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          </button>
        </header>

        {/* 3 Independent Scrollable Match Configuration Columns */}
        <div
          className={`flex-1 min-h-0 overflow-hidden ${
            isCompact ? 'px-2 py-1.5' : 'px-6 sm:px-8 py-4'
          }`}
        >
          <div
            data-testid="match-setup-columns"
            className={`grid grid-cols-3 h-full min-h-0 items-stretch ${
              isCompact ? 'gap-2' : 'gap-4 lg:gap-5'
            }`}
          >
            {/* Column 1: Game Modes */}
            <section className={`h-full min-h-0 flex flex-col ${isCompact ? 'gap-1' : 'gap-2'}`}>
              <div className="shrink-0 flex items-center justify-between px-0.5">
                <h2
                  className={`font-mono-hud uppercase tracking-[0.14em] text-amber-400/95 font-semibold truncate ${
                    isCompact ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  {tr.matchSetup.modesHeading}
                </h2>
                <span className="font-mono-hud text-[10px] text-zinc-500 tabular-nums shrink-0">
                  0{MODE_ORDER.indexOf(setup.mode) + 1} / 0{MODE_ORDER.length}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label={tr.matchSetup.modesHeading}
                data-testid="match-setup-col-modes"
                className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar pr-0.5 flex flex-col ${
                  isCompact ? 'gap-1.5' : 'gap-2'
                }`}
              >
                {MODE_ORDER.map((mode) => {
                  const meta = getModeMeta(mode);
                  const active = setup.mode === mode;
                  const Icon = meta.Icon;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`setup-mode-${mode}`}
                      onClick={() => handleSelectMode(mode)}
                      className={`ui-press-tween shrink-0 relative flex items-start rounded-md border text-left cursor-pointer ${
                        isCompact
                          ? 'gap-1.5 p-2 min-h-[46px]'
                          : 'gap-3 p-3.5 min-h-[68px]'
                      } ${
                        active
                          ? 'bg-amber-500/14 border-amber-400/85 text-zinc-50 shadow-[0_0_24px_rgba(245,158,11,0.12)]'
                          : 'bg-[#0b0f15]/90 hover:bg-[#131922] border-zinc-800/85 text-zinc-300'
                      }`}
                    >
                      <div
                        className={`shrink-0 flex items-center justify-center rounded border mt-0.5 ${
                          isCompact ? 'w-7 h-7' : 'w-9 h-9'
                        } ${
                          active
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                            : 'bg-[#080b10] border-zinc-700/70 text-zinc-400'
                        }`}
                      >
                        <Icon className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font-display font-bold uppercase tracking-wide truncate ${
                              isCompact ? 'text-[11px] leading-tight' : 'text-sm sm:text-[15px]'
                            } ${active ? 'text-white' : 'text-zinc-100'}`}
                          >
                            {meta.title}
                          </span>
                          {active && (
                            <Check
                              className={`${
                                isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'
                              } text-amber-400 shrink-0`}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p
                          className={`font-mono-hud text-zinc-400 truncate ${
                            isCompact ? 'text-[9px] mt-0.5' : 'text-[11px] mt-0.5'
                          }`}
                        >
                          {meta.sub}
                        </p>
                        {meta.best > 0 && (
                          <div
                            className={`font-mono-hud text-emerald-400/95 tabular-nums ${
                              isCompact ? 'text-[9px] mt-0.5' : 'text-[10px] mt-1'
                            }`}
                          >
                            {meta.bestLabel} {meta.best}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Column 2: Maps */}
            <section
              ref={mapPreviewPanelRef}
              className={`h-full min-h-0 flex flex-col ${isCompact ? 'gap-1' : 'gap-2'}`}
            >
              <div className="shrink-0 flex items-center justify-between px-0.5 gap-1">
                <h2
                  className={`font-mono-hud uppercase tracking-[0.14em] text-amber-400/95 font-semibold truncate ${
                    isCompact ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  {tr.matchSetup.mapsHeading}
                </h2>
                <span className="font-mono-hud text-[10px] text-zinc-500 tabular-nums shrink-0">
                  {activeMapMeta.dims}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label={tr.matchSetup.mapsHeading}
                data-testid="match-setup-col-maps"
                className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar pr-0.5 flex flex-col ${
                  isCompact ? 'gap-1.5' : 'gap-2.5'
                }`}
              >
                {MATCH_MAP_IDS.map((mapId) => {
                  const meta = getMapMeta(mapId);
                  const active = setup.map === mapId;
                  return (
                    <button
                      key={mapId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`setup-map-${mapId}`}
                      onClick={() => handleSelectMap(mapId)}
                      className={`ui-press-tween shrink-0 group overflow-hidden rounded-md border text-left cursor-pointer ${
                        active
                          ? 'bg-amber-500/12 border-amber-400/85 shadow-[0_0_26px_rgba(245,158,11,0.14)]'
                          : 'bg-[#0b0f15]/90 hover:bg-[#131922] border-zinc-800/85'
                      }`}
                    >
                      <div
                        className={`relative w-full overflow-hidden border-b border-zinc-800/80 ${
                          isCompact ? 'h-[62px]' : 'aspect-[16/9]'
                        }`}
                      >
                        <MapPreviewThumbnail
                          mapId={mapId}
                          alt={meta.name}
                          compact={isCompact}
                          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div
                          className={`absolute flex items-end justify-between gap-1.5 ${
                            isCompact ? 'bottom-1.5 left-2 right-2' : 'bottom-2 left-2.5 right-2.5'
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className={`flex items-center gap-1 font-mono-hud uppercase tracking-wider text-amber-300 hud-text-shadow ${
                                isCompact ? 'text-[9px]' : 'text-[10px]'
                              }`}
                            >
                              <MapPin className={isCompact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
                              <span className="truncate">{meta.tag}</span>
                            </div>
                            <div
                              className={`font-display font-bold uppercase tracking-wide text-white hud-text-shadow truncate leading-tight ${
                                isCompact ? 'text-xs' : 'text-sm sm:text-base'
                              }`}
                            >
                              {meta.name}
                            </div>
                          </div>
                          <span
                            className={`font-mono-hud text-zinc-200 hud-text-shadow tabular-nums shrink-0 ${
                              isCompact ? 'text-[9px]' : 'text-[10px]'
                            }`}
                          >
                            {meta.dims}
                          </span>
                        </div>
                      </div>

                      <div className={isCompact ? 'px-2 py-1.5' : 'p-3'}>
                        <div className="flex items-center justify-between gap-1.5">
                          <p
                            className={`text-zinc-300 leading-snug ${
                              isCompact ? 'text-[10px] line-clamp-1' : 'text-[11px] sm:text-xs line-clamp-2'
                            }`}
                          >
                            {meta.desc}
                          </p>
                          {active && (
                            <Check
                              className={`${
                                isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'
                              } text-amber-400 shrink-0`}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Locked 3rd Upcoming Map Card (Non-selectable · СКОРО Only, No Spoiler Details) */}
                <button
                  type="button"
                  aria-disabled="true"
                  aria-label={tr.matchSetup.mapLockedBadge}
                  data-testid="setup-map-locked"
                  onClick={handleClickLockedMap}
                  className={`shrink-0 group overflow-hidden rounded-md border border-zinc-800/75 bg-[#090c12]/80 text-left opacity-80 cursor-not-allowed select-none transition-colors hover:border-zinc-700/80 ${
                    lockedMapNudge ? 'ui-locked-nudge border-amber-500/50' : ''
                  }`}
                >
                  <div
                    className={`relative w-full overflow-hidden border-b border-zinc-800/80 bg-[#070a10] ${
                      isCompact ? 'h-[56px]' : 'aspect-[16/9]'
                    }`}
                  >
                    {/* Desaturated Masked Grid Placeholder */}
                    <svg
                      viewBox="0 0 160 90"
                      className="w-full h-full opacity-40 grayscale"
                      aria-hidden="true"
                    >
                      <g stroke="#64748b" strokeOpacity="0.28" strokeWidth="0.7" fill="none">
                        <path d="M0 22.5 H160 M0 45 H160 M0 67.5 H160 M32 0 V90 M64 0 V90 M96 0 V90 M128 0 V90" />
                        <path d="M6 12 V6 H12 M148 6 H154 V12 M6 78 V84 H12 M148 84 H154 V78" stroke="#94a3b8" strokeOpacity="0.35" strokeWidth="1" />
                      </g>
                    </svg>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#06090f]/95 via-[#06090f]/55 to-[#06090f]/60"
                    />

                    {/* Centered Lock + СКОРО Status */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className={`flex items-center gap-1.5 rounded border border-amber-400/50 bg-[#0a0e16]/90 text-amber-300 font-display font-bold uppercase tracking-[0.18em] shadow-md ${
                          isCompact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-sm'
                        }`}
                      >
                        <Lock className={isCompact ? 'w-3 h-3 shrink-0' : 'w-4 h-4 shrink-0'} />
                        <span data-testid="setup-map-locked-badge">{tr.matchSetup.mapLockedBadge}</span>
                      </div>
                    </div>
                  </div>

                  <div className={isCompact ? 'px-2 py-1.5' : 'p-3'}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`inline-block rounded-xs bg-zinc-800/90 ${
                            isCompact ? 'h-2 w-16' : 'h-2.5 w-24'
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`inline-block rounded-xs bg-zinc-800/60 ${
                            isCompact ? 'h-2 w-10' : 'h-2.5 w-14'
                          }`}
                        />
                      </div>
                      <span className="font-mono-hud text-[10px] uppercase tracking-widest text-amber-400/80 shrink-0">
                        {tr.matchSetup.mapLockedBadge}
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            </section>

            {/* Column 3: Match Parameters & Active Kit */}
            <section
              ref={optionsPanelRef}
              className={`h-full min-h-0 flex flex-col ${isCompact ? 'gap-1' : 'gap-2'}`}
            >
              <div className="shrink-0 flex items-center justify-between px-0.5 gap-1">
                <h2
                  className={`font-mono-hud uppercase tracking-[0.14em] text-amber-400/95 font-semibold truncate ${
                    isCompact ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  {tr.matchSetup.optionsHeading}
                </h2>
                <span className="font-mono-hud text-[10px] text-zinc-500 truncate shrink-0">
                  {activeDifficultyInfo.label}
                </span>
              </div>

              <div
                data-testid="match-setup-col-options"
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar pr-0.5"
              >
                <div
                  className={`rounded-md border border-zinc-800/85 bg-[#0b0f15]/92 flex flex-col ${
                    isCompact ? 'p-2 gap-2' : 'p-4 gap-4'
                  }`}
                >
                {/* Threat Difficulty */}
                <div>
                  <div className={`flex items-center justify-between gap-2 ${isCompact ? 'mb-1' : 'mb-1.5'}`}>
                    <span className={`font-medium text-zinc-200 ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
                      {tr.matchSetup.difficultyLabel}
                    </span>
                    <span className="text-[10px] font-mono-hud text-amber-300/95">
                      {activeDifficultyInfo.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MATCH_DIFFICULTIES.map((diff) => {
                      const info = getDifficultyLabel(diff);
                      const active = setup.difficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          data-testid={`setup-difficulty-${diff}`}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeSetup({ ...setup, difficulty: diff });
                          }}
                          className={`ui-press-tween rounded border font-mono-hud uppercase tracking-wider truncate cursor-pointer ${
                            isCompact
                              ? 'px-1.5 py-1.5 min-h-[32px] text-[10px]'
                              : 'px-2 py-2 min-h-[38px] text-[11px]'
                          } ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-semibold'
                              : 'bg-[#080b10] hover:bg-[#131a24] border-zinc-700/80 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {info.label}
                        </button>
                      );
                    })}
                  </div>
                  <p
                    className={`font-mono-hud text-zinc-400 leading-snug ${
                      isCompact ? 'text-[10px] mt-1' : 'text-[11px] mt-1.5'
                    }`}
                  >
                    {activeDifficultyInfo.sub}
                  </p>
                </div>

                {/* Enemy Presence / Sandbox Range Targets */}
                <div className={`border-t border-zinc-800/85 ${isCompact ? 'pt-2' : 'pt-2.5'}`}>
                  {setup.mode === 'sandbox' ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className={`font-medium text-zinc-200 flex items-center gap-1.5 ${
                            isCompact ? 'text-[11px]' : 'text-xs'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="truncate">{tr.matchSetup.sandboxBotsLabel}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="setup-sandbox-bots"
                        onClick={() => {
                          soundEngine.playUiSelect();
                          onChangeSetup({ ...setup, sandboxBots: !setup.sandboxBots });
                        }}
                        className={`ui-press-tween px-3 rounded border font-mono-hud uppercase tracking-wider shrink-0 cursor-pointer ${
                          isCompact ? 'py-1 min-h-[32px] text-[10px]' : 'py-1.5 min-h-[36px] text-[11px]'
                        } ${
                          setup.sandboxBots
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-semibold'
                            : 'bg-[#080b10] border-zinc-700/80 text-zinc-400'
                        }`}
                      >
                        {setup.sandboxBots ? tr.matchSetup.botsActive : tr.matchSetup.botsOff}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className={`flex items-center justify-between gap-2 ${isCompact ? 'mb-1' : 'mb-1.5'}`}>
                        <span className={`font-medium text-zinc-200 ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
                          {tr.matchSetup.densityLabel}
                        </span>
                        <span className="text-[10px] font-mono-hud text-amber-300/95">
                          {getDensityLabel(setup.enemyDensity)}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MATCH_ENEMY_DENSITIES.map((density) => {
                          const active = setup.enemyDensity === density;
                          return (
                            <button
                              key={density}
                              type="button"
                              data-testid={`setup-density-${density}`}
                              onClick={() => {
                                soundEngine.playUiSelect();
                                onChangeSetup({ ...setup, enemyDensity: density });
                              }}
                              className={`ui-press-tween rounded border font-mono-hud uppercase tracking-wider truncate cursor-pointer ${
                                isCompact
                                  ? 'px-1.5 py-1.5 min-h-[32px] text-[10px]'
                                  : 'px-2 py-2 min-h-[38px] text-[11px]'
                              } ${
                                active
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-semibold'
                                  : 'bg-[#080b10] hover:bg-[#131a24] border-zinc-700/80 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {getDensityLabel(density)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Ammo Reserve */}
                <div className={`border-t border-zinc-800/85 ${isCompact ? 'pt-2' : 'pt-2.5'}`}>
                  <div className={`flex items-center justify-between gap-2 ${isCompact ? 'mb-1' : 'mb-1.5'}`}>
                    <span className={`font-medium text-zinc-200 ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
                      {tr.matchSetup.supplyLabel}
                    </span>
                    <span className="text-[10px] font-mono-hud text-amber-300/95">
                      {getSupplyLabel(setup.supplyMode)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MATCH_SUPPLY_MODES.map((supply) => {
                      const active = setup.supplyMode === supply;
                      return (
                        <button
                          key={supply}
                          type="button"
                          data-testid={`setup-supply-${supply}`}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeSetup({ ...setup, supplyMode: supply });
                          }}
                          className={`ui-press-tween rounded border font-mono-hud uppercase tracking-wider truncate cursor-pointer ${
                            isCompact
                              ? 'px-1.5 py-1.5 min-h-[32px] text-[10px]'
                              : 'px-2 py-2 min-h-[38px] text-[11px]'
                          } ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-semibold'
                              : 'bg-[#080b10] hover:bg-[#131a24] border-zinc-700/80 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {getSupplyLabel(supply)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Weapon Kit Readout */}
                <div
                  className={`border-t border-zinc-800/85 flex items-center justify-between gap-2 ${
                    isCompact ? 'pt-2' : 'pt-2.5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[9px] font-mono-hud uppercase tracking-wider text-zinc-500">
                      {tr.matchSetup.activeLoadoutLabel}
                    </div>
                    <div
                      className={`font-medium text-amber-300/95 truncate mt-0.5 ${
                        isCompact ? 'text-[11px]' : 'text-xs sm:text-sm'
                      }`}
                    >
                      {weaponStats.name}
                    </div>
                  </div>
                  <div
                    className={`text-right font-mono-hud text-zinc-400 shrink-0 tabular-nums ${
                      isCompact ? 'text-[10px]' : 'text-[11px]'
                    }`}
                  >
                    <div>{weaponStats.caliber}</div>
                    <div>
                      {weaponStats.suppressed
                        ? `${tr.title.suppressed} · ${weaponStats.soundDb} dB`
                        : `${tr.title.unsuppressed} · ${weaponStats.soundDb} dB`}
                    </div>
                  </div>
                </div>
              </div>
              </div>
            </section>
          </div>
        </div>

        {/* Sticky Tactical Action Footer */}
        <footer
          className={`shrink-0 border-t border-zinc-800/80 bg-[#080c12]/90 flex items-center justify-between ${
            isCompact
              ? 'gap-2 px-2.5 py-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))]'
              : 'gap-2.5 px-6 sm:px-8 py-3.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]'
          }`}
        >
          <button
            type="button"
            data-testid="match-setup-confirm-back"
            onClick={() => triggerAnimatedClose()}
            className={`ui-press-tween rounded border border-zinc-700/80 bg-[#10151e] hover:bg-[#18202d] text-zinc-200 font-display font-semibold uppercase tracking-wide flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isCompact ? 'px-3 min-h-[36px] text-[11px]' : 'px-5 min-h-[46px] text-sm'
            }`}
          >
            <ChevronLeft className={isCompact ? 'w-3.5 h-3.5 text-zinc-400' : 'w-4 h-4 text-zinc-400'} />
            <span>{tr.matchSetup.backConfirm}</span>
          </button>

          <button
            type="button"
            data-testid="match-setup-start-btn"
            disabled={launching}
            onClick={() => {
              if (launching) return;
              soundEngine.playUiPlayConfirm();
              triggerAnimatedClose(() => onStartMatch(setup));
            }}
            className={`ui-press-tween rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_24px_rgba(245,158,11,0.24)] whitespace-nowrap shrink-0 cursor-pointer ${
              isCompact
                ? 'px-4 min-h-[36px] text-[11px] flex-1 sm:flex-initial'
                : 'px-8 min-h-[46px] text-sm'
            }`}
          >
            <Play className={isCompact ? 'w-3.5 h-3.5 fill-current' : 'w-4 h-4 fill-current'} />
            <span>{tr.matchSetup.startMatch}</span>
          </button>
        </footer>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
