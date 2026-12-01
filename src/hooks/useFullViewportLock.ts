import { RefObject, useLayoutEffect } from 'react';
import { computeZoomCompensatedViewportRect } from '../game/rules';

/**
 * Locks a portaled full-screen overlay to 100% of the physical viewport even when
 * an APK/WebView wrapper applies CSS `zoom` (e.g. `0.9`) or `transform: scale(0.9)`.
 */
export function useFullViewportLock(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const syncFullViewportLock = () => {
      const el = ref.current;
      if (!el || typeof window === 'undefined') return;

      el.style.zoom = '';
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.right = '0px';
      el.style.bottom = '0px';
      el.style.width = '100vw';
      el.style.height = '100vh';

      const parseZoom = (target: HTMLElement | null): number => {
        if (!target) return 1;
        const raw = window.getComputedStyle(target).getPropertyValue('zoom');
        const parsed = Number.parseFloat(raw || '1');
        return Number.isFinite(parsed) && parsed > 0.1 && parsed < 10 ? parsed : 1;
      };

      const ancestorZoom = parseZoom(document.documentElement) * parseZoom(document.body);
      if (Math.abs(ancestorZoom - 1) > 0.005) {
        el.style.zoom = String(Number((1 / ancestorZoom).toFixed(5)));
      }

      const vpW = Math.max(
        window.innerWidth,
        document.documentElement.clientWidth,
        window.visualViewport?.width ?? 0
      );
      const vpH = Math.max(
        window.innerHeight,
        document.documentElement.clientHeight,
        window.visualViewport?.height ?? 0
      );

      const rect = el.getBoundingClientRect();
      const comp = computeZoomCompensatedViewportRect({
        rectLeft: rect.left,
        rectTop: rect.top,
        rectWidth: rect.width,
        rectHeight: rect.height,
        offsetWidth: el.offsetWidth,
        offsetHeight: el.offsetHeight,
        viewportWidth: vpW,
        viewportHeight: vpH,
      });

      if (comp.needsCompensation) {
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.left = `${comp.leftPx}px`;
        el.style.top = `${comp.topPx}px`;
        el.style.width = `${comp.widthPx}px`;
        el.style.height = `${comp.heightPx}px`;
      } else {
        el.style.width = '100dvw';
        el.style.height = '100dvh';
      }
    };

    syncFullViewportLock();
    const vv = window.visualViewport;
    window.addEventListener('resize', syncFullViewportLock);
    window.addEventListener('orientationchange', syncFullViewportLock);
    vv?.addEventListener('resize', syncFullViewportLock);
    vv?.addEventListener('scroll', syncFullViewportLock);
    return () => {
      window.removeEventListener('resize', syncFullViewportLock);
      window.removeEventListener('orientationchange', syncFullViewportLock);
      vv?.removeEventListener('resize', syncFullViewportLock);
      vv?.removeEventListener('scroll', syncFullViewportLock);
    };
  }, [ref]);
}
