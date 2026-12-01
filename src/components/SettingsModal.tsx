import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Crosshair,
  Gamepad2,
  Globe,
  Keyboard,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { SUPPORTED_LANGUAGES, getTranslations } from '../game/i18n';
import {
  AIM_ACCEL_MAX,
  AIM_ACCEL_MIN,
  APP_VERSION,
  CAMERA_SENS_MAX,
  CAMERA_SENS_MIN,
  CROSSHAIR_STYLES,
  DEFAULT_CROSSHAIR_CONFIG,
  KEYBIND_ACTIONS,
  cloneDefaultKeybinds,
  formatKeyCodeLabel,
} from '../game/rules';
import {
  TweenHandle,
  easeInOutQuad,
  easeOutBack,
  easeOutCubic,
  tweenValues,
} from '../game/uiTween';
import { useLobbySidebarLayout } from '../hooks/useCompactViewport';
import { useFullViewportLock } from '../hooks/useFullViewportLock';
import {
  AudioVolumeSettings,
  CrosshairConfig,
  GraphicsPreset,
  InputActivationMode,
  KeybindAction,
  KeybindMap,
  LanguageCode,
} from '../game/types';

export type SettingsTabId = 'general' | 'video' | 'controls' | 'audio';

const CROSSHAIR_PRESET_COLORS = [
  '#f8fafc',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#38bdf8',
  '#e879f9',
];

export const TacticalCrosshairSvg: React.FC<{
  config: CrosshairConfig;
  recoilSpreadPx?: number;
  className?: string;
}> = ({ config, recoilSpreadPx = 0, className = '' }) => {
  const c = 24;
  const spread = Math.max(0, Math.min(26, Number.isFinite(recoilSpreadPx) ? recoilSpreadPx : 0));
  const baseGap = config.gap;
  const s = config.size;
  const t = config.thickness;
  const color = config.color;
  const bloomTransition = 'transform 95ms cubic-bezier(0.22, 1, 0.36, 1)';
  const baseRadius = Math.max(4, config.gap + s * 0.55);
  const circleScale = Math.min(2.2, (baseRadius + spread * 0.65) / Math.max(1, baseRadius));
  const dotScale = Math.min(2.2, 1 + spread * 0.03);

  return (
    <svg
      width="96"
      height="96"
      viewBox="-24 -24 96 96"
      className={className}
      style={{
        opacity: config.opacity,
        transition: 'opacity 140ms ease-out',
      }}
      aria-hidden="true"
    >
      {config.style === 'cross' && (
        <g stroke={color} strokeWidth={t} strokeLinecap="square">
          <line
            x1={c}
            y1={c - baseGap - s}
            x2={c}
            y2={c - baseGap}
            style={{ transform: `translate3d(0, ${-spread}px, 0)`, transition: bloomTransition }}
          />
          <line
            x1={c}
            y1={c + baseGap}
            x2={c}
            y2={c + baseGap + s}
            style={{ transform: `translate3d(0, ${spread}px, 0)`, transition: bloomTransition }}
          />
          <line
            x1={c - baseGap - s}
            y1={c}
            x2={c - baseGap}
            y2={c}
            style={{ transform: `translate3d(${-spread}px, 0, 0)`, transition: bloomTransition }}
          />
          <line
            x1={c + baseGap}
            y1={c}
            x2={c + baseGap + s}
            y2={c}
            style={{ transform: `translate3d(${spread}px, 0, 0)`, transition: bloomTransition }}
          />
        </g>
      )}

      {config.style === 't_cross' && (
        <g stroke={color} strokeWidth={t} strokeLinecap="square">
          <line
            x1={c}
            y1={c + baseGap}
            x2={c}
            y2={c + baseGap + s}
            style={{ transform: `translate3d(0, ${spread}px, 0)`, transition: bloomTransition }}
          />
          <line
            x1={c - baseGap - s}
            y1={c}
            x2={c - baseGap}
            y2={c}
            style={{ transform: `translate3d(${-spread}px, 0, 0)`, transition: bloomTransition }}
          />
          <line
            x1={c + baseGap}
            y1={c}
            x2={c + baseGap + s}
            y2={c}
            style={{ transform: `translate3d(${spread}px, 0, 0)`, transition: bloomTransition }}
          />
        </g>
      )}

      {config.style === 'circle' && (
        <circle
          cx={c}
          cy={c}
          r={Math.min(34, baseRadius)}
          fill="none"
          stroke={color}
          strokeWidth={t}
          style={{
            transform: `scale(${circleScale.toFixed(3)})`,
            transformOrigin: `${c}px ${c}px`,
            transition: bloomTransition,
          }}
        />
      )}

      {config.style === 'dot' && (
        <circle
          cx={c}
          cy={c}
          r={Math.max(1.6, Math.min(10, t * 0.9 + s * 0.14))}
          fill={color}
          stroke="rgba(0,0,0,0.45)"
          strokeWidth="0.7"
          style={{
            transform: `scale(${dotScale.toFixed(3)})`,
            transformOrigin: `${c}px ${c}px`,
            transition: bloomTransition,
          }}
        />
      )}

      {config.style !== 'dot' && config.centerDot && (
        <circle
          cx={c}
          cy={c}
          r={Math.max(1.2, t * 0.72)}
          fill={color}
        />
      )}
    </svg>
  );
};

