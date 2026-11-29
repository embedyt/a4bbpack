import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { getTranslations } from '../game/i18n';
import { APP_VERSION, computeWeaponStats } from '../game/rules';
import { GameMode, LanguageCode, WeaponLoadout } from '../game/types';

interface TitleScreenProps {
  lang: LanguageCode;
  onStart: () => void;
  onOpenArmory: () => void;
  onOpenSettings: () => void;
  loadout: WeaponLoadout;
  gameMode: GameMode;
  onChangeGameMode: (mode: GameMode) => void;
  bestScoreStandard: number;
  bestScoreEndless: number;
  bestScoreHunt: number;
  touchEnabled: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  onStart,
  onOpenArmory,
  onOpenSettings,
  loadout,
  gameMode,
  onChangeGameMode,
  bestScoreStandard,
  bestScoreEndless,
  bestScoreHunt,
  touchEnabled,
}) => {
  const tr = getTranslations(lang);
  const stats = computeWeaponStats(loadout);
  const activeBest =
    gameMode === 'endless'
      ? bestScoreEndless
      : gameMode === 'target_hunt'
        ? bestScoreHunt
        : gameMode === 'standard'
          ? bestScoreStandard
          : 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-10 overflow-y-auto">
      {/* Subtle left contrast scrim for legibility over live 3D compound tour */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,10,14,0.82) 0%, rgba(7,10,14,0.38) 46%, rgba(7,10,14,0.06) 100%)',
        }}
      />

      {/* Top Bodycam Stamp & Settings Entry */}
      <div className="relative z-10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 font-mono-hud text-[11px] sm:text-xs tracking-wider text-zinc-300 hud-text-shadow">
          <span className="inline-block w-2.5 h-2.5 bg-red-500 shrink-0" aria-hidden="true" />
          <span>AXON-4 BODYCAM</span>
          <span className="hidden sm:inline text-zinc-500">/</span>
          <span className="hidden sm:inline">{tr.title.unitLabel}</span>
          <span className="text-zinc-500" aria-hidden="true">·</span>
          <span
            data-testid="title-version-badge"
            className="text-amber-300/90 normal-case tracking-normal"
          >
            {APP_VERSION}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="briefing-settings-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="px-3.5 py-2 min-h-[42px] text-xs font-medium bg-[#12171f]/85 hover:bg-[#1a222d] text-zinc-200 border border-zinc-700/70 rounded flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span>{tr.title.settings}</span>
          </button>
        </div>
      </div>

      {/* Main Title Emblem & Briefing Controls */}
      <div className="relative z-10 max-w-xl my-auto py-2">
        {/* Custom Inline SVG Title Lockup */}
        <svg
          viewBox="0 0 460 112"
          className="w-full max-w-[300px] sm:max-w-[430px] h-auto mb-2.5 sm:mb-4"
          role="img"
          aria-label="AXON-4 Bodycam Breach"
        >
          <rect x="2" y="10" width="6" height="92" fill="#f59e0b" />
          <path d="M18 14 H36 V19 H23 V93 H36 V98 H18 Z" fill="#64748b" />
          <text
            x="40"
            y="60"
            fill="#f8fafc"
            fontFamily="Chakra Petch, sans-serif"
            fontSize="44"
            fontWeight="700"
            letterSpacing="3"
          >
            AXON-4
          </text>
          <text
            x="40"
            y="92"
            fill="#cbd5e1"
            fontFamily="Chakra Petch, sans-serif"
            fontSize="22"
            fontWeight="600"
            letterSpacing="6"
          >
            BODYCAM BREACH
          </text>
          <rect x="292" y="34" width="12" height="12" fill="#ef4444" />
          <text
            x="312"
            y="45"
            fill="#94a3b8"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="14"
            fontWeight="500"
          >
            REC 1080P
          </text>
        </svg>

        <p className="text-xs sm:text-sm text-zinc-300 max-w-md mb-3 sm:mb-4 leading-relaxed hud-text-shadow">
          {tr.title.subtitle}
        </p>

        {/* Active Loadout Summary Line */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono-hud text-zinc-400 mb-3 sm:mb-4">
          <span className="text-amber-400 font-medium">{stats.name}</span>
          <span aria-hidden="true">·</span>
          <span>{stats.caliber}</span>
          <span aria-hidden="true">·</span>
          <span>
            {stats.suppressed
              ? `${tr.title.suppressed} (${stats.soundDb} dB)`
              : `${tr.title.unsuppressed} (${stats.soundDb} dB)`}
          </span>
          {activeBest > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 tabular-nums">
                {gameMode === 'endless'
                  ? tr.title.endlessBest
                  : gameMode === 'target_hunt'
                    ? tr.title.huntBest
                    : tr.title.best}{' '}
                {activeBest}
              </span>
            </>
          )}
        </div>

        {/* Operation Mode Selector (Standard / Target Hunt / Endless / Sandbox) */}
        <div className="pointer-events-auto max-w-lg mb-4 sm:mb-5">
          <div
            role="radiogroup"
            aria-label="Operation Mode"
            className="grid grid-cols-2 gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              role="radio"
              aria-checked={gameMode === 'standard'}
              data-testid="mode-standard"
              onClick={() => onChangeGameMode('standard')}
              className={`px-2.5 sm:px-3 py-2.5 rounded border text-left transition-colors cursor-pointer ${
                gameMode === 'standard'
                  ? 'bg-amber-500/20 border-amber-400 text-zinc-100'
                  : 'bg-[#10161e]/90 hover:bg-[#17202b] border-zinc-700/80 text-zinc-400'
              }`}
            >
              <div className="font-display font-bold text-[11px] sm:text-sm uppercase tracking-wide text-zinc-100 leading-tight">
                {tr.title.modeStandard}
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400 mt-1">
                {tr.title.modeStandardSub}
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={gameMode === 'target_hunt'}
              data-testid="mode-target-hunt"
              onClick={() => onChangeGameMode('target_hunt')}
              className={`px-2.5 sm:px-3 py-2.5 rounded border text-left transition-colors cursor-pointer ${
                gameMode === 'target_hunt'
                  ? 'bg-amber-500/20 border-amber-400 text-zinc-100'
                  : 'bg-[#10161e]/90 hover:bg-[#17202b] border-zinc-700/80 text-zinc-400'
              }`}
            >
              <div className="font-display font-bold text-[11px] sm:text-sm uppercase tracking-wide text-zinc-100 leading-tight">
                {tr.title.modeTargetHunt}
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400 mt-1">
                {tr.title.modeTargetHuntSub}
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={gameMode === 'endless'}
              data-testid="mode-endless"
              onClick={() => onChangeGameMode('endless')}
              className={`px-2.5 sm:px-3 py-2.5 rounded border text-left transition-colors cursor-pointer ${
                gameMode === 'endless'
                  ? 'bg-amber-500/20 border-amber-400 text-zinc-100'
                  : 'bg-[#10161e]/90 hover:bg-[#17202b] border-zinc-700/80 text-zinc-400'
              }`}
            >
              <div className="font-display font-bold text-[11px] sm:text-sm uppercase tracking-wide text-zinc-100 leading-tight">
                {tr.title.modeEndless}
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400 mt-1">
                {tr.title.modeEndlessSub}
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={gameMode === 'sandbox'}
              data-testid="mode-sandbox"
              onClick={() => onChangeGameMode('sandbox')}
              className={`px-2.5 sm:px-3 py-2.5 rounded border text-left transition-colors cursor-pointer ${
                gameMode === 'sandbox'
                  ? 'bg-amber-500/20 border-amber-400 text-zinc-100'
                  : 'bg-[#10161e]/90 hover:bg-[#17202b] border-zinc-700/80 text-zinc-400'
              }`}
            >
              <div className="font-display font-bold text-[11px] sm:text-sm uppercase tracking-wide text-zinc-100 leading-tight">
                {tr.title.modeSandbox}
              </div>
              <div className="text-[10px] sm:text-[11px] font-mono-hud text-zinc-400 mt-1">
                {tr.title.modeSandboxSub}
              </div>
            </button>
          </div>
        </div>

        {/* Primary Action Cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-6 sm:px-7 py-3 min-h-[48px] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-zinc-950 font-display font-bold text-sm tracking-wider uppercase rounded transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {gameMode === 'sandbox'
              ? tr.title.deploySandbox
              : gameMode === 'target_hunt'
                ? tr.title.deployTargetHunt
                : gameMode === 'endless'
                  ? tr.title.deployEndless
                  : tr.title.deployStandard}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="px-5 py-3 min-h-[48px] bg-[#141a23]/95 hover:bg-[#1d2633] text-zinc-100 border border-zinc-600/80 font-display font-semibold text-sm tracking-wide uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tr.title.customizeWeapon}
          </button>
        </div>
      </div>

      {/* Single Flat Borderless Control Hint */}
      <div className="relative z-10 text-[11px] sm:text-xs font-mono-hud text-zinc-400 hud-text-shadow shrink-0 pt-2">
        {touchEnabled ? tr.title.hintTouch : tr.title.hintDesktop}
      </div>
    </div>
  );
};

