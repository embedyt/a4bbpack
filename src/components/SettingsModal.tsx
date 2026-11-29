import React from 'react';
import { Globe, SlidersHorizontal, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES, getTranslations } from '../game/i18n';
import {
  AIM_ACCEL_MAX,
  AIM_ACCEL_MIN,
  APP_VERSION,
  CAMERA_SENS_MAX,
  CAMERA_SENS_MIN,
} from '../game/rules';
import { GraphicsPreset, LanguageCode } from '../game/types';

interface SettingsModalProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  cameraSensitivity: number;
  onChangeCameraSensitivity: (sens: number) => void;
  aimAcceleration: number;
  onChangeAimAcceleration: (accel: number) => void;
  hudVisible: boolean;
  onToggleHudVisible: () => void;
  onOpenHudEditor: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  rightFireZoneEnabled: boolean;
  onToggleRightFireZone: () => void;
  muted: boolean;
  onToggleMute: () => void;
  graphicsPreset: GraphicsPreset;
  onChangeGraphics: (preset: GraphicsPreset) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  lang,
  onChangeLang,
  cameraSensitivity,
  onChangeCameraSensitivity,
  aimAcceleration,
  onChangeAimAcceleration,
  hudVisible,
  onToggleHudVisible,
  onOpenHudEditor,
  touchEnabled,
  onToggleTouch,
  rightFireZoneEnabled,
  onToggleRightFireZone,
  muted,
  onToggleMute,
  graphicsPreset,
  onChangeGraphics,
  onClose,
}) => {
  const tr = getTranslations(lang);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#06080c]/82 overflow-y-auto">
      <div
        role="dialog"
        aria-label={tr.settings.title}
        className="w-full max-w-md bg-[#0f141c] border border-zinc-700/80 rounded-lg shadow-2xl my-auto overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono-hud text-amber-400 uppercase tracking-wider">
              <span>{tr.settings.configTag}</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span
                data-testid="settings-version-badge"
                className="text-zinc-400 normal-case tracking-normal"
              >
                {APP_VERSION}
              </span>
            </div>
            <h2 className="font-display font-bold text-xl text-zinc-100 uppercase tracking-wide">
              {tr.settings.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr.settings.done}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          {/* 5-Language Interface Selector */}
          <div className="bg-[#141a24] border border-zinc-800 rounded p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-mono-hud text-zinc-300 uppercase mb-2.5">
              <Globe className="w-3.5 h-3.5 text-amber-400" />
              <span>{tr.settings.language}</span>
            </div>
            <div
              role="group"
              aria-label={tr.settings.language}
              data-testid="settings-language-selector"
              className="grid grid-cols-5 gap-1.5"
            >
              {SUPPORTED_LANGUAGES.map((item) => {
                const active = lang === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    data-testid={`settings-lang-${item.code}`}
                    aria-pressed={active}
                    onClick={() => onChangeLang(item.code)}
                    className={`px-1.5 py-2 min-h-[42px] rounded border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-zinc-900 border-zinc-700/80 text-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    <div className="font-mono-hud text-[11px] font-bold">{item.shortLabel}</div>
                    <div className="text-[9px] text-zinc-400 truncate mt-0.5">{item.nativeName}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Sensitivity */}
          <div className="bg-[#141a24] border border-zinc-800 rounded p-3.5">
            <div className="flex items-center justify-between text-xs font-mono-hud mb-2">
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
            <div className="flex justify-between text-[10px] font-mono-hud text-zinc-500 mt-1">
              <span>{CAMERA_SENS_MIN.toFixed(1)}x {tr.settings.slow}</span>
              <span>1.00x {tr.settings.defaultSens}</span>
              <span>{CAMERA_SENS_MAX.toFixed(1)}x {tr.settings.fast}</span>
            </div>
          </div>

          {/* Aim Acceleration */}
          <div className="bg-[#141a24] border border-zinc-800 rounded p-3.5">
            <div className="flex items-center justify-between text-xs font-mono-hud mb-2">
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
            <div className="flex justify-between text-[10px] font-mono-hud text-zinc-500 mt-1">
              <span>0.00x {tr.settings.linear}</span>
              <span>0.65x {tr.settings.precision}</span>
              <span>{AIM_ACCEL_MAX.toFixed(1)}x {tr.settings.flick}</span>
            </div>
          </div>

          {/* Customize HUD Layout Button */}
          <button
            type="button"
            data-testid="settings-customize-hud"
            onClick={onOpenHudEditor}
            className="w-full px-3.5 py-3 min-h-[46px] rounded border border-amber-500/55 bg-amber-500/12 hover:bg-amber-500/20 text-amber-200 text-sm font-display font-bold uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <span>{tr.settings.customizeHud}</span>
            </span>
            <span className="text-[11px] font-mono-hud font-normal text-amber-300/80">
              {tr.settings.layoutShare}
            </span>
          </button>

          {/* HUD Visibility Toggle */}
          <button
            type="button"
            data-testid="settings-hud-toggle"
            onClick={onToggleHudVisible}
            className={`w-full px-3.5 py-3 min-h-[46px] rounded border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
              hudVisible
                ? 'bg-emerald-500/12 border-emerald-500/50 text-emerald-200'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300'
            }`}
          >
            <div className="text-left">
              <div>{tr.settings.hudOverlays}</div>
              <div className="text-[11px] font-mono-hud text-zinc-400">
                {tr.settings.hudOverlaysHint}
              </div>
            </div>
            <span className="font-mono-hud text-xs font-bold uppercase">
              {hudVisible ? tr.settings.visible : tr.settings.hidden}
            </span>
          </button>

          {/* Touch Controls & Fire Zone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="settings-touch-toggle"
              onClick={onToggleTouch}
              className={`px-3.5 py-2.5 min-h-[46px] rounded border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                touchEnabled
                  ? 'bg-sky-500/15 border-sky-500/55 text-sky-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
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
              onClick={onToggleRightFireZone}
              className={`px-3.5 py-2.5 min-h-[46px] rounded border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                rightFireZoneEnabled
                  ? 'bg-amber-500/15 border-amber-500/55 text-amber-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              <span>{tr.settings.topLeftFire}</span>
              <span className="font-mono-hud text-xs font-bold">
                {rightFireZoneEnabled ? tr.settings.on : tr.settings.off}
              </span>
            </button>
          </div>

          {/* Audio Mute */}
          <button
            type="button"
            data-testid="settings-mute-toggle"
            onClick={onToggleMute}
            className={`w-full px-3.5 py-2.5 min-h-[46px] rounded border text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
              !muted
                ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                : 'bg-red-500/15 border-red-500/55 text-red-200'
            }`}
          >
            <span>{tr.settings.combatAudio}</span>
            <span className="font-mono-hud text-xs font-bold uppercase">
              {muted ? tr.settings.muted : tr.settings.active}
            </span>
          </button>

          {/* Device Graphics */}
          <div>
            <label
              htmlFor="settings-gfx-select"
              className="block text-xs font-mono-hud text-zinc-400 uppercase mb-1.5"
            >
              {tr.settings.graphicsLabel}
            </label>
            <select
              id="settings-gfx-select"
              data-testid="settings-gfx-select"
              value={graphicsPreset}
              onChange={(e) => onChangeGraphics(e.target.value as GraphicsPreset)}
              className="w-full px-3 py-2.5 min-h-[44px] text-sm bg-zinc-900 text-zinc-100 border border-zinc-700 rounded focus:outline-none focus:border-amber-500"
            >
              <option value="auto">{tr.settings.gfxAuto}</option>
              <option value="eco">{tr.settings.gfxEco}</option>
              <option value="balanced">{tr.settings.gfxBalanced}</option>
              <option value="ultra">{tr.settings.gfxUltra}</option>
            </select>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-[#0b0f16]">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 min-h-[44px] bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-sm uppercase tracking-wider rounded transition-colors cursor-pointer"
          >
            {tr.settings.done}
          </button>
        </div>
      </div>
    </div>
  );
};

