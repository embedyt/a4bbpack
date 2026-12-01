import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../game/audio';

interface MenuAudioVisualizerProps {
  compact?: boolean;
  className?: string;
}

const BAR_COUNT = 16;

export const MenuAudioVisualizer: React.FC<MenuAudioVisualizerProps> = ({
  compact = false,
  className = '',
}) => {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    const bins = new Uint8Array(32);
    const smoothed = new Float32Array(BAR_COUNT);
    for (let i = 0; i < BAR_COUNT; i++) {
      smoothed[i] = 0.14 + (i % 3) * 0.06;
    }

    let rafId = 0;
    const startMs = performance.now();

    const tick = (nowMs: number) => {
      const elapsedSec = (nowMs - startMs) * 0.001;
      const hasLiveAudio = soundEngine.getMenuMusicSpectrum(bins);

      let energySum = 0;
      for (let i = 0; i < BAR_COUNT; i++) {
        let target = 0.15;
        if (hasLiveAudio) {
          // Focus on low-to-upper-mid musical bins (1..20) where rhythm and synth energy live
          const binIdx = Math.min(bins.length - 1, Math.floor(1 + (i / BAR_COUNT) * 19));
          const neighborIdx = Math.min(bins.length - 1, binIdx + 1);
          const rawNorm = (bins[binIdx] * 0.72 + bins[neighborIdx] * 0.28) / 255;
          energySum += rawNorm;
          target = Math.max(0.12, Math.min(1, Math.pow(rawNorm, 0.85) * 1.15));
        } else {
          // Smooth organic standby pulse while waiting for first audio unlock tap
          const waveA = Math.sin(elapsedSec * 2.4 + i * 0.52);
          const waveB = Math.cos(elapsedSec * 1.45 - i * 0.31);
          target = 0.16 + 0.14 * (0.5 + 0.5 * waveA) + 0.08 * (0.5 + 0.5 * waveB);
        }

        // If analyser is active but buffer hasn't produced audible samples yet, keep gentle floor
        if (hasLiveAudio && energySum < 0.01 && i === BAR_COUNT - 1) {
          // handled gracefully by floor 0.12
        }

        const lerpRate = target > smoothed[i] ? 0.36 : 0.2;
        smoothed[i] += (target - smoothed[i]) * lerpRate;

        const barEl = barRefs.current[i];
        if (barEl) {
          barEl.style.transform = `scaleY(${smoothed[i].toFixed(3)})`;
          barEl.style.opacity = (0.45 + smoothed[i] * 0.55).toFixed(3);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      data-testid="menu-audio-visualizer"
      aria-hidden="true"
      className={`pointer-events-none select-none flex items-end gap-[2.5px] ${
        compact ? 'h-[18px] px-1.5 py-1' : 'h-[24px] px-2 py-1'
      } rounded border border-amber-500/25 bg-[#080c12]/65 backdrop-blur-xs ${className}`}
    >
      {Array.from({ length: BAR_COUNT }).map((_, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          style={{
            transform: 'scaleY(0.18)',
            transformOrigin: 'bottom center',
            willChange: 'transform, opacity',
          }}
          className={`rounded-t-[1px] bg-amber-400 ${
            compact ? 'w-[2px] h-[12px]' : 'w-[2.5px] h-[16px]'
          }`}
        />
      ))}
    </div>
  );
};
