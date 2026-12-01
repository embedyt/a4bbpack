import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { EnemyArchetype, WeaponLoadout } from './types';

export interface WeaponViewRig {
  root: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  muzzleFlashMesh: THREE.Mesh;
  laserBeam: THREE.Mesh | null;
  laserDot: THREE.Mesh | null;
  magazineMesh: THREE.Mesh;
  magBaseY: number;
  boltMesh: THREE.Mesh;
  adsOffset: THREE.Vector3;
  ammoBars: THREE.Mesh[];
  updateAmmoVisual: (ammo: number, magSize: number, inspectAmount: number) => void;
}

export function buildWeaponViewModel(
  loadout: WeaponLoadout,
  textures?: ProceduralTextureSet | null
): WeaponViewRig {
  const root = new THREE.Group();

  const receiverMat = new THREE.MeshStandardMaterial({
    color: loadout.chassis === 'mp7' ? 0x3a424c : 0x333942,
    map: textures?.gunmetalMap ?? null,
    bumpMap: textures?.gunmetalBump ?? null,
    bumpScale: textures ? 0.004 : 0,
    roughness: 0.44,
    metalness: 0.68,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x171a1f,
    bumpMap: textures?.polymerBump ?? null,
    bumpScale: textures ? 0.006 : 0,
    roughness: 0.84,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x424a56,
    bumpMap: textures?.gunmetalBump ?? null,
    bumpScale: textures ? 0.003 : 0,
    roughness: 0.28,
    metalness: 0.88,
  });
  const tanAccentMat = new THREE.MeshStandardMaterial({
    color: 0x746753,
    bumpMap: textures?.polymerBump ?? null,
    bumpScale: textures ? 0.005 : 0,
    roughness: 0.72,
    metalness: 0.12,
  });

  const isShotgun = loadout.chassis === 'benelli';
  const isPdw = loadout.chassis === 'mp7';
  const isVykhlop = loadout.chassis === 'vykhlop';

  // 1. Upper & Lower Receiver
  const recLength = isVykhlop ? 0.36 : isPdw ? 0.24 : isShotgun ? 0.29 : 0.28;
  const upperGeo = new THREE.BoxGeometry(
    isVykhlop ? 0.048 : 0.044,
    isVykhlop ? 0.068 : 0.056,
    recLength
  );
  const upper = new THREE.Mesh(upperGeo, receiverMat);
  upper.position.set(0, 0, isVykhlop ? 0.055 : 0);
  root.add(upper);

  // Fire selector switch (-X left receiver face) & ejection port plate (+X right face)
  const selector = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.009, 0.022), steelMat);
  selector.position.set(-(isVykhlop ? 0.026 : 0.024), -0.008, isVykhlop ? 0.01 : 0.048);
  selector.rotation.x = -0.35;
  root.add(selector);

  const ejectionPort = new THREE.Mesh(
    new THREE.BoxGeometry(0.004, 0.018, 0.058),
    new THREE.MeshStandardMaterial({ color: 0x101317, roughness: 0.5, metalness: 0.7 })
  );
  ejectionPort.position.set(isVykhlop ? 0.023 : 0.021, 0.012, isVykhlop ? 0.06 : 0.01);
  root.add(ejectionPort);

  // Top Picatinny Rail
  const railGeo = new THREE.BoxGeometry(
    0.026,
    0.01,
    isVykhlop ? 0.26 : recLength + (isPdw ? 0.02 : 0.16)
  );
  const rail = new THREE.Mesh(railGeo, steelMat);
  rail.position.set(0, isVykhlop ? 0.039 : 0.032, isVykhlop ? -0.02 : isPdw ? -0.01 : -0.07);
  root.add(rail);

  // Handguard / Forend
  const hgLen = isVykhlop ? 0.14 : isPdw ? 0.12 : isShotgun ? 0.24 : 0.22;
  const hgGeo = new THREE.BoxGeometry(0.048, isVykhlop ? 0.056 : 0.052, hgLen);
  const handguard = new THREE.Mesh(
    hgGeo,
    isVykhlop ? polymerMat : isPdw ? polymerMat : tanAccentMat
  );
  handguard.position.set(
    0,
    -0.002,
    isVykhlop ? -0.15 : -(recLength * 0.5 + hgLen * 0.5) + 0.02
  );
  root.add(handguard);

  // Barrel
  const barrelLen = isVykhlop ? 0.05 : isPdw ? 0.14 : isShotgun ? 0.34 : 0.28;
  const barrelGeo = new THREE.CylinderGeometry(
    isVykhlop ? 0.014 : 0.009,
    isVykhlop ? 0.015 : 0.01,
    barrelLen,
    12
  );
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, steelMat);
  barrel.position.set(
    0,
    0.006,
    isVykhlop ? -0.23 : -(recLength * 0.5 + barrelLen * 0.5)
  );
  root.add(barrel);

  // Shotgun under-tube
  if (isShotgun) {
    const tubeGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.31, 10);
    tubeGeo.rotateX(Math.PI / 2);
    const tube = new THREE.Mesh(tubeGeo, steelMat);
    tube.position.set(0, -0.018, -(recLength * 0.5 + 0.15));
    root.add(tube);
  }

  // Pistol Grip
  const gripGeo = new THREE.BoxGeometry(0.032, 0.105, 0.042);
  const grip = new THREE.Mesh(gripGeo, polymerMat);
  grip.position.set(0, -0.068, isVykhlop ? -0.015 : 0.065);
  grip.rotation.x = 0.24;
  root.add(grip);

  // Magazine & Diegetic Ammo Bars (Witness Window on rifles/PDW/sniper, Side-Saddle on shotgun)
  const magBaseY = -0.075;
  const magW = isVykhlop ? 0.032 : 0.026;
  const magLen = isVykhlop ? 0.12 : isPdw ? 0.14 : isShotgun ? 0.04 : 0.135;
  const magDepth = isVykhlop ? 0.074 : 0.052;
  const magGeo = new THREE.BoxGeometry(magW, magLen, magDepth);
  const magazineMesh = new THREE.Mesh(magGeo, polymerMat);
  magazineMesh.position.set(
    0,
    magBaseY,
    isVykhlop ? 0.135 : isPdw ? 0.065 : -0.03
  );
  magazineMesh.rotation.x = isPdw ? 0.24 : -0.08;
  if (isShotgun) magazineMesh.visible = false;
  root.add(magazineMesh);

  const ammoBars: THREE.Mesh[] = [];
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b44c,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.04,
    roughness: 0.26,
    metalness: 0.85,
  });
  const redShellMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xef4444,
    emissiveIntensity: 0.04,
    roughness: 0.45,
    metalness: 0.18,
  });
  const followerMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0xf97316,
    emissiveIntensity: 0.08,
    roughness: 0.5,
    metalness: 0.1,
  });
  const witnessGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.02,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.36,
  });

  if (!isShotgun) {
    // Magazine witness slot recessed rail + smoked window panes on both sides
    const slotH = magLen * 0.72;
    const slotDepth = magDepth * 0.56;
    const recessMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d10,
      roughness: 0.9,
      metalness: 0.1,
    });
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(magW + 0.0012, slotH, slotDepth),
      recessMat
    );
    recess.position.set(0, -0.005, 0);
    magazineMesh.add(recess);

    const glassLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.001, slotH + 0.004, slotDepth + 0.004),
      witnessGlassMat
    );
    glassLeft.position.set(-(magW * 0.5 + 0.0016), -0.005, 0);
    magazineMesh.add(glassLeft);

    const glassRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.001, slotH + 0.004, slotDepth + 0.004),
      witnessGlassMat
    );
    glassRight.position.set(magW * 0.5 + 0.0016, -0.005, 0);
    magazineMesh.add(glassRight);

    // Orange high-vis follower at bottom of stack
    const follower = new THREE.Mesh(
      new THREE.BoxGeometry(magW + 0.0022, 0.005, slotDepth * 0.84),
      followerMat
    );
    follower.position.set(0, -0.005 - slotH * 0.46, 0);
    magazineMesh.add(follower);

    // 10 visible stacked brass cartridges inside the witness slot
    const barCount = 10;
    const stepY = (slotH * 0.84) / barCount;
    const startY = -0.005 - slotH * 0.38;
    for (let i = 0; i < barCount; i++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(magW + 0.0024, stepY * 0.66, slotDepth * 0.78),
        brassMat
      );
      bar.position.set(0, startY + i * stepY, 0);
      magazineMesh.add(bar);
      ammoBars.push(bar);
    }
  } else {
    // Shotgun left-receiver 8-shell side-saddle carrier (-X face turns straight to camera on inspect)
    const saddlePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.036, 0.156),
      polymerMat
    );
    saddlePlate.position.set(-0.025, -0.004, 0.015);
    root.add(saddlePlate);

    for (let i = 0; i < 8; i++) {
      const sz = -0.048 + i * 0.018;
      const shellGroup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.034, 8),
        redShellMat
      );
      shellGroup.position.set(-0.031, -0.002, sz);
      const brassRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0058, 0.0058, 0.009, 8),
        brassMat
      );
      brassRim.position.set(0, -0.014, 0);
      shellGroup.add(brassRim);
      root.add(shellGroup);
      ammoBars.push(shellGroup);
    }
  }

  // Stock / Heavy Bullpup Buttpad
  const stockGeo = new THREE.BoxGeometry(
    isVykhlop ? 0.042 : 0.036,
    isVykhlop ? 0.092 : 0.08,
    isVykhlop ? 0.065 : 0.16
  );
  const stock = new THREE.Mesh(stockGeo, polymerMat);
  stock.position.set(0, -0.015, isVykhlop ? 0.245 : recLength * 0.5 + 0.075);
  root.add(stock);

  if (isVykhlop) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.12), receiverMat);
    cheek.position.set(0, 0.038, 0.165);
    root.add(cheek);
  }

  // Bolt carrier (kicks back on shot)
  const boltGeo = new THREE.BoxGeometry(0.012, 0.018, 0.055);
  const boltMesh = new THREE.Mesh(boltGeo, steelMat);
  boltMesh.position.set(0.022, 0.014, isVykhlop ? 0.06 : 0.01);
  root.add(boltMesh);

  // 2. Optic Attachment (open-window housings for true ADS sight picture)
  let adsY = isVykhlop ? -0.076 : -0.068;
  const opticZ = isVykhlop ? -0.035 : -0.015;
  const opticBaseY = isVykhlop ? 0.046 : 0.038;
  if (loadout.optic === 'holo') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.068), receiverMat);
    base.position.set(0, opticBaseY, opticZ);
    root.add(base);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.032, 0.062), receiverMat);
    leftWall.position.set(-0.017, opticBaseY + 0.018, opticZ);
    root.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.032, 0.062), receiverMat);
    rightWall.position.set(0.017, opticBaseY + 0.018, opticZ);
    root.add(rightWall);

    const topHood = new THREE.Mesh(new THREE.BoxGeometry(0.039, 0.006, 0.062), receiverMat);
    topHood.position.set(0, opticBaseY + 0.034, opticZ);
    root.add(topHood);

    const lensGeo = new THREE.PlaneGeometry(0.029, 0.026);
    const lensMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, opticBaseY + 0.018, opticZ);
    root.add(lens);

    const dotGeo = new THREE.RingGeometry(0.0028, 0.0042, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(0, opticBaseY + 0.018, opticZ + 0.001);
    root.add(dot);
    adsY = -(opticBaseY + 0.018);
  } else if (loadout.optic === 'red_dot') {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.048), steelMat);
    riser.position.set(0, opticBaseY + 0.002, opticZ - 0.005);
    root.add(riser);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.0035, 8, 20),
      steelMat
    );
    ring.position.set(0, opticBaseY + 0.021, opticZ - 0.005);
    root.add(ring);

    const dotGeo = new THREE.CircleGeometry(0.002, 12);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(0, opticBaseY + 0.021, opticZ - 0.005);
    root.add(dot);
    adsY = -(opticBaseY + 0.021);
  } else {
    const rearLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, isVykhlop ? 0.032 : 0.02, 0.014),
      steelMat
    );
    rearLeft.position.set(-0.01, isVykhlop ? 0.056 : 0.047, isVykhlop ? 0.075 : 0.08);
    root.add(rearLeft);

    const rearRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, isVykhlop ? 0.032 : 0.02, 0.014),
      steelMat
    );
    rearRight.position.set(0.01, isVykhlop ? 0.056 : 0.047, isVykhlop ? 0.075 : 0.08);
    root.add(rearRight);

    const frontPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, isVykhlop ? 0.036 : 0.022, 0.012),
      steelMat
    );
    frontPost.position.set(
      0,
      isVykhlop ? 0.058 : 0.047,
      isVykhlop ? -0.14 : -(recLength * 0.5 + hgLen - 0.03)
    );
    root.add(frontPost);
    adsY = isVykhlop ? -0.062 : -0.051;
  }

  // 3. Muzzle / Integral Suppressor Assembly
  const muzzleZ = isVykhlop ? -0.24 : -(recLength * 0.5 + barrelLen);
  const muzzleAnchor = new THREE.Object3D();
  if (isVykhlop) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.023, 0.03, 16).rotateX(Math.PI / 2),
      steelMat
    );
    collar.position.set(0, 0.006, muzzleZ);
    root.add(collar);

    const integralSupGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.29, 18);
    integralSupGeo.rotateX(Math.PI / 2);
    const integralSup = new THREE.Mesh(integralSupGeo, polymerMat);
    integralSup.position.set(0, 0.006, muzzleZ - 0.155);
    root.add(integralSup);

    const endCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.025, 0.018, 16).rotateX(Math.PI / 2),
      steelMat
    );
    endCap.position.set(0, 0.006, muzzleZ - 0.305);
    root.add(endCap);

    muzzleAnchor.position.set(0, 0.006, muzzleZ - 0.316);
  } else if (loadout.muzzle === 'suppressor') {
    const supGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 14);
    supGeo.rotateX(Math.PI / 2);
    const sup = new THREE.Mesh(supGeo, polymerMat);
    sup.position.set(0, 0.006, muzzleZ - 0.065);
    root.add(sup);
    muzzleAnchor.position.set(0, 0.006, muzzleZ - 0.14);
  } else if (loadout.muzzle === 'compensator') {
    const compGeo = new THREE.BoxGeometry(0.022, 0.022, 0.052);
    const comp = new THREE.Mesh(compGeo, steelMat);
    comp.position.set(0, 0.006, muzzleZ - 0.022);
    root.add(comp);
    muzzleAnchor.position.set(0, 0.006, muzzleZ - 0.052);
  } else {
    const brakeGeo = new THREE.CylinderGeometry(0.015, 0.013, 0.048, 8);
    brakeGeo.rotateX(Math.PI / 2);
    const brake = new THREE.Mesh(brakeGeo, steelMat);
    brake.position.set(0, 0.006, muzzleZ - 0.02);
    root.add(brake);
    muzzleAnchor.position.set(0, 0.006, muzzleZ - 0.048);
  }
  root.add(muzzleAnchor);

  // Muzzle Flash Star
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), flashMat);
  muzzleFlashMesh.scale.set(1, 1, 1.9);
  muzzleAnchor.add(muzzleFlashMesh);

  // 4. Underbarrel Attachment
  const ubZ = isVykhlop ? -0.14 : -(recLength * 0.5 + hgLen * 0.55);
  let laserBeam: THREE.Mesh | null = null;
  let laserDot: THREE.Mesh | null = null;
  if (loadout.underbarrel === 'vertical_grip') {
    const vg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.095, 10), polymerMat);
    vg.position.set(0, -0.065, ubZ);
    root.add(vg);
  } else if (loadout.underbarrel === 'angled_grip') {
    const ag = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.088), tanAccentMat);
    ag.position.set(0, -0.04, ubZ);
    ag.rotation.x = -0.35;
    root.add(ag);
  } else if (loadout.underbarrel === 'laser') {
    const peq = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.065), tanAccentMat);
    peq.position.set(0.028, 0.016, ubZ - 0.02);
    root.add(peq);

    const beamGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 16, 6);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, -8);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    laserBeam = new THREE.Mesh(beamGeo, beamMat);
    laserBeam.position.set(0.034, 0.018, ubZ - 0.05);
    root.add(laserBeam);

    laserDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
  }

  // 5. Side-mounted Tactical Flashlight
  const lightPod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.085, 10), steelMat);
  lightPod.rotation.x = Math.PI / 2;
  lightPod.position.set(-0.032, 0.004, ubZ - 0.03);
  root.add(lightPod);

  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.014, 0.018, 10),
    new THREE.MeshStandardMaterial({
      color: 0x11151b,
      roughness: 0.35,
      metalness: 0.7,
      emissive: 0xfff5dc,
      emissiveIntensity: 0.65,
    })
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(-0.032, 0.004, ubZ - 0.078);
  root.add(bezel);

  const updateAmmoVisual = (ammo: number, magSize: number, inspectAmount: number) => {
    const ratio = magSize > 0 ? Math.max(0, Math.min(1, ammo / magSize)) : 0;
    const visibleCount =
      ammo <= 0 ? 0 : Math.max(1, Math.round(ratio * ammoBars.length));
    for (let i = 0; i < ammoBars.length; i++) {
      ammoBars[i].visible = i < visibleCount;
    }
    const lowAmmo = ammo <= Math.max(1, Math.floor(magSize * 0.25));
    brassMat.emissive.setHex(lowAmmo ? 0xf97316 : 0xfbbf24);
    brassMat.emissiveIntensity = 0.04 + inspectAmount * 0.72;
    redShellMat.emissiveIntensity = 0.04 + inspectAmount * 0.55;
    followerMat.emissive.setHex(ammo <= 0 ? 0xef4444 : 0xf97316);
    followerMat.emissiveIntensity = (ammo <= 0 ? 0.25 : 0.06) + inspectAmount * 0.7;
    witnessGlassMat.emissiveIntensity = 0.02 + inspectAmount * 0.22;
  };

  return {
    root,
    muzzleAnchor,
    muzzleFlashMesh,
    laserBeam,
    laserDot,
    magazineMesh,
    magBaseY,
    boltMesh,
    adsOffset: new THREE.Vector3(0, adsY, -0.24),
    ammoBars,
    updateAmmoVisual,
  };
}

