import * as THREE from 'three';
import { AABB2D, TARGET_HUNT_ENEMY_SPAWNS } from './rules';
import { ProceduralTextureSet } from './textures';
import { DestructibleKind, EnemyArchetype, TargetHuntZoneId } from './types';

export interface StaticObstacle {
  aabb: AABB2D;
  blocksSight: boolean;
  height: number;
}

export interface DestructibleEntity {
  id: string;
  kind: DestructibleKind;
  mesh: THREE.Group;
  primaryMesh: THREE.Mesh;
  aabb: AABB2D;
  position: THREE.Vector3;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  blocksSight: boolean;
  explosionRadius?: number;
  width?: number;
  height?: number;
  thickness?: number;
}

export interface EnemySpawnSpec {
  x: number;
  z: number;
  archetype: EnemyArchetype;
  wave: number;
  isPriorityTarget?: boolean;
  zoneId?: TargetHuntZoneId;
}

export interface ExtractionDoorRig {
  pivot: THREE.Group;
  doorLeaf: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.PointLight | null;
  zoneCenter: THREE.Vector3;
  corridorNextDoorCenter: THREE.Vector3;
  unlocked: boolean;
  unlock: () => void;
  lock: () => void;
  setOpenAmount: (t: number) => void;
}

export interface ReactivePropEntity {
  id: string;
  kind: 'can' | 'bottle' | 'spray';
  mesh: THREE.Group;
  primaryMesh: THREE.Mesh;
  position: THREE.Vector3;
  restY: number;
  velX: number;
  velY: number;
  velZ: number;
  spinY: number;
  tipped: boolean;
  tipAngle: number;
  tipRoll: number;
  radius: number;
  height: number;
  soundCooldown: number;
}

export interface CompoundLevelData {
  staticObstacles: StaticObstacle[];
  destructibles: DestructibleEntity[];
  reactiveProps: ReactivePropEntity[];
  shootableMeshes: THREE.Object3D[];
  beaconLights: THREE.PointLight[];
  corridorLight: THREE.PointLight | null;
  enemySpawns: EnemySpawnSpec[];
  playerSpawn: { x: number; z: number; yaw: number };
  bounds: AABB2D;
  extractionDoor: ExtractionDoorRig;
  dispose: () => void;
}

function makeAABB(cx: number, cz: number, w: number, d: number): AABB2D {
  return {
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
  };
}

