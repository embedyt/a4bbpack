import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { getTranslations } from '../game/i18n';
import { LanguageCode, MatchSetupConfig } from '../game/types';
import { easeOutCubic, tweenValue } from '../game/uiTween';
import { useFullViewportLock } from '../hooks/useFullViewportLock';

interface MatchLaunchLoaderProps {
  lang: LanguageCode;
  setup: MatchSetupConfig;
  phase: 'entering' | 'exiting';
  onExited: () => void;
}

export const MatchLaunchLoader: React.FC<MatchLaunchLoaderProps> = ({
  lang,
  setup,
  phase,
  onExited,
}) => {
  const tr = getTranslations(lang);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const exitedRef = useRef(false);

  useFullViewportLock(rootRef);

  const modeTitle =
    setup.mode === 'endless'
      ? tr.title.modeEndless
      : setup.mode === 'target_hunt'
        ? tr.title.modeTargetHunt
        : setup.mode === 'sandbox'
          ? tr.title.modeSandbox
          : tr.title.modeStandard;

  const mapName =
    setup.map === 'street' ? tr.matchSetup.mapStreetName : tr.matchSetup.mapCompoundName;

  // Smooth fade-in on mount
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    el.style.opacity = '0';
    const handle = tweenValue({
      from: 0,
      to: 1,
      durationMs: 220,
      easing: easeOutCubic,
      onUpdate: (v) => {
        if (rootRef.current) rootRef.current.style.opacity = v.toFixed(3);
      },
      onComplete: () => {
        if (rootRef.current) rootRef.current.style.opacity = '1';
      },
    });
    return () => handle.cancel();
  }, []);

  // Smooth fade-out once match launch wait & scene reset finish
  useEffect(() => {
    if (phase !== 'exiting' || exitedRef.current) return;
    exitedRef.current = true;
    const el = rootRef.current;
    if (!el) {
      onExited();
      return;
    }
    const startOpacity = parseFloat(el.style.opacity || '1') || 1;
    const handle = tweenValue({
      from: startOpacity,
      to: 0,
      durationMs: 240,
      easing: easeOutCubic,
      onUpdate: (v) => {
        if (rootRef.current) rootRef.current.style.opacity = v.toFixed(3);
      },
      onComplete: onExited,
    });
    return () => handle.cancel();
  }, [phase, onExited]);

  const loaderContent = (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      aria-label={`${tr.loader.matchLoading} · ${modeTitle} · ${mapName}`}
      data-testid="match-launch-loader"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        backgroundColor: '#07090c',
      }}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center select-none pointer-events-auto overflow-hidden"
    >
      <style>{`
        @keyframes rainmark-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Exact RainmarkLoader spinner geometry & animation */}
      <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div
          data-testid="match-launch-spinner"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: '20px',
              height: '20px',
              borderRadius: '9999px',
              border: '2px solid rgba(255, 255, 255, 0.16)',
              borderTopColor: '#4ade80',
              animation: 'rainmark-spin 0.78s linear infinite',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              color: '#a1a8b3',
              fontFamily:
                'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
            }}
          >
            {tr.loader.matchLoading}
          </span>
        </div>

        {/* Minimal Tactical Context Beneath Spinner */}
        <div
          data-testid="match-launch-context"
          className="font-mono-hud text-[11px] text-zinc-400 tracking-wider uppercase flex items-center gap-2"
        >
          <span className="text-zinc-200">{modeTitle}</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span className="text-amber-300/90">{mapName}</span>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(loaderContent, document.body);
  }
  return loaderContent;
};
