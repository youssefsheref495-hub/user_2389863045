import * as THREE from 'three';
import {
  buildAirplaneModel,
  buildHarborBoatModel,
  type SkyAirplane,
} from './models';
import type { ProceduralTextures } from './textures';
import type { BuildingCollider, MapBuildingRect } from './types';

export interface StuntRamp {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirZ: number;
}

export interface DynamicProp {
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  angVelX: number;
  angVelZ: number;
  radius: number;
  mass: number;
  homeX: number;
  homeZ: number;
}

export interface CityPropertyDef {
  id: string;
  nameAr: string;
  subtitle: string;
  x: number;
  z: number;
  cost: number;
  income: number;
  padMat: THREE.MeshBasicMaterial;
}

export interface BridgeDeckDef {
  id: string;
  nameAr: string;
  axis: 'X' | 'Z';
  centerCoord: number;
  halfWidth: number;
  rampStart: number;
  spanStart: number;
  spanEnd: number;
  rampEnd: number;
  deckY: number;
}

export interface SpeedBumpDef {
  x: number;
  z: number;
  axis: 'X' | 'Z';
  halfWidth: number;
  halfLength: number;
  height: number;
}

export interface EnterableBuildingDef {
  id: string;
  kind:
    | 'house'
    | 'diner'
    | 'barber'
    | 'bank'
    | 'club'
    | 'hospital'
    | 'mall'
    | 'lounge';
  nameAr: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  doorPivot: THREE.Group;
  doorCenter: { x: number; z: number };
  openSign: number;
  interactPos: { x: number; z: number };
  isOpen: boolean;
}

