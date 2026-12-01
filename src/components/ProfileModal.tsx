import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Crosshair, Shield, Target, Trophy, User, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations } from '../game/i18n';
import { computeWeaponStats } from '../game/rules';
import { LanguageCode, PlayerProfileStats, WeaponLoadout } from '../game/types';
import { easeInOutQuad, easeOutBack, easeOutCubic, tweenValues } from '../game/uiTween';
import { useLobbySidebarLayout } from '../hooks/useCompactViewport';
import { useFullViewportLock } from '../hooks/useFullViewportLock';

interface ProfileModalProps {
  lang: LanguageCode;
  profile: PlayerProfileStats;
  loadout: WeaponLoadout;
  bestScoreStandard: number;
  bestScoreEndless: number;
  bestScoreHunt: number;
  hasLobbySidebar?: boolean;
  compact?: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  lang,
  profile,
  loadout,
  bestScoreStandard,
  bestScoreEndless,
  bestScoreHunt,
  hasLobbySidebar = false,
  compact,
  onClose,
}) => {
  const tr = getTranslations(lang);
  const weaponStats = computeWeaponStats(loadout);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const closingRef = useRef(false);

  const sidebarLayout = useLobbySidebarLayout(false, compact);
  const isCompact = sidebarLayout.isCompact;

  useFullViewportLock(dialogRef);

  useLayoutEffect(() => {
    const dialogEl = dialogRef.current;
    const cardEl = cardRef.current;
    if (!dialogEl || !cardEl) return;

    dialogEl.style.opacity = '0';
    cardEl.style.transform = 'scale(0.96)';
    const handle = tweenValues({
      from: { opacity: 0, progress: 0 },
      to: { opacity: 1, progress: 1 },
      durationMs: 200,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!dialogRef.current || !cardRef.current) return;
        dialogRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.96 + 0.04 * easeOutBack(raw, 1.15);
        cardRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (dialogRef.current) dialogRef.current.style.opacity = '1';
        if (cardRef.current) cardRef.current.style.transform = '';
      },
    });
    return () => handle.cancel();
  }, []);

  const triggerAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    soundEngine.playUiPanelToggle(false);
    const dialogEl = dialogRef.current;
    const cardEl = cardRef.current;
    if (!dialogEl || !cardEl) {
      onClose();
      return;
    }
    tweenValues({
      from: { opacity: 1, scale: 1 },
      to: { opacity: 0, scale: 0.965 },
      durationMs: 145,
      easing: easeInOutQuad,
      onUpdate: ({ opacity, scale }) => {
        if (dialogRef.current) dialogRef.current.style.opacity = opacity.toFixed(3);
        if (cardRef.current) cardRef.current.style.transform = `scale(${scale.toFixed(4)})`;
      },
      onComplete: onClose,
    });
  }, [onClose]);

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

  const accuracyPct =
    profile.shotsFired > 0
      ? Math.min(100, Math.round((profile.shotsHit / profile.shotsFired) * 100))
      : 0;
  const topBestScore = Math.max(
    profile.bestScore,
    bestScoreStandard,
    bestScoreEndless,
    bestScoreHunt
  );

  const statItems = [
    {
      id: 'matches',
      label: tr.profile.matchesPlayed,
      value: String(profile.matchesPlayed),
      accent: 'text-zinc-100',
      Icon: Shield,
    },
    {
      id: 'victories',
      label: tr.profile.victories,
      value: String(profile.victories),
      accent: 'text-emerald-400',
      Icon: Trophy,
    },
    {
      id: 'eliminations',
      label: tr.profile.eliminations,
      value: String(profile.eliminations),
      accent: 'text-amber-300',
      Icon: Crosshair,
    },
    {
      id: 'headshots',
      label: tr.profile.headshots,
      value: String(profile.headshots),
      accent: 'text-amber-400',
      Icon: Target,
    },
    {
      id: 'accuracy',
      label: tr.profile.accuracy,
      value: `${accuracyPct}%`,
      accent: 'text-sky-300',
      Icon: Target,
    },
    {
      id: 'best-score',
      label: tr.profile.bestScore,
      value: String(topBestScore),
      accent: 'text-emerald-300',
      Icon: Award,
    },
  ];

  const modalContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={tr.profile.title}
      data-testid="profile-modal"
      style={
        hasLobbySidebar
          ? {
              paddingLeft: `calc(${sidebarLayout.contentPaddingLeftCss} + ${isCompact ? '8px' : '24px'})`,
            }
          : undefined
      }
      className={`fixed inset-0 z-[9996] flex items-center justify-center bg-[#06090e]/84 backdrop-blur-md overflow-hidden ${
        isCompact ? 'p-2' : 'p-6'
      }`}
    >
      <div
        ref={cardRef}
        className="w-full max-w-2xl max-h-full flex flex-col rounded-lg border border-zinc-800/90 bg-[#0b0f15]/95 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <header
          className={`shrink-0 flex items-center justify-between gap-2.5 border-b border-zinc-800/85 bg-[#080b10] ${
            isCompact ? 'px-3 py-2' : 'px-6 py-4'
          }`}
        >
          <div className="min-w-0">
            <div
              className={`font-mono-hud uppercase tracking-[0.16em] text-amber-400 ${
                isCompact ? 'text-[9px]' : 'text-[10px]'
              }`}
            >
              {tr.profile.operatorTag}
            </div>
            <h1
              className={`font-display font-bold uppercase tracking-wider text-zinc-50 truncate leading-tight ${
                isCompact ? 'text-base' : 'text-xl'
              }`}
            >
              {tr.profile.title}
            </h1>
            {!isCompact && (
              <p className="text-xs text-zinc-400 mt-0.5 truncate">{tr.profile.subtitle}</p>
            )}
          </div>

          <button
            type="button"
            data-testid="profile-close-btn"
            onClick={triggerAnimatedClose}
            aria-label={tr.profile.close}
            className={`ui-press-tween shrink-0 rounded border border-zinc-700/80 bg-[#101620] hover:bg-[#182130] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer ${
              isCompact ? 'w-8 h-8' : 'w-10 h-10'
            }`}
          >
            <X className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          </button>
        </header>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto no-scrollbar ${
            isCompact ? 'p-2.5 space-y-2' : 'p-6 space-y-5'
          }`}
        >
          {/* Operator Identity Card */}
          <div
            className={`rounded-md border border-zinc-800 bg-[#0f141d] flex flex-wrap items-center justify-between ${
              isCompact ? 'p-2.5 gap-2.5' : 'p-4 gap-4'
            }`}
          >
            <div className={`flex items-center min-w-0 ${isCompact ? 'gap-2.5' : 'gap-3.5'}`}>
              <div
                className={`rounded-md border border-amber-400/50 bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0 ${
                  isCompact ? 'w-9 h-9' : 'w-14 h-14'
                }`}
              >
                <User className={isCompact ? 'w-4 h-4' : 'w-7 h-7'} />
              </div>
              <div className="min-w-0">
                <div
                  data-testid="profile-player-name"
                  className={`font-display font-bold text-zinc-50 tracking-wide truncate leading-tight ${
                    isCompact ? 'text-base' : 'text-2xl'
                  }`}
                >
                  {profile.playerName}
                </div>
                <div
                  data-testid="profile-player-id"
                  className={`font-mono-hud text-amber-400/95 tracking-wider tabular-nums ${
                    isCompact ? 'text-[10px] mt-0' : 'text-xs mt-0.5'
                  }`}
                >
                  {tr.profile.idLabel}: {profile.playerId}
                </div>
              </div>
            </div>

            <div
              className={`text-left sm:text-right font-mono-hud text-zinc-400 ${
                isCompact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                {tr.matchSetup.activeLoadoutLabel}
              </div>
              <div className="text-amber-300 font-medium mt-0.5">{weaponStats.name}</div>
              <div className="text-[10px] text-zinc-400 tabular-nums">
                {weaponStats.caliber} · {weaponStats.soundDb} dB
              </div>
            </div>
          </div>

          {/* Combat Record Grid */}
          <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
            <div className="flex items-center justify-between px-0.5">
              <h2
                className={`font-mono-hud uppercase tracking-[0.15em] text-amber-400 font-semibold ${
                  isCompact ? 'text-[10px]' : 'text-[11px]'
                }`}
              >
                {tr.profile.combatRecord}
              </h2>
              <span
                className={`font-mono-hud text-zinc-400 tabular-nums ${
                  isCompact ? 'text-[10px]' : 'text-[11px]'
                }`}
              >
                {tr.profile.shotsFired}: {profile.shotsFired}
              </span>
            </div>

            <div
              className={
                isCompact
                  ? 'grid grid-cols-2 min-[460px]:grid-cols-3 gap-1.5'
                  : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
              }
            >
              {statItems.map(({ id, label, value, accent, Icon }) => (
                <div
                  key={id}
                  data-testid={`profile-stat-${id}`}
                  className={`rounded-md border border-zinc-800/90 bg-[#0d121a] flex flex-col justify-between ${
                    isCompact ? 'p-2 gap-1' : 'p-3 gap-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-zinc-400">
                    <span
                      className={`font-mono-hud uppercase tracking-wider truncate ${
                        isCompact ? 'text-[9px]' : 'text-[10px]'
                      }`}
                    >
                      {label}
                    </span>
                    <Icon
                      className={`${
                        isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                      } text-zinc-500 shrink-0`}
                    />
                  </div>
                  <div
                    className={`font-display font-bold tabular-nums leading-none ${
                      isCompact ? 'text-base' : 'text-2xl'
                    } ${accent}`}
                  >
                    {value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer
          className={`shrink-0 border-t border-zinc-800/85 bg-[#080b10] flex justify-end ${
            isCompact ? 'px-3 py-2' : 'px-6 py-3'
          }`}
        >
          <button
            type="button"
            onClick={triggerAnimatedClose}
            className={`ui-press-tween rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold uppercase tracking-wider cursor-pointer ${
              isCompact ? 'px-3.5 py-1.5 min-h-[34px] text-[11px]' : 'px-5 py-2.5 min-h-[44px] text-sm'
            }`}
          >
            {tr.profile.close}
          </button>
        </footer>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
