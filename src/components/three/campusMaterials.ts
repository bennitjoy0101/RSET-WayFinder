import * as THREE from 'three';

export interface CampusMaterialPalette {
  stuccoCream: THREE.MeshStandardMaterial;
  stuccoWarm: THREE.MeshStandardMaterial;
  windowFrameTaupe: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshPhysicalMaterial;
  skylightBlue: THREE.MeshPhysicalMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  terracottaRidge: THREE.MeshStandardMaterial;
  soffitCream: THREE.MeshStandardMaterial;
  gableVentDark: THREE.MeshStandardMaterial;
  keWall: THREE.MeshStandardMaterial;
  keRoofGreen: THREE.MeshStandardMaterial;
  mbaWall: THREE.MeshStandardMaterial;
  plinthStone: THREE.MeshStandardMaterial;
  brickPaver: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  roadStripe: THREE.MeshStandardMaterial;
  grassTurf: THREE.MeshStandardMaterial;
  grassField: THREE.MeshStandardMaterial;
  waterSurface: THREE.MeshPhysicalMaterial;
  soilEdge: THREE.MeshStandardMaterial;
  busYellow: THREE.MeshStandardMaterial;
  darkChassis: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  sandPitch: THREE.MeshStandardMaterial;
  lobbyDark: THREE.MeshStandardMaterial;
  lobbyGlow: THREE.MeshStandardMaterial;
  terracottaWall: THREE.MeshStandardMaterial;
  teakTimber: THREE.MeshStandardMaterial;
  bronzeBell: THREE.MeshStandardMaterial;
  crestMaroon: THREE.MeshStandardMaterial;
  gateCrest: THREE.MeshStandardMaterial;
  diamondPaver: THREE.MeshStandardMaterial;
  chayaSign: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createTerracottaTileTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b44339';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, '#c25146');
    grad.addColorStop(0.75, '#ad3f35');
    grad.addColorStop(1, '#842d26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, 16);

    for (let col = 0; col < 16; col++) {
      const x = col * 16;
      const v = ((row * 7 + col * 13) % 11) - 5;
      ctx.fillStyle = `rgba(${v > 0 ? 255 : 40}, ${v > 0 ? 190 : 10}, ${v > 0 ? 160 : 10}, ${Math.abs(v) * 0.015})`;
      ctx.fillRect(x, y, 15, 15);
      ctx.fillStyle = 'rgba(70, 20, 15, 0.22)';
      ctx.fillRect(x + 14, y, 2, 16);
      ctx.fillStyle = 'rgba(245, 160, 130, 0.14)';
      ctx.fillRect(x + 2, y + 1, 2, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createBrickPaverTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#bc6f5a';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col <= 8; col++) {
      const x = col * 32 + offset;
      const y = row * 16;
      const n = ((row * 17 + col * 29) % 9) - 4;
      ctx.fillStyle = `rgb(${Math.min(220, Math.max(150, 188 + n * 3))},${Math.min(
        140,
        Math.max(90, 108 + n * 2)
      )},${Math.min(120, Math.max(70, 88 + n * 2))})`;
      ctx.fillRect(x + 1, y + 1, 30, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createStripedTurfTexture(
  anisotropy: number,
  c1: string,
  c2: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = c2;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(i * 32, 0, 32, 256);
  }
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(20,50,15,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createGateCrestTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7b2528';
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#efe5d0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d9b45a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ede3cf';
  ctx.beginPath();
  ctx.arc(128, 128, 66, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7b2528';
  ctx.beginPath();
  ctx.arc(128, 128, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d9b45a';
  ctx.fillRect(102, 118, 52, 22);
  ctx.fillStyle = '#efe5d0';
  ctx.fillRect(125, 102, 6, 52);

  ctx.fillStyle = '#f5ecd8';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const title = 'RAJAGIRI VIDYA PEETHAM';
  for (let i = 0; i < title.length; i++) {
    const angle = -Math.PI * 0.85 + (i / (title.length - 1)) * Math.PI * 1.7;
    ctx.save();
    ctx.translate(128 + Math.cos(angle) * 93, 128 + Math.sin(angle) * 93);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(title[i], 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createDiamondPaverTexture(anisotropy: number, isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isDark ? '#3a4048' : '#666e78';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = isDark ? '#58606b' : '#9ea5ae';
  ctx.lineWidth = 4;
  for (let x = -256; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 256, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createChayaSignTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3b261c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#d9b45a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#f5ecd8';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHAYA PEDDIKA', 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createCampusMaterialPalette(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  isDark = true
): CampusMaterialPalette {
  const aniso = Math.min(8, Math.max(1, renderer.capabilities.getMaxAnisotropy()));

  const tileTex = createTerracottaTileTexture(aniso);
  const brickTex = createBrickPaverTexture(aniso);
  const turfTex = createStripedTurfTexture(
    aniso,
    isDark ? '#3a6644' : '#85bc6d',
    isDark ? '#355e3f' : '#7eb466'
  );
  const fieldTex = createStripedTurfTexture(
    aniso,
    isDark ? '#42744d' : '#96ca7a',
    isDark ? '#3c6b46' : '#8cc170'
  );
  const crestTex = createGateCrestTexture(aniso);
  const diamondTex = createDiamondPaverTexture(aniso, isDark);
  const chayaTex = createChayaSignTexture(aniso);

  const textures: THREE.Texture[] = [
    tileTex,
    brickTex,
    turfTex,
    fieldTex,
    crestTex,
    diamondTex,
    chayaTex,
  ];

  const stuccoCream = new THREE.MeshStandardMaterial({
    color: 0xf2ede0,
    roughness: 0.85,
    metalness: 0.02,
  });
  const stuccoWarm = new THREE.MeshStandardMaterial({
    color: 0xe6decb,
    roughness: 0.86,
    metalness: 0.02,
  });
  const windowFrameTaupe = new THREE.MeshStandardMaterial({
    color: 0xbcb09e,
    roughness: 0.82,
    metalness: 0.04,
  });
  const windowGlass = new THREE.MeshPhysicalMaterial({
    color: isDark ? 0x3b4d5c : 0x26313a,
    roughness: 0.16,
    metalness: 0.3,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    emissive: isDark ? new THREE.Color(0x2d2416) : new THREE.Color(0x000000),
    emissiveIntensity: isDark ? 0.55 : 0,
  });
  const skylightBlue = new THREE.MeshPhysicalMaterial({
    color: 0x4b87c8,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.28,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 0.92,
  });
  const terracottaRoof = new THREE.MeshStandardMaterial({
    map: tileTex,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
  });
  const terracottaRidge = new THREE.MeshStandardMaterial({
    color: 0xc25549,
    roughness: 0.65,
    metalness: 0.05,
  });
  const soffitCream = new THREE.MeshStandardMaterial({
    color: 0xe8dfd0,
    roughness: 0.88,
    metalness: 0.02,
  });
  const gableVentDark = new THREE.MeshStandardMaterial({
    color: 0x2e241b,
    roughness: 0.9,
    metalness: 0.05,
  });
  const keWall = new THREE.MeshStandardMaterial({
    color: 0xe4e8ec,
    roughness: 0.78,
    metalness: 0.05,
  });
  const keRoofGreen = new THREE.MeshStandardMaterial({
    color: 0x57a678,
    roughness: 0.74,
    metalness: 0.04,
  });
  const mbaWall = new THREE.MeshStandardMaterial({
    color: 0xe9cfc3,
    roughness: 0.82,
    metalness: 0.03,
  });
  const plinthStone = new THREE.MeshStandardMaterial({
    color: 0x9c9489,
    roughness: 0.9,
    metalness: 0.02,
  });
  const brickPaver = new THREE.MeshStandardMaterial({
    map: brickTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
  });
  const asphaltRoad = new THREE.MeshStandardMaterial({
    color: isDark ? 0x343a43 : 0x5a626d,
    roughness: 0.92,
    metalness: 0.02,
  });
  const roadStripe = new THREE.MeshStandardMaterial({
    color: 0xf4f4f0,
    roughness: 0.7,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const grassTurf = new THREE.MeshStandardMaterial({
    map: turfTex,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0,
  });
  const grassField = new THREE.MeshStandardMaterial({
    map: fieldTex,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
  });
  const waterSurface = new THREE.MeshPhysicalMaterial({
    color: isDark ? 0x265472 : 0x55a8cf,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const soilEdge = new THREE.MeshStandardMaterial({
    color: isDark ? 0x45372c : 0x7c6248,
    roughness: 0.95,
    metalness: 0,
  });
  const busYellow = new THREE.MeshStandardMaterial({
    color: 0xf0be2b,
    roughness: 0.35,
    metalness: 0.25,
  });
  const darkChassis = new THREE.MeshStandardMaterial({
    color: 0x25282c,
    roughness: 0.7,
    metalness: 0.2,
  });
  const whiteTrim = new THREE.MeshStandardMaterial({
    color: 0xf8f6f0,
    roughness: 0.65,
    metalness: 0.05,
  });
  const sandPitch = new THREE.MeshStandardMaterial({
    color: 0xd9c68d,
    roughness: 0.95,
    metalness: 0,
  });
  const lobbyDark = new THREE.MeshStandardMaterial({
    color: 0x26201e,
    roughness: 0.85,
    metalness: 0.08,
  });
  const lobbyGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: new THREE.Color(0xffc668),
    emissiveIntensity: isDark ? 1.15 : 0.35,
    roughness: 0.6,
  });
  const terracottaWall = new THREE.MeshStandardMaterial({
    color: 0xc28a72,
    roughness: 0.84,
    metalness: 0.02,
  });
  const teakTimber = new THREE.MeshStandardMaterial({
    color: 0x3b261c,
    roughness: 0.72,
    metalness: 0.06,
  });
  const bronzeBell = new THREE.MeshStandardMaterial({
    color: 0x6f553b,
    roughness: 0.34,
    metalness: 0.68,
  });
  const crestMaroon = new THREE.MeshStandardMaterial({
    color: 0x7b2528,
    roughness: 0.65,
    metalness: 0.08,
  });
  const gateCrest = new THREE.MeshStandardMaterial({
    map: crestTex,
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0.05,
  });
  const diamondPaver = new THREE.MeshStandardMaterial({
    map: diamondTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const chayaSign = new THREE.MeshStandardMaterial({
    map: chayaTex,
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.04,
  });

  const allMaterials: THREE.Material[] = [
    stuccoCream,
    stuccoWarm,
    windowFrameTaupe,
    windowGlass,
    skylightBlue,
    terracottaRoof,
    terracottaRidge,
    soffitCream,
    gableVentDark,
    keWall,
    keRoofGreen,
    mbaWall,
    plinthStone,
    brickPaver,
    asphaltRoad,
    roadStripe,
    grassTurf,
    grassField,
    waterSurface,
    soilEdge,
    busYellow,
    darkChassis,
    whiteTrim,
    sandPitch,
    lobbyDark,
    lobbyGlow,
    terracottaWall,
    teakTimber,
    bronzeBell,
    crestMaroon,
    gateCrest,
    diamondPaver,
    chayaSign,
  ];

  return {
    stuccoCream,
    stuccoWarm,
    windowFrameTaupe,
    windowGlass,
    skylightBlue,
    terracottaRoof,
    terracottaRidge,
    soffitCream,
    gableVentDark,
    keWall,
    keRoofGreen,
    mbaWall,
    plinthStone,
    brickPaver,
    asphaltRoad,
    roadStripe,
    grassTurf,
    grassField,
    waterSurface,
    soilEdge,
    busYellow,
    darkChassis,
    whiteTrim,
    sandPitch,
    lobbyDark,
    lobbyGlow,
    terracottaWall,
    teakTimber,
    bronzeBell,
    crestMaroon,
    gateCrest,
    diamondPaver,
    chayaSign,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
