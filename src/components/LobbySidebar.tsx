import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Play, SlidersHorizontal, User, Wrench } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations } from '../game/i18n';
import { LanguageCode } from '../game/types';
import { easeOutCubic, tweenValue } from '../game/uiTween';
import { useLobbySidebarLayout } from '../hooks/useCompactViewport';
import { useFullViewportLock } from '../hooks/useFullViewportLock';

export type LobbyNavTab = 'play' | 'inventory' | 'profile' | 'settings';

interface LobbySidebarProps {
  lang: LanguageCode;
  activeTab: LobbyNavTab;
  compact?: boolean;
  touchEnabled?: boolean;
  onSelectTab: (tab: LobbyNavTab) => void;
}

export const LobbySidebar: React.FC<LobbySidebarProps> = ({
  lang,
  activeTab,
  compact,
  touchEnabled = false,
  onSelectTab,
}) => {
  const tr = getTranslations(lang);
  const sidebarLayout = useLobbySidebarLayout(touchEnabled, compact);
  const isCompact = sidebarLayout.isCompact;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useFullViewportLock(rootRef);

  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    navEl.style.opacity = '0';
    navEl.style.transform = 'translateX(-12px)';
    const handle = tweenValue({
      from: 0,
      to: 1,
      durationMs: 180,
      easing: easeOutCubic,
      onUpdate: (v) => {
        if (!navRef.current) return;
        navRef.current.style.opacity = v.toFixed(3);
        navRef.current.style.transform = `translateX(${((1 - v) * -12).toFixed(2)}px)`;
      },
      onComplete: () => {
        if (!navRef.current) return;
        navRef.current.style.opacity = '1';
        navRef.current.style.transform = '';
      },
    });
    return () => handle.cancel();
  }, []);

  const items: Array<{
    id: LobbyNavTab;
    testId: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'play', testId: 'sidebar-play', label: tr.sidebar.play, Icon: Play },
    { id: 'inventory', testId: 'sidebar-inventory', label: tr.sidebar.inventory, Icon: Wrench },
    { id: 'profile', testId: 'sidebar-profile', label: tr.sidebar.profile, Icon: User },
    { id: 'settings', testId: 'sidebar-settings', label: tr.sidebar.settings, Icon: SlidersHorizontal },
  ];

  const sidebarOverlay = (
    <div
      ref={rootRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9998,
        pointerEvents: 'none',
      }}
      className="fixed inset-0 z-[9998] pointer-events-none flex items-stretch"
    >
      <nav
        ref={navRef}
        data-testid="sidebar-nav"
        aria-label="Lobby Navigation"
        style={{
          width: sidebarLayout.railTotalWidthCss,
        }}
        className={`pointer-events-auto shrink-0 h-full border-r border-zinc-800/85 bg-[#070a10]/94 backdrop-blur-md flex flex-col items-stretch justify-between transition-[width] duration-200 ease-out ${
          isCompact ? 'py-2' : 'py-5'
        }`}
      >
        {/* Top AXON Tactical Mark (shifted clear of left safe-area/cutout) */}
        <div
          style={{ paddingLeft: sidebarLayout.railLeftOffsetCss }}
          className={`w-full flex justify-center shrink-0 ${isCompact ? 'pr-1.5' : 'pr-2'}`}
        >
          <div
            aria-hidden="true"
            className={`rounded border border-amber-400/50 bg-amber-500/12 flex items-center justify-center shrink-0 ${
              isCompact ? 'w-7 h-7' : 'w-10 h-10'
            }`}
          >
            <span
              className={`font-display font-bold tracking-wider text-amber-300 leading-none ${
                isCompact ? 'text-[10px]' : 'text-sm'
              }`}
            >
              A4
            </span>
          </div>
        </div>

        {/* Vertical Navigation Buttons (backgrounds flush to left screen edge, icons offset rightward) */}
        <div
          className={`w-full flex flex-col items-stretch my-auto ${
            isCompact ? 'pr-1.5 gap-1.5' : 'pr-2 gap-2.5'
          }`}
        >
          {items.map(({ id, testId, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={testId}
                aria-label={label}
                title={label}
                aria-current={active ? 'page' : undefined}
                style={{ paddingLeft: sidebarLayout.railLeftOffsetCss }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  soundEngine.playUiTabSwitch();
                  onSelectTab(id);
                }}
                className={`ui-press-tween relative w-full rounded-l-none rounded-r-md border border-l-0 flex items-center justify-center cursor-pointer transition-colors ${
                  isCompact ? 'min-h-[42px]' : 'min-h-[52px]'
                } ${
                  active
                    ? 'bg-amber-500/18 border-amber-400/85 text-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.16)]'
                    : 'bg-[#0c1119]/85 hover:bg-[#141c28] border-zinc-800/80 hover:border-zinc-600 text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className={`absolute right-0.5 w-[2.5px] rounded-full bg-amber-400 transition-all duration-150 ease-out ${
                      isCompact ? 'top-1.5 bottom-1.5' : 'top-2 bottom-2'
                    }`}
                  />
                )}
                <Icon
                  className={`shrink-0 ${
                    isCompact ? 'w-4 h-4' : 'w-5 h-5'
                  } ${id === 'play' && active ? 'fill-amber-400/20' : ''}`}
                />
              </button>
            );
          })}
        </div>

        {/* Bottom balance spacer */}
        <div className={isCompact ? 'h-1' : 'h-4'} aria-hidden="true" />
      </nav>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(sidebarOverlay, document.body);
  }
  return sidebarOverlay;
};
