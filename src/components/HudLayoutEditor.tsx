import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  Flashlight,
  Pause,
  RotateCcw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import {
  TouchAdsFireIcon,
  TouchAdsIcon,
  TouchCrouchIcon,
  TouchFireIcon,
  TouchFireZoneIcon,
  TouchJumpIcon,
  TouchLeanLeftIcon,
  TouchLeanRightIcon,
  TouchMoveRingOverlay,
  TouchReloadIcon,
} from './TacticalHudIcons';
import { getTranslations } from '../game/i18n';
import {
  DEFAULT_HUD_LAYOUT,
  HUD_CONTROL_IDS,
  HUD_OPACITY_MAX,
  HUD_OPACITY_MIN,
  HUD_SCALE_MAX,
  HUD_SCALE_MIN,
  clampHudControlLayout,
  cloneDefaultHudLayout,
  computeHudDragPercent,
  decodeHudLayout,
  encodeHudLayout,
} from '../game/rules';
import { easeInOutQuad, easeOutBack, easeOutCubic, tweenValues } from '../game/uiTween';
import { CustomHudLayout, HudControlId, LanguageCode } from '../game/types';
import { useFullViewportLock } from '../hooks/useFullViewportLock';

interface HudLayoutEditorProps {
  lang: LanguageCode;
  initialLayout: CustomHudLayout;
  onSave: (layout: CustomHudLayout) => void;
  onCancel: () => void;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export const HudLayoutEditor: React.FC<HudLayoutEditorProps> = ({
  lang,
  initialLayout,
  onSave,
  onCancel,
}) => {
  const tr = getTranslations(lang);
  const [draft, setDraft] = useState<CustomHudLayout>(() => {
    const copy = {} as CustomHudLayout;
    for (const id of HUD_CONTROL_IDS) {
      copy[id] = { ...initialLayout[id] };
    }
    return copy;
  });
  const [selectedId, setSelectedId] = useState<HudControlId>('fireButton');
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteDraft, setPasteDraft] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const panelBodyRef = useRef<HTMLDivElement | null>(null);
  const panelInnerRef = useRef<HTMLDivElement | null>(null);
  const panelHasMountedRef = useRef(false);
  const closingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    id: HudControlId;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
  } | null>(null);

  useFullViewportLock(rootRef);

  // Smooth scale + fade entrance tween on open
  useLayoutEffect(() => {
    const rootEl = rootRef.current;
    const canvasEl = canvasRef.current;
    if (!rootEl || !canvasEl) return;

    rootEl.style.opacity = '0';
    canvasEl.style.transform = 'scale(0.955)';
    const handle = tweenValues({
      from: { opacity: 0, scaleProgress: 0 },
      to: { opacity: 1, scaleProgress: 1 },
      durationMs: 210,
      easing: easeOutCubic,
      onUpdate: ({ opacity }, raw) => {
        if (!rootRef.current || !canvasRef.current) return;
        rootRef.current.style.opacity = opacity.toFixed(3);
        const s = 0.955 + 0.045 * easeOutBack(raw, 1.25);
        canvasRef.current.style.transform = `scale(${s.toFixed(4)})`;
      },
      onComplete: () => {
        if (rootRef.current) rootRef.current.style.opacity = '1';
        if (canvasRef.current) canvasRef.current.style.transform = '';
      },
    });
    return () => handle.cancel();
  }, []);

  // Smooth slide/height tween when collapsing or expanding the top inspector drawer
  useEffect(() => {
    const bodyEl = panelBodyRef.current;
    const innerEl = panelInnerRef.current;
    if (!bodyEl || !innerEl) return;

    if (!panelHasMountedRef.current) {
      panelHasMountedRef.current = true;
      bodyEl.style.height = panelCollapsed ? '0px' : 'auto';
      bodyEl.style.opacity = panelCollapsed ? '0' : '1';
      bodyEl.style.transform = panelCollapsed ? 'translateY(-8px)' : 'translateY(0px)';
      return;
    }

    const startHeight =
      bodyEl.style.height === 'auto'
        ? innerEl.scrollHeight
        : parseFloat(bodyEl.style.height || '0') || 0;
    const targetHeight = panelCollapsed ? 0 : innerEl.scrollHeight;
    const startOpacity = parseFloat(bodyEl.style.opacity || (panelCollapsed ? '1' : '0')) || 0;
    const targetOpacity = panelCollapsed ? 0 : 1;

    bodyEl.style.height = `${startHeight}px`;
    const handle = tweenValues({
      from: { height: startHeight, opacity: startOpacity, y: panelCollapsed ? 0 : -8 },
      to: { height: targetHeight, opacity: targetOpacity, y: panelCollapsed ? -8 : 0 },
      durationMs: 220,
      easing: easeInOutQuad,
      onUpdate: ({ height, opacity, y }) => {
        if (!panelBodyRef.current) return;
        panelBodyRef.current.style.height = `${Math.max(0, height).toFixed(1)}px`;
        panelBodyRef.current.style.opacity = opacity.toFixed(3);
        panelBodyRef.current.style.transform = `translateY(${y.toFixed(1)}px)`;
      },
      onComplete: () => {
        if (!panelBodyRef.current) return;
        panelBodyRef.current.style.height = panelCollapsed ? '0px' : 'auto';
        panelBodyRef.current.style.opacity = panelCollapsed ? '0' : '1';
        panelBodyRef.current.style.transform = panelCollapsed ? 'translateY(-8px)' : '';
      },
    });
    return () => handle.cancel();
  }, [panelCollapsed]);

  const triggerAnimatedClose = (done: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    const rootEl = rootRef.current;
    const canvasEl = canvasRef.current;
    if (!rootEl || !canvasEl) {
      done();
      return;
    }
    tweenValues({
      from: { opacity: 1, scale: 1 },
      to: { opacity: 0, scale: 0.96 },
      durationMs: 145,
      easing: easeInOutQuad,
      onUpdate: ({ opacity, scale }) => {
        if (rootRef.current) rootRef.current.style.opacity = opacity.toFixed(3);
        if (canvasRef.current) canvasRef.current.style.transform = `scale(${scale.toFixed(4)})`;
      },
      onComplete: done,
    });
  };

  const encodedCode = useMemo(() => encodeHudLayout(draft), [draft]);
  const selectedCfg = draft[selectedId];

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  const updateSelected = (patch: Partial<{ xPct: number; yPct: number; scale: number; opacity: number }>) => {
    setDraft((prev) => ({
      ...prev,
      [selectedId]: clampHudControlLayout({ ...prev[selectedId], ...patch }, DEFAULT_HUD_LAYOUT[selectedId]),
    }));
  };

  const handleControlPointerDown = (
    id: HudControlId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startXPct: draft[id].xPct,
      startYPct: draft[id].yPct,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const handleControlPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const width = rect?.width || window.innerWidth;
    const height = rect?.height || window.innerHeight;
    const nextPos = computeHudDragPercent({
      startXPct: drag.startXPct,
      startYPct: drag.startYPct,
      startClientX: drag.startClientX,
      startClientY: drag.startClientY,
      clientX: e.clientX,
      clientY: e.clientY,
      containerWidth: width,
      containerHeight: height,
    });

    setDraft((prev) => ({
      ...prev,
      [drag.id]: clampHudControlLayout(
        {
          ...prev[drag.id],
          xPct: nextPos.xPct,
          yPct: nextPos.yPct,
        },
        DEFAULT_HUD_LAYOUT[drag.id]
      ),
    }));
  };

  const handleControlPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const applyEncodedLayout = (raw: string, sourceLabel: string) => {
    const decoded = decodeHudLayout(raw);
    if (!decoded.ok) {
      showToast('error', decoded.error);
      return false;
    }
    setDraft(decoded.layout);
    setPasteBoxOpen(false);
    setPasteDraft('');
    showToast('success', `${sourceLabel} imported successfully.`);
    return true;
  };

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(encodedCode);
        showToast('success', tr.hudEditor.toastCopied);
        return;
      }
    } catch {
      // fall through to legacy selection copy
    }

    try {
      const temp = document.createElement('textarea');
      temp.value = encodedCode;
      temp.setAttribute('readonly', 'true');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(temp);
      if (copied) {
        showToast('success', tr.hudEditor.toastCopied);
      } else {
        showToast('error', tr.hudEditor.toastClipboardBlocked);
      }
    } catch {
      showToast('error', tr.hudEditor.toastClipboardBlocked);
    }
  };

  const handlePasteCode = async () => {
    if (navigator.clipboard?.readText) {
      try {
        const clipText = await navigator.clipboard.readText();
        if (clipText && clipText.trim()) {
          applyEncodedLayout(clipText, 'HUD');
          return;
        }
      } catch {
        // Clipboard read blocked in sandboxed iframe — fall back to inline paste input
      }
    }
    setPasteBoxOpen((prev) => !prev);
  };

  const handleExportFile = () => {
    try {
      const blob = new Blob([encodedCode], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'axon4-hud-layout.a4hud';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('success', tr.hudEditor.toastExported);
    } catch {
      showToast('error', tr.hudEditor.toastExportFail);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      applyEncodedLayout(text, file.name);
    } catch {
      showToast('error', tr.hudEditor.toastFileReadFail);
    }
  };

  const handleResetDefault = () => {
    setDraft(cloneDefaultHudLayout());
    showToast('success', tr.hudEditor.toastResetAll);
  };

  const handleResetSingle = () => {
    setDraft((prev) => ({
      ...prev,
      [selectedId]: { ...DEFAULT_HUD_LAYOUT[selectedId] },
    }));
    showToast('success', `${tr.hudEditor.resetItem}: ${tr.hudEditor.controls[selectedId]}`);
  };

  const renderControlVisual = (id: HudControlId, isSelected: boolean) => {
    const ring = isSelected
      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#070a0f]'
      : 'ring-1 ring-white/15';

    switch (id) {
      case 'fireZone':
        return (
          <div
            className={`w-[38vw] max-w-[230px] h-[28vh] max-h-[175px] min-w-[120px] min-h-[86px] rounded-xl border-2 border-dashed border-amber-400/55 bg-amber-500/[0.07] text-amber-300/80 flex items-end justify-start p-2.5 ${ring}`}
          >
            <TouchFireZoneIcon className="w-5 h-5" />
          </div>
        );
      case 'moveJoystick':
        return (
          <div
            className={`w-28 h-28 rounded-full border-2 border-zinc-400/60 bg-[#0b0f15]/60 text-zinc-300 flex items-center justify-center relative ${ring}`}
          >
            <TouchMoveRingOverlay className="absolute inset-0 w-full h-full pointer-events-none" />
            <div className="w-12 h-12 rounded-full border bg-zinc-200/35 border-zinc-200/70 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-white/75" />
            </div>
          </div>
        );
      case 'fireButton':
        return (
          <div
            className={`w-24 h-24 rounded-full border-2 border-amber-400 bg-amber-500/30 text-amber-100 flex items-center justify-center ${ring}`}
          >
            <TouchFireIcon className="w-10 h-10" />
          </div>
        );
      case 'adsButton':
        return (
          <div
            className={`w-[66px] h-[62px] rounded-xl border border-zinc-500 bg-[#0e1319]/85 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <TouchAdsIcon className="w-8 h-8" />
          </div>
        );
      case 'reloadButton':
        return (
          <div
            className={`w-[56px] h-[56px] rounded-lg border border-zinc-600 bg-[#0e1319]/85 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <TouchReloadIcon className="w-7 h-7" />
          </div>
        );
      case 'adsFireButton':
        return (
          <div
            className={`w-[62px] h-[62px] rounded-xl border border-amber-400/75 bg-amber-500/20 text-amber-200 flex items-center justify-center ${ring}`}
          >
            <TouchAdsFireIcon className="w-8 h-8" />
          </div>
        );
      case 'crouchButton':
        return (
          <div
            className={`w-[56px] h-[56px] rounded-lg border border-zinc-600 bg-[#0e1319]/85 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <TouchCrouchIcon className="w-7 h-7" />
          </div>
        );
      case 'jumpButton':
        return (
          <div
            className={`w-[56px] h-[56px] rounded-lg border border-zinc-600 bg-[#0e1319]/85 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <TouchJumpIcon className="w-7 h-7" />
          </div>
        );
      case 'leanLeftButton':
        return (
          <div
            className={`w-[52px] h-[52px] rounded-lg border border-zinc-600 bg-[#0e1319]/85 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <TouchLeanLeftIcon className="w-6 h-6" />
          </div>
        );
      case 'leanRightButton':
        return (
          <div
            className={`w-[52px] h-[52px] rounded-lg border border-zinc-600 bg-[#0e1319]/85 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <TouchLeanRightIcon className="w-6 h-6" />
          </div>
        );
      case 'utilityBar':
        return (
          <div className={`flex items-center gap-1.5 p-1 rounded border border-zinc-600/70 bg-[#0e1319]/60 ${ring}`}>
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded border border-amber-400/50 bg-amber-500/15 text-amber-200 flex items-center justify-center">
              <Flashlight className="w-4 h-4" />
            </span>
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded border border-zinc-500/40 bg-[#0e1319]/50 text-zinc-200 flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </span>
          </div>
        );
      case 'pauseButton':
        return (
          <div
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded border border-zinc-500/50 bg-[#0e1319]/60 text-zinc-100 flex items-center justify-center ${ring}`}
          >
            <Pause className="w-4 h-4" />
          </div>
        );
    }
  };

  const editorContent = (
    <div
      ref={rootRef}
      data-testid="hud-layout-editor"
      role="dialog"
      aria-modal="true"
      aria-label="Custom HUD Layout Editor"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
      }}
      className="fixed inset-0 z-[9999] w-[100dvw] h-[100dvh] bg-[#06090e]/94 select-none overflow-hidden"
    >
      {/* Tactical Blueprint Grid + Crosshair Reference (100% locked canvas) */}
      <div
        ref={canvasRef}
        className="relative w-full h-full bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] bg-[size:32px_32px]"
      >
        {/* Reference Bodycam OSD */}
        <div className="absolute top-4 left-4 pointer-events-none opacity-45 font-mono-hud text-xs text-zinc-300">
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 bg-red-500" />
            <span>REC · AXON-4 PREVIEW</span>
          </div>
        </div>

        {/* Center Reticle Reference (unobstructed aim guide) */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-35"
        >
          <svg width="36" height="36" viewBox="0 0 36 36">
            <line x1="18" y1="7" x2="18" y2="13" stroke="#f8fafc" strokeWidth="1.5" />
            <line x1="18" y1="23" x2="18" y2="29" stroke="#f8fafc" strokeWidth="1.5" />
            <line x1="7" y1="18" x2="13" y2="18" stroke="#f8fafc" strokeWidth="1.5" />
            <line x1="23" y1="18" x2="29" y2="18" stroke="#f8fafc" strokeWidth="1.5" />
            <circle cx="18" cy="18" r="1.5" fill="#f59e0b" />
          </svg>
        </div>

        {/* Interactive Draggable HUD Elements */}
        {HUD_CONTROL_IDS.map((id) => {
          const cfg = draft[id];
          const isSelected = id === selectedId;
          return (
            <div
              key={id}
              data-testid={`hud-editor-node-${id}`}
              onPointerDown={(e) => handleControlPointerDown(id, e)}
              onPointerMove={handleControlPointerMove}
              onPointerUp={handleControlPointerUp}
              onPointerCancel={handleControlPointerUp}
              style={{
                left: `${cfg.xPct}%`,
                top: `${cfg.yPct}%`,
                transform: `translate(-50%, -50%) scale(${cfg.scale})`,
                opacity: cfg.opacity,
              }}
              className={`absolute touch-none cursor-grab active:cursor-grabbing transition-shadow ${
                isSelected ? 'z-20' : 'z-10'
              }`}
            >
              {renderControlVisual(id, isSelected)}
            </div>
          );
        })}
      </div>

      {/* Top/Center Inspector Drawer (smooth height/slide tween on collapse/expand) */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-16px)] max-w-lg bg-[#0d121a]/95 border border-zinc-700/85 rounded-lg shadow-2xl overflow-hidden">
        {/* Compact Header Row */}
        <div className="px-3.5 py-2.5 border-b border-zinc-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono-hud text-amber-400 uppercase tracking-wider">
              {tr.hudEditor.header}
            </div>
            <div className="text-xs font-display font-bold text-zinc-100 truncate">
              {tr.hudEditor.controls[selectedId]}{' '}
              <span className="font-mono-hud font-normal text-zinc-400 text-[11px]">
                ({selectedCfg.xPct.toFixed(0)}%, {selectedCfg.yPct.toFixed(0)}%)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="hud-editor-collapse"
              onClick={() => setPanelCollapsed((p) => !p)}
              aria-label={panelCollapsed ? 'Expand HUD controls panel' : 'Collapse HUD controls panel'}
              className="ui-press-tween min-w-[36px] min-h-[36px] px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center cursor-pointer"
            >
              {panelCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
            <button
              type="button"
              data-testid="hud-editor-cancel"
              onClick={() => triggerAnimatedClose(onCancel)}
              aria-label="Discard HUD changes"
              className="ui-press-tween min-w-[36px] min-h-[36px] px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast Feedback */}
        {toast && (
          <div
            data-testid="hud-editor-toast"
            className={`px-3.5 py-2 text-xs font-mono-hud flex items-center justify-between border-b ${
              toast.type === 'success'
                ? 'bg-emerald-950/85 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/85 border-red-500/50 text-red-200'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ui-press-tween text-[10px] opacity-75 hover:opacity-100 ml-2 cursor-pointer"
            >
              {tr.hudEditor.dismiss}
            </button>
          </div>
        )}

        <div
          ref={panelBodyRef}
          aria-hidden={panelCollapsed}
          className={`overflow-hidden ${panelCollapsed ? 'pointer-events-none' : ''}`}
        >
          <div ref={panelInnerRef} className="p-3.5 space-y-3 max-h-[68vh] overflow-y-auto no-scrollbar">
            {/* Control Selector + Single Reset */}
            <div className="flex items-center gap-2">
              <select
                aria-label="Select HUD control"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value as HudControlId)}
                className="flex-1 px-2.5 py-2 min-h-[38px] text-xs font-mono-hud bg-zinc-900 text-zinc-100 border border-zinc-700 rounded focus:outline-none focus:border-amber-500"
              >
                {HUD_CONTROL_IDS.map((id) => (
                  <option key={id} value={id}>
                    {tr.hudEditor.controls[id]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleResetSingle}
                className="ui-press-tween px-2.5 py-2 min-h-[38px] text-[11px] font-mono-hud bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-zinc-700 cursor-pointer whitespace-nowrap"
              >
                {tr.hudEditor.resetItem}
              </button>
            </div>

            {/* Size & Opacity Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-[#131923] border border-zinc-800 rounded p-2.5">
                <div className="flex justify-between text-[11px] font-mono-hud mb-1">
                  <label htmlFor="hud-scale-slider" className="text-zinc-300 uppercase">
                    {tr.hudEditor.sizeScale}
                  </label>
                  <span className="text-amber-400 font-semibold tabular-nums">
                    {Math.round(selectedCfg.scale * 100)}%
                  </span>
                </div>
                <input
                  id="hud-scale-slider"
                  data-testid="hud-scale-slider"
                  type="range"
                  min={Math.round(HUD_SCALE_MIN * 100)}
                  max={Math.round(HUD_SCALE_MAX * 100)}
                  step={5}
                  value={Math.round(selectedCfg.scale * 100)}
                  onChange={(e) => updateSelected({ scale: Number(e.target.value) / 100 })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="bg-[#131923] border border-zinc-800 rounded p-2.5">
                <div className="flex justify-between text-[11px] font-mono-hud mb-1">
                  <label htmlFor="hud-opacity-slider" className="text-zinc-300 uppercase">
                    {tr.hudEditor.opacity}
                  </label>
                  <span className="text-amber-400 font-semibold tabular-nums">
                    {Math.round(selectedCfg.opacity * 100)}%
                  </span>
                </div>
                <input
                  id="hud-opacity-slider"
                  data-testid="hud-opacity-slider"
                  type="range"
                  min={Math.round(HUD_OPACITY_MIN * 100)}
                  max={Math.round(HUD_OPACITY_MAX * 100)}
                  step={5}
                  value={Math.round(selectedCfg.opacity * 100)}
                  onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Encoded Share Code Block (Non-editable) + Clipboard & File Import/Export */}
            <div className="bg-[#0b0f16] border border-zinc-800 rounded p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono-hud text-zinc-400 uppercase tracking-wider">
                <span>{tr.hudEditor.encodedShareCode}</span>
                <span className="text-zinc-500">XOR · BASE64 · .A4HUD</span>
              </div>

              <pre
                data-testid="hud-encoded-code"
                className="px-2.5 py-2 rounded bg-[#07090d] border border-zinc-800/90 text-[10px] font-mono-hud text-amber-200/90 break-all whitespace-pre-wrap max-h-16 overflow-y-auto no-scrollbar select-all"
              >
                {encodedCode}
              </pre>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  data-testid="hud-copy-code"
                  onClick={handleCopyCode}
                  className="ui-press-tween px-2 py-2 min-h-[38px] rounded border border-zinc-700 bg-zinc-800/85 hover:bg-zinc-700 text-zinc-100 text-[11px] font-mono-hud flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>{tr.hudEditor.copyCode}</span>
                </button>
                <button
                  type="button"
                  data-testid="hud-paste-code"
                  onClick={handlePasteCode}
                  className="ui-press-tween px-2 py-2 min-h-[38px] rounded border border-zinc-700 bg-zinc-800/85 hover:bg-zinc-700 text-zinc-100 text-[11px] font-mono-hud flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-sky-400" />
                  <span>{tr.hudEditor.pasteCode}</span>
                </button>
                <button
                  type="button"
                  data-testid="hud-export-file"
                  onClick={handleExportFile}
                  className="ui-press-tween px-2 py-2 min-h-[38px] rounded border border-zinc-700 bg-zinc-800/85 hover:bg-zinc-700 text-zinc-100 text-[11px] font-mono-hud flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{tr.hudEditor.exportFile}</span>
                </button>
                <button
                  type="button"
                  data-testid="hud-import-file"
                  onClick={() => fileInputRef.current?.click()}
                  className="ui-press-tween px-2 py-2 min-h-[38px] rounded border border-zinc-700 bg-zinc-800/85 hover:bg-zinc-700 text-zinc-100 text-[11px] font-mono-hud flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-300" />
                  <span>{tr.hudEditor.importFile}</span>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".a4hud,text/plain"
                onChange={handleImportFile}
                className="hidden"
              />

              {/* Inline Paste Box (auto-shown if iframe clipboard read is blocked) */}
              {pasteBoxOpen && (
                <div className="pt-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    data-testid="hud-paste-input"
                    value={pasteDraft}
                    onChange={(e) => setPasteDraft(e.target.value)}
                    placeholder={tr.hudEditor.pastePlaceholder}
                    className="flex-1 px-2.5 py-1.5 min-h-[36px] rounded bg-zinc-900 border border-zinc-700 text-xs font-mono-hud text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    data-testid="hud-paste-apply"
                    onClick={() => applyEncodedLayout(pasteDraft, 'HUD')}
                    className="ui-press-tween px-3 py-1.5 min-h-[36px] rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-mono-hud text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{tr.hudEditor.apply}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Footer Save & Reset Default */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                data-testid="hud-reset-default"
                onClick={handleResetDefault}
                className="ui-press-tween px-3 py-2.5 min-h-[42px] rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-mono-hud flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{tr.hudEditor.resetDefault}</span>
              </button>

              <button
                type="button"
                data-testid="hud-save-layout"
                onClick={() => triggerAnimatedClose(() => onSave(draft))}
                className="ui-press-tween flex-1 px-4 py-2.5 min-h-[42px] rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{tr.hudEditor.saveLayout}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(editorContent, document.body);
  }
  return editorContent;
};
