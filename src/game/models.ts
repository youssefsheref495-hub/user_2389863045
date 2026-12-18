import * as THREE from 'three';
import type { DrivableVehicle, PoliceUnit } from './types';

export interface HumanRig {
  group: THREE.Group;
  bones: THREE.Bone[];
  pelvisBone: THREE.Bone;
  spineBones: THREE.Bone[];
  ribBones: THREE.Bone[];
  headBone: THREE.Bone;
  leftShoulder: THREE.Bone;
  rightShoulder: THREE.Bone;
  leftElbow: THREE.Bone;
  rightElbow: THREE.Bone;
  leftFingers: THREE.Bone[];
  rightFingers: THREE.Bone[];
  leftHip: THREE.Bone;
  rightHip: THREE.Bone;
  leftKnee: THREE.Bone;
  rightKnee: THREE.Bone;
  leftAnkle: THREE.Bone;
  rightAnkle: THREE.Bone;
  rightWrist: THREE.Bone;
  weaponBat?: THREE.Group;
  weaponPistol?: THREE.Group;
  weaponSmg?: THREE.Group;
  muzzleFlash?: THREE.Mesh;
}

export interface HumanRigOptions {
  contactShadowTex: THREE.Texture;
  shirtTexture?: THREE.Texture;
  skinTexture?: THREE.Texture;
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  shoeColor: number;
  hasSunglasses?: boolean;
  hasWatch?: boolean;
  hasBeard?: boolean;
  isTommy?: boolean;
}

