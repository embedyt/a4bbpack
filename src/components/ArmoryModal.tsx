import React, { useRef } from 'react';
import { Rotate3d, ShieldCheck, X } from 'lucide-react';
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

interface ArmoryModalProps {
  lang: LanguageCode;
  loadout: WeaponLoadout;
  onChangeLoadout: (next: WeaponLoadout) => void;
  onOrbitWeapon: (dx: number, dy: number) => void;
  onClose: () => void;
  onDeploy?: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  lang,
  loadout,
  onChangeLoadout,
  onOrbitWeapon,
  onClose,
  onDeploy,
}) => {
  const tr = getTranslations(lang);
  const stats = computeWeaponStats(loadout);
  const orbitDragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);

  const chassisOptions: { id: WeaponChassisId; label: string; sub: string }[] = [
    { id: 'mk18', label: 'MK-18 Carbine', sub: tr.armory.chassis.mk18Sub },
    { id: 'mp7', label: 'MP7A2 PDW', sub: tr.armory.chassis.mp7Sub },
    { id: 'benelli', label: 'M4 Breacher', sub: tr.armory.chassis.benelliSub },
    { id: 'vykhlop', label: tr.armory.chassis.vykhlopLabel, sub: tr.armory.chassis.vykhlopSub },
  ];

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

  const damageScore = Math.min(100, Math.round((stats.damage * stats.pellets) / 1.4));
  const stoppingPowerScore = stats.stoppingPowerPct;
  const stoppingPowerTier =
    stoppingPowerScore >= 75
      ? tr.armory.powerHigh
      : stoppingPowerScore >= 45
        ? tr.armory.powerMed
        : tr.armory.powerLow;
  const controlScore = Math.min(100, Math.max(15, Math.round(115 - stats.recoilKick * 42)));
  const mobilityScore = Math.min(100, Math.round(stats.moveSpeedMult * 78));
  const stealthScore = Math.min(100, Math.max(10, Math.round(180 - stats.soundDb)));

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

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-stretch">
      {/* Open Left 3D Inspection Orbit Zone */}
      <div
        data-testid="armory-orbit-zone"
        onPointerDown={handleOrbitDown}
        onPointerMove={handleOrbitMove}
        onPointerUp={handleOrbitEnd}
        onPointerCancel={handleOrbitEnd}
        className="flex-1 h-full pointer-events-auto touch-none cursor-grab active:cursor-grabbing relative select-none"
      >
        <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 pointer-events-none flex items-center gap-2 px-3 py-1.5 rounded bg-[#090d14]/70 border border-zinc-700/50 text-[11px] font-mono-hud text-zinc-300 uppercase tracking-wider">
          <Rotate3d className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">{tr.armory.dragHintDesktop}</span>
          <span className="sm:hidden">{tr.armory.dragHintMobile}</span>
        </div>
      </div>

      {/* Right-Docked Customization Workbench Panel */}
      <div className="p-2 sm:p-4 flex items-stretch shrink-0">
        <div
          className="pointer-events-auto w-[56vw] min-w-[218px] max-w-[420px] sm:w-[370px] lg:w-[415px] bg-[#0e131a]/95 border border-zinc-700/80 rounded-lg flex flex-col max-h-full overflow-hidden shadow-2xl"
          role="dialog"
          aria-label={tr.armory.title}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-zinc-800">
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base sm:text-lg text-zinc-100 tracking-wide uppercase truncate">
                {tr.armory.title}
              </h2>
              <p className="text-[11px] sm:text-xs font-mono-hud text-zinc-400 truncate">
                {stats.name} · {stats.caliber}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr.armory.done}
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Attachments */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 sm:py-4 space-y-4 sm:space-y-5">
            {/* Chassis (2x2 Grid including VSSH-12.7 Vykhlop) */}
            <div>
              <div className="text-xs font-mono-hud text-zinc-400 uppercase mb-2">
                {tr.armory.platform}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {chassisOptions.map((opt) => {
                  const active = loadout.chassis === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`chassis-${opt.id}`}
                      onClick={() => onChangeLoadout({ ...loadout, chassis: opt.id })}
                      className={`p-2.5 min-h-[46px] text-left rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                          : 'bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <div className="text-xs font-display font-semibold leading-tight">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 leading-tight">{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optic */}
            <div>
              <div className="text-xs font-mono-hud text-zinc-400 uppercase mb-2">
                {tr.armory.optic}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {opticOptions.map((opt) => {
                  const active = loadout.optic === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeLoadout({ ...loadout, optic: opt.id })}
                      className={`px-2.5 py-2.5 min-h-[44px] text-xs font-medium rounded border transition-colors cursor-pointer ${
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

            {/* Muzzle (Integral Suppressor notice for Vykhlop; selectable otherwise) */}
            <div>
              <div className="text-xs font-mono-hud text-zinc-400 uppercase mb-2">
                {tr.armory.muzzle}
              </div>
              {stats.integralSuppressor ? (
                <div
                  data-testid="integral-suppressor-badge"
                  className="p-3 rounded border border-emerald-500/45 bg-emerald-500/10 text-emerald-200"
                >
                  <div className="flex items-center gap-2 text-xs font-mono-hud font-bold uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{tr.armory.integralMuzzleTag}</span>
                  </div>
                  <p className="text-[11px] text-emerald-200/80 mt-1 leading-snug">
                    {tr.armory.integralMuzzleNote}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {muzzleOptions.map((opt) => {
                    const active = loadout.muzzle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeLoadout({ ...loadout, muzzle: opt.id })}
                        className={`px-2.5 py-2.5 min-h-[44px] text-xs font-medium rounded border transition-colors cursor-pointer ${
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
              <div className="text-xs font-mono-hud text-zinc-400 uppercase mb-2">
                {tr.armory.underbarrel}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {underbarrelOptions.map((opt) => {
                  const active = loadout.underbarrel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeLoadout({ ...loadout, underbarrel: opt.id })}
                      className={`px-2.5 py-2.5 min-h-[44px] text-xs font-medium rounded border transition-colors cursor-pointer ${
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
              <div className="text-xs font-mono-hud text-zinc-400 uppercase mb-2">
                {tr.armory.flashlight}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {lightOptions.map((opt) => {
                  const active = loadout.flashlight === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeLoadout({ ...loadout, flashlight: opt.id })}
                      className={`px-3 py-2.5 min-h-[44px] text-xs font-medium rounded border transition-colors cursor-pointer ${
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
            <div className="pt-3 border-t border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono-hud pb-1 border-b border-zinc-800/70">
                <span className="text-zinc-400 uppercase">{tr.armory.magazine}</span>
                <span data-testid="armory-mag-readout" className="text-amber-300 font-semibold tabular-nums">
                  {stats.magSize}/{stats.initialReserve} ({stats.magSize} {tr.armory.roundsShort})
                </span>
              </div>
              <StatBar
                label={tr.armory.damage}
                value={damageScore}
                readout={`${stats.damage * stats.pellets} DMG`}
                testId="armory-stat-damage"
              />
              <StatBar
                label={tr.armory.stoppingPower}
                value={stoppingPowerScore}
                readout={`${stoppingPowerScore}% · ${stoppingPowerTier}`}
                testId="armory-stat-stopping-power"
              />
              <StatBar
                label={tr.armory.recoilControl}
                value={controlScore}
                readout={`${stats.fireRateRpm} RPM`}
              />
              <StatBar
                label={tr.armory.mobility}
                value={mobilityScore}
                readout={`${Math.round(stats.moveSpeedMult * 100)}%`}
              />
              <StatBar
                label={tr.armory.acousticSignature}
                value={stealthScore}
                readout={`${stats.soundDb} dB`}
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-5 py-3.5 border-t border-zinc-800 flex items-center justify-end gap-3 bg-[#0a0e13]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800 rounded transition-colors cursor-pointer"
            >
              {tr.armory.done}
            </button>
            {onDeploy && (
              <button
                type="button"
                onClick={onDeploy}
                className="px-5 py-2.5 min-h-[44px] text-xs font-display font-bold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded transition-colors cursor-pointer"
              >
                {tr.armory.deployWithLoadout}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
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

