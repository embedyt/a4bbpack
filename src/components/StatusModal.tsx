import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations } from '../game/i18n';
import { EndRunSummary, GameState, LanguageCode } from '../game/types';

interface StatusModalProps {
  lang: LanguageCode;
  mode: Extract<GameState, 'paused' | 'gameover'>;
  summary: EndRunSummary | null;
  onResume: () => void;
  onRestart: () => void;
  onOpenArmory: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  lang,
  mode,
  summary,
  onResume,
  onRestart,
  onOpenArmory,
  onOpenSettings,
  onTitle,
}) => {
  const tr = getTranslations(lang);

  if (mode === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06080c]/75 overflow-y-auto">
        <div
          role="dialog"
          aria-label={tr.status.pausedTitle}
          className="w-full max-w-sm bg-[#0f141c] border border-zinc-700/80 rounded-lg p-5 sm:p-6 shadow-2xl my-auto"
        >
          <div className="text-xs font-mono-hud text-amber-400 uppercase tracking-wider mb-1">
            {tr.status.pausedSub}
          </div>
          <h2 className="font-display font-bold text-2xl text-zinc-100 uppercase tracking-wide mb-5">
            {tr.status.pausedTitle}
          </h2>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSelect();
                onResume();
              }}
              className="w-full py-3 min-h-[46px] bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-sm uppercase tracking-wider rounded transition-colors cursor-pointer"
            >
              {tr.status.resume}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiPanelToggle(true);
                onOpenArmory();
              }}
              className="w-full py-2.5 min-h-[44px] bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-sm rounded transition-colors cursor-pointer"
            >
              {tr.status.customizeLoadout}
            </button>
            <button
              type="button"
              data-testid="pause-settings-btn"
              onClick={() => {
                soundEngine.playUiPanelToggle(true);
                onOpenSettings();
              }}
              className="w-full py-2.5 min-h-[44px] bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-sm rounded flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <span>{tr.status.settings}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiPlayConfirm();
                onRestart();
              }}
              className="w-full py-2.5 min-h-[44px] bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-sm rounded transition-colors cursor-pointer"
            >
              {tr.status.restart}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSelect();
                onTitle();
              }}
              className="w-full py-2.5 min-h-[44px] bg-transparent hover:bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 font-medium text-sm rounded transition-colors cursor-pointer"
            >
              {tr.status.exitBriefing}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const victory = summary?.victory ?? false;
  const isEndless = summary?.gameMode === 'endless';
  const isTargetHunt = summary?.gameMode === 'target_hunt';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06080c]/92 overflow-y-auto">
      <div
        role="dialog"
        aria-label={victory ? tr.status.victorySub : tr.status.defeatSub}
        className="w-full max-w-md bg-[#0f141c] border border-zinc-700/80 rounded-lg p-6 shadow-2xl my-auto"
      >
        <div
          className={`text-xs font-mono-hud uppercase tracking-wider mb-1 ${
            victory ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {isEndless
            ? tr.status.endlessSub
            : victory
              ? isTargetHunt
                ? tr.status.huntVictorySub
                : tr.status.victorySub
              : tr.status.defeatSub}
        </div>
        <h2 className="font-display font-bold text-2xl sm:text-3xl text-zinc-100 uppercase tracking-wide mb-5">
          {isEndless
            ? tr.status.endlessTitle
            : victory
              ? isTargetHunt
                ? tr.status.huntVictoryTitle
                : tr.status.victoryTitle
              : tr.status.defeatTitle}
        </h2>

        {summary && (
          <div className="grid grid-cols-2 gap-3 mb-6">
            {isEndless ? (
              <>
                <MetricTile
                  label={tr.status.sectorsCleared}
                  value={`${summary.wavesCleared}`}
                  highlight
                />
                <MetricTile
                  label={tr.status.sectorReached}
                  value={`${tr.status.sectorLabel} ${summary.waveReached}`}
                />
                <MetricTile
                  label={tr.status.hostilesNeutralized}
                  value={`${summary.hostilesNeutralized}`}
                />
                <MetricTile label={tr.status.accuracy} value={`${summary.accuracyPct}%`} />
              </>
            ) : isTargetHunt ? (
              <>
                <MetricTile
                  label={tr.status.priorityTargetsEliminated}
                  value={`${summary.priorityTargetsEliminated ?? 0}/${summary.priorityTargetsTotal ?? 5}`}
                  highlight
                />
                <MetricTile
                  label={tr.status.hostilesNeutralized}
                  value={`${summary.hostilesNeutralized}/${summary.hostilesTotal}`}
                />
                <MetricTile label={tr.status.accuracy} value={`${summary.accuracyPct}%`} />
                <MetricTile label={tr.status.operationTime} value={`${summary.timeSec}s`} />
              </>
            ) : (
              <>
                <MetricTile
                  label={tr.status.hostilesNeutralized}
                  value={`${summary.hostilesNeutralized}/${summary.hostilesTotal}`}
                />
                <MetricTile label={tr.status.headshots} value={`${summary.headshots}`} />
                <MetricTile label={tr.status.accuracy} value={`${summary.accuracyPct}%`} />
                <MetricTile label={tr.status.operationTime} value={`${summary.timeSec}s`} />
              </>
            )}
            <MetricTile
              label={
                isEndless
                  ? tr.status.endlessScore
                  : isTargetHunt
                    ? tr.status.huntScore
                    : tr.status.missionScore
              }
              value={`${summary.score}`}
              highlight
            />
            <MetricTile
              label={
                isEndless
                  ? tr.status.endlessBest
                  : isTargetHunt
                    ? tr.status.huntBest
                    : tr.status.bestScore
              }
              value={`${summary.bestScore}`}
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={() => {
              soundEngine.playUiPlayConfirm();
              onRestart();
            }}
            className="flex-1 py-3 min-h-[46px] bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-sm uppercase tracking-wider rounded transition-colors cursor-pointer"
          >
            {victory ? tr.status.redeploy : tr.status.retry}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onTitle();
            }}
            className="px-5 py-3 min-h-[46px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-sm rounded transition-colors cursor-pointer"
          >
            {tr.status.briefing}
          </button>
        </div>
      </div>
    </div>
  );
};

const MetricTile: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight,
}) => (
  <div className="bg-[#151c26] border border-zinc-800 rounded p-3">
    <div className="text-[11px] font-mono-hud text-zinc-400 uppercase">{label}</div>
    <div
      className={`font-display font-bold text-xl tabular-nums mt-0.5 ${
        highlight ? 'text-amber-400' : 'text-zinc-100'
      }`}
    >
      {value}
    </div>
  </div>
);
