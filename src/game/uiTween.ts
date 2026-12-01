export type TweenEasing = (t: number) => number;

export function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

export function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

export function easeOutBack(t: number, overshoot = 1.35): number {
  const u = clamp01(t);
  const s = overshoot;
  return 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);
}

export function easeInOutQuad(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

export function lerpNumber(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export interface TweenHandle {
  cancel: () => void;
}

export function tweenValue(options: {
  from: number;
  to: number;
  durationMs: number;
  easing?: TweenEasing;
  onUpdate: (value: number, progress: number) => void;
  onComplete?: () => void;
}): TweenHandle {
  const {
    from,
    to,
    durationMs,
    easing = easeOutCubic,
    onUpdate,
    onComplete,
  } = options;

  if (typeof window === 'undefined' || durationMs <= 0) {
    onUpdate(to, 1);
    onComplete?.();
    return { cancel: () => undefined };
  }

  let cancelled = false;
  let rafId = 0;
  const startTime = performance.now();

  const step = (now: number) => {
    if (cancelled) return;
    const raw = clamp01((now - startTime) / durationMs);
    const eased = easing(raw);
    onUpdate(lerpNumber(from, to, eased), raw);
    if (raw < 1) {
      rafId = window.requestAnimationFrame(step);
    } else {
      onComplete?.();
    }
  };

  rafId = window.requestAnimationFrame(step);
  return {
    cancel: () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    },
  };
}

export function tweenValues<T extends Record<string, number>>(options: {
  from: T;
  to: T;
  durationMs: number;
  easing?: TweenEasing;
  onUpdate: (values: T, progress: number) => void;
  onComplete?: () => void;
}): TweenHandle {
  const {
    from,
    to,
    durationMs,
    easing = easeOutCubic,
    onUpdate,
    onComplete,
  } = options;

  if (typeof window === 'undefined' || durationMs <= 0) {
    onUpdate({ ...to }, 1);
    onComplete?.();
    return { cancel: () => undefined };
  }

  const keys = Object.keys(to) as Array<keyof T>;
  let cancelled = false;
  let rafId = 0;
  const startTime = performance.now();

  const step = (now: number) => {
    if (cancelled) return;
    const raw = clamp01((now - startTime) / durationMs);
    const eased = easing(raw);
    const current = { ...from } as T;
    for (const k of keys) {
      current[k] = lerpNumber(from[k], to[k], eased) as T[keyof T];
    }
    onUpdate(current, raw);
    if (raw < 1) {
      rafId = window.requestAnimationFrame(step);
    } else {
      onComplete?.();
    }
  };

  rafId = window.requestAnimationFrame(step);
  return {
    cancel: () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    },
  };
}