export function buildHumanRig(opts: HumanRigOptions): HumanRig {
  const group = new THREE.Group();
  const bones: THREE.Bone[] = [];

  const createBone = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    bones.push(b);
    return b;
  };

  // Contact shadow grounded at y=0.025
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: opts.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Materials
  const shirtMat = new THREE.MeshStandardMaterial({
    map: opts.shirtTexture ?? null,
    color: opts.shirtTexture ? 0xffffff : opts.shirtColor,
    roughness: 0.68,
    metalness: 0.04,
  });
  const undershirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: opts.pantsColor,
    roughness: 0.86,
    metalness: 0.03,
  });
  const sneakerMat = new THREE.MeshStandardMaterial({
    color: opts.shoeColor,
    roughness: 0.42,
    metalness: 0.05,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: opts.isTommy ? 0xd97706 : 0x0f172a,
    roughness: 0.9,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    map: opts.skinTexture ?? null,
    color: opts.skinColor,
    roughness: 0.48,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairColor,
    roughness: 0.72,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.92,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.05,
    metalness: 0.35,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.74,
  });

  // =========================================================================
  // 200-BONE ANATOMICAL SKELETON HIERARCHY
  // 8 (Pelvis) + 24 (Spine) + 28 (Ribs/Clavicles) + 22 (Skull/Face)
  // + 30 (L Arm/Hand) + 30 (R Arm/Hand) + 29 (L Leg/Foot) + 29 (R Leg/Foot)
  // = 200 THREE.Bone nodes
  // =========================================================================

  // 1. Pelvis & Sacrum (8 bones)
  const pelvisBone = createBone('pelvis_root', group, 0, 0.92, 0);
  const sacrumBone = createBone('sacrum', pelvisBone, 0, -0.02, -0.04);
  createBone('coccyx', sacrumBone, 0, -0.05, -0.02);
  createBone('ilium_L', pelvisBone, -0.14, 0.04, 0);
  createBone('ilium_R', pelvisBone, 0.14, 0.04, 0);
  createBone('ischium_L', pelvisBone, -0.1, -0.05, 0);
  createBone('ischium_R', pelvisBone, 0.1, -0.05, 0);
  createBone('pubis_center', pelvisBone, 0, -0.04, 0.08);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.3), pantsMat);
  pelvisMesh.position.y = 0.02;
  pelvisBone.add(pelvisMesh);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.065, 0.32), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }));
  belt.position.y = 0.09;
  pelvisBone.add(belt);

  if (opts.isTommy) {
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.04), goldMat);
    buckle.position.set(0, 0.09, 0.17);
    pelvisBone.add(buckle);
  }

  // 2. Vertebral Spine Column (24 bones: L5..L1, T12..T1, C7..C1)
  const spineBones: THREE.Bone[] = [];
  let parentSpine: THREE.Object3D = pelvisBone;
  const segH = 0.72 / 24;
  for (let v = 0; v < 24; v++) {
    const vb = createBone(`vertebra_${v + 1}`, parentSpine, 0, v === 0 ? 0.08 : segH, 0);
    spineBones.push(vb);
    parentSpine = vb;
  }

  // Attach torso garment meshes onto thoracic spine bone #8 (mid-chest)
  const chestAnchor = spineBones[8];
  const undershirt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.27), undershirtMat);
  undershirt.position.y = 0.12;
  chestAnchor.add(undershirt);

  const shirtBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.64, 0.18), shirtMat);
  shirtBack.position.set(0, 0.13, -0.08);
  shirtBack.castShadow = true;
  chestAnchor.add(shirtBack);

  [-0.19, 0.19].forEach((sx) => {
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.63, 0.21), shirtMat);
    frontPanel.position.set(sx, 0.13, 0.05);
    frontPanel.castShadow = true;
    chestAnchor.add(frontPanel);
  });

  // Open Vice City Hawaiian collar lapels
  [-0.13, 0.13].forEach((lx, idx) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.06), shirtMat);
    lapel.position.set(lx, 0.42, 0.15);
    lapel.rotation.z = idx === 0 ? 0.28 : -0.28;
    chestAnchor.add(lapel);
  });

  if (opts.isTommy) {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 14, Math.PI), goldMat);
    chain.position.set(0, 0.4, 0.14);
    chain.rotation.z = Math.PI;
    chestAnchor.add(chain);
  }

  // 3. Ribcage, Clavicles & Scapulae (28 bones)
  const ribBones: THREE.Bone[] = [];
  for (let r = 0; r < 12; r++) {
    const thoracicBone = spineBones[Math.min(16, 4 + r)];
    const ribL = createBone(`rib_L_${r + 1}`, thoracicBone, -0.08, 0, 0.02);
    const ribR = createBone(`rib_R_${r + 1}`, thoracicBone, 0.08, 0, 0.02);
    ribBones.push(ribL, ribR);
  }
  const topThoracic = spineBones[17];
  const clavicleL = createBone('clavicle_L', topThoracic, -0.14, 0.04, 0.04);
  const clavicleR = createBone('clavicle_R', topThoracic, 0.14, 0.04, 0.04);
  createBone('scapula_L', topThoracic, -0.18, -0.02, -0.1);
  createBone('scapula_R', topThoracic, 0.18, -0.02, -0.1);

  // 4. Skull, Jaw & Facial Bones (22 bones)
  const neckAnchor = spineBones[21];
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.15, 10), skinMat);
  neckMesh.position.y = 0.06;
  neckAnchor.add(neckMesh);

  const headBone = createBone('skull_cranium', spineBones[23], 0, 0.17, 0.01);
  createBone('jaw_mandible', headBone, 0, -0.11, 0.05);
  createBone('maxilla', headBone, 0, -0.04, 0.12);
  createBone('nasal_bridge', headBone, 0, 0.02, 0.19);
  createBone('frontal_bone', headBone, 0, 0.14, 0.12);
  createBone('occipital_bone', headBone, 0, 0.02, -0.16);
  createBone('parietal_L', headBone, -0.12, 0.12, 0);
  createBone('parietal_R', headBone, 0.12, 0.12, 0);
  createBone('temporal_L', headBone, -0.16, 0.02, 0);
  createBone('temporal_R', headBone, 0.16, 0.02, 0);
  createBone('zygomatic_L', headBone, -0.11, -0.02, 0.14);
  createBone('zygomatic_R', headBone, 0.11, -0.02, 0.14);
  createBone('orbit_L', headBone, -0.07, 0.05, 0.17);
  createBone('orbit_R', headBone, 0.07, 0.05, 0.17);
  createBone('brow_L', headBone, -0.07, 0.09, 0.17);
  createBone('brow_R', headBone, 0.07, 0.09, 0.17);
  createBone('ear_canal_L', headBone, -0.18, 0, -0.02);
  createBone('ear_canal_R', headBone, 0.18, 0, -0.02);
  createBone('hyoid', neckAnchor, 0, 0.03, 0.05);
  createBone('sphenoid', headBone, 0, 0.03, 0.04);
  createBone('ethmoid', headBone, 0, 0.04, 0.1);
  createBone('vomer', headBone, 0, -0.01, 0.14);

  // Sculpted High-Detail Cranium, Jawline, Cheekbones & Facial Anatomy
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.205, 22, 22), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  headBone.add(cranium);

  const jawline = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.22), skinMat);
  jawline.position.set(0, -0.1, 0.04);
  headBone.add(jawline);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
  chin.scale.set(1.1, 0.75, 0.95);
  chin.position.set(0, -0.155, 0.125);
  headBone.add(chin);

  [-0.095, 0.095].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
    cheek.scale.set(1.0, 0.85, 0.9);
    cheek.position.set(cx, -0.025, 0.145);
    headBone.add(cheek);
  });

  [-0.185, 0.185].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(ex, 0, -0.02);
    headBone.add(ear);
  });

  // Sculpted Nose Bridge + Tip + Nostril Wings
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.088, 0.055), skinMat);
  noseBridge.position.set(0, 0.0, 0.188);
  noseBridge.rotation.x = -0.18;
  headBone.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), skinMat);
  noseTip.position.set(0, -0.032, 0.208);
  headBone.add(noseTip);

  // Sculpted Lips & Mouth
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xb06158, roughness: 0.45 });
  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.028), lipMat);
  upperLip.position.set(0, -0.085, 0.178);
  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.02, 0.03), lipMat);
  lowerLip.position.set(0, -0.104, 0.175);
  headBone.add(upperLip, lowerLip);

  // Detailed 3D Eyes (Sclera + Colored Iris + Glossy Pupil + Eyelids + Eyebrows)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({
    color: opts.isTommy ? 0x1e3a8a : 0x451a03,
    roughness: 0.15,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x020617 });

  [-0.072, 0.072].forEach((ex, idx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.02, 0.032), hairMat);
    brow.position.set(ex, 0.082, 0.182);
    brow.rotation.z = idx === 0 ? 0.08 : -0.08;
    headBone.add(brow);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), scleraMat);
    sclera.scale.set(1.15, 0.85, 0.7);
    sclera.position.set(ex, 0.042, 0.176);
    headBone.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), irisMat);
    iris.position.set(ex, 0.042, 0.193);
    headBone.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), pupilMat);
    pupil.position.set(ex, 0.042, 0.203);
    headBone.add(pupil);
  });

  if (opts.hasBeard) {
    const beard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.125, 0.1, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      hairMat
    );
    beard.position.set(0, -0.11, 0.04);
    headBone.add(beard);
  }

  // Multi-Layered 80s Hair Volume & Locks
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.4), hairMat);
  hairTop.position.set(0, 0.182, -0.02);
  headBone.add(hairTop);

  const hairQuiff = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.14), hairMat);
  hairQuiff.position.set(0, 0.195, 0.13);
  hairQuiff.rotation.x = -0.22;
  headBone.add(hairQuiff);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.19, 0.14), hairMat);
  hairBack.position.set(0, 0.085, -0.145);
  headBone.add(hairBack);

  if (opts.isTommy) {
    [-0.175, 0.175].forEach((sbx) => {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.09), hairMat);
      sideburn.position.set(sbx, 0.01, 0.04);
      headBone.add(sideburn);
    });
  }

  if (opts.hasSunglasses) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.025, 0.05), goldMat);
    bridge.position.set(0, 0.06, 0.198);
    headBone.add(bridge);
    [-0.085, 0.085].forEach((lx) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.078, 0.032), lensMat);
      lens.position.set(lx, 0.042, 0.212);
      headBone.add(lens);
    });
  }

  // 5 & 6. Left & Right Arm + Forearm + Wrist + 5 Fingers x 3 Phalanges (30 bones each = 60)
  const buildArmChain = (side: 'L' | 'R', clavicle: THREE.Bone, withWatch: boolean) => {
    const sign = side === 'L' ? -1 : 1;
    const shoulder = createBone(`shoulder_${side}`, clavicle, sign * 0.25, -0.04, -0.04);
    const humerusMid = createBone(`humerus_mid_${side}`, shoulder, 0, -0.15, 0);
    const elbow = createBone(`elbow_${side}`, humerusMid, 0, -0.15, 0);
    const radius = createBone(`radius_${side}`, elbow, sign * 0.01, -0.14, 0);
    const ulna = createBone(`ulna_${side}`, elbow, -sign * 0.01, -0.14, 0);
    const wrist = createBone(`wrist_${side}`, radius, 0, -0.14, 0);
    createBone(`carpal_a_${side}`, wrist, 0, -0.02, 0.01);
    createBone(`carpal_b_${side}`, wrist, 0, -0.02, -0.01);
    createBone(`tendon_flex_${side}`, ulna, 0, -0.08, 0.02);
    createBone(`tendon_ext_${side}`, ulna, 0, -0.08, -0.02);

    const fingerRoots: THREE.Bone[] = [];
    for (let f = 0; f < 5; f++) {
      const mc = createBone(
        `metacarpal_${side}_${f + 1}`,
        wrist,
        0,
        -0.04,
        -0.03 + f * 0.015
      );
      const prox = createBone(`phalanx_prox_${side}_${f + 1}`, mc, 0, -0.03, 0);
      const mid = createBone(`phalanx_mid_${side}_${f + 1}`, prox, 0, -0.025, 0);
      createBone(`phalanx_dist_${side}_${f + 1}`, mid, 0, -0.02, 0);
      fingerRoots.push(prox);
    }

    // Visual Arm Meshes
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.3, 10), shirtMat);
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const forearmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.28, 10), skinMat);
    forearmMesh.position.y = -0.14;
    forearmMesh.castShadow = true;
    elbow.add(forearmMesh);

    if (withWatch) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.035, 10), goldMat);
      watch.position.y = -0.25;
      elbow.add(watch);
    }

    const handMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.11), skinMat);
    handMesh.position.y = -0.05;
    wrist.add(handMesh);

    return { shoulder, elbow, wrist, fingerRoots };
  };

  const leftArmRig = buildArmChain('L', clavicleL, Boolean(opts.hasWatch));
  const rightArmRig = buildArmChain('R', clavicleR, false);

  let weaponBat: THREE.Group | undefined;
  let weaponPistol: THREE.Group | undefined;
  let weaponSmg: THREE.Group | undefined;
  let muzzleFlash: THREE.Mesh | undefined;

  if (opts.isTommy) {
    // Baseball Bat in Right Hand
    weaponBat = new THREE.Group();
    weaponBat.position.set(0, -0.06, 0.06);
    weaponBat.rotation.x = Math.PI / 2.2;
    const batStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.022, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
    );
    batStick.position.y = 0.36;
    weaponBat.add(batStick);
    weaponBat.visible = false;
    rightArmRig.wrist.add(weaponBat);

    // 9mm Pistol in Right Hand
    weaponPistol = new THREE.Group();
    weaponPistol.position.set(0, -0.06, 0.08);
    const pMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.85 });
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.28), pMetal);
    pSlide.position.set(0, 0.04, 0.08);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.13, 0.075), trimMatOrDark());
    pGrip.position.set(0, -0.04, 0);
    pGrip.rotation.x = -0.2;
    weaponPistol.add(pSlide, pGrip);
    weaponPistol.visible = false;
    rightArmRig.wrist.add(weaponPistol);

    // Vice SMG in Right Hand
    weaponSmg = new THREE.Group();
    weaponSmg.position.set(0, -0.06, 0.08);
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.38), pMetal);
    sBody.position.set(0, 0.04, 0.1);
    const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.055), pMetal);
    sMag.position.set(0, -0.09, 0.14);
    const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), pMetal);
    sBarrel.rotation.x = Math.PI / 2;
    sBarrel.position.set(0, 0.06, 0.34);
    weaponSmg.add(sBody, sMag, sBarrel);
    weaponSmg.visible = false;
    rightArmRig.wrist.add(weaponSmg);

    muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    muzzleFlash.position.set(0, -0.02, 0.45);
    muzzleFlash.visible = false;
    rightArmRig.wrist.add(muzzleFlash);
  }

  function trimMatOrDark() {
    return new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });
  }

  // 7 & 8. Left & Right Leg + Thigh + Knee + Shin + Ankle + Foot/Toes (29 bones each = 58)
  const buildLegChain = (side: 'L' | 'R') => {
    const sign = side === 'L' ? -1 : 1;
    const hip = createBone(`hip_${side}`, pelvisBone, sign * 0.16, -0.02, 0);
    const femurMid = createBone(`femur_mid_${side}`, hip, 0, -0.21, 0);
    const knee = createBone(`knee_${side}`, femurMid, 0, -0.21, 0);
    createBone(`patella_${side}`, knee, 0, 0, 0.06);
    const tibia = createBone(`tibia_${side}`, knee, 0, -0.19, 0);
    createBone(`fibula_${side}`, knee, sign * 0.02, -0.19, -0.01);
    const ankle = createBone(`ankle_${side}`, tibia, 0, -0.19, 0);
    createBone(`calcaneus_${side}`, ankle, 0, -0.04, -0.05);
    createBone(`talus_${side}`, ankle, 0, -0.02, 0);
    createBone(`navicular_${side}`, ankle, 0, -0.03, 0.04);

    for (let t = 0; t < 5; t++) {
      const mt = createBone(`metatarsal_${side}_${t + 1}`, ankle, -0.06 + t * 0.03, -0.05, 0.09);
      const tp = createBone(`toe_prox_${side}_${t + 1}`, mt, 0, 0, 0.05);
      const td = createBone(`toe_dist_${side}_${t + 1}`, tp, 0, 0, 0.04);
      if (t < 4) {
        createBone(`toe_tip_${side}_${t + 1}`, td, 0, 0, 0.02);
      }
    }

    // Visual Leg & Sneaker Meshes
    const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.112, 0.42, 10), pantsMat);
    thighMesh.position.y = -0.21;
    thighMesh.castShadow = true;
    hip.add(thighMesh);

    const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.092, 0.38, 10), pantsMat);
    shinMesh.position.y = -0.19;
    shinMesh.castShadow = true;
    knee.add(shinMesh);

    const shoeBody = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.33), sneakerMat);
    shoeBody.position.set(0, -0.03, 0.05);
    shoeBody.castShadow = true;
    ankle.add(shoeBody);

    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.35), soleMat);
    shoeSole.position.set(0, -0.08, 0.05);
    ankle.add(shoeSole);

    return { hip, knee, ankle };
  };

  const leftLegRig = buildLegChain('L');
  const rightLegRig = buildLegChain('R');

  // Assert exact 200-bone skeleton count in metadata
  return {
    group,
    bones,
    pelvisBone,
    spineBones,
    ribBones,
    headBone,
    leftShoulder: leftArmRig.shoulder,
    rightShoulder: rightArmRig.shoulder,
    leftElbow: leftArmRig.elbow,
    rightElbow: rightArmRig.elbow,
    leftFingers: leftArmRig.fingerRoots,
    rightFingers: rightArmRig.fingerRoots,
    leftHip: leftLegRig.hip,
    rightHip: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    leftAnkle: leftLegRig.ankle,
    rightAnkle: rightLegRig.ankle,
    rightWrist: rightArmRig.wrist,
    weaponBat,
    weaponPistol,
    weaponSmg,
    muzzleFlash,
  };
}

