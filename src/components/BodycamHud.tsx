import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Eye,
  Flashlight,
  Monitor,
  MonitorOff,
  Pause,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getTranslations } from '../game/i18n';
import { CustomHudLayout, GameState, HudSnapshot, LanguageCode } from '../game/types';

interface BodycamHudProps {
  lang: LanguageCode;
  gameState: Extract<GameState, 'playing' | 'dying' | 'extracting'>;
  hud: HudSnapshot;
  hudLayout: CustomHudLayout;
  inertiaRefs: React.MutableRefObject<{
    topLeft: HTMLDivElement | null;
    bottomLeft: HTMLDivElement | null;
    topCenter?: HTMLDivElement | null;
    sandboxPanel?: HTMLDivElement | null;
  }>;
  hudVisible: boolean;
  onToggleHudVisible: () => void;
  onResetSandboxDummies?: () => void;
  muted: boolean;
  touchEnabled: boolean;
  rightFireZoneEnabled: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onToggleFlashlight: () => void;
  onToggleIr: () => void;
  onToggleTouch: () => void;
  onToggleRightFireZone: () => void;
  // Touch engine callbacks
  onTouchMove: (x: number, y: number, sprint: boolean) => void;
  onTouchLookDelta: (dx: number, dy: number) => void;
  onTouchFire: (held: boolean) => void;
  onTouchAds: (held: boolean) => void;
  onTouchCrouch: () => void;
  onTouchLean: (dir: -1 | 1) => void;
  onTouchReload: () => void;
  onTouchInspect: () => void;
}

