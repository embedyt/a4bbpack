import * as THREE from 'three';

export interface BodycamPostParams {
  time: number;
  aspect: number;
  distortion: number;
  chromatic: number;
  grain: number;
  vignette: number;
  muzzleBoost: number;
  irMode: boolean;
  signalLoss?: number;
  fadeBlack?: number;
}

/**
 * Single-pass lightweight bodycam optical post-FX pipeline.
 * Combines subtle barrel/fisheye distortion, edge-only chromatic aberration,
 * sensor film grain, optical vignette, and muzzle flash warmth in 1 fullscreen quad draw
 * to keep mobile devices cool and at high FPS.
 */
export class BodycamPostPipeline {
  private target: THREE.WebGLRenderTarget;
  private orthoScene: THREE.Scene;
  private orthoCamera: THREE.OrthographicCamera;
  private material: THREE.ShaderMaterial;
  private quadGeo: THREE.PlaneGeometry;

  constructor(width: number, height: number, pixelRatio: number) {
    const rtW = Math.max(1, Math.floor(width * pixelRatio));
    const rtH = Math.max(1, Math.floor(height * pixelRatio));

    this.target = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.orthoScene = new THREE.Scene();
    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uTime: { value: 0 },
        uAspect: { value: width / Math.max(1, height) },
        uDistortion: { value: 0.068 },
        uChromatic: { value: 0.0024 },
        uGrain: { value: 0.028 },
        uVignette: { value: 0.42 },
        uMuzzleBoost: { value: 0 },
        uIrMode: { value: 0 },
        uSignalLoss: { value: 0 },
        uFadeBlack: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uAspect;
        uniform float uDistortion;
        uniform float uChromatic;
        uniform float uGrain;
        uniform float uVignette;
        uniform float uMuzzleBoost;
        uniform float uIrMode;
        uniform float uSignalLoss;
        uniform float uFadeBlack;
        varying vec2 vUv;

        void main() {
          vec2 centered = vUv - 0.5;
          vec2 aspectVec = vec2(centered.x * min(uAspect, 1.85), centered.y);
          float r2 = dot(aspectVec, aspectVec);

          // Subtle barrel/fisheye bodycam optics keeping center distortion-free
          float warp = 1.0 + uDistortion * r2;
          float zoomComp = 1.0 - uDistortion * 0.24;
          vec2 warpedUv = 0.5 + centered * warp * zoomComp;

          // Signal degradation horizontal scanline tear during operator collapse
          if (uSignalLoss > 0.01) {
            float band = floor(vUv.y * 48.0);
            float tearHash = fract(sin(band * 12.9898 + floor(uTime * 22.0) * 78.233) * 43758.5453);
            if (tearHash > 1.0 - uSignalLoss * 0.42) {
              warpedUv.x += (tearHash - 0.5) * 0.09 * uSignalLoss;
            }
          }

          vec2 safeUv = clamp(warpedUv, vec2(0.001), vec2(0.999));

          // Edge-only chromatic aberration (center avoids 2 extra texture taps on mobile)
          vec3 col;
          float caWeight = smoothstep(0.08, 0.65, r2) * (uChromatic + uSignalLoss * 0.008);
          if (caWeight > 0.0001) {
            vec2 caOffset = centered * caWeight;
            col.r = texture2D(tDiffuse, clamp(safeUv + caOffset, 0.001, 0.999)).r;
            col.g = texture2D(tDiffuse, safeUv).g;
            col.b = texture2D(tDiffuse, clamp(safeUv - caOffset, 0.001, 0.999)).b;
          } else {
            col = texture2D(tDiffuse, safeUv).rgb;
          }

          // Subtle warm sensor lift when muzzle fires
          col += vec3(0.09, 0.055, 0.02) * uMuzzleBoost * (1.0 - min(1.0, r2 * 0.7));

          // Optional IR tactical phosphor response
          if (uIrMode > 0.5) {
            float lum = dot(col, vec3(0.299, 0.587, 0.114));
            float scan = 0.96 + 0.04 * sin(vUv.y * 420.0);
            col = vec3(lum * 0.42, lum * 1.15, lum * 0.68) * scan;
          }

          // Luminance-aware bodycam CMOS grain (heavier sensor noise in dark shadows) + static snow on signal loss
          float grainTotal = uGrain + uSignalLoss * 0.24;
          if (grainTotal > 0.001) {
            float luma = dot(col, vec3(0.299, 0.587, 0.114));
            float darkWeight = mix(1.65, 0.38, smoothstep(0.04, 0.52, luma));
            float noise = fract(sin(dot(vUv * (190.0 + mod(uTime * 19.0, 29.0)), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
            col += noise * grainTotal * darkWeight;
          }

          // Smooth wide-angle bodycam lens perimeter vignette (closes tightly during signal loss)
          float vigStrength = clamp(uVignette + uSignalLoss * 0.78, 0.0, 1.3);
          float vig = 1.0 - smoothstep(0.18 - uSignalLoss * 0.12, 0.94 - uSignalLoss * 0.34, r2) * vigStrength;
          col *= max(0.0, vig);

          // Desaturate + fade to black smoothly
          if (uSignalLoss > 0.01) {
            float l = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(col, vec3(l * 0.95, l * 0.72, l * 0.72), uSignalLoss * 0.55);
          }
          col *= max(0.0, 1.0 - uFadeBlack);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(this.quadGeo, this.material);
    this.orthoScene.add(quad);
  }

  public setSize(width: number, height: number, pixelRatio: number): void {
    const rtW = Math.max(1, Math.floor(width * pixelRatio));
    const rtH = Math.max(1, Math.floor(height * pixelRatio));
    this.target.setSize(rtW, rtH);
    this.material.uniforms.uAspect.value = width / Math.max(1, height);
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    params: BodycamPostParams
  ): void {
    const u = this.material.uniforms;
    u.uTime.value = params.time;
    u.uAspect.value = params.aspect;
    u.uDistortion.value = params.distortion;
    u.uChromatic.value = params.chromatic;
    u.uGrain.value = params.grain;
    u.uVignette.value = params.vignette;
    u.uMuzzleBoost.value = params.muzzleBoost;
    u.uIrMode.value = params.irMode ? 1 : 0;
    u.uSignalLoss.value = params.signalLoss ?? 0;
    u.uFadeBlack.value = params.fadeBlack ?? 0;

    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.orthoScene, this.orthoCamera);
  }

  public dispose(): void {
    this.target.dispose();
    this.quadGeo.dispose();
    this.material.dispose();
  }
}