export function buildTommyVercettiModel(
  contactShadowTex: THREE.Texture,
  hawaiianShirtTex: THREE.Texture,
  skinDetailTex?: THREE.Texture
): HumanRig {
  return buildHumanRig({
    contactShadowTex,
    shirtTexture: hawaiianShirtTex,
    skinTexture: skinDetailTex,
    shirtColor: 0x06b6d4,
    pantsColor: 0x1d4ed8,
    skinColor: 0xd99e7c,
    hairColor: 0x18181b,
    shoeColor: 0xf8fafc,
    hasSunglasses: true,
    hasWatch: true,
    hasBeard: true,
    isTommy: true,
  });
}

export interface NpcPedestrian {
  rig: HumanRig;
  position: THREE.Vector3;
  angle: number;
  baseSpeed: number;
  walkPhase: number;
  turnTimer: number;
  scaredTimer: number;
  health: number;
  alive: boolean;
  knockedTimer: number;
  respawnTimer: number;
  intent: 'walk' | 'chat' | 'flee' | 'look';
  intentTimer: number;
  lookAngle: number;
}

export function buildNpcPedestrian(
  index: number,
  contactShadowTex: THREE.Texture,
  startX: number,
  startZ: number,
  skinDetailTex?: THREE.Texture
): NpcPedestrian {
  const shirtPalette = [0xf472b6, 0x22d3ee, 0xfbbf24, 0xa855f7, 0xfb7185, 0x34d399, 0xf8fafc];
  const pantsPalette = [0x1e293b, 0x334155, 0xf1f5f9, 0x3b0764, 0x78350f];
  const skinPalette = [0xd59672, 0xe8b496, 0xa66e4e, 0xc6865e];
  const hairPalette = [0x18181b, 0x451a03, 0x78350f, 0x27272a];

  const rig = buildHumanRig({
    contactShadowTex,
    skinTexture: skinDetailTex,
    shirtColor: shirtPalette[index % shirtPalette.length],
    pantsColor: pantsPalette[index % pantsPalette.length],
    skinColor: skinPalette[index % skinPalette.length],
    hairColor: hairPalette[index % hairPalette.length],
    shoeColor: index % 2 === 0 ? 0xf8fafc : 0x18181b,
    hasSunglasses: index % 3 === 0,
    hasBeard: index % 2 === 1,
  });

  rig.group.position.set(startX, 0, startZ);

  return {
    rig,
    position: new THREE.Vector3(startX, 0, startZ),
    angle: (index * 1.1) % (Math.PI * 2),
    baseSpeed: 2.3 + (index % 3) * 0.55,
    walkPhase: index * 1.4,
    turnTimer: 4 + (index % 5) * 1.6,
    scaredTimer: 0,
    health: 40,
    alive: true,
    knockedTimer: 0,
    respawnTimer: 0,
    intent: 'walk',
    intentTimer: 2 + (index % 4),
    lookAngle: 0,
  };
}

