import ambientUrbanNightUrl from '../assets/sfx/ambient_urban_night.wav';
import casingClinkUrl from '../assets/sfx/casing_clink.wav';
import explosionUrl from '../assets/sfx/explosion.mp3';
import fleshHitUrl from '../assets/sfx/flesh_hit.mp3';
import footstepUrl from '../assets/sfx/footstep.mp3';
import footstepGritUrl from '../assets/sfx/footstep_grit.wav';
import gearClickUrl from '../assets/sfx/gear_click.mp3';
import gearFoleyUrl from '../assets/sfx/gear_foley.wav';
import glassBreakUrl from '../assets/sfx/glass_break.mp3';
import heavyShotUrl from '../assets/sfx/heavy_shot.mp3';
import metalHitUrl from '../assets/sfx/metal_hit.mp3';
import ricochetUrl from '../assets/sfx/ricochet.mp3';
import rifleReloadUrl from '../assets/sfx/rifle_reload.mp3';
import rifleShotUrl from '../assets/sfx/rifle_shot.mp3';
import rifleSuppressedUrl from '../assets/sfx/rifle_suppressed.mp3';
import shotEchoTailUrl from '../assets/sfx/shot_echo_tail.wav';
import shotTransientUrl from '../assets/sfx/shot_transient.wav';
import shotgunReloadUrl from '../assets/sfx/shotgun_reload.mp3';
import shotgunShotUrl from '../assets/sfx/shotgun_shot.mp3';
import smgShotUrl from '../assets/sfx/smg_shot.mp3';
import vykhlopSuppressedUrl from '../assets/sfx/vykhlop_suppressed.wav';
import woodHitUrl from '../assets/sfx/wood_hit.mp3';
import { AudioVariationKind, computeAudioVariation } from './rules';
import { DestructibleKind, WeaponLoadout } from './types';

type SfxKey =
  | 'rifle_shot'
  | 'rifle_suppressed'
  | 'vykhlop_suppressed'
  | 'smg_shot'
  | 'shotgun_shot'
  | 'heavy_shot'
  | 'shot_transient'
  | 'shot_echo_tail'
  | 'rifle_reload'
  | 'shotgun_reload'
  | 'gear_click'
  | 'gear_foley'
  | 'explosion'
  | 'ricochet'
  | 'glass_break'
  | 'wood_hit'
  | 'metal_hit'
  | 'flesh_hit'
  | 'footstep'
  | 'footstep_grit'
  | 'casing_clink'
  | 'ambient_urban_night';

const SFX_URLS: Record<SfxKey, string> = {
  rifle_shot: rifleShotUrl,
  rifle_suppressed: rifleSuppressedUrl,
  vykhlop_suppressed: vykhlopSuppressedUrl,
  smg_shot: smgShotUrl,
  shotgun_shot: shotgunShotUrl,
  heavy_shot: heavyShotUrl,
  shot_transient: shotTransientUrl,
  shot_echo_tail: shotEchoTailUrl,
  rifle_reload: rifleReloadUrl,
  shotgun_reload: shotgunReloadUrl,
  gear_click: gearClickUrl,
  gear_foley: gearFoleyUrl,
  explosion: explosionUrl,
  ricochet: ricochetUrl,
  glass_break: glassBreakUrl,
  wood_hit: woodHitUrl,
  metal_hit: metalHitUrl,
  flesh_hit: fleshHitUrl,
  footstep: footstepUrl,
  footstep_grit: footstepGritUrl,
  casing_clink: casingClinkUrl,
  ambient_urban_night: ambientUrbanNightUrl,
};