export function buildCompoundLevel(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  shadowsEnabled: boolean,
  maxPointLights: number,
  sectorVariant = 0
): CompoundLevelData {
  const levelGroup = new THREE.Group();
  const staticObstacles: StaticObstacle[] = [];
  const destructibles: DestructibleEntity[] = [];
  const reactiveProps: ReactivePropEntity[] = [];
  const shootableMeshes: THREE.Object3D[] = [];
  const beaconLights: THREE.PointLight[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Materials (PBR albedo + high-res normal & tactical roughness maps)
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.concreteMap,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.94,
      metalness: 0.08,
    })
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallMap,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.96,
      metalness: 0.05,
    })
  );

  const containerRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7e342d,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.72,
      metalness: 0.48,
    })
  );

  const containerSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4a59,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.68,
      metalness: 0.52,
    })
  );

  const containerOliveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x455240,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.74,
      metalness: 0.42,
    })
  );

  const concreteBarrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b525c,
      map: textures.wallMap,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.96,
      metalness: 0.04,
    })
  );

  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.hazardMap,
      roughness: 0.68,
      metalness: 0.15,
    })
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2329,
      roughness: 0.45,
      metalness: 0.68,
    })
  );

  // Extended Concrete Apron (120m x 120m so no void edges appear)
  const groundGeo = trackGeo(new THREE.PlaneGeometry(120, 120));
  const ground = new THREE.Mesh(groundGeo, floorMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadowsEnabled;
  ground.userData.surfaceType = 'wall';
  ground.userData.isFloor = true;
  levelGroup.add(ground);
  shootableMeshes.push(ground);

  // Helper to add a static architectural block / wall
  const addStaticBox = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    blocksSight = true
  ) => {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, h * 0.5, cz);
    mesh.castShadow = shadowsEnabled;
    mesh.receiveShadow = shadowsEnabled;
    mesh.userData.surfaceType = 'wall';
    levelGroup.add(mesh);
    shootableMeshes.push(mesh);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight,
      height: h,
    });
  };

  // Helper to add a composite Shipping Container (hull + steel corner posts + roof ribs)
  const addContainer = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material
  ) => {
    const h = 2.85;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    hull.position.y = h * 0.5;
    hull.castShadow = shadowsEnabled;
    hull.receiveShadow = shadowsEnabled;
    hull.userData.surfaceType = 'wall';
    grp.add(hull);
    shootableMeshes.push(hull);

    // Corner steel rails
    const postGeo = trackGeo(new THREE.BoxGeometry(0.18, h + 0.06, 0.18));
    const corners = [
      [-w * 0.5 + 0.08, -d * 0.5 + 0.08],
      [w * 0.5 - 0.08, -d * 0.5 + 0.08],
      [-w * 0.5 + 0.08, d * 0.5 - 0.08],
      [w * 0.5 - 0.08, d * 0.5 - 0.08],
    ];
    for (const [ox, oz] of corners) {
      const post = new THREE.Mesh(postGeo, darkTrimMat);
      post.position.set(ox, h * 0.5, oz);
      grp.add(post);
    }

    levelGroup.add(grp);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight: true,
      height: h,
    });
  };

  // Helper to add Warehouse Roof Truss + Support Columns (for interior north zone)
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d2229, roughness: 0.75, metalness: 0.45 })
  );
  const warehouseRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.4, 20)), roofMat);
  warehouseRoof.position.set(0, 5.2, -13);
  warehouseRoof.receiveShadow = shadowsEnabled;
  levelGroup.add(warehouseRoof);

  // Outer compound perimeter walls (46m x 46m playable yard)
  addStaticBox(0, 23.5, 48, 4.2, 1.2, wallMat); // South perimeter behind player
  // North warehouse back wall split cleanly around centered Extraction Doorway (x = -1.6 .. +1.6)
  addStaticBox(-12.8, -23.5, 22.4, 5.2, 1.2, wallMat); // North-west back wall
  addStaticBox(12.8, -23.5, 22.4, 5.2, 1.2, wallMat); // North-east back wall
  addStaticBox(-23.5, 0, 1.2, 4.8, 48, wallMat); // West perimeter
  addStaticBox(23.5, 0, 1.2, 4.8, 48, wallMat); // East perimeter

  // Extraction Doorway Lintel & Concrete Transition Airlock Corridor (z = -23.5 .. -31.5)
  const extLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.3, 1.2)), wallMat);
  extLintel.position.set(0, 4.05, -23.5);
  extLintel.castShadow = shadowsEnabled;
  levelGroup.add(extLintel);
  shootableMeshes.push(extLintel);

  addStaticBox(-2.2, -27.7, 0.8, 3.6, 8.2, wallMat); // Corridor west wall
  addStaticBox(2.2, -27.7, 0.8, 3.6, 8.2, wallMat); // Corridor east wall
  addStaticBox(0, -31.7, 5.2, 3.6, 0.8, wallMat); // Corridor far bulkhead wall

  // Corridor roof & illuminated Next-Sector Airlock Door at z = -31.15
  const corridorRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.35, 8.6)), roofMat);
  corridorRoof.position.set(0, 3.55, -27.6);
  levelGroup.add(corridorRoof);

  const farDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2833,
      map: textures.metalMap,
      roughness: 0.48,
      metalness: 0.65,
    })
  );
  const farDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.85, 0.18)), farDoorMat);
  farDoor.position.set(0, 1.425, -31.18);
  levelGroup.add(farDoor);

  const farBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    })
  );
  const farBeaconStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.14, 0.22)), farBeaconMat);
  farBeaconStrip.position.set(0, 3.02, -31.02);
  levelGroup.add(farBeaconStrip);

  const farThreshold = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.0, 1.1)), hazardMat);
  farThreshold.rotation.x = -Math.PI / 2;
  farThreshold.position.set(0, 0.024, -30.35);
  levelGroup.add(farThreshold);

  const corridorLight = new THREE.PointLight(0x6ee7b7, 0, 14, 1.4);
  corridorLight.position.set(0, 3.1, -27.4);
  levelGroup.add(corridorLight);
  beaconLights.push(corridorLight);

  // Decorative sealed South Entry Airlock Door frame behind Sector 2+ entry spawn
  if (sectorVariant > 0) {
    const entryDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.85, 0.18)), farDoorMat);
    entryDoor.position.set(0, 1.425, 22.84);
    levelGroup.add(entryDoor);
    const entryBeacon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.14, 0.2)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }))
    );
    entryBeacon.position.set(0, 3.02, 22.74);
    levelGroup.add(entryBeacon);
  }

  // Steel Doorframe Jambs + Threshold Hazard Strip
  const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.9, 1.28)), darkTrimMat);
  jambL.position.set(-1.54, 1.45, -23.5);
  levelGroup.add(jambL);
  const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.9, 1.28)), darkTrimMat);
  jambR.position.set(1.54, 1.45, -23.5);
  levelGroup.add(jambR);
  const headerFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.26, 0.2, 1.3)), darkTrimMat);
  headerFrame.position.set(0, 2.92, -23.5);
  levelGroup.add(headerFrame);

  const extThreshold = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.1, 0.9)), hazardMat);
  extThreshold.rotation.x = -Math.PI / 2;
  extThreshold.position.set(0, 0.024, -22.95);
  levelGroup.add(extThreshold);

  // Extraction Door Beacon (starts locked red, turns bright emerald green when unlocked)
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.3,
    })
  );
  const beaconStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.16, 0.22)), beaconMat);
  beaconStrip.position.set(0, 3.16, -22.84);
  levelGroup.add(beaconStrip);

  const extBeaconLight = new THREE.PointLight(0xef4444, 14, 15, 1.4);
  extBeaconLight.position.set(0, 3.0, -22.3);
  levelGroup.add(extBeaconLight);
  beaconLights.push(extBeaconLight);

  // Hinged Armored Extraction Door (pivots around x = -1.45, z = -23.5)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.45, 0, -23.5);
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26313d,
      map: textures.metalMap,
      bumpMap: textures.metalBump,
      bumpScale: 0.05,
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.85, 0.16)), doorMat);
  doorLeaf.position.set(1.45, 1.425, 0);
  doorLeaf.castShadow = shadowsEnabled;
  doorLeaf.receiveShadow = shadowsEnabled;
  doorLeaf.userData.surfaceType = 'wall';
  doorPivot.add(doorLeaf);
  shootableMeshes.push(doorLeaf);

  const doorStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.24, 0.19)), hazardMat);
  doorStripe.position.set(1.45, 1.38, 0);
  doorPivot.add(doorStripe);

  const doorBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.08, 0.24)), darkTrimMat);
  doorBar.position.set(2.15, 1.1, 0);
  doorPivot.add(doorBar);
  levelGroup.add(doorPivot);

  const extDoorObstacleIndex = staticObstacles.length;
  const closedDoorObstacle = {
    aabb: makeAABB(0, -23.5, 3.2, 0.6),
    blocksSight: true,
    height: 2.9,
  };
  staticObstacles.push({ ...closedDoorObstacle });

  const extractionDoor: ExtractionDoorRig = {
    pivot: doorPivot,
    doorLeaf,
    beaconMat,
    beaconLight: extBeaconLight,
    zoneCenter: new THREE.Vector3(0, 0, -23.6),
    corridorNextDoorCenter: new THREE.Vector3(0, 0, -30.2),
    unlocked: false,
    unlock: () => {
      if (extractionDoor.unlocked) return;
      extractionDoor.unlocked = true;
      staticObstacles[extDoorObstacleIndex] = {
        aabb: { minX: 999, maxX: 999, minZ: 999, maxZ: 999 },
        blocksSight: false,
        height: 0,
      };
      beaconMat.color.setHex(0x10b981);
      beaconMat.emissive.setHex(0x10b981);
      beaconMat.emissiveIntensity = 2.6;
      if (extBeaconLight) {
        extBeaconLight.color.setHex(0x10b981);
        extBeaconLight.intensity = 28;
        extBeaconLight.distance = 20;
      }
      corridorLight.intensity = 18;
    },
    lock: () => {
      extractionDoor.unlocked = false;
      staticObstacles[extDoorObstacleIndex] = { ...closedDoorObstacle };
      doorPivot.rotation.y = 0;
      beaconMat.color.setHex(0xef4444);
      beaconMat.emissive.setHex(0xef4444);
      beaconMat.emissiveIntensity = 1.4;
      if (extBeaconLight) {
        extBeaconLight.color.setHex(0xef4444);
        extBeaconLight.intensity = 14;
        extBeaconLight.distance = 15;
      }
      corridorLight.intensity = 0;
    },
    setOpenAmount: (t: number) => {
      const clamped = Math.max(0, Math.min(1, t));
      // Swing door outward into vestibule (-Z) smoothly
      doorPivot.rotation.y = clamped * 1.78;
    },
  };

  // Distant industrial silhouette towers outside perimeter (grounded in fog)
  const siloMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.85, metalness: 0.25 })
  );
  const towerPositions: [number, number, number, number][] = [
    [-34, -32, 4, 14],
    [32, -30, 5, 18],
    [-36, 12, 6, 11],
    [35, 16, 4.5, 13],
  ];
  for (const [tx, tz, rad, th] of towerPositions) {
    const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rad, rad * 1.1, th, 12)), siloMat);
    tower.position.set(tx, th * 0.5, tz);
    levelGroup.add(tower);
  }

  // Warehouse Dividing Wall at Z = -3 with 3 Framed Openings (Left Breach, Center Doorway, Right Glass Partition)
  addStaticBox(-16.5, -3, 13, 5.0, 0.8, wallMat); // Far west wall
  addStaticBox(-5.2, -3, 5.6, 5.0, 0.8, wallMat); // Left-center wall
  addStaticBox(5.2, -3, 5.6, 5.0, 0.8, wallMat); // Right-center wall
  addStaticBox(16.5, -3, 13, 5.0, 0.8, wallMat); // Far east wall

  // Lintels over the 3 openings (creating true framed doorways/windows)
  addStaticBox(-9.0, -3, 2.2, 2.2, 0.8, wallMat, false);
  const lintelWest = levelGroup.children[levelGroup.children.length - 1] as THREE.Mesh;
  lintelWest.position.y = 3.9;
  staticObstacles.pop(); // lintels are overhead, don't block player XZ movement

  const addLintel = (cx: number, cz: number, w: number, h: number, d: number) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    mesh.position.set(cx, 3.9, cz);
    mesh.castShadow = shadowsEnabled;
    levelGroup.add(mesh);
  };
  addLintel(0, -3, 4.8, 2.2, 0.8);
  addLintel(9.0, -3, 2.4, 2.2, 0.8);
  // Remove the helper box we reused above if needed — actually let's make lintelWest properly elevated
  lintelWest.position.y = 3.9;

  // Shipping Containers creating tactical courtyard lanes (rotated accents by sectorVariant)
  const cMats = [containerSlateMat, containerRedMat, containerOliveMat];
  addContainer(-13.5, 10, 6.2, 2.5, cMats[sectorVariant % 3]);
  addContainer(13.0, 11, 6.2, 2.5, cMats[(sectorVariant + 1) % 3]);
  addContainer(-12.0, -13.5, 2.5, 6.4, cMats[(sectorVariant + 2) % 3]);
  addContainer(12.5, -13.5, 2.5, 6.4, cMats[sectorVariant % 3]);

  // Hazard Stripe Lane Marker at Breach Threshold
  const hazardStrip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 0.7)), hazardMat);
  hazardStrip.rotation.x = -Math.PI / 2;
  hazardStrip.position.set(0, 0.02, -1.6);
  hazardStrip.receiveShadow = shadowsEnabled;
  levelGroup.add(hazardStrip);

  // === DESTRUCTIBLE ENVIRONMENT PROPS ===
  let destCounter = 0;

  const addCrate = (cx: number, cz: number, scale = 1) => {
    const size = 1.25 * scale;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.crateMap,
        normalMap: textures.crateNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.82,
        metalness: 0.06,
      })
    );
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(size, size, size)), crateMat);
    body.position.y = size * 0.5;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    grp.add(body);

    // Metal corner strapping
    const strap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(size + 0.04, 0.14, size + 0.04)),
      darkTrimMat
    );
    strap.position.y = size * 0.5;
    grp.add(strap);

    const id = `crate_${destCounter++}`;
    body.userData.destructibleId = id;
    body.userData.surfaceType = 'crate';
    levelGroup.add(grp);
    shootableMeshes.push(body);

    destructibles.push({
      id,
      kind: 'crate',
      mesh: grp,
      primaryMesh: body,
      aabb: makeAABB(cx, cz, size, size),
      position: new THREE.Vector3(cx, size * 0.5, cz),
      hp: 80,
      maxHp: 80,
      destroyed: false,
      blocksSight: true,
    });
  };

  const addBarrier = (cx: number, cz: number, w = 2.6, d = 0.7) => {
    const h = 1.15;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const mat = concreteBarrierMat.clone();
    disposableMats.push(mat);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    body.position.y = h * 0.5;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    grp.add(body);

    const topCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.96, 0.14, d * 0.72)),
      hazardMat
    );
    topCap.position.y = h + 0.06;
    grp.add(topCap);

    const id = `barrier_${destCounter++}`;
    body.userData.destructibleId = id;
    body.userData.surfaceType = 'barrier';
    levelGroup.add(grp);
    shootableMeshes.push(body);

    destructibles.push({
      id,
      kind: 'barrier',
      mesh: grp,
      primaryMesh: body,
      aabb: makeAABB(cx, cz, w, d),
      position: new THREE.Vector3(cx, h * 0.5, cz),
      hp: 180,
      maxHp: 180,
      destroyed: false,
      blocksSight: false,
    });
  };

  const addGlassPartition = (cx: number, cz: number, w = 2.2) => {
    const h = 2.6;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9bd1e8,
        roughness: 0.12,
        metalness: 0.2,
        transparent: true,
        opacity: 0.42,
      })
    );
    const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.1)), glassMat);
    pane.position.y = h * 0.5;
    grp.add(pane);

    const frameTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.1, 0.12, 0.16)),
      darkTrimMat
    );
    frameTop.position.y = h + 0.06;
    grp.add(frameTop);

    const id = `glass_${destCounter++}`;
    pane.userData.destructibleId = id;
    pane.userData.surfaceType = 'glass';
    pane.userData.isGlass = true;
    levelGroup.add(grp);
    shootableMeshes.push(pane);

    destructibles.push({
      id,
      kind: 'glass',
      mesh: grp,
      primaryMesh: pane,
      aabb: makeAABB(cx, cz, w, 0.25),
      position: new THREE.Vector3(cx, h * 0.5, cz),
      hp: 25,
      maxHp: 25,
      destroyed: false,
      blocksSight: false,
      width: w,
      height: h,
      thickness: 0.1,
    });
  };

  const addFuelDrum = (cx: number, cz: number) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const drumMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb92b27,
        roughness: 0.42,
        metalness: 0.55,
      })
    );
    const body = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 14)),
      drumMat
    );
    body.position.y = 0.59;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    grp.add(body);

    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.435, 0.435, 0.24, 14)),
      hazardMat
    );
    band.position.y = 0.62;
    grp.add(band);

    const id = `drum_${destCounter++}`;
    body.userData.destructibleId = id;
    body.userData.surfaceType = 'drum';
    levelGroup.add(grp);
    shootableMeshes.push(body);

    destructibles.push({
      id,
      kind: 'drum',
      mesh: grp,
      primaryMesh: body,
      aabb: makeAABB(cx, cz, 0.9, 0.9),
      position: new THREE.Vector3(cx, 0.6, cz),
      hp: 45,
      maxHp: 45,
      destroyed: false,
      blocksSight: false,
      explosionRadius: 5.5,
    });
  };

  const addBreachDoor = (cx: number, cz: number, w = 2.1) => {
    const h = 2.6;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const doorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.crateMap,
        normalMap: textures.crateNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.78,
        metalness: 0.12,
      })
    );
    const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.14)), doorMat);
    leaf.position.y = h * 0.5;
    leaf.castShadow = shadowsEnabled;
    grp.add(leaf);

    const handle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.2)),
      darkTrimMat
    );
    handle.position.set(w * 0.34, 1.08, 0);
    grp.add(handle);

    const id = `door_${destCounter++}`;
    leaf.userData.destructibleId = id;
    leaf.userData.surfaceType = 'door';
    levelGroup.add(grp);
    shootableMeshes.push(leaf);

    destructibles.push({
      id,
      kind: 'door',
      mesh: grp,
      primaryMesh: leaf,
      aabb: makeAABB(cx, cz, w, 0.3),
      position: new THREE.Vector3(cx, h * 0.5, cz),
      hp: 95,
      maxHp: 95,
      destroyed: false,
      blocksSight: true,
    });
  };

  // Place Courtyard & Warehouse Destructible Tactical Cover (subtly shifted on later Endless sectors)
  const coverShiftX = sectorVariant % 2 === 1 ? 1.4 : sectorVariant % 3 === 2 ? -1.2 : 0;
  addBarrier(-3.6 + coverShiftX * 0.4, 11.5, 2.8, 0.65);
  addBarrier(3.6 - coverShiftX * 0.4, 11.5, 2.8, 0.65);
  addBarrier(coverShiftX * 0.6, 5.2, 3.2, 0.65);

  addCrate(-7.2, 8.2, 1.1);
  addCrate(-7.2, 6.7, 1.0);
  addCrate(7.5, 7.6, 1.15);
  addCrate(8.8, 7.6, 0.95);
  addCrate(-4.8 - coverShiftX * 0.5, -9.5, 1.15);
  addCrate(5.0 + coverShiftX * 0.5, -9.8, 1.1);
  addCrate(coverShiftX, -14.8, 1.25);

  // Framed Doors & Glass Partitions in Dividing Wall (Z = -3)
  addBreachDoor(-9.0, -3, 2.1);
  addBreachDoor(0, -3, 2.4);
  addGlassPartition(9.0, -3, 2.2);

  // Glass Partition inside Warehouse command corner
  addGlassPartition(0, -11.5, 3.4);

  // Explosive Fuel Drums near tactical choke points
  addFuelDrum(-6.0, 2.4);
  addFuelDrum(6.6, 1.8);
  addFuelDrum(-7.4, -10.8);
  addFuelDrum(7.2, -11.2);

  // === INDUSTRIAL LIGHT FIXTURES & EMERGENCY BEACONS ===
  const yardLightPoles: [number, number, number][] = [
    [-10.2, 13.5, 0xffaa55], // West courtyard flood pole
    [10.2, 13.5, 0x66b8ff], // East courtyard flood pole
    [-16.5, 2.5, 0xff5a36], // West breach amber pole
    [16.5, 2.5, 0x55aaff], // East yard cold flood pole
  ];

  yardLightPoles.forEach(([lx, lz, color], idx) => {
    const poleH = 4.4;
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.11, poleH, 8)),
      darkTrimMat
    );
    pole.position.set(lx, poleH * 0.5, lz);
    pole.castShadow = shadowsEnabled;
    levelGroup.add(pole);

    const armDir = lx < 0 ? 1 : -1;
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.9, 0.08, 0.08)),
      darkTrimMat
    );
    arm.position.set(lx + armDir * 0.4, poleH - 0.1, lz);
    levelGroup.add(arm);

    const housing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.35)),
      darkTrimMat
    );
    housing.position.set(lx + armDir * 0.78, poleH - 0.18, lz);
    levelGroup.add(housing);

    const bulb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.24)),
      trackMat(new THREE.MeshBasicMaterial({ color }))
    );
    bulb.position.set(lx + armDir * 0.78, poleH - 0.26, lz);
    levelGroup.add(bulb);

    if (idx < maxPointLights) {
      const pLight = new THREE.PointLight(color, 26, 26, 1.5);
      pLight.position.set(lx + armDir * 0.78, poleH - 0.45, lz);
      levelGroup.add(pLight);
      beaconLights.push(pLight);
    }
  });

  // Warehouse ceiling-mounted fixtures (flush with y = 5.0 roof)
  const warehouseFixtures: [number, number, number][] = [
    [0, -11.5, 0xff8844],
    [-11, -14.5, 0x66b8ff],
    [11, -14.5, 0xff5533],
  ];

  warehouseFixtures.forEach(([lx, lz, color], idx) => {
    const housing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.7, 0.14, 0.4)),
      darkTrimMat
    );
    housing.position.set(lx, 4.93, lz);
    levelGroup.add(housing);

    const bulb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.54, 0.06, 0.28)),
      trackMat(new THREE.MeshBasicMaterial({ color }))
    );
    bulb.position.set(lx, 4.84, lz);
    levelGroup.add(bulb);

    if (yardLightPoles.length + idx < maxPointLights) {
      const pLight = new THREE.PointLight(color, 24, 24, 1.5);
      pLight.position.set(lx, 4.65, lz);
      levelGroup.add(pLight);
      beaconLights.push(pLight);
    }
  });

  scene.add(levelGroup);

  // 3 Escalating Tactical Waves
  const enemySpawns: EnemySpawnSpec[] = [
    // Wave 1: Courtyard & Breach Threshold (approachable opening 10-15s)
    { x: -5.5, z: 3.5, archetype: 'rifleman', wave: 1 },
    { x: 5.5, z: 3.2, archetype: 'rifleman', wave: 1 },
    { x: 11.5, z: 6.5, archetype: 'flanker', wave: 1 },
    { x: 0, z: -0.5, archetype: 'rifleman', wave: 1 },

    // Wave 2: Warehouse Interior Breach
    { x: -8.5, z: -8.5, archetype: 'rifleman', wave: 2 },
    { x: 8.5, z: -8.5, archetype: 'flanker', wave: 2 },
    { x: 0, z: -13.2, archetype: 'heavy', wave: 2 },
    { x: -16.5, z: -10.5, archetype: 'flanker', wave: 2 },

    // Wave 3: Heavy Counter-Assault
    { x: -14.5, z: -17.5, archetype: 'heavy', wave: 3 },
    { x: 14.5, z: -17.5, archetype: 'heavy', wave: 3 },
    { x: -4.5, z: -18.5, archetype: 'rifleman', wave: 3 },
    { x: 4.5, z: -18.5, archetype: 'flanker', wave: 3 },
    { x: 11.0, z: -4.5, archetype: 'flanker', wave: 3 },
  ];

  return {
    staticObstacles,
    destructibles,
    reactiveProps,
    shootableMeshes,
    beaconLights,
    corridorLight,
    enemySpawns,
    playerSpawn: { x: 0, z: 18.5, yaw: 0 }, // Faces -Z down wide open breach lane
    bounds: { minX: -22.6, maxX: 22.6, minZ: -22.6, maxZ: 22.6 },
    extractionDoor,
    dispose: () => {
      scene.remove(levelGroup);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}

export function buildTargetHuntLevel(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  shadowsEnabled: boolean,
  maxPointLights: number
): CompoundLevelData {
  const levelGroup = new THREE.Group();
  const staticObstacles: StaticObstacle[] = [];
  const destructibles: DestructibleEntity[] = [];
  const reactiveProps: ReactivePropEntity[] = [];
  const shootableMeshes: THREE.Object3D[] = [];
  const beaconLights: THREE.PointLight[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // === OUTDOOR STREET & URBAN MATERIALS (PBR Normal + Roughness) ===
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltMap,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.86,
      metalness: 0.08,
    })
  );

  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.sidewalkMap,
      normalMap: textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.94,
      metalness: 0.04,
    })
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallMap,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.96,
      metalness: 0.05,
    })
  );

  const facadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeMap,
      normalMap: textures.facadeNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.88,
      metalness: 0.14,
    })
  );

  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x515862,
      roughness: 0.9,
      metalness: 0.04,
    })
  );

  const roadYellowStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc28e28,
      roughness: 0.76,
      metalness: 0.04,
    })
  );

  const roadWhiteStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b0,
      roughness: 0.8,
      metalness: 0.04,
    })
  );

  const containerRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7e342d,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.72,
      metalness: 0.48,
    })
  );

  const containerSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4a59,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.68,
      metalness: 0.52,
    })
  );

  const containerOliveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x455240,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.74,
      metalness: 0.42,
    })
  );

  const concreteBarrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b525c,
      map: textures.wallMap,
      normalMap: textures.wallNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.96,
      metalness: 0.04,
    })
  );

  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.hazardMap,
      roughness: 0.68,
      metalness: 0.15,
    })
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2229,
      roughness: 0.45,
      metalness: 0.68,
    })
  );

  const steelCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262c34,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.55,
      metalness: 0.58,
    })
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x14171c,
      roughness: 0.92,
      metalness: 0.05,
    })
  );

  const wheelHubMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5f6773,
      roughness: 0.36,
      metalness: 0.78,
    })
  );

  const tintedGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121922,
      roughness: 0.14,
      metalness: 0.35,
    })
  );

  const dumpsterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x294438,
      map: textures.metalMap,
      normalMap: textures.metalNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: textures.tacticalRoughness,
      roughness: 0.76,
      metalness: 0.38,
    })
  );

  // === EXTENDED ASPHALT GROUND (260m x 260m — no floating box edge) ===
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(260, 260)), asphaltMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadowsEnabled;
  ground.userData.surfaceType = 'wall';
  ground.userData.isFloor = true;
  levelGroup.add(ground);
  shootableMeshes.push(ground);

  // === ROAD MARKINGS & RAISED URBAN SIDEWALKS (Walkable, no obstacle AABB) ===
  const addSidewalkSlab = (cx: number, cz: number, w: number, d: number) => {
    const h = 0.07;
    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), sidewalkMat);
    slab.position.set(cx, h * 0.5, cz);
    slab.receiveShadow = shadowsEnabled;
    slab.userData.surfaceType = 'wall';
    slab.userData.isFloor = true;
    levelGroup.add(slab);
    shootableMeshes.push(slab);
  };

  // Flanking sidewalks along Main Avenue & Side Plazas
  addSidewalkSlab(-23.0, 28.0, 29.0, 32.0); // SW Boulevard plaza sidewalk
  addSidewalkSlab(23.0, 28.0, 29.0, 32.0); // SE Boulevard plaza sidewalk
  addSidewalkSlab(-24.8, 5.0, 34.4, 14.0); // West Loading Yard sidewalk
  addSidewalkSlab(-24.8, -22.0, 34.4, 20.0); // West North Garage apron
  addSidewalkSlab(24.8, 5.0, 34.4, 14.0); // East Storefront sidewalk
  addSidewalkSlab(24.8, -22.0, 34.4, 20.0); // East Civic Plaza sidewalk

  // Main Avenue Dashed Center Line (X = 0, Z: -30..43)
  const centerDashGeo = trackGeo(new THREE.PlaneGeometry(0.18, 2.2));
  for (let z = -28; z <= 42; z += 4.5) {
    if (z > -12.5 && z < -1.5) continue; // Keep 4-way intersection open
    const dash = new THREE.Mesh(centerDashGeo, roadYellowStripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.014, z);
    levelGroup.add(dash);
  }

  // Cross-Street Dashed Center Line (Z = -7, X: -40..40)
  const crossDashGeo = trackGeo(new THREE.PlaneGeometry(2.2, 0.18));
  for (let x = -38; x <= 38; x += 4.5) {
    if (Math.abs(x) < 7.5) continue; // Keep intersection center clean
    const dash = new THREE.Mesh(crossDashGeo, roadYellowStripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.014, -7.0);
    levelGroup.add(dash);
  }

  // Pedestrian Crosswalks (South Avenue Z=12.5, North Intersection Z=-13.2, East/West Cross-Street X=±7.4)
  const cwBarNSGeo = trackGeo(new THREE.PlaneGeometry(0.62, 2.3));
  for (const cwZ of [13.2, -13.4, -29.2]) {
    for (let x = -5.4; x <= 5.4; x += 1.35) {
      const bar = new THREE.Mesh(cwBarNSGeo, roadWhiteStripeMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(x, 0.015, cwZ);
      levelGroup.add(bar);
    }
  }
  const cwBarEWGeo = trackGeo(new THREE.PlaneGeometry(2.2, 0.58));
  for (const cwX of [-7.4, 7.4]) {
    for (let z = -10.8; z <= -3.2; z += 1.25) {
      const bar = new THREE.Mesh(cwBarEWGeo, roadWhiteStripeMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(cwX, 0.015, z);
      levelGroup.add(bar);
    }
  }

  // === BUILDER HELPERS ===
  const addStaticBox = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    blocksSight = true
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(cx, h * 0.5, cz);
    mesh.castShadow = shadowsEnabled;
    mesh.receiveShadow = shadowsEnabled;
    mesh.userData.surfaceType = 'wall';
    levelGroup.add(mesh);
    shootableMeshes.push(mesh);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight,
      height: h,
    });
  };

  const addLintel = (cx: number, cz: number, w: number, h: number, d: number, yCenter = 3.9) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    mesh.position.set(cx, yCenter, cz);
    mesh.castShadow = shadowsEnabled;
    mesh.userData.surfaceType = 'wall';
    levelGroup.add(mesh);
    shootableMeshes.push(mesh);
  };

  // Multi-Story Urban Building Block with Ground Plinth, Cornice & Parapet
  const addUrbanBuilding = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    awningHex?: number
  ) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const plinthH = 3.1;
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, plinthH, d)), wallMat);
    plinth.position.y = plinthH * 0.5;
    plinth.castShadow = shadowsEnabled;
    plinth.receiveShadow = shadowsEnabled;
    plinth.userData.surfaceType = 'wall';
    grp.add(plinth);
    shootableMeshes.push(plinth);

    const upperH = Math.max(2.5, h - plinthH);
    const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.12, upperH, d - 0.12)), facadeMat);
    upper.position.y = plinthH + upperH * 0.5;
    upper.castShadow = shadowsEnabled;
    upper.receiveShadow = shadowsEnabled;
    upper.userData.surfaceType = 'wall';
    grp.add(upper);
    shootableMeshes.push(upper);

    const cornice = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.32, 0.28, d + 0.32)),
      curbMat
    );
    cornice.position.y = plinthH;
    grp.add(cornice);

    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.24, 0.36, d + 0.24)),
      darkTrimMat
    );
    parapet.position.y = h + 0.15;
    grp.add(parapet);

    if (awningHex !== undefined) {
      const awningMat = trackMat(
        new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.72, metalness: 0.18 })
      );
      const awning = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 1.4, 0.18, Math.max(2.0, d * 0.85))),
        awningMat
      );
      awning.position.y = 3.0;
      grp.add(awning);
    }

    levelGroup.add(grp);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight: true,
      height: h,
    });
  };

  // Open-Sided Freight Garage Canopy (Columns + Corrugated Overhang — Sky stays visible)
  const addOpenGarageCanopy = (cx: number, cz: number, w: number, d: number) => {
    const h = 4.1;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const colW = 0.42;
    const colGeo = trackGeo(new THREE.BoxGeometry(colW, h, colW));
    const offsets: [number, number][] = [
      [-w * 0.5 + colW * 0.7, -d * 0.5 + colW * 0.7],
      [w * 0.5 - colW * 0.7, -d * 0.5 + colW * 0.7],
      [-w * 0.5 + colW * 0.7, d * 0.5 - colW * 0.7],
      [w * 0.5 - colW * 0.7, d * 0.5 - colW * 0.7],
    ];
    for (const [ox, oz] of offsets) {
      const col = new THREE.Mesh(colGeo, darkTrimMat);
      col.position.set(ox, h * 0.5, oz);
      col.castShadow = shadowsEnabled;
      col.receiveShadow = shadowsEnabled;
      col.userData.surfaceType = 'wall';
      grp.add(col);
      shootableMeshes.push(col);
      staticObstacles.push({
        aabb: makeAABB(cx + ox, cz + oz, colW, colW),
        blocksSight: false,
        height: h,
      });
    }

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.4, 0.24, d + 0.4)), steelCanopyMat);
    roof.position.y = h + 0.12;
    roof.castShadow = shadowsEnabled;
    grp.add(roof);

    const lightTube = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.45, 0.08, 0.26)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffe4b5 }))
    );
    lightTube.position.y = h - 0.03;
    grp.add(lightTube);

    levelGroup.add(grp);
  };

  // Composite 6-8 Part Abandoned Street Vehicle (Sedan / SUV / Van / Box Truck)
  const addStreetVehicle = (
    cx: number,
    cz: number,
    kind: 'sedan' | 'suv' | 'van' | 'truck',
    axis: 'NS' | 'EW',
    paintHex: number
  ) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    if (axis === 'EW') {
      grp.rotation.y = Math.PI / 2;
    }

    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: paintHex,
        roughness: 0.48,
        metalness: 0.36,
      })
    );

    const dims =
      kind === 'truck'
        ? { w: 2.35, l: 6.2, h: 2.75, cabL: 1.75 }
        : kind === 'van'
          ? { w: 2.05, l: 4.8, h: 2.05, cabL: 1.2 }
          : kind === 'suv'
            ? { w: 2.0, l: 4.35, h: 1.78, cabL: 2.3 }
            : { w: 1.88, l: 4.25, h: 1.42, cabL: 1.95 };

    // 4 Wheels grounded flush at y = 0
    const wheelR = kind === 'truck' ? 0.42 : 0.34;
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(wheelR, wheelR, 0.26, 14));
    const hubGeo = trackGeo(new THREE.CylinderGeometry(wheelR * 0.52, wheelR * 0.52, 0.28, 10));
    const axleZ = dims.l * 0.32;
    const wheelX = dims.w * 0.5 - 0.08;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tire = new THREE.Mesh(wheelGeo, tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(sx * wheelX, wheelR, sz * axleZ);
        tire.castShadow = shadowsEnabled;
        grp.add(tire);

        const hub = new THREE.Mesh(hubGeo, wheelHubMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(sx * wheelX, wheelR, sz * axleZ);
        grp.add(hub);
      }
    }

    // Undercarriage / Chassis Skirt
    const lowerH = kind === 'truck' ? 0.55 : 0.62;
    const chassis = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(dims.w, lowerH, dims.l)),
      kind === 'truck' ? darkTrimMat : bodyMat
    );
    chassis.position.y = wheelR + lowerH * 0.5 - 0.04;
    chassis.castShadow = shadowsEnabled;
    chassis.receiveShadow = shadowsEnabled;
    chassis.userData.surfaceType = 'wall';
    grp.add(chassis);
    shootableMeshes.push(chassis);

    if (kind === 'truck') {
      // Box Cargo Container + Front Cab
      const cargoL = dims.l - dims.cabL - 0.15;
      const cargoBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(dims.w + 0.08, dims.h - 0.55, cargoL)),
        bodyMat
      );
      cargoBox.position.set(0, 0.72 + (dims.h - 0.55) * 0.5, -dims.l * 0.5 + cargoL * 0.5);
      cargoBox.castShadow = shadowsEnabled;
      cargoBox.receiveShadow = shadowsEnabled;
      cargoBox.userData.surfaceType = 'wall';
      grp.add(cargoBox);
      shootableMeshes.push(cargoBox);

      const cab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(dims.w * 0.94, 1.48, dims.cabL)),
        containerSlateMat
      );
      cab.position.set(0, 0.7 + 0.74, dims.l * 0.5 - dims.cabL * 0.5);
      cab.castShadow = shadowsEnabled;
      cab.userData.surfaceType = 'wall';
      grp.add(cab);
      shootableMeshes.push(cab);

      const windshield = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(dims.w * 0.84, 0.62, 0.08)),
        tintedGlassMat
      );
      windshield.position.set(0, 1.65, dims.l * 0.5 - 0.01);
      grp.add(windshield);
    } else {
      // Upper Cabin Greenhouse + Tinted Windows
      const cabH = dims.h - lowerH - wheelR * 0.6;
      const cabZ = kind === 'van' ? 0.15 : -0.15;
      const cab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(dims.w * 0.86, Math.max(0.55, cabH), dims.cabL)),
        bodyMat
      );
      cab.position.set(0, wheelR + lowerH + cabH * 0.5 - 0.06, cabZ);
      cab.castShadow = shadowsEnabled;
      cab.receiveShadow = shadowsEnabled;
      cab.userData.surfaceType = 'wall';
      grp.add(cab);
      shootableMeshes.push(cab);

      const glassBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(dims.w * 0.88, Math.max(0.36, cabH * 0.68), dims.cabL * 0.88)),
        tintedGlassMat
      );
      glassBand.position.copy(cab.position);
      grp.add(glassBand);
    }

    // Front & Rear Bumpers + Dim Amber Hazard Strip
    const bumperGeo = trackGeo(new THREE.BoxGeometry(dims.w + 0.06, 0.22, 0.18));
    const frontBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
    frontBumper.position.set(0, wheelR + 0.08, dims.l * 0.5 + 0.04);
    grp.add(frontBumper);
    const rearBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
    rearBumper.position.set(0, wheelR + 0.08, -dims.l * 0.5 - 0.04);
    grp.add(rearBumper);

    const tailLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xb91c1c }));
    const tailL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.06)), tailLightMat);
    tailL.position.set(-dims.w * 0.34, wheelR + 0.36, -dims.l * 0.5 - 0.02);
    grp.add(tailL);
    const tailR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.06)), tailLightMat);
    tailR.position.set(dims.w * 0.34, wheelR + 0.36, -dims.l * 0.5 - 0.02);
    grp.add(tailR);

    levelGroup.add(grp);
    const colW = axis === 'EW' ? dims.l : dims.w;
    const colD = axis === 'EW' ? dims.w : dims.l;
    staticObstacles.push({
      aabb: makeAABB(cx, cz, colW, colD),
      blocksSight: kind === 'truck' || kind === 'van',
      height: dims.h,
    });
  };

  // Tall Urban Streetlight (5-part composite pole + mast arm + luminaire + optional PointLight)
  let pointLightsAdded = 0;
  const addStreetlight = (
    cx: number,
    cz: number,
    armDirX: number,
    armDirZ: number,
    warm = true,
    withLight = true
  ) => {
    const poleH = 5.4;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.48, 8)), darkTrimMat);
    base.position.y = 0.24;
    grp.add(base);

    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.13, poleH, 8)), darkTrimMat);
    pole.position.y = poleH * 0.5;
    pole.castShadow = shadowsEnabled;
    grp.add(pole);

    const armLen = 1.65;
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.abs(armDirX) > 0.1 ? armLen : 0.12, 0.11, Math.abs(armDirZ) > 0.1 ? armLen : 0.12)),
      darkTrimMat
    );
    arm.position.set(armDirX * (armLen * 0.5), poleH - 0.08, armDirZ * (armLen * 0.5));
    grp.add(arm);

    const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.34)), darkTrimMat);
    hood.position.set(armDirX * armLen, poleH - 0.12, armDirZ * armLen);
    grp.add(hood);

    const colorHex = warm ? 0xffb35c : 0x8cc8ff;
    const bulb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 0.06, 0.24)),
      trackMat(new THREE.MeshBasicMaterial({ color: colorHex }))
    );
    bulb.position.set(armDirX * armLen, poleH - 0.2, armDirZ * armLen);
    grp.add(bulb);

    levelGroup.add(grp);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, 0.55, 0.55),
      blocksSight: false,
      height: poleH,
    });

    if (withLight && pointLightsAdded < maxPointLights) {
      const pLight = new THREE.PointLight(colorHex, warm ? 34 : 28, 30, 1.4);
      pLight.position.set(cx + armDirX * armLen, poleH - 0.35, cz + armDirZ * armLen);
      levelGroup.add(pLight);
      beaconLights.push(pLight);
      pointLightsAdded++;
    }
  };

  // Shipping Container
  const addContainer = (cx: number, cz: number, w: number, d: number, mat: THREE.Material) => {
    const h = 2.85;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    hull.position.y = h * 0.5;
    hull.castShadow = shadowsEnabled;
    hull.receiveShadow = shadowsEnabled;
    hull.userData.surfaceType = 'wall';
    grp.add(hull);
    shootableMeshes.push(hull);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.18, h + 0.06, 0.18));
    const corners = [
      [-w * 0.5 + 0.08, -d * 0.5 + 0.08],
      [w * 0.5 - 0.08, -d * 0.5 + 0.08],
      [-w * 0.5 + 0.08, d * 0.5 - 0.08],
      [w * 0.5 - 0.08, d * 0.5 - 0.08],
    ];
    for (const [ox, oz] of corners) {
      const post = new THREE.Mesh(postGeo, darkTrimMat);
      post.position.set(ox, h * 0.5, oz);
      grp.add(post);
    }

    levelGroup.add(grp);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight: true,
      height: h,
    });
  };

  // Alley Dumpster (3-part composite)
  const addDumpster = (cx: number, cz: number, w = 2.2, d = 1.3) => {
    const h = 1.25;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), dumpsterMat);
    body.position.y = h * 0.5;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    body.userData.surfaceType = 'wall';
    grp.add(body);
    shootableMeshes.push(body);

    const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08)), darkTrimMat);
    lid.position.y = h + 0.05;
    grp.add(lid);

    levelGroup.add(grp);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight: false,
      height: h,
    });
  };

  // Urban Plaza Concrete Planter / Bench Cover
  const addPlanterBench = (cx: number, cz: number, w = 2.6, d = 1.6) => {
    const h = 1.05;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), concreteBarrierMat);
    base.position.y = h * 0.5;
    base.castShadow = shadowsEnabled;
    base.receiveShadow = shadowsEnabled;
    base.userData.surfaceType = 'wall';
    grp.add(base);
    shootableMeshes.push(base);

    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.14)), curbMat);
    trim.position.y = h + 0.05;
    grp.add(trim);

    levelGroup.add(grp);
    staticObstacles.push({
      aabb: makeAABB(cx, cz, w, d),
      blocksSight: false,
      height: h,
    });
  };

  // === PERIMETER BUILDINGS & STREET GRID WALLS ===
  // Zone 1: Main Ave · South Checkpoint (Z: 12..44, X: -27..27)
  addStaticBox(-14.5, 44.5, 25.0, 3.2, 1.2, wallMat); // South roadblock west
  addStaticBox(14.5, 44.5, 25.0, 3.2, 1.2, wallMat); // South roadblock east
  addStaticBox(0, 44.5, 6.0, 2.4, 1.2, concreteBarrierMat); // Center checkpoint barricade
  addUrbanBuilding(-29.0, 28.0, 4.0, 11.0, 33.0); // SW Boulevard apartments
  addUrbanBuilding(29.0, 28.0, 4.0, 12.0, 33.0, 0x3b4d63); // SE Boulevard apartments

  // Street Dividing Facades at Z = 12 (West Alley Entrance X=-16, Main Ave X=-8..8, East Plaza Entrance X=16)
  addUrbanBuilding(-30.5, 12.0, 23.0, 7.2, 1.4); // West retaining building front (X: -42..-19)
  addStaticBox(-10.5, 12.0, 5.0, 4.8, 1.2, wallMat); // SW corner arcade wall (X: -13..-8)
  addStaticBox(10.5, 12.0, 5.0, 4.8, 1.2, wallMat); // SE corner arcade wall (X: 8..13)
  addUrbanBuilding(30.5, 12.0, 23.0, 7.6, 1.4, 0x6b3228); // East storefront building front (X: 19..42)

  // Main Avenue Flanking Street Corners at X = ±8.2 (Wide Alley Pass-throughs & Cross-Street)
  // West Side (X = -8.2):
  addStaticBox(-8.2, 8.8, 1.4, 6.4, 5.2, facadeMat); // Corner Z: 6.2..11.4
  addStaticBox(-8.2, 1.5, 1.4, 3.4, 2.8, wallMat); // Utility pillar Z: 0.1..2.9 (leaves Z: 2.9..6.2 & Cross-Street open)
  addStaticBox(-8.2, -16.5, 1.4, 7.4, 7.0, facadeMat); // NW block corner Z: -20..-13
  addStaticBox(-8.2, -28.5, 1.4, 6.2, 7.0, facadeMat); // NW roadblock corner Z: -32..-25 (leaves Z: -25..-20 open!)

  // East Side (X = +8.2):
  addStaticBox(8.2, 8.8, 1.4, 7.0, 5.2, facadeMat);
  addStaticBox(8.2, 1.5, 1.4, 3.4, 2.8, wallMat);
  addStaticBox(8.2, -16.5, 1.4, 7.8, 7.0, facadeMat);
  addStaticBox(8.2, -28.5, 1.4, 6.6, 7.0, facadeMat);

  // === ZONE 2: WEST ALLEY & GARAGES (X: -41..-8.2, Z: -32..12) ===
  addUrbanBuilding(-43.0, -10.0, 3.6, 11.5, 46.0); // West Perimeter Warehouse/Apartment Row
  addStaticBox(-24.6, -32.0, 33.0, 5.4, 1.2, wallMat); // North Alley Boundary Wall

  addOpenGarageCanopy(-24.0, 5.5, 10.0, 8.0); // South Freight Garage Overhang
  addOpenGarageCanopy(-24.0, -22.0, 12.0, 10.0); // North Freight Garage Overhang
  addContainer(-21.5, 5.8, 6.0, 2.5, containerRedMat);
  addContainer(-35.5, 2.5, 2.5, 6.2, containerSlateMat);
  addContainer(-16.5, -18.5, 2.5, 6.2, containerOliveMat);
  addContainer(-36.0, -21.0, 6.0, 2.5, containerRedMat);
  addStreetVehicle(-27.0, -7.2, 'truck', 'EW', 0x56616e); // Freight Box Truck across West Cross-Street
  addStreetVehicle(-26.5, -24.5, 'suv', 'NS', 0x38454f); // Parked Tactical SUV
  addDumpster(-13.5, 8.8);
  addDumpster(-34.0, -14.5);

  // === ZONE 3: EAST PLAZA & STOREFRONTS (X: 8.2..41, Z: -32..12) ===
  addUrbanBuilding(43.0, -10.0, 3.6, 12.5, 46.0, 0x2f4f4f); // East Perimeter Storefront Row
  addStaticBox(24.6, -32.0, 33.0, 5.4, 1.2, wallMat); // North Plaza Boundary Wall

  addUrbanBuilding(19.5, 5.5, 5.6, 3.6, 2.8, 0x7c3e26); // Mid-Plaza Café / Newsstand Kiosk
  addStaticBox(21.5, -18.5, 7.2, 3.6, 1.0, wallMat); // North Civic Transit Shelter Wall
  addStreetVehicle(26.5, 3.8, 'van', 'NS', 0x7d8691); // Delivery Van outside Café
  addStreetVehicle(22.0, -7.8, 'sedan', 'EW', 0x465263); // Abandoned Sedan in East Cross-Street
  addStreetVehicle(26.5, -24.0, 'suv', 'NS', 0x2f3b47); // Checkpoint SUV in North Plaza
  addPlanterBench(13.5, -18.5);
  addPlanterBench(33.5, 6.5);

  // === MAIN AVENUE VEHICLES & SOUTH BOULEVARD COVER ===
  addStreetVehicle(-3.2, 31.5, 'sedan', 'NS', 0x6b3a35); // Wrecked Maroon Sedan
  addStreetVehicle(3.2, 23.5, 'van', 'EW', 0x495561); // Roadblock Van
  addStreetVehicle(-14.5, 26.5, 'suv', 'NS', 0x3b493f); // Abandoned Tactical SUV in SW Bay
  addContainer(16.5, 27.5, 6.0, 2.5, containerSlateMat); // SE Checkpoint Container

  // === ZONE 4: NORTH EXTRACTION ROADBLOCK & OPEN-SKY EVAC PAD (Z: -47..-32, X: -10..10) ===
  addStaticBox(-5.2, -32.0, 6.2, 5.0, 1.2, wallMat); // Left of Checkpoint Gate
  addStaticBox(5.2, -32.0, 6.2, 5.0, 1.2, wallMat); // Right of Checkpoint Gate
  addLintel(0, -32.0, 4.2, 1.8, 1.2, 4.1);

  addStaticBox(-10.5, -39.5, 1.2, 3.8, 16.0, wallMat); // Evac Pad West Wall
  addStaticBox(10.5, -39.5, 1.2, 3.8, 16.0, wallMat); // Evac Pad East Wall
  addStaticBox(0, -47.5, 22.2, 3.8, 1.2, wallMat); // Evac Pad North Wall

  // Steel Checkpoint Gate Frame & Threshold Strip at Z = -32
  const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.15, 1.3)), darkTrimMat);
  jambL.position.set(-2.02, 1.575, -32.0);
  levelGroup.add(jambL);
  const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.15, 1.3)), darkTrimMat);
  jambR.position.set(2.02, 1.575, -32.0);
  levelGroup.add(jambR);
  const headerFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.26, 0.22, 1.32)), darkTrimMat);
  headerFrame.position.set(0, 3.18, -32.0);
  levelGroup.add(headerFrame);

  const extThreshold = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 1.1)), hazardMat);
  extThreshold.rotation.x = -Math.PI / 2;
  extThreshold.position.set(0, 0.024, -31.35);
  levelGroup.add(extThreshold);

  // Open-Sky Illuminated Evac Street Pad at (0, -39.5)
  const padMark = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 4.2)), hazardMat);
  padMark.rotation.x = -Math.PI / 2;
  padMark.position.set(0, 0.025, -39.5);
  levelGroup.add(padMark);

  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.3,
    })
  );
  const beaconStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.18, 0.24)), beaconMat);
  beaconStrip.position.set(0, 3.44, -31.32);
  levelGroup.add(beaconStrip);

  const extBeaconLight = new THREE.PointLight(0xef4444, 16, 18, 1.4);
  extBeaconLight.position.set(0, 3.3, -30.6);
  levelGroup.add(extBeaconLight);
  beaconLights.push(extBeaconLight);

  const corridorLight = new THREE.PointLight(0x6ee7b7, 0, 22, 1.3);
  corridorLight.position.set(0, 4.2, -39.5);
  levelGroup.add(corridorLight);
  beaconLights.push(corridorLight);

  // Hinged Armored Street Checkpoint Gate at (0, -32)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.92, 0, -32.0);
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26313d,
      map: textures.metalMap,
      bumpMap: textures.metalBump,
      bumpScale: 0.05,
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.84, 3.05, 0.18)), doorMat);
  doorLeaf.position.set(1.92, 1.525, 0);
  doorLeaf.castShadow = shadowsEnabled;
  doorLeaf.receiveShadow = shadowsEnabled;
  doorLeaf.userData.surfaceType = 'wall';
  doorPivot.add(doorLeaf);
  shootableMeshes.push(doorLeaf);

  const doorStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 0.26, 0.21)), hazardMat);
  doorStripe.position.set(1.92, 1.48, 0);
  doorPivot.add(doorStripe);
  levelGroup.add(doorPivot);

  const extDoorObstacleIndex = staticObstacles.length;
  const closedDoorObstacle = {
    aabb: makeAABB(0, -32.0, 4.2, 0.7),
    blocksSight: true,
    height: 3.1,
  };
  staticObstacles.push({ ...closedDoorObstacle });

  const extractionDoor: ExtractionDoorRig = {
    pivot: doorPivot,
    doorLeaf,
    beaconMat,
    beaconLight: extBeaconLight,
    zoneCenter: new THREE.Vector3(0, 0, -39.5),
    corridorNextDoorCenter: new THREE.Vector3(0, 0, -39.5),
    unlocked: false,
    unlock: () => {
      if (extractionDoor.unlocked) return;
      extractionDoor.unlocked = true;
      staticObstacles[extDoorObstacleIndex] = {
        aabb: { minX: 999, maxX: 999, minZ: 999, maxZ: 999 },
        blocksSight: false,
        height: 0,
      };
      beaconMat.color.setHex(0x10b981);
      beaconMat.emissive.setHex(0x10b981);
      beaconMat.emissiveIntensity = 2.6;
      if (extBeaconLight) {
        extBeaconLight.color.setHex(0x10b981);
        extBeaconLight.intensity = 30;
        extBeaconLight.distance = 24;
      }
      corridorLight.intensity = 28;
    },
    lock: () => {
      extractionDoor.unlocked = false;
      staticObstacles[extDoorObstacleIndex] = { ...closedDoorObstacle };
      doorPivot.rotation.y = 0;
      beaconMat.color.setHex(0xef4444);
      beaconMat.emissive.setHex(0xef4444);
      beaconMat.emissiveIntensity = 1.4;
      if (extBeaconLight) {
        extBeaconLight.color.setHex(0xef4444);
        extBeaconLight.intensity = 16;
        extBeaconLight.distance = 18;
      }
      corridorLight.intensity = 0;
    },
    setOpenAmount: (t: number) => {
      const clamped = Math.max(0, Math.min(1, t));
      doorPivot.rotation.y = clamped * 1.78;
    },
  };

  // === DISTANT NIGHT CITY SKYLINE SILHOUETTES (Horizon Framing in Fog) ===
  const skylineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171d26,
      map: textures.facadeMap,
      roughness: 0.88,
      metalness: 0.15,
    })
  );
  const skylineTowers: [number, number, number, number, number][] = [
    [-58, 36, 12, 22, 14],
    [58, 34, 14, 24, 12],
    [-60, -8, 13, 28, 18],
    [60, -10, 14, 26, 16],
    [-54, -48, 16, 30, 14],
    [54, -46, 15, 27, 15],
    [-26, -62, 16, 25, 12],
    [26, -64, 18, 32, 14],
    [0, -72, 14, 22, 10],
    [-22, 60, 14, 20, 12],
    [22, 62, 16, 24, 12],
  ];
  for (const [tx, tz, tw, th, td] of skylineTowers) {
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tw, th, td)), skylineMat);
    tower.position.set(tx, th * 0.5, tz);
    levelGroup.add(tower);
  }

  // === DESTRUCTIBLE COVER, STOREFRONT GLASS & FUEL DRUMS ===
  let destCounter = 0;

  const addCrate = (cx: number, cz: number, scale = 1) => {
    const size = 1.25 * scale;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.crateMap,
        normalMap: textures.crateNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.82,
        metalness: 0.06,
      })
    );
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(size, size, size)), crateMat);
    body.position.y = size * 0.5;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    grp.add(body);
    const strap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(size + 0.04, 0.14, size + 0.04)),
      darkTrimMat
    );
    strap.position.y = size * 0.5;
    grp.add(strap);

    const id = `th_crate_${destCounter++}`;
    body.userData.destructibleId = id;
    body.userData.surfaceType = 'crate';
    levelGroup.add(grp);
    shootableMeshes.push(body);
    destructibles.push({
      id,
      kind: 'crate',
      mesh: grp,
      primaryMesh: body,
      aabb: makeAABB(cx, cz, size, size),
      position: new THREE.Vector3(cx, size * 0.5, cz),
      hp: 80,
      maxHp: 80,
      destroyed: false,
      blocksSight: true,
    });
  };

  const addBarrier = (cx: number, cz: number, w = 2.6, d = 0.7) => {
    const h = 1.15;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const mat = concreteBarrierMat.clone();
    disposableMats.push(mat);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    body.position.y = h * 0.5;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    grp.add(body);
    const topCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.96, 0.14, d * 0.72)),
      hazardMat
    );
    topCap.position.y = h + 0.06;
    grp.add(topCap);

    const id = `th_barrier_${destCounter++}`;
    body.userData.destructibleId = id;
    body.userData.surfaceType = 'barrier';
    levelGroup.add(grp);
    shootableMeshes.push(body);
    destructibles.push({
      id,
      kind: 'barrier',
      mesh: grp,
      primaryMesh: body,
      aabb: makeAABB(cx, cz, w, d),
      position: new THREE.Vector3(cx, h * 0.5, cz),
      hp: 180,
      maxHp: 180,
      destroyed: false,
      blocksSight: false,
    });
  };

  const addGlassPartition = (cx: number, cz: number, w = 2.2) => {
    const h = 2.6;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9bd1e8,
        roughness: 0.12,
        metalness: 0.2,
        transparent: true,
        opacity: 0.42,
      })
    );
    const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.1)), glassMat);
    pane.position.y = h * 0.5;
    grp.add(pane);
    const frameTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.1, 0.12, 0.16)),
      darkTrimMat
    );
    frameTop.position.y = h + 0.06;
    grp.add(frameTop);

    const id = `th_glass_${destCounter++}`;
    pane.userData.destructibleId = id;
    pane.userData.surfaceType = 'glass';
    pane.userData.isGlass = true;
    levelGroup.add(grp);
    shootableMeshes.push(pane);
    destructibles.push({
      id,
      kind: 'glass',
      mesh: grp,
      primaryMesh: pane,
      aabb: makeAABB(cx, cz, w, 0.25),
      position: new THREE.Vector3(cx, h * 0.5, cz),
      hp: 25,
      maxHp: 25,
      destroyed: false,
      blocksSight: false,
      width: w,
      height: h,
      thickness: 0.1,
    });
  };

  const addFuelDrum = (cx: number, cz: number) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const drumMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.42, metalness: 0.55 })
    );
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 14)), drumMat);
    body.position.y = 0.59;
    body.castShadow = shadowsEnabled;
    body.receiveShadow = shadowsEnabled;
    grp.add(body);
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.435, 0.435, 0.24, 14)), hazardMat);
    band.position.y = 0.62;
    grp.add(band);

    const id = `th_drum_${destCounter++}`;
    body.userData.destructibleId = id;
    body.userData.surfaceType = 'drum';
    levelGroup.add(grp);
    shootableMeshes.push(body);
    destructibles.push({
      id,
      kind: 'drum',
      mesh: grp,
      primaryMesh: body,
      aabb: makeAABB(cx, cz, 0.9, 0.9),
      position: new THREE.Vector3(cx, 0.6, cz),
      hp: 45,
      maxHp: 45,
      destroyed: false,
      blocksSight: false,
      explosionRadius: 5.5,
    });
  };

  const addBreachDoor = (cx: number, cz: number, w = 2.4) => {
    const h = 2.6;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const doorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.crateMap,
        normalMap: textures.crateNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.78,
        metalness: 0.12,
      })
    );
    const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.14)), doorMat);
    leaf.position.y = h * 0.5;
    leaf.castShadow = shadowsEnabled;
    grp.add(leaf);
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.2)), darkTrimMat);
    handle.position.set(w * 0.34, 1.08, 0);
    grp.add(handle);

    const id = `th_door_${destCounter++}`;
    leaf.userData.destructibleId = id;
    leaf.userData.surfaceType = 'door';
    levelGroup.add(grp);
    shootableMeshes.push(leaf);
    destructibles.push({
      id,
      kind: 'door',
      mesh: grp,
      primaryMesh: leaf,
      aabb: makeAABB(cx, cz, w, 0.3),
      position: new THREE.Vector3(cx, h * 0.5, cz),
      hp: 95,
      maxHp: 95,
      destroyed: false,
      blocksSight: true,
    });
  };

  // South Boulevard Street Barriers, Crates & Checkpoint Barricades
  addBarrier(0, 35.5, 3.2, 0.65);
  addBarrier(-4.8, 26.5, 2.8, 0.65);
  addBarrier(4.8, 17.5, 2.8, 0.65);
  addBarrier(0, 10.8, 3.4, 0.65); // Shields Resupply Spot A at (0±2.2, 9.0)
  addCrate(-10.5, 21.5, 1.1);
  addCrate(10.5, 22.0, 1.1);
  addGlassPartition(4.2, 29.2, 2.4); // Main Ave South Checkpoint Booth Glass
  addGlassPartition(-5.2, 20.5, 2.4); // Main Ave West Transit Shelter Glass
  addFuelDrum(5.8, 27.8);
  addFuelDrum(-5.8, 22.8);
  addFuelDrum(-7.0, 16.5);
  addFuelDrum(7.0, 16.5);

  // Main Avenue Intersection & North Approach Cover
  addBarrier(-3.6, -2.5, 2.4, 0.65);
  addBarrier(3.6, -11.5, 2.4, 0.65);
  addBarrier(0, -15.2, 3.4, 0.65); // Shields Resupply Spot B at (0±2.2, -17.0)
  addBarrier(-3.2, -24.5, 2.4, 0.65);
  addBarrier(3.2, -27.5, 2.4, 0.65);

  // West Alley & Freight Garages Cover
  addCrate(-13.5, 4.5, 1.15);
  addCrate(-25.5, 1.5, 1.1);
  addFuelDrum(-25.5, 7.5);
  addBarrier(-14.5, -5.5, 2.4, 0.65);
  addGlassPartition(-21.5, -16.0, 3.2);
  addCrate(-24.5, -20.0, 1.15);
  addCrate(-35.5, -26.5, 1.1);
  addFuelDrum(-22.5, -13.5);
  addFuelDrum(-12.5, -27.5);

  // East Plaza & Storefront Cover (Glass shopfront windows + planters + cafe barricade)
  addGlassPartition(15.0, 4.1, 3.0);
  addBreachDoor(16.0, 12.0, 2.8);
  addCrate(31.5, 8.5, 1.15);
  addBarrier(12.5, -5.5, 2.4, 0.65);
  addGlassPartition(21.5, -14.8, 4.2);
  addBarrier(14.5, -20.5, 2.4, 0.65);
  addCrate(31.5, -18.5, 1.1);
  addFuelDrum(29.0, -14.5);

  // === URBAN STREETLIGHTS (Warm Sodium & Cool LED Pools Along Roads) ===
  addStreetlight(-6.9, 34.0, 1, 0, true, true);
  addStreetlight(6.9, 18.0, -1, 0, true, true);
  addStreetlight(-6.9, -2.0, 1, 0, false, true);
  addStreetlight(6.9, -15.0, -1, 0, true, true);
  addStreetlight(-22.0, -2.0, 0, -1, true, true);
  addStreetlight(24.0, -12.0, 0, 1, false, true);
  // Decorative unlit-PointLight poles when maxPointLights is capped
  addStreetlight(-22.0, -28.0, 0, 1, true, false);
  addStreetlight(24.0, -28.0, 0, 1, false, false);
  addStreetlight(-7.5, -37.0, 1, 0, false, false);
  addStreetlight(7.5, -37.0, -1, 0, false, false);

  scene.add(levelGroup);

  const enemySpawns: EnemySpawnSpec[] = TARGET_HUNT_ENEMY_SPAWNS.map((s) => ({
    x: s.x,
    z: s.z,
    archetype: s.archetype,
    wave: 1,
    isPriorityTarget: s.isPriorityTarget,
    zoneId: s.zoneId,
  }));

  return {
    staticObstacles,
    destructibles,
    reactiveProps,
    shootableMeshes,
    beaconLights,
    corridorLight,
    enemySpawns,
    playerSpawn: { x: 0, z: 40.5, yaw: 0 },
    bounds: { minX: -40.5, maxX: 40.5, minZ: -46.2, maxZ: 43.2 },
    extractionDoor,
    dispose: () => {
      scene.remove(levelGroup);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}

export function buildCorridorPickupMesh(kind: 'medkit' | 'ammo'): THREE.Group {
  const grp = new THREE.Group();
  if (kind === 'medkit') {
    const caseMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.15,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.42), caseMat);
    box.position.y = 0.24;
    grp.add(box);

    const crossMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.09), crossMat);
    barH.position.y = 0.395;
    grp.add(barH);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.24), crossMat);
    barV.position.y = 0.395;
    grp.add(barV);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.46, 20),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    grp.add(ring);
  } else {
    const caseMat = new THREE.MeshStandardMaterial({
      color: 0x3f4a3c,
      roughness: 0.55,
      metalness: 0.45,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.32, 0.38), caseMat);
    box.position.y = 0.24;
    grp.add(box);

    const bandMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.14), bandMat);
    stripe.position.y = 0.26;
    grp.add(stripe);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.46, 20),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    grp.add(ring);
  }
  return grp;
}