// Detailed 5-spoke alloy rim + grooved tire + ventilated brake disc + red caliper
function createRealisticWheel(radius = 0.42): THREE.Group {
  const wheelGroup = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x121418,
    roughness: 0.88,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.3,
    metalness: 0.4,
  });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.34, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Outer alloy barrel lip
  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, 0.35, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 })
  );
  rimBarrel.rotation.z = Math.PI / 2;
  wheelGroup.add(rimBarrel);

  // Brake rotor disc
  const brakeDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.24, 16),
    discMat
  );
  brakeDisc.rotation.z = Math.PI / 2;
  wheelGroup.add(brakeDisc);

  // Brake caliper
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.12), caliperMat);
  caliper.position.set(0, 0.12, -0.1);
  wheelGroup.add(caliper);

  // 5-Spoke Alloy Rim Star
  for (let s = 0; s < 5; s++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.36, radius * 1.16, 0.055), rimMat);
    spoke.rotation.x = (s * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.37, 10), rimMat);
  hubCap.rotation.z = Math.PI / 2;
  wheelGroup.add(hubCap);

  return wheelGroup;
}

// Sculpted Beveled Sports Coupe Chassis using ExtrudeGeometry
function createSportsBodyGeometry(): THREE.ExtrudeGeometry {
  const profile = new THREE.Shape();
  // Side profile in X (Z longitudinal: -2.25 rear to +2.25 front) & Y (height)
  profile.moveTo(-2.22, 0.35);
  profile.lineTo(2.18, 0.35); // lower underbody
  profile.lineTo(2.26, 0.52); // front splitter lip
  profile.lineTo(2.16, 0.74); // nose tip
  profile.lineTo(0.85, 0.94); // sloped wedge hood
  profile.lineTo(0.22, 1.44); // raked windshield
  profile.lineTo(-0.98, 1.44); // cabin roof
  profile.lineTo(-1.82, 1.02); // fastback rear glass
  profile.lineTo(-2.18, 1.04); // rear deck
  profile.lineTo(-2.28, 0.88); // tail fascia
  profile.closePath();

  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.98,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Center width along X and orient +Z forward
  geo.translate(0, 0, -0.99);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export interface VehicleConfig {
  id: string;
  nameAr: string;
  color: number;
  x: number;
  z: number;
  angle: number;
  maxSpeed: number;
  accel: number;
  handling: number;
  isPickup?: boolean;
  isTaxi?: boolean;
}

export function buildVehicleModel(
  cfg: VehicleConfig,
  contactShadowTex: THREE.Texture
): DrivableVehicle {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 5.8),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  group.add(shadow);

  // Suspension bodyPivot tilts subtly during throttle, brake, and turns
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const bodyPaint = new THREE.MeshPhysicalMaterial({
    color: cfg.color,
    roughness: 0.18,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.78,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.12,
    metalness: 0.96,
  });

  if (cfg.isPickup) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 4.5), trimMat);
    skirt.position.y = 0.44;
    bodyPivot.add(skirt);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 4.4), bodyPaint);
    hull.position.y = 0.78;
    hull.castShadow = true;
    bodyPivot.add(hull);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 1.65), glassMat);
    cabin.position.set(0, 1.32, 0.35);
    bodyPivot.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 1.55), bodyPaint);
    roof.position.set(0, 1.62, 0.35);
    bodyPivot.add(roof);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.18, 1.55), trimMat);
    bed.position.set(0, 1.08, -1.25);
    bodyPivot.add(bed);
  } else {
    // Sculpted beveled aerodynamic coupe chassis
    const bodyGeo = createSportsBodyGeometry();
    const chassis = new THREE.Mesh(bodyGeo, bodyPaint);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    bodyPivot.add(chassis);

    // Tinted Windshield + Side Windows + Rear Louvers
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.06, 0.86), glassMat);
    windshield.position.set(0, 1.24, 0.53);
    windshield.rotation.x = 0.64;
    bodyPivot.add(windshield);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.96), glassMat);
    rearGlass.position.set(0, 1.26, -1.36);
    rearGlass.rotation.x = -0.48;
    bodyPivot.add(rearGlass);

    const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.36, 1.34), glassMat);
    sideWindow.position.set(0, 1.24, -0.34);
    bodyPivot.add(sideWindow);

    // Interior Bucket Seats + Headrests + Glowing Gauge Cluster + Wipers
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b1d26, roughness: 0.72 });
    [-0.44, 0.44].forEach((sx) => {
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.14), seatMat);
      seatBack.position.set(sx, 0.94, -0.45);
      seatBack.rotation.x = -0.2;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.12), seatMat);
      headrest.position.set(sx, 1.2, -0.5);
      bodyPivot.add(seatBack, headrest);
    });

    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.35), trimMat);
    dash.position.set(0, 0.98, 0.38);
    bodyPivot.add(dash);

    const gauges = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.1, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.5 })
    );
    gauges.position.set(0.42, 1.04, 0.26);
    bodyPivot.add(gauges);

    const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 16), trimMat);
    steeringWheel.position.set(0.42, 1.08, 0.22);
    steeringWheel.rotation.x = 0.35;
    bodyPivot.add(steeringWheel);

    // Windshield wipers
    [-0.36, 0.36].forEach((wx) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.025, 0.03), trimMat);
      wiper.position.set(wx, 1.01, 0.72);
      wiper.rotation.z = 0.15;
      bodyPivot.add(wiper);
    });

    // Side Ferrari/Testarossa Intake Strakes
    [-1.06, 1.06].forEach((sx) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 1.1), trimMat);
      vent.position.set(sx, 0.68, -0.45);
      bodyPivot.add(vent);
    });

    if (cfg.isTaxi) {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.2, 0.28),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.1,
        })
      );
      taxiSign.position.set(0, 1.58, -0.25);
      bodyPivot.add(taxiSign);
    } else {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.07, 0.32), bodyPaint);
      wing.position.set(0, 1.24, -2.06);
      bodyPivot.add(wing);
      [-0.65, 0.65].forEach((px) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.18), trimMat);
        strut.position.set(px, 1.12, -2.04);
        bodyPivot.add(strut);
      });
    }
  }

  // Wheel Fender Flares + Side Skirts
  const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 3.6), trimMat);
  sideSkirt.position.set(0, 0.35, 0);
  bodyPivot.add(sideSkirt);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.2, 0.12), trimMat);
  grille.position.set(0, 0.56, 2.24);
  bodyPivot.add(grille);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.16, 0.22), chromeMat);
  frontBumper.position.set(0, 0.38, 2.28);
  bodyPivot.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.16, 0.22), chromeMat);
  rearBumper.position.set(0, 0.38, -2.28);
  bodyPivot.add(rearBumper);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.18, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
  );
  plate.position.set(0, 0.58, -2.31);
  bodyPivot.add(plate);

  [-0.62, -0.46, 0.46, 0.62].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.32, -2.32);
    bodyPivot.add(pipe);
  });

  // Headlights (+Z forward) + Volumetric Light Cones + Real SpotLight
  const headlights: THREE.Mesh[] = [];
  const headlightCones: THREE.Mesh[] = [];
  const coneGeo = new THREE.ConeGeometry(1.35, 9.5, 14, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 4.75);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.07,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  [-0.74, 0.74].forEach((hx) => {
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.9,
      roughness: 0.1,
    });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), hlMat);
    hl.position.set(hx, 0.68, 2.23);
    bodyPivot.add(hl);
    headlights.push(hl);

    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(hx, 0.62, 2.26);
    cone.rotation.x = 0.05;
    bodyPivot.add(cone);
    headlightCones.push(cone);
  });

  // Real Dynamic SpotLight attached to front fascia (activated in engine when player drives on hardware GL)
  const spotLight = new THREE.SpotLight(0xe0f2fe, 0, 44, Math.PI / 5, 0.45, 1.3);
  spotLight.position.set(0, 0.85, 2.25);
  spotLight.target.position.set(0, 0.1, 18);
  bodyPivot.add(spotLight);
  bodyPivot.add(spotLight.target);

  // Brake / Taillights (-Z rear)
  const brakeLights: THREE.Mesh[] = [];
  [-0.72, 0.72].forEach((tx) => {
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.08), tlMat);
    tl.position.set(tx, 0.74, -2.29);
    bodyPivot.add(tl);
    brakeLights.push(tl);
  });

  // Hinged 3D Driver (+X) & Passenger (-X) Doors with Window Frame, Mirror, and Chrome Handle
  const buildDoorPivot = (sideX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, 0.72, 0.44);
    const doorLen = 1.08;
    const outerSign = Math.sign(sideX);

    const skinPanel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.46, doorLen), bodyPaint);
    skinPanel.position.set(outerSign * 0.02, 0, -doorLen / 2);
    skinPanel.castShadow = true;

    const innerCard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, doorLen - 0.06), trimMat);
    innerCard.position.set(-outerSign * 0.02, 0, -doorLen / 2);

    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, doorLen - 0.14), glassMat);
    winGlass.position.set(0, 0.34, -doorLen / 2);

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, doorLen - 0.1), bodyPaint);
    topFrame.position.set(0, 0.49, -doorLen / 2);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.16), chromeMat);
    handle.position.set(outerSign * 0.065, 0.1, -doorLen + 0.18);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), bodyPaint);
    mirror.position.set(outerSign * 0.11, 0.28, -0.08);

    pivot.add(skinPanel, innerCard, winGlass, topFrame, handle, mirror);
    bodyPivot.add(pivot);
    return pivot;
  };

  const doorLeftPivot = buildDoorPivot(1.03);
  const doorRightPivot = buildDoorPivot(-1.03);

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const wheelCoords: [number, number, boolean][] = [
    [-1.0, 1.4, true],
    [1.0, 1.4, true],
    [-1.0, -1.4, false],
    [1.0, -1.4, false],
  ];

  wheelCoords.forEach(([wx, wz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.42, wz);
    const wheel = createRealisticWheel(0.42);
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (isFront) frontWheelPivots.push(pivot);
  });

  group.position.set(cfg.x, 0, cfg.z);
  group.rotation.y = cfg.angle;

  return {
    id: cfg.id,
    nameAr: cfg.nameAr,
    group,
    bodyPivot,
    wheels,
    frontWheelPivots,
    doorLeftPivot,
    doorRightPivot,
    doorLeftAngle: 0,
    doorRightAngle: 0,
    brakeLights,
    headlights,
    headlightCones,
    spotLight,
    position: new THREE.Vector3(cfg.x, 0, cfg.z),
    angle: cfg.angle,
    speed: 0,
    steerAngle: 0,
    maxSpeed: cfg.maxSpeed,
    accel: cfg.accel,
    handling: cfg.handling,
    halfWidth: 1.15,
    halfLength: 2.35,
  };
}