interface SettingsModalProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  cameraSensitivity: number;
  onChangeCameraSensitivity: (sens: number) => void;
  aimAcceleration: number;
  onChangeAimAcceleration: (accel: number) => void;
  adsInputMode: InputActivationMode;
  onChangeAdsInputMode: (mode: InputActivationMode) => void;
  crouchInputMode: InputActivationMode;
  onChangeCrouchInputMode: (mode: InputActivationMode) => void;
  hudVisible: boolean;
  onToggleHudVisible: () => void;
  onOpenHudEditor: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  rightFireZoneEnabled: boolean;
  onToggleRightFireZone: () => void;
  muted: boolean;
  onToggleMute: () => void;
  audioVolumes: AudioVolumeSettings;
  onChangeAudioVolumes: (next: Partial<AudioVolumeSettings>) => void;
  crosshairConfig: CrosshairConfig;
  onChangeCrosshairConfig: (next: CrosshairConfig) => void;
  keybinds: KeybindMap;
  onChangeKeybinds: (next: KeybindMap) => void;
  graphicsPreset: GraphicsPreset;
  onChangeGraphics: (preset: GraphicsPreset) => void;
  onResetAllSettings: () => void;
  hasLobbySidebar?: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  lang,
  onChangeLang,
  cameraSensitivity,
  onChangeCameraSensitivity,
  aimAcceleration,
  onChangeAimAcceleration,
  adsInputMode,
  onChangeAdsInputMode,
  crouchInputMode,
  onChangeCrouchInputMode,
  hudVisible,
  onToggleHudVisible,
  onOpenHudEditor,
  touchEnabled,
  onToggleTouch,
  rightFireZoneEnabled,
  onToggleRightFireZone,
  muted,
  onToggleMute,
  audioVolumes,
  onChangeAudioVolumes,
  crosshairConfig,
  onChangeCrosshairConfig,
  keybinds,
  onChangeKeybinds,
  graphicsPreset,
  onChangeGraphics,
  onResetAllSettings,
  hasLobbySidebar = false,
  onClose,
}) => {
  const tr = getTranslations(lang);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const tabNavRef = useRef<HTMLElement | null>(null);
  const tabButtonRefs = useRef<Partial<Record<SettingsTabId, HTMLButtonElement | null>>>({});
  const tabIndicatorRef = useRef<HTMLDivElement | null>(null);
  const indicatorRectRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const indicatorTweenRef = useRef<TweenHandle | null>(null);
  const closingRef = useRef(false);

  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const [indicatorReady, setIndicatorReady] = useState(false);
  const [keybindsExpanded, setKeybindsExpanded] = useState(false);
  const [listeningAction, setListeningAction] = useState<KeybindAction | null>(null);
  const sidebarLayout = useLobbySidebarLayout(touchEnabled);
  const isCompact = sidebarLayout.isCompact;

  useFullViewportLock(dialogRef);

  // Smooth scale + fade entrance tween while keeping blurred backdrop edge-to-edge
  useLayoutEffect(() => {
    const dialogEl = dialogRef.current;
    const contentEl = contentRef.current;
    if (!dialogEl || !contentEl) return;

    dialogEl.style.opacity = '0';
    contentEl.style.transform = 'scale(0.955)';
    const handle = tweenValues({
      from: { opacity: 0, progress: 0 },
      to: { opacity: 1, progress: 1 },
      durationMs: 210,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!dialogRef.current || !contentRef.current) return;
        dialogRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.955 + 0.045 * easeOutBack(raw, 1.2);
        contentRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (dialogRef.current) dialogRef.current.style.opacity = '1';
        if (contentRef.current) contentRef.current.style.transform = '';
      },
    });
    return () => handle.cancel();
  }, []);

  const triggerAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    soundEngine.playUiPanelToggle(false);
    const dialogEl = dialogRef.current;
    const contentEl = contentRef.current;
    if (!dialogEl || !contentEl) {
      onClose();
      return;
    }
    tweenValues({
      from: { opacity: 1, scale: 1 },
      to: { opacity: 0, scale: 0.96 },
      durationMs: 145,
      easing: easeInOutQuad,
      onUpdate: ({ opacity, scale }) => {
        if (dialogRef.current) dialogRef.current.style.opacity = opacity.toFixed(3);
        if (contentRef.current) contentRef.current.style.transform = `scale(${scale.toFixed(4)})`;
      },
      onComplete: onClose,
    });
  }, [onClose]);

  const applyIndicatorRect = useCallback(
    (rect: { left: number; top: number; width: number; height: number }) => {
      const indEl = tabIndicatorRef.current;
      if (!indEl) return;
      indEl.style.transform = `translate3d(${rect.left.toFixed(1)}px, ${rect.top.toFixed(1)}px, 0)`;
      indEl.style.width = `${Math.max(0, rect.width).toFixed(1)}px`;
      indEl.style.height = `${Math.max(0, rect.height).toFixed(1)}px`;
      indEl.style.opacity = '1';
      indicatorRectRef.current = rect;
    },
    []
  );

  // Sliding active tab background indicator (layout coordinates relative to <nav>, immune to 0.9x scale)
  useLayoutEffect(() => {
    const activeBtn = tabButtonRefs.current[activeTab];
    if (!activeBtn) return;

    const target = {
      left: activeBtn.offsetLeft,
      top: activeBtn.offsetTop,
      width: activeBtn.offsetWidth,
      height: activeBtn.offsetHeight,
    };

    indicatorTweenRef.current?.cancel();
    const prev = indicatorRectRef.current;
    if (!prev) {
      applyIndicatorRect(target);
      setIndicatorReady(true);
      return;
    }

    indicatorTweenRef.current = tweenValues({
      from: prev,
      to: target,
      durationMs: 220,
      easing: easeOutCubic,
      onUpdate: (vals) => {
        applyIndicatorRect(vals);
      },
      onComplete: () => {
        applyIndicatorRect(target);
      },
    });
    setIndicatorReady(true);

    return () => {
      indicatorTweenRef.current?.cancel();
    };
  }, [activeTab, lang, isCompact, applyIndicatorRect]);

  // Snap indicator cleanly on viewport resize so tab widths stay aligned
  useEffect(() => {
    const syncOnResize = () => {
      const activeBtn = tabButtonRefs.current[activeTab];
      if (!activeBtn) return;
      indicatorTweenRef.current?.cancel();
      applyIndicatorRect({
        left: activeBtn.offsetLeft,
        top: activeBtn.offsetTop,
        width: activeBtn.offsetWidth,
        height: activeBtn.offsetHeight,
      });
    };
    window.addEventListener('resize', syncOnResize);
    window.addEventListener('orientationchange', syncOnResize);
    return () => {
      window.removeEventListener('resize', syncOnResize);
      window.removeEventListener('orientationchange', syncOnResize);
    };
  }, [activeTab, applyIndicatorRect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (listeningAction) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.code === 'Escape') {
          setListeningAction(null);
          return;
        }
        const nextCode = e.code;
        if (!nextCode) return;
        const updated: KeybindMap = { ...keybinds };
        const previousCode = updated[listeningAction];
        for (const action of KEYBIND_ACTIONS) {
          if (action !== listeningAction && updated[action] === nextCode) {
            updated[action] = previousCode;
          }
        }
        updated[listeningAction] = nextCode;
        onChangeKeybinds(updated);
        setListeningAction(null);
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        triggerAnimatedClose();
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [listeningAction, keybinds, onChangeKeybinds, triggerAnimatedClose]);

  useEffect(() => {
    if (activeTab !== 'controls' || touchEnabled) {
      setListeningAction(null);
    }
  }, [activeTab, touchEnabled]);

  const tabIconClass = isCompact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';
  const tabs: ReadonlyArray<{
    id: SettingsTabId;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'general', label: tr.settings.tabGeneral, icon: <Globe className={tabIconClass} /> },
    { id: 'video', label: tr.settings.tabVideo, icon: <Monitor className={tabIconClass} /> },
    { id: 'controls', label: tr.settings.tabControls, icon: <Gamepad2 className={tabIconClass} /> },
    { id: 'audio', label: tr.settings.tabAudio, icon: <Volume2 className={tabIconClass} /> },
  ];

  const modalContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={tr.settings.title}
      data-testid="settings-dialog"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9997,
      }}
      className="fixed inset-0 z-[9997] w-[100dvw] h-[100dvh] bg-[#06090e]/60 backdrop-blur-md flex flex-col overflow-hidden"
    >
      <div
        ref={contentRef}
        style={hasLobbySidebar ? { paddingLeft: sidebarLayout.contentPaddingLeftCss } : undefined}
        className="w-full h-full flex flex-col min-h-0 overflow-hidden"
      >
        {/* Top Header & 4-Tab Bar */}
        <header
          className={`shrink-0 border-b border-zinc-700/45 bg-[#080c12]/50 backdrop-blur-sm ${
            isCompact
              ? 'pt-[max(0.25rem,env(safe-area-inset-top))]'
              : 'pt-[max(0.5rem,env(safe-area-inset-top))]'
          }`}
        >
          <div
            className={`max-w-5xl mx-auto flex items-center justify-between ${
              isCompact ? 'px-3 py-1.5 gap-2' : 'px-3 sm:px-6 py-2.5 sm:py-3 gap-3'
            }`}
          >
            <div className="min-w-0">
              <div
                className={`flex items-center font-mono-hud text-amber-400 uppercase tracking-wider ${
                  isCompact ? 'gap-1.5 text-[10px]' : 'gap-2 text-[11px]'
                }`}
              >
                <span>{tr.settings.configTag}</span>
                <span className="text-zinc-500" aria-hidden="true">·</span>
                <span
                  data-testid="settings-version-badge"
                  className="text-zinc-300 normal-case tracking-normal"
                >
                  {APP_VERSION}
                </span>
              </div>
              <h2
                className={`font-display font-bold text-zinc-100 uppercase tracking-wide truncate ${
                  isCompact ? 'text-base leading-tight' : 'text-lg sm:text-2xl'
                }`}
              >
                {tr.settings.title}
              </h2>
            </div>

            <button
              type="button"
              data-testid="settings-done-btn"
              onClick={triggerAnimatedClose}
              aria-label={tr.settings.done}
              className={`ui-press-tween flex items-center justify-center rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 ${
                isCompact
                  ? 'min-w-[36px] min-h-[34px] px-2.5 py-1 gap-1.5 text-[11px]'
                  : 'min-w-[44px] min-h-[44px] px-3.5 sm:px-5 gap-2 text-xs sm:text-sm'
              }`}
            >
              <X className={isCompact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
              <span>{tr.settings.done}</span>
            </button>
          </div>

          {/* 4 Navigation Tabs with Sliding Active Indicator */}
          <div className={`max-w-5xl mx-auto ${isCompact ? 'px-3 pb-1.5' : 'px-3 sm:px-6 pb-2.5 sm:pb-3'}`}>
            <nav
              ref={tabNavRef}
              aria-label="Settings sections"
              className={`relative flex items-center overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 ${
                isCompact ? 'gap-1' : 'gap-1.5 sm:gap-2'
              }`}
            >
              <div
                ref={tabIndicatorRef}
                data-testid="settings-tab-indicator"
                aria-hidden="true"
                className="absolute top-0 left-0 z-10 rounded border border-amber-400 bg-amber-500/22 shadow-[0_0_14px_rgba(245,158,11,0.16)] pointer-events-none opacity-0"
              />
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabButtonRefs.current[tab.id] = el;
                    }}
                    type="button"
                    data-testid={`settings-tab-${tab.id}`}
                    aria-selected={active}
                    onClick={() => {
                      soundEngine.playUiTabSwitch();
                      setActiveTab(tab.id);
                      tabButtonRefs.current[tab.id]?.scrollIntoView({
                        block: 'nearest',
                        inline: 'nearest',
                        behavior: 'smooth',
                      });
                    }}
                    className={`ui-press-tween rounded border font-display font-semibold uppercase tracking-wider flex items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCompact
                        ? 'min-h-[34px] px-2.5 py-1 text-[11px] gap-1'
                        : 'min-h-[42px] px-3 sm:px-4 py-2 text-xs sm:text-sm gap-1.5 sm:gap-2'
                    } ${
                      active
                        ? indicatorReady
                          ? 'bg-transparent border-transparent text-amber-200'
                          : 'bg-amber-500/22 border-amber-400 text-amber-200'
                        : 'bg-[#0c1118]/45 border-zinc-700/60 text-zinc-300 hover:bg-[#131b26]/70 hover:text-zinc-100'
                    }`}
                  >
                    <span
                      className={`relative z-20 flex items-center justify-center ${
                        isCompact ? 'gap-1' : 'gap-1.5 sm:gap-2'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Scrollable Tab Content Area (custom scrollbar hidden so no white OS bar renders) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar">
          <div
            className={`max-w-5xl mx-auto ${
              isCompact
                ? 'px-2.5 py-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
                : 'px-3 sm:px-6 py-3 sm:py-6 pb-[max(1rem,env(safe-area-inset-bottom))]'
            }`}
          >
            {/* GENERAL TAB */}
            {activeTab === 'general' && (
              <div
                data-testid="settings-panel-general"
                className={`grid grid-cols-1 lg:grid-cols-2 ${isCompact ? 'gap-2.5' : 'gap-3 sm:gap-4'}`}
              >
                {/* Language Selector */}
                <div
                  className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                    isCompact ? 'p-2.5' : 'p-3.5 sm:p-4'
                  }`}
                >
                  <div
                    className={`flex items-center gap-2 font-mono-hud text-zinc-300 uppercase ${
                      isCompact ? 'text-[11px] mb-2' : 'text-xs mb-3'
                    }`}
                  >
                    <Globe className={isCompact ? 'w-3.5 h-3.5 text-amber-400' : 'w-4 h-4 text-amber-400'} />
                    <span>{tr.settings.language}</span>
                  </div>
                  <div
                    role="group"
                    aria-label={tr.settings.language}
                    data-testid="settings-language-selector"
                    className={`grid grid-cols-3 sm:grid-cols-5 ${isCompact ? 'gap-1.5' : 'gap-2'}`}
                  >
                    {SUPPORTED_LANGUAGES.map((item) => {
                      const active = lang === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          data-testid={`settings-lang-${item.code}`}
                          aria-pressed={active}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeLang(item.code);
                          }}
                          className={`ui-press-tween rounded border text-center transition-colors cursor-pointer ${
                            isCompact ? 'px-1 py-1.5 min-h-[38px]' : 'px-1.5 py-2.5 min-h-[48px]'
                          } ${
                            active
                              ? 'bg-amber-500/22 border-amber-400 text-amber-200'
                              : 'bg-zinc-900/65 border-zinc-700/70 text-zinc-300 hover:border-zinc-500'
                          }`}
                        >
                          <div className={`font-mono-hud font-bold ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
                            {item.shortLabel}
                          </div>
                          <div
                            className={`text-zinc-400 truncate mt-0.5 ${
                              isCompact ? 'text-[9px]' : 'text-[10px]'
                            }`}
                          >
                            {item.nativeName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Build Version & Platform Profile */}
                <div
                  className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                    isCompact ? 'p-2.5 space-y-2' : 'p-4 space-y-3'
                  }`}
                >
                  <div className={`font-mono-hud text-zinc-300 uppercase ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
                    {tr.settings.generalGameplay}
                  </div>

                  <div className={`grid grid-cols-2 ${isCompact ? 'gap-2' : 'gap-2.5'}`}>
                    <div
                      className={`bg-zinc-900/65 border border-zinc-700/60 rounded ${
                        isCompact ? 'p-2' : 'p-3'
                      }`}
                    >
                      <div className="text-[10px] font-mono-hud text-zinc-400 uppercase">
                        {tr.settings.buildVersion}
                      </div>
                      <div
                        className={`font-mono-hud font-semibold text-amber-300 ${
                          isCompact ? 'text-xs mt-0.5' : 'text-sm mt-1'
                        }`}
                      >
                        {APP_VERSION}
                      </div>
                    </div>
                    <div
                      className={`bg-zinc-900/65 border border-zinc-700/60 rounded ${
                        isCompact ? 'p-2' : 'p-3'
                      }`}
                    >
                      <div className="text-[10px] font-mono-hud text-zinc-400 uppercase">
                        {tr.settings.platformProfile}
                      </div>
                      <div
                        className={`font-medium text-zinc-100 truncate ${
                          isCompact ? 'text-[11px] mt-0.5' : 'text-xs mt-1'
                        }`}
                      >
                        {touchEnabled ? tr.settings.touchProfile : tr.settings.desktopProfile}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="settings-reset-all"
                    onClick={() => {
                      soundEngine.playUiSelect();
                      onResetAllSettings();
                    }}
                    className={`ui-press-tween w-full rounded border border-zinc-700/80 bg-zinc-900/65 hover:bg-zinc-800/80 text-zinc-200 font-mono-hud uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      isCompact
                        ? 'px-3 py-1.5 min-h-[36px] text-[11px]'
                        : 'px-3.5 py-2.5 min-h-[44px] text-xs'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                    <span>{tr.settings.resetDefaults}</span>
                  </button>
                </div>
              </div>
            )}

            {/* VIDEO TAB */}
            {activeTab === 'video' && (
              <div
                data-testid="settings-panel-video"
                className={`grid grid-cols-1 lg:grid-cols-2 ${isCompact ? 'gap-2.5' : 'gap-4'}`}
              >
                {/* Graphics & HUD Toggles */}
                <div
                  className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                    isCompact ? 'p-2.5 space-y-2' : 'p-4 space-y-3.5'
                  }`}
                >
                  <div>
                    <label
                      htmlFor="settings-gfx-select"
                      className={`block font-mono-hud text-zinc-300 uppercase ${
                        isCompact ? 'text-[11px] mb-1' : 'text-xs mb-2'
                      }`}
                    >
                      {tr.settings.graphicsLabel}
                    </label>
                    <select
                      id="settings-gfx-select"
                      data-testid="settings-gfx-select"
                      value={graphicsPreset}
                      onChange={(e) => onChangeGraphics(e.target.value as GraphicsPreset)}
                      className={`w-full bg-zinc-900/85 text-zinc-100 border border-zinc-700 rounded focus:outline-none focus:border-amber-500 ${
                        isCompact ? 'px-2.5 py-1.5 min-h-[36px] text-xs' : 'px-3 py-2.5 min-h-[44px] text-sm'
                      }`}
                    >
                      <option value="auto">{tr.settings.gfxAuto}</option>
                      <option value="eco">{tr.settings.gfxEco}</option>
                      <option value="balanced">{tr.settings.gfxBalanced}</option>
                      <option value="ultra">{tr.settings.gfxUltra}</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    data-testid="settings-hud-toggle"
                    onClick={() => {
                      soundEngine.playUiSelect();
                      onToggleHudVisible();
                    }}
                    className={`ui-press-tween w-full rounded border font-medium flex items-center justify-between transition-colors cursor-pointer ${
                      isCompact
                        ? 'px-2.5 py-2 min-h-[38px] text-xs'
                        : 'px-3.5 py-3 min-h-[48px] text-sm'
                    } ${
                      hudVisible
                        ? 'bg-emerald-500/15 border-emerald-500/55 text-emerald-200'
                        : 'bg-zinc-900/75 border-zinc-700 text-zinc-300'
                    }`}
                  >
                    <div className="text-left">
                      <div>{tr.settings.hudOverlays}</div>
                      <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400">
                        {tr.settings.hudOverlaysHint}
                      </div>
                    </div>
                    <span className="font-mono-hud text-xs font-bold uppercase">
                      {hudVisible ? tr.settings.visible : tr.settings.hidden}
                    </span>
                  </button>

                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${isCompact ? 'gap-1.5' : 'gap-2.5'}`}>
                    <button
                      type="button"
                      data-testid="settings-touch-toggle"
                      onClick={() => {
                        soundEngine.playUiSelect();
                        onToggleTouch();
                      }}
                      className={`ui-press-tween rounded border font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        isCompact
                          ? 'px-2.5 py-1.5 min-h-[36px] text-xs'
                          : 'px-3.5 py-2.5 min-h-[46px] text-sm'
                      } ${
                        touchEnabled
                          ? 'bg-amber-500/15 border-amber-500/55 text-amber-200'
                          : 'bg-zinc-900/75 border-zinc-700 text-zinc-300'
                      }`}
                    >
                      <span>{tr.settings.touchHud}</span>
                      <span className="font-mono-hud text-xs font-bold">
                        {touchEnabled ? tr.settings.on : tr.settings.off}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="settings-firezone-toggle"
                      onClick={() => {
                        soundEngine.playUiSelect();
                        onToggleRightFireZone();
                      }}
                      className={`ui-press-tween rounded border font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        isCompact
                          ? 'px-2.5 py-1.5 min-h-[36px] text-xs'
                          : 'px-3.5 py-2.5 min-h-[46px] text-sm'
                      } ${
                        rightFireZoneEnabled
                          ? 'bg-amber-500/15 border-amber-500/55 text-amber-200'
                          : 'bg-zinc-900/75 border-zinc-700 text-zinc-300'
                      }`}
                    >
                      <span>{tr.settings.topLeftFire}</span>
                      <span className="font-mono-hud text-xs font-bold">
                        {rightFireZoneEnabled ? tr.settings.on : tr.settings.off}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Crosshair Editor with Live Preview */}
                <div
                  data-testid="settings-crosshair-editor"
                  className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                    isCompact ? 'p-2.5 space-y-2' : 'p-4 space-y-3.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex items-center gap-2 font-mono-hud text-zinc-200 uppercase ${
                        isCompact ? 'text-[11px]' : 'text-xs'
                      }`}
                    >
                      <Crosshair className={isCompact ? 'w-3.5 h-3.5 text-amber-400' : 'w-4 h-4 text-amber-400'} />
                      <span>{tr.settings.crosshairTitle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiSelect();
                        onChangeCrosshairConfig({ ...DEFAULT_CROSSHAIR_CONFIG });
                      }}
                      className={`ui-press-tween rounded border border-zinc-700 bg-zinc-900/70 hover:bg-zinc-800 font-mono-hud text-zinc-300 transition-colors cursor-pointer ${
                        isCompact ? 'px-2 py-0.5 min-h-[28px] text-[10px]' : 'px-2.5 py-1 min-h-[32px] text-[11px]'
                      }`}
                    >
                      {tr.settings.crosshairReset}
                    </button>
                  </div>

                  {/* Live Preview Box */}
                  <div
                    className={`relative rounded border border-zinc-700/70 bg-[radial-gradient(circle_at_center,rgba(35,45,60,0.65)_0%,rgba(9,13,18,0.85)_100%)] flex items-center justify-center overflow-hidden ${
                      isCompact ? 'h-16' : 'h-24'
                    }`}
                  >
                    <span className="absolute top-1.5 left-2 text-[10px] font-mono-hud text-zinc-400 uppercase">
                      {tr.settings.crosshairPreview}
                    </span>
                    <TacticalCrosshairSvg config={crosshairConfig} />
                  </div>

                  {/* Shape Selector */}
                  <div>
                    <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400 uppercase mb-1">
                      {tr.settings.crosshairStyle}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {CROSSHAIR_STYLES.map((st) => {
                        const active = crosshairConfig.style === st;
                        const label =
                          st === 'cross'
                            ? tr.settings.styleCross
                            : st === 'dot'
                              ? tr.settings.styleDot
                              : st === 't_cross'
                                ? tr.settings.styleTCross
                                : tr.settings.styleCircle;
                        return (
                          <button
                            key={st}
                            type="button"
                            data-testid={`crosshair-style-${st}`}
                            aria-pressed={active}
                            onClick={() => {
                              soundEngine.playUiSelect();
                              onChangeCrosshairConfig({ ...crosshairConfig, style: st });
                            }}
                            className={`ui-press-tween px-1.5 rounded border font-mono-hud uppercase transition-colors cursor-pointer truncate ${
                              isCompact ? 'py-1 min-h-[32px] text-[10px]' : 'py-2 min-h-[38px] text-[11px]'
                            } ${
                              active
                                ? 'bg-amber-500/22 border-amber-400 text-amber-200 font-semibold'
                                : 'bg-zinc-900/70 border-zinc-700/70 text-zinc-300 hover:border-zinc-500'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Size, Thickness, Gap, Opacity Sliders */}
                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${isCompact ? 'gap-2' : 'gap-3'}`}>
                    <div>
                      <div className="flex justify-between text-[11px] font-mono-hud mb-0.5">
                        <span className="text-zinc-300">{tr.settings.crosshairSize}</span>
                        <span className="text-amber-300 tabular-nums">{crosshairConfig.size}px</span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={18}
                        step={0.5}
                        value={crosshairConfig.size}
                        onChange={(e) =>
                          onChangeCrosshairConfig({
                            ...crosshairConfig,
                            size: Number(e.target.value),
                          })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-mono-hud mb-0.5">
                        <span className="text-zinc-300">{tr.settings.crosshairThickness}</span>
                        <span className="text-amber-300 tabular-nums">
                          {crosshairConfig.thickness}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={4}
                        step={0.5}
                        value={crosshairConfig.thickness}
                        onChange={(e) =>
                          onChangeCrosshairConfig({
                            ...crosshairConfig,
                            thickness: Number(e.target.value),
                          })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-mono-hud mb-0.5">
                        <span className="text-zinc-300">{tr.settings.crosshairGap}</span>
                        <span className="text-amber-300 tabular-nums">{crosshairConfig.gap}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        step={0.5}
                        value={crosshairConfig.gap}
                        onChange={(e) =>
                          onChangeCrosshairConfig({
                            ...crosshairConfig,
                            gap: Number(e.target.value),
                          })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-mono-hud mb-0.5">
                        <span className="text-zinc-300">{tr.settings.crosshairOpacity}</span>
                        <span className="text-amber-300 tabular-nums">
                          {Math.round(crosshairConfig.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={1}
                        step={0.05}
                        value={crosshairConfig.opacity}
                        onChange={(e) =>
                          onChangeCrosshairConfig({
                            ...crosshairConfig,
                            opacity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Color Swatches & Center Dot */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono-hud text-zinc-400 uppercase mr-1">
                        {tr.settings.crosshairColor}
                      </span>
                      {CROSSHAIR_PRESET_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Color ${hex}`}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeCrosshairConfig({ ...crosshairConfig, color: hex });
                          }}
                          className={`ui-press-tween rounded border transition-transform cursor-pointer ${
                            isCompact ? 'w-5 h-5' : 'w-6 h-6'
                          } ${
                            crosshairConfig.color.toLowerCase() === hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-zinc-600'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label={tr.settings.crosshairColor}
                        value={crosshairConfig.color}
                        onChange={(e) =>
                          onChangeCrosshairConfig({
                            ...crosshairConfig,
                            color: e.target.value,
                          })
                        }
                        className={`rounded bg-transparent border border-zinc-600 cursor-pointer ${
                          isCompact ? 'w-6 h-5' : 'w-7 h-6'
                        }`}
                      />
                    </div>

                    {crosshairConfig.style !== 'dot' && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiSelect();
                          onChangeCrosshairConfig({
                            ...crosshairConfig,
                            centerDot: !crosshairConfig.centerDot,
                          });
                        }}
                        className={`ui-press-tween px-2.5 rounded border text-[11px] font-mono-hud uppercase transition-colors cursor-pointer ${
                          isCompact ? 'py-1 min-h-[30px]' : 'py-1.5 min-h-[34px]'
                        } ${
                          crosshairConfig.centerDot
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-zinc-900/70 border-zinc-700 text-zinc-400'
                        }`}
                      >
                        {tr.settings.crosshairCenterDot}:{' '}
                        {crosshairConfig.centerDot ? tr.settings.on : tr.settings.off}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* CONTROLS TAB */}
            {activeTab === 'controls' && (
              <div
                data-testid="settings-panel-controls"
                className={`grid grid-cols-1 lg:grid-cols-2 ${isCompact ? 'gap-2.5' : 'gap-4'}`}
              >
                <div className={isCompact ? 'space-y-2.5' : 'space-y-4'}>
                  {/* Camera Sensitivity */}
                  <div
                    className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                      isCompact ? 'p-2.5' : 'p-4'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between font-mono-hud ${
                        isCompact ? 'text-[11px] mb-1.5' : 'text-xs mb-2'
                      }`}
                    >
                      <label htmlFor="settings-sens-slider" className="text-zinc-300 uppercase">
                        {tr.settings.cameraSensitivity}
                      </label>
                      <span className="text-amber-400 font-semibold tabular-nums">
                        {cameraSensitivity.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      id="settings-sens-slider"
                      data-testid="settings-sens-slider"
                      type="range"
                      min={CAMERA_SENS_MIN}
                      max={CAMERA_SENS_MAX}
                      step={0.05}
                      value={cameraSensitivity}
                      onChange={(e) => onChangeCameraSensitivity(Number(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-mono-hud text-zinc-400 mt-1">
                      <span>{CAMERA_SENS_MIN.toFixed(1)}x {tr.settings.slow}</span>
                      <span>1.00x {tr.settings.defaultSens}</span>
                      <span>{CAMERA_SENS_MAX.toFixed(1)}x {tr.settings.fast}</span>
                    </div>
                  </div>

                  {/* Aim Acceleration */}
                  <div
                    className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                      isCompact ? 'p-2.5' : 'p-4'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between font-mono-hud ${
                        isCompact ? 'text-[11px] mb-1.5' : 'text-xs mb-2'
                      }`}
                    >
                      <label htmlFor="settings-accel-slider" className="text-zinc-300 uppercase">
                        {tr.settings.aimAcceleration}
                      </label>
                      <span className="text-amber-400 font-semibold tabular-nums">
                        {aimAcceleration.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      id="settings-accel-slider"
                      data-testid="settings-accel-slider"
                      type="range"
                      min={AIM_ACCEL_MIN}
                      max={AIM_ACCEL_MAX}
                      step={0.05}
                      value={aimAcceleration}
                      onChange={(e) => onChangeAimAcceleration(Number(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-mono-hud text-zinc-400 mt-1">
                      <span>0.00x {tr.settings.linear}</span>
                      <span>0.65x {tr.settings.precision}</span>
                      <span>{AIM_ACCEL_MAX.toFixed(1)}x {tr.settings.flick}</span>
                    </div>
                  </div>

                  {/* Aim (ADS) & Ctrl / Crouch Hold-or-Toggle */}
                  <div
                    className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                      isCompact ? 'p-2.5 space-y-2' : 'p-4 space-y-3'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono-hud text-zinc-200 uppercase ${
                          isCompact ? 'text-[11px]' : 'text-xs'
                        }`}
                      >
                        {tr.settings.aimMode}
                      </span>
                      <div className="grid grid-cols-2 gap-1 bg-zinc-900/80 p-0.5 rounded border border-zinc-700/80">
                        <button
                          type="button"
                          data-testid="settings-ads-hold"
                          aria-pressed={adsInputMode === 'hold'}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeAdsInputMode('hold');
                          }}
                          className={`ui-press-tween rounded font-mono-hud font-semibold uppercase transition-colors cursor-pointer ${
                            isCompact
                              ? 'px-2.5 py-1 min-h-[28px] text-[10px]'
                              : 'px-3 py-1.5 min-h-[34px] text-[11px]'
                          } ${
                            adsInputMode === 'hold'
                              ? 'bg-amber-500 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {tr.settings.hold}
                        </button>
                        <button
                          type="button"
                          data-testid="settings-ads-toggle"
                          aria-pressed={adsInputMode === 'toggle'}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeAdsInputMode('toggle');
                          }}
                          className={`ui-press-tween rounded font-mono-hud font-semibold uppercase transition-colors cursor-pointer ${
                            isCompact
                              ? 'px-2.5 py-1 min-h-[28px] text-[10px]'
                              : 'px-3 py-1.5 min-h-[34px] text-[11px]'
                          } ${
                            adsInputMode === 'toggle'
                              ? 'bg-amber-500 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {tr.settings.toggle}
                        </button>
                      </div>
                    </div>

                    <div
                      className={`flex items-center justify-between gap-2 border-t border-zinc-800/80 ${
                        isCompact ? 'pt-2' : 'pt-2.5'
                      }`}
                    >
                      <span
                        className={`font-mono-hud text-zinc-200 uppercase ${
                          isCompact ? 'text-[11px]' : 'text-xs'
                        }`}
                      >
                        {tr.settings.crouchMode}
                      </span>
                      <div className="grid grid-cols-2 gap-1 bg-zinc-900/80 p-0.5 rounded border border-zinc-700/80">
                        <button
                          type="button"
                          data-testid="settings-crouch-hold"
                          aria-pressed={crouchInputMode === 'hold'}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeCrouchInputMode('hold');
                          }}
                          className={`ui-press-tween rounded font-mono-hud font-semibold uppercase transition-colors cursor-pointer ${
                            isCompact
                              ? 'px-2.5 py-1 min-h-[28px] text-[10px]'
                              : 'px-3 py-1.5 min-h-[34px] text-[11px]'
                          } ${
                            crouchInputMode === 'hold'
                              ? 'bg-amber-500 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {tr.settings.hold}
                        </button>
                        <button
                          type="button"
                          data-testid="settings-crouch-toggle"
                          aria-pressed={crouchInputMode === 'toggle'}
                          onClick={() => {
                            soundEngine.playUiSelect();
                            onChangeCrouchInputMode('toggle');
                          }}
                          className={`ui-press-tween rounded font-mono-hud font-semibold uppercase transition-colors cursor-pointer ${
                            isCompact
                              ? 'px-2.5 py-1 min-h-[28px] text-[10px]'
                              : 'px-3 py-1.5 min-h-[34px] text-[11px]'
                          } ${
                            crouchInputMode === 'toggle'
                              ? 'bg-amber-500 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {tr.settings.toggle}
                        </button>
                      </div>
                    </div>

                    <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400 leading-snug pt-0.5">
                      {tr.settings.adsFireNote}
                    </div>
                  </div>
                </div>

                {/* Device-Aware Action: Edit Touch HUD Layout (Mobile) OR Edit Keybinds (Desktop) */}
                <div
                  className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                    isCompact ? 'p-2.5 space-y-2' : 'p-4 space-y-3'
                  }`}
                >
                  {touchEnabled ? (
                    <button
                      type="button"
                      data-testid="settings-customize-hud"
                      onClick={onOpenHudEditor}
                      className={`ui-press-tween w-full rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-display font-bold uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer ${
                        isCompact ? 'px-3 py-2 min-h-[40px] text-xs' : 'px-4 py-3.5 min-h-[52px] text-sm'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <SlidersHorizontal className={isCompact ? 'w-3.5 h-3.5 text-amber-400' : 'w-4 h-4 text-amber-400'} />
                        <span>{tr.settings.customizeHud}</span>
                      </span>
                      <span className="text-[10px] sm:text-[11px] font-mono-hud font-normal text-amber-300/85">
                        {tr.settings.layoutShare}
                      </span>
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          data-testid="settings-edit-keybinds"
                          onClick={() => setKeybindsExpanded((p) => !p)}
                          className={`ui-press-tween flex-1 rounded border border-amber-500/55 bg-amber-500/15 hover:bg-amber-500/24 text-amber-200 font-display font-bold uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer ${
                            isCompact ? 'px-3 py-2 min-h-[40px] text-xs' : 'px-4 py-3 min-h-[48px] text-sm'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Keyboard className="w-4 h-4 text-amber-400" />
                            <span>{tr.settings.editKeybinds}</span>
                          </span>
                          <span className="text-[11px] font-mono-hud text-amber-300/90">
                            {keybindsExpanded ? '▲' : '▼'}
                          </span>
                        </button>
                      </div>

                      <div className="text-[11px] font-mono-hud text-zinc-400">
                        {tr.settings.keybindsHint}
                      </div>

                      {(keybindsExpanded || listeningAction !== null) && (
                        <div data-testid="settings-keybinds-list" className="space-y-1.5 pt-1">
                          <div className="max-h-[300px] overflow-y-auto no-scrollbar pr-1 space-y-1.5">
                            {KEYBIND_ACTIONS.map((action) => {
                              const isListening = listeningAction === action;
                              return (
                                <div
                                  key={action}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-zinc-800 bg-zinc-900/65"
                                >
                                  <span className="text-xs text-zinc-200 truncate">
                                    {tr.settings.keyActions[action]}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      data-testid={`keybind-btn-${action}`}
                                      onClick={() =>
                                        setListeningAction(isListening ? null : action)
                                      }
                                      className={`ui-press-tween min-w-[88px] px-2.5 py-1.5 min-h-[34px] rounded border font-mono-hud text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                                        isListening
                                          ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                                          : 'border-zinc-700 bg-zinc-950/75 hover:border-zinc-500 text-zinc-200'
                                      }`}
                                    >
                                      {isListening
                                        ? tr.settings.pressAnyKey
                                        : formatKeyCodeLabel(keybinds[action])}
                                    </button>
                                    {isListening && (
                                      <button
                                        type="button"
                                        onClick={() => setListeningAction(null)}
                                        className="ui-press-tween px-2 py-1.5 min-h-[34px] rounded border border-zinc-700 bg-zinc-900 text-[10px] font-mono-hud text-zinc-300 cursor-pointer"
                                      >
                                        {tr.settings.cancel}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            data-testid="settings-reset-keybinds"
                            onClick={() => {
                              setListeningAction(null);
                              onChangeKeybinds(cloneDefaultKeybinds());
                            }}
                            className="ui-press-tween w-full py-2 min-h-[38px] rounded border border-zinc-700 bg-zinc-900/70 hover:bg-zinc-800 text-[11px] font-mono-hud uppercase tracking-wider text-zinc-300 transition-colors cursor-pointer"
                          >
                            {tr.settings.resetKeybinds}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* AUDIO TAB */}
            {activeTab === 'audio' && (
              <div
                data-testid="settings-panel-audio"
                className={`max-w-2xl mx-auto ${isCompact ? 'space-y-2.5' : 'space-y-4'}`}
              >
                {/* Master Mute Toggle */}
                <button
                  type="button"
                  data-testid="settings-mute-toggle"
                  onClick={() => {
                    if (muted) {
                      soundEngine.playUiSelect();
                    }
                    onToggleMute();
                  }}
                  className={`ui-press-tween w-full rounded-lg border font-medium flex items-center justify-between transition-colors cursor-pointer backdrop-blur-sm ${
                    isCompact ? 'px-3 py-2 min-h-[40px] text-xs' : 'px-4 py-3.5 min-h-[52px] text-sm'
                  } ${
                    !muted
                      ? 'bg-[#0b1017]/65 border-zinc-700/65 text-zinc-100'
                      : 'bg-red-500/18 border-red-500/60 text-red-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {muted ? (
                      <VolumeX className={isCompact ? 'w-3.5 h-3.5 text-red-400' : 'w-4 h-4 text-red-400'} />
                    ) : (
                      <Volume2 className={isCompact ? 'w-3.5 h-3.5 text-amber-400' : 'w-4 h-4 text-amber-400'} />
                    )}
                    <span>{tr.settings.combatAudio}</span>
                  </span>
                  <span className="font-mono-hud text-xs font-bold uppercase">
                    {muted ? tr.settings.muted : tr.settings.active}
                  </span>
                </button>

                {/* Volume Sliders */}
                <div
                  className={`bg-[#0b1017]/65 backdrop-blur-sm border border-zinc-700/55 rounded-lg ${
                    isCompact ? 'p-2.5 space-y-2.5' : 'p-4 space-y-4'
                  }`}
                >
                  <div>
                    <div
                      className={`flex items-center justify-between font-mono-hud ${
                        isCompact ? 'text-[11px] mb-1' : 'text-xs mb-2'
                      }`}
                    >
                      <label htmlFor="settings-master-vol" className="text-zinc-200 uppercase">
                        {tr.settings.masterVolume}
                      </label>
                      <span className="text-amber-400 font-semibold tabular-nums">
                        {Math.round(audioVolumes.master * 100)}%
                      </span>
                    </div>
                    <input
                      id="settings-master-vol"
                      data-testid="settings-master-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={audioVolumes.master}
                      onChange={(e) =>
                        onChangeAudioVolumes({ master: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                  <div className={`border-t border-zinc-800/80 ${isCompact ? 'pt-2' : 'pt-3'}`}>
                    <div
                      className={`flex items-center justify-between font-mono-hud ${
                        isCompact ? 'text-[11px] mb-1' : 'text-xs mb-2'
                      }`}
                    >
                      <label htmlFor="settings-music-vol" className="text-zinc-200 uppercase">
                        {tr.settings.musicVolume}
                      </label>
                      <span className="text-amber-400 font-semibold tabular-nums">
                        {Math.round(audioVolumes.music * 100)}%
                      </span>
                    </div>
                    <input
                      id="settings-music-vol"
                      data-testid="settings-music-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={audioVolumes.music}
                      onChange={(e) =>
                        onChangeAudioVolumes({ music: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                  <div className={`border-t border-zinc-800/80 ${isCompact ? 'pt-2' : 'pt-3'}`}>
                    <div
                      className={`flex items-center justify-between font-mono-hud ${
                        isCompact ? 'text-[11px] mb-1' : 'text-xs mb-2'
                      }`}
                    >
                      <label htmlFor="settings-sfx-vol" className="text-zinc-200 uppercase">
                        {tr.settings.sfxVolume}
                      </label>
                      <span className="text-amber-400 font-semibold tabular-nums">
                        {Math.round(audioVolumes.sfx * 100)}%
                      </span>
                    </div>
                    <input
                      id="settings-sfx-vol"
                      data-testid="settings-sfx-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={audioVolumes.sfx}
                      onChange={(e) =>
                        onChangeAudioVolumes({ sfx: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                  <div className={`border-t border-zinc-800/80 ${isCompact ? 'pt-2' : 'pt-3'}`}>
                    <div
                      className={`flex items-center justify-between font-mono-hud ${
                        isCompact ? 'text-[11px] mb-1' : 'text-xs mb-2'
                      }`}
                    >
                      <label htmlFor="settings-ambient-vol" className="text-zinc-200 uppercase">
                        {tr.settings.ambientVolume}
                      </label>
                      <span className="text-amber-400 font-semibold tabular-nums">
                        {Math.round(audioVolumes.ambient * 100)}%
                      </span>
                    </div>
                    <input
                      id="settings-ambient-vol"
                      data-testid="settings-ambient-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={audioVolumes.ambient}
                      onChange={(e) =>
                        onChangeAudioVolumes({ ambient: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