export interface EnemyRig {
  group: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  shadowPlane: THREE.Mesh;
  headMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  torsoMesh: THREE.Mesh;
  touchHeadProxy: THREE.Mesh;
  touchTorsoProxy: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  armGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
  telegraphLaser: THREE.Mesh;
  shieldMesh: THREE.Mesh | null;
  priorityMarker: THREE.Mesh | null;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  scale: number;
}

export function buildEnemyRig(
  archetype: EnemyArchetype,
  contactShadowMap: THREE.Texture,
  isPriorityTarget = false
): EnemyRig {
  const group = new THREE.Group();

  const gearColor = isPriorityTarget
    ? 0x4c1d24
    : archetype === 'heavy'
      ? 0x262b33
      : archetype === 'flanker'
        ? 0x3b4240
        : 0x363a30;
  const clothColor = isPriorityTarget
    ? 0x201a1e
    : archetype === 'heavy'
      ? 0x1d2025
      : archetype === 'flanker'
        ? 0x4b514c
        : 0x2f332c;
  const visorColor = isPriorityTarget
    ? 0xff3b5c
    : archetype === 'heavy'
      ? 0xef4444
      : archetype === 'flanker'
        ? 0xf59e0b
        : 0x38bdf8;

  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: 0.88,
    metalness: 0.05,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: gearColor,
    roughness: isPriorityTarget ? 0.36 : 0.45,
    metalness: isPriorityTarget ? 0.52 : 0.35,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x15181c,
    roughness: 0.35,
    metalness: 0.8,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorColor,
    emissive: visorColor,
    emissiveIntensity: isPriorityTarget ? 1.45 : 0.9,
    roughness: 0.15,
    metalness: 0.6,
  });

  const baseScale = archetype === 'heavy' ? 1.12 : archetype === 'flanker' ? 0.96 : 1.0;
  const scale = isPriorityTarget ? baseScale * 1.05 : baseScale;

  // Contact shadow disc grounded at y = 0.015
  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.55 * scale, 16),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  // Pelvis root (hip height y = 0.78 * scale)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.78 * scale, 0);
  group.add(pelvisGroup);

  // Hip-pivoted Legs
  const legGeo = new THREE.BoxGeometry(0.16 * scale, 0.78 * scale, 0.18 * scale);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.13 * scale, 0, 0);
  const leftLeg = new THREE.Mesh(legGeo, clothMat);
  leftLeg.position.set(0, -0.39 * scale, 0);
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  pelvisGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.13 * scale, 0, 0);
  const rightLeg = new THREE.Mesh(legGeo, clothMat);
  rightLeg.position.set(0, -0.39 * scale, 0);
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  pelvisGroup.add(rightLegPivot);

  // Waist-pivoted Upper Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0, 0);
  pelvisGroup.add(torsoPivot);

  // Torso + Tactical Plate Carrier
  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.46 * scale, 0.62 * scale, 0.28 * scale),
    armorMat
  );
  torsoMesh.position.set(0, 0.3 * scale, 0);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoPivot.add(torsoMesh);

  const platePouches = new THREE.Mesh(
    new THREE.BoxGeometry(0.38 * scale, 0.22 * scale, 0.33 * scale),
    clothMat
  );
  platePouches.position.set(0, 0.24 * scale, 0.02);
  torsoPivot.add(platePouches);

  // Neck-pivoted Head + Visor
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62 * scale, 0);
  torsoPivot.add(headPivot);

  const headMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155 * scale, 0.165 * scale, 0.26 * scale, 12),
    armorMat
  );
  headMesh.position.set(0, 0.14 * scale, 0);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.22 * scale, 0.065 * scale, 0.12 * scale),
    visorMat
  );
  visor.position.set(0, 0.14 * scale, 0.11 * scale);
  headPivot.add(visor);

  // Left Support Arm
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.24 * scale, 0.44 * scale, 0.06);
  const leftArmMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12 * scale, 0.12 * scale, 0.36 * scale),
    clothMat
  );
  leftArmMesh.position.set(0.06 * scale, -0.04 * scale, 0.15 * scale);
  leftArmPivot.add(leftArmMesh);
  torsoPivot.add(leftArmPivot);

  // Weapon Arm Group (+Z forward facing)
  const armGroup = new THREE.Group();
  armGroup.position.set(0.22 * scale, 0.44 * scale, 0.08);

  const armMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.13 * scale, 0.13 * scale, 0.42 * scale),
    clothMat
  );
  armMesh.position.set(0, 0, 0.16 * scale);
  armGroup.add(armMesh);

  const enemyRifle = new THREE.Mesh(
    new THREE.BoxGeometry(0.06 * scale, 0.09 * scale, 0.56 * scale),
    gunMat
  );
  enemyRifle.position.set(-0.04, 0.02, 0.36 * scale);
  armGroup.add(enemyRifle);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.085, 0),
    new THREE.MeshBasicMaterial({ color: 0xffae42, transparent: true, opacity: 0 })
  );
  muzzleFlash.position.set(-0.04, 0.02, 0.68 * scale);
  armGroup.add(muzzleFlash);

  // Telegraph Laser Sight (visible during enemy windup before firing)
  const laserGeo = new THREE.CylinderGeometry(0.006, 0.006, 18, 6);
  laserGeo.rotateX(Math.PI / 2);
  laserGeo.translate(0, 0, 9);
  const telegraphLaser = new THREE.Mesh(
    laserGeo,
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  telegraphLaser.position.set(-0.04, 0.02, 0.66 * scale);
  armGroup.add(telegraphLaser);

  torsoPivot.add(armGroup);

  // Optional Ballistic Shield for Heavy Pointman
  let shieldMesh: THREE.Mesh | null = null;
  if (archetype === 'heavy') {
    shieldMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.95, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x1c2128,
        roughness: 0.38,
        metalness: 0.72,
      })
    );
    shieldMesh.position.set(-0.26, 0.24 * scale, 0.28);
    shieldMesh.castShadow = true;
    torsoPivot.add(shieldMesh);
  }

  let priorityMarker: THREE.Mesh | null = null;
  if (isPriorityTarget) {
    const hvtTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.72,
    });
    const chestBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.28 * scale, 0.08 * scale, 0.31 * scale),
      hvtTrimMat
    );
    chestBadge.position.set(0, 0.44 * scale, 0.02);
    torsoPivot.add(chestBadge);

    const shoulderL = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * scale, 0.12 * scale, 0.24 * scale),
      hvtTrimMat
    );
    shoulderL.position.set(-0.27 * scale, 0.52 * scale, 0);
    torsoPivot.add(shoulderL);

    const shoulderR = new THREE.Mesh(
      new THREE.BoxGeometry(0.14 * scale, 0.12 * scale, 0.24 * scale),
      hvtTrimMat
    );
    shoulderR.position.set(0.27 * scale, 0.52 * scale, 0);
    torsoPivot.add(shoulderR);

    priorityMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1 * scale, 0),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.88,
      })
    );
    priorityMarker.position.set(0, 2.12 * scale, 0);
    group.add(priorityMarker);
  }

  // Layer-2 Raycast-only expanded hitboxes for Touch Controls (0 GPU draw cost)
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const touchHeadProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.24 * scale, 0.36 * scale, 8),
    proxyMat
  );
  touchHeadProxy.position.copy(headMesh.position);
  touchHeadProxy.layers.set(2);
  headPivot.add(touchHeadProxy);

  const touchTorsoProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.68 * scale, 0.88 * scale, 0.44 * scale),
    proxyMat
  );
  touchTorsoProxy.position.set(0, 0.26 * scale, 0);
  touchTorsoProxy.layers.set(2);
  torsoPivot.add(touchTorsoProxy);

  return {
    group,
    pelvisGroup,
    torsoPivot,
    headPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    shadowPlane,
    headMesh,
    visorMesh: visor,
    torsoMesh,
    touchHeadProxy,
    touchTorsoProxy,
    leftLeg,
    rightLeg,
    armGroup,
    muzzleFlash,
    telegraphLaser,
    shieldMesh,
    priorityMarker,
    hitFlashMaterials: [armorMat, clothMat],
    scale,
  };
}