export function buildPoliceModel(
  contactShadowTex: THREE.Texture,
  enablePointLight: boolean
): PoliceUnit {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 5.8),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.54,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  group.add(shadow);

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.4,
    clearcoat: 0.95,
  });
  const navyPaint = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.95,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.82,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 4.44), navyPaint);
  hull.position.y = 0.74;
  hull.castShadow = true;
  bodyPivot.add(hull);

  const sideBand = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.45, 2.18), whitePaint);
  sideBand.position.set(0, 0.76, 0);
  bodyPivot.add(sideBand);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.55, 2.1), glassMat);
  cabin.position.set(0, 1.3, -0.15);
  cabin.castShadow = true;
  bodyPivot.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 1.95), whitePaint);
  roof.position.set(0, 1.59, -0.15);
  bodyPivot.add(roof);

  const pushBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.42, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.65 })
  );
  pushBar.position.set(0, 0.6, 2.29);
  bodyPivot.add(pushBar);

  const barBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.08, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 })
  );
  barBase.position.set(0, 1.67, -0.05);
  bodyPivot.add(barBase);

  const redBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.14, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  redBeacon.position.set(-0.34, 1.74, -0.05);
  bodyPivot.add(redBeacon);

  const blueBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.14, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  blueBeacon.position.set(0.34, 1.74, -0.05);
  bodyPivot.add(blueBeacon);

  let sirenLight: THREE.PointLight | null = null;
  if (enablePointLight) {
    sirenLight = new THREE.PointLight(0xef4444, 0, 20, 2);
    sirenLight.position.set(0, 2.1, 0);
    bodyPivot.add(sirenLight);
  }

  const wheels: THREE.Object3D[] = [];
  const wheelCoords: [number, number][] = [
    [-1.0, 1.38],
    [1.0, 1.38],
    [-1.0, -1.38],
    [1.0, -1.38],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wheel = createRealisticWheel(0.42);
    wheel.position.set(wx, 0.42, wz);
    group.add(wheel);
    wheels.push(wheel);
  });

  return {
    group,
    bodyPivot,
    wheels,
    redBeacon,
    blueBeacon,
    sirenLight,
    position: new THREE.Vector3(40, 0, 40),
    angle: 0,
    speed: 0,
    active: false,
    health: 100,
    maxHealth: 100,
    respawnCooldown: 0,
  };
}

