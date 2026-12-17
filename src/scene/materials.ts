import * as THREE from 'three';

export interface CampusMaterialLibrary {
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

function createTerracottaTileTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b44339';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal overlapping Mangalore clay tile courses
  const rows = 16;
  const cols = 16;
  const rowH = 256 / rows;
  const colW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Slight per-course shading gradient
    const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
    grad.addColorStop(0, '#c25146');
    grad.addColorStop(0.75, '#ad3f35');
    grad.addColorStop(1, '#842d26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, rowH);

    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const jitter = ((r * 7 + c * 13) % 11) - 5;
      ctx.fillStyle = `rgba(${jitter > 0 ? 255 : 40}, ${jitter > 0 ? 190 : 10}, ${jitter > 0 ? 160 : 10}, ${Math.abs(jitter) * 0.015})`;
      ctx.fillRect(x, y, colW - 1, rowH - 1);

      // Vertical tile ridge flute
      ctx.fillStyle = 'rgba(70, 20, 15, 0.22)';
      ctx.fillRect(x + colW - 2, y, 2, rowH);
      ctx.fillStyle = 'rgba(245, 160, 130, 0.14)';
      ctx.fillRect(x + 2, y + 1, 2, rowH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBrickPaverTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#bc6f5a';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 16;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const shade = ((r * 17 + c * 29) % 9) - 4;
      const red = Math.min(220, Math.max(150, 188 + shade * 3));
      const grn = Math.min(140, Math.max(90, 108 + shade * 2));
      const blu = Math.min(120, Math.max(70, 88 + shade * 2));
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGrassTexture(maxAniso: number, baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle alternating lawn stripes
  ctx.fillStyle = stripeHex;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(i * 32, 0, 32, 256);
  }

  // Organic grass speckles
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
  tex.anisotropy = maxAniso;
  return tex;
}

function createGateCrestTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7b2528';
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  // Outer cream & gold rings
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

  // Inner cream emblem field & lotus/book emblem silhouette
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

  // Subtle curved lettering band dots around perimeter
  ctx.fillStyle = '#f5ecd8';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ringText = 'RAJAGIRI VIDYA PEETHAM';
  for (let i = 0; i < ringText.length; i++) {
    const angle = -Math.PI * 0.85 + (i / (ringText.length - 1)) * Math.PI * 1.7;
    ctx.save();
    ctx.translate(128 + Math.cos(angle) * 93, 128 + Math.sin(angle) * 93);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(ringText[i], 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createDiamondPaverTexture(maxAniso: number, isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isDark ? '#3a4048' : '#666e78';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = isDark ? '#58606b' : '#9ea5ae';
  ctx.lineWidth = 4;

  const step = 64;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createChayaSignTexture(maxAniso: number): THREE.CanvasTexture {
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
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCampusMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  isDark: boolean,
): CampusMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const roofTex = createTerracottaTileTexture(maxAniso);
  const brickTex = createBrickPaverTexture(maxAniso);
  const grassTex = createGrassTexture(
    maxAniso,
    isDark ? '#3a6644' : '#85bc6d',
    isDark ? '#355e3f' : '#7eb466',
  );
  const fieldTex = createGrassTexture(
    maxAniso,
    isDark ? '#42744d' : '#96ca7a',
    isDark ? '#3c6b46' : '#8cc170',
  );

  const crestTex = createGateCrestTexture(maxAniso);
  const diamondTex = createDiamondPaverTexture(maxAniso, isDark);
  const chayaTex = createChayaSignTexture(maxAniso);
  const textures = [
    roofTex,
    brickTex,
    grassTex,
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
    color: 0x4b87b8,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.28,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 0.92,
  });

  const terracottaRoof = new THREE.MeshStandardMaterial({
    map: roofTex,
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
    color: 0x2e2523,
    roughness: 0.9,
    metalness: 0.05,
  });

  const keWall = new THREE.MeshStandardMaterial({
    color: 0xe4e8ec,
    roughness: 0.78,
    metalness: 0.05,
  });

  const keRoofGreen = new THREE.MeshStandardMaterial({
    color: 0x57a688,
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
    map: grassTex,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
  });

  const grassField = new THREE.MeshStandardMaterial({
    map: fieldTex,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
  });

  const waterSurface = new THREE.MeshPhysicalMaterial({
    color: isDark ? 0x265472 : 0x55a8cf,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const soilEdge = new THREE.MeshStandardMaterial({
    color: isDark ? 0x45382c : 0x7c6148,
    roughness: 0.95,
    metalness: 0.0,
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
    metalness: 0.0,
  });

  const lobbyDark = new THREE.MeshStandardMaterial({
    color: 0x26211e,
    roughness: 0.85,
    metalness: 0.08,
  });

  const lobbyGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: new THREE.Color(0xffc878),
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
