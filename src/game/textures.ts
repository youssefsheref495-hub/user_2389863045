import * as THREE from 'three';

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  awningColor: number;
  trimColor: number;
  neonColor: number;
}

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  sandGround: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  lighthouseStripes: THREE.CanvasTexture;
  containerMetal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  hawaiianShirt: THREE.CanvasTexture;
  marbleFloor: THREE.CanvasTexture;
  checkerFloor: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  skinDetail: THREE.CanvasTexture;
  facades: FacadeTextureSet[];
  skyDay: THREE.CanvasTexture;
  skySunset: THREE.CanvasTexture;
  skyNight: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function makeSkyTexture(stops: [number, string][], stars = false, sunGlow = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  stops.forEach(([pos, col]) => grad.addColorStop(pos, col));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (sunGlow) {
    // Muted dusky Vice horizon sun band (low background glare)
    const sg = ctx.createRadialGradient(256, 368, 8, 256, 368, 155);
    sg.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    sg.addColorStop(0.4, 'rgba(190, 24, 93, 0.22)');
    sg.addColorStop(1, 'rgba(190, 24, 93, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 190, 512, 322);
  }

  if (stars) {
    for (let i = 0; i < 280; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 270;
      const r = 0.6 + Math.random() * 1.2;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 22; i++) {
      const cx = Math.random() * 512;
      const cy = 110 + Math.random() * 150;
      const rx = 38 + Math.random() * 68;
      const ry = 7 + Math.random() * 12;
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      cg.addColorStop(0, sunGlow ? 'rgba(253, 186, 116, 0.25)' : 'rgba(255,255,255,0.22)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cg;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const allTextures: THREE.Texture[] = [];

  // 1. Ultra-Detail 1024x1024 Asphalt + Aggregate Bump Map
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 1024;
  asphaltCanvas.height = 1024;
  const actx = asphaltCanvas.getContext('2d')!;

  const asphaltBumpCanvas = document.createElement('canvas');
  asphaltBumpCanvas.width = 1024;
  asphaltBumpCanvas.height = 1024;
  const abctx = asphaltBumpCanvas.getContext('2d')!;

  actx.fillStyle = '#1e222b';
  actx.fillRect(0, 0, 1024, 1024);
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 1024, 1024);

  // Subtle tire-wear wheel tracks
  actx.fillStyle = 'rgba(12, 15, 22, 0.35)';
  actx.fillRect(140, 0, 95, 1024);
  actx.fillRect(340, 0, 95, 1024);
  actx.fillRect(590, 0, 95, 1024);
  actx.fillRect(790, 0, 95, 1024);

  for (let i = 0; i < 28000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 22 + Math.floor(Math.random() * 34);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, 2, 2);

    const bv = 86 + Math.floor(Math.random() * 88);
    abctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abctx.fillRect(x, y, 2, 2);
  }
  // Micro asphalt tar cracks
  actx.strokeStyle = 'rgba(8, 10, 14, 0.5)';
  actx.lineWidth = 1.5;
  for (let c = 0; c < 18; c++) {
    let cx = Math.random() * 1024;
    let cy = Math.random() * 1024;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 44;
      cy += Math.random() * 36;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }
  actx.fillStyle = '#e2e8f0';
  actx.fillRect(34, 0, 14, 1024);
  actx.fillRect(976, 0, 14, 1024);
  actx.fillStyle = '#fbbf24';
  for (let y = 24; y < 1024; y += 128) {
    actx.fillRect(494, y, 12, 68);
    actx.fillRect(518, y, 12, 68);
  }
  const asphalt = configureTexture(asphaltCanvas, maxAnisotropy, true, 1, 1);
  const asphaltBump = configureTexture(asphaltBumpCanvas, maxAnisotropy, false, 1, 1);
  allTextures.push(asphalt, asphaltBump);

  // 2. Vice City Coral-Stone Sidewalk Pavers + Bump Map
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 512;
  sideCanvas.height = 512;
  const sctx = sideCanvas.getContext('2d')!;
  const sideBumpCanvas = document.createElement('canvas');
  sideBumpCanvas.width = 512;
  sideBumpCanvas.height = 512;
  const sbctx = sideBumpCanvas.getContext('2d')!;

  sctx.fillStyle = '#9b8d7e';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#404040';
  sbctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 17; col++) {
      const x = col * 32 + offset;
      const tone = 186 + ((row * 7 + col * 13) % 24);
      sctx.fillStyle = `rgb(${tone}, ${tone - 12}, ${tone - 22})`;
      sctx.fillRect(x + 1.5, y + 1.5, 29, 29);

      const bt = 205 + ((row * 5 + col * 11) % 30);
      sbctx.fillStyle = `rgb(${bt}, ${bt}, ${bt})`;
      sbctx.fillRect(x + 1.5, y + 1.5, 29, 29);
    }
  }
  const sidewalk = configureTexture(sideCanvas, maxAnisotropy, true, 26, 26);
  const sidewalkBump = configureTexture(sideBumpCanvas, maxAnisotropy, false, 26, 26);
  allTextures.push(sidewalk, sidewalkBump);

  // 3. Crosswalk Zebra
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 256;
  cwCanvas.height = 128;
  const cwctx = cwCanvas.getContext('2d')!;
  cwctx.clearRect(0, 0, 256, 128);
  cwctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  for (let x = 14; x < 242; x += 34) {
    cwctx.fillRect(x, 12, 18, 104);
  }
  const crosswalk = configureTexture(cwCanvas, maxAnisotropy, true, 1, 1);
  crosswalk.wrapS = THREE.ClampToEdgeWrapping;
  crosswalk.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(crosswalk);

  // 4. Golden Tropical Beach Sand + Wave Ripple Bump Map
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 512;
  sandCanvas.height = 512;
  const dctx = sandCanvas.getContext('2d')!;
  const sandBumpCanvas = document.createElement('canvas');
  sandBumpCanvas.width = 512;
  sandBumpCanvas.height = 512;
  const dbctx = sandBumpCanvas.getContext('2d')!;

  dctx.fillStyle = '#dec08e';
  dctx.fillRect(0, 0, 512, 512);
  dbctx.fillStyle = '#808080';
  dbctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 8) {
    const shade = 128 + Math.round(Math.sin((y / 512) * Math.PI * 16) * 28);
    dbctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    dbctx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 6500; i++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    dctx.fillStyle = Math.random() > 0.5 ? '#edd2a4' : '#c5a26d';
    dctx.globalAlpha = 0.28;
    dctx.fillRect(sx, sy, 5, 2);

    const bv = 100 + Math.floor(Math.random() * 60);
    dbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    dbctx.globalAlpha = 0.35;
    dbctx.fillRect(sx, sy, 3, 2);
  }
  dctx.globalAlpha = 1;
  dbctx.globalAlpha = 1;
  const sandGround = configureTexture(sandCanvas, maxAnisotropy, true, 36, 36);
  const sandBump = configureTexture(sandBumpCanvas, maxAnisotropy, false, 36, 36);
  allTextures.push(sandGround, sandBump);

  // 5. Realistic Ocean / River Water + Procedural Tangent Normal Map
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 512;
  waterCanvas.height = 512;
  const wctx = waterCanvas.getContext('2d')!;
  const grad = wctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#075985');
  grad.addColorStop(0.5, '#0369a1');
  grad.addColorStop(1, '#0c4a6e');
  wctx.fillStyle = grad;
  wctx.fillRect(0, 0, 512, 512);
  wctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
  wctx.lineWidth = 2;
  for (let y = 10; y < 512; y += 20) {
    wctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const wy = y + Math.sin(x * 0.06 + y) * 4.2;
      if (x === 0) wctx.moveTo(x, wy);
      else wctx.lineTo(x, wy);
    }
    wctx.stroke();
  }
  const water = configureTexture(waterCanvas, maxAnisotropy, true, 16, 16);

  // Procedural Tileable Water Normal Map (256x256 RGB)
  const wnCanvas = document.createElement('canvas');
  wnCanvas.width = 256;
  wnCanvas.height = 256;
  const wnCtx = wnCanvas.getContext('2d')!;
  const wnImg = wnCtx.createImageData(256, 256);
  const d = wnImg.data;
  for (let py = 0; py < 256; py++) {
    for (let px = 0; px < 256; px++) {
      const u = (px / 256) * Math.PI * 2;
      const v = (py / 256) * Math.PI * 2;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.38 +
        Math.cos(u * 7 - v * 5) * 0.24 +
        Math.cos(u * 12 + v * 9) * 0.14;
      const dy =
        Math.sin(v * 5 + u * 3) * 0.38 +
        Math.sin(v * 8 - u * 4) * 0.24 +
        Math.sin(v * 11 + u * 6) * 0.14;
      const len = Math.hypot(dx, dy, 1.0);
      const i = (py * 256 + px) * 4;
      d[i] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  wnCtx.putImageData(wnImg, 0, 0);
  const waterNormal = configureTexture(wnCanvas, maxAnisotropy, false, 18, 18);
  allTextures.push(water, waterNormal);

  // 5b. Pier Timber Planks, Red/White Lighthouse Bands & Shipping Container Ribs
  const plankCanvas = document.createElement('canvas');
  plankCanvas.width = 256;
  plankCanvas.height = 256;
  const pctx = plankCanvas.getContext('2d')!;
  pctx.fillStyle = '#6b4226';
  pctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    const shade = (y / 24) % 2 === 0 ? '#7c4d2b' : '#5e381f';
    pctx.fillStyle = shade;
    pctx.fillRect(0, y + 1, 256, 22);
    pctx.fillStyle = '#331c0d';
    pctx.fillRect(0, y, 256, 2);
  }
  const woodPlanks = configureTexture(plankCanvas, maxAnisotropy, true, 2, 6);

  const lhCanvas = document.createElement('canvas');
  lhCanvas.width = 256;
  lhCanvas.height = 512;
  const lctx = lhCanvas.getContext('2d')!;
  for (let band = 0; band < 6; band++) {
    lctx.fillStyle = band % 2 === 0 ? '#dc2626' : '#f1f5f9';
    lctx.fillRect(0, band * (512 / 6), 256, 512 / 6 + 1);
  }
  lctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  for (let i = 0; i < 600; i++) {
    lctx.fillRect(Math.random() * 256, Math.random() * 512, 3, 2);
  }
  const lighthouseStripes = configureTexture(lhCanvas, maxAnisotropy, true, 1, 1);

  const contCanvas = document.createElement('canvas');
  contCanvas.width = 256;
  contCanvas.height = 256;
  const ctctx = contCanvas.getContext('2d')!;
  ctctx.fillStyle = '#ffffff';
  ctctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctctx.fillStyle = '#cbd5e1';
    ctctx.fillRect(x, 0, 7, 256);
    ctctx.fillStyle = '#64748b';
    ctctx.fillRect(x + 7, 0, 3, 256);
  }
  const containerMetal = configureTexture(contCanvas, maxAnisotropy, true, 3, 1);
  allTextures.push(woodPlanks, lighthouseStripes, containerMetal);

  // 6. Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shctx = shadowCanvas.getContext('2d')!;
  const rGrad = shctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  rGrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  rGrad.addColorStop(0.62, 'rgba(0, 0, 0, 0.32)');
  rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shctx.fillStyle = rGrad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  allTextures.push(contactShadow);

  // 7. Iconic Vice City Hawaiian Palm Shirt Texture for Player
  const shirtCanvas = document.createElement('canvas');
  shirtCanvas.width = 256;
  shirtCanvas.height = 256;
  const hctx = shirtCanvas.getContext('2d')!;
  hctx.fillStyle = '#0891b2'; // Vibrant Vice teal
  hctx.fillRect(0, 0, 256, 256);
  // Subtle tropical floral/palm shapes
  const leafColors = ['#0f766e', '#67e8f9', '#f472b6', '#fde047'];
  for (let i = 0; i < 42; i++) {
    hctx.fillStyle = leafColors[i % leafColors.length];
    hctx.globalAlpha = i % 4 === 2 ? 0.55 : 0.72;
    const lx = (i * 59) % 256;
    const ly = (i * 83) % 256;
    hctx.beginPath();
    hctx.ellipse(lx, ly, 14, 5, (i * 0.8) % Math.PI, 0, Math.PI * 2);
    hctx.fill();
  }
  hctx.globalAlpha = 1;
  const hawaiianShirt = configureTexture(shirtCanvas, maxAnisotropy, true, 1, 1);
  allTextures.push(hawaiianShirt);

  // 7b. Interior Textures (Marble Floor, Checker Diner Floor, Hardwood Floor, Realistic Skin)
  const marbleCanvas = document.createElement('canvas');
  marbleCanvas.width = 256;
  marbleCanvas.height = 256;
  const mctx = marbleCanvas.getContext('2d')!;
  mctx.fillStyle = '#f1f5f9';
  mctx.fillRect(0, 0, 256, 256);
  mctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  mctx.lineWidth = 2;
  for (let g = 0; g < 256; g += 64) {
    mctx.strokeRect(g, 0, 64, 256);
    mctx.strokeRect(0, g, 256, 64);
  }
  for (let v = 0; v < 24; v++) {
    mctx.strokeStyle = 'rgba(100, 116, 139, 0.2)';
    mctx.beginPath();
    mctx.moveTo(Math.random() * 256, Math.random() * 256);
    mctx.lineTo(Math.random() * 256, Math.random() * 256);
    mctx.stroke();
  }
  const marbleFloor = configureTexture(marbleCanvas, maxAnisotropy, true, 3, 3);
  allTextures.push(marbleFloor);

  const checkerCanvas = document.createElement('canvas');
  checkerCanvas.width = 256;
  checkerCanvas.height = 256;
  const cctx = checkerCanvas.getContext('2d')!;
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 8; col++) {
      cctx.fillStyle = (r + col) % 2 === 0 ? '#f8fafc' : '#1e293b';
      cctx.fillRect(col * 32, r * 32, 32, 32);
    }
  }
  const checkerFloor = configureTexture(checkerCanvas, maxAnisotropy, true, 2, 2);
  allTextures.push(checkerFloor);

  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wdctx = woodCanvas.getContext('2d')!;
  wdctx.fillStyle = '#78350f';
  wdctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wdctx.fillStyle = y % 64 === 0 ? '#92400e' : '#7c2d12';
    wdctx.fillRect(0, y + 1, 256, 30);
    wdctx.fillStyle = 'rgba(40, 15, 5, 0.35)';
    wdctx.fillRect(0, y, 256, 2);
  }
  const woodFloor = configureTexture(woodCanvas, maxAnisotropy, true, 2, 2);
  allTextures.push(woodFloor);

  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = 128;
  skinCanvas.height = 128;
  const skctx = skinCanvas.getContext('2d')!;
  skctx.fillStyle = '#ffffff';
  skctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    skctx.fillStyle = i % 2 === 0 ? 'rgba(180, 120, 95, 0.08)' : 'rgba(255, 235, 225, 0.08)';
    skctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const skinDetail = configureTexture(skinCanvas, maxAnisotropy, true, 1, 1);
  allTextures.push(skinDetail);

  // 8. Vice City Art-Deco Pastel + Neon Architectural Facades
  const palettes = [
    {
      wall: '#fce7f3', // Pastel Vice Pink
      trim: '#f9a8d4',
      frame: '#4a1d42',
      glass: '#1e1b4b',
      awningHex: 0x06b6d4,
      trimHex: 0xf472b6,
      neonHex: 0xf43f8e,
    },
    {
      wall: '#ccfbf1', // Pastel Miami Mint/Teal
      trim: '#5eead4',
      frame: '#134e4a',
      glass: '#0f172a',
      awningHex: 0xf43f8e,
      trimHex: 0x2dd4bf,
      neonHex: 0x22d3ee,
    },
    {
      wall: '#fef3c7', // Art-Deco Cream & Sun Gold
      trim: '#fcd34d',
      frame: '#78350f',
      glass: '#1e293b',
      awningHex: 0x8b5cf6,
      trimHex: 0xfbbf24,
      neonHex: 0xfbbf24,
    },
    {
      wall: '#ede9fe', // Sunset Lavender Art Deco
      trim: '#c4b5fd',
      frame: '#3b0764',
      glass: '#1e1b4b',
      awningHex: 0xec4899,
      trimHex: 0xa78bfa,
      neonHex: 0xa855f7,
    },
  ];

  const facades: FacadeTextureSet[] = palettes.map((pal) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d')!;

    const ec = document.createElement('canvas');
    ec.width = 512;
    ec.height = 1024;
    const ectx = ec.getContext('2d')!;

    const bc = document.createElement('canvas');
    bc.width = 512;
    bc.height = 1024;
    const bctx = bc.getContext('2d')!;

    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, 0, 512, 1024);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 1024);

    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, 512, 1024);

    // Art-Deco vertical racing stripes down center
    ctx.fillStyle = pal.trim;
    ctx.fillRect(244, 0, 8, 840);
    ctx.fillRect(260, 0, 8, 840);
    ectx.fillStyle = '#' + pal.neonHex.toString(16).padStart(6, '0');
    ectx.fillRect(253, 24, 6, 800);

    const floors = 6;
    const floorH = 1024 / floors;

    for (let f = 0; f < floors; f++) {
      const y = f * floorH;
      ctx.fillStyle = pal.trim;
      ctx.fillRect(0, y + floorH - 12, 512, 12);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(0, y + floorH - 12, 512, 12);

      if (f === floors - 1) {
        // Ground-floor Neon Club / Cafe Shopfront
        ctx.fillStyle = pal.frame;
        ctx.fillRect(0, y, 512, floorH);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(14, y + 12, 484, 18);

        for (const sx of [34, 276]) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(sx, y + 40, 202, floorH - 46);
          ctx.fillStyle = 'rgba(34, 211, 238, 0.5)';
          ctx.fillRect(sx + 8, y + 48, 186, floorH - 60);

          ectx.fillStyle = sx === 34 ? '#22d3ee' : '#f472b6';
          ectx.fillRect(sx + 8, y + 48, 186, floorH - 60);

          bctx.fillStyle = '#303030';
          bctx.fillRect(sx, y + 40, 202, floorH - 46);
        }
      } else {
        for (let col = 0; col < 3; col++) {
          const wx = 44 + col * 154;
          const wy = y + 32;
          const ww = 116;
          const wh = 96;

          ctx.fillStyle = pal.trim;
          ctx.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
          bctx.fillStyle = '#d4d4d4';
          bctx.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);

          ctx.fillStyle = pal.frame;
          ctx.fillRect(wx, wy, ww, wh);
          bctx.fillStyle = '#383838';
          bctx.fillRect(wx, wy, ww, wh);

          const isLit = Math.random() > 0.55;
          const wGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          if (isLit) {
            wGrad.addColorStop(0, '#fef08a');
            wGrad.addColorStop(1, '#f472b6');
          } else {
            wGrad.addColorStop(0, '#312e81');
            wGrad.addColorStop(0.5, pal.glass);
            wGrad.addColorStop(1, '#090d16');
          }
          ctx.fillStyle = wGrad;
          ctx.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);

          if (isLit) {
            ectx.fillStyle = col % 2 === 0 ? '#f472b6' : '#fde047';
            ectx.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
          }
        }
      }
    }

    const map = configureTexture(c, maxAnisotropy, true, 1, 1);
    const emissiveMap = configureTexture(ec, maxAnisotropy, true, 1, 1);
    const bumpMap = configureTexture(bc, maxAnisotropy, false, 1, 1);
    allTextures.push(map, emissiveMap, bumpMap);

    return {
      map,
      emissiveMap,
      bumpMap,
      awningColor: pal.awningHex,
      trimColor: pal.trimHex,
      neonColor: pal.neonHex,
    };
  });

  // 9. Moody, Dimmed Vice City Tropical Skies (lower background brightness)
  const skyDay = makeSkyTexture([
    [0, '#0c4a6e'],
    [0.45, '#0369a1'],
    [0.78, '#38bdf8'],
    [1, '#7dd3fc'],
  ]);
  const skySunset = makeSkyTexture(
    [
      [0, '#120624'],
      [0.34, '#3b0e3c'],
      [0.66, '#701a4e'],
      [0.86, '#9a3412'],
      [1, '#b45309'],
    ],
    false,
    true
  );
  const skyNight = makeSkyTexture(
    [
      [0, '#04020d'],
      [0.45, '#0f0b29'],
      [0.82, '#281052'],
      [1, '#581c59'],
    ],
    true
  );
  allTextures.push(skyDay, skySunset, skyNight);

  return {
    asphalt,
    asphaltBump,
    sidewalk,
    sidewalkBump,
    sandGround,
    sandBump,
    water,
    waterNormal,
    woodPlanks,
    lighthouseStripes,
    containerMetal,
    contactShadow,
    crosswalk,
    hawaiianShirt,
    marbleFloor,
    checkerFloor,
    woodFloor,
    skinDetail,
    facades,
    skyDay,
    skySunset,
    skyNight,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
