import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Eye,
  Rotate3d,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations } from '../game/i18n';
import { computeWeaponStats } from '../game/rules';
import {
  FlashlightMode,
  LanguageCode,
  MuzzleId,
  OpticId,
  UnderbarrelId,
  WeaponChassisId,
  WeaponLoadout,
} from '../game/types';
import {
  easeInOutQuad,
  easeOutBack,
  easeOutCubic,
  tweenValues,
} from '../game/uiTween';
import { useLobbySidebarLayout } from '../hooks/useCompactViewport';
import { useFullViewportLock } from '../hooks/useFullViewportLock';

interface ArmoryModalProps {
  lang: LanguageCode;
  loadout: WeaponLoadout;
  onChangeLoadout: (next: WeaponLoadout) => void;
  onPreviewLoadout?: (preview: WeaponLoadout) => void;
  onSetInspect3D?: (active: boolean) => void;
  onOrbitWeapon: (dx: number, dy: number) => void;
  onClose: () => void;
  onDeploy?: () => void;
  hasLobbySidebar?: boolean;
  deployDisabled?: boolean;
  compact?: boolean;
}

const CHASSIS_ORDER: ReadonlyArray<WeaponChassisId> = [
  'mk18',
  'mp7',
  'benelli',
  'vykhlop',
];

type ArmoryViewMode = 'grid' | 'inspect3d';