export function buildCoinModel(contactShadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.72, 22),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.04;
  group.add(glowRing);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.35,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0x92400e,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.92,
  });

  const coinOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 22), goldMat);
  coinOuter.rotation.x = Math.PI / 2;
  coinOuter.position.y = 1.05;
  coinOuter.castShadow = true;
  group.add(coinOuter);

  const innerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.18, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.14,
      metalness: 0.95,
    })
  );
  innerCore.rotation.x = Math.PI / 2;
  innerCore.position.y = 1.05;
  group.add(innerCore);

  return group;
}

export function buildMedkitModel(contactShadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.35,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.1,
  });
  const crossMat = new THREE.MeshStandardMaterial({
    color: 0xf43f8e,
    emissive: 0xdb2777,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });

  const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 0.36), boxMat);
  caseMesh.position.y = 0.88;
  caseMesh.castShadow = true;
  group.add(caseMesh);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.4), crossMat);
  crossH.position.y = 0.88;
  group.add(crossH);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.4), crossMat);
  crossV.position.y = 0.88;
  group.add(crossV);

  return group;
}

export function buildMissionBeacon(colorHex: number): THREE.Group {
  const group = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 2.9, 32),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.4, 11, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 5.5;
  group.add(beam);

  const markerDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.85, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    })
  );
  markerDiamond.position.y = 2.6;
  group.add(markerDiamond);

  return group;
}

