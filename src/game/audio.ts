import adsOpticClickUrl from '../assets/sfx/ads_optic_click.wav';
import ambientUrbanNightUrl from '../assets/sfx/ambient_urban_night.wav';
import casingClinkUrl from '../assets/sfx/casing_clink.wav';
import explosionUrl from '../assets/sfx/explosion.mp3';
import explosionSubLayerUrl from '../assets/sfx/explosion_sub_layer.wav';
import fleshHitUrl from '../assets/sfx/flesh_hit.mp3';
import footstepUrl from '../assets/sfx/footstep.mp3';
import footstepGritUrl from '../assets/sfx/footstep_grit.wav';
import gearClickUrl from '../assets/sfx/gear_click.mp3';
import gearFoleyUrl from '../assets/sfx/gear_foley.wav';
import glassBreakUrl from '../assets/sfx/glass_break.mp3';
import glassShatterLayerUrl from '../assets/sfx/glass_shatter_layer.wav';
import heavyShotUrl from '../assets/sfx/heavy_shot.mp3';
import metalClatterUrl from '../assets/sfx/metal_clatter.wav';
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
import { AudioVariationKind, DEFAULT_AUDIO_VOLUMES, clampAudioVolumes, computeAudioVariation } from './rules';
import { AudioVolumeSettings, DestructibleKind, WeaponLoadout } from './types';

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
  | 'ads_optic_click'
  | 'explosion'
  | 'explosion_sub_layer'
  | 'ricochet'
  | 'glass_break'
  | 'glass_break_1'
  | 'glass_break_2'
  | 'glass_shatter_layer'
  | 'metal_clatter'
  | 'wood_hit'
  | 'metal_hit'
  | 'flesh_hit'
  | 'footstep'
  | 'footstep_grit'
  | 'casing_clink'
  | 'ambient_urban_night'
  | 'ui_confirm'
  | 'headshot_1'
  | 'headshot_2';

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
  ads_optic_click: adsOpticClickUrl,
  explosion: explosionUrl,
  explosion_sub_layer: explosionSubLayerUrl,
  ricochet: ricochetUrl,
  glass_break: glassBreakUrl,
  glass_break_1: '/assets/aistudio/glassbreak__1__0995409d.wav',
  glass_break_2: '/assets/aistudio/glassbreak__2__6bea84f7.wav',
  glass_shatter_layer: glassShatterLayerUrl,
  metal_clatter: metalClatterUrl,
  wood_hit: woodHitUrl,
  metal_hit: metalHitUrl,
  flesh_hit: fleshHitUrl,
  footstep: footstepUrl,
  footstep_grit: footstepGritUrl,
  casing_clink: casingClinkUrl,
  ambient_urban_night: ambientUrbanNightUrl,
  ui_confirm: '/assets/aistudio/confirmation_e2545f8c.wav',
  headshot_1: '/assets/aistudio/headshot__1__950d1425.wav',
  headshot_2: '/assets/aistudio/headshot__2__fb90ae89.wav',
};

export const DEFAULT_MENU_MUSIC_URL = '/assets/aistudio/chrome_90a1df93.wav';

