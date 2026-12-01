import * as THREE from 'three';
import asphaltAlbedoUrl from '../assets/textures/asphalt_albedo.png';
import asphaltNormalUrl from '../assets/textures/asphalt_normal.png';
import concreteAlbedoUrl from '../assets/textures/concrete_albedo.png';
import concreteNormalUrl from '../assets/textures/concrete_normal.png';
import crateAlbedoUrl from '../assets/textures/crate_albedo.png';
import crateNormalUrl from '../assets/textures/crate_normal.png';
import facadeAlbedoUrl from '../assets/textures/facade_albedo.png';
import facadeNormalUrl from '../assets/textures/facade_normal.png';
import metalAlbedoUrl from '../assets/textures/metal_albedo.png';
import metalNormalUrl from '../assets/textures/metal_normal.png';
import sidewalkAlbedoUrl from '../assets/textures/sidewalk_albedo.png';
import sidewalkNormalUrl from '../assets/textures/sidewalk_normal.png';
import tacticalRoughnessUrl from '../assets/textures/tactical_roughness.png';
import wallAlbedoUrl from '../assets/textures/wall_albedo.png';
import wallNormalUrl from '../assets/textures/wall_normal.png';

export interface ProceduralTextureSet {
  concreteMap: THREE.Texture;
  concreteBump: THREE.Texture;
  concreteNormal: THREE.Texture;
  wallMap: THREE.Texture;
  wallBump: THREE.Texture;
  wallNormal: THREE.Texture;
  crateMap: THREE.Texture;
  crateBump: THREE.Texture;
  crateNormal: THREE.Texture;
  metalMap: THREE.Texture;
  metalBump: THREE.Texture;
  metalNormal: THREE.Texture;
  hazardMap: THREE.Texture;
  asphaltMap: THREE.Texture;
  asphaltBump: THREE.Texture;
  asphaltNormal: THREE.Texture;
  sidewalkMap: THREE.Texture;
  sidewalkBump: THREE.Texture;
  sidewalkNormal: THREE.Texture;
  facadeMap: THREE.Texture;
  facadeBump: THREE.Texture;
  facadeNormal: THREE.Texture;
  gunmetalMap: THREE.Texture;
  gunmetalBump: THREE.Texture;
  polymerBump: THREE.Texture;
  tacticalRoughness: THREE.Texture;
  contactShadowMap: THREE.Texture;
  impactMarkMap: THREE.Texture;
  bloodSplatterMap: THREE.Texture;
  warmHighResPbrTextures: () => Promise<void>;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeNeutralCanvas(fillHex: string, size = 16): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = fillHex;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.Texture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function loadPbrImage(url: string, targetTex: THREE.Texture, isColor: boolean): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      targetTex.image = img;
      targetTex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      targetTex.generateMipmaps = true;
      targetTex.minFilter = THREE.LinearMipmapLinearFilter;
      targetTex.magFilter = THREE.LinearFilter;
      targetTex.needsUpdate = true;
      resolve();
    };
    img.onerror = () => {
      resolve();
    };
    img.src = url;
  });
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Concrete Yard Floor (fast Frame-0 procedural canvas, upgraded asynchronously to 1024x1024 PBR)
  const [cCanvas, cCtx] = makeCanvas(256);
  const [cbCanvas, cbCtx] = makeCanvas(256);
  cCtx.fillStyle = '#31363d';
  cCtx.fillRect(0, 0, 256, 256);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = Math.floor(seededNoise(i, 1, 1) * 256);
    const y = Math.floor(seededNoise(i, 2, 1) * 256);
    const v = Math.floor(40 + seededNoise(i, 3, 1) * 26);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cCtx.fillRect(x, y, 2, 2);

    const bv = Math.floor(110 + seededNoise(i, 4, 1) * 40);
    cbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    cbCtx.fillRect(x, y, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(15, 18, 22, 0.55)';
  cCtx.lineWidth = 2;
  cbCtx.strokeStyle = '#303030';
  cbCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 128) {
    cCtx.beginPath();
    cCtx.moveTo(g, 0);
    cCtx.lineTo(g, 256);
    cCtx.moveTo(0, g);
    cCtx.lineTo(256, g);
    cCtx.stroke();

    cbCtx.beginPath();
    cbCtx.moveTo(g, 0);
    cbCtx.lineTo(g, 256);
    cbCtx.moveTo(0, g);
    cbCtx.lineTo(256, g);
    cbCtx.stroke();
  }

  // 2. Industrial Concrete / Cinderblock Wall
  const [wCanvas, wCtx] = makeCanvas(256);
  const [wbCanvas, wbCtx] = makeCanvas(256);
  wCtx.fillStyle = '#484f58';
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#8a8a8a';
  wbCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = Math.floor(66 + seededNoise(r, c, 9) * 18);
      wCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
      wCtx.fillRect(c * bw + offset + 1, r * bh + 1, bw - 2, bh - 2);

      const bShade = Math.floor(135 + seededNoise(r, c, 12) * 35);
      wbCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      wbCtx.fillRect(c * bw + offset + 1, r * bh + 1, bw - 2, bh - 2);
    }
  }
  const grime = wCtx.createLinearGradient(0, 140, 0, 256);
  grime.addColorStop(0, 'rgba(18,22,26,0)');
  grime.addColorStop(1, 'rgba(14,17,21,0.45)');
  wCtx.fillStyle = grime;
  wCtx.fillRect(0, 140, 256, 116);

  // 3. Wooden Crate Planks
  const [crCanvas, crCtx] = makeCanvas(256);
  const [crbCanvas, crbCtx] = makeCanvas(256);
  crCtx.fillStyle = '#7c5b3b';
  crCtx.fillRect(0, 0, 256, 256);
  crbCtx.fillStyle = '#909090';
  crbCtx.fillRect(0, 0, 256, 256);

  for (let p = 0; p < 6; p++) {
    const y = p * (256 / 6);
    const tone = Math.floor(110 + seededNoise(p, 5, 3) * 24);
    crCtx.fillStyle = `rgb(${tone},${Math.floor(tone * 0.72)},${Math.floor(tone * 0.46)})`;
    crCtx.fillRect(0, y + 2, 256, 256 / 6 - 4);
    crCtx.fillStyle = '#382616';
    crCtx.fillRect(0, y, 256, 3);
    crbCtx.fillStyle = '#2e2e2e';
    crbCtx.fillRect(0, y, 256, 4);
  }
  for (let i = 0; i < 240; i++) {
    const y = Math.floor(seededNoise(i, 7, 4) * 256);
    const len = 30 + seededNoise(i, 8, 4) * 90;
    const x = Math.floor(seededNoise(i, 9, 4) * (256 - len));
    crCtx.fillStyle = 'rgba(42, 26, 12, 0.22)';
    crCtx.fillRect(x, y, len, 1);
  }

  // 4. Corrugated Shipping Container Metal
  const [mCanvas, mCtx] = makeCanvas(256);
  const [mbCanvas, mbCtx] = makeCanvas(256);
  for (let x = 0; x < 256; x += 16) {
    mCtx.fillStyle = '#8d96a0';
    mCtx.fillRect(x, 0, 8, 256);
    mCtx.fillStyle = '#626b75';
    mCtx.fillRect(x + 8, 0, 8, 256);

    mbCtx.fillStyle = '#d8d8d8';
    mbCtx.fillRect(x, 0, 8, 256);
    mbCtx.fillStyle = '#555555';
    mbCtx.fillRect(x + 8, 0, 8, 256);
  }

  // 5. Hazard Stripes (yellow/black industrial floor & drum band)
  const [hCanvas, hCtx] = makeCanvas(128);
  hCtx.fillStyle = '#d49a1a';
  hCtx.fillRect(0, 0, 128, 128);
  hCtx.fillStyle = '#181b1f';
  for (let i = -128; i < 256; i += 32) {
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + 16, 0);
    hCtx.lineTo(i + 144, 128);
    hCtx.lineTo(i + 128, 128);
    hCtx.closePath();
    hCtx.fill();
  }

  // 5b. Wet Asphalt Street Aggregate + Tar Cracks
  const [aCanvas, aCtx] = makeCanvas(256);
  const [abCanvas, abCtx] = makeCanvas(256);
  aCtx.fillStyle = '#1e232a';
  aCtx.fillRect(0, 0, 256, 256);
  abCtx.fillStyle = '#787878';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.floor(seededNoise(i, 1, 21) * 256);
    const y = Math.floor(seededNoise(i, 2, 21) * 256);
    const v = Math.floor(22 + seededNoise(i, 3, 21) * 28);
    aCtx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    aCtx.fillRect(x, y, 2, 2);
    const bv = Math.floor(96 + seededNoise(i, 4, 21) * 62);
    abCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abCtx.fillRect(x, y, 2, 2);
  }
  aCtx.strokeStyle = 'rgba(10, 12, 16, 0.65)';
  aCtx.lineWidth = 1.5;
  abCtx.strokeStyle = '#383838';
  abCtx.lineWidth = 2;
  for (let c = 0; c < 4; c++) {
    let cx = Math.floor(seededNoise(c, 1, 31) * 256);
    let cy = Math.floor(seededNoise(c, 2, 31) * 256);
    aCtx.beginPath();
    abCtx.beginPath();
    aCtx.moveTo(cx, cy);
    abCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (seededNoise(c, s, 32) - 0.5) * 44;
      cy += (seededNoise(c, s, 33) - 0.5) * 44;
      aCtx.lineTo(cx, cy);
      abCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    abCtx.stroke();
  }

  // 5c. Urban Concrete Sidewalk Paving Tiles
  const [swCanvas, swCtx] = makeCanvas(256);
  const [swbCanvas, swbCtx] = makeCanvas(256);
  swCtx.fillStyle = '#3d444d';
  swCtx.fillRect(0, 0, 256, 256);
  swbCtx.fillStyle = '#8d8d8d';
  swbCtx.fillRect(0, 0, 256, 256);
  const tileStep = 64;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const tone = Math.floor(62 + seededNoise(tx, ty, 44) * 16);
      swCtx.fillStyle = `rgb(${tone},${tone + 4},${tone + 9})`;
      swCtx.fillRect(tx * tileStep + 2, ty * tileStep + 2, tileStep - 4, tileStep - 4);
      const bTone = Math.floor(136 + seededNoise(tx, ty, 45) * 24);
      swbCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
      swbCtx.fillRect(tx * tileStep + 2, ty * tileStep + 2, tileStep - 4, tileStep - 4);
    }
  }
  for (let i = 0; i < 850; i++) {
    const x = Math.floor(seededNoise(i, 1, 46) * 256);
    const y = Math.floor(seededNoise(i, 2, 46) * 256);
    swCtx.fillStyle = 'rgba(20,24,28,0.22)';
    swCtx.fillRect(x, y, 2, 2);
  }

  // 5d. Multi-Story Urban Masonry / Concrete Building Facade with Window Grid
  const [fCanvas, fCtx] = makeCanvas(256);
  const [fbCanvas, fbCtx] = makeCanvas(256);
  fCtx.fillStyle = '#373d47';
  fCtx.fillRect(0, 0, 256, 256);
  fbCtx.fillStyle = '#9a9a9a';
  fbCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 64) {
    fCtx.fillStyle = '#2b3039';
    fCtx.fillRect(0, y, 256, 8);
    fbCtx.fillStyle = '#bcbcbc';
    fbCtx.fillRect(0, y, 256, 8);
  }
  for (let fl = 0; fl < 4; fl++) {
    for (let bay = 0; bay < 4; bay++) {
      const wx = bay * 64 + 14;
      const wy = fl * 64 + 16;
      const ww = 36;
      const wh = 36;
      fCtx.fillStyle = '#181c22';
      fCtx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      fbCtx.fillStyle = '#424242';
      fbCtx.fillRect(wx, wy, ww, wh);
      const roll = seededNoise(bay, fl, 61);
      if (roll > 0.78) {
        fCtx.fillStyle = '#735834';
      } else if (roll > 0.65) {
        fCtx.fillStyle = '#354d63';
      } else {
        fCtx.fillStyle = '#11161d';
      }
      fCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      fCtx.fillStyle = '#20262e';
      fCtx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
    }
  }

  // 6. Soft Radial Contact Shadow Disc
  const [sCanvas, sCtx] = makeCanvas(128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);

  // 7. Radial Bullet / Hit Impact Mark Texture
  const [iCanvas, iCtx] = makeCanvas(64);
  const iGrad = iCtx.createRadialGradient(32, 32, 2, 32, 32, 29);
  iGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
  iGrad.addColorStop(0.28, 'rgba(255,255,255,0.84)');
  iGrad.addColorStop(0.65, 'rgba(255,255,255,0.34)');
  iGrad.addColorStop(1, 'rgba(255,255,255,0)');
  iCtx.fillStyle = iGrad;
  iCtx.fillRect(0, 0, 64, 64);
  iCtx.strokeStyle = 'rgba(255,255,255,0.55)';
  iCtx.lineWidth = 2;
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2 + seededNoise(a, 3, 7) * 0.4;
    const r0 = 7;
    const r1 = 18 + seededNoise(a, 5, 7) * 11;
    iCtx.beginPath();
    iCtx.moveTo(32 + Math.cos(ang) * r0, 32 + Math.sin(ang) * r0);
    iCtx.lineTo(32 + Math.cos(ang) * r1, 32 + Math.sin(ang) * r1);
    iCtx.stroke();
  }

  // 7b. Rich Organic Blood Splatter Texture (white RGB + alpha so instanceColor tints cleanly)
  const [blCanvas, blCtx] = makeCanvas(128);
  const blGrad = blCtx.createRadialGradient(64, 64, 3, 64, 64, 34);
  blGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
  blGrad.addColorStop(0.45, 'rgba(255,255,255,0.92)');
  blGrad.addColorStop(0.78, 'rgba(255,255,255,0.48)');
  blGrad.addColorStop(1, 'rgba(255,255,255,0)');
  blCtx.fillStyle = blGrad;
  blCtx.beginPath();
  blCtx.arc(64, 64, 34, 0, Math.PI * 2);
  blCtx.fill();

  // Overlapping organic lobes around the pool center
  for (let b = 0; b < 9; b++) {
    const ang = (b / 9) * Math.PI * 2 + seededNoise(b, 11, 91) * 0.55;
    const dist = 10 + seededNoise(b, 17, 91) * 14;
    const rad = 8 + seededNoise(b, 23, 91) * 11;
    const cx = 64 + Math.cos(ang) * dist;
    const cy = 64 + Math.sin(ang) * dist;
    const lobeGrad = blCtx.createRadialGradient(cx, cy, 1, cx, cy, rad);
    lobeGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
    lobeGrad.addColorStop(0.65, 'rgba(255,255,255,0.58)');
    lobeGrad.addColorStop(1, 'rgba(255,255,255,0)');
    blCtx.fillStyle = lobeGrad;
    blCtx.beginPath();
    blCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    blCtx.fill();
  }

  // Directional arterial streaks & micro-droplets
  for (let s = 0; s < 14; s++) {
    const ang = (s / 14) * Math.PI * 2 + seededNoise(s, 31, 93) * 0.35;
    const r0 = 12 + seededNoise(s, 37, 93) * 8;
    const r1 = 30 + seededNoise(s, 41, 93) * 28;
    blCtx.strokeStyle = `rgba(255,255,255,${(0.45 + seededNoise(s, 43, 93) * 0.42).toFixed(2)})`;
    blCtx.lineWidth = 1.4 + seededNoise(s, 47, 93) * 2.8;
    blCtx.lineCap = 'round';
    blCtx.beginPath();
    blCtx.moveTo(64 + Math.cos(ang) * r0, 64 + Math.sin(ang) * r0);
    blCtx.lineTo(64 + Math.cos(ang) * r1, 64 + Math.sin(ang) * r1);
    blCtx.stroke();
  }
  for (let d = 0; d < 32; d++) {
    const ang = seededNoise(d, 53, 97) * Math.PI * 2;
    const dist = 22 + seededNoise(d, 59, 97) * 38;
    const r = 1.1 + seededNoise(d, 61, 97) * 2.9;
    const alpha = (0.45 + seededNoise(d, 67, 97) * 0.5).toFixed(2);
    blCtx.fillStyle = `rgba(255,255,255,${alpha})`;
    blCtx.beginPath();
    blCtx.arc(64 + Math.cos(ang) * dist, 64 + Math.sin(ang) * dist, r, 0, Math.PI * 2);
    blCtx.fill();
  }

  // 8. Brushed Anodized Gunmetal + Stippled Tactical Polymer
  const [gmCanvas, gmCtx] = makeCanvas(256);
  const [gmbCanvas, gmbCtx] = makeCanvas(256);
  const [polyCanvas, polyCtx] = makeCanvas(256);
  gmCtx.fillStyle = '#a4abb5';
  gmCtx.fillRect(0, 0, 256, 256);
  gmbCtx.fillStyle = '#808080';
  gmbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const streak = Math.floor(150 + seededNoise(y, 3, 71) * 32);
    gmCtx.fillStyle = `rgb(${streak},${streak + 3},${streak + 6})`;
    gmCtx.fillRect(0, y, 256, 1);
    const bStreak = Math.floor(114 + seededNoise(y, 7, 72) * 28);
    gmbCtx.fillStyle = `rgb(${bStreak},${bStreak},${bStreak})`;
    gmbCtx.fillRect(0, y, 256, 1);
  }
  polyCtx.fillStyle = '#7e7e7e';
  polyCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const stipple = Math.floor(100 + seededNoise(x, y, 79) * 58);
      polyCtx.fillStyle = `rgb(${stipple},${stipple},${stipple})`;
      polyCtx.fillRect(x, y, 2, 2);
    }
  }

  const concreteMap = configureTexture(cCanvas, true, 14, 14, maxAnisotropy);
  const concreteBump = configureTexture(cbCanvas, false, 14, 14, maxAnisotropy);
  const concreteNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 14, 14, maxAnisotropy);

  const wallMap = configureTexture(wCanvas, true, 2, 1, maxAnisotropy);
  const wallBump = configureTexture(wbCanvas, false, 2, 1, maxAnisotropy);
  const wallNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 2, 1, maxAnisotropy);

  const crateMap = configureTexture(crCanvas, true, 1, 1, maxAnisotropy);
  const crateBump = configureTexture(crbCanvas, false, 1, 1, maxAnisotropy);
  const crateNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 1, 1, maxAnisotropy);

  const metalMap = configureTexture(mCanvas, true, 2, 1, maxAnisotropy);
  const metalBump = configureTexture(mbCanvas, false, 2, 1, maxAnisotropy);
  const metalNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 2, 1, maxAnisotropy);

  const hazardMap = configureTexture(hCanvas, true, 4, 1, maxAnisotropy);

  const asphaltMap = configureTexture(aCanvas, true, 24, 24, maxAnisotropy);
  const asphaltBump = configureTexture(abCanvas, false, 24, 24, maxAnisotropy);
  const asphaltNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 24, 24, maxAnisotropy);

  const sidewalkMap = configureTexture(swCanvas, true, 6, 6, maxAnisotropy);
  const sidewalkBump = configureTexture(swbCanvas, false, 6, 6, maxAnisotropy);
  const sidewalkNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 6, 6, maxAnisotropy);

  const facadeMap = configureTexture(fCanvas, true, 2, 2, maxAnisotropy);
  const facadeBump = configureTexture(fbCanvas, false, 2, 2, maxAnisotropy);
  const facadeNormal = configureTexture(makeNeutralCanvas('#8080ff'), false, 2, 2, maxAnisotropy);

  const gunmetalMap = configureTexture(gmCanvas, true, 2, 2, maxAnisotropy);
  const gunmetalBump = configureTexture(gmbCanvas, false, 2, 2, maxAnisotropy);
  const polymerBump = configureTexture(polyCanvas, false, 3, 3, maxAnisotropy);

  const tacticalRoughness = configureTexture(makeNeutralCanvas('#d8d8d8'), false, 8, 8, maxAnisotropy);

  const contactShadowMap = new THREE.CanvasTexture(sCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  const impactMarkMap = new THREE.CanvasTexture(iCanvas);
  impactMarkMap.colorSpace = THREE.SRGBColorSpace;
  impactMarkMap.needsUpdate = true;

  const bloodSplatterMap = new THREE.CanvasTexture(blCanvas);
  bloodSplatterMap.colorSpace = THREE.SRGBColorSpace;
  bloodSplatterMap.needsUpdate = true;

  let warmPromise: Promise<void> | null = null;
  const warmHighResPbrTextures = (): Promise<void> => {
    if (warmPromise) return warmPromise;
    warmPromise = Promise.all([
      loadPbrImage(concreteAlbedoUrl, concreteMap, true),
      loadPbrImage(concreteNormalUrl, concreteNormal, false),
      loadPbrImage(wallAlbedoUrl, wallMap, true),
      loadPbrImage(wallNormalUrl, wallNormal, false),
      loadPbrImage(crateAlbedoUrl, crateMap, true),
      loadPbrImage(crateNormalUrl, crateNormal, false),
      loadPbrImage(metalAlbedoUrl, metalMap, true),
      loadPbrImage(metalNormalUrl, metalNormal, false),
      loadPbrImage(asphaltAlbedoUrl, asphaltMap, true),
      loadPbrImage(asphaltNormalUrl, asphaltNormal, false),
      loadPbrImage(sidewalkAlbedoUrl, sidewalkMap, true),
      loadPbrImage(sidewalkNormalUrl, sidewalkNormal, false),
      loadPbrImage(facadeAlbedoUrl, facadeMap, true),
      loadPbrImage(facadeNormalUrl, facadeNormal, false),
      loadPbrImage(tacticalRoughnessUrl, tacticalRoughness, false),
    ]).then(() => undefined);
    return warmPromise;
  };

  return {
    concreteMap,
    concreteBump,
    concreteNormal,
    wallMap,
    wallBump,
    wallNormal,
    crateMap,
    crateBump,
    crateNormal,
    metalMap,
    metalBump,
    metalNormal,
    hazardMap,
    asphaltMap,
    asphaltBump,
    asphaltNormal,
    sidewalkMap,
    sidewalkBump,
    sidewalkNormal,
    facadeMap,
    facadeBump,
    facadeNormal,
    gunmetalMap,
    gunmetalBump,
    polymerBump,
    tacticalRoughness,
    contactShadowMap,
    impactMarkMap,
    bloodSplatterMap,
    warmHighResPbrTextures,
    dispose: () => {
      concreteMap.dispose();
      concreteBump.dispose();
      concreteNormal.dispose();
      wallMap.dispose();
      wallBump.dispose();
      wallNormal.dispose();
      crateMap.dispose();
      crateBump.dispose();
      crateNormal.dispose();
      metalMap.dispose();
      metalBump.dispose();
      metalNormal.dispose();
      hazardMap.dispose();
      asphaltMap.dispose();
      asphaltBump.dispose();
      asphaltNormal.dispose();
      sidewalkMap.dispose();
      sidewalkBump.dispose();
      sidewalkNormal.dispose();
      facadeMap.dispose();
      facadeBump.dispose();
      facadeNormal.dispose();
      gunmetalMap.dispose();
      gunmetalBump.dispose();
      polymerBump.dispose();
      tacticalRoughness.dispose();
      contactShadowMap.dispose();
      impactMarkMap.dispose();
      bloodSplatterMap.dispose();
    },
  };
}