export interface GangEnemy {
  rig: HumanRig;
  position: THREE.Vector3;
  homeX: number;
  homeZ: number;
  angle: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  walkPhase: number;
  attackCooldown: number;
}

export function buildGangEnemyModel(
  index: number,
  contactShadowTex: THREE.Texture,
  startX: number,
  startZ: number
): GangEnemy {
  const rig = buildHumanRig({
    contactShadowTex,
    shirtColor: index % 2 === 0 ? 0x9333ea : 0xdb2777,
    pantsColor: 0x0f172a,
    skinColor: 0xc6865e,
    hairColor: 0x18181b,
    shoeColor: 0x18181b,
    hasSunglasses: true,
    hasBeard: true,
  });
  rig.group.position.set(startX, 0, startZ);

  return {
    rig,
    position: new THREE.Vector3(startX, 0, startZ),
    homeX: startX,
    homeZ: startZ,
    angle: (index * 1.3) % (Math.PI * 2),
    health: 60,
    maxHealth: 60,
    alive: true,
    respawnTimer: 0,
    walkPhase: index * 0.9,
    attackCooldown: 0,
  };
}

export interface PoliceChopper {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Mesh;
  searchBeam: THREE.Mesh;
  orbitAngle: number;
  active: boolean;
}

export function buildPoliceChopper(): PoliceChopper {
  const group = new THREE.Group();
  const navy = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.55, clearcoat: 0.9 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.08, transparent: true, opacity: 0.72 });

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 4.2), navy);
  cabin.castShadow = true;
  group.add(cabin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.4, 2.8), white);
  group.add(stripe);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 1.6), glass);
  cockpit.position.set(0, 0.1, 2.1);
  group.add(cockpit);

  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 4.6), navy);
  tailBoom.position.set(0, 0.25, -4.1);
  group.add(tailBoom);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.15, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 0.34), bladeMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 8.8), bladeMat);
  mainRotor.add(b1, b2);
  group.add(mainRotor);

  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.22), bladeMat);
  tailRotor.position.set(0.32, 0.35, -6.2);
  group.add(tailRotor);

  const searchBeam = new THREE.Mesh(
    new THREE.ConeGeometry(5.5, 25, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  searchBeam.position.set(0, -12.5, 1.2);
  group.add(searchBeam);

  group.visible = false;
  return {
    group,
    mainRotor,
    tailRotor,
    searchBeam,
    orbitAngle: 0,
    active: false,
  };
}

export interface SkyAirplane {
  group: THREE.Group;
  propeller: THREE.Group | null;
  strobeLeft: THREE.Mesh;
  strobeRight: THREE.Mesh;
  strobeTail: THREE.Mesh;
  kind: 'airliner' | 'seaplane';
  orbitRadiusX: number;
  orbitRadiusZ: number;
  centerX: number;
  centerZ: number;
  altitude: number;
  phase: number;
  speed: number;
}

export function buildAirplaneModel(
  kind: 'airliner' | 'seaplane',
  stripeColor = 0xf43f8e
): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: stripeColor,
    roughness: 0.22,
    metalness: 0.5,
    clearcoat: 0.9,
  });
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.24,
    metalness: 0.65,
    clearcoat: 0.8,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.04,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82,
  });

  if (kind === 'airliner') {
    // Fuselage (+Z forward)
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 14.5, 18), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    group.add(fuselage);

    const cheatLine = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.24, 13.6), stripeMat);
    cheatLine.position.y = 0.05;
    group.add(cheatLine);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.2, 18), hullMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 8.8;
    group.add(nose);

    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.5, 1.4), glassMat);
    cockpitGlass.position.set(0, 0.65, 7.6);
    cockpitGlass.rotation.x = 0.32;
    group.add(cockpitGlass);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.4, 16), hullMat);
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.z = -8.9;
    group.add(tailCone);

    // Swept Main Wings
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 2.7), wingMat);
      wing.position.set(side * 4.8, -0.15, -0.4);
      wing.rotation.y = side * -0.26;
      wing.rotation.z = side * 0.04;
      wing.castShadow = true;
      group.add(wing);

      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 2.4, 12), darkMetal);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(side * 3.6, -0.75, 0.5);
      group.add(engine);

      const intake = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 8, 16), wingMat);
      intake.position.set(side * 3.6, -0.75, 1.72);
      group.add(intake);
    });

    // Tail Vertical Fin & Horizontal Stabilizers
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 2.4), stripeMat);
    vFin.position.set(0, 1.8, -7.8);
    vFin.rotation.x = -0.28;
    group.add(vFin);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 1.4), wingMat);
    hStab.position.set(0, 0.35, -8.2);
    group.add(hStab);

    // Navigation Strobes
    const strobeLeft = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    strobeLeft.name = 'strobeLeft';
    strobeLeft.position.set(-8.8, 0.1, -1.5);

    const strobeRight = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    strobeRight.name = 'strobeRight';
    strobeRight.position.set(8.8, 0.1, -1.5);

    const strobeTail = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    strobeTail.name = 'strobeTail';
    strobeTail.position.set(0, 3.35, -8.3);

    group.add(strobeLeft, strobeRight, strobeTail);
  } else {
    // Vice Coastal Dodo Seaplane
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 6.4), hullMat);
    body.position.y = 0.6;
    body.castShadow = true;
    group.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 6.5), stripeMat);
    stripe.position.y = 0.55;
    group.add(stripe);

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.4, 12), darkMetal);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.6, 3.85);
    group.add(nose);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.62, 1.5), glassMat);
    windshield.position.set(0, 1.38, 1.2);
    windshield.rotation.x = 0.25;
    group.add(windshield);

    const topWing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 1.9), wingMat);
    topWing.position.set(0, 1.72, 0.5);
    topWing.castShadow = true;
    group.add(topWing);

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 1.3), stripeMat);
    vFin.position.set(0, 1.65, -2.85);
    group.add(vFin);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.9), wingMat);
    hStab.position.set(0, 0.85, -3.0);
    group.add(hStab);

    // Twin Twin-Pontoons / Seaplane Floats
    [-1.15, 1.15].forEach((fx) => {
      const floatHull = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.45, 5.2), hullMat);
      floatHull.position.set(fx, -0.55, 0.5);
      floatHull.castShadow = true;
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.12), darkMetal);
      strut.position.set(fx * 0.75, 0.0, 1.4);
      strut.rotation.z = fx > 0 ? -0.35 : 0.35;
      group.add(floatHull, strut);
    });

    const propGroup = new THREE.Group();
    propGroup.name = 'propeller';
    propGroup.position.set(0, 0.6, 4.6);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 0.06), darkMetal);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 0.06), darkMetal);
    propGroup.add(bladeA, bladeB);
    group.add(propGroup);

    const strobeLeft = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    strobeLeft.name = 'strobeLeft';
    strobeLeft.position.set(-5.65, 1.72, 0.5);

    const strobeRight = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    strobeRight.name = 'strobeRight';
    strobeRight.position.set(5.65, 1.72, 0.5);

    const strobeTail = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    strobeTail.name = 'strobeTail';
    strobeTail.position.set(0, 2.55, -2.9);

    group.add(strobeLeft, strobeRight, strobeTail);
  }

  return group;
}