class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiSfxGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private rawBuffers = new Map<SfxKey, ArrayBuffer>();
  private singleDecodePromises = new Map<SfxKey, Promise<AudioBuffer | null>>();
  private preloadStarted = false;
  private warmPromise: Promise<void> | null = null;
  private muted = false;
  private volumes: AudioVolumeSettings = { ...DEFAULT_AUDIO_VOLUMES };
  private ambientWanted = false;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private lastHeadshotVariant: 0 | 1 = 0;
  private lastHeadshotTimeSec = -1;
  private lastGlassBreakVariant: 0 | 1 = 0;
  private lastGlassBreakTimeSec = -1;

  // Menu background music (looping track with "behind-the-wall" submenu lowpass + spectrum analyser)
  private menuMusicUrl: string = DEFAULT_MENU_MUSIC_URL;
  private menuMusicRawBuffer: ArrayBuffer | null = null;
  private menuMusicBuffer: AudioBuffer | null = null;
  private menuMusicWarmPromise: Promise<void> | null = null;
  private menuMusicDecoding = false;
  private menuMusicWanted = false;
  private menuMusicMuffled = false;
  private menuMusicPlaying = false;
  private menuMusicSessionId = 0;
  private menuMusicStopTimer: number | null = null;
  private menuMusicSource: AudioBufferSourceNode | null = null;
  private menuMusicFilter: BiquadFilterNode | null = null;
  private menuMusicAnalyser: AnalyserNode | null = null;
  private menuMusicGain: GainNode | null = null;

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
      this.masterGain.gain.value = this.muted ? 0 : this.volumes.master;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.volumes.sfx;
      this.sfxGain.connect(this.masterGain);

      // Dedicated UI SFX channel independent of background menu music slider & fadeout
      this.uiSfxGain = this.ctx.createGain();
      this.uiSfxGain.gain.value = Math.max(0.45, this.volumes.sfx);
      this.uiSfxGain.connect(this.masterGain);

      this.masterGain.connect(this.masterFilter);
      this.masterFilter.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);

      this.ctx.addEventListener('statechange', () => {
        if (this.ctx?.state === 'running') {
          if (this.ambientWanted && !this.ambientSource) {
            this.tryStartAmbientLoop();
          }
          if (this.menuMusicWanted && !this.menuMusicSource) {
            this.tryStartMenuMusicLoop();
          }
        }
      });
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.ambientWanted && !this.ambientSource) {
          this.tryStartAmbientLoop();
        }
        if (this.menuMusicWanted && !this.menuMusicSource) {
          this.tryStartMenuMusicLoop();
        }
      });
    }
    if (!this.preloadStarted) {
      this.preloadStarted = true;
      void this.preloadAll();
    } else if (!this.menuMusicBuffer && !this.menuMusicDecoding) {
      void this.decodeMenuMusicIfNeeded();
    }
    if (this.ambientWanted) {
      this.tryStartAmbientLoop();
    }
    if (this.menuMusicWanted) {
      this.tryStartMenuMusicLoop();
    }
  }

  public setMenuMusicSource(url: string): void {
    const cleanUrl = url.trim();
    if (!cleanUrl || cleanUrl === this.menuMusicUrl) return;
    this.menuMusicUrl = cleanUrl;
    this.menuMusicRawBuffer = null;
    this.menuMusicBuffer = null;
    this.menuMusicWarmPromise = null;
    this.teardownMenuMusicNodes();
    if (this.menuMusicWanted) {
      this.tryStartMenuMusicLoop();
    }
  }

  public getMenuMusicSource(): string {
    return this.menuMusicUrl;
  }

  private computeTargetMenuMusicGain(): number {
    const musicVol = Math.max(0, Math.min(1, this.volumes.music));
    if (musicVol <= 0.005) return 0;
    const base = 0.46 * musicVol;
    return Math.max(0.0001, this.menuMusicMuffled ? base * 0.76 : base);
  }

  private computeTargetMenuMusicCutoffHz(): number {
    return this.menuMusicMuffled ? 1050 : 20000;
  }

  private teardownMenuMusicNodes(): void {
    if (this.menuMusicStopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.menuMusicStopTimer);
      this.menuMusicStopTimer = null;
    }
    if (this.menuMusicSource) {
      try {
        this.menuMusicSource.stop();
        this.menuMusicSource.disconnect();
      } catch {
        // ignore stop errors
      }
      this.menuMusicSource = null;
    }
    if (this.menuMusicFilter) {
      try {
        this.menuMusicFilter.disconnect();
      } catch {
        // ignore
      }
      this.menuMusicFilter = null;
    }
    if (this.menuMusicAnalyser) {
      try {
        this.menuMusicAnalyser.disconnect();
      } catch {
        // ignore
      }
      this.menuMusicAnalyser = null;
    }
    if (this.menuMusicGain) {
      try {
        this.menuMusicGain.disconnect();
      } catch {
        // ignore
      }
      this.menuMusicGain = null;
    }
    this.menuMusicPlaying = false;
  }

  private async warmMenuMusicAsset(): Promise<void> {
    if (this.menuMusicBuffer || this.menuMusicRawBuffer) return;
    if (this.menuMusicWarmPromise) return this.menuMusicWarmPromise;
    const url = this.menuMusicUrl;
    this.menuMusicWarmPromise = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const buf = await res.arrayBuffer();
        if (this.menuMusicUrl === url) {
          this.menuMusicRawBuffer = buf;
        }
      } catch {
        // ignore fetch failure
      }
    })();
    return this.menuMusicWarmPromise;
  }

  private async decodeMenuMusicIfNeeded(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || this.menuMusicBuffer || this.menuMusicDecoding) return;
    this.menuMusicDecoding = true;
    try {
      await this.warmMenuMusicAsset();
      let raw = this.menuMusicRawBuffer;
      if (!raw) {
        const res = await fetch(this.menuMusicUrl);
        if (!res.ok) return;
        raw = await res.arrayBuffer();
        this.menuMusicRawBuffer = raw;
      }
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      this.menuMusicBuffer = decoded;
      if (this.menuMusicWanted) {
        this.tryStartMenuMusicLoop();
      }
    } catch {
      // Graceful silence if decode fails
    } finally {
      this.menuMusicDecoding = false;
    }
  }

  private tryStartMenuMusicLoop(): void {
    if (!this.menuMusicWanted || !this.ctx || !this.masterGain) return;
    if (this.volumes.music <= 0.005) {
      return;
    }
    if (!this.menuMusicBuffer) {
      void this.decodeMenuMusicIfNeeded();
      return;
    }
    if (this.ctx.state !== 'running') {
      return;
    }
    if (this.menuMusicSource && this.menuMusicGain && this.menuMusicFilter) {
      // Already playing — restore target clarity & gain smoothly without restarting
      const now = this.ctx.currentTime;
      this.menuMusicGain.gain.cancelScheduledValues(now);
      this.menuMusicGain.gain.setTargetAtTime(this.computeTargetMenuMusicGain(), now, 0.14);
      this.menuMusicFilter.frequency.setTargetAtTime(this.computeTargetMenuMusicCutoffHz(), now, 0.12);
      this.menuMusicFilter.Q.setTargetAtTime(this.menuMusicMuffled ? 0.75 : 0.7, now, 0.12);
      this.menuMusicPlaying = true;
      return;
    }

    if (this.menuMusicStopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.menuMusicStopTimer);
      this.menuMusicStopTimer = null;
    }

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.menuMusicBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.computeTargetMenuMusicCutoffHz(), now);
    filter.Q.setValueAtTime(this.menuMusicMuffled ? 0.75 : 0.7, now);

    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.78;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -18;

    const gain = this.ctx.createGain();
    const targetGain = this.computeTargetMenuMusicGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(targetGain, now + 0.55);

    src.connect(filter);
    filter.connect(analyser);
    analyser.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    this.menuMusicSource = src;
    this.menuMusicFilter = filter;
    this.menuMusicAnalyser = analyser;
    this.menuMusicGain = gain;
    this.menuMusicPlaying = true;
  }

  public startMenuMusic(): void {
    this.menuMusicWanted = true;
    this.menuMusicSessionId++;
    if (this.menuMusicStopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.menuMusicStopTimer);
      this.menuMusicStopTimer = null;
    }
    this.unlock();
    this.tryStartMenuMusicLoop();
  }

  public stopMenuMusic(fadeSec = 0.45): void {
    this.menuMusicWanted = false;
    this.menuMusicPlaying = false;
    const session = ++this.menuMusicSessionId;
    if (this.menuMusicStopTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.menuMusicStopTimer);
      this.menuMusicStopTimer = null;
    }
    if (!this.ctx || !this.menuMusicGain || !this.menuMusicSource) {
      this.teardownMenuMusicNodes();
      return;
    }
    const now = this.ctx.currentTime;
    const dur = Math.max(0.06, fadeSec);
    this.menuMusicGain.gain.cancelScheduledValues(now);
    this.menuMusicGain.gain.setValueAtTime(Math.max(0.0001, this.menuMusicGain.gain.value), now);
    this.menuMusicGain.gain.linearRampToValueAtTime(0.0001, now + dur);

    if (typeof window !== 'undefined') {
      this.menuMusicStopTimer = window.setTimeout(() => {
        this.menuMusicStopTimer = null;
        if (this.menuMusicSessionId === session && !this.menuMusicWanted) {
          this.teardownMenuMusicNodes();
        }
      }, Math.ceil(dur * 1000) + 40);
    } else {
      this.teardownMenuMusicNodes();
    }
  }

  public setMenuMusicMuffled(muffled: boolean): void {
    this.menuMusicMuffled = muffled;
    if (!this.ctx || !this.menuMusicFilter || !this.menuMusicGain) return;
    const now = this.ctx.currentTime;
    this.menuMusicFilter.frequency.setTargetAtTime(
      this.computeTargetMenuMusicCutoffHz(),
      now,
      0.11
    );
    this.menuMusicFilter.Q.setTargetAtTime(muffled ? 0.75 : 0.7, now, 0.11);
    if (this.menuMusicWanted && this.volumes.music > 0.005) {
      this.menuMusicGain.gain.cancelScheduledValues(now);
      this.menuMusicGain.gain.setTargetAtTime(
        this.computeTargetMenuMusicGain(),
        now,
        0.12
      );
    }
  }

  public getMenuMusicSpectrum(out: Uint8Array<ArrayBuffer>): boolean {
    if (
      !this.ctx ||
      !this.menuMusicAnalyser ||
      !this.menuMusicPlaying ||
      !this.menuMusicWanted ||
      this.muted ||
      this.volumes.master <= 0.005 ||
      this.volumes.music <= 0.005 ||
      this.ctx.state !== 'running'
    ) {
      return false;
    }
    this.menuMusicAnalyser.getByteFrequencyData(out);
    return true;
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
    const targetAmbient = Math.max(0.0001, 0.085 * this.volumes.ambient);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(targetAmbient, now + 0.8);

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
    this.warmPromise = Promise.all([
      ...entries.map(async ([key, url]) => {
        if (this.buffers.has(key) || this.rawBuffers.has(key)) return;
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arrayBuf = await res.arrayBuffer();
          this.rawBuffers.set(key, arrayBuf);
        } catch {
          // Graceful fallback to procedural Web Audio synthesis
        }
      }),
      this.warmMenuMusicAsset(),
    ]).then(() => undefined);
    return this.warmPromise;
  }

  private async ensureSfxDecoded(key: SfxKey): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(key);
    if (existing) return existing;
    const ctx = this.ctx;
    if (!ctx) return null;
    const pending = this.singleDecodePromises.get(key);
    if (pending) return pending;

    const task = (async () => {
      try {
        let arrayBuf = this.rawBuffers.get(key);
        if (!arrayBuf) {
          const res = await fetch(SFX_URLS[key]);
          if (!res.ok) return null;
          arrayBuf = await res.arrayBuffer();
          this.rawBuffers.set(key, arrayBuf);
        }
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.buffers.set(key, decoded);
        if (key === 'ambient_urban_night' && this.ambientWanted) {
          this.tryStartAmbientLoop();
        }
        return decoded;
      } catch {
        return null;
      } finally {
        this.singleDecodePromises.delete(key);
      }
    })();

    this.singleDecodePromises.set(key, task);
    return task;
  }

  private async preloadAll(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    await this.warmAssets();
    const entries = Object.entries(SFX_URLS) as [SfxKey, string][];
    await Promise.all([
      ...entries.map(([key]) => this.ensureSfxDecoded(key)),
      this.decodeMenuMusicIfNeeded(),
    ]);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.volumes.master,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolumes(next: Partial<AudioVolumeSettings>): void {
    this.volumes = clampAudioVolumes({ ...this.volumes, ...next });
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volumes.master,
        now,
        0.02
      );
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    }
    if (this.uiSfxGain) {
      this.uiSfxGain.gain.setTargetAtTime(Math.max(0.45, this.volumes.sfx), now, 0.02);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(
        Math.max(0.0001, 0.085 * this.volumes.ambient),
        now,
        0.04
      );
    }
    if (this.volumes.music <= 0.005) {
      this.menuMusicPlaying = false;
      if (this.menuMusicGain && this.menuMusicSource) {
        const session = ++this.menuMusicSessionId;
        this.menuMusicGain.gain.cancelScheduledValues(now);
        this.menuMusicGain.gain.setValueAtTime(
          Math.max(0.0001, this.menuMusicGain.gain.value),
          now
        );
        this.menuMusicGain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
        if (typeof window !== 'undefined') {
          if (this.menuMusicStopTimer !== null) {
            window.clearTimeout(this.menuMusicStopTimer);
          }
          this.menuMusicStopTimer = window.setTimeout(() => {
            this.menuMusicStopTimer = null;
            if (this.menuMusicSessionId === session && this.volumes.music <= 0.005) {
              this.teardownMenuMusicNodes();
            }
          }, 150);
        } else {
          this.teardownMenuMusicNodes();
        }
      }
    } else if (this.menuMusicWanted) {
      if (this.menuMusicGain && this.menuMusicSource) {
        this.menuMusicSessionId++;
        if (this.menuMusicStopTimer !== null && typeof window !== 'undefined') {
          window.clearTimeout(this.menuMusicStopTimer);
          this.menuMusicStopTimer = null;
        }
        this.menuMusicGain.gain.cancelScheduledValues(now);
        this.menuMusicGain.gain.setTargetAtTime(
          this.computeTargetMenuMusicGain(),
          now,
          0.05
        );
        this.menuMusicPlaying = true;
      } else {
        this.tryStartMenuMusicLoop();
      }
    }
  }

  public getVolumes(): AudioVolumeSettings {
    return { ...this.volumes };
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
    if (!this.ctx || !this.sfxGain || this.muted || gainVal <= 0.01) return null;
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
    gainNode.connect(this.sfxGain);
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
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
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

    const playedSample = this.playBuffer(sampleKey, 'shot', this.sfxGain, {
      gain: isVykhlop ? 0.9 : suppressed ? 0.72 : isShotgun ? 1.04 : brake ? 0.98 : 0.9,
      rateScale: isVykhlop ? 0.96 : isPdw ? 1.05 : 1.0,
      baseFilterHz: isVykhlop ? 1200 : suppressed ? 1900 : isShotgun ? 1400 : 2400,
    });

    // Layer crisp mechanical bolt / transient snap
    this.playBuffer('shot_transient', 'shot', this.sfxGain, {
      gain: suppressed ? 0.22 : isShotgun ? 0.5 : 0.44,
      rateScale: isPdw ? 1.12 : isVykhlop ? 0.86 : 1.0,
      baseFilterHz: suppressed ? 2100 : 3200,
    });

    // Layer acoustic street / courtyard echo tail sample
    this.playBuffer('shot_echo_tail', 'shot', this.sfxGain, {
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
    punchGain.connect(this.sfxGain);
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
      crackGain.connect(this.sfxGain);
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
      tailGain.connect(this.sfxGain);
      tailSrc.start(now + 0.04, this.randomNoiseOffset(0.75));
      tailSrc.stop(now + 0.68);
    }

    // 4. Layered brass shell casing / 12G hull bounce clink on pavement
    const clinkDelay = (0.26 + Math.random() * 0.14) / v.playbackRate;
    const playedClink = this.playBuffer('casing_clink', 'gear', this.sfxGain, {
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
      clinkGain.connect(this.sfxGain);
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
      const now = this.ctx.currentTime;
      const nextVariant: 0 | 1 =
        Math.random() < 0.78
          ? this.lastGlassBreakVariant === 0
            ? 1
            : 0
          : Math.random() < 0.5
            ? 0
            : 1;
      this.lastGlassBreakVariant = nextVariant;
      const primaryKey: SfxKey = nextVariant === 0 ? 'glass_break_1' : 'glass_break_2';
      const altKey: SfxKey = nextVariant === 0 ? 'glass_break_2' : 'glass_break_1';
      const chosenKey: SfxKey | null = this.buffers.has(primaryKey)
        ? primaryKey
        : this.buffers.has(altKey)
          ? altKey
          : this.buffers.has('glass_break')
            ? 'glass_break'
            : null;

      const overlapDelta = this.lastGlassBreakTimeSec >= 0 ? now - this.lastGlassBreakTimeSec : 1;
      const overlapGainScale = overlapDelta < 0.095 ? 0.68 : 1.0;
      this.lastGlassBreakTimeSec = now;

      if (chosenKey) {
        this.playBuffer(chosenKey, 'impact', out, {
          gain: (destroyed ? 0.94 : 0.58) * overlapGainScale,
          rateScale: (destroyed ? 0.97 : 1.12) + (Math.random() - 0.5) * 0.08,
          baseFilterHz: destroyed ? 5600 : 4400,
        });
        return;
      }

      void this.ensureSfxDecoded('glass_break_1');
      void this.ensureSfxDecoded('glass_break_2');

      const played = this.playBuffer('glass_break', 'impact', out, {
        gain: (destroyed ? 0.9 : 0.55) * overlapGainScale,
        rateScale: destroyed ? 1.0 : 1.14,
        baseFilterHz: 4200,
      });
      if (destroyed) {
        this.playBuffer('glass_shatter_layer', 'impact', out, {
          gain: 0.78 * overlapGainScale,
          rateScale: 1.0,
          baseFilterHz: 5200,
          delaySec: 0.025,
        });
      }
      if (played) return;
    } else if (kind === 'drum' && destroyed) {
      const played = this.playBuffer('explosion', 'explosion', out, {
        gain: 1.05,
        baseFilterHz: 1100,
      });
      this.playBuffer('explosion_sub_layer', 'explosion', out, {
        gain: 0.95,
        rateScale: 0.96,
        baseFilterHz: 420,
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
    let out: AudioNode | null = this.sfxGain;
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
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const played = this.playBuffer('gear_click', 'gear', this.sfxGain, {
      gain: 0.36,
      rateScale: pitch,
      baseFilterHz: 1850,
    });
    this.playBuffer('gear_foley', 'gear', this.sfxGain, {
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
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playPropClatter(sx: number, sz: number, hard = false): void {
    if (!this.ctx || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 26);
    const out = this.connectSpatialChain(pan, gain * (hard ? 0.68 : 0.45), lowpassHz);
    if (!out) return;

    const played = this.playBuffer('metal_clatter', 'gear', out, {
      gain: hard ? 0.72 : 0.48,
      rateScale: hard ? 1.08 : 0.94,
      baseFilterHz: 2600,
      maxDurationSec: 0.55,
    });
    if (played) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1480 + Math.random() * 520, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playGlassShardClink(sx: number, sz: number): void {
    if (!this.ctx || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 28);
    const out = this.connectSpatialChain(pan, gain * 0.34, Math.max(4200, lowpassHz));
    if (!out) return;

    const clinkKey: SfxKey = this.buffers.has('glass_shatter_layer')
      ? 'glass_shatter_layer'
      : this.lastGlassBreakVariant === 0 && this.buffers.has('glass_break_2')
        ? 'glass_break_2'
        : this.buffers.has('glass_break_1')
          ? 'glass_break_1'
          : 'glass_shatter_layer';
    const played = this.playBuffer(clinkKey, 'impact', out, {
      gain: clinkKey === 'glass_shatter_layer' ? 0.44 : 0.32,
      rateScale: 1.48 + Math.random() * 0.35,
      baseFilterHz: 5600,
      maxDurationSec: 0.22,
    });
    if (played) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400 + Math.random() * 1400, now);
    osc.frequency.exponentialRampToValueAtTime(2100 + Math.random() * 600, now + 0.055);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playAdsClick(_pitch = 1): void {
    // Removed artificial ADS click sound per alpha 0.1.3 audio cleanup
  }

  public playReload(durationSec: number, isShotgun = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const key: SfxKey = isShotgun ? 'shotgun_reload' : 'rifle_reload';
    const buf = this.buffers.get(key);
    this.playBuffer('gear_foley', 'reload', this.sfxGain, {
      gain: 0.32,
      rateScale: 1.0,
      baseFilterHz: 1800,
      delaySec: 0.04,
    });
    if (buf) {
      const targetScale = Math.max(0.75, Math.min(1.45, buf.duration / Math.max(0.7, durationSec)));
      const played = this.playBuffer(key, 'reload', this.sfxGain, {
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
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freqs[idx] * v.filterFreqMult, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqs[idx] * 0.5, now + offset + 0.045);
      g.gain.setValueAtTime(0.1 * v.gainMult, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
  }

  public playHitMarker(kill: boolean, headshot: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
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
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('impact');
    this.playBuffer('flesh_hit', 'impact', this.sfxGain, {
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
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playHeadshotImpact(sx: number, sz: number, hasHelmet = true): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const { pan, gain, lowpassHz } = this.computeSpatial(sx, sz, 48);
    const out = this.connectSpatialChain(pan, Math.max(0.55, gain), lowpassHz);
    const now = this.ctx.currentTime;
    const v = computeAudioVariation('impact');

    // Alternate randomly between headshot (1).wav and headshot (2).wav with clean rapid-fire overlap scaling
    const nextVariant: 0 | 1 =
      Math.random() < 0.78
        ? this.lastHeadshotVariant === 0
          ? 1
          : 0
        : Math.random() < 0.5
          ? 0
          : 1;
    this.lastHeadshotVariant = nextVariant;
    const primaryKey: SfxKey = nextVariant === 0 ? 'headshot_1' : 'headshot_2';
    const altKey: SfxKey = nextVariant === 0 ? 'headshot_2' : 'headshot_1';
    const chosenKey = this.buffers.has(primaryKey)
      ? primaryKey
      : this.buffers.has(altKey)
        ? altKey
        : null;

    const overlapDelta = this.lastHeadshotTimeSec >= 0 ? now - this.lastHeadshotTimeSec : 1;
    const overlapGainScale = overlapDelta < 0.085 ? 0.72 : 1.0;
    this.lastHeadshotTimeSec = now;

    if (chosenKey) {
      if (out) {
        this.playBuffer(chosenKey, 'impact', out, {
          gain: 0.76 * overlapGainScale,
          rateScale: 1.0,
          baseFilterHz: 3200,
        });
      }
      // Subtle listener-centered presence so distant sniper headshots stay crisp
      this.playBuffer(chosenKey, 'impact', this.sfxGain, {
        gain: 0.42 * overlapGainScale,
        rateScale: 1.0,
        baseFilterHz: 3400,
      });
      return;
    }

    // Trigger background decode if fired before preload finished, and use procedural fallback meanwhile
    void this.ensureSfxDecoded('headshot_1');
    void this.ensureSfxDecoded('headshot_2');

    if (hasHelmet) {
      // CS2-style armored helmet "dink": sharp high-frequency metallic ping + kevlar/bone crunch
      if (out) {
        this.playBuffer('metal_hit', 'impact', out, {
          gain: 0.95 * overlapGainScale,
          rateScale: 1.48,
          baseFilterHz: 3400,
        });
        this.playBuffer('ricochet', 'impact', out, {
          gain: 0.36 * overlapGainScale,
          rateScale: 1.32,
          baseFilterHz: 4200,
        });
      }

      // Primary hollow steel/kevlar ring (listener-centered confirmation punch)
      const osc1 = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(2920 * v.filterFreqMult, now);
      osc1.frequency.exponentialRampToValueAtTime(1380, now + 0.085);
      g1.gain.setValueAtTime(0.001, now);
      g1.gain.linearRampToValueAtTime(0.34 * v.gainMult, now + 0.003);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc1.connect(g1);
      g1.connect(this.sfxGain);
      osc1.start(now);
      osc1.stop(now + 0.1);

      // Inharmonic upper metallic overtone for distinct "dink" snap
      const osc2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(4380 * v.filterFreqMult, now);
      osc2.frequency.exponentialRampToValueAtTime(2520, now + 0.068);
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.22 * v.gainMult, now + 0.002);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc2.connect(g2);
      g2.connect(this.sfxGain);
      osc2.start(now);
      osc2.stop(now + 0.08);

      // Tight crunch transient layered right behind the metallic ping
      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1850 * v.filterFreqMult, now);
        bp.Q.value = 1.8;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.32 * v.gainMult, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.056);
      }
    } else {
      // Unarmored headshot: snappy bone crunch + wet splatter transient
      if (out) {
        this.playBuffer('flesh_hit', 'impact', out, {
          gain: 1.05,
          rateScale: 1.24,
          baseFilterHz: 2250,
        });
      }

      const crackOsc = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      crackOsc.type = 'triangle';
      crackOsc.frequency.setValueAtTime(1720 * v.filterFreqMult, now);
      crackOsc.frequency.exponentialRampToValueAtTime(520, now + 0.055);
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.3 * v.gainMult, now + 0.002);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
      crackOsc.connect(cg);
      cg.connect(this.sfxGain);
      crackOsc.start(now);
      crackOsc.stop(now + 0.068);

      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1550 * v.filterFreqMult, now);
        bp.Q.value = 1.4;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.38 * v.gainMult, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.068);
      }
    }
  }

  public playDeathSequence(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Ear-ringing tinnitus tone (scaled cleanly by master & sfx volumes)
    if (this.masterGain) {
      const ringOsc = this.ctx.createOscillator();
      const ringGain = this.ctx.createGain();
      ringOsc.type = 'sine';
      ringOsc.frequency.setValueAtTime(3350, now);
      ringGain.gain.setValueAtTime(0.001, now);
      ringGain.gain.linearRampToValueAtTime(0.075 * this.volumes.sfx, now + 0.14);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + 2.65);
      ringOsc.connect(ringGain);
      ringGain.connect(this.masterGain);
      ringOsc.start(now);
      ringOsc.stop(now + 2.7);
    }

    // 2. Operator collapse thud onto concrete
    this.playBuffer('flesh_hit', 'impact', this.sfxGain, {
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
    thudGain.connect(this.sfxGain);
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
      bg.connect(this.sfxGain);
      bSrc.start(now + offset, this.randomNoiseOffset(0.7));
      bSrc.stop(now + offset + 0.65);
    }
  }

  public playExtractionUnlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.playBuffer('gear_click', 'gear', this.sfxGain, {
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
    g.connect(this.sfxGain);
    osc.start(now + 0.08);
    osc.stop(now + 0.72);
    this.playRadioChirp(true);
  }

  public playRadioChirp(positive = true): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = positive ? [1040, 1380] : [780, 520];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.12, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.09);
    });
  }

  private playConfirmBufferNow(buffer: AudioBuffer): void {
    if (!this.ctx || !this.uiSfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.9, now);
    src.connect(g);
    g.connect(this.uiSfxGain);
    src.start(now);
  }

  public playUiPlayConfirm(): void {
    this.unlock();
    if (!this.ctx || !this.uiSfxGain || this.muted) return;

    const cached = this.buffers.get('ui_confirm');
    const playFallbackSynth = () => {
      if (!this.ctx || !this.uiSfxGain || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = [
        { freq: 680, endFreq: 720, delay: 0.0, dur: 0.065, gain: 0.13, type: 'triangle' as OscillatorType },
        { freq: 1020, endFreq: 1360, delay: 0.055, dur: 0.13, gain: 0.15, type: 'sine' as OscillatorType },
        { freq: 1560, endFreq: 1560, delay: 0.11, dur: 0.16, gain: 0.09, type: 'sine' as OscillatorType },
      ];
      for (const n of notes) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = n.type;
        osc.frequency.setValueAtTime(n.freq, now + n.delay);
        if (n.endFreq !== n.freq) {
          osc.frequency.exponentialRampToValueAtTime(n.endFreq, now + n.delay + n.dur * 0.7);
        }
        g.gain.setValueAtTime(0.001, now + n.delay);
        g.gain.linearRampToValueAtTime(n.gain, now + n.delay + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
        osc.connect(g);
        g.connect(this.uiSfxGain);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.01);
      }
    };

    const triggerPlayback = () => {
      if (cached) {
        this.playConfirmBufferNow(cached);
        return;
      }
      void this.ensureSfxDecoded('ui_confirm').then((decoded) => {
        if (decoded) {
          this.playConfirmBufferNow(decoded);
        } else {
          playFallbackSynth();
        }
      });
    };

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(triggerPlayback);
    } else {
      triggerPlayback();
    }
  }

  public playUiTabSwitch(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.028);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.042);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, now);
      bp.Q.value = 2.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.07, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now, this.randomNoiseOffset(0.1));
      n.stop(now + 0.022);
    }
  }

  public playUiSelect(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(1060, now + 0.026);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  public playUiPanelToggle(open: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(open ? 420 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 690 : 370, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playUiEquip(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.playBuffer('gear_click', 'gear', this.sfxGain, {
      gain: 0.48,
      rateScale: 1.15,
      baseFilterHz: 2300,
    });
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1320, now + 0.015);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
    g.gain.setValueAtTime(0.09, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now + 0.015);
    osc.stop(now + 0.085);
  }

  public playUiLocked(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.065].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 220 : 165, now + offset);
      osc.frequency.exponentialRampToValueAtTime(105, now + offset + 0.055);
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.14, now + offset + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
    });
  }
}

export const soundEngine = new TacticalAudioEngine();