export interface TrafficSignalLight {
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface ElevatedPlatformDef {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface CityWorldResult {
  colliders: BuildingCollider[];
  mapBuildings: MapBuildingRect[];
  enterableBuildings: EnterableBuildingDef[];
  trafficSignals: TrafficSignalLight[];
  barberPole: THREE.Mesh | null;
  streetLights: THREE.PointLight[];
  ramps: StuntRamp[];
  bridges: BridgeDeckDef[];
  speedBumps: SpeedBumpDef[];
  platforms: ElevatedPlatformDef[];
  dynamicProps: DynamicProp[];
  properties: CityPropertyDef[];
  ammuNationPos: { x: number; z: number };
  streetLampHeads: THREE.InstancedMesh;
  lampEmissiveMat: THREE.MeshStandardMaterial;
  lampHaloMat: THREE.MeshBasicMaterial;
  buildingMaterials: THREE.MeshStandardMaterial[];
  neonTrimMaterials: THREE.MeshStandardMaterial[];
  skyDome: THREE.Mesh;
  skyMat: THREE.MeshBasicMaterial;
  felucca: THREE.Group;
  harborBoats: { group: THREE.Group; baseY: number; phase: number }[];
  waterMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  foamMesh: THREE.Mesh;
  waterMaterials: THREE.MeshPhysicalMaterial[];
  lighthouseBeamPivot: THREE.Group;
  skyAirplanes: SkyAirplane[];
  playableLimit: number;
  playableMaxX: number;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getDistrictName(x: number, z: number): string {
  if (x >= 274) {
    if (z <= -65) return 'رأس المنارة الساحلية والمحيط';
    if (z >= 40) return 'ميناء ومرفأ فايس التجاري';
    return 'شاطئ أوشن فايس الذهبي';
  }
  if (x >= 106 && x <= 154) {
    if (Math.abs(z) < 12) return 'كوبري النيل الأوسط الرئيسي';
    if (z < -45) return 'جسر الميناء الشمالي';
    return 'كوبري الجامعة الجنوبي';
  }
  if (x > 154) {
    if (Math.abs(x - 200) < 8 && Math.abs(z) < 60) return 'الكوبري العلوي — مدينة النخيل';
    if (z < -30) return 'نادي ماليبو والمارينا الشرقية';
    if (z > 30) return 'أبراج النخيل الشرقية';
    return 'المدينة الشرقية (داونتاون النخيل)';
  }
  if (x > 88) return 'كورنيش النيل الغربي';
  if (Math.abs(x) < 28 && Math.abs(z) < 28) return 'ميدان أوشن أبنوب';
  if (z < -45) return 'حي النيون والسوق القديم';
  if (z > 45) return 'شارع النخيل (الجمهورية)';
  if (x < -70) return 'الطريق السريع الغربي';
  return 'وسط مدينة أبنوب';
}

export function buildAbnubCity(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  enableExtraLights = true
): CityWorldResult {
  const colliders: BuildingCollider[] = [];
  const mapBuildings: MapBuildingRect[] = [];
  const enterableBuildings: EnterableBuildingDef[] = [];
  const trafficSignals: TrafficSignalLight[] = [];
  const streetLights: THREE.PointLight[] = [];
  const platforms: ElevatedPlatformDef[] = [];
  const harborBoats: { group: THREE.Group; baseY: number; phase: number }[] = [];
  const playableLimit = 114;
  const playableMaxX = 345;

  // 0. Atmospheric Vice City Sky Dome (muted backdrop luminance)
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skySunset,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(620, 28, 18), skyMat);
  skyDome.position.set(110, 0, 0);
  scene.add(skyDome);

  // 1. Extended Tropical Sand Terrain (west desert & under-city base)
  const desertGround = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 720),
    new THREE.MeshStandardMaterial({
      map: textures.sandGround,
      bumpMap: textures.sandBump,
      bumpScale: 0.04,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  desertGround.rotation.x = -Math.PI / 2;
  desertGround.position.set(20, -0.05, 0);
  desertGround.receiveShadow = true;
  scene.add(desertGround);

  // 2. Twin-City Sidewalk Base Slabs (West City: -118..106, East City: 154..274)
  const slabMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.035,
    roughness: 0.78,
    metalness: 0.05,
  });
  const westCitySlab = new THREE.Mesh(new THREE.PlaneGeometry(224, 236), slabMat);
  westCitySlab.rotation.x = -Math.PI / 2;
  westCitySlab.position.set(-6, 0, 0);
  westCitySlab.receiveShadow = true;
  scene.add(westCitySlab);

  const eastCitySlab = new THREE.Mesh(new THREE.PlaneGeometry(120, 236), slabMat);
  eastCitySlab.rotation.x = -Math.PI / 2;
  eastCitySlab.position.set(214, 0, 0);
  eastCitySlab.receiveShadow = true;
  scene.add(eastCitySlab);

  // 3. Ultra-Detailed Paved Road Grid (West City + East City)
  const westRoadNS = [-90, -60, -30, 0, 30, 60, 90];
  const eastRoadNS = [170, 200, 230, 260];
  const allRoadNS = [...westRoadNS, ...eastRoadNS];
  const roadEWCoords = [-90, -60, -30, 0, 30, 60, 90];
  const roadWidth = 9.4;

  const texNS = textures.asphalt.clone();
  texNS.repeat.set(1, 14);
  texNS.needsUpdate = true;

  const bumpNS = textures.asphaltBump.clone();
  bumpNS.repeat.set(1, 14);
  bumpNS.needsUpdate = true;

  const matNS = new THREE.MeshStandardMaterial({
    map: texNS,
    bumpMap: bumpNS,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  allRoadNS.forEach((coord) => {
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, 236), matNS);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(coord, 0.02, 0);
    roadNS.receiveShadow = true;
    scene.add(roadNS);
  });

  roadEWCoords.forEach((coord) => {
    const westEW = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, 224), matNS);
    westEW.rotation.x = -Math.PI / 2;
    westEW.rotation.z = Math.PI / 2;
    westEW.position.set(-6, 0.024, coord);
    westEW.receiveShadow = true;
    scene.add(westEW);

    const eastEW = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, 124), matNS);
    eastEW.rotation.x = -Math.PI / 2;
    eastEW.rotation.z = Math.PI / 2;
    eastEW.position.set(216, 0.024, coord);
    eastEW.receiveShadow = true;
    scene.add(eastEW);
  });

  // Raised Two-Tier Granite Curbs & Paved Sidewalk Blocks between roads (West + East)
  const westBlockX = [-75, -45, -15, 15, 45, 75];
  const eastBlockX = [185, 215, 245];
  const blockZ = [-75, -45, -15, 15, 45, 75];
  const curbEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.72,
    metalness: 0.08,
  });
  const sidewalkTopMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.03,
    color: 0xe2d5c5,
    roughness: 0.76,
    metalness: 0.04,
  });
  const curbOuterGeo = new THREE.BoxGeometry(20.5, 0.14, 20.5);
  const curbInnerGeo = new THREE.BoxGeometry(19.7, 0.18, 19.7);
  const totalBlockCount = (westBlockX.length + eastBlockX.length) * blockZ.length;
  const blockCurbs = new THREE.InstancedMesh(curbOuterGeo, curbEdgeMat, totalBlockCount);
  const blockSidewalks = new THREE.InstancedMesh(curbInnerGeo, sidewalkTopMat, totalBlockCount);
  const dummy = new THREE.Object3D();
  let cIdx = 0;
  for (const bx of [...westBlockX, ...eastBlockX]) {
    for (const bz of blockZ) {
      dummy.position.set(bx, 0.06, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      blockCurbs.setMatrixAt(cIdx, dummy.matrix);

      dummy.position.set(bx, 0.09, bz);
      dummy.updateMatrix();
      blockSidewalks.setMatrixAt(cIdx, dummy.matrix);
      cIdx++;
    }
  }
  blockCurbs.receiveShadow = true;
  blockSidewalks.receiveShadow = true;
  blockCurbs.computeBoundingSphere();
  blockSidewalks.computeBoundingSphere();
  scene.add(blockCurbs, blockSidewalks);

  // Outer Perimeter Boulevard Raised Curbs along West Highway (-95.2), Corniche East/West & Beach Boulevard (265.2)
  const longCurbGeo = new THREE.BoxGeometry(0.65, 0.16, 234);
  [-95.2, 104.8, 155.2, 265.2].forEach((cx) => {
    const cStrip = new THREE.Mesh(longCurbGeo, curbEdgeMat);
    cStrip.position.set(cx, 0.08, 0);
    cStrip.receiveShadow = true;
    scene.add(cStrip);
  });

  // Clean Intersection Asphalt Pads
  const intersectionGeo = new THREE.PlaneGeometry(roadWidth, roadWidth);
  const intersectionMat = new THREE.MeshStandardMaterial({
    color: 0x20242d,
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const intersections = new THREE.InstancedMesh(
    intersectionGeo,
    intersectionMat,
    allRoadNS.length * roadEWCoords.length
  );
  let idx = 0;
  allRoadNS.forEach((rx) => {
    roadEWCoords.forEach((rz) => {
      dummy.position.set(rx, 0.035, rz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      intersections.setMatrixAt(idx++, dummy.matrix);
    });
  });
  intersections.receiveShadow = true;
  intersections.computeBoundingSphere();
  scene.add(intersections);

  // Zebra Crosswalks
  const cwGeo = new THREE.PlaneGeometry(8.2, 2.2);
  const cwMat = new THREE.MeshBasicMaterial({
    map: textures.crosswalk,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const cwCoords: [number, number, number][] = [];
  [-30, 0, 30].forEach((rx) => {
    [-30, 0, 30].forEach((rz) => {
      cwCoords.push([rx, rz + 5.8, 0]);
      cwCoords.push([rx, rz - 5.8, 0]);
      cwCoords.push([rx + 5.8, rz, Math.PI / 2]);
      cwCoords.push([rx - 5.8, rz, Math.PI / 2]);
    });
  });
  const crosswalks = new THREE.InstancedMesh(cwGeo, cwMat, cwCoords.length);
  cwCoords.forEach(([cx, cz, rot], i) => {
    dummy.position.set(cx, 0.042, cz);
    dummy.rotation.set(-Math.PI / 2, 0, rot);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crosswalks.setMatrixAt(i, dummy.matrix);
  });
  crosswalks.computeBoundingSphere();
  scene.add(crosswalks);

  // 3b. Cycling Intersection Traffic Signals
  const signalPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });
  const signalBoxMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const signalCoords: [number, number, number][] = [
    [-24.8, -24.8, 0],
    [24.8, -24.8, Math.PI / 2],
    [-24.8, 24.8, -Math.PI / 2],
    [24.8, 24.8, Math.PI],
  ];
  signalCoords.forEach(([sx, sz, rot]) => {
    const sigGroup = new THREE.Group();
    sigGroup.position.set(sx, 0, sz);
    sigGroup.rotation.y = rot;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.8, 8), signalPoleMat);
    pole.position.y = 2.4;
    sigGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), signalPoleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-1.1, 4.65, 0);
    sigGroup.add(arm);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.36), signalBoxMat);
    housing.position.set(-1.8, 4.2, 0);
    sigGroup.add(housing);

    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.1 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.1 });

    const rLens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), redMat);
    rLens.position.set(-1.8, 4.52, 0.18);
    const aLens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), amberMat);
    aLens.position.set(-1.8, 4.2, 0.18);
    const gLens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), greenMat);
    gLens.position.set(-1.8, 3.88, 0.18);
    sigGroup.add(rLens, aLens, gLens);

    scene.add(sigGroup);
    trafficSignals.push({ redMat, amberMat, greenMat });
  });

  // 4. Twin-Bank Nile/Vice Bay Corniche, 3 Bridges, 1 Elevated Overpass & Felucca
  const cornicheMat = new THREE.MeshStandardMaterial({ color: 0xfde2e4, roughness: 0.78 });
  const balPostGeo = new THREE.BoxGeometry(0.45, 0.55, 0.45);
  const balMat = new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.7 });
  const bridgeZCenters = [-60, 0, 60];
  const isBridgeGap = (z: number) => bridgeZCenters.some((bz) => Math.abs(z - bz) < 5.2);

  // West & East Waterfront Corniche Segments (with clean openings for the 3 bridges!)
  const seawallSegments: [number, number][] = [
    [-117.5, -65.2],
    [-54.8, -5.2],
    [5.2, 54.8],
    [65.2, 117.5],
  ];
  [105.5, 154.5].forEach((wallX) => {
    seawallSegments.forEach(([z0, z1]) => {
      const len = z1 - z0;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, len), cornicheMat);
      wall.position.set(wallX, 0.425, (z0 + z1) / 2);
      wall.castShadow = true;
      wall.receiveShadow = true;
      scene.add(wall);
    });
  });

  const balCoords: [number, number][] = [];
  for (let z = -115; z <= 115; z += 5) {
    if (isBridgeGap(z)) continue;
    balCoords.push([105.5, z]);
    balCoords.push([154.5, z]);
  }
  const balPosts = new THREE.InstancedMesh(balPostGeo, balMat, balCoords.length);
  balCoords.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 1.05, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    balPosts.setMatrixAt(i, dummy.matrix);
  });
  balPosts.computeBoundingSphere();
  scene.add(balPosts);

  // Corniche Benches (West Bank at x = 102.5)
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });
  const benchMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
  for (let bz = -84; bz <= 84; bz += 28) {
    if (isBridgeGap(bz)) continue;
    const bGrp = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 2.2), benchWoodMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 2.2), benchWoodMat);
    back.position.set(-0.28, 0.74, 0);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.1), benchMetalMat);
    leg1.position.set(0, 0.22, -0.95);
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.1), benchMetalMat);
    leg2.position.set(0, 0.22, 0.95);
    bGrp.add(seat, back, leg1, leg2);
    bGrp.position.set(102.2, 0, bz);
    scene.add(bGrp);
  }

  // Animated High-Graphics PBR Water Shader (Nile Channel + Open Eastern Ocean)
  const waterMaterials: THREE.MeshPhysicalMaterial[] = [];
  const createAnimatedOceanMaterial = (repeatX: number, repeatY: number, waveAmp: number) => {
    const wTex = textures.water.clone();
    wTex.repeat.set(repeatX, repeatY);
    wTex.needsUpdate = true;

    const wNorm = textures.waterNormal.clone();
    wNorm.repeat.set(repeatX * 1.4, repeatY * 1.4);
    wNorm.needsUpdate = true;

    const mat = new THREE.MeshPhysicalMaterial({
      map: wTex,
      normalMap: wNorm,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughness: 0.08,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      ior: 1.333,
      envMapIntensity: 1.15,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWaveAmp = { value: waveAmp };
      mat.userData.shader = shader;

      shader.vertexShader =
        'uniform float uTime;\nuniform float uWaveAmp;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wave1 = sin(position.x * 0.18 + uTime * 1.55) * cos(position.y * 0.14 + uTime * 1.15);
        float wave2 = sin((position.x + position.y) * 0.34 - uTime * 2.1) * 0.45;
        transformed.z += (wave1 + wave2) * uWaveAmp;
        `
      );
    };

    waterMaterials.push(mat);
    return mat;
  };

  // Water Channel between West & East Cities (x: 105..155)
  const riverWaterMat = createAnimatedOceanMaterial(3, 18, 0.12);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(52, 700, 14, 72), riverWaterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(130, -0.35, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Felucca / Cruiser Boat on the Water Channel (between bridges)
  const felucca = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const hullTrim = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  const boatHull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 9.5), hullMat);
  boatHull.position.y = 0.25;
  felucca.add(boatHull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.2, 4), hullTrim);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.35, 6.2);
  felucca.add(bow);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, 7.6), hullTrim);
  deck.position.y = 0.82;
  felucca.add(deck);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 8.8, 8), hullTrim);
  mast.position.set(0, 5.1, 0.8);
  felucca.add(mast);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 6.8);
  sailShape.lineTo(5.2, 1.2);
  sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
  sail.rotation.y = Math.PI / 2;
  sail.position.set(0.08, 2.1, 2.2);
  felucca.add(sail);

  felucca.position.set(130, -0.15, -28);
  scene.add(felucca);

  // Build 3 Waterfront Bridges + 1 East City Elevated Flyover Overpass
  const bridges: BridgeDeckDef[] = [
    {
      id: 'north_bridge',
      nameAr: 'جسر الميناء الشمالي',
      axis: 'X',
      centerCoord: -60,
      halfWidth: 4.5,
      rampStart: 92,
      spanStart: 106,
      spanEnd: 154,
      rampEnd: 168,
      deckY: 2.8,
    },
    {
      id: 'main_arch_bridge',
      nameAr: 'كوبري النيل الأوسط الرئيسي',
      axis: 'X',
      centerCoord: 0,
      halfWidth: 4.8,
      rampStart: 90,
      spanStart: 106,
      spanEnd: 154,
      rampEnd: 170,
      deckY: 4.2,
    },
    {
      id: 'south_bridge',
      nameAr: 'كوبري الجامعة الجنوبي',
      axis: 'X',
      centerCoord: 60,
      halfWidth: 4.5,
      rampStart: 92,
      spanStart: 106,
      spanEnd: 154,
      rampEnd: 168,
      deckY: 2.8,
    },
    {
      id: 'east_overpass',
      nameAr: 'كوبري النخيل العلوي السريع',
      axis: 'Z',
      centerCoord: 200,
      halfWidth: 4.4,
      rampStart: -76,
      spanStart: -52,
      spanEnd: 52,
      rampEnd: 76,
      deckY: 4.6,
    },
  ];

  const bridgeConcreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const bridgeRoadMat = new THREE.MeshStandardMaterial({
    map: texNS,
    roughness: 0.74,
    metalness: 0.06,
  });
  const bridgeNeonPink = new THREE.MeshStandardMaterial({
    color: 0xf43f8e,
    emissive: 0xf43f8e,
    emissiveIntensity: 1.05,
  });
  const bridgeNeonCyan = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.05,
  });

  bridges.forEach((br, bIdx) => {
    const fullW = br.halfWidth * 2;
    const spanLen = br.spanEnd - br.spanStart;
    const spanMid = (br.spanStart + br.spanEnd) / 2;
    const ramp1Len = br.spanStart - br.rampStart;
    const ramp2Len = br.rampEnd - br.spanEnd;

    if (br.axis === 'X') {
      // Main flat span across the water channel
      const deckMesh = new THREE.Mesh(
        new THREE.BoxGeometry(spanLen, 0.5, fullW),
        bridgeRoadMat
      );
      deckMesh.position.set(spanMid, br.deckY - 0.25, br.centerCoord);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      scene.add(deckMesh);

      // Left & Right Concrete Guardrails along span
      [-br.halfWidth + 0.22, br.halfWidth - 0.22].forEach((rzOff) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(spanLen + 4, 0.85, 0.36),
          bridgeConcreteMat
        );
        rail.position.set(spanMid, br.deckY + 0.42, br.centerCoord + rzOff);
        rail.castShadow = true;
        scene.add(rail);
      });

      // Approach Ramps (West & East)
      [
        { x0: br.rampStart, len: ramp1Len, dir: 1 },
        { x0: br.spanEnd, len: ramp2Len, dir: -1 },
      ].forEach(({ x0, len, dir }) => {
        const slope = Math.hypot(len, br.deckY);
        const angle = Math.atan2(br.deckY, len) * dir;
        const rampMesh = new THREE.Mesh(
          new THREE.BoxGeometry(slope, 0.38, fullW),
          bridgeRoadMat
        );
        rampMesh.position.set(x0 + len / 2, br.deckY / 2 - 0.14, br.centerCoord);
        rampMesh.rotation.z = angle;
        rampMesh.receiveShadow = true;
        scene.add(rampMesh);
      });

      // Support Piers in the river
      [116, 130, 144].forEach((px) => {
        const pier = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, br.deckY + 1.2, fullW - 0.8),
          bridgeConcreteMat
        );
        pier.position.set(px, br.deckY / 2 - 0.6, br.centerCoord);
        scene.add(pier);
      });

      // Decorative Steel Arches & Neon Strips
      const archH = br.id === 'main_arch_bridge' ? 7.8 : 4.4;
      const archMat = bIdx % 2 === 1 ? bridgeNeonPink : bridgeNeonCyan;
      [-br.halfWidth + 0.2, br.halfWidth - 0.2].forEach((azOff) => {
        const archMesh = new THREE.Mesh(
          new THREE.TorusGeometry(spanLen * 0.4, 0.28, 8, 28, Math.PI),
          archMat
        );
        archMesh.position.set(spanMid, br.deckY, br.centerCoord + azOff);
        archMesh.scale.set(1, archH / (spanLen * 0.4), 1);
        scene.add(archMesh);
      });
    } else {
      // Z-Axis Elevated Flyover Overpass in East City (x = 200)
      const deckMesh = new THREE.Mesh(
        new THREE.BoxGeometry(fullW, 0.55, spanLen),
        bridgeRoadMat
      );
      deckMesh.position.set(br.centerCoord, br.deckY - 0.25, spanMid);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      scene.add(deckMesh);

      [-br.halfWidth + 0.22, br.halfWidth - 0.22].forEach((rxOff) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.85, spanLen + 2),
          bridgeConcreteMat
        );
        rail.position.set(br.centerCoord + rxOff, br.deckY + 0.42, spanMid);
        scene.add(rail);

        const trimStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.14, spanLen),
          bridgeNeonCyan
        );
        trimStrip.position.set(br.centerCoord + rxOff * 1.05, br.deckY - 0.25, spanMid);
        scene.add(trimStrip);
      });

      // North & South Ramps for Overpass
      [
        { z0: br.rampStart, len: ramp1Len, dir: -1 },
        { z0: br.spanEnd, len: ramp2Len, dir: 1 },
      ].forEach(({ z0, len, dir }) => {
        const slope = Math.hypot(len, br.deckY);
        const angle = Math.atan2(br.deckY, len) * dir;
        const rampMesh = new THREE.Mesh(
          new THREE.BoxGeometry(fullW, 0.38, slope),
          bridgeRoadMat
        );
        rampMesh.position.set(br.centerCoord, br.deckY / 2 - 0.14, z0 + len / 2);
        rampMesh.rotation.x = angle;
        rampMesh.receiveShadow = true;
        scene.add(rampMesh);
      });

      // Slender Piers placed safely between East-West cross streets (z = -46, -15, 15, 46)
      [-46, -15, 15, 46].forEach((pz) => {
        [-3.4, 3.4].forEach((pxOff) => {
          const pier = new THREE.Mesh(
            new THREE.CylinderGeometry(0.38, 0.46, br.deckY, 10),
            bridgeConcreteMat
          );
          pier.position.set(br.centerCoord + pxOff, br.deckY / 2 - 0.15, pz);
          pier.castShadow = true;
          scene.add(pier);
        });
      });
    }
  });

  // =========================================================================
  // 4b. REALISTIC GOLDEN SANDY BEACH, OPEN OCEAN, PORT/HARBOR & LIGHTHOUSE
  // =========================================================================
  // Extended Open Eastern Ocean (x: 312 .. 912, z: -460 .. 460)
  const oceanWaterMat = createAnimatedOceanMaterial(26, 34, 0.24);
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 920, 88, 96), oceanWaterMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(612, -0.45, 0);
  oceanMesh.receiveShadow = true;
  scene.add(oceanMesh);

  // Sloped Golden Sandy Beach (x: 274 .. 334, z: -260 .. 260) sloping gently into the sea
  const beachGeo = new THREE.PlaneGeometry(62, 520, 24, 32);
  const bPos = beachGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const lx = bPos.getX(i); // -31 .. +31 -> maps to world x: 273 .. 335
    const t = Math.max(0, (lx + 24) / 55);
    const slopeY = -t * 1.45 + Math.sin(bPos.getY(i) * 0.08) * 0.05;
    bPos.setZ(i, slopeY);
  }
  beachGeo.computeVertexNormals();
  const beachMat = new THREE.MeshStandardMaterial({
    map: textures.sandGround,
    bumpMap: textures.sandBump,
    bumpScale: 0.06,
    roughness: 0.9,
    metalness: 0.02,
  });
  const eastBeach = new THREE.Mesh(beachGeo, beachMat);
  eastBeach.rotation.x = -Math.PI / 2;
  eastBeach.position.set(304, 0.02, 0);
  eastBeach.receiveShadow = true;
  scene.add(eastBeach);

  // Beachfront Promenade Boardwalk (x: 266..274) with low Coral Stone Edge
  const promenade = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.22, 236),
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      bumpMap: textures.sidewalkBump,
      bumpScale: 0.03,
      color: 0xf1e3d3,
      roughness: 0.72,
    })
  );
  promenade.position.set(270, 0.08, 0);
  promenade.receiveShadow = true;
  scene.add(promenade);

  // Animated White Shoreline Surf Foam Strip (x ~ 318)
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    transparent: true,
    opacity: 0.72,
  });
  const foamMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 250), foamMat);
  foamMesh.rotation.x = -Math.PI / 2;
  foamMesh.position.set(317.5, -0.32, 0);
  scene.add(foamMesh);

  // Beach Umbrellas & Wooden Sun Loungers (InstancedMesh)
  const umbrellaSpots: [number, number][] = [];
  for (let bz = -58; bz <= 28; bz += 11) {
    umbrellaSpots.push([288, bz]);
    if (bz % 22 === 0) umbrellaSpots.push([298, bz + 4]);
  }
  const uPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6);
  const uPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 });
  const uCanopyGeo = new THREE.ConeGeometry(1.85, 0.78, 8);
  const uCanopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const loungerGeo = new THREE.BoxGeometry(2.1, 0.28, 0.85);
  const loungerMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });

  const uPoles = new THREE.InstancedMesh(uPoleGeo, uPoleMat, umbrellaSpots.length);
  const uCanopies = new THREE.InstancedMesh(uCanopyGeo, uCanopyMat, umbrellaSpots.length);
  const loungers = new THREE.InstancedMesh(loungerGeo, loungerMat, umbrellaSpots.length);
  const uColor = new THREE.Color();
  const umbrellaPalette = [0xf43f8e, 0x06b6d4, 0xfbbf24, 0xf97316, 0x10b981];

  umbrellaSpots.forEach(([ux, uz], i) => {
    const sandY = -Math.max(0, (ux - 280) / 55) * 1.45;
    dummy.position.set(ux, sandY + 1.25, uz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    uPoles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(ux, sandY + 2.45, uz);
    dummy.updateMatrix();
    uCanopies.setMatrixAt(i, dummy.matrix);
    uColor.setHex(umbrellaPalette[i % umbrellaPalette.length]);
    uCanopies.setColorAt(i, uColor);

    dummy.position.set(ux + 1.35, sandY + 0.18, uz + 0.9);
    dummy.rotation.set(0, -0.15, 0);
    dummy.updateMatrix();
    loungers.setMatrixAt(i, dummy.matrix);
  });
  if (uCanopies.instanceColor) uCanopies.instanceColor.needsUpdate = true;
  uPoles.computeBoundingSphere();
  uCanopies.computeBoundingSphere();
  loungers.computeBoundingSphere();
  uCanopies.castShadow = true;
  scene.add(uPoles, uCanopies, loungers);

  // Red & White Coastal Lifeguard Watchtower (303, 0, -20)
  const lgTower = new THREE.Group();
  lgTower.position.set(303, -0.35, -20);
  const lgWoodMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const lgRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
  [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([px, pz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), lgWoodMat);
    leg.position.set(px, 1.6, pz);
    leg.castShadow = true;
    lgTower.add(leg);
  });
  const lgDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.8), lgWoodMat);
  lgDeck.position.y = 3.1;
  const lgCabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), lgRedMat);
  lgCabin.position.y = 4.0;
  lgCabin.castShadow = true;
  const lgRoof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 0.9, 4), lgWoodMat);
  lgRoof.rotation.y = Math.PI / 4;
  lgRoof.position.y = 5.25;
  lgTower.add(lgDeck, lgCabin, lgRoof);
  scene.add(lgTower);
  colliders.push({ minX: 301.2, maxX: 304.8, minZ: -21.8, maxZ: -18.2, height: 5.5 });

  // =========================================================================
  // 4c. VICE HARBOR / PORT (الميناء والمرفأ) (x: 274..348, z: 42..114)
  // =========================================================================
  const quayConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.04,
    roughness: 0.78,
  });
  const pierTimberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks,
    roughness: 0.82,
  });

  // Main Cargo Harbor Concrete Quay (x: 274..304, z: 42..114, y: 0.55)
  const harborQuay = new THREE.Mesh(new THREE.BoxGeometry(30, 1.3, 72), quayConcreteMat);
  harborQuay.position.set(289, -0.1, 78);
  harborQuay.receiveShadow = true;
  scene.add(harborQuay);
  platforms.push({ minX: 273.5, maxX: 304.2, minZ: 42, maxZ: 114, height: 0.55 });

  // Two Extended Ocean Marina & Cargo Piers (x: 304..348 at z = 56 and z = 92)
  [56, 92].forEach((pz) => {
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.55, 8.2), pierTimberMat);
    pierDeck.position.set(326, 0.28, pz);
    pierDeck.receiveShadow = true;
    pierDeck.castShadow = true;
    scene.add(pierDeck);
    platforms.push({ minX: 303.5, maxX: 348, minZ: pz - 4.1, maxZ: pz + 4.1, height: 0.55 });

    // Wooden Pilings into ocean water
    for (let px = 306; px <= 346; px += 8) {
      [-3.7, 3.7].forEach((zOff) => {
        const pile = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.26, 3.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 })
        );
        pile.position.set(px, -0.45, pz + zOff);
        scene.add(pile);
      });
    }
  });

  // Port Warehouse Building (VICEPORT) & Harbor Gantry Crane
  const warehouse = new THREE.Mesh(
    new THREE.BoxGeometry(12, 6.2, 18),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.3 })
  );
  warehouse.position.set(283, 3.65, 73);
  warehouse.castShadow = true;
  warehouse.receiveShadow = true;
  scene.add(warehouse);
  const warehouseSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 1.1, 9.5),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.5 })
  );
  warehouseSign.position.set(289.2, 5.8, 73);
  scene.add(warehouseSign);
  colliders.push({ minX: 276.8, maxX: 289.2, minZ: 63.8, maxZ: 82.2, height: 7 });
  mapBuildings.push({ minX: 276.8, maxX: 289.2, minZ: 63.8, maxZ: 82.2, kind: 'port', label: 'ميناء فايس' });

  // Towering Orange Harbor Gantry Crane (x: 298, z: 102)
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.5 });
  const craneGroup = new THREE.Group();
  craneGroup.position.set(298, 0.55, 102);
  [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75, 16, 0.75), craneMat);
    leg.position.set(lx, 8, lz);
    leg.castShadow = true;
    craneGroup.add(leg);
  });
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(28, 1.5, 2.2), craneMat);
  craneBoom.position.set(8, 15.8, 0);
  craneBoom.castShadow = true;
  const craneCab = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.4, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
  );
  craneCab.position.set(3, 13.5, 0);
  const hookCable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 8.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8 })
  );
  hookCable.position.set(17, 11.2, 0);
  craneGroup.add(craneBoom, craneCab, hookCable);
  scene.add(craneGroup);

  // Stacked Corrugated Shipping Containers on Port Quay
  const containerDefs: [number, number, number, number][] = [
    [281, 49, 0x0284c7, 0],
    [281, 53.2, 0xdc2626, 0],
    [281, 51, 0xf59e0b, 2.7],
    [293, 48, 0x059669, 0],
    [281, 102, 0x0284c7, 0],
    [281, 106.2, 0x7c3aed, 0],
  ];
  containerDefs.forEach(([cx, cz, col, yOff]) => {
    const cMat = new THREE.MeshStandardMaterial({
      map: textures.containerMetal,
      color: col,
      roughness: 0.52,
      metalness: 0.42,
    });
    const cont = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.7, 3.0), cMat);
    cont.position.set(cx, 0.55 + 1.35 + yOff, cz);
    cont.castShadow = true;
    cont.receiveShadow = true;
    scene.add(cont);
    if (yOff === 0) {
      colliders.push({ minX: cx - 3.5, maxX: cx + 3.5, minZ: cz - 1.6, maxZ: cz + 1.6, height: 6 });
    }
  });

  // Moored Harbor Cargo Ship, Luxury Yacht, Speedboat & Floating Seaplane
  const cargoShip = buildHarborBoatModel('cargo');
  cargoShip.position.set(328, -0.45, 107);
  cargoShip.rotation.y = Math.PI / 2;
  scene.add(cargoShip);
  harborBoats.push({ group: cargoShip, baseY: -0.45, phase: 0 });

  const luxuryYacht = buildHarborBoatModel('yacht');
  luxuryYacht.position.set(332, -0.4, 44);
  luxuryYacht.rotation.y = Math.PI / 2;
  scene.add(luxuryYacht);
  harborBoats.push({ group: luxuryYacht, baseY: -0.4, phase: 1.4 });

  const harborSpeedboat = buildHarborBoatModel('speedboat');
  harborSpeedboat.position.set(324, -0.38, 69);
  harborSpeedboat.rotation.y = -Math.PI / 2;
  scene.add(harborSpeedboat);
  harborBoats.push({ group: harborSpeedboat, baseY: -0.38, phase: 2.8 });

  const dockedSeaplane = buildAirplaneModel('seaplane', 0x06b6d4);
  dockedSeaplane.position.set(336, 0.45, 22);
  dockedSeaplane.rotation.y = -Math.PI * 0.68;
  scene.add(dockedSeaplane);
  harborBoats.push({ group: dockedSeaplane, baseY: 0.45, phase: 0.7 });

  // =========================================================================
  // 4d. COASTAL STRIPED LIGHTHOUSE & HEADLAND (المنارة الساحلية) (334, -82)
  // =========================================================================
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 });
  // Stone Causeway connecting East Beach (x=274) to Lighthouse Island (x=334, z=-82)
  const lhCauseway = new THREE.Mesh(new THREE.BoxGeometry(58, 1.3, 8.4), quayConcreteMat);
  lhCauseway.position.set(303, -0.05, -82);
  lhCauseway.receiveShadow = true;
  scene.add(lhCauseway);
  platforms.push({ minX: 273.5, maxX: 338, minZ: -86.2, maxZ: -77.8, height: 0.6 });

  const lhIsland = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 12.2, 1.8, 18), rockMat);
  lhIsland.position.set(336, -0.1, -82);
  lhIsland.receiveShadow = true;
  scene.add(lhIsland);
  platforms.push({ minX: 326, maxX: 345, minZ: -91, maxZ: -73, height: 0.8 });

  // Coastal Boulders around Headland (InstancedMesh)
  const boulderGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const boulderRingCount = 14;
  const boulders = new THREE.InstancedMesh(boulderGeo, rockMat, boulderRingCount);
  for (let b = 0; b < boulderRingCount; b++) {
    const ba = (b / boulderRingCount) * Math.PI * 2;
    const sc = 0.8 + seededRand(b * 31) * 0.9;
    dummy.position.set(336 + Math.cos(ba) * 10.6, -0.2, -82 + Math.sin(ba) * 10.6);
    dummy.rotation.set(b, b * 0.7, 0);
    dummy.scale.set(sc * 1.2, sc * 0.75, sc);
    dummy.updateMatrix();
    boulders.setMatrixAt(b, dummy.matrix);
  }
  boulders.computeBoundingSphere();
  scene.add(boulders);

  // Tall Red/White Striped Lighthouse Tower
  const lhGroup = new THREE.Group();
  lhGroup.position.set(336, 0.8, -82);

  const lhBase = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.7, 2.8, 16),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 })
  );
  lhBase.position.y = 1.4;
  lhBase.castShadow = true;
  lhGroup.add(lhBase);

  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 3.6, 21, 20),
    new THREE.MeshStandardMaterial({
      map: textures.lighthouseStripes,
      roughness: 0.62,
    })
  );
  lhTower.position.y = 13.0;
  lhTower.castShadow = true;
  lhGroup.add(lhTower);

  const lhGallery = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.0, 0.65, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 })
  );
  lhGallery.position.y = 23.6;
  lhGroup.add(lhGallery);

  const lhLanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 2.4, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 2.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85,
    })
  );
  lhLanternGlass.position.y = 25.0;
  lhGroup.add(lhLanternGlass);

  const lhCap = new THREE.Mesh(
    new THREE.ConeGeometry(2.45, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.3 })
  );
  lhCap.position.y = 27.2;
  lhGroup.add(lhCap);

  // Rotating Volumetric Searchlight Cone sweeping ocean & beach
  const lighthouseBeamPivot = new THREE.Group();
  lighthouseBeamPivot.position.y = 25.0;
  const beamGeo = new THREE.ConeGeometry(9.5, 68, 18, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, -1.8, 34);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  beam2.rotation.y = Math.PI;
  lighthouseBeamPivot.add(beam1, beam2);
  lhGroup.add(lighthouseBeamPivot);
  scene.add(lhGroup);

  colliders.push({ minX: 332, maxX: 340, minZ: -86, maxZ: -78, height: 28 });
  mapBuildings.push({ minX: 332, maxX: 340, minZ: -86, maxZ: -78, kind: 'lighthouse', label: 'المنارة' });

  // =========================================================================
  // 4e. FLYING SKYLINER & COASTAL AIRPLANES (طائرات في السماء)
  // =========================================================================
  const skyAirplanes: SkyAirplane[] = [];
  const planeSpecs: {
    kind: 'airliner' | 'seaplane';
    stripe: number;
    rx: number;
    rz: number;
    cx: number;
    cz: number;
    alt: number;
    phase: number;
    speed: number;
  }[] = [
    { kind: 'airliner', stripe: 0xf43f8e, rx: 195, rz: 145, cx: 140, cz: 0, alt: 78, phase: 0.4, speed: 0.16 },
    { kind: 'airliner', stripe: 0x06b6d4, rx: 220, rz: 170, cx: 185, cz: -20, alt: 94, phase: 2.9, speed: -0.13 },
    { kind: 'seaplane', stripe: 0xfbbf24, rx: 115, rz: 115, cx: 295, cz: -10, alt: 46, phase: 1.5, speed: 0.24 },
  ];
  planeSpecs.forEach((ps) => {
    const planeMesh = buildAirplaneModel(ps.kind, ps.stripe);
    scene.add(planeMesh);
    skyAirplanes.push({
      group: planeMesh,
      propeller: (planeMesh.getObjectByName('propeller') as THREE.Group) ?? null,
      strobeLeft: planeMesh.getObjectByName('strobeLeft') as THREE.Mesh,
      strobeRight: planeMesh.getObjectByName('strobeRight') as THREE.Mesh,
      strobeTail: planeMesh.getObjectByName('strobeTail') as THREE.Mesh,
      kind: ps.kind,
      orbitRadiusX: ps.rx,
      orbitRadiusZ: ps.rz,
      centerX: ps.cx,
      centerZ: ps.cz,
      altitude: ps.alt,
      phase: ps.phase,
      speed: ps.speed,
    });
  });

  // 5. Central Abnub Midan Plaza Fountain & Neon Obelisk
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(7.6, 8.2, 0.48, 28),
    new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.7 })
  );
  plazaBase.position.set(0, 0.24, 0);
  plazaBase.receiveShadow = true;
  scene.add(plazaBase);

  const fountainWater = new THREE.Mesh(
    new THREE.CylinderGeometry(6.3, 6.3, 0.15, 28),
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.45,
    })
  );
  fountainWater.position.set(0, 0.48, 0);
  scene.add(fountainWater);

  const obeliskBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.9, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.65 })
  );
  obeliskBase.position.set(0, 1.4, 0);
  obeliskBase.castShadow = true;
  scene.add(obeliskBase);

  const obeliskShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.98, 6.2, 4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.58 })
  );
  obeliskShaft.rotation.y = Math.PI / 4;
  obeliskShaft.position.set(0, 5.4, 0);
  obeliskShaft.castShadow = true;
  scene.add(obeliskShaft);

  const obeliskCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.76, 1.15, 4),
    new THREE.MeshStandardMaterial({
      color: 0xf43f8e,
      emissive: 0xf43f8e,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.75,
    })
  );
  obeliskCap.rotation.y = Math.PI / 4;
  obeliskCap.position.set(0, 9.05, 0);
  scene.add(obeliskCap);

  colliders.push({
    minX: -4.4,
    maxX: 4.4,
    minZ: -4.4,
    maxZ: 4.4,
    height: 10,
  });

  // 6. Vice City Art-Deco Pastel + Glowing Neon Buildings
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const balconyRailMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.65,
  });
  const acMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.3 });

  const buildingMaterials = textures.facades.map(
    (f) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        bumpMap: f.bumpMap,
        bumpScale: 0.045,
        emissiveMap: f.emissiveMap,
        emissive: new THREE.Color(0xf472b6),
        emissiveIntensity: 0.75,
        roughness: 0.68,
        metalness: 0.08,
      })
  );

  const neonTrimMaterials = textures.facades.map(
    (f) =>
      new THREE.MeshStandardMaterial({
        color: f.neonColor,
        emissive: f.neonColor,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
  );

  const isEnterableBlock = (bx: number, bz: number) =>
    (bx === -45 && bz === 45) ||
    (bx === 45 && bz === 15) ||
    (bx === 45 && bz === -15) ||
    (bx === -45 && bz === -15) ||
    (bx === 185 && bz === -45) ||
    (bx === 185 && bz === 15) ||
    (bx === 215 && bz === 15) ||
    (bx === 215 && bz === -45);

  let seed = 1;
  for (const bx of [...westBlockX, ...eastBlockX]) {
    for (const bz of blockZ) {
      seed++;
      const isCentralPlaza = Math.abs(bx) === 15 && Math.abs(bz) === 15;
      if (isCentralPlaza) continue;
      if (isEnterableBlock(bx, bz)) continue;
      // Keep Pay 'n' Spray block (-45, 15) compact so pad at (-45, 22) is wide open
      const isGarageAdj = bx === -45 && bz === 15;
      if (!isGarageAdj && seededRand(seed * 7) < 0.2) continue;

      const w = isGarageAdj ? 11.5 : 13.2 + seededRand(seed * 13) * 4.6;
      const d = isGarageAdj ? 9.5 : 13.2 + seededRand(seed * 19) * 4.6;
      const h = 11 + seededRand(seed * 29) * 18;
      const fIdx = Math.floor(seededRand(seed * 37) * buildingMaterials.length);
      const facadeSet = textures.facades[fIdx];
      const trimMat = new THREE.MeshStandardMaterial({ color: facadeSet.trimColor, roughness: 0.68 });
      const awningMat = new THREE.MeshStandardMaterial({ color: facadeSet.awningColor, roughness: 0.8 });
      const neonMat = neonTrimMaterials[fIdx];

      const bGroup = new THREE.Group();
      bGroup.position.set(bx, 0, bz);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.75, d + 0.7), trimMat);
      plinth.position.y = 0.375;
      plinth.receiveShadow = true;
      bGroup.add(plinth);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingMaterials[fIdx]);
      body.position.y = h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [-w / 2, d / 2],
        [w / 2, d / 2],
      ].forEach(([cx, cz]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, h + 0.4, 0.65), trimMat);
        col.position.set(cx, h / 2 + 0.2, cz);
        col.castShadow = true;
        bGroup.add(col);
      });

      const groundShopH = h / 6;
      const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.36, d + 0.55), trimMat);
      belt.position.y = groundShopH;
      bGroup.add(belt);

      const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.62, 0.22, d + 0.62), neonMat);
      neonBand.position.y = h + 0.08;
      bGroup.add(neonBand);

      if (seededRand(seed * 43) > 0.35) {
        const signBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, h * 0.46, 0.9), neonMat);
        signBlade.position.set(w * 0.26, h * 0.6, d / 2 + 0.55);
        bGroup.add(signBlade);
      }

      [d / 2 + 0.55, -d / 2 - 0.55].forEach((az, side) => {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.14, 1.35), awningMat);
        awning.position.set(0, groundShopH - 0.35, az);
        awning.rotation.x = side === 0 ? 0.32 : -0.32;
        awning.castShadow = true;
        bGroup.add(awning);
      });

      const numBalconyFloors = Math.min(3, Math.floor(h / 5));
      for (let bf = 1; bf <= numBalconyFloors; bf++) {
        const by = groundShopH + bf * (h / 6);
        if (by > h - 1.5) break;

        [d / 2 + 0.45, -d / 2 - 0.45].forEach((bzOffset) => {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.18, 0.95), trimMat);
          slab.position.set(0, by, bzOffset);
          slab.castShadow = true;
          bGroup.add(slab);

          const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.55, 0.08), balconyRailMat);
          rail.position.set(0, by + 0.34, bzOffset + (bzOffset > 0 ? 0.42 : -0.42));
          bGroup.add(rail);
        });
      }

      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.72, d + 0.5), roofMat);
      parapet.position.y = h + 0.44;
      bGroup.add(parapet);

      const penthouse = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.32, 2.3, d * 0.32),
        trimMat
      );
      penthouse.position.set(-w * 0.18, h + 1.15, -d * 0.18);
      penthouse.castShadow = true;
      bGroup.add(penthouse);

      const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.55), acMat);
      acBox.position.set(w * 0.2, h + 0.9, -d * 0.2);
      bGroup.add(acBox);

      scene.add(bGroup);

      const cMinX = bx - w / 2 - 0.5;
      const cMaxX = bx + w / 2 + 0.5;
      const cMinZ = bz - d / 2 - 0.5;
      const cMaxZ = bz + d / 2 + 0.5;
      colliders.push({ minX: cMinX, maxX: cMaxX, minZ: cMinZ, maxZ: cMaxZ, height: h });
      mapBuildings.push({ minX: cMinX, maxX: cMaxX, minZ: cMinZ, maxZ: cMaxZ, kind: 'building' });
    }
  }

  // =========================================================================
  // 6b. 4 ENTERABLE BUILDINGS WITH OPENING DOORS & DETAILED INTERIORS
  // =========================================================================
  const buildWalkInBuilding = (opts: {
    id: string;
    kind: EnterableBuildingDef['kind'];
    nameAr: string;
    cx: number;
    cz: number;
    w: number;
    d: number;
    h: number;
    doorFace: '+Z' | '-X' | '+X';
    wallColor: number;
    trimColor: number;
    neonColor: number;
    floorTex: THREE.Texture;
    interactPos: { x: number; z: number };
    buildInterior: (group: THREE.Group) => void;
  }): EnterableBuildingDef => {
    const { cx, cz, w, d, h, doorFace } = opts;
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    const wallMat = new THREE.MeshStandardMaterial({ color: opts.wallColor, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: opts.trimColor, roughness: 0.55 });
    const neonMat = new THREE.MeshStandardMaterial({
      color: opts.neonColor,
      emissive: opts.neonColor,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: opts.floorTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
    });
    const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5, metalness: 0.15 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });

    // Interior Floor Slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, d - 0.2), floorMat);
    floor.position.y = 0.07;
    floor.receiveShadow = true;
    grp.add(floor);

    // Roof + Ceiling + Neon Roofline
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), wallMat);
    roof.position.y = h + 0.25;
    roof.castShadow = true;
    grp.add(roof);

    const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.75, 0.22, d + 0.75), neonMat);
    neonBand.position.y = h + 0.45;
    grp.add(neonBand);

    const wallThick = 0.45;
    const doorWidth = 3.4;
    const doorHeight = 3.3;

    const addWallCollider = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      colliders.push({ minX, maxX, minZ, maxZ, height: h });
    };

    // Solid side & back walls + Doorway wall split into left/right jambs + transom
    if (doorFace === '+Z') {
      // Back (-Z), Left (-X), Right (+X)
      const backW = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallThick), wallMat);
      backW.position.set(0, h / 2, -d / 2);
      grp.add(backW);
      addWallCollider(cx - w / 2 - 0.2, cx + w / 2 + 0.2, cz - d / 2 - 0.35, cz - d / 2 + 0.35);

      const leftW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h, d), wallMat);
      leftW.position.set(-w / 2, h / 2, 0);
      grp.add(leftW);
      addWallCollider(cx - w / 2 - 0.35, cx - w / 2 + 0.35, cz - d / 2, cz + d / 2);

      const rightW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h, d), wallMat);
      rightW.position.set(w / 2, h / 2, 0);
      grp.add(rightW);
      addWallCollider(cx + w / 2 - 0.35, cx + w / 2 + 0.35, cz - d / 2, cz + d / 2);

      const segW = (w - doorWidth) / 2;
      const fLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, h, wallThick), wallMat);
      fLeft.position.set(-doorWidth / 2 - segW / 2, h / 2, d / 2);
      const fRight = new THREE.Mesh(new THREE.BoxGeometry(segW, h, wallThick), wallMat);
      fRight.position.set(doorWidth / 2 + segW / 2, h / 2, d / 2);
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, h - doorHeight, wallThick), wallMat);
      fTop.position.set(0, doorHeight + (h - doorHeight) / 2, d / 2);
      grp.add(fLeft, fRight, fTop);

      addWallCollider(cx - w / 2 - 0.2, cx - doorWidth / 2, cz + d / 2 - 0.35, cz + d / 2 + 0.35);
      addWallCollider(cx + doorWidth / 2, cx + w / 2 + 0.2, cz + d / 2 - 0.35, cz + d / 2 + 0.35);
    } else {
      // +X or -X doorway
      const doorOnNegX = doorFace === '-X';
      const solidX = doorOnNegX ? w / 2 : -w / 2;
      const doorX = doorOnNegX ? -w / 2 : w / 2;

      const backZ = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallThick), wallMat);
      backZ.position.set(0, h / 2, -d / 2);
      const frontZ = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallThick), wallMat);
      frontZ.position.set(0, h / 2, d / 2);
      const solidW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h, d), wallMat);
      solidW.position.set(solidX, h / 2, 0);
      grp.add(backZ, frontZ, solidW);

      addWallCollider(cx - w / 2, cx + w / 2, cz - d / 2 - 0.35, cz - d / 2 + 0.35);
      addWallCollider(cx - w / 2, cx + w / 2, cz + d / 2 - 0.35, cz + d / 2 + 0.35);
      addWallCollider(cx + solidX - 0.35, cx + solidX + 0.35, cz - d / 2, cz + d / 2);

      const segD = (d - doorWidth) / 2;
      const sBack = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h, segD), wallMat);
      sBack.position.set(doorX, h / 2, -doorWidth / 2 - segD / 2);
      const sFront = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h, segD), wallMat);
      sFront.position.set(doorX, h / 2, doorWidth / 2 + segD / 2);
      const sTop = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h - doorHeight, doorWidth), wallMat);
      sTop.position.set(doorX, doorHeight + (h - doorHeight) / 2, 0);
      grp.add(sBack, sFront, sTop);

      addWallCollider(cx + doorX - 0.35, cx + doorX + 0.35, cz - d / 2 - 0.2, cz - doorWidth / 2);
      addWallCollider(cx + doorX - 0.35, cx + doorX + 0.35, cz + doorWidth / 2, cz + d / 2 + 0.2);
    }

    // Hinged Swinging 3D Door inside Pivot
    const doorPivot = new THREE.Group();
    const doorCenter = { x: cx, z: cz };
    if (doorFace === '+Z') {
      doorPivot.position.set(-doorWidth / 2, 0, d / 2);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.15, doorHeight - 0.1, 0.16), doorWoodMat);
      leaf.position.set((doorWidth - 0.15) / 2, (doorHeight - 0.1) / 2, 0);
      const win = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.55, 1.1, 0.2), glassMat);
      win.position.set((doorWidth - 0.15) / 2, 2.0, 0);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
      handle.position.set(doorWidth - 0.45, 1.35, 0.14);
      doorPivot.add(leaf, win, handle);
      doorCenter.z = cz + d / 2;
    } else {
      const doorX = doorFace === '-X' ? -w / 2 : w / 2;
      doorPivot.position.set(doorX, 0, -doorWidth / 2);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorHeight - 0.1, doorWidth - 0.15), doorWoodMat);
      leaf.position.set(0, (doorHeight - 0.1) / 2, (doorWidth - 0.15) / 2);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, doorWidth * 0.55), glassMat);
      win.position.set(0, 2.0, (doorWidth - 0.15) / 2);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
      handle.position.set(doorFace === '-X' ? -0.14 : 0.14, 1.35, doorWidth - 0.45);
      doorPivot.add(leaf, win, handle);
      doorCenter.x = cx + doorX;
    }
    grp.add(doorPivot);

    // Entrance Neon Sign Frame + Warm Welcome Pad
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(doorFace === '+Z' ? 4.8 : 0.35, 0.8, doorFace === '+Z' ? 0.35 : 4.8),
      neonMat
    );
    if (doorFace === '+Z') signBox.position.set(0, doorHeight + 0.9, d / 2 + 0.35);
    else signBox.position.set(doorFace === '-X' ? -w / 2 - 0.35 : w / 2 + 0.35, doorHeight + 0.9, 0);
    grp.add(signBox);

    // Interior Interaction Ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: opts.neonColor, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(opts.interactPos.x - cx, 0.16, opts.interactPos.z - cz);
    grp.add(ring);

    // Interior Ceiling Lamp Glow
    const ceilingLamp = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.14, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde68a, emissiveIntensity: 1.6 })
    );
    ceilingLamp.position.set(0, h - 0.12, 0);
    grp.add(ceilingLamp);

    opts.buildInterior(grp);
    scene.add(grp);

    const bounds = { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 };
    mapBuildings.push({ ...bounds, kind: opts.kind, label: opts.nameAr });

    const def: EnterableBuildingDef = {
      id: opts.id,
      kind: opts.kind,
      nameAr: opts.nameAr,
      bounds,
      doorPivot,
      doorCenter,
      openSign: doorFace === '-X' ? 1 : -1,
      interactPos: opts.interactPos,
      isOpen: false,
    };
    enterableBuildings.push(def);
    return def;
  };

  // Building 1: Tommy's Safe House (-45, 45) facing +Z
  buildWalkInBuilding({
    id: 'tommy_house',
    kind: 'house',
    nameAr: 'منزل تومي (Safe House)',
    cx: -45,
    cz: 45,
    w: 15,
    d: 14,
    h: 5.2,
    doorFace: '+Z',
    wallColor: 0xfdf2f8,
    trimColor: 0xf472b6,
    neonColor: 0xf43f8e,
    floorTex: textures.woodFloor,
    interactPos: { x: -45, z: 42.5 },
    buildInterior: (grp) => {
      // Sofa + Vice Coffee Table + Wide TV + Bed
      const sofaMat = new THREE.MeshStandardMaterial({ color: 0x0891b2, roughness: 0.7 });
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.9, 1.5), sofaMat);
      sofa.position.set(-4.2, 0.55, -2.5);
      const tvStand = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.65, 0.8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
      );
      tvStand.position.set(-4.2, 0.4, -5.8);
      const tvScreen = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.4, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9 })
      );
      tvScreen.position.set(-4.2, 1.45, -5.85);
      const bedFrame = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 0.55, 3.8),
        new THREE.MeshStandardMaterial({ color: 0xf43f8e, roughness: 0.8 })
      );
      bedFrame.position.set(4.5, 0.35, -3.8);
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.25, 0.8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
      );
      pillow.position.set(4.5, 0.72, -5.1);
      grp.add(sofa, tvStand, tvScreen, bedFrame, pillow);
    },
  });

  // Building 2: Vice Diner Restaurant (45, 15) facing -X
  buildWalkInBuilding({
    id: 'vice_diner',
    kind: 'diner',
    nameAr: 'مطعم فايس (Diner)',
    cx: 45,
    cz: 15,
    w: 15,
    d: 14,
    h: 5.4,
    doorFace: '-X',
    wallColor: 0xccfbf1,
    trimColor: 0xf43f8e,
    neonColor: 0x22d3ee,
    floorTex: textures.checkerFloor,
    interactPos: { x: 48.5, z: 15 },
    buildInterior: (grp) => {
      const counterMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.2 });
      const stoolMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 8.8), counterMat);
      counter.position.set(4.4, 0.65, 0);
      grp.add(counter);
      for (let sz = -3.2; sz <= 3.2; sz += 1.6) {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.75, 10), stoolMat);
        stool.position.set(2.9, 0.45, sz);
        grp.add(stool);
      }
      // Red Dining Booths
      [-4.6, 4.6].forEach((bz) => {
        const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.4), counterMat);
        tbl.position.set(-1.5, 0.5, bz);
        grp.add(tbl);
      });
    },
  });

  // Building 3: Vice Barbershop (45, -15) facing -X with spinning Barber Pole!
  let barberPole: THREE.Mesh | null = null;
  buildWalkInBuilding({
    id: 'vice_barber',
    kind: 'barber',
    nameAr: 'صالون الحلاقة (Barber)',
    cx: 45,
    cz: -15,
    w: 14,
    d: 14,
    h: 5.0,
    doorFace: '-X',
    wallColor: 0xfef3c7,
    trimColor: 0xf59e0b,
    neonColor: 0xfbbf24,
    floorTex: textures.marbleFloor,
    interactPos: { x: 47.5, z: -15 },
    buildInterior: (grp) => {
      const mirrorMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.04, metalness: 0.95 });
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 6.5), mirrorMat);
      mirror.position.set(6.5, 2.0, 0);
      const chairMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
      [-2.2, 2.2].forEach((cz) => {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.1), chairMat);
        chair.position.set(4.3, 0.7, cz);
        grp.add(chair);
      });
      // Spinning Barber Pole outside entrance
      barberPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 1.85, 12),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x22d3ee, emissiveIntensity: 0.65 })
      );
      barberPole.position.set(-7.45, 2.2, -2.4);
      grp.add(mirror, barberPole);
    },
  });

  // Building 4: Abnub Vice Bank (-45, -15) facing +X with Marble Columns & Gold Vault!
  buildWalkInBuilding({
    id: 'vice_bank',
    kind: 'bank',
    nameAr: 'بنك فايس أبنوب (Bank)',
    cx: -45,
    cz: -15,
    w: 16,
    d: 15,
    h: 6.2,
    doorFace: '+X',
    wallColor: 0xede9fe,
    trimColor: 0x8b5cf6,
    neonColor: 0xa855f7,
    floorTex: textures.marbleFloor,
    interactPos: { x: -49.5, z: -15 },
    buildInterior: (grp) => {
      const colMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const vaultMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.28 });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xb45309,
        emissiveIntensity: 0.5,
        metalness: 0.94,
        roughness: 0.16,
      });
      [[-2.5, -4.5], [-2.5, 4.5], [2.5, -4.5], [2.5, 4.5]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 5.8, 12), colMat);
        col.position.set(px, 2.9, pz);
        grp.add(col);
      });
      // Open Steel Vault + Stacked Gold Bars at back (-X side)
      const vaultFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 5.0), vaultMat);
      vaultFrame.position.set(-6.6, 1.85, 0);
      grp.add(vaultFrame);
      for (let g = 0; g < 6; g++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.42), goldMat);
        bar.position.set(-4.6, 0.3 + Math.floor(g / 3) * 0.35, -1.0 + (g % 3) * 1.0);
        grp.add(bar);
      }
    },
  });

  // Building 5 (East City): Malibu Neon Club (185, -45) facing -X
  buildWalkInBuilding({
    id: 'malibu_club_interior',
    kind: 'club',
    nameAr: 'نادي ماليبو الليلي (Malibu)',
    cx: 185,
    cz: -45,
    w: 16,
    d: 15,
    h: 5.8,
    doorFace: '-X',
    wallColor: 0x3b0764,
    trimColor: 0xec4899,
    neonColor: 0xf43f8e,
    floorTex: textures.checkerFloor,
    interactPos: { x: 189, z: -45 },
    buildInterior: (grp) => {
      const djMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
      });
      const barMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 });
      const stage = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 6.2), barMat);
      stage.position.set(5.4, 0.35, 0);
      const djDeck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 2.8), djMat);
      djDeck.position.set(4.6, 1.0, 0);
      const barCounter = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 1.4), barMat);
      barCounter.position.set(-1.5, 0.65, -5.2);
      const danceFloor = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.08, 5.5),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 0.45 })
      );
      danceFloor.position.set(0.2, 0.16, 1.5);
      grp.add(stage, djDeck, barCounter, danceFloor);
    },
  });

  // Building 6 (East City): Vice Specialist Hospital (185, 15) facing -X
  buildWalkInBuilding({
    id: 'vice_hospital',
    kind: 'hospital',
    nameAr: 'مستشفى فايس التخصصي (Hospital)',
    cx: 185,
    cz: 15,
    w: 16,
    d: 15,
    h: 5.8,
    doorFace: '-X',
    wallColor: 0xf8fafc,
    trimColor: 0x10b981,
    neonColor: 0xef4444,
    floorTex: textures.marbleFloor,
    interactPos: { x: 188, z: 15 },
    buildInterior: (grp) => {
      const deskMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 });
      const bedMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
      const crossMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.1,
      });
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 6.0), deskMat);
      desk.position.set(4.5, 0.6, 0);
      grp.add(desk);
      [-4.2, 4.2].forEach((bz) => {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.6), bedMat);
        bed.position.set(-2.5, 0.4, bz);
        grp.add(bed);
      });
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 1.5), crossMat);
      crossH.position.set(-8.1, 4.6, 0);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 0.45), crossMat);
      crossV.position.set(-8.1, 4.6, 0);
      grp.add(crossH, crossV);
    },
  });

  // Building 7 (East City): Vice Fashion & Gear Mall (215, 15) facing -X
  buildWalkInBuilding({
    id: 'vice_mall',
    kind: 'mall',
    nameAr: 'مول فايس للأزياء والدروع (Mall)',
    cx: 215,
    cz: 15,
    w: 16,
    d: 16,
    h: 6.2,
    doorFace: '-X',
    wallColor: 0xfef9c3,
    trimColor: 0x06b6d4,
    neonColor: 0x22d3ee,
    floorTex: textures.marbleFloor,
    interactPos: { x: 218.5, z: 15 },
    buildInterior: (grp) => {
      const rackMat = new THREE.MeshStandardMaterial({ color: 0xf43f8e, roughness: 0.45 });
      const armorDisplayMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.6,
        metalness: 0.6,
      });
      [-4.2, 4.2].forEach((rz) => {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 0.8), rackMat);
        rack.position.set(0, 0.8, rz);
        grp.add(rack);
      });
      const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 12), armorDisplayMat);
      podium.position.set(4.5, 0.5, 0);
      grp.add(podium);
    },
  });

  // Building 8 (East City): Marina Cafe & Garage Lounge (215, -45) facing +X
  buildWalkInBuilding({
    id: 'marina_lounge',
    kind: 'lounge',
    nameAr: 'كافيه واستراحة المارينا (Lounge)',
    cx: 215,
    cz: -45,
    w: 15,
    d: 14,
    h: 5.4,
    doorFace: '+X',
    wallColor: 0xe0f2fe,
    trimColor: 0xf59e0b,
    neonColor: 0xfbbf24,
    floorTex: textures.woodFloor,
    interactPos: { x: 211.5, z: -45 },
    buildInterior: (grp) => {
      const tblMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
      const arcadeMat = new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x9333ea,
        emissiveIntensity: 0.85,
      });
      [-3.5, 3.5].forEach((tz) => {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.78, 12), tblMat);
        tbl.position.set(0, 0.45, tz);
        grp.add(tbl);
      });
      const arcade = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 1.2), arcadeMat);
      arcade.position.set(-5.6, 1.05, -3.5);
      grp.add(arcade);
    },
  });

  // 7. Instanced Date Palm Trees along Both Corniches, Boulevards & Golden Beach
  const palmPositions: [number, number][] = [];
  for (let z = -105; z <= 105; z += 14) {
    if (!isBridgeGap(z)) {
      palmPositions.push([101.5, z]);
      palmPositions.push([158.5, z]);
    }
    // Coastal Beach Boulevard Palms
    if (z <= 36 || z >= 112) {
      palmPositions.push([272.5, z]);
    }
    if (z > -72 && z < 36 && Math.abs(z) % 24 < 12) {
      palmPositions.push([283, z + 3]);
    }
  }
  [
    [-22, -22],
    [22, -22],
    [-22, 22],
    [22, 22],
    [-22, -10],
    [22, 10],
    [-10, 22],
    [10, -22],
    [-36, 5.6],
    [36, -5.6],
    [5.6, -42],
    [-5.6, 42],
  ].forEach(([px, pz]) => palmPositions.push([px, pz]));

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.4, 6.6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.92 });
  const palmTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
  palmTrunks.castShadow = true;

  const bladesPerPalm = 6;
  const bladeGeo = new THREE.BoxGeometry(0.58, 0.1, 3.1);
  bladeGeo.translate(0, 0, 1.45);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.7 });
  const palmBlades = new THREE.InstancedMesh(
    bladeGeo,
    bladeMat,
    palmPositions.length * bladesPerPalm
  );
  palmBlades.castShadow = true;

  const tintColor = new THREE.Color();
  palmPositions.forEach(([px, pz], i) => {
    const scaleVar = 0.9 + seededRand(i * 17) * 0.28;
    const tiltX = (seededRand(i * 3) - 0.5) * 0.08;
    const tiltZ = (seededRand(i * 7) - 0.5) * 0.08;

    dummy.position.set(px, 3.3 * scaleVar, pz);
    dummy.rotation.set(tiltX, seededRand(i * 5) * Math.PI * 2, tiltZ);
    dummy.scale.set(scaleVar, scaleVar, scaleVar);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);

    const topY = 6.55 * scaleVar;
    const baseYaw = seededRand(i * 11) * Math.PI * 2;
    for (let b = 0; b < bladesPerPalm; b++) {
      const yaw = baseYaw + (b * Math.PI * 2) / bladesPerPalm;
      dummy.position.set(px, topY, pz);
      dummy.rotation.set(0.32 + (b % 2) * 0.16, yaw, 0, 'YXZ');
      dummy.scale.set(scaleVar, scaleVar, scaleVar);
      dummy.updateMatrix();
      const bIndex = i * bladesPerPalm + b;
      palmBlades.setMatrixAt(bIndex, dummy.matrix);

      tintColor.setHSL(0.36 + (seededRand(bIndex * 5) - 0.5) * 0.05, 0.7, 0.36);
      palmBlades.setColorAt(bIndex, tintColor);
    }
  });

  if (palmBlades.instanceColor) palmBlades.instanceColor.needsUpdate = true;
  palmTrunks.computeBoundingSphere();
  palmBlades.computeBoundingSphere();
  scene.add(palmTrunks, palmBlades);

  // 8. Dense Curved-Arm Streetlights (أعمدة إنارة) + Warm Asphalt Halos across Both Cities, Bridges & Beach/Port
  const lampSpecs: [number, number, number][] = []; // [x, z, yawFacingRoad]
  for (let i = -84; i <= 84; i += 24) {
    lampSpecs.push([5.4, i, -Math.PI / 2]);
    lampSpecs.push([-5.4, i + 12, Math.PI / 2]);
    lampSpecs.push([i, 5.4, Math.PI]);
    lampSpecs.push([i + 12, -5.4, 0]);
  }
  for (let z = -98; z <= 98; z += 22) {
    if (!isBridgeGap(z)) {
      lampSpecs.push([104.2, z, -Math.PI / 2]);
      lampSpecs.push([155.8, z, Math.PI / 2]);
    }
    // Beachfront Promenade & Port Quay Streetlamps
    lampSpecs.push([267.2, z, -Math.PI / 2]);
  }
  for (let z = -88; z <= 88; z += 24) {
    lampSpecs.push([175.4, z, -Math.PI / 2]);
    lampSpecs.push([224.6, z + 12, Math.PI / 2]);
    lampSpecs.push([254.6, z, Math.PI / 2]);
  }
  [-60, 0, 60].forEach((bz) => {
    lampSpecs.push([116, bz - 4.3, 0]);
    lampSpecs.push([130, bz - 4.3, 0]);
    lampSpecs.push([144, bz + 4.3, Math.PI]);
  });
  // Port Pier & Lighthouse Causeway Lamps
  lampSpecs.push([310, 52.4, 0], [336, 52.4, 0], [310, 88.4, 0], [336, 88.4, 0]);
  lampSpecs.push([292, -78.4, Math.PI], [316, -78.4, Math.PI]);

  const poleGeo = new THREE.CylinderGeometry(0.09, 0.16, 6.2, 8);
  const armGeo = new THREE.BoxGeometry(0.11, 0.11, 1.55);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampSpecs.length);
  const lampArms = new THREE.InstancedMesh(armGeo, poleMat, lampSpecs.length);

  const headGeo = new THREE.BoxGeometry(0.46, 0.16, 0.76);
  const lampEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });
  const streetLampHeads = new THREE.InstancedMesh(headGeo, lampEmissiveMat, lampSpecs.length);

  const haloGeo = new THREE.CircleGeometry(3.8, 16);
  const lampHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
  });
  const lampHalos = new THREE.InstancedMesh(haloGeo, lampHaloMat, lampSpecs.length);

  lampSpecs.forEach(([lx, lz, yaw], i) => {
    const baseH = lx > 304 && (lz > 42 || lz < -74) ? 0.55 : 0;
    dummy.position.set(lx, baseH + 3.1, lz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    const armX = lx + Math.sin(yaw) * 0.72;
    const armZ = lz + Math.cos(yaw) * 0.72;
    dummy.position.set(armX, baseH + 6.18, armZ);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    lampArms.setMatrixAt(i, dummy.matrix);

    const headX = lx + Math.sin(yaw) * 1.32;
    const headZ = lz + Math.cos(yaw) * 1.32;
    dummy.position.set(headX, baseH + 6.12, headZ);
    dummy.updateMatrix();
    streetLampHeads.setMatrixAt(i, dummy.matrix);

    dummy.position.set(headX, baseH + 0.045, headZ);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    lampHalos.setMatrixAt(i, dummy.matrix);
  });
  poles.computeBoundingSphere();
  lampArms.computeBoundingSphere();
  streetLampHeads.computeBoundingSphere();
  lampHalos.computeBoundingSphere();
  scene.add(poles, lampArms, streetLampHeads, lampHalos);

  if (enableExtraLights) {
    const lightAnchors: [number, number, number][] = [
      [0, 12, 0xfbbf24],
      [-45, 54, 0xfef08a],
      [35, 15, 0x22d3ee],
      [130, 0, 0xf472b6],
      [175, -45, 0xf43f8e],
      [175, 15, 0x10b981],
      [205, 15, 0x22d3ee],
      [267, -15, 0xfbbf24],
      [289, 78, 0x22d3ee],
      [336, -82, 0xfef08a],
    ];
    lightAnchors.forEach(([lx, lz, col]) => {
      const pt = new THREE.PointLight(col, 0.85, 28, 1.8);
      pt.position.set(lx, 5.8, lz);
      scene.add(pt);
      streetLights.push(pt);
    });
  }

  // 9. City Perimeter Boundary Walls (West, North & South; East opens naturally onto the Beach & Ocean!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d5c3, roughness: 0.78 });
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xf43f8e,
    emissiveIntensity: 0.4,
    roughness: 0.45,
  });
  const pillarGeo = new THREE.BoxGeometry(1.6, 4.6, 1.6);

  const totalWidthNS = 392;
  const centerNS = 78;
  const wallNSGeo = new THREE.BoxGeometry(totalWidthNS, 3.8, 1.4);
  const northWall = new THREE.Mesh(wallNSGeo, wallMat);
  northWall.position.set(centerNS, 1.9, -117.5);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  scene.add(northWall);

  const southWall = new THREE.Mesh(wallNSGeo, wallMat);
  southWall.position.set(centerNS, 1.9, 117.5);
  southWall.castShadow = true;
  southWall.receiveShadow = true;
  scene.add(southWall);

  const wallSideGeo = new THREE.BoxGeometry(1.4, 3.8, 236);
  const westWall = new THREE.Mesh(wallSideGeo, wallMat);
  westWall.position.set(-117.5, 1.9, 0);
  westWall.castShadow = true;
  westWall.receiveShadow = true;
  scene.add(westWall);

  const capNS = new THREE.BoxGeometry(totalWidthNS, 0.25, 1.55);
  const northCap = new THREE.Mesh(capNS, wallCapMat);
  northCap.position.set(centerNS, 3.9, -117.5);
  const southCap = new THREE.Mesh(capNS, wallCapMat);
  southCap.position.set(centerNS, 3.9, 117.5);
  const westCap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.25, 236), wallCapMat);
  westCap.position.set(-117.5, 3.9, 0);
  scene.add(northCap, southCap, westCap);

  const pillarCoords: [number, number][] = [];
  for (let p = -117; p <= 274; p += 19.55) {
    pillarCoords.push([p, -117.5]);
    pillarCoords.push([p, 117.5]);
  }
  for (let p = -117; p <= 117; p += 19.5) {
    pillarCoords.push([-117.5, p]);
  }
  const wallPillars = new THREE.InstancedMesh(pillarGeo, wallMat, pillarCoords.length);
  pillarCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, 2.3, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallPillars.setMatrixAt(i, dummy.matrix);
  });
  wallPillars.computeBoundingSphere();
  scene.add(wallPillars);

  colliders.push(
    { minX: -119, maxX: 350, minZ: -119, maxZ: -116.4, height: 4.5 },
    { minX: -119, maxX: 350, minZ: 116.4, maxZ: 119, height: 4.5 },
    { minX: -119, maxX: -116.4, minZ: -119, maxZ: 119, height: 4.5 }
  );

  // Waterfront Seawall Colliders (with bridge openings at z = -60, 0, 60)
  seawallSegments.forEach(([z0, z1]) => {
    colliders.push({ minX: 104.6, maxX: 106.4, minZ: z0, maxZ: z1, height: 1.8 });
    colliders.push({ minX: 153.6, maxX: 155.4, minZ: z0, maxZ: z1, height: 1.8 });
  });
  // Bridge Span Guardrail Colliders (keep cars safely on the bridges over water)
  bridges.forEach((br) => {
    if (br.axis === 'X') {
      colliders.push({
        minX: br.spanStart,
        maxX: br.spanEnd,
        minZ: br.centerCoord - br.halfWidth - 0.6,
        maxZ: br.centerCoord - br.halfWidth + 0.35,
        height: br.deckY + 1.5,
      });
      colliders.push({
        minX: br.spanStart,
        maxX: br.spanEnd,
        minZ: br.centerCoord + br.halfWidth - 0.35,
        maxZ: br.centerCoord + br.halfWidth + 0.6,
        height: br.deckY + 1.5,
      });
    }
  });

  // 10. Interactive Landmarks: Pay 'n' Spray Garage (-45, 22) & Corniche Cafe (106, -30)
  const garageGroup = new THREE.Group();
  garageGroup.position.set(-45, 0, 22);
  const garagePad = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.2, 24),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
  );
  garagePad.rotation.x = -Math.PI / 2;
  garagePad.position.y = 0.06;
  garageGroup.add(garagePad);

  const garageSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.9, 0.4),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
    })
  );
  garageSign.position.set(0, 4.2, -3.5);
  garageGroup.add(garageSign);

  [-2.6, 2.6].forEach((px) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
    );
    post.position.set(px, 2.1, -3.5);
    garageGroup.add(post);
  });
  scene.add(garageGroup);

  // Corniche Cafe Pavilion (100, -30)
  const cafeGroup = new THREE.Group();
  cafeGroup.position.set(100, 0, -30);
  const cafeDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.8, 0.25, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 })
  );
  cafeDeck.position.y = 0.125;
  cafeGroup.add(cafeDeck);

  const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0xf43f8e, roughness: 0.7 });
  const cafeCanopy = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.4, 8), umbrellaMat);
  cafeCanopy.position.y = 3.4;
  cafeCanopy.castShadow = true;
  cafeGroup.add(cafeCanopy);

  const cafePole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 })
  );
  cafePole.position.y = 1.6;
  cafeGroup.add(cafePole);
  scene.add(cafeGroup);

  // 10b. Ammu-Nation Weapons & Armor Shop (-36, -30)
  const ammuNationPos = { x: -36, z: -30 };
  const ammuGroup = new THREE.Group();
  ammuGroup.position.set(ammuNationPos.x, 0, ammuNationPos.z);
  const ammuPad = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  ammuPad.rotation.x = -Math.PI / 2;
  ammuPad.position.y = 0.06;
  ammuGroup.add(ammuPad);

  const ammuSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.85, 0.35),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    })
  );
  ammuSign.position.set(0, 3.8, -2.6);
  ammuGroup.add(ammuSign);
  [-2.1, 2.1].forEach((px) => {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 3.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 })
    );
    p.position.set(px, 1.9, -2.6);
    ammuGroup.add(p);
  });
  scene.add(ammuGroup);

  // 10c. Buyable Vice City Properties across Both Cities (Income Empires)
  const propertySpecs = [
    {
      id: 'kaufman_cabs',
      nameAr: 'شركة تاكسي كوفمان',
      subtitle: 'تدر أرباحاً تلقائية +$140 كل 12 ثانية',
      x: -38,
      z: -6,
      cost: 1000,
      income: 140,
    },
    {
      id: 'malibu_club',
      nameAr: 'نادي ماليبو الاستوائي',
      subtitle: 'يدر أرباحاً تلقائية +$220 كل 12 ثانية',
      x: 96,
      z: -48,
      cost: 1600,
      income: 220,
    },
    {
      id: 'vercetti_estate',
      nameAr: 'قصر فيرسيتي الملكي',
      subtitle: 'يدر أرباحاً تلقائية +$340 كل 12 ثانية',
      x: -75,
      z: 52,
      cost: 2400,
      income: 340,
    },
    {
      id: 'east_palm_hotel',
      nameAr: 'فندق النخيل الشرقي',
      subtitle: 'يدر أرباحاً تلقائية +$380 كل 12 ثانية',
      x: 230,
      z: -15,
      cost: 2800,
      income: 380,
    },
    {
      id: 'east_bay_towers',
      nameAr: 'أبراج المارينا الشرقية',
      subtitle: 'تدر أرباحاً تلقائية +$460 كل 12 ثانية',
      x: 170,
      z: 75,
      cost: 3400,
      income: 460,
    },
  ];

  const properties: CityPropertyDef[] = propertySpecs.map((spec) => {
    const padMat = new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide });
    const pGroup = new THREE.Group();
    pGroup.position.set(spec.x, 0, spec.z);

    const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.6, 24), padMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    pGroup.add(ring);

    const pillar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
      })
    );
    pillar.position.y = 2.0;
    pGroup.add(pillar);
    scene.add(pGroup);

    return {
      ...spec,
      padMat,
    };
  });

  // 11. Two Stunt Jump Ramps on Main Avenues
  const ramps: StuntRamp[] = [
    { x: 90, z: 14, width: 5.4, length: 9.0, height: 2.3, dirZ: 1 },
    { x: 0, z: -64, width: 5.4, length: 9.0, height: 2.3, dirZ: -1 },
  ];

  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.55,
    metalness: 0.15,
  });
  const rampStripeMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.85,
  });

  ramps.forEach((r) => {
    const slopeShape = new THREE.Shape();
    slopeShape.moveTo(-r.length / 2, 0);
    slopeShape.lineTo(r.length / 2, r.height);
    slopeShape.lineTo(r.length / 2, 0);
    slopeShape.closePath();

    const rGeo = new THREE.ExtrudeGeometry(slopeShape, { depth: r.width, bevelEnabled: false });
    rGeo.translate(0, 0, -r.width / 2);
    rGeo.rotateY(r.dirZ > 0 ? -Math.PI / 2 : Math.PI / 2);
    const rampMesh = new THREE.Mesh(rGeo, rampMat);
    rampMesh.position.set(r.x, 0.02, r.z);
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    scene.add(rampMesh);

    const lipGlow = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.18, 0.35), rampStripeMat);
    lipGlow.position.set(r.x, r.height - 0.05, r.z + r.dirZ * (r.length / 2));
    scene.add(lipGlow);
  });

  // 11b. 12 Realistic Yellow/Black Hazard Speed Bumps (مطبات صناعية) across Both Cities
  const speedBumps: SpeedBumpDef[] = [
    { x: -30, z: -15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 30, z: 15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 0, z: 45, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: -60, z: 15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 60, z: -15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 15, z: 60, axis: 'X', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 170, z: 15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 170, z: -15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 230, z: 15, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 230, z: -45, axis: 'Z', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 185, z: 30, axis: 'X', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
    { x: 215, z: -60, axis: 'X', halfWidth: 4.5, halfLength: 0.72, height: 0.2 },
  ];

  const bumpYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const bumpBlackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });
  speedBumps.forEach((sb) => {
    const bGrp = new THREE.Group();
    bGrp.position.set(sb.x, 0.02, sb.z);
    if (sb.axis === 'X') bGrp.rotation.y = Math.PI / 2;

    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, sb.height, sb.halfLength * 2),
        s % 2 === 0 ? bumpYellowMat : bumpBlackMat
      );
      seg.position.set(-3.75 + s * 1.5, sb.height * 0.45, 0);
      seg.receiveShadow = true;
      bGrp.add(seg);
    }
    scene.add(bGrp);
  });

  // 12. 24 Dynamic Rigid-Body Street Props
  const dynamicProps: DynamicProp[] = [];
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.45,
  });

  const propCoords: [number, number][] = [
    [5.2, 22], [-5.2, 22], [5.2, 26], [-5.2, 26],
    [24, 5.2], [28, 5.2], [-24, -5.2], [-28, -5.2],
    [60, 12], [60, 16], [-60, -12], [-60, -16],
    [108, -14], [108, -8], [108, 12], [108, 18],
    [35, -35], [-35, 35], [65, -65], [-65, 65],
    [12, -35], [-12, 35], [84, 5], [-84, -5],
  ];

  propCoords.forEach(([px, pz], i) => {
    const pGroup = new THREE.Group();
    let radius = 0.42;
    let mass = 1.0;

    if (i % 3 === 0) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.58), coneBaseMat);
      base.position.y = 0.05;
      pGroup.add(base);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), coneMat);
      cone.position.y = 0.46;
      cone.castShadow = true;
      pGroup.add(cone);
      radius = 0.4;
      mass = 0.7;
    } else if (i % 3 === 1) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), crateMat);
      crate.position.y = 0.425;
      crate.castShadow = true;
      pGroup.add(crate);
      radius = 0.55;
      mass = 1.6;
    } else {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.05, 12), barrelMat);
      barrel.position.y = 0.525;
      barrel.castShadow = true;
      pGroup.add(barrel);
      radius = 0.46;
      mass = 1.4;
    }

    pGroup.position.set(px, 0, pz);
    scene.add(pGroup);
    dynamicProps.push({
      mesh: pGroup,
      position: new THREE.Vector3(px, 0, pz),
      velocity: new THREE.Vector3(0, 0, 0),
      angVelX: 0,
      angVelZ: 0,
      radius,
      mass,
      homeX: px,
      homeZ: pz,
    });
  });

  // 13. Distant Coastal Ridges beyond the twin-city perimeter wall
  const ridgeGeo = new THREE.ConeGeometry(34, 24, 6);
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x8b6f5c, roughness: 0.95 });
  const ridgePositions: [number, number, number][] = [];
  for (let angle = 0; angle < Math.PI * 2; angle += 0.22) {
    const px = 80 + Math.cos(angle) * 330;
    const pz = Math.sin(angle) * 330;
    if (px > 305) continue;
    ridgePositions.push([px, pz, angle]);
  }
  const ridges = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ridgePositions.length);
  ridgePositions.forEach(([rx, rz, a], i) => {
    const s = 0.85 + seededRand(i * 23) * 0.95;
    dummy.position.set(rx, 7 * s, rz);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(s * 1.45, s, s * 1.25);
    dummy.updateMatrix();
    ridges.setMatrixAt(i, dummy.matrix);
  });
  ridges.computeBoundingSphere();
  scene.add(ridges);

  return {
    colliders,
    mapBuildings,
    enterableBuildings,
    trafficSignals,
    barberPole,
    streetLights,
    ramps,
    bridges,
    speedBumps,
    platforms,
    dynamicProps,
    properties,
    ammuNationPos,
    streetLampHeads,
    lampEmissiveMat,
    lampHaloMat,
    buildingMaterials,
    neonTrimMaterials,
    skyDome,
    skyMat,
    felucca,
    harborBoats,
    waterMesh,
    oceanMesh,
    foamMesh,
    waterMaterials,
    lighthouseBeamPivot,
    skyAirplanes,
    playableLimit,
    playableMaxX,
  };
}