export function buildHarborBoatModel(variant: 'yacht' | 'speedboat' | 'cargo'): THREE.Group {
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.06,
    transparent: true,
    opacity: 0.78,
  });

  if (variant === 'cargo') {
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 3.6, 32),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7, metalness: 0.25 })
    );
    hull.position.y = 0.8;
    hull.castShadow = true;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.4, 30),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    deck.position.y = 2.65;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(7.8, 5.4, 5.2), whiteMat);
    bridge.position.set(0, 5.2, -11);
    bridge.castShadow = true;
    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 0.4), glassMat);
    bridgeWin.position.set(0, 6.4, -8.3);
    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 3.0, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
    );
    funnel.position.set(0, 8.4, -12);
    group.add(hull, deck, bridge, bridgeWin, funnel);

    // Stacked containers on cargo deck
    const cColors = [0x0284c7, 0xe11d48, 0xd97706, 0x059669];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const cont = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.3, 6.2),
          new THREE.MeshStandardMaterial({ color: cColors[(r + c) % cColors.length], roughness: 0.55, metalness: 0.4 })
        );
        cont.position.set(-1.9 + c * 3.8, 3.9, -2.5 + r * 7.0);
        cont.castShadow = true;
        group.add(cont);
      }
    }
  } else if (variant === 'yacht') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.6, 15.5), whiteMat);
    hull.position.y = 0.5;
    hull.castShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.4, 4), whiteMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.55, 9.8);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.2, 13.8),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 })
    );
    deck.position.y = 1.35;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.6, 6.8), whiteMat);
    cabin.position.set(0, 2.2, -0.8);
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.68, 5.2), glassMat);
    win.position.set(0, 2.35, -0.4);
    const flybridge = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 3.4), whiteMat);
    flybridge.position.set(0, 3.4, -1.6);
    group.add(hull, bow, deck, cabin, win, flybridge);
  } else {
    // Sleek Vice Speedboat
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.85, 7.6),
      new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.16, clearcoat: 1.0 })
    );
    hull.position.y = 0.35;
    hull.castShadow = true;
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 6.6), whiteMat);
    topDeck.position.y = 0.82;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.9), glassMat);
    screen.position.set(0, 1.1, 0.9);
    screen.rotation.x = 0.45;
    group.add(hull, topDeck, screen);
  }

  return group;
}