export const BodycamHud: React.FC<BodycamHudProps> = ({
  lang,
  gameState,
  hud,
  hudLayout,
  inertiaRefs,
  hudVisible,
  onToggleHudVisible,
  onResetSandboxDummies,
  muted,
  touchEnabled,
  rightFireZoneEnabled,
  onToggleMute,
  onPause,
  onToggleFlashlight,
  onToggleIr,
  onToggleTouch,
  onToggleRightFireZone,
  onTouchMove,
  onTouchLookDelta,
  onTouchFire,
  onTouchAds,
  onTouchCrouch,
  onTouchLean,
  onTouchReload,
  onTouchInspect,
}) => {
  const tr = getTranslations(lang);
  const [clockText, setClockText] = useState(() => formatBodycamClock());
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0, active: false, sprint: false });
  const [adsToggled, setAdsToggled] = useState(false);
  const [zoneFiring, setZoneFiring] = useState(false);

  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookPrev = useRef({ x: 0, y: 0 });
  const fireZoneTouchId = useRef<number | null>(null);
  const fireButtonPointerId = useRef<number | null>(null);
  const zoneFireHeldRef = useRef(false);
  const buttonFireHeldRef = useRef(false);

  const syncCombinedFire = () => {
    onTouchFire(zoneFireHeldRef.current || buttonFireHeldRef.current);
  };

  // Clear active zone firing / button states if toggled off or leaving playing state
  useEffect(() => {
    if (!rightFireZoneEnabled || !touchEnabled || gameState !== 'playing') {
      fireZoneTouchId.current = null;
      if (zoneFireHeldRef.current) {
        zoneFireHeldRef.current = false;
        setZoneFiring(false);
      }
      if (gameState !== 'playing') {
        fireButtonPointerId.current = null;
        if (buttonFireHeldRef.current) {
          buttonFireHeldRef.current = false;
        }
        setAdsToggled(false);
      }
      syncCombinedFire();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rightFireZoneEnabled, touchEnabled, gameState]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(formatBodycamClock());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Left Thumb Virtual Joystick Handlers
  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joyTouchId.current = t.identifier;
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyFromTouch(t);
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoyFromTouch(t);
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setJoyKnob({ x: 0, y: 0, active: false, sprint: false });
        onTouchMove(0, 0, false);
        break;
      }
    }
  };

  const updateJoyFromTouch = (t: React.Touch) => {
    const maxR = 44;
    let dx = t.clientX - joyOrigin.current.x;
    let dy = t.clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const normX = dx / maxR;
    const normY = dy / maxR;
    const sprint = dist > maxR * 0.78 && normY < -0.35;
    setJoyKnob({ x: dx, y: dy, active: true, sprint });
    onTouchMove(normX, normY, sprint);
  };

  // Right Half Swipe-to-Look Zone (strictly look only — never fires)
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookPrev.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookPrev.current.x;
        const dy = t.clientY - lookPrev.current.y;
        lookPrev.current = { x: t.clientX, y: t.clientY };
        onTouchLookDelta(dx, dy);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  // Compact Top-Left Touch-and-Hold Fire Zone
  const handleFireZoneStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!rightFireZoneEnabled || fireZoneTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    fireZoneTouchId.current = t.identifier;
    zoneFireHeldRef.current = true;
    setZoneFiring(true);
    syncCombinedFire();
  };

  const handleFireZoneEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fireZoneTouchId.current) {
        fireZoneTouchId.current = null;
        if (zoneFireHeldRef.current) {
          zoneFireHeldRef.current = false;
          setZoneFiring(false);
          syncCombinedFire();
        }
        break;
      }
    }
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const lowHp = hud.hp <= 30;
  const isPlaying = gameState === 'playing';
  const isDying = gameState === 'dying';
  const isExtracting = gameState === 'extracting';

  // Bearing arrow rotation in degrees for extraction & HVT waypoints
  const bearingDeg =
    hud.extractionBearingRad !== null
      ? Math.round((-hud.extractionBearingRad * 180) / Math.PI)
      : 0;
  const targetBearingDeg =
    hud.nextTargetBearingRad !== null
      ? Math.round((-hud.nextTargetBearingRad * 180) / Math.PI)
      : 0;

  // Flicker & fade curves for death & extraction sequences
  const deathFadeOpacity = isDying
    ? Math.max(0, Math.min(1, (hud.deathProgress - 0.5) / 0.48))
    : 0;
  const signalFlicker =
    isDying && Math.sin(hud.deathProgress * 58) * Math.cos(hud.deathProgress * 23) > 0.25;
  const extractFadeOpacity = isExtracting
    ? Math.max(0, Math.min(1, (hud.extractionProgress - 0.1) / 0.85))
    : 0;

  const showOverlays = hudVisible || !isPlaying;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Bodycam Optical Vignette / IR Fallback (lightened when GPU shader pass handles vignette) */}
      {showOverlays && (!hud.postFxActive || hud.irMode) && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 pointer-events-none ${
            hud.irMode
              ? hud.postFxActive
                ? 'bodycam-ir-tint opacity-35'
                : 'bodycam-ir-tint'
              : 'bodycam-lens-overlay'
          }`}
        />
      )}

      {/* Peripheral Damage Flash */}
      {showOverlays && hud.damageFlash > 0.02 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 90px rgba(220, 38, 38, ${hud.damageFlash * 0.72})`,
          }}
        />
      )}

      {/* Critical Low HP Vignette */}
      {showOverlays && lowHp && !isDying && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 70px rgba(153, 27, 27, 0.55)',
          }}
        />
      )}

      {/* TOP-LEFT: Authentic Bodycam OSD (follows camera spring inertia smoothly) */}
      {showOverlays && (
        <div
          ref={(el) => {
            inertiaRefs.current.topLeft = el;
          }}
          data-testid="hud-rec-osd"
          className="fixed top-4 left-4 sm:top-5 sm:left-6 flex flex-col gap-0.5 hud-text-shadow will-change-transform origin-top-left"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 font-mono-hud text-xs sm:text-sm font-medium text-zinc-100">
            <span
              className={`inline-block w-2.5 h-2.5 shrink-0 ${isDying && signalFlicker ? 'bg-amber-400' : 'bg-red-500'}`}
              aria-hidden="true"
            />
            <span>{isDying ? 'ERR' : 'REC'}</span>
            <span className="text-zinc-400">·</span>
            <span className="tabular-nums hidden sm:inline">{clockText}</span>
            <span className="tabular-nums sm:hidden">{clockText.slice(11)}</span>
            <span className="text-zinc-400">·</span>
            <span data-testid="hud-elapsed-timer" className="tabular-nums text-amber-300/95">
              {formatElapsedTimer(hud.elapsedSec)}
            </span>
            <span className="hidden md:inline text-zinc-400">· AXON-4</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-mono-hud text-zinc-300">
            {hud.gameMode === 'sandbox' ? (
              <>
                <span>
                  <strong className="text-amber-400">{tr.hud.sandbox}</strong>
                  <span className="text-zinc-500"> · </span>
                  {tr.hud.range}
                </span>
                <span className="text-zinc-500">/</span>
                <span>
                  {tr.hud.targets}{' '}
                  <strong className="text-zinc-100 tabular-nums">
                    {hud.sandbox?.dummiesAlive ?? hud.hostilesRemaining}/
                    {hud.sandbox?.dummiesTotal ?? hud.hostilesTotal}
                  </strong>
                </span>
              </>
            ) : hud.gameMode === 'target_hunt' ? (
              <>
                <span>
                  {tr.hud.hvtShort}{' '}
                  <strong className="text-amber-400 tabular-nums">
                    {hud.priorityTargetsRemaining}/{hud.priorityTargetsTotal}
                  </strong>
                </span>
                <span className="text-zinc-500">/</span>
                <span>
                  {tr.hud.hostiles}{' '}
                  <strong className="text-zinc-100 tabular-nums">{hud.hostilesRemaining}</strong>
                </span>
                {hud.currentZoneId && (
                  <>
                    <span className="hidden md:inline text-zinc-500">/</span>
                    <span className="hidden md:inline text-sky-300">
                      {tr.hud.zones[hud.currentZoneId]}
                    </span>
                  </>
                )}
              </>
            ) : hud.gameMode === 'endless' ? (
              <>
                <span>
                  {tr.hud.sector}{' '}
                  <strong className="text-amber-400 tabular-nums">
                    {String(hud.wave).padStart(2, '0')}
                  </strong>
                  <span className="text-zinc-500"> · </span>
                  {tr.hud.clr} <strong className="text-emerald-300 tabular-nums">{hud.wavesCleared}</strong>
                </span>
                <span className="text-zinc-500">/</span>
                <span>
                  {tr.hud.hostiles}{' '}
                  <strong className="text-zinc-100 tabular-nums">{hud.hostilesRemaining}</strong>
                </span>
              </>
            ) : (
              <>
                <span>
                  S<strong className="text-amber-400 tabular-nums">0{hud.wave}/0{hud.maxWaves}</strong>
                </span>
                <span className="text-zinc-500">/</span>
                <span>
                  {tr.hud.hostiles}{' '}
                  <strong className="text-zinc-100 tabular-nums">{hud.hostilesRemaining}</strong>
                </span>
              </>
            )}
            <span className="hidden sm:inline text-zinc-500">/</span>
            <span className="hidden sm:inline text-zinc-400 tabular-nums">{hud.fps} FPS</span>
          </div>
        </div>
      )}

      {/* SANDBOX LIVE COMBAT TELEMETRY & RESET DUMMIES (follows camera inertia smoothly, clear of center reticle) */}
      {showOverlays && isPlaying && hud.gameMode === 'sandbox' && hud.sandbox && (
        <div
          ref={(el) => {
            inertiaRefs.current.sandboxPanel = el;
          }}
          data-testid="sandbox-telemetry"
          className="fixed top-16 sm:top-[4.5rem] left-4 sm:left-6 z-20 will-change-transform origin-top-left"
        >
          <div className="bg-[#0b1017]/55 backdrop-blur-[2px] border border-zinc-700/45 rounded px-3 py-2 w-[235px] sm:w-[265px] space-y-1.5 hud-text-shadow">
            <div className="flex items-center justify-between text-[10px] font-mono-hud uppercase tracking-wider">
              <span className="text-zinc-400">{tr.hud.ballisticTelemetry}</span>
              {hud.sandbox.lastZone !== 'none' ? (
                <span
                  className={`font-bold ${
                    hud.sandbox.lastZone === 'head'
                      ? 'text-amber-300'
                      : hud.sandbox.lastZone === 'shield'
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {hud.sandbox.lastZone === 'shield'
                    ? tr.hud.shieldDeflect
                    : `${hud.sandbox.lastZone === 'head' ? tr.hud.zoneHead : tr.hud.zoneBody} ${hud.sandbox.lastDamage} DMG · ${hud.sandbox.lastDistanceM}M`}
                </span>
              ) : (
                <span className="text-zinc-500">{tr.hud.awaitingShot}</span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-0.5 border-t border-zinc-800/70 text-[11px] font-mono-hud">
              <div>
                <div className="text-[9px] text-zinc-500 uppercase">{tr.hud.dps}</div>
                <div className="text-zinc-100 font-semibold tabular-nums">{hud.sandbox.dps}</div>
              </div>
              <div>
                <div className="text-[9px] text-zinc-500 uppercase">{tr.hud.lastTtk}</div>
                <div className="text-amber-300 font-semibold tabular-nums">
                  {hud.sandbox.lastTtkSec !== null ? `${hud.sandbox.lastTtkSec.toFixed(2)}s` : '--'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-zinc-500 uppercase">{tr.hud.hits}</div>
                <div className="text-zinc-100 font-semibold tabular-nums">
                  {hud.sandbox.shotsHit}
                </div>
              </div>
            </div>

            {onResetSandboxDummies && (
              <div className="pt-1 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="sandbox-reset-dummies"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onResetSandboxDummies();
                  }}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="w-full py-2 min-h-[38px] px-2.5 rounded border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-mono-hud text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors touch-manipulation select-none cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{tr.hud.resetDummies}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CUSTOMIZABLE FLASHLIGHT / IR UTILITY CLUSTER */}
      {isPlaying && hudVisible && (
        <div
          data-testid="hud-utility-bar"
          style={{
            left: `${hudLayout.utilityBar.xPct}%`,
            top: `${hudLayout.utilityBar.yPct}%`,
            transform: `translate(-50%, -50%) scale(${hudLayout.utilityBar.scale})`,
            opacity: hudLayout.utilityBar.opacity,
          }}
          className="fixed z-20 pointer-events-auto flex items-center gap-1 sm:gap-1.5"
        >
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onToggleFlashlight();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            aria-label={hud.flashlightOn ? 'Turn flashlight off' : 'Turn flashlight on'}
            title="Flashlight [F]"
            className="p-1 -m-0.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center rounded border backdrop-blur-[2px] transition-colors ${
                hud.flashlightOn
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                  : 'bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border-zinc-500/35 text-zinc-200/75'
              }`}
            >
              <Flashlight className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onToggleIr();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            aria-label={hud.irMode ? 'Disable IR vision' : 'Enable IR vision'}
            title="IR Night Vision [V]"
            className="p-1 -m-0.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center rounded border backdrop-blur-[2px] transition-colors ${
                hud.irMode
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border-zinc-500/35 text-zinc-200/75'
              }`}
            >
              <Eye className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </span>
          </button>
        </div>
      )}

      {/* CUSTOMIZABLE PAUSE / MENU BUTTON */}
      {isPlaying && (
        <div
          data-testid="hud-pause-button"
          style={{
            left: `${hudLayout.pauseButton.xPct}%`,
            top: `${hudLayout.pauseButton.yPct}%`,
            transform: `translate(-50%, -50%) scale(${hudLayout.pauseButton.scale})`,
            opacity: hudVisible ? hudLayout.pauseButton.opacity : 0.35,
          }}
          className="fixed z-20 pointer-events-auto"
        >
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onPause();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            aria-label="Pause Mission"
            title="Pause [Esc / P]"
            className="p-1 -m-0.5 touch-manipulation select-none cursor-pointer"
          >
            <span className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center rounded bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border border-zinc-500/35 text-zinc-200/80 backdrop-blur-[2px] transition-colors">
              <Pause className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </span>
          </button>
        </div>
      )}

      {/* SECONDARY SEMI-TRANSPARENT QUICK TOGGLES (FireZone, Touch, Audio, HUD Visibility) */}
      {isPlaying && (
        <div
          className={`fixed top-14 right-2 sm:top-16 sm:right-3.5 z-20 pointer-events-auto flex items-center gap-1 transition-opacity ${
            hudVisible ? 'opacity-85 hover:opacity-100' : 'opacity-35 hover:opacity-95'
          }`}
        >
          {hudVisible && (
            <>
              {touchEnabled && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="toggle-fire-zone"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onToggleRightFireZone();
                  }}
                  onTouchStart={(e) => e.stopPropagation()}
                  aria-label={
                    rightFireZoneEnabled
                      ? 'Disable top-left fire zone'
                      : 'Enable top-left fire zone'
                  }
                  title={`Hold-to-Fire Zone: ${rightFireZoneEnabled ? 'ON' : 'OFF'}`}
                  className="p-0.5 touch-manipulation select-none cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded border backdrop-blur-[2px] transition-colors ${
                      rightFireZoneEnabled
                        ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                        : 'bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border-zinc-500/35 text-zinc-200/75'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </span>
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onToggleTouch();
                }}
                onTouchStart={(e) => e.stopPropagation()}
                aria-label={touchEnabled ? 'Disable touch controls' : 'Enable touch controls'}
                title="Toggle Touch Controls"
                className="hidden sm:flex p-0.5 touch-manipulation select-none cursor-pointer"
              >
                <span
                  className={`w-10 h-10 flex items-center justify-center rounded border backdrop-blur-[2px] transition-colors ${
                    touchEnabled
                      ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                      : 'bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border-zinc-500/35 text-zinc-200/75'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                onTouchStart={(e) => e.stopPropagation()}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                title="Mute Audio [M]"
                className="p-0.5 touch-manipulation select-none cursor-pointer"
              >
                <span className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border border-zinc-500/35 text-zinc-200/80 backdrop-blur-[2px] transition-colors">
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="toggle-hud-visibility"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onToggleHudVisible();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            aria-label={hudVisible ? 'Hide HUD overlays' : 'Show HUD overlays'}
            title={hudVisible ? 'Hide HUD [H]' : 'Show HUD [H]'}
            className="p-0.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded border backdrop-blur-[2px] transition-colors ${
                hudVisible
                  ? 'bg-[#0e1319]/30 hover:bg-[#0e1319]/65 border-zinc-500/35 text-zinc-200/80'
                  : 'bg-amber-500/20 border-amber-400/60 text-amber-200'
              }`}
            >
              {hudVisible ? (
                <MonitorOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Monitor className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </span>
          </button>
        </div>
      )}

      {/* Extraction / Priority Targets / Endless Corridor Objective & Waypoint Guidance */}
      {showOverlays &&
        isPlaying &&
        (hud.extractionUnlocked ||
          hud.corridorUnlocked ||
          (hud.gameMode === 'target_hunt' && hud.priorityTargetsRemaining > 0) ||
          hud.statusBanner) && (
          <div className="fixed top-16 sm:top-14 left-1/2 -translate-x-1/2 pointer-events-none">
            <div
              ref={(el) => {
                inertiaRefs.current.topCenter = el;
              }}
              className="will-change-transform origin-center flex flex-col items-center gap-1.5"
            >
              {hud.extractionUnlocked || hud.corridorUnlocked ? (
                <>
                  <div
                    data-testid={
                      hud.extractionUnlocked ? 'extraction-objective' : 'corridor-objective'
                    }
                    className="px-3.5 py-1.5 bg-[#08130e]/92 border border-emerald-500/65 rounded flex items-center gap-2.5 text-[11px] sm:text-xs font-mono-hud tracking-wider text-emerald-300 whitespace-nowrap"
                  >
                    <span>
                      {hud.extractionUnlocked
                        ? hud.gameMode === 'target_hunt'
                          ? tr.hud.huntExtraction
                          : tr.hud.areaClear
                        : hud.corridorLabel || tr.hud.sectorClearFallback}
                    </span>
                    {hud.extractionDistanceM !== null && (
                      <>
                        <span className="text-emerald-600">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-200 font-semibold tabular-nums">
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 12 12"
                            aria-hidden="true"
                            style={{ transform: `rotate(${bearingDeg}deg)` }}
                          >
                            <path d="M6 1L10.5 10.5L6 8.2L1.5 10.5L6 1Z" fill="currentColor" />
                          </svg>
                          {hud.extractionDistanceM}M
                        </span>
                      </>
                    )}
                  </div>
                  {hud.statusBanner &&
                    hud.statusBanner !== tr.engine.sectorClearCorridor &&
                    hud.statusBanner !== tr.engine.areaClearExtraction &&
                    hud.statusBanner !== tr.engine.allHvtsEliminated && (
                      <div className="px-3 py-1 bg-[#0c1016]/85 border border-amber-500/45 rounded text-[10px] sm:text-[11px] font-mono-hud tracking-wider text-amber-300 whitespace-nowrap">
                        {hud.statusBanner}
                      </div>
                    )}
                </>
              ) : hud.gameMode === 'target_hunt' && hud.priorityTargetsRemaining > 0 ? (
                <>
                  <div
                    data-testid="target-hunt-objective"
                    className="px-3.5 py-1.5 bg-[#0d121a]/92 border border-amber-500/55 rounded flex items-center gap-2 text-[11px] sm:text-xs font-mono-hud tracking-wider text-amber-200 whitespace-nowrap"
                  >
                    <span>
                      {tr.hud.priorityTargets}:{' '}
                      <strong className="text-amber-400 tabular-nums">
                        {hud.priorityTargetsRemaining}/{hud.priorityTargetsTotal}
                      </strong>
                    </span>
                    {hud.nextTargetZoneId && hud.nextTargetDistanceM !== null && (
                      <>
                        <span className="text-zinc-600">·</span>
                        <span className="text-zinc-300 hidden sm:inline">
                          {tr.hud.zones[hud.nextTargetZoneId]}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold tabular-nums">
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 12 12"
                            aria-hidden="true"
                            style={{ transform: `rotate(${targetBearingDeg}deg)` }}
                          >
                            <path d="M6 1L10.5 10.5L6 8.2L1.5 10.5L6 1Z" fill="currentColor" />
                          </svg>
                          {hud.nextTargetDistanceM}M
                        </span>
                      </>
                    )}
                  </div>
                  {hud.statusBanner && (
                    <div className="px-3 py-1 bg-[#0c1016]/85 border border-amber-500/45 rounded text-[10px] sm:text-[11px] font-mono-hud tracking-wider text-amber-300 whitespace-nowrap">
                      {hud.statusBanner}
                    </div>
                  )}
                </>
              ) : (
                <div className="px-3.5 py-1.5 bg-[#0c1016]/85 border border-amber-500/45 rounded text-[11px] sm:text-xs font-mono-hud tracking-wider text-amber-300 whitespace-nowrap">
                  {hud.statusBanner}
                </div>
              )}
            </div>
          </div>
        )}

      {/* CENTER (0, 0): Tactical Reticle & Clean Non-Obstructive Hitmarkers (No HEADSHOT label) */}
      {showOverlays && isPlaying && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          {!hud.ads && (
            <svg width="36" height="36" viewBox="0 0 36 36" className="opacity-80">
              <line x1="18" y1="7" x2="18" y2="13" stroke="#f8fafc" strokeWidth="1.5" />
              <line x1="18" y1="23" x2="18" y2="29" stroke="#f8fafc" strokeWidth="1.5" />
              <line x1="7" y1="18" x2="13" y2="18" stroke="#f8fafc" strokeWidth="1.5" />
              <line x1="23" y1="18" x2="29" y2="18" stroke="#f8fafc" strokeWidth="1.5" />
              <circle cx="18" cy="18" r="1.4" fill="#f59e0b" />
            </svg>
          )}

          {hud.hitMarkerType !== 'none' && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
              <svg width="42" height="42" viewBox="0 0 42 42">
                {hud.hitMarkerHeadshot ? (
                  <>
                    <g stroke="#fbbf24" strokeWidth="2.1" strokeLinecap="round">
                      <line x1="6" y1="6" x2="12.5" y2="12.5" />
                      <line x1="36" y1="6" x2="29.5" y2="12.5" />
                      <line x1="6" y1="36" x2="12.5" y2="29.5" />
                      <line x1="36" y1="36" x2="29.5" y2="29.5" />
                    </g>
                    <g stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round">
                      <line x1="11.5" y1="11.5" x2="16" y2="16" />
                      <line x1="30.5" y1="11.5" x2="26" y2="16" />
                      <line x1="11.5" y1="30.5" x2="16" y2="26" />
                      <line x1="30.5" y1="30.5" x2="26" y2="26" />
                    </g>
                  </>
                ) : (
                  <g
                    stroke={hud.hitMarkerType === 'kill' ? '#ef4444' : '#ffffff'}
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <line x1="10" y1="10" x2="15.5" y2="15.5" />
                    <line x1="32" y1="10" x2="26.5" y2="15.5" />
                    <line x1="10" y1="32" x2="15.5" y2="26.5" />
                    <line x1="32" y1="32" x2="26.5" y2="26.5" />
                  </g>
                )}
              </svg>
            </div>
          )}

          {hud.reloading && (
            <div className="mt-10 w-24 mx-auto">
              <div className="text-[10px] font-mono-hud text-amber-300 text-center mb-1 hud-text-shadow">
                {tr.hud.reloading}
              </div>
              <div className="h-1 bg-zinc-800/90 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-LEFT: Operator Armor/HP, Stance & Weapon Magazine */}
      {showOverlays && isPlaying && (
        <div
          ref={(el) => {
            inertiaRefs.current.bottomLeft = el;
          }}
          data-testid="hud-vitals"
          className={`fixed left-4 sm:left-6 flex items-end gap-5 hud-text-shadow will-change-transform origin-bottom-left ${
            touchEnabled ? 'bottom-44 sm:bottom-44' : 'bottom-5 sm:bottom-6'
          }`}
        >
          <div>
            <div className="text-[11px] font-mono-hud text-zinc-400 uppercase tracking-wider">
              {tr.hud.armorHp}
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-display font-bold text-2xl sm:text-3xl tabular-nums leading-none ${
                  lowHp ? 'text-red-400' : 'text-zinc-100'
                }`}
              >
                {hud.hp}
              </span>
              <span className="text-xs font-mono-hud text-zinc-400">
                {hud.crouching ? tr.hud.crouch : tr.hud.stand}
                {hud.lean === -1 ? ` · ${tr.hud.leanL}` : hud.lean === 1 ? ` · ${tr.hud.leanR}` : ''}
              </span>
            </div>
            <div className="w-28 sm:w-36 h-1.5 bg-zinc-900/90 border border-zinc-700/60 mt-1.5 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  lowHp ? 'bg-red-500' : 'bg-emerald-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {hud.inspectingMag && (
            <div
              data-testid="hud-mag-check-indicator"
              className="px-2.5 py-1 rounded border border-amber-400/65 bg-amber-500/20 text-amber-200 text-[11px] font-mono-hud tracking-widest uppercase"
            >
              {tr.hud.inspectingMag}
            </div>
          )}
        </div>
      )}

      {/* MOBILE / TOUCH CONTROLS OVERLAY (Customizable positions, scales & opacities) */}
      {touchEnabled && isPlaying && (
        <div className={hudVisible ? 'opacity-100' : 'opacity-15 transition-opacity'}>
          {/* Right-side invisible camera look swipe pad (aim only) */}
          <div
            data-testid="touch-look-pad"
            onTouchStart={handleLookStart}
            onTouchMove={handleLookMove}
            onTouchEnd={handleLookEnd}
            onTouchCancel={handleLookEnd}
            className="fixed top-14 right-0 bottom-0 left-1/2 pointer-events-auto touch-none"
          />

          {/* Customizable Hold-to-Fire Zone */}
          {rightFireZoneEnabled && (
            <div
              data-testid="touch-fire-zone"
              aria-label="Hold to fire zone"
              onTouchStart={handleFireZoneStart}
              onTouchEnd={handleFireZoneEnd}
              onTouchCancel={handleFireZoneEnd}
              onMouseDown={(e) => {
                e.stopPropagation();
                zoneFireHeldRef.current = true;
                setZoneFiring(true);
                syncCombinedFire();
              }}
              onMouseUp={(e) => {
                e.stopPropagation();
                if (zoneFireHeldRef.current) {
                  zoneFireHeldRef.current = false;
                  setZoneFiring(false);
                  syncCombinedFire();
                }
              }}
              onMouseLeave={() => {
                if (zoneFireHeldRef.current && fireZoneTouchId.current === null) {
                  zoneFireHeldRef.current = false;
                  setZoneFiring(false);
                  syncCombinedFire();
                }
              }}
              style={{
                left: `${hudLayout.fireZone.xPct}%`,
                top: `${hudLayout.fireZone.yPct}%`,
                transform: `translate(-50%, -50%) scale(${hudLayout.fireZone.scale})`,
                opacity: hudLayout.fireZone.opacity,
              }}
              className={`fixed w-[38vw] max-w-[230px] h-[28vh] max-h-[175px] min-w-[120px] min-h-[86px] rounded-xl border border-dashed pointer-events-auto touch-none flex items-end justify-start p-2.5 transition-colors ${
                zoneFiring
                  ? 'border-amber-400/35 bg-amber-500/[0.05] text-amber-200/55'
                  : 'border-white/[0.08] bg-transparent text-zinc-200/20'
              }`}
            >
              <span className="text-[9px] font-mono-hud tracking-widest uppercase pointer-events-none">
                {zoneFiring ? tr.hud.firing : tr.hud.holdFire}
              </span>
            </div>
          )}

          {/* Customizable Left Thumb Virtual Analog Stick */}
          <div
            data-testid="touch-joystick"
            onTouchStart={handleJoyStart}
            onTouchMove={handleJoyMove}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
            style={{
              left: `${hudLayout.moveJoystick.xPct}%`,
              top: `${hudLayout.moveJoystick.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.moveJoystick.scale})`,
              opacity: hudLayout.moveJoystick.opacity,
            }}
            className="fixed w-28 h-28 rounded-full border-2 border-zinc-500/50 bg-[#0b0f15]/45 pointer-events-auto touch-none flex items-center justify-center"
          >
            <div
              className={`w-12 h-12 rounded-full border transition-colors ${
                joyKnob.sprint
                  ? 'bg-amber-500/80 border-amber-300'
                  : 'bg-zinc-200/35 border-zinc-200/70'
              }`}
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
            <span className="absolute -top-5 text-[10px] font-mono-hud text-zinc-400">
              {joyKnob.sprint ? tr.hud.sprint : tr.hud.move}
            </span>
          </div>

          {/* Customizable Lean Left [Q] */}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTouchLean(-1);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.leanLeftButton.xPct}%`,
              top: `${hudLayout.leanLeftButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.leanLeftButton.scale})`,
              opacity: hudLayout.leanLeftButton.opacity,
            }}
            className="fixed pointer-events-auto p-1.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`w-[52px] h-[52px] flex items-center justify-center rounded-lg border text-xs font-mono-hud font-semibold ${
                hud.lean === -1
                  ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                  : 'bg-[#0e1319]/80 border-zinc-700 text-zinc-200'
              }`}
            >
              Q
            </span>
          </button>

          {/* Customizable Lean Right [E] */}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTouchLean(1);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.leanRightButton.xPct}%`,
              top: `${hudLayout.leanRightButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.leanRightButton.scale})`,
              opacity: hudLayout.leanRightButton.opacity,
            }}
            className="fixed pointer-events-auto p-1.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`w-[52px] h-[52px] flex items-center justify-center rounded-lg border text-xs font-mono-hud font-semibold ${
                hud.lean === 1
                  ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                  : 'bg-[#0e1319]/80 border-zinc-700 text-zinc-200'
              }`}
            >
              E
            </span>
          </button>

          {/* Customizable Crouch [CRCH] */}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTouchCrouch();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.crouchButton.xPct}%`,
              top: `${hudLayout.crouchButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.crouchButton.scale})`,
              opacity: hudLayout.crouchButton.opacity,
            }}
            className="fixed pointer-events-auto p-1.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`min-w-[66px] h-[52px] px-3 flex items-center justify-center rounded-lg border text-xs font-mono-hud font-semibold ${
                hud.crouching
                  ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                  : 'bg-[#0e1319]/80 border-zinc-700 text-zinc-200'
              }`}
            >
              {tr.hud.crch}
            </span>
          </button>

          {/* Customizable Check Mag [T] */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-inspect-btn"
            aria-label={tr.hud.inspectingMag}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTouchInspect();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.inspectButton.xPct}%`,
              top: `${hudLayout.inspectButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.inspectButton.scale})`,
              opacity: hudLayout.inspectButton.opacity,
            }}
            className="fixed pointer-events-auto p-1.5 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`min-w-[64px] h-[52px] px-3 flex items-center justify-center rounded-lg border text-xs font-mono-hud font-semibold ${
                hud.inspectingMag
                  ? 'bg-amber-500/35 border-amber-400 text-amber-100'
                  : 'bg-[#0e1319]/80 border-zinc-700 text-zinc-200'
              }`}
            >
              {tr.hud.chk}
            </span>
          </button>

          {/* Customizable Reload [RLD] */}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTouchReload();
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.reloadButton.xPct}%`,
              top: `${hudLayout.reloadButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.reloadButton.scale})`,
              opacity: hudLayout.reloadButton.opacity,
            }}
            className="fixed pointer-events-auto p-1.5 touch-manipulation select-none cursor-pointer"
          >
            <span className="min-w-[64px] h-[52px] px-3 flex items-center justify-center rounded-lg border bg-[#0e1319]/80 border-zinc-700 text-zinc-200 text-xs font-mono-hud font-semibold">
              {tr.hud.rld}
            </span>
          </button>

          {/* Customizable ADS Thumb Button */}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const next = !adsToggled;
              setAdsToggled(next);
              onTouchAds(next);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.adsButton.xPct}%`,
              top: `${hudLayout.adsButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.adsButton.scale})`,
              opacity: hudLayout.adsButton.opacity,
            }}
            className="fixed pointer-events-auto p-2 touch-manipulation select-none cursor-pointer"
          >
            <span
              className={`w-[76px] h-[62px] flex items-center justify-center rounded-xl border font-display font-bold text-xs tracking-wider ${
                adsToggled || hud.ads
                  ? 'bg-sky-500/35 border-sky-400 text-sky-100'
                  : 'bg-[#0e1319]/85 border-zinc-600 text-zinc-200'
              }`}
            >
              {tr.hud.ads}
            </span>
          </button>

          {/* Customizable FIRE Thumb Button */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Fire weapon"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              fireButtonPointerId.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore if synthetic event
              }
              buttonFireHeldRef.current = true;
              syncCombinedFire();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (
                fireButtonPointerId.current === null ||
                e.pointerId === fireButtonPointerId.current
              ) {
                fireButtonPointerId.current = null;
                buttonFireHeldRef.current = false;
                syncCombinedFire();
              }
            }}
            onPointerCancel={(e) => {
              e.stopPropagation();
              if (
                fireButtonPointerId.current === null ||
                e.pointerId === fireButtonPointerId.current
              ) {
                fireButtonPointerId.current = null;
                buttonFireHeldRef.current = false;
                syncCombinedFire();
              }
            }}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              left: `${hudLayout.fireButton.xPct}%`,
              top: `${hudLayout.fireButton.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.fireButton.scale})`,
              opacity: hudLayout.fireButton.opacity,
            }}
            className="fixed pointer-events-auto p-2.5 touch-manipulation select-none cursor-pointer"
          >
            <span className="w-24 h-24 flex items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/30 active:bg-amber-500/60 text-amber-100 font-display font-bold text-sm tracking-wider">
              {tr.hud.fire}
            </span>
          </button>
        </div>
      )}

      {/* FIRST-PERSON DEATH SEQUENCE STATIC / FADE OVERLAY */}
      {isDying && (
        <div
          data-testid="death-sequence-overlay"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
        >
          <div
            className="fixed inset-0"
            style={{
              boxShadow: `inset 0 0 ${Math.round(90 + hud.deathProgress * 160)}px rgba(0, 0, 0, ${0.45 + hud.deathProgress * 0.55})`,
            }}
          />
          <div
            className="fixed inset-0 bg-black"
            style={{ opacity: deathFadeOpacity }}
          />
          <div
            className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-2 border font-mono-hud text-xs sm:text-sm tracking-[0.22em] uppercase ${
              signalFlicker
                ? 'border-red-500/70 bg-red-950/50 text-red-300 opacity-95'
                : 'border-red-900/40 bg-black/60 text-red-400/75 opacity-60'
            }`}
          >
            {tr.hud.signalDegrading}
          </div>
        </div>
      )}

      {/* SMOOTH EXTRACTION FADE-OUT OVERLAY */}
      {isExtracting && (
        <div
          data-testid="extraction-fade-overlay"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
        >
          <div
            className="fixed inset-0 bg-black"
            style={{ opacity: extractFadeOpacity }}
          />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-2 border border-emerald-500/60 bg-[#08130e]/85 text-emerald-300 font-mono-hud text-xs sm:text-sm tracking-[0.2em] uppercase">
            {tr.hud.extractionConfirmed}
          </div>
        </div>
      )}

      {/* ENDLESS AIRLOCK SECTOR TRANSITION OVERLAY */}
      {hud.sectorTransitionProgress > 0 && isPlaying && (
        <div
          data-testid="sector-transition-overlay"
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-30"
        >
          <div
            className="fixed inset-0 bg-black"
            style={{ opacity: Math.min(0.95, hud.sectorTransitionProgress * 1.05) }}
          />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-2 border border-emerald-500/55 bg-[#08130e]/90 text-emerald-300 font-mono-hud text-xs sm:text-sm tracking-[0.18em] uppercase whitespace-nowrap">
            {tr.hud.airlockSealed} {String(hud.wave + 1).padStart(2, '0')}
          </div>
        </div>
      )}
    </div>
  );
};

function formatBodycamClock(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatElapsedTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}