class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private rawBuffers = new Map<SfxKey, ArrayBuffer>();
  private preloadStarted = false;
  private warmPromise: Promise<void> | null = null;
  private muted = false;
  private ambientWanted = false;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;

  // Listener orientation updated each frame by the 3D engine
  private listenerPos = { x: 0, y: 1.6, z: 0 };
  private listenerRight = { x: 1, z: 0 };

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 10;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.002;
      this.compressor.release.value = 0.12;

      this.masterFilter = this.ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.value = 20000;
      this.masterFilter.Q.value = 0.7;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.84;

      this.masterGain.connect(this.masterFilter);
      this.masterFilter.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.preloadStarted) {
      this.preloadStarted = true;
      void this.preloadAll();
    }
    if (this.ambientWanted) {
      this.tryStartAmbientLoop();
    }
  }

  public startAmbient(): void {
    this.ambientWanted = true;
    this.tryStartAmbientLoop();
  }

  public stopAmbient(): void {
    this.ambientWanted = false;
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch {
        // ignore stop if already ended
      }
      this.ambientSource = null;
    }
    if (this.ambientGain) {
      this.ambientGain.disconnect();
      this.ambientGain = null;
    }
  }

  private tryStartAmbientLoop(): void {
    if (!this.ambientWanted || !this.ctx || !this.masterGain || this.ambientSource) return;
    const buffer = this.buffers.get('ambient_urban_night');
    if (!buffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.8);

    src.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    this.ambientSource = src;
    this.ambientGain = gain;
  }

  public setMuffleAmount(amount: number): void {
    if (!this.ctx || !this.masterFilter) return;
    const clamped = Math.max(0, Math.min(1, amount));
    // Smooth exponential sweep from 20kHz clear down to 360Hz concussed muffled audio
    const cutoff = 20000 * Math.pow(360 / 20000, clamped);
    this.masterFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.08);
  }

  public warmAssets(): Promise<void> {
    if (this.warmPromise) return this.warmPromise;
    const entries = Object.entries(SFX_URLS) as [SfxKey, string][];
    this.warmPromise = Promise.all(
      entries.map(async ([key, url]) => {
        if (this.buffers.has(key) || this.rawBuffers.has(key)) return;
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arrayBuf = await res.arrayBuffer();
          this.rawBuffers.set(key, arrayBuf);
        } catch {
          // Graceful fallback to procedural Web Audio synthesis
        }
      })
    ).then(() => undefined);
    return this.warmPromise;
  }

  private async preloadAll(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    await this.warmAssets();
    const entries = Object.entries(SFX_URLS) as [SfxKey, string][];
    await Promise.all(
      entries.map(async ([key, url]) => {
        if (this.buffers.has(key)) return;
        try {
          let arrayBuf = this.rawBuffers.get(key);
          if (!arrayBuf) {
            const res = await fetch(url);
            if (!res.ok) return;
            arrayBuf = await res.arrayBuffer();
          }
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          this.buffers.set(key, decoded);
          if (key === 'ambient_urban_night' && this.ambientWanted) {
            this.tryStartAmbientLoop();
          }
        } catch {
          // Graceful fallback to procedural Web Audio synthesis
        }
      })
    );
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.84, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateListener(x: number, y: number, z: number, yawRad: number): void {
    this.listenerPos.x = x;
    this.listenerPos.y = y;
    this.listenerPos.z = z;
    // Camera forward is (-sin(yaw), 0, -cos(yaw)); right is (cos(yaw), 0, -sin(yaw))
    this.listenerRight.x = Math.cos(yawRad);
    this.listenerRight.z = -Math.sin(yawRad);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private randomNoiseOffset(reserveSec = 0.6): number {
    if (!this.noiseBuffer) return 0;
    const maxStart = Math.max(0.05, this.noiseBuffer.duration - reserveSec);
    return Math.random() * maxStart;
  }

  private computeSpatial(
    sx: number,
    sz: number,
    maxDist = 42
  ): { pan: number; gain: number; lowpassHz: number } {
    const dx = sx - this.listenerPos.x;
    const dz = sz - this.listenerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      return { pan: 0, gain: 1, lowpassHz: 14500 };
    }
    const nx = dx / dist;
    const nz = dz / dist;
    const pan = Math.max(-0.95, Math.min(0.95, nx * this.listenerRight.x + nz * this.listenerRight.z));
    const norm = Math.max(0, 1 - dist / maxDist);
    const gain = norm * norm;
    const lowpassHz = Math.max(950, 14500 * Math.pow(norm, 0.62));
    return { pan, gain, lowpassHz };
  }

  private connectSpatialChain(
    pan: number,
    gainVal: number,
    lowpassHz: number
  ): AudioNode | null {
    if (!this.ctx || !this.masterGain || this.muted || gainVal <= 0.01) return null;
    const gainNode = this.ctx.createGain();
    gainNode.gain.value = gainVal;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassHz;

    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = pan;
      filter.connect(panner);
      panner.connect(gainNode);
    } else {
      filter.connect(gainNode);
    }
    gainNode.connect(this.masterGain);
    return filter;
  }

  private playBuffer(
    key: SfxKey,
    variationKind: AudioVariationKind,
    destination: AudioNode,
    opts?: {
      gain?: number;
      rateScale?: number;
      baseFilterHz?: number;
      filterType?: BiquadFilterType;
      maxDurationSec?: number;
      offsetSec?: number;
      delaySec?: number;
    }
  ): boolean {
    if (!this.ctx) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) return false;

    const v = computeAudioVariation(variationKind);
    const now = this.ctx.currentTime + (opts?.delaySec ?? 0);

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const baseRate = opts?.rateScale ?? 1;
    const rate = Math.max(0.55, Math.min(1.85, baseRate * v.playbackRate));
    src.playbackRate.setValueAtTime(rate, now);

    // Apply independent pitch/tonality detune when supported by the browser
    if ('detune' in src && src.detune) {
      src.detune.setValueAtTime(v.detuneCents, now);
    }

    // Dynamic tonal coloration filter so identical events don't sound uniform
    const filter = this.ctx.createBiquadFilter();
    filter.type = opts?.filterType ?? 'peaking';
    if (filter.type === 'peaking') {
      filter.frequency.setValueAtTime((opts?.baseFilterHz ?? 2200) * v.filterFreqMult, now);
      filter.Q.setValueAtTime(v.filterQ, now);
      filter.gain.setValueAtTime((v.filterFreqMult - 1) * 14, now);
    } else {
      filter.frequency.setValueAtTime((opts?.baseFilterHz ?? 6000) * v.filterFreqMult, now);
      filter.Q.setValueAtTime(v.filterQ * 0.8, now);
    }

    const gainNode = this.ctx.createGain();
    const targetGain = (opts?.gain ?? 1) * v.gainMult;
    gainNode.gain.setValueAtTime(targetGain, now);

    if (opts?.maxDurationSec && opts.maxDurationSec > 0.05) {
      const fadeEnd = now + opts.maxDurationSec;
      gainNode.gain.setValueAtTime(targetGain, Math.max(now, fadeEnd - 0.04));
      gainNode.gain.exponentialRampToValueAtTime(0.001, fadeEnd);
    }

    src.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(destination);

    const offset = opts?.offsetSec ?? 0;
    if (opts?.maxDurationSec) {
      src.start(now, offset, opts.maxDurationSec * rate + 0.02);
    } else {
      src.start(now, offset);
    }
    return true;
  }

  public playPlayerShot(loadout: WeaponLoadout): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('shot');
    const isVykhlop = loadout.chassis === 'vykhlop';
    const suppressed = loadout.muzzle === 'suppressor' || isVykhlop;
    const brake = !isVykhlop && loadout.muzzle === 'brake';
    const isShotgun = loadout.chassis === 'benelli';
    const isPdw = loadout.chassis === 'mp7';

    // Select real firearm + layered multi-track samples matching chassis + muzzle configuration
    const sampleKey: SfxKey = isShotgun
      ? 'shotgun_shot'
      : isVykhlop
        ? 'vykhlop_suppressed'
        : suppressed
          ? 'rifle_suppressed'
          : isPdw
            ? 'smg_shot'
            : brake
              ? 'heavy_shot'
              : 'rifle_shot';

    const playedSample = this.playBuffer(sampleKey, 'shot', this.masterGain, {
      gain: isVykhlop ? 0.9 : suppressed ? 0.72 : isShotgun ? 1.04 : brake ? 0.98 : 0.9,
      rateScale: isVykhlop ? 0.96 : isPdw ? 1.05 : 1.0,
      baseFilterHz: isVykhlop ? 1200 : suppressed ? 1900 : isShotgun ? 1400 : 2400,
    });

    // Layer crisp mechanical bolt / transient snap
    this.playBuffer('shot_transient', 'shot', this.masterGain, {
      gain: suppressed ? 0.22 : isShotgun ? 0.5 : 0.44,
      rateScale: isPdw ? 1.12 : isVykhlop ? 0.86 : 1.0,
      baseFilterHz: suppressed ? 2100 : 3200,
    });

    // Layer acoustic street / courtyard echo tail sample
    this.playBuffer('shot_echo_tail', 'shot', this.masterGain, {
      gain: isVykhlop ? 0.14 : suppressed ? 0.1 : isShotgun ? 0.42 : brake ? 0.38 : 0.3,
      rateScale: isVykhlop ? 0.84 : 1.0,
      baseFilterHz: suppressed ? 780 : 1250,
      delaySec: 0.035,
    });

    // 1. Sub-bass chest punch (heavy subsonic 12.7mm thump for Vykhlop)
    const punchOsc = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punchOsc.type = suppressed ? 'sine' : 'triangle';
    const startFreq = (isVykhlop ? 98 : isShotgun ? 132 : isPdw ? 190 : 160) * v.filterFreqMult;
    punchOsc.frequency.setValueAtTime(startFreq, now);
    punchOsc.frequency.exponentialRampToValueAtTime(
      isVykhlop ? 24 : 34,
      now + (isVykhlop ? 0.14 : suppressed ? 0.06 : 0.12) / v.tailSpeedMult
    );
    const punchVol = playedSample
      ? isVykhlop
        ? 0.46
        : suppressed
          ? 0.18
          : isShotgun
            ? 0.44
            : 0.3
      : isVykhlop
        ? 0.78
        : suppressed
          ? 0.36
          : isShotgun
            ? 0.85
            : 0.65;
    punchGain.gain.setValueAtTime(punchVol * v.gainMult, now);
    punchGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + (isVykhlop ? 0.18 : suppressed ? 0.08 : 0.16) / v.tailSpeedMult
    );
    punchOsc.connect(punchGain);
    punchGain.connect(this.masterGain);
    punchOsc.start(now);
    punchOsc.stop(now + 0.2);

    // 2. Fallback transient crack if buffer is still decoding
    if (!playedSample) {
      const crackSrc = this.ctx.createBufferSource();
      crackSrc.buffer = this.noiseBuffer;
      const crackFilter = this.ctx.createBiquadFilter();
      crackFilter.type = suppressed ? 'bandpass' : 'highpass';
      crackFilter.frequency.setValueAtTime(
        (suppressed ? 1850 : isShotgun ? 420 : 880) * v.filterFreqMult,
        now
      );
      if (suppressed) crackFilter.Q.value = 1.4 * v.filterQ;

      const crackGain = this.ctx.createGain();
      const crackLevel = (suppressed ? 0.24 : brake ? 0.82 : isShotgun ? 0.92 : 0.68) * v.gainMult;
      const crackDecay = (suppressed ? 0.055 : isShotgun ? 0.24 : 0.14) / v.tailSpeedMult;
      crackGain.gain.setValueAtTime(crackLevel, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDecay);

      crackSrc.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(this.masterGain);
      crackSrc.start(now, this.randomNoiseOffset(0.4));
      crackSrc.stop(now + crackDecay + 0.02);
    }

    // 3. Courtyard / street reflection tail
    if (!suppressed) {
      const tailSrc = this.ctx.createBufferSource();
      tailSrc.buffer = this.noiseBuffer;
      const tailFilter = this.ctx.createBiquadFilter();
      tailFilter.type = 'lowpass';
      tailFilter.frequency.setValueAtTime((brake ? 1350 : 1020) * v.filterFreqMult, now + 0.05);
      tailFilter.frequency.exponentialRampToValueAtTime(240, now + 0.52 / v.tailSpeedMult);

      const tailGain = this.ctx.createGain();
      tailGain.gain.setValueAtTime(0.001, now);
      tailGain.gain.linearRampToValueAtTime(
        (isShotgun ? 0.16 : brake ? 0.15 : 0.1) * v.gainMult,
        now + 0.06
      );
      tailGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56 / v.tailSpeedMult);

      tailSrc.connect(tailFilter);
      tailFilter.connect(tailGain);
      tailGain.connect(this.masterGain);
      tailSrc.start(now + 0.04, this.randomNoiseOffset(0.75));
      tailSrc.stop(now + 0.68);
    }

    // 4. Layered brass shell casing / 12G hull bounce clink on pavement
    const clinkDelay = (0.26 + Math.random() * 0.14) / v.playbackRate;
    const playedClink = this.playBuffer('casing_clink', 'gear', this.masterGain, {
      gain: isShotgun ? 0.28 : 0.34,
      rateScale: isShotgun ? 0.72 : 1.0,
      baseFilterHz: isShotgun ? 1200 : 3800,
      delaySec: clinkDelay,
    });
    if (!playedClink) {
      const clinkOsc = this.ctx.createOscillator();
      const clinkGain = this.ctx.createGain();
      clinkOsc.type = 'sine';
      clinkOsc.frequency.setValueAtTime(
        isShotgun ? 840 + Math.random() * 190 : 3750 + Math.random() * 950,
        now + clinkDelay
      );
      clinkGain.gain.setValueAtTime(0.038 * v.gainMult, now + clinkDelay);
      clinkGain.gain.exponentialRampToValueAtTime(0.001, now + clinkDelay + 0.048);
      clinkOsc.connect(clinkGain);
      clinkGain.connect(this.masterGain);
      clinkOsc.start(now + clinkDelay);
      clinkOsc.stop(now + clinkDelay + 0.055);
    }
  }

  public playEnemyShot(sx: number, sz: number, heavy = false): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 45);
    const out = this.connectSpatialChain(pan, gain * 0.72, lowpassHz);
    if (!out) return;

    const played = this.playBuffer(heavy ? 'heavy_shot' : 'rifle_shot', 'enemy_shot', out, {
      gain: heavy ? 0.92 : 0.78,
      rateScale: heavy ? 0.94 : 1.03,
      baseFilterHz: heavy ? 1250 : 1850,
    });

    if (!played) {
      const now = this.ctx.currentTime;
      const v = computeAudioVariation('enemy_shot');
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((heavy ? 650 : 1250) * v.filterFreqMult, now);
      bp.Q.value = v.filterQ;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime((heavy ? 0.85 : 0.6) * v.gainMult, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.14) / v.tailSpeedMult);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now, this.randomNoiseOffset(0.35));
      src.stop(now + 0.26);
    }
  }

  public playEnemyTelegraph(sx: number, sz: number): void {
    if (!this.ctx || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 34);
    const out = this.connectSpatialChain(pan, gain * 0.34, lowpassHz);
    if (!out) return;

    const played = this.playBuffer('gear_click', 'gear', out, {
      gain: 0.55,
      rateScale: 1.18,
      baseFilterHz: 2200,
    });

    if (!played) {
      const now = this.ctx.currentTime;
      const v = computeAudioVariation('gear');
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640 * v.filterFreqMult, now);
      osc.frequency.exponentialRampToValueAtTime(1180 * v.filterFreqMult, now + 0.16);
      g.gain.setValueAtTime(0.14 * v.gainMult, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  public playNearMiss(sx: number, sz: number): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 24);
    const out = this.connectSpatialChain(pan, Math.max(0.28, gain * 0.85), lowpassHz);
    if (!out) return;

    this.playBuffer('ricochet', 'impact', out, {
      gain: 0.72,
      rateScale: 1.05,
      baseFilterHz: 2800,
      maxDurationSec: 0.36,
    });

    // Supersonic ballistic air snap
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('impact');
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 * v.filterFreqMult, now);
    bp.frequency.exponentialRampToValueAtTime(920, now + 0.08 / v.tailSpeedMult);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32 * v.gainMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085 / v.tailSpeedMult);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, this.randomNoiseOffset(0.2));
    src.stop(now + 0.1);
  }

  public playImpact(
    kind: DestructibleKind | 'wall' | 'flesh',
    sx: number,
    sz: number,
    destroyed = false
  ): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 40);
    const out = this.connectSpatialChain(pan, gain * (destroyed ? 0.92 : 0.56), lowpassHz);
    if (!out) return;

    if (kind === 'glass') {
      const played = this.playBuffer('glass_break', 'impact', out, {
        gain: destroyed ? 0.9 : 0.55,
        rateScale: destroyed ? 1.0 : 1.14,
        baseFilterHz: 4200,
      });
      if (played) return;
    } else if (kind === 'drum' && destroyed) {
      const played = this.playBuffer('explosion', 'explosion', out, {
        gain: 1.05,
        baseFilterHz: 1100,
      });
      if (played) return;
    } else if (kind === 'drum' || kind === 'barrier') {
      const played = this.playBuffer(kind === 'drum' ? 'metal_hit' : 'ricochet', 'impact', out, {
        gain: destroyed ? 0.85 : 0.65,
        baseFilterHz: kind === 'drum' ? 2400 : 1900,
      });
      if (played) return;
    } else if (kind === 'flesh') {
      const played = this.playBuffer('flesh_hit', 'impact', out, {
        gain: destroyed ? 0.85 : 0.68,
        baseFilterHz: 1150,
      });
      if (played) return;
    } else if (kind === 'crate' || kind === 'door') {
      const played = this.playBuffer('wood_hit', 'impact', out, {
        gain: destroyed ? 0.9 : 0.68,
        baseFilterHz: 1450,
      });
      if (played) return;
    } else {
      // Concrete wall hit alternates subtly between ricochet and wood/stone thud
      const sampleKey: SfxKey = Math.random() < 0.35 ? 'ricochet' : 'wood_hit';
      const played = this.playBuffer(sampleKey, 'impact', out, {
        gain: 0.52,
        rateScale: sampleKey === 'wood_hit' ? 1.24 : 1.05,
        baseFilterHz: 1850,
        maxDurationSec: 0.28,
      });
      if (played) return;
    }

    // Procedural fallback while buffers decode
    const now = this.ctx.currentTime;
    const v = computeAudioVariation(kind === 'drum' && destroyed ? 'explosion' : 'impact');
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      (kind === 'crate' || kind === 'door' ? 720 : kind === 'flesh' ? 420 : 1150) * v.filterFreqMult;
    filter.Q.value = v.filterQ;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((destroyed ? 0.72 : 0.35) * v.gainMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (destroyed ? 0.24 : 0.08) / v.tailSpeedMult);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(now, this.randomNoiseOffset(0.3));
    src.stop(now + 0.28);
  }

  public playFootstep(sprint: boolean, crouch: boolean, sx?: number, sz?: number): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    let out: AudioNode | null = this.masterGain;
    let level = crouch ? 0.16 : sprint ? 0.42 : 0.28;

    if (sx !== undefined && sz !== undefined) {
      const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 24);
      out = this.connectSpatialChain(pan, gain * 0.3, lowpassHz);
      level = 0.48;
    }
    if (!out) return;

    const played = this.playBuffer('footstep', 'footstep', out, {
      gain: level,
      rateScale: crouch ? 0.86 : sprint ? 1.12 : 1.0,
      baseFilterHz: crouch ? 650 : 1200,
    });
    this.playBuffer('footstep_grit', 'footstep', out, {
      gain: level * (crouch ? 0.28 : 0.45),
      rateScale: crouch ? 0.88 : sprint ? 1.1 : 1.0,
      baseFilterHz: crouch ? 950 : 2100,
    });
    if (played) return;

    const now = this.ctx.currentTime;
    const v = computeAudioVariation('footstep');
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = (crouch ? 340 : 620) * v.filterFreqMult;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level * 0.45 * v.gainMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065 / v.tailSpeedMult);
    src.connect(lp);
    lp.connect(g);
    g.connect(out);
    src.start(now, this.randomNoiseOffset(0.2));
    src.stop(now + 0.08);
  }

  public playGearClick(pitch = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const played = this.playBuffer('gear_click', 'gear', this.masterGain, {
      gain: 0.36,
      rateScale: pitch,
      baseFilterHz: 1850,
    });
    this.playBuffer('gear_foley', 'gear', this.masterGain, {
      gain: 0.24,
      rateScale: pitch,
      baseFilterHz: 1600,
      maxDurationSec: 0.25,
    });
    if (played) return;

    const now = this.ctx.currentTime;
    const v = computeAudioVariation('gear');
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980 * pitch * v.filterFreqMult, now);
    osc.frequency.exponentialRampToValueAtTime(360 * pitch, now + 0.032);
    g.gain.setValueAtTime(0.14 * v.gainMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playReload(durationSec: number, isShotgun = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const key: SfxKey = isShotgun ? 'shotgun_reload' : 'rifle_reload';
    const buf = this.buffers.get(key);
    this.playBuffer('gear_foley', 'reload', this.masterGain, {
      gain: 0.32,
      rateScale: 1.0,
      baseFilterHz: 1800,
      delaySec: 0.04,
    });
    if (buf) {
      const targetScale = Math.max(0.75, Math.min(1.45, buf.duration / Math.max(0.7, durationSec)));
      const played = this.playBuffer(key, 'reload', this.masterGain, {
        gain: 0.62,
        rateScale: targetScale,
        baseFilterHz: 2100,
        maxDurationSec: durationSec,
      });
      if (played) return;
    }

    const now = this.ctx.currentTime;
    const v = computeAudioVariation('reload');
    const steps = [0.08, durationSec * 0.55, durationSec * 0.85];
    const freqs = [720, 1140, 1580];
    steps.forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freqs[idx] * v.filterFreqMult, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqs[idx] * 0.5, now + offset + 0.045);
      g.gain.setValueAtTime(0.1 * v.gainMult, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
  }

  public playHitMarker(kill: boolean, headshot: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('gear');
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((headshot ? 2100 : kill ? 1550 : 1120) * v.filterFreqMult, now);
    osc.frequency.exponentialRampToValueAtTime(kill ? 740 : 620, now + 0.055);
    g.gain.setValueAtTime(kill ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('impact');
    this.playBuffer('flesh_hit', 'impact', this.masterGain, {
      gain: 0.72,
      rateScale: 0.85,
      baseFilterHz: 750,
    });
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 * v.filterFreqMult, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playHeadshotImpact(sx: number, sz: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 45);
    const out = this.connectSpatialChain(pan, Math.max(0.45, gain * 0.95), lowpassHz);
    if (out) {
      this.playBuffer('metal_hit', 'impact', out, {
        gain: 0.95,
        rateScale: 1.32,
        baseFilterHz: 2900,
      });
    }
    // Sharp metallic helmet crack transient right at the listener for crisp headshot feedback
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('impact');
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2850 * v.filterFreqMult, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.075);
    g.gain.setValueAtTime(0.32 * v.gainMult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playDeathSequence(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Ear-ringing tinnitus tone (bypasses masterFilter slightly by connecting straight to compressor)
    if (this.compressor) {
      const ringOsc = this.ctx.createOscillator();
      const ringGain = this.ctx.createGain();
      ringOsc.type = 'sine';
      ringOsc.frequency.setValueAtTime(3350, now);
      ringGain.gain.setValueAtTime(0.001, now);
      ringGain.gain.linearRampToValueAtTime(0.075, now + 0.14);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + 2.65);
      ringOsc.connect(ringGain);
      ringGain.connect(this.compressor);
      ringOsc.start(now);
      ringOsc.stop(now + 2.7);
    }

    // 2. Operator collapse thud onto concrete
    this.playBuffer('flesh_hit', 'impact', this.masterGain, {
      gain: 0.78,
      rateScale: 0.72,
      baseFilterHz: 520,
      delaySec: 0.42,
    });
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(95, now + 0.42);
    thudOsc.frequency.exponentialRampToValueAtTime(28, now + 0.78);
    thudGain.gain.setValueAtTime(0.5, now + 0.42);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
    thudOsc.connect(thudGain);
    thudGain.connect(this.masterGain);
    thudOsc.start(now + 0.42);
    thudOsc.stop(now + 0.85);

    // 3. Two heavy, labored concussed breaths
    const breathTimes = [0.75, 1.72];
    for (const offset of breathTimes) {
      const bSrc = this.ctx.createBufferSource();
      bSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(460, now + offset);
      bp.frequency.linearRampToValueAtTime(280, now + offset + 0.55);
      bp.Q.value = 1.8;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, now + offset);
      bg.gain.linearRampToValueAtTime(0.22, now + offset + 0.16);
      bg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.62);
      bSrc.connect(bp);
      bp.connect(bg);
      bg.connect(this.masterGain);
      bSrc.start(now + offset, this.randomNoiseOffset(0.7));
      bSrc.stop(now + offset + 0.65);
    }
  }

  public playExtractionUnlock(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playBuffer('gear_click', 'gear', this.masterGain, {
      gain: 0.55,
      rateScale: 0.78,
      baseFilterHz: 1400,
    });
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.65);
    g.gain.setValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now + 0.08);
    osc.stop(now + 0.72);
    this.playRadioChirp(true);
  }

  public playRadioChirp(positive = true): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = positive ? [1040, 1380] : [780, 520];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.12, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.09);
    });
  }
}

export const soundEngine = new TacticalAudioEngine();