interface ContextMenuState {
  chassis: WeaponChassisId;
  anchorX: number;
  anchorY: number;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  lang,
  loadout,
  onChangeLoadout,
  onPreviewLoadout,
  onSetInspect3D,
  onOrbitWeapon,
  onClose,
  onDeploy,
  hasLobbySidebar = false,
  deployDisabled = false,
  compact,
}) => {
  const tr = getTranslations(lang);
  const [viewMode, setViewMode] = useState<ArmoryViewMode>('grid');
  const [inspectedChassis, setInspectedChassis] = useState<WeaponChassisId>(loadout.chassis);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [propertiesChassis, setPropertiesChassis] = useState<WeaponChassisId | null>(null);
  const sidebarLayout = useLobbySidebarLayout(false, compact);
  const isSmallViewport = sidebarLayout.isCompact;

  const gridDialogRef = useRef<HTMLDivElement | null>(null);
  const gridContentRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const propertiesPanelRef = useRef<HTMLDivElement | null>(null);
  const workbenchScrollRef = useRef<HTMLDivElement | null>(null);
  const workbenchAttachmentsRef = useRef<HTMLDivElement | null>(null);
  const focusAttachmentsOnOpenRef = useRef(false);
  const orbitDragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const closingRef = useRef(false);

  useFullViewportLock(gridDialogRef);

  // Ensure 3D inspect state is cleaned up when Armory closes/unmounts
  useEffect(() => {
    onSetInspect3D?.(viewMode === 'inspect3d');
    if (viewMode === 'inspect3d' && focusAttachmentsOnOpenRef.current) {
      focusAttachmentsOnOpenRef.current = false;
      window.requestAnimationFrame(() => {
        const container = workbenchScrollRef.current;
        const target = workbenchAttachmentsRef.current;
        if (container && target) {
          container.scrollTo({
            top: Math.max(0, target.offsetTop - 12),
            behavior: 'smooth',
          });
        }
      });
    }
  }, [viewMode, onSetInspect3D]);

  useEffect(() => {
    return () => {
      onSetInspect3D?.(false);
    };
  }, [onSetInspect3D]);

  // Grid modal entrance tween
  useLayoutEffect(() => {
    if (viewMode !== 'grid') return;
    const dialogEl = gridDialogRef.current;
    const contentEl = gridContentRef.current;
    if (!dialogEl || !contentEl) return;

    dialogEl.style.opacity = '0';
    contentEl.style.transform = 'scale(0.96)';
    const handle = tweenValues({
      from: { opacity: 0, progress: 0 },
      to: { opacity: 1, progress: 1 },
      durationMs: 200,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!gridDialogRef.current || !gridContentRef.current) return;
        gridDialogRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.96 + 0.04 * easeOutBack(raw, 1.15);
        gridContentRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (gridDialogRef.current) gridDialogRef.current.style.opacity = '1';
        if (gridContentRef.current) gridContentRef.current.style.transform = '';
      },
    });
    return () => handle.cancel();
  }, [viewMode]);

  // Context menu entrance tween
  useLayoutEffect(() => {
    if (!contextMenu || !contextMenuRef.current) return;
    const el = contextMenuRef.current;
    el.style.opacity = '0';
    el.style.transform = 'scale(0.92)';
    const handle = tweenValues({
      from: { opacity: 0, progress: 0 },
      to: { opacity: 1, progress: 1 },
      durationMs: 165,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!contextMenuRef.current) return;
        contextMenuRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.92 + 0.08 * easeOutBack(raw, 1.2);
        contextMenuRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (contextMenuRef.current) {
          contextMenuRef.current.style.opacity = '1';
          contextMenuRef.current.style.transform = '';
        }
      },
    });
    return () => handle.cancel();
  }, [contextMenu]);

  // Properties panel entrance tween
  useLayoutEffect(() => {
    if (!propertiesChassis || !propertiesPanelRef.current) return;
    const el = propertiesPanelRef.current;
    el.style.opacity = '0';
    el.style.transform = 'scale(0.94)';
    const handle = tweenValues({
      from: { opacity: 0, progress: 0 },
      to: { opacity: 1, progress: 1 },
      durationMs: 185,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!propertiesPanelRef.current) return;
        propertiesPanelRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.94 + 0.06 * easeOutBack(raw, 1.15);
        propertiesPanelRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (propertiesPanelRef.current) {
          propertiesPanelRef.current.style.opacity = '1';
          propertiesPanelRef.current.style.transform = '';
        }
      },
    });
    return () => handle.cancel();
  }, [propertiesChassis]);

  const triggerAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    soundEngine.playUiPanelToggle(false);
    onPreviewLoadout?.(loadout);
    onSetInspect3D?.(false);

    const dialogEl = gridDialogRef.current;
    const contentEl = gridContentRef.current;
    if (viewMode !== 'grid' || !dialogEl || !contentEl) {
      onClose();
      return;
    }
    tweenValues({
      from: { opacity: 1, scale: 1 },
      to: { opacity: 0, scale: 0.965 },
      durationMs: 145,
      easing: easeInOutQuad,
      onUpdate: ({ opacity, scale }) => {
        if (gridDialogRef.current) gridDialogRef.current.style.opacity = opacity.toFixed(3);
        if (gridContentRef.current) gridContentRef.current.style.transform = `scale(${scale.toFixed(4)})`;
      },
      onComplete: onClose,
    });
  }, [loadout, onClose, onPreviewLoadout, onSetInspect3D, viewMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (propertiesChassis) {
          setPropertiesChassis(null);
        } else if (contextMenu) {
          setContextMenu(null);
        } else if (viewMode === 'inspect3d') {
          onPreviewLoadout?.(loadout);
          setViewMode('grid');
        } else {
          triggerAnimatedClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [contextMenu, loadout, onPreviewLoadout, propertiesChassis, triggerAnimatedClose, viewMode]);

  const chassisOptions: { id: WeaponChassisId; label: string; sub: string }[] = [
    { id: 'mk18', label: 'MK-18 Carbine', sub: tr.armory.chassis.mk18Sub },
    { id: 'mp7', label: 'MP7A2 PDW', sub: tr.armory.chassis.mp7Sub },
    { id: 'benelli', label: 'M4 Breacher', sub: tr.armory.chassis.benelliSub },
    { id: 'vykhlop', label: tr.armory.chassis.vykhlopLabel, sub: tr.armory.chassis.vykhlopSub },
  ];

  const getChassisMeta = (id: WeaponChassisId) =>
    chassisOptions.find((c) => c.id === id) ?? chassisOptions[0];

  const opticOptions: { id: OpticId; label: string }[] = [
    { id: 'holo', label: tr.armory.optics.holo },
    { id: 'red_dot', label: tr.armory.optics.red_dot },
    { id: 'iron', label: tr.armory.optics.iron },
  ];

  const muzzleOptions: { id: MuzzleId; label: string }[] = [
    { id: 'suppressor', label: tr.armory.muzzles.suppressor },
    { id: 'compensator', label: tr.armory.muzzles.compensator },
    { id: 'brake', label: tr.armory.muzzles.brake },
  ];

  const underbarrelOptions: { id: UnderbarrelId; label: string }[] = [
    { id: 'vertical_grip', label: tr.armory.underbarrels.vertical_grip },
    { id: 'angled_grip', label: tr.armory.underbarrels.angled_grip },
    { id: 'laser', label: tr.armory.underbarrels.laser },
  ];

  const lightOptions: { id: FlashlightMode; label: string }[] = [
    { id: 'high_lumen', label: tr.armory.lights.high_lumen },
    { id: 'strobe', label: tr.armory.lights.strobe },
  ];

  const openWeaponContextMenu = (
    chassis: WeaponChassisId,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX > 0 ? e.clientX : rect.left + rect.width * 0.5;
    const clickY = e.clientY > 0 ? e.clientY : rect.top + rect.height * 0.5;
    soundEngine.playGearClick(1.05);
    setContextMenu({
      chassis,
      anchorX: clickX,
      anchorY: clickY,
    });
  };

  const handleEquipChassis = (chassis: WeaponChassisId) => {
    onChangeLoadout({ ...loadout, chassis });
    soundEngine.playUiEquip();
    setContextMenu(null);
  };

  const handleEnterInspect3D = (chassis: WeaponChassisId, focusAttachments = false) => {
    setContextMenu(null);
    setPropertiesChassis(null);
    focusAttachmentsOnOpenRef.current = focusAttachments;
    setInspectedChassis(chassis);
    onPreviewLoadout?.({ ...loadout, chassis });
    soundEngine.playGearClick(1.1);
    setViewMode('inspect3d');
  };

  const handleEnterCustomize = (chassis: WeaponChassisId) => {
    handleEnterInspect3D(chassis, true);
  };

  const handleBackToGrid = () => {
    onPreviewLoadout?.(loadout);
    soundEngine.playGearClick(0.95);
    setViewMode('grid');
  };

  const handleOrbitDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    orbitDragRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const handleOrbitMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = orbitDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    onOrbitWeapon(dx, dy);
  };

  const handleOrbitEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (orbitDragRef.current?.pointerId === e.pointerId) {
      orbitDragRef.current = null;
    }
  };

  const computeWeaponTelemetry = (targetLoadout: WeaponLoadout) => {
    const st = computeWeaponStats(targetLoadout);
    const damageScore = Math.min(100, Math.round((st.damage * st.pellets) / 1.4));
    const fireRateScore = Math.min(100, Math.round((st.fireRateRpm / 950) * 100));
    const stoppingPowerScore = st.stoppingPowerPct;
    const stoppingPowerTier =
      stoppingPowerScore >= 75
        ? tr.armory.powerHigh
        : stoppingPowerScore >= 45
          ? tr.armory.powerMed
          : tr.armory.powerLow;
    const controlScore = Math.min(100, Math.max(15, Math.round(115 - st.recoilKick * 42)));
    const mobilityScore = Math.min(100, Math.round(st.moveSpeedMult * 78));
    const stealthScore = Math.min(100, Math.max(10, Math.round(180 - st.soundDb)));
    return {
      stats: st,
      damageScore,
      fireRateScore,
      stoppingPowerScore,
      stoppingPowerTier,
      controlScore,
      mobilityScore,
      stealthScore,
    };
  };

  const equippedTelemetry = computeWeaponTelemetry(loadout);

  // Active 3D workbench loadout uses inspectedChassis so previewing an unequipped weapon works cleanly
  const inspectLoadout: WeaponLoadout = { ...loadout, chassis: inspectedChassis };
  const inspectTelemetry = computeWeaponTelemetry(inspectLoadout);

  const updateInspectAttachment = (patch: Partial<WeaponLoadout>) => {
    soundEngine.playUiSelect();
    const updated: WeaponLoadout = { ...loadout, chassis: inspectedChassis, ...patch };
    onChangeLoadout(updated);
  };

  // === VIEW 2: 3D INSPECTION & ATTACHMENT WORKBENCH ===
  if (viewMode === 'inspect3d') {
    const st = inspectTelemetry.stats;
    const isInspectingEquipped = inspectedChassis === loadout.chassis;

    return (
      <div
        style={hasLobbySidebar ? { paddingLeft: sidebarLayout.contentPaddingLeftCss } : undefined}
        className="fixed inset-0 z-[9994] pointer-events-none flex items-stretch"
      >
        {/* Open Left 3D Inspection Orbit Zone */}
        <div
          data-testid="armory-orbit-zone"
          onPointerDown={handleOrbitDown}
          onPointerMove={handleOrbitMove}
          onPointerUp={handleOrbitEnd}
          onPointerCancel={handleOrbitEnd}
          className="flex-1 h-full pointer-events-auto touch-none cursor-grab active:cursor-grabbing relative select-none"
        >
          {/* Top-Left Back to Grid Button */}
          <div className={`absolute pointer-events-auto ${isSmallViewport ? 'top-2.5 left-2.5' : 'top-5 left-5'}`}>
            <button
              type="button"
              data-testid="armory-back-to-grid"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleBackToGrid}
              className={`ui-press-tween rounded bg-[#0c1118]/90 hover:bg-[#151d28] border border-zinc-700/80 hover:border-amber-400/60 text-zinc-200 hover:text-amber-200 font-display font-semibold uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer ${
                isSmallViewport ? 'px-2.5 py-1.5 min-h-[34px] text-[11px]' : 'px-3.5 py-2 min-h-[42px] text-xs'
              }`}
            >
              <ArrowLeft className={isSmallViewport ? 'w-3.5 h-3.5 text-amber-400' : 'w-4 h-4 text-amber-400'} />
              <span>{tr.armory.backToGrid}</span>
            </button>
          </div>

          <div
            className={`absolute pointer-events-none flex items-center gap-1.5 rounded bg-[#090d14]/70 border border-zinc-700/50 font-mono-hud text-zinc-300 uppercase tracking-wider ${
              isSmallViewport
                ? 'bottom-2.5 left-2.5 px-2 py-1 text-[10px]'
                : 'bottom-6 left-6 px-3 py-1.5 text-[11px]'
            }`}
          >
            <Rotate3d className="w-3.5 h-3.5 text-amber-400" />
            <span className={isSmallViewport ? 'hidden' : 'inline'}>{tr.armory.dragHintDesktop}</span>
            <span className={isSmallViewport ? 'inline' : 'hidden'}>{tr.armory.dragHintMobile}</span>
          </div>
        </div>

        {/* Right-Docked Customization Workbench Panel */}
        <div className={`flex items-stretch shrink-0 ${isSmallViewport ? 'p-1.5' : 'p-4'}`}>
          <div
            data-testid="weapon-workbench-panel"
            className={`pointer-events-auto bg-[#0e131a]/95 border border-zinc-700/80 rounded-lg flex flex-col max-h-full overflow-hidden shadow-2xl ${
              isSmallViewport
                ? 'w-[54vw] min-w-[205px] max-w-[340px]'
                : 'w-[370px] lg:w-[415px]'
            }`}
            role="dialog"
            aria-label={tr.armory.title}
          >
            {/* Header */}
            <div
              className={`flex items-center justify-between border-b border-zinc-800 ${
                isSmallViewport ? 'px-3 py-2' : 'px-5 py-4'
              }`}
            >
              <div className="min-w-0">
                <h2
                  className={`font-display font-bold text-zinc-100 tracking-wide uppercase truncate ${
                    isSmallViewport ? 'text-sm' : 'text-lg'
                  }`}
                >
                  {tr.armory.title}
                </h2>
                <p
                  className={`font-mono-hud text-amber-300/90 truncate ${
                    isSmallViewport ? 'text-[10px]' : 'text-xs'
                  }`}
                >
                  {st.name} · {st.caliber}
                </p>
              </div>
              <button
                type="button"
                onClick={triggerAnimatedClose}
                aria-label={tr.armory.done}
                className={`flex items-center justify-center rounded bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer shrink-0 ${
                  isSmallViewport ? 'w-8 h-8' : 'min-w-[44px] min-h-[44px]'
                }`}
              >
                <X className={isSmallViewport ? 'w-4 h-4' : 'w-5 h-5'} />
              </button>
            </div>

            {/* Scrollable Attachments */}
            <div
              ref={workbenchScrollRef}
              className={`flex-1 overflow-y-auto no-scrollbar ${
                isSmallViewport ? 'px-3 py-2.5 space-y-3' : 'px-5 py-4 space-y-5'
              }`}
            >
              {/* Quick Chassis Switcher */}
              <div>
                <div className={`font-mono-hud text-zinc-400 uppercase ${isSmallViewport ? 'text-[10px] mb-1.5' : 'text-xs mb-2'}`}>
                  {tr.armory.platform}
                </div>
                <div className={`grid ${isSmallViewport ? 'grid-cols-2 gap-1.5' : 'grid-cols-2 gap-2'}`}>
                  {chassisOptions.map((opt) => {
                    const active = inspectedChassis === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`chassis-${opt.id}`}
                        onClick={() => {
                          soundEngine.playUiSelect();
                          setInspectedChassis(opt.id);
                          onChangeLoadout({ ...loadout, chassis: opt.id });
                        }}
                        className={`text-left rounded border transition-colors cursor-pointer ${
                          isSmallViewport ? 'p-1.5 min-h-[38px]' : 'p-2.5 min-h-[46px]'
                        } ${
                          active
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        <div className={`font-display font-semibold leading-tight truncate ${isSmallViewport ? 'text-[11px]' : 'text-xs'}`}>
                          {opt.label}
                        </div>
                        <div className={`text-zinc-400 mt-0.5 leading-tight truncate ${isSmallViewport ? 'text-[9px]' : 'text-[11px]'}`}>{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optic */}
              <div ref={workbenchAttachmentsRef}>
                <div className={`font-mono-hud text-zinc-400 uppercase ${isSmallViewport ? 'text-[10px] mb-1.5' : 'text-xs mb-2'}`}>
                  {tr.armory.optic}
                </div>
                <div className={`grid ${isSmallViewport ? 'grid-cols-3 gap-1.5' : 'grid-cols-3 gap-2'}`}>
                  {opticOptions.map((opt) => {
                    const active = loadout.optic === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateInspectAttachment({ optic: opt.id })}
                        className={`font-medium rounded border transition-colors cursor-pointer truncate ${
                          isSmallViewport ? 'px-1.5 py-1.5 min-h-[34px] text-[10px]' : 'px-2.5 py-2.5 min-h-[44px] text-xs'
                        } ${
                          active
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Muzzle */}
              <div>
                <div className={`font-mono-hud text-zinc-400 uppercase ${isSmallViewport ? 'text-[10px] mb-1.5' : 'text-xs mb-2'}`}>
                  {tr.armory.muzzle}
                </div>
                {st.integralSuppressor ? (
                  <div
                    data-testid="integral-suppressor-badge"
                    className={`rounded border border-emerald-500/45 bg-emerald-500/10 text-emerald-200 ${
                      isSmallViewport ? 'p-2' : 'p-3'
                    }`}
                  >
                    <div className={`flex items-center gap-2 font-mono-hud font-bold uppercase tracking-wider ${isSmallViewport ? 'text-[10px]' : 'text-xs'}`}>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{tr.armory.integralMuzzleTag}</span>
                    </div>
                    <p className={`text-emerald-200/80 mt-1 leading-snug ${isSmallViewport ? 'text-[10px]' : 'text-[11px]'}`}>
                      {tr.armory.integralMuzzleNote}
                    </p>
                  </div>
                ) : (
                  <div className={`grid ${isSmallViewport ? 'grid-cols-3 gap-1.5' : 'grid-cols-3 gap-2'}`}>
                    {muzzleOptions.map((opt) => {
                      const active = loadout.muzzle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateInspectAttachment({ muzzle: opt.id })}
                          className={`font-medium rounded border transition-colors cursor-pointer truncate ${
                            isSmallViewport ? 'px-1.5 py-1.5 min-h-[34px] text-[10px]' : 'px-2.5 py-2.5 min-h-[44px] text-xs'
                          } ${
                            active
                              ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                              : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Underbarrel */}
              <div>
                <div className={`font-mono-hud text-zinc-400 uppercase ${isSmallViewport ? 'text-[10px] mb-1.5' : 'text-xs mb-2'}`}>
                  {tr.armory.underbarrel}
                </div>
                <div className={`grid ${isSmallViewport ? 'grid-cols-3 gap-1.5' : 'grid-cols-3 gap-2'}`}>
                  {underbarrelOptions.map((opt) => {
                    const active = loadout.underbarrel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateInspectAttachment({ underbarrel: opt.id })}
                        className={`font-medium rounded border transition-colors cursor-pointer truncate ${
                          isSmallViewport ? 'px-1.5 py-1.5 min-h-[34px] text-[10px]' : 'px-2.5 py-2.5 min-h-[44px] text-xs'
                        } ${
                          active
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flashlight */}
              <div>
                <div className={`font-mono-hud text-zinc-400 uppercase ${isSmallViewport ? 'text-[10px] mb-1.5' : 'text-xs mb-2'}`}>
                  {tr.armory.flashlight}
                </div>
                <div className={`grid grid-cols-2 ${isSmallViewport ? 'gap-1.5' : 'gap-2'}`}>
                  {lightOptions.map((opt) => {
                    const active = loadout.flashlight === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateInspectAttachment({ flashlight: opt.id })}
                        className={`font-medium rounded border transition-colors cursor-pointer truncate ${
                          isSmallViewport ? 'px-2 py-1.5 min-h-[34px] text-[10px]' : 'px-3 py-2.5 min-h-[44px] text-xs'
                        } ${
                          active
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ballistic Telemetry Bars */}
              <div className={`border-t border-zinc-800 ${isSmallViewport ? 'pt-2.5 space-y-2' : 'pt-3 space-y-2.5'}`}>
                <div className="flex items-center justify-between text-[11px] font-mono-hud pb-1 border-b border-zinc-800/70">
                  <span className="text-zinc-400 uppercase">{tr.armory.magazine}</span>
                  <span data-testid="armory-mag-readout" className="text-amber-300 font-semibold tabular-nums">
                    {st.magSize}/{st.initialReserve} ({st.magSize} {tr.armory.roundsShort})
                  </span>
                </div>
                <StatBar
                  label={tr.armory.damage}
                  value={inspectTelemetry.damageScore}
                  readout={`${st.damage * st.pellets} DMG`}
                  testId="armory-stat-damage"
                />
                <StatBar
                  label={tr.armory.stoppingPower}
                  value={inspectTelemetry.stoppingPowerScore}
                  readout={`${inspectTelemetry.stoppingPowerScore}% · ${inspectTelemetry.stoppingPowerTier}`}
                  testId="armory-stat-stopping-power"
                />
                <StatBar
                  label={tr.armory.recoilControl}
                  value={inspectTelemetry.controlScore}
                  readout={`${st.fireRateRpm} RPM`}
                />
                <StatBar
                  label={tr.armory.mobility}
                  value={inspectTelemetry.mobilityScore}
                  readout={`${Math.round(st.moveSpeedMult * 100)}%`}
                />
                <StatBar
                  label={tr.armory.acousticSignature}
                  value={inspectTelemetry.stealthScore}
                  readout={`${st.soundDb} dB`}
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div
              className={`border-t border-zinc-800 flex items-center justify-between gap-1.5 bg-[#0a0e13] ${
                isSmallViewport ? 'px-3 py-2' : 'px-5 py-3.5'
              }`}
            >
              {!isInspectingEquipped ? (
                <button
                  type="button"
                  onClick={() => handleEquipChassis(inspectedChassis)}
                  className={`ui-press-tween font-display font-bold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded cursor-pointer ${
                    isSmallViewport ? 'px-2.5 py-1.5 min-h-[34px] text-[10px]' : 'px-4 py-2.5 min-h-[44px] text-xs'
                  }`}
                >
                  {tr.armory.actionEquip}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBackToGrid}
                  className={`ui-press-tween font-medium text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-700 rounded cursor-pointer ${
                    isSmallViewport ? 'px-2.5 py-1.5 min-h-[34px] text-[10px]' : 'px-3.5 py-2.5 min-h-[44px] text-xs'
                  }`}
                >
                  {tr.armory.backToGrid}
                </button>
              )}

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={triggerAnimatedClose}
                  className={`font-medium text-zinc-300 hover:text-white bg-zinc-800 rounded transition-colors cursor-pointer ${
                    isSmallViewport ? 'px-2.5 py-1.5 min-h-[34px] text-[10px]' : 'px-4 py-2.5 min-h-[44px] text-xs'
                  }`}
                >
                  {tr.armory.done}
                </button>
                {onDeploy && (
                  <button
                    type="button"
                    disabled={deployDisabled}
                    onClick={() => {
                      if (deployDisabled) return;
                      soundEngine.playUiPlayConfirm();
                      if (!isInspectingEquipped) {
                        onChangeLoadout({ ...loadout, chassis: inspectedChassis });
                      }
                      onDeploy();
                    }}
                    className={`font-display font-bold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 rounded transition-colors cursor-pointer ${
                      isSmallViewport ? 'px-3 py-1.5 min-h-[34px] text-[10px]' : 'px-5 py-2.5 min-h-[44px] text-xs'
                    }`}
                  >
                    {tr.armory.deployWithLoadout}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === VIEW 1: WEAPON GRID & CONTEXT MENU ===
  const activePropertiesTelemetry = propertiesChassis
    ? computeWeaponTelemetry({ ...loadout, chassis: propertiesChassis })
    : null;
  const activePropertiesMeta = propertiesChassis ? getChassisMeta(propertiesChassis) : null;

  const menuWidth = 228;
  const menuHeight = 244;
  const minMenuLeft = hasLobbySidebar
    ? sidebarLayout.railWidthPx + sidebarLayout.railOffsetPx + 8
    : 12;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const clampedMenuLeft = contextMenu
    ? Math.max(minMenuLeft, Math.min(viewportW - menuWidth - 12, contextMenu.anchorX - menuWidth * 0.5))
    : 0;
  const clampedMenuTop = contextMenu
    ? Math.max(12, Math.min(viewportH - menuHeight - 12, contextMenu.anchorY - 24))
    : 0;

  const gridModal = (
    <div
      ref={gridDialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={tr.armory.gridTitle}
      data-testid="armory-grid-modal"
      style={hasLobbySidebar ? { paddingLeft: sidebarLayout.contentPaddingLeftCss } : undefined}
      className="fixed inset-0 z-[9994] flex flex-col w-full h-full bg-[#070a0f]/88 backdrop-blur-md overflow-hidden"
    >
      {/* Subtle Tactical Amber Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 22% 10%, rgba(245, 158, 11, 0.08) 0%, rgba(10, 14, 20, 0) 62%)',
        }}
      />

      <div
        ref={gridContentRef}
        className="relative z-10 flex flex-col w-full h-full max-w-[1380px] mx-auto"
      >
        {/* Top Header */}
        <header
          className={`shrink-0 flex items-center justify-between border-b border-zinc-800/80 bg-[#080c12]/80 ${
            isSmallViewport
              ? 'gap-2 px-2.5 py-1.5 pt-[max(0.35rem,env(safe-area-inset-top))]'
              : 'gap-3 px-6 sm:px-8 py-4 pt-[max(1rem,env(safe-area-inset-top))]'
          }`}
        >
          <div className="min-w-0">
            <div
              className={`flex items-center gap-1.5 font-mono-hud tracking-[0.14em] uppercase text-amber-400 ${
                isSmallViewport ? 'text-[9px]' : 'text-[10px]'
              }`}
            >
              <span>AXON-4</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="truncate text-zinc-300">
                {equippedTelemetry.stats.name} · {equippedTelemetry.stats.caliber}
              </span>
            </div>
            <h1
              className={`font-display font-bold uppercase tracking-wider text-zinc-50 truncate leading-tight ${
                isSmallViewport ? 'text-sm' : 'text-xl sm:text-2xl'
              }`}
            >
              {tr.armory.gridTitle}
            </h1>
            {!isSmallViewport && (
              <p className="text-xs text-zinc-400 truncate mt-0.5">
                {tr.armory.gridSubtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            data-testid="armory-close-btn"
            onClick={triggerAnimatedClose}
            aria-label={tr.armory.done}
            className={`ui-press-tween shrink-0 flex items-center justify-center gap-1.5 rounded border border-zinc-700/80 bg-[#0e131b] hover:bg-[#171f2c] text-zinc-200 hover:text-white cursor-pointer ${
              isSmallViewport
                ? 'min-w-[34px] min-h-[34px] px-2'
                : 'min-w-[42px] min-h-[42px] px-3'
            }`}
          >
            <X className={isSmallViewport ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            {!isSmallViewport && (
              <span className="text-xs font-display font-semibold uppercase tracking-wider">
                {tr.armory.done}
              </span>
            )}
          </button>
        </header>

        {/* Scrollable 6x4 Weapon Grid (only real items rendered, zero empty slots) */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar ${
            isSmallViewport ? 'px-2.5 py-2' : 'px-5 sm:px-8 py-5'
          }`}
        >
          <div
            data-testid="armory-items-grid"
            className={
              isSmallViewport
                ? 'grid grid-cols-2 min-[620px]:grid-cols-4 min-[840px]:grid-cols-6 auto-rows-max gap-2'
                : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 auto-rows-max gap-3 lg:gap-3.5'
            }
          >
            {CHASSIS_ORDER.map((id) => {
              const meta = getChassisMeta(id);
              const equipped = loadout.chassis === id;
              const stats = computeWeaponStats({ ...loadout, chassis: id });
              const cardDamage = stats.damage * stats.pellets;

              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`chassis-${id}`}
                  onClick={(e) => openWeaponContextMenu(id, e)}
                  className={`ui-press-tween group relative flex flex-col justify-between rounded-lg border text-left overflow-hidden cursor-pointer ${
                    isSmallViewport ? 'p-2 min-h-[118px]' : 'p-3 min-h-[188px]'
                  } ${
                    equipped
                      ? 'bg-amber-500/12 border-amber-400/85 shadow-[0_0_26px_rgba(245,158,11,0.12)]'
                      : 'bg-[#0b0f15]/92 hover:bg-[#121822] border-zinc-800/85 hover:border-zinc-600'
                  }`}
                >
                  {/* Card Top Metadata & Active Equipped Indicator */}
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`font-mono-hud uppercase tracking-wider text-zinc-400 truncate ${
                        isSmallViewport ? 'text-[9px]' : 'text-[10px]'
                      }`}
                    >
                      {stats.caliber}
                    </span>
                    {equipped && (
                      <span
                        data-testid={`weapon-equipped-badge-${id}`}
                        className={`inline-flex items-center gap-0.5 rounded border border-amber-400/75 bg-amber-500/20 font-mono-hud font-semibold uppercase tracking-wider text-amber-300 shrink-0 ${
                          isSmallViewport ? 'px-1 py-0.5 text-[8px]' : 'px-1 py-0.5 text-[9px]'
                        }`}
                      >
                        <Check className={isSmallViewport ? 'w-2.5 h-2.5 stroke-[2.5]' : 'w-2.5 h-2.5 stroke-[2.5]'} />
                        <span>{tr.armory.equippedBadge}</span>
                      </span>
                    )}
                  </div>

                  {/* Tactical Vector Weapon Silhouette */}
                  <div
                    className={`flex items-center justify-center ${
                      isSmallViewport ? 'my-1 py-0.5' : 'my-2.5 py-1'
                    }`}
                  >
                    <WeaponSilhouetteSvg
                      chassis={id}
                      active={equipped}
                      className={`w-full transition-transform duration-200 group-hover:scale-[1.03] ${
                        isSmallViewport ? 'max-w-[136px] h-10' : 'max-w-[160px] h-16'
                      }`}
                    />
                  </div>

                  {/* Weapon Title & Quick Key Stats */}
                  <div>
                    <div
                      className={`font-display font-bold uppercase tracking-wide text-zinc-100 group-hover:text-white truncate leading-tight ${
                        isSmallViewport ? 'text-xs' : 'text-sm'
                      }`}
                    >
                      {meta.label}
                    </div>
                    <div
                      className={`font-mono-hud text-zinc-400 truncate ${
                        isSmallViewport ? 'text-[9px] mt-0' : 'text-[10px] mt-0.5'
                      }`}
                    >
                      {meta.sub}
                    </div>
                    <div
                      className={`border-t border-zinc-800/80 flex items-center justify-between gap-1 font-mono-hud text-zinc-400 tabular-nums whitespace-nowrap ${
                        isSmallViewport ? 'mt-1.5 pt-1 text-[9px]' : 'mt-2 pt-1.5 text-[9.5px]'
                      }`}
                    >
                      <span>{cardDamage} DMG</span>
                      <span>{stats.fireRateRpm} RPM</span>
                      <span>{stats.magSize} RDS</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Weapon Context Menu Overlay (Click Outside / Escape / Action Closes) */}
      {contextMenu && (
        <div
          data-testid="weapon-context-backdrop"
          onClick={() => setContextMenu(null)}
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px]"
        >
          <div
            ref={contextMenuRef}
            role="menu"
            data-testid="weapon-context-menu"
            onClick={(e) => e.stopPropagation()}
            style={
              isSmallViewport
                ? undefined
                : {
                    left: `${clampedMenuLeft}px`,
                    top: `${clampedMenuTop}px`,
                    width: `${menuWidth}px`,
                  }
            }
            className={
              isSmallViewport
                ? 'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(84vw,248px)] rounded-lg border border-amber-400/55 bg-[#0c1118]/96 shadow-2xl overflow-hidden'
                : 'fixed rounded-lg border border-amber-400/55 bg-[#0c1118]/96 shadow-2xl overflow-hidden'
            }
          >
            <div
              className={`border-b border-zinc-800/90 bg-[#080c12]/90 flex items-center justify-between gap-2 ${
                isSmallViewport ? 'px-3 py-2' : 'px-3.5 py-2.5'
              }`}
            >
              <div className="min-w-0">
                <div className="font-display font-bold text-xs sm:text-sm uppercase tracking-wide text-zinc-100 truncate">
                  {getChassisMeta(contextMenu.chassis).label}
                </div>
                <div className="font-mono-hud text-[10px] text-amber-300/85 truncate">
                  {computeWeaponStats({ ...loadout, chassis: contextMenu.chassis }).caliber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContextMenu(null)}
                aria-label={tr.armory.close}
                className="w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className={isSmallViewport ? 'p-1 flex flex-col gap-0.5' : 'p-1.5 flex flex-col gap-1'}>
              <button
                type="button"
                role="menuitem"
                data-testid="weapon-action-view3d"
                onClick={() => handleEnterInspect3D(contextMenu.chassis)}
                className={`ui-press-tween w-full rounded text-left text-xs font-medium text-zinc-100 hover:bg-amber-500/18 hover:text-amber-200 flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isSmallViewport ? 'px-2.5 py-2 min-h-[36px]' : 'px-3 py-2.5 min-h-[42px]'
                }`}
              >
                <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{tr.armory.actionView3D}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid="weapon-action-customize"
                onClick={() => handleEnterCustomize(contextMenu.chassis)}
                className={`ui-press-tween w-full rounded text-left text-xs font-medium text-zinc-100 hover:bg-amber-500/18 hover:text-amber-200 flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isSmallViewport ? 'px-2.5 py-2 min-h-[36px]' : 'px-3 py-2.5 min-h-[42px]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{tr.armory.actionCustomize}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid="weapon-action-equip"
                onClick={() => handleEquipChassis(contextMenu.chassis)}
                className={`ui-press-tween w-full rounded text-left text-xs font-medium text-zinc-100 hover:bg-amber-500/18 hover:text-amber-200 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isSmallViewport ? 'px-2.5 py-2 min-h-[36px]' : 'px-3 py-2.5 min-h-[42px]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{tr.armory.actionEquip}</span>
                </span>
                {loadout.chassis === contextMenu.chassis && (
                  <span className="font-mono-hud text-[10px] uppercase text-amber-400">
                    {tr.armory.equippedBadge}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid="weapon-action-properties"
                onClick={() => {
                  const target = contextMenu.chassis;
                  setContextMenu(null);
                  soundEngine.playGearClick(1.04);
                  setPropertiesChassis(target);
                }}
                className={`ui-press-tween w-full rounded text-left text-xs font-medium text-zinc-100 hover:bg-amber-500/18 hover:text-amber-200 flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isSmallViewport ? 'px-2.5 py-2 min-h-[36px]' : 'px-3 py-2.5 min-h-[42px]'
                }`}
              >
                <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{tr.armory.actionProperties}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Weapon Properties Modal Panel */}
      {propertiesChassis && activePropertiesTelemetry && activePropertiesMeta && (
        <div
          data-testid="weapon-properties-backdrop"
          onClick={() => setPropertiesChassis(null)}
          className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] flex items-center justify-center ${
            isSmallViewport ? 'p-2.5' : 'p-4'
          }`}
        >
          <div
            ref={propertiesPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label={tr.armory.propertiesTitle}
            data-testid="weapon-properties-panel"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-full flex flex-col rounded-lg border border-zinc-700/90 bg-[#0b1017]/98 shadow-2xl overflow-hidden"
          >
            <div
              className={`shrink-0 border-b border-zinc-800 flex items-center justify-between gap-2 bg-[#080c12] ${
                isSmallViewport ? 'px-3 py-2' : 'px-4 py-3'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[9px] font-mono-hud uppercase tracking-widest text-amber-400">
                  {tr.armory.propertiesTitle}
                </div>
                <h3
                  className={`font-display font-bold uppercase tracking-wide text-zinc-50 truncate ${
                    isSmallViewport ? 'text-sm' : 'text-base'
                  }`}
                >
                  {activePropertiesMeta.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPropertiesChassis(null)}
                aria-label={tr.armory.close}
                className={`flex items-center justify-center rounded border border-zinc-700/70 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer shrink-0 ${
                  isSmallViewport ? 'w-8 h-8' : 'w-9 h-9'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`flex-1 min-h-0 overflow-y-auto no-scrollbar ${
                isSmallViewport ? 'p-3 space-y-2' : 'p-4 space-y-3'
              }`}
            >
              <div
                className={`grid grid-cols-2 gap-2 rounded border border-zinc-800/80 bg-[#080b10] text-xs font-mono-hud ${
                  isSmallViewport ? 'p-2' : 'p-2.5'
                }`}
              >
                <div>
                  <div className="text-[10px] text-zinc-500 uppercase">{tr.armory.caliberLabel}</div>
                  <div className="text-zinc-100 font-semibold mt-0.5 truncate">
                    {activePropertiesTelemetry.stats.caliber}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500 uppercase">{tr.armory.magazine}</div>
                  <div className="text-amber-300 font-semibold mt-0.5 tabular-nums">
                    {activePropertiesTelemetry.stats.magSize}/{activePropertiesTelemetry.stats.initialReserve}{' '}
                    ({tr.armory.roundsShort})
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <StatBar
                  label={tr.armory.damage}
                  value={activePropertiesTelemetry.damageScore}
                  readout={`${activePropertiesTelemetry.stats.damage * activePropertiesTelemetry.stats.pellets} DMG`}
                  testId="properties-stat-damage"
                />
                <StatBar
                  label={tr.armory.fireRate}
                  value={activePropertiesTelemetry.fireRateScore}
                  readout={`${activePropertiesTelemetry.stats.fireRateRpm} RPM`}
                />
                <StatBar
                  label={tr.armory.recoilControl}
                  value={activePropertiesTelemetry.controlScore}
                  readout={`${activePropertiesTelemetry.controlScore}%`}
                />
                <StatBar
                  label={tr.armory.mobility}
                  value={activePropertiesTelemetry.mobilityScore}
                  readout={`${Math.round(activePropertiesTelemetry.stats.moveSpeedMult * 100)}%`}
                />
                <StatBar
                  label={tr.armory.stoppingPower}
                  value={activePropertiesTelemetry.stoppingPowerScore}
                  readout={`${activePropertiesTelemetry.stoppingPowerScore}% · ${activePropertiesTelemetry.stoppingPowerTier}`}
                />
                <StatBar
                  label={tr.armory.acousticSignature}
                  value={activePropertiesTelemetry.stealthScore}
                  readout={`${activePropertiesTelemetry.stats.soundDb} dB`}
                />
              </div>
            </div>

            <div className="px-4 py-3 border-t border-zinc-800 bg-[#080c12] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleEnterInspect3D(propertiesChassis)}
                className="ui-press-tween px-3.5 py-2 min-h-[40px] rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-display font-semibold uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-amber-400" />
                <span>{tr.armory.actionView3D}</span>
              </button>

              <div className="flex items-center gap-2">
                {loadout.chassis !== propertiesChassis && (
                  <button
                    type="button"
                    onClick={() => {
                      handleEquipChassis(propertiesChassis);
                      setPropertiesChassis(null);
                    }}
                    className="ui-press-tween px-4 py-2 min-h-[40px] rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
                  >
                    {tr.armory.actionEquip}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPropertiesChassis(null)}
                  className="ui-press-tween px-3.5 py-2 min-h-[40px] rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  {tr.armory.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(gridModal, document.body);
  }
  return gridModal;
};

const WeaponSilhouetteSvg: React.FC<{
  chassis: WeaponChassisId;
  active: boolean;
  className?: string;
}> = ({ chassis, active, className = '' }) => {
  const stroke = active ? '#fbbf24' : '#cbd5e1';
  const accent = '#f59e0b';
  const fill = active ? '#1e2430' : '#141a24';

  return (
    <svg
      viewBox="0 0 240 80"
      className={className}
      aria-hidden="true"
    >
      {chassis === 'mk18' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" fill={fill}>
          {/* Stock + Receiver + Rail + Suppressor + Magazine */}
          <path d="M18 30 L52 30 L52 44 L22 50 L18 46 Z" />
          <rect x="52" y="27" width="66" height="16" rx="1.5" />
          <rect x="74" y="19" width="24" height="8" rx="1" stroke={accent} />
          <rect x="118" y="29" width="56" height="11" rx="1" />
          <rect x="174" y="32" width="44" height="6.5" rx="1" fill="#0d1118" />
          <path d="M84 43 L98 43 L92 67 L78 65 Z" />
          <path d="M62 43 L68 43 L62 60 L54 58 Z" />
          <rect x="132" y="40" width="9" height="14" rx="1" />
        </g>
      )}
      {chassis === 'mp7' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" fill={fill}>
          {/* Compact PDW Chassis + Extended Stick Mag + Red Dot */}
          <path d="M40 31 L56 31 L56 43 L40 43 Z" />
          <rect x="56" y="25" width="94" height="18" rx="2" />
          <rect x="86" y="17" width="20" height="8" rx="1" stroke={accent} />
          <rect x="150" y="30" width="38" height="7" rx="1" fill="#0d1118" />
          <path d="M88 43 L99 43 L93 69 L82 67 Z" />
          <path d="M124 43 L133 43 L130 57 L122 57 Z" />
        </g>
      )}
      {chassis === 'benelli' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" fill={fill}>
          {/* Tactical Shotgun Stock + Receiver + Long Barrel & Tube */}
          <path d="M16 37 L54 32 L58 46 L20 55 Z" />
          <rect x="54" y="28" width="58" height="14" rx="1.5" />
          <rect x="70" y="22" width="18" height="6" rx="1" stroke={accent} />
          <rect x="112" y="29" width="104" height="5.5" rx="1" />
          <rect x="112" y="36" width="92" height="5" rx="1" />
          <rect x="118" y="35" width="44" height="8" rx="1.5" />
        </g>
      )}
      {chassis === 'vykhlop' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" fill={fill}>
          {/* Bullpup Heavy Receiver + Large Integral Suppressor + Rear Mag */}
          <rect x="24" y="27" width="98" height="20" rx="2" />
          <rect x="64" y="17" width="30" height="10" rx="1" stroke={accent} />
          <rect x="122" y="26" width="96" height="15" rx="2.5" fill="#0d1118" />
          <path d="M36 47 L58 47 L56 68 L36 68 Z" />
          <path d="M78 47 L88 47 L82 64 L73 62 Z" />
          <line x1="142" y1="26" x2="142" y2="41" stroke={accent} strokeOpacity="0.6" />
          <line x1="168" y1="26" x2="168" y2="41" stroke={accent} strokeOpacity="0.6" />
        </g>
      )}
    </svg>
  );
};

const StatBar: React.FC<{
  label: string;
  value: number;
  readout: string;
  testId?: string;
}> = ({ label, value, readout, testId }) => (
  <div data-testid={testId}>
    <div className="flex justify-between text-xs font-mono-hud mb-1">
      <span className="text-zinc-400">{label}</span>
      <span className="text-zinc-200 tabular-nums">{readout}</span>
    </div>
    <div className="h-1.5 bg-zinc-800 rounded-sm overflow-hidden">
      <div
        className="h-full bg-amber-500 transition-all duration-150"
        style={{ width: `${Math.max(8, Math.min(100, value))}%` }}
      />
    </div>
  </div>
);
