import React from 'react';
import { ChevronRight, Crosshair, User } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations } from '../game/i18n';
import { APP_VERSION, MATCH_MAP_ASSETS, computeWeaponStats } from '../game/rules';
import {
  LanguageCode,
  MatchSetupConfig,
  PlayerProfileStats,
  WeaponLoadout,
} from '../game/types';
import { MapPreviewThumbnail } from './MatchSetupModal';
import { MenuAudioVisualizer } from './MenuAudioVisualizer';
import { useLobbySidebarLayout } from '../hooks/useCompactViewport';

interface TitleScreenProps {
  lang: LanguageCode;
  matchSetup: MatchSetupConfig;
  profile: PlayerProfileStats;
  onOpenMatchSetup: () => void;
  onOpenProfile: () => void;
  loadout: WeaponLoadout;
  bestScoreStandard: number;
  bestScoreEndless: number;
  bestScoreHunt: number;
  touchEnabled: boolean;
  hasLobbySidebar?: boolean;
  musicEnabled?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  matchSetup,
  profile,
  onOpenMatchSetup,
  onOpenProfile,
  loadout,
  bestScoreStandard,
  bestScoreEndless,
  bestScoreHunt,
  touchEnabled,
  hasLobbySidebar = true,
  musicEnabled = true,
}) => {
  const tr = getTranslations(lang);
  const sidebarLayout = useLobbySidebarLayout(touchEnabled);
  const isCompact = sidebarLayout.isCompact;
  const stats = computeWeaponStats(loadout);
  const activeMode = matchSetup.mode;
  const activeBest =
    activeMode === 'endless'
      ? bestScoreEndless
      : activeMode === 'target_hunt'
        ? bestScoreHunt
        : activeMode === 'standard'
          ? bestScoreStandard
          : 0;

  const modeTitle =
    activeMode === 'endless'
      ? tr.title.modeEndless
      : activeMode === 'target_hunt'
        ? tr.title.modeTargetHunt
        : activeMode === 'sandbox'
          ? tr.title.modeSandbox
          : tr.title.modeStandard;

  const mapName =
    matchSetup.map === 'street' ? tr.matchSetup.mapStreetName : tr.matchSetup.mapCompoundName;
  const mapTag =
    matchSetup.map === 'street' ? tr.matchSetup.mapStreetTag : tr.matchSetup.mapCompoundTag;
  const mapDims = MATCH_MAP_ASSETS[matchSetup.map].gridDimensions;

  const difficultyLabel =
    matchSetup.difficulty === 'tactical'
      ? tr.matchSetup.diffTactical
      : matchSetup.difficulty === 'hardcore'
        ? tr.matchSetup.diffHardcore
        : tr.matchSetup.diffVeteran;

  const presenceLabel =
    activeMode === 'sandbox'
      ? matchSetup.sandboxBots
        ? tr.matchSetup.botsActive
        : tr.matchSetup.botsOff
      : matchSetup.enemyDensity === 'light'
        ? tr.matchSetup.densityLight
        : matchSetup.enemyDensity === 'heavy'
          ? tr.matchSetup.densityHeavy
          : tr.matchSetup.densityStandard;

  const supplyLabel =
    matchSetup.supplyMode === 'scarce'
      ? tr.matchSetup.supplyScarce
      : matchSetup.supplyMode === 'abundant'
        ? tr.matchSetup.supplyAbundant
        : tr.matchSetup.supplyStandard;

  return (
    <div
      style={hasLobbySidebar ? { paddingLeft: sidebarLayout.contentPaddingLeftCss } : undefined}
      className="fixed inset-0 z-20 pointer-events-none flex overflow-hidden"
    >
      {/* Left tactical contrast scrim preserving live 3D bodycam flyover on the right */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,10,16,0.9) 0%, rgba(7,12,20,0.48) 50%, rgba(6,10,16,0.06) 100%)',
        }}
      />

      {/* Main Lobby Content Column (Right Half Remains Open for 3D Flyover) */}
      <div
        className={`relative z-10 flex-1 min-w-0 flex flex-col justify-between overflow-y-auto overflow-x-hidden ${
          isCompact
            ? 'p-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))]'
            : 'p-7 lg:p-9 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-[max(0.85rem,env(safe-area-inset-top))]'
        }`}
      >
        {/* Top Bodycam Stamp & Quick Operator Chip */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex items-center gap-1.5 sm:gap-2.5 font-mono-hud text-[10px] sm:text-xs tracking-wider text-slate-300 hud-text-shadow truncate">
            <span className="inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 bg-red-500 shrink-0" aria-hidden="true" />
            <span className="truncate">AXON-4 BODYCAM</span>
            <span className="hidden sm:inline text-slate-500">/</span>
            <span className="hidden sm:inline">{tr.title.unitLabel}</span>
            <span className="text-slate-500 shrink-0" aria-hidden="true">·</span>
            <span
              data-testid="title-version-badge"
              className="text-amber-300/95 normal-case tracking-normal shrink-0"
            >
              {APP_VERSION}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="title-profile-chip"
              onClick={(e) => {
                e.currentTarget.blur();
                soundEngine.playUiPanelToggle(true);
                onOpenProfile();
              }}
              className="ui-press-tween hidden sm:flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded border border-zinc-700/75 hover:border-amber-400/55 bg-[#0e131b]/90 hover:bg-[#171f2b] text-zinc-200 text-xs font-mono-hud cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span>{profile.playerName}</span>
              <span className="text-zinc-500">·</span>
              <span className="text-amber-300 tabular-nums">
                {tr.profile.idLabel}: {profile.playerId}
              </span>
            </button>
          </div>
        </div>

        {/* Main Tactical Lobby Stack */}
        <div
          className={`w-full my-auto ${
            isCompact ? 'max-w-[430px] py-0.5' : 'max-w-[475px] py-2'
          }`}
        >
          {/* Custom Inline SVG Title Lockup */}
          <svg
            viewBox="0 0 460 112"
            className={`w-full h-auto ${
              isCompact ? 'max-w-[195px] mb-1' : 'max-w-[380px] mb-3'
            }`}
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

          <p className="text-[11px] sm:text-sm text-slate-300 max-w-md mb-2 sm:mb-3 [@media(max-height:520px)]:hidden leading-snug sm:leading-relaxed hud-text-shadow">
            {tr.title.subtitle}
          </p>

          {/* Active Loadout Summary Line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-mono-hud text-slate-400 mb-2 sm:mb-3.5 [@media(max-height:520px)]:mb-1.5">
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
                  {activeMode === 'endless'
                    ? tr.title.endlessBest
                    : activeMode === 'target_hunt'
                      ? tr.title.huntBest
                      : tr.title.best}{' '}
                  {activeBest}
                </span>
              </>
            )}
          </div>

          {/* Match Setup Selector Card (Opens Fullscreen Match Setup Screen) */}
          <div className={`pointer-events-auto ${isCompact ? 'mb-1.5' : 'mb-3.5'}`}>
            <button
              type="button"
              data-testid="match-setup-selector"
              onClick={(e) => {
                e.currentTarget.blur();
                soundEngine.playUiPanelToggle(true);
                onOpenMatchSetup();
              }}
              className={`ui-press-tween group w-full flex items-stretch rounded-md border border-zinc-700/85 hover:border-amber-400/75 bg-[#0a0e15]/92 hover:bg-[#121822]/95 text-left shadow-[0_8px_28px_rgba(2,6,14,0.48)] cursor-pointer ${
                isCompact ? 'gap-2 p-1.5' : 'gap-3 p-2.5'
              }`}
            >
              {/* Compact Map Preview Thumbnail */}
              <div
                className={`relative aspect-[16/9] self-center shrink-0 rounded overflow-hidden border border-zinc-700/75 ${
                  isCompact ? 'w-[74px]' : 'w-[114px]'
                }`}
              >
                <MapPreviewThumbnail
                  mapId={matchSetup.map}
                  alt={mapName}
                  compact
                  className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute bottom-1 left-1.5 font-mono-hud text-[9px] text-zinc-200 hud-text-shadow tabular-nums">
                  {mapDims}
                </span>
              </div>

              {/* Selected Mode, Map & Options Summary */}
              <div className="min-w-0 flex-1 flex flex-col justify-center py-0.5">
                <div className="flex items-center gap-1.5 text-[10px] font-mono-hud uppercase tracking-[0.14em] text-amber-400">
                  <span>{tr.title.matchSetupLabel}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="truncate text-zinc-400">{mapTag}</span>
                </div>

                <div className="flex items-baseline gap-1.5 mt-0.5 min-w-0">
                  <span
                    className={`font-display font-bold uppercase tracking-wide text-zinc-50 truncate ${
                      isCompact ? 'text-xs' : 'text-[15px]'
                    }`}
                  >
                    {modeTitle}
                  </span>
                  <span className="text-zinc-500 text-xs shrink-0" aria-hidden="true">—</span>
                  <span
                    className={`font-display font-semibold text-amber-300 truncate ${
                      isCompact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    {mapName}
                  </span>
                </div>

                <div
                  className={`font-mono-hud text-zinc-400 truncate tabular-nums ${
                    isCompact ? 'text-[10px] mt-0.5' : 'text-[11px] mt-1'
                  }`}
                >
                  {difficultyLabel} · {presenceLabel} · {supplyLabel}
                </div>
              </div>

              {/* Configure Affordance */}
              <div className="shrink-0 flex flex-col items-end justify-center gap-1 pl-1 pr-0.5">
                <div
                  className={`rounded border border-zinc-700/80 group-hover:border-amber-400/60 bg-[#0d121a] group-hover:bg-amber-500/15 flex items-center justify-center text-zinc-300 group-hover:text-amber-300 transition-colors ${
                    isCompact ? 'w-7 h-7' : 'w-8 h-8'
                  }`}
                >
                  <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
                {!isCompact && (
                  <span className="font-mono-hud text-[9px] uppercase tracking-wider text-zinc-500 group-hover:text-amber-300 transition-colors">
                    {tr.title.configureMatch}
                  </span>
                )}
              </div>
            </button>
          </div>

          {/* Primary Select Mode CTA (Armory lives in Inventory tab on left sidebar) */}
          <div className="pointer-events-auto flex items-stretch">
            <button
              type="button"
              data-start="true"
              data-testid="title-select-mode-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                soundEngine.playUiPanelToggle(true);
                onOpenMatchSetup();
              }}
              className={`ui-press-tween bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded flex items-center justify-center gap-2.5 shadow-[0_0_24px_rgba(245,158,11,0.24)] whitespace-nowrap shrink-0 cursor-pointer ${
                isCompact
                  ? 'w-full sm:w-auto sm:min-w-[220px] px-4 py-2 min-h-[42px]'
                  : 'w-auto min-w-[260px] px-6 py-3 min-h-[52px]'
              }`}
            >
              <Crosshair className="w-4 h-4 shrink-0 stroke-[2.4]" />
              <span className="flex flex-col items-start text-left min-w-0">
                <span
                  className={`font-display font-bold tracking-wider uppercase leading-tight ${
                    isCompact ? 'text-xs' : 'text-sm'
                  }`}
                >
                  {tr.title.selectMode}
                </span>
                <span
                  className={`font-mono-hud font-semibold text-zinc-900/80 truncate max-w-[200px] leading-tight ${
                    isCompact ? 'text-[9px]' : 'text-[10px]'
                  }`}
                >
                  {modeTitle} · {mapName}
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Control Hint + Bottom-Right Audio Visualizer */}
        <div className="flex items-end justify-between gap-3 shrink-0 pt-1">
          <div className="min-w-0 text-[10px] sm:text-xs font-mono-hud text-slate-400 hud-text-shadow leading-snug">
            {touchEnabled ? tr.title.hintTouch : tr.title.hintDesktop}
          </div>
          {musicEnabled && <MenuAudioVisualizer compact={isCompact} className="shrink-0" />}
        </div>
      </div>
    </div>
  );
};
