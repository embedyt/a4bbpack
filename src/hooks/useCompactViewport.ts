import { useEffect, useState } from 'react';

export function isCompactViewportActive(touchEnabled = false): boolean {
  if (touchEnabled) return true;
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 860 ||
    window.innerHeight <= 560 ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  );
}

export function isTallMobileLandscapeViewport(touchEnabled = false): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w <= 0 || h <= 0) return false;
  const aspectRatio = w / h;
  return isCompactViewportActive(touchEnabled) && aspectRatio >= 1.85;
}

export interface LobbySidebarLayoutMetrics {
  isCompact: boolean;
  isTallMobileLandscape: boolean;
  railWidthPx: number;
  railOffsetPx: number;
  railLeftOffsetCss: string;
  railTotalWidthCss: string;
  contentPaddingLeftCss: string;
}

export function computeLobbySidebarLayoutMetrics(
  touchEnabled = false,
  compactOverride?: boolean
): LobbySidebarLayoutMetrics {
  const isCompact = compactOverride ?? isCompactViewportActive(touchEnabled);
  const isTallMobileLandscape = isTallMobileLandscapeViewport(touchEnabled);
  const railWidthPx = isCompact ? 48 : 70;
  const railOffsetPx = isTallMobileLandscape ? 22 : 0;
  const railLeftOffsetCss = isTallMobileLandscape
    ? 'max(22px, env(safe-area-inset-left))'
    : 'env(safe-area-inset-left)';
  const railTotalWidthCss = isTallMobileLandscape
    ? `calc(${railWidthPx}px + max(22px, env(safe-area-inset-left)))`
    : `calc(${railWidthPx}px + env(safe-area-inset-left))`;
  const contentPaddingLeftCss = railTotalWidthCss;

  return {
    isCompact,
    isTallMobileLandscape,
    railWidthPx,
    railOffsetPx,
    railLeftOffsetCss,
    railTotalWidthCss,
    contentPaddingLeftCss,
  };
}

export function useCompactViewport(touchEnabled = false): boolean {
  const [compact, setCompact] = useState<boolean>(() =>
    isCompactViewportActive(touchEnabled)
  );

  useEffect(() => {
    const sync = () => setCompact(isCompactViewportActive(touchEnabled));
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, [touchEnabled]);

  return compact;
}

export function useLobbySidebarLayout(
  touchEnabled = false,
  compactOverride?: boolean
): LobbySidebarLayoutMetrics {
  const [metrics, setMetrics] = useState<LobbySidebarLayoutMetrics>(() =>
    computeLobbySidebarLayoutMetrics(touchEnabled, compactOverride)
  );

  useEffect(() => {
    const sync = () =>
      setMetrics(computeLobbySidebarLayoutMetrics(touchEnabled, compactOverride));
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, [touchEnabled, compactOverride]);

  return metrics;
}
