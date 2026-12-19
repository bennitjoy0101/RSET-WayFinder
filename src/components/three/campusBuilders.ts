import * as THREE from 'three';
import { CampusMaterialPalette } from './campusMaterials';

type Vec3Tuple = [number, number, number];
type Vec2Tuple = [number, number];

function pushRoofTri(
  positions: number[],
  uvs: number[],
  a: Vec3Tuple,
  b: Vec3Tuple,
  c: Vec3Tuple,
  uvScale = 0.28
): void {
  positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  uvs.push(
    (a[0] + a[2]) * uvScale,
    a[1] * uvScale * 1.4,
    (b[0] + b[2]) * uvScale,
    b[1] * uvScale * 1.4,
    (c[0] + c[2]) * uvScale,
    c[1] * uvScale * 1.4
  );
}

function pushRoofQuad(
  positions: number[],
  uvs: number[],
  a: Vec3Tuple,
  b: Vec3Tuple,
  c: Vec3Tuple,
  d: Vec3Tuple,
  uvScale = 0.28
): void {
  pushRoofTri(positions, uvs, a, b, c, uvScale);
  pushRoofTri(positions, uvs, a, c, d, uvScale);
}

function addRoofRidge(
  parent: THREE.Object3D,
  start: Vec3Tuple,
  end: Vec3Tuple,
  radius: number,
  mat: THREE.Material
): void {
  const vStart = new THREE.Vector3(...start);
  const vEnd = new THREE.Vector3(...end);
  const len = vStart.distanceTo(vEnd);
  if (len < 0.05) return;
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
  ridge.position.copy(vStart).add(vEnd).multiplyScalar(0.5);
  ridge.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    vEnd.clone().sub(vStart).normalize()
  );
  ridge.castShadow = true;
  ridge.receiveShadow = true;
  parent.add(ridge);
}

interface HippedRoofOpts {
  w: number;
  d: number;
  baseY: number;
  roofH: number;
  overhang?: number;
  hasGabletVents?: boolean;
  hasClerestoryCap?: boolean;
  roofMaterial?: THREE.Material;
}

function buildHippedRoof(opts: HippedRoofOpts, palette: CampusMaterialPalette): THREE.Group {
  const {
    w,
    d,
    baseY,
    roofH,
    overhang = 0.55,
    hasGabletVents = true,
    hasClerestoryCap = false,
    roofMaterial = palette.terracottaRoof,
  } = opts;

  const group = new THREE.Group();
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.16, hd * 2), palette.soffitCream);
  soffit.position.y = baseY - 0.06;
  soffit.castShadow = true;
  soffit.receiveShadow = true;
  group.add(soffit);

  const cSW: Vec3Tuple = [-hw, baseY, hd];
  const cSE: Vec3Tuple = [hw, baseY, hd];
  const cNE: Vec3Tuple = [hw, baseY, -hd];
  const cNW: Vec3Tuple = [-hw, baseY, -hd];

  const positions: number[] = [];
  const uvs: number[] = [];
  const peakY = baseY + roofH;

  if (Math.abs(hw - hd) < 0.25) {
    const apex: Vec3Tuple = [0, peakY, 0];
    pushRoofTri(positions, uvs, cSW, cSE, apex);
    pushRoofTri(positions, uvs, cSE, cNE, apex);
    pushRoofTri(positions, uvs, cNE, cNW, apex);
    pushRoofTri(positions, uvs, cNW, cSW, apex);
    [cSW, cSE, cNE, cNW].forEach((corner) =>
      addRoofRidge(group, corner, apex, 0.09, palette.terracottaRidge)
    );
  } else if (hw > hd) {
    const inset = hd * 0.92;
    const rLeft: Vec3Tuple = [-hw + inset, peakY, 0];
    const rRight: Vec3Tuple = [hw - inset, peakY, 0];
    pushRoofQuad(positions, uvs, cSW, cSE, rRight, rLeft);
    pushRoofQuad(positions, uvs, cNE, cNW, rLeft, rRight);
    pushRoofTri(positions, uvs, cSE, cNE, rRight);
    pushRoofTri(positions, uvs, cNW, cSW, rLeft);
    addRoofRidge(group, rLeft, rRight, 0.1, palette.terracottaRidge);
    addRoofRidge(group, cSW, rLeft, 0.08, palette.terracottaRidge);
    addRoofRidge(group, cNW, rLeft, 0.08, palette.terracottaRidge);
    addRoofRidge(group, cSE, rRight, 0.08, palette.terracottaRidge);
    addRoofRidge(group, cNE, rRight, 0.08, palette.terracottaRidge);

    if (hasGabletVents && roofH > 1.4) {
      [-1, 1].forEach((dir) => {
        const vx = dir < 0 ? rLeft[0] - 0.18 : rRight[0] + 0.18;
        const vent = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 0.45, 3),
          palette.gableVentDark
        );
        vent.position.set(vx, peakY - 0.28, 0);
        vent.rotation.z = dir < 0 ? Math.PI / 2 : -Math.PI / 2;
        vent.rotation.y = Math.PI / 2;
        group.add(vent);
      });
    }
  } else {
    const inset = hw * 0.92;
    const rFront: Vec3Tuple = [0, peakY, hd - inset];
    const rBack: Vec3Tuple = [0, peakY, -hd + inset];
    pushRoofTri(positions, uvs, cSW, cSE, rFront);
    pushRoofTri(positions, uvs, cNE, cNW, rBack);
    pushRoofQuad(positions, uvs, cSE, cNE, rBack, rFront);
    pushRoofQuad(positions, uvs, cNW, cSW, rFront, rBack);
    addRoofRidge(group, rFront, rBack, 0.1, palette.terracottaRidge);
    addRoofRidge(group, cSW, rFront, 0.08, palette.terracottaRidge);
    addRoofRidge(group, cSE, rFront, 0.08, palette.terracottaRidge);
    addRoofRidge(group, cNE, rBack, 0.08, palette.terracottaRidge);
    addRoofRidge(group, cNW, rBack, 0.08, palette.terracottaRidge);

    if (hasGabletVents && roofH > 1.4) {
      [-1, 1].forEach((dir) => {
        const vz = dir < 0 ? rBack[2] - 0.18 : rFront[2] + 0.18;
        const vent = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 0.45, 3),
          palette.gableVentDark
        );
        vent.position.set(0, peakY - 0.28, vz);
        vent.rotation.x = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
        group.add(vent);
      });
    }
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, roofMaterial);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  if (hasClerestoryCap) {
    const capBaseY = baseY + roofH * 0.68;
    const capW = Math.min(w, d) * 0.42;
    const capD = capW;
    const capBody = new THREE.Mesh(new THREE.BoxGeometry(capW, 0.58, capD), palette.stuccoCream);
    capBody.position.y = capBaseY + 0.29;
    capBody.castShadow = true;
    group.add(capBody);

    const capGlass = new THREE.Mesh(
      new THREE.BoxGeometry(capW + 0.06, 0.3, capD + 0.06),
      palette.windowGlass
    );
    capGlass.position.y = capBaseY + 0.3;
    group.add(capGlass);

    const capRoof = buildHippedRoof(
      {
        w: capW,
        d: capD,
        baseY: capBaseY + 0.58,
        roofH: roofH * 0.36,
        overhang: 0.32,
        hasGabletVents: false,
        hasClerestoryCap: false,
        roofMaterial,
      },
      palette
    );
    group.add(capRoof);
  }

  return group;
}

interface CourtyardRoofOpts {
  outerW: number;
  outerD: number;
  innerW: number;
  innerD: number;
  baseY: number;
  roofH: number;
  outerOverhang?: number;
  innerOverhang?: number;
}

function buildCourtyardRoof(
  opts: CourtyardRoofOpts,
  palette: CampusMaterialPalette
): THREE.Group {
  const {
    outerW,
    outerD,
    innerW,
    innerD,
    baseY,
    roofH,
    outerOverhang = 0.5,
    innerOverhang = 0.35,
  } = opts;

  const group = new THREE.Group();
  const ow = outerW / 2 + outerOverhang;
  const od = outerD / 2 + outerOverhang;
  const iw = innerW / 2 - innerOverhang;
  const id = innerD / 2 - innerOverhang;
  const ridgeX = (outerW / 2 + innerW / 2) / 2;
  const ridgeZ = (outerD / 2 + innerD / 2) / 2;
  const ridgeY = baseY + roofH;

  const sN = new THREE.Mesh(new THREE.BoxGeometry(ow * 2, 0.14, od - id), palette.soffitCream);
  sN.position.set(0, baseY - 0.05, -(od + id) / 2);
  const sS = sN.clone();
  sS.position.z = (od + id) / 2;
  const sW = new THREE.Mesh(new THREE.BoxGeometry(ow - iw, 0.14, id * 2), palette.soffitCream);
  sW.position.set(-(ow + iw) / 2, baseY - 0.05, 0);
  const sE = sW.clone();
  sE.position.x = (ow + iw) / 2;
  [sN, sS, sW, sE].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  const outer: Vec3Tuple[] = [
    [-ow, baseY, od],
    [ow, baseY, od],
    [ow, baseY, -od],
    [-ow, baseY, -od],
  ];
  const inner: Vec3Tuple[] = [
    [-iw, baseY, id],
    [iw, baseY, id],
    [iw, baseY, -id],
    [-iw, baseY, -id],
  ];
  const ridge: Vec3Tuple[] = [
    [-ridgeX, ridgeY, ridgeZ],
    [ridgeX, ridgeY, ridgeZ],
    [ridgeX, ridgeY, -ridgeZ],
    [-ridgeX, ridgeY, -ridgeZ],
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    pushRoofQuad(positions, uvs, outer[i], outer[next], ridge[next], ridge[i]);
    pushRoofQuad(positions, uvs, inner[next], inner[i], ridge[i], ridge[next]);
    addRoofRidge(group, ridge[i], ridge[next], 0.09, palette.terracottaRidge);
    addRoofRidge(group, outer[i], ridge[i], 0.075, palette.terracottaRidge);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, palette.terracottaRoof);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return group;
}

function buildMiniGable(
  width: number,
  depth: number,
  height: number,
  palette: CampusMaterialPalette
): THREE.Group {
  const group = new THREE.Group();
  const hw = width / 2;
  const positions: number[] = [];
  const uvs: number[] = [];

  const fL: Vec3Tuple = [-hw, 0, depth];
  const fR: Vec3Tuple = [hw, 0, depth];
  const bL: Vec3Tuple = [-hw, 0, 0];
  const bR: Vec3Tuple = [hw, 0, 0];
  const pF: Vec3Tuple = [0, height, depth];
  const pB: Vec3Tuple = [0, height, 0];

  pushRoofQuad(positions, uvs, bL, fL, pF, pB);
  pushRoofQuad(positions, uvs, fR, bR, pB, pF);

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, palette.terracottaRoof);
  roof.castShadow = true;
  group.add(roof);

  const tympVerts = new Float32Array([
    -hw * 0.88,
    0,
    depth - 0.03,
    hw * 0.88,
    0,
    depth - 0.03,
    0,
    height * 0.88,
    depth - 0.03,
  ]);
  const tympGeo = new THREE.BufferGeometry();
  tympGeo.setAttribute('position', new THREE.BufferAttribute(tympVerts, 3));
  tympGeo.computeVertexNormals();
  const tymp = new THREE.Mesh(tympGeo, palette.stuccoCream);
  group.add(tymp);

  return group;
}

function addWindowBays(
  parent: THREE.Object3D,
  span: number,
  floorY: number,
  floorH: number,
  halfDepth: number,
  axis: 'x' | 'z',
  dir: 1 | -1,
  palette: CampusMaterialPalette
): void {
  const usable = Math.max(0.8, span - 1.1);
  const count = Math.max(1, Math.round(usable / 2.2));
  const bayW = usable / count;

  for (let i = 0; i < count; i++) {
    const offset = -usable / 2 + (i + 0.5) * bayW;
    const winW = bayW * 0.78;
    const winH = floorH * 0.72;
    const frame = new THREE.Mesh(
      axis === 'z'
        ? new THREE.BoxGeometry(winW + 0.18, winH + 0.18, 0.16)
        : new THREE.BoxGeometry(0.16, winH + 0.18, winW + 0.18),
      palette.windowFrameTaupe
    );
    const glass = new THREE.Mesh(
      axis === 'z'
        ? new THREE.BoxGeometry(winW, winH, 0.08)
        : new THREE.BoxGeometry(0.08, winH, winW),
      palette.windowGlass
    );
    const cy = floorY + floorH * 0.54;

    if (axis === 'z') {
      frame.position.set(offset, cy, dir * (halfDepth - 0.03));
      glass.position.set(offset, cy, dir * (halfDepth + 0.02));
    } else {
      frame.position.set(dir * (halfDepth - 0.03), cy, offset);
      glass.position.set(dir * (halfDepth + 0.02), cy, offset);
    }

    frame.castShadow = true;
    frame.receiveShadow = true;
    parent.add(frame);
    parent.add(glass);

    for (let m = 1; m <= 2; m++) {
      const mx = offset - winW / 2 + (m * winW) / 3;
      const mullion = new THREE.Mesh(
        axis === 'z'
          ? new THREE.BoxGeometry(0.07, winH + 0.04, 0.14)
          : new THREE.BoxGeometry(0.14, winH + 0.04, 0.07),
        palette.stuccoCream
      );
      if (axis === 'z') {
        mullion.position.set(mx, cy, dir * (halfDepth + 0.01));
      } else {
        mullion.position.set(dir * (halfDepth + 0.01), cy, mx);
      }
      parent.add(mullion);
    }
  }
}

interface WingOpts {
  w: number;
  d: number;
  floors?: number;
  floorH?: number;
  openGroundPortico?: boolean;
  windowFaces?: { front?: boolean; back?: boolean; left?: boolean; right?: boolean };
  miniGables?: { front?: boolean; left?: boolean; right?: boolean };
}

function buildAcademicWing(opts: WingOpts, palette: CampusMaterialPalette): THREE.Group {
  const {
    w,
    d,
    floors = 4,
    floorH = 2.1,
    openGroundPortico = false,
    windowFaces = { front: true, back: true, left: true, right: true },
    miniGables = {},
  } = opts;

  const group = new THREE.Group();
  const totalH = floors * floorH;

  if (openGroundPortico) {
    const portH = floorH + 0.25;
    const upperH = totalH - portH;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), palette.stuccoCream);
    upper.position.y = portH + upperH / 2;
    upper.castShadow = true;
    upper.receiveShadow = true;
    group.add(upper);

    const lobbyBox = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, portH, d * 0.56),
      palette.lobbyDark
    );
    lobbyBox.position.set(-w * 0.14, portH / 2, -d * 0.14);
    lobbyBox.castShadow = true;
    lobbyBox.receiveShadow = true;
    group.add(lobbyBox);

    const glowDoor = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.34, portH * 0.72, 0.15),
      palette.lobbyGlow
    );
    glowDoor.position.set(-w * 0.06, portH * 0.42, d * 0.145);
    group.add(glowDoor);

    const colCoords: Vec2Tuple[] = [
      [w / 2 - 0.38, d / 2 - 0.38],
      [-w / 2 + 0.38, d / 2 - 0.38],
      [w / 2 - 0.38, -d / 2 + 0.38],
      [0, d / 2 - 0.38],
      [w / 2 - 0.38, 0],
    ];
    colCoords.forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, portH + 0.05, 0.55), palette.stuccoCream);
      col.position.set(cx, portH / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.68), palette.plinthStone);
      base.position.set(cx, 0.16, cz);
      group.add(base);
    });
  } else {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.4, d + 0.12), palette.plinthStone);
    plinth.position.y = 0.2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), palette.stuccoCream);
    wall.position.y = totalH / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }

  for (let f = 1; f < floors; f++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.12), palette.stuccoWarm);
    band.position.y = f * floorH;
    band.castShadow = true;
    band.receiveShadow = true;
    group.add(band);
  }

  const startFloor = openGroundPortico ? 1 : 0;
  for (let f = startFloor; f < floors; f++) {
    const fy = f * floorH + (f === 0 ? 0.3 : 0.12);
    const fh = floorH - (f === 0 ? 0.35 : 0.18);
    if (windowFaces.front) addWindowBays(group, w, fy, fh, d / 2, 'z', 1, palette);
    if (windowFaces.back) addWindowBays(group, w, fy, fh, d / 2, 'z', -1, palette);
    if (windowFaces.right) addWindowBays(group, d, fy, fh, w / 2, 'x', 1, palette);
    if (windowFaces.left) addWindowBays(group, d, fy, fh, w / 2, 'x', -1, palette);
  }

  const gableY = Math.min(2, floors - 1) * floorH + 0.05;
  if (miniGables.front) {
    const mg = buildMiniGable(2.3, 0.55, 0.85, palette);
    mg.position.set(0, gableY, d / 2 - 0.02);
    group.add(mg);
  }
  if (miniGables.right) {
    const mg = buildMiniGable(2.3, 0.55, 0.85, palette);
    mg.rotation.y = Math.PI / 2;
    mg.position.set(w / 2 - 0.02, gableY, 0);
    group.add(mg);
  }
  if (miniGables.left) {
    const mg = buildMiniGable(2.3, 0.55, 0.85, palette);
    mg.rotation.y = -Math.PI / 2;
    mg.position.set(-w / 2 + 0.02, gableY, 0);
    group.add(mg);
  }

  return group;
}

function buildCourtyardQuadBlock(
  outerW: number,
  outerD: number,
  innerW: number,
  innerD: number,
  floors: number,
  floorH: number,
  palette: CampusMaterialPalette,
  faces: { front?: boolean; back?: boolean; left?: boolean; right?: boolean },
  gables?: { front?: boolean; left?: boolean; right?: boolean }
): THREE.Group {
  const group = new THREE.Group();
  const sideW = (outerW - innerW) / 2;
  const sideD = (outerD - innerD) / 2;

  const front = buildAcademicWing(
    {
      w: outerW,
      d: sideD,
      floors,
      floorH,
      windowFaces: { front: faces.front, back: true, left: faces.left, right: faces.right },
      miniGables: faces.front ? { front: gables?.front } : undefined,
    },
    palette
  );
  front.position.z = outerD / 2 - sideD / 2;
  group.add(front);

  const back = buildAcademicWing(
    {
      w: outerW,
      d: sideD,
      floors,
      floorH,
      windowFaces: { front: true, back: faces.back, left: faces.left, right: faces.right },
    },
    palette
  );
  back.position.z = -outerD / 2 + sideD / 2;
  group.add(back);

  const left = buildAcademicWing(
    {
      w: sideW,
      d: innerD,
      floors,
      floorH,
      windowFaces: { front: false, back: false, left: faces.left, right: true },
      miniGables: faces.left ? { left: gables?.left } : undefined,
    },
    palette
  );
  left.position.x = -outerW / 2 + sideW / 2;
  group.add(left);

  const right = buildAcademicWing(
    {
      w: sideW,
      d: innerD,
      floors,
      floorH,
      windowFaces: { front: false, back: false, left: true, right: faces.right },
      miniGables: faces.right ? { right: gables?.right } : undefined,
    },
    palette
  );
  right.position.x = outerW / 2 - sideW / 2;
  group.add(right);

  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, 0.1, innerD),
    palette.brickPaver
  );
  floorMesh.position.y = 0.05;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const roof = buildCourtyardRoof(
    {
      outerW,
      outerD,
      innerW,
      innerD,
      baseY: floors * floorH,
      roofH: 2.25,
      outerOverhang: 0.45,
      innerOverhang: 0.25,
    },
    palette
  );
  group.add(roof);

  return group;
}

function buildMainBuilding(palette: CampusMaterialPalette): THREE.Group {
  const group = new THREE.Group();
  group.userData.placeId = 'main';

  const floorH = 2.1;
  const totalH = 4 * floorH;
  const outerW = 15.6;
  const outerD = 14.4;
  const innerW = 8.4;
  const innerD = 7.4;
  const sideW = 3.6;
  const sideD = 3.5;

  const southWing = buildAcademicWing(
    {
      w: outerW,
      d: sideD,
      floors: 4,
      floorH,
      windowFaces: { front: true, back: true, left: false, right: false },
      miniGables: { front: true },
    },
    palette
  );
  southWing.position.z = outerD / 2 - sideD / 2;
  group.add(southWing);

  const northWing = buildAcademicWing(
    {
      w: outerW,
      d: sideD,
      floors: 4,
      floorH,
      windowFaces: { front: true, back: true, left: false, right: false },
    },
    palette
  );
  northWing.position.z = -5.45;
  group.add(northWing);

  const westWing = buildAcademicWing(
    {
      w: sideW,
      d: innerD,
      floors: 4,
      floorH,
      windowFaces: { front: false, back: false, left: true, right: true },
      miniGables: { left: true },
    },
    palette
  );
  westWing.position.x = -6;
  group.add(westWing);

  const eastWing = buildAcademicWing(
    {
      w: sideW,
      d: innerD,
      floors: 4,
      floorH,
      windowFaces: { front: false, back: false, left: true, right: true },
      miniGables: { right: true },
    },
    palette
  );
  eastWing.position.x = outerW / 2 - sideW / 2;
  group.add(eastWing);

  const courtyardTurf = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, 0.08, innerD),
    palette.grassField
  );
  courtyardTurf.position.y = 0.04;
  courtyardTurf.receiveShadow = true;
  group.add(courtyardTurf);

  const pathEW = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.11, 1.3), palette.brickPaver);
  pathEW.position.y = 0.055;
  pathEW.receiveShadow = true;
  group.add(pathEW);

  const pathNS = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.11, innerD), palette.brickPaver);
  pathNS.position.y = 0.055;
  pathNS.receiveShadow = true;
  group.add(pathNS);

  const centerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.25, 0.35, 16),
    palette.plinthStone
  );
  centerPlinth.position.y = 0.18;
  centerPlinth.receiveShadow = true;
  centerPlinth.castShadow = true;
  group.add(centerPlinth);

  group.add(
    buildCourtyardRoof(
      {
        outerW,
        outerD,
        innerW,
        innerD,
        baseY: totalH,
        roofH: 2.35,
        outerOverhang: 0.52,
        innerOverhang: 0.32,
      },
      palette
    )
  );

  // Swapped: Porte-Cochere & Clerestory Tower moved to SW corner (X0 Y17) facing outward
  const seTurretGroup = new THREE.Group();
  const seW = 7.8;
  const seD = 7.4;
  const seFloorH = 2.22;
  const seTower = buildAcademicWing(
    {
      w: seW,
      d: seD,
      floors: 4,
      floorH: seFloorH,
      openGroundPortico: true,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true, right: true },
    },
    palette
  );
  seTurretGroup.add(seTower);

  const sePorchFront = buildAcademicWing(
    {
      w: 3.4,
      d: 1.5,
      floors: 4,
      floorH: seFloorH,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true },
    },
    palette
  );
  sePorchFront.position.set(-2.2, 0, 4.1);
  seTurretGroup.add(sePorchFront);
  const sePorchFrontRoof = buildHippedRoof(
    { w: 3.4, d: 1.5, baseY: 4 * seFloorH, roofH: 1.55, overhang: 0.4 },
    palette
  );
  sePorchFrontRoof.position.set(-2.2, 0, 4.1);
  seTurretGroup.add(sePorchFrontRoof);

  const sePorchSide = buildAcademicWing(
    {
      w: 1.5,
      d: 3.6,
      floors: 4,
      floorH: seFloorH,
      windowFaces: { front: true, back: true, left: false, right: true },
      miniGables: { right: true },
    },
    palette
  );
  sePorchSide.position.set(4.3, 0, -1.8);
  seTurretGroup.add(sePorchSide);
  const sePorchSideRoof = buildHippedRoof(
    { w: 1.5, d: 3.6, baseY: 4 * seFloorH, roofH: 1.55, overhang: 0.4 },
    palette
  );
  sePorchSideRoof.position.set(4.3, 0, -1.8);
  seTurretGroup.add(sePorchSideRoof);

  const seClerestoryRoof = buildHippedRoof(
    {
      w: seW,
      d: seD,
      baseY: 4 * seFloorH,
      roofH: 4.5,
      overhang: 0.65,
      hasClerestoryCap: true,
      hasGabletVents: false,
    },
    palette
  );
  seTurretGroup.add(seClerestoryRoof);

  // Move forecourt paver square & circular planter with the swapped porte-cochere turret
  const forecourt = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 0.08, 9.6),
    palette.brickPaver
  );
  forecourt.position.set(1.8, 0.04, 1.8);
  forecourt.receiveShadow = true;
  seTurretGroup.add(forecourt);

  const planterRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.85, 0.18, 24),
    palette.plinthStone
  );
  planterRim.position.set(3, 0.09, 3.6);
  planterRim.receiveShadow = true;
  planterRim.castShadow = true;
  seTurretGroup.add(planterRim);

  const planterTurf = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 0.2, 24),
    palette.grassField
  );
  planterTurf.position.set(3, 0.11, 3.6);
  planterTurf.receiveShadow = true;
  seTurretGroup.add(planterTurf);

  seTurretGroup.position.set(-7.6, 0, 7);
  seTurretGroup.rotation.y = -Math.PI / 2;
  group.add(seTurretGroup);

  // Swapped: Wing + Blue Octagonal Skylight Dome moved to SE corner (X10 Y10) facing outward
  const swTurretGroup = new THREE.Group();
  const swWing = buildAcademicWing(
    {
      w: 7.4,
      d: 7,
      floors: 4,
      floorH,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true, right: true },
    },
    palette
  );
  swTurretGroup.add(swWing);

  const swRoof = buildHippedRoof(
    { w: 7.4, d: 7, baseY: totalH, roofH: 1.55, overhang: 0.55, hasGabletVents: false },
    palette
  );
  swTurretGroup.add(swRoof);

  const skylightBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.7, 0.45, 8),
    palette.stuccoCream
  );
  skylightBase.position.set(0, 9.55, 0);
  skylightBase.castShadow = true;
  swTurretGroup.add(skylightBase);

  const skylightDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 2.25, 0.85, 8),
    palette.skylightBlue
  );
  skylightDome.position.set(0, 10.15, 0);
  skylightDome.castShadow = true;
  swTurretGroup.add(skylightDome);

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.05), palette.whiteTrim);
    rib.position.set(Math.sin(angle) * 1.15, 10.15, Math.cos(angle) * 1.15);
    rib.rotation.y = angle;
    rib.rotation.x = -0.38;
    swTurretGroup.add(rib);
  }
  swTurretGroup.position.set(7.6, 0, 6.8);
  group.add(swTurretGroup);

  // Twin Rear Light-well Wings
  const nwLightWell = buildCourtyardQuadBlock(
    7.6,
    7.2,
    2.5,
    2.3,
    4,
    floorH,
    palette,
    { front: false, back: true, left: true, right: true },
    { left: true }
  );
  nwLightWell.position.set(-7.6, 0, -6.9);
  group.add(nwLightWell);

  const neLightWell = buildCourtyardQuadBlock(
    7.6,
    7.2,
    2.5,
    2.3,
    4,
    floorH,
    palette,
    { front: true, back: true, left: false, right: true },
    { right: true }
  );
  neLightWell.position.set(7.6, 0, -6.9);
  group.add(neLightWell);

  // Cardinal Projections
  const southProj = buildAcademicWing(
    {
      w: 3.4,
      d: 1.4,
      floors: 4,
      floorH,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true },
    },
    palette
  );
  southProj.position.set(0, 0, 7.6);
  group.add(southProj);
  const southProjRoof = buildHippedRoof(
    { w: 3.4, d: 1.4, baseY: totalH, roofH: 1.45, overhang: 0.38 },
    palette
  );
  southProjRoof.position.set(0, 0, 7.6);
  group.add(southProjRoof);

  const westProj = buildAcademicWing(
    {
      w: 1.4,
      d: 3.4,
      floors: 4,
      floorH,
      windowFaces: { front: true, back: true, left: true, right: false },
      miniGables: { left: true },
    },
    palette
  );
  westProj.position.set(-8.1, 0, 0);
  group.add(westProj);
  const westProjRoof = buildHippedRoof(
    { w: 1.4, d: 3.4, baseY: totalH, roofH: 1.45, overhang: 0.38 },
    palette
  );
  westProjRoof.position.set(-8.1, 0, 0);
  group.add(westProjRoof);

  const eastProj = buildAcademicWing(
    {
      w: 1.4,
      d: 3.4,
      floors: 4,
      floorH,
      windowFaces: { front: true, back: true, left: false, right: true },
      miniGables: { right: true },
    },
    palette
  );
  eastProj.position.set(8.1, 0, 0);
  group.add(eastProj);
  const eastProjRoof = buildHippedRoof(
    { w: 1.4, d: 3.4, baseY: totalH, roofH: 1.45, overhang: 0.38 },
    palette
  );
  eastProjRoof.position.set(8.1, 0, 0);
  group.add(eastProjRoof);

  // Guard Booth & Forecourt Planter
  const booth = new THREE.Group();
  const boothBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.75, 1.8), palette.stuccoCream);
  boothBody.position.y = 0.875;
  boothBody.castShadow = true;
  boothBody.receiveShadow = true;
  booth.add(boothBody);
  const boothWin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 0.1), palette.windowGlass);
  boothWin.position.set(0, 1.05, 0.91);
  booth.add(boothWin);
  booth.add(
    buildHippedRoof(
      { w: 2.4, d: 1.8, baseY: 1.75, roofH: 0.95, overhang: 0.35, hasGabletVents: false },
      palette
    )
  );
  booth.position.set(13.6, 0, 2.2);
  group.add(booth);

  group.rotation.y = 0.55;
  group.scale.setScalar(0.66);
  return group;
}

function buildMultiFloorBlock(
  parent: THREE.Object3D,
  w: number,
  d: number,
  floors: number,
  floorH: number,
  palette: CampusMaterialPalette,
  wallMat: THREE.Material,
  plinthH = 0.35
): void {
  const totalH = floors * floorH;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.14, plinthH, d + 0.14),
    palette.plinthStone
  );
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  parent.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), wallMat);
  body.position.y = totalH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  parent.add(body);

  for (let f = 0; f < floors; f++) {
    const wy = f * floorH + floorH * 0.56;
    const wh = floorH * 0.48;
    const winBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, wh, d + 0.08),
      palette.windowGlass
    );
    winBand.position.y = wy;
    parent.add(winBand);

    if (f > 0) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14),
        palette.stuccoWarm
      );
      slab.position.y = f * floorH;
      parent.add(slab);
    }
  }

  const corners: Vec2Tuple[] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ];
  corners.forEach(([cx, cz]) => {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.45, totalH + 0.04, 0.45), wallMat);
    pilaster.position.set(cx, totalH / 2, cz);
    pilaster.castShadow = true;
    parent.add(pilaster);
  });
}

function addEntrancePortico(
  parent: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  palette: CampusMaterialPalette
): void {
  const portico = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 1.8), palette.stuccoCream);
  canopy.position.set(0, 2.3, 0.75);
  canopy.castShadow = true;
  portico.add(canopy);

  const roof = buildHippedRoof(
    { w: 3.1, d: 1.7, baseY: 2.42, roofH: 0.7, overhang: 0.2, hasGabletVents: false },
    palette
  );
  roof.position.z = 0.75;
  portico.add(roof);

  [-1.25, 1.25].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.3, 0.28), palette.stuccoCream);
    pillar.position.set(px, 1.15, 1.45);
    pillar.castShadow = true;
    portico.add(pillar);
  });

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 0.14), palette.lobbyDark);
  door.position.set(0, 0.95, 0.02);
  portico.add(door);

  portico.position.set(x, 0, z);
  portico.rotation.y = rotY;
  parent.add(portico);
}

function buildSkywalkBridge(
  start: Vec2Tuple,
  end: Vec2Tuple,
  elevY: number,
  palette: CampusMaterialPalette,
  roofMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, len), palette.stuccoWarm);
  deck.position.y = elevY;
  deck.castShadow = true;
  group.add(deck);

  const glassLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, len), palette.windowGlass);
  glassLeft.position.set(-0.68, elevY + 0.58, 0);
  group.add(glassLeft);

  const glassRight = glassLeft.clone();
  glassRight.position.x = 0.68;
  group.add(glassRight);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, len + 0.2), roofMat);
  roof.position.y = elevY + 1.14;
  roof.castShadow = true;
  group.add(roof);

  [-len * 0.36, len * 0.36].forEach((sz) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, elevY, 0.26), palette.plinthStone);
    col.position.set(0, elevY / 2, sz);
    col.castShadow = true;
    group.add(col);
  });

  group.position.set((start[0] + end[0]) / 2, 0, (start[1] + end[1]) / 2);
  group.rotation.y = angle;
  return group;
}

export function buildCampusBuildings(palette: CampusMaterialPalette): THREE.Group[] {
  const groups: THREE.Group[] = [];

  // 1. Main Building
  const main = buildMainBuilding(palette);
  main.position.set(0, 0, 10);
  groups.push(main);

  // 2. KE Block
  {
    const ke = new THREE.Group();
    ke.userData.placeId = 'ke';
    const floorH = 1.48;
    const totalH = 7 * floorH;

    const outerShape = new THREE.Shape();
    outerShape.moveTo(-10.5, -6);
    outerShape.lineTo(9.8, -3.2);
    outerShape.lineTo(-0.8, 8.6);
    outerShape.lineTo(-10.5, -6);

    const holePath = new THREE.Path();
    holePath.moveTo(-6.4, -3.3);
    holePath.lineTo(3.8, -1.7);
    holePath.lineTo(-1.1, 4);
    holePath.lineTo(-6.4, -3.3);
    outerShape.holes.push(holePath);

    const shellGeo = new THREE.ExtrudeGeometry(outerShape, { depth: totalH, bevelEnabled: false });
    shellGeo.rotateX(Math.PI / 2);
    shellGeo.translate(0, totalH, 0);
    const shell = new THREE.Mesh(shellGeo, palette.keWall);
    shell.castShadow = true;
    shell.receiveShadow = true;
    ke.add(shell);

    for (let f = 0; f < 7; f++) {
      const bandGeo = new THREE.ExtrudeGeometry(outerShape, {
        depth: floorH * 0.45,
        bevelEnabled: false,
      });
      bandGeo.rotateX(Math.PI / 2);
      bandGeo.translate(0, f * floorH + floorH * 0.72, 0);
      const band = new THREE.Mesh(bandGeo, palette.windowGlass);
      band.scale.set(1.008, 1, 1.008);
      ke.add(band);
    }

    const roofGeo = new THREE.ExtrudeGeometry(outerShape, { depth: 0.36, bevelEnabled: false });
    roofGeo.rotateX(Math.PI / 2);
    roofGeo.translate(0, totalH + 0.36, 0);
    const keRoof = new THREE.Mesh(roofGeo, palette.keRoofGreen);
    keRoof.scale.set(1.02, 1, 1.02);
    keRoof.castShadow = true;
    keRoof.receiveShadow = true;
    ke.add(keRoof);

    const wing = new THREE.Group();
    buildMultiFloorBlock(wing, 12.2, 4.4, 7, 1.46, palette, palette.keWall);
    const wingRoof = new THREE.Mesh(
      new THREE.BoxGeometry(12.6, 0.36, 4.8),
      palette.keRoofGreen
    );
    wingRoof.position.y = 7 * 1.46 + 0.18;
    wingRoof.castShadow = true;
    wing.add(wingRoof);
    wing.position.set(12.5, 0, -4);
    wing.rotation.y = -0.18;
    ke.add(wing);

    const entryBlock = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.3, 3.4), palette.keWall);
    entryBlock.position.set(-0.9, 2.15, 9.5);
    entryBlock.rotation.y = 0.55;
    entryBlock.castShadow = true;
    ke.add(entryBlock);

    const entrySky = new THREE.Mesh(new THREE.BoxGeometry(3, 0.28, 1.7), palette.skylightBlue);
    entrySky.position.set(-0.9, 4.4, 9.5);
    entrySky.rotation.y = 0.55;
    ke.add(entrySky);

    ke.position.set(-28, 0, -18);
    groups.push(ke);
  }

  // 3. PG Centre + Teardrop Island
  {
    const pg = new THREE.Group();
    pg.userData.placeId = 'pg';
    const floorH = 1.42;
    const totalH = floorH * 4;
    const inner = new THREE.Group();

    const mainWing = new THREE.Group();
    buildMultiFloorBlock(mainWing, 13.5, 4.8, 4, floorH, palette, palette.stuccoCream);
    mainWing.add(buildHippedRoof({ w: 13.5, d: 4.8, baseY: totalH, roofH: 1.9, overhang: 0.45 }, palette));
    inner.add(mainWing);

    const northArm = new THREE.Group();
    buildMultiFloorBlock(northArm, 5, 7.2, 4, floorH, palette, palette.stuccoCream);
    northArm.add(buildHippedRoof({ w: 5, d: 7.2, baseY: totalH, roofH: 1.85, overhang: 0.42 }, palette));
    northArm.position.set(-4.2, 0, -4.4);
    inner.add(northArm);

    addEntrancePortico(inner, 2, 2.4, 0, palette);
    inner.rotation.y = 0.55;
    pg.add(inner);

    const islandRim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.2, 24),
      palette.plinthStone
    );
    islandRim.scale.set(0.92, 1, 1.28);
    islandRim.position.set(10, 0.1, 3);
    islandRim.rotation.y = 0.52;
    islandRim.receiveShadow = true;
    pg.add(islandRim);

    const islandTurf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.04, 1.04, 0.23, 24),
      palette.grassField
    );
    islandTurf.scale.set(0.92, 1, 1.28);
    islandTurf.position.set(10, 0.12, 3);
    islandTurf.rotation.y = 0.52;
    islandTurf.receiveShadow = true;
    pg.add(islandTurf);

    pg.position.set(-12, 0, -6);
    groups.push(pg);
  }

  // 4. Skywalk-1 & Skywalk-2 (attached to PG placeId)
  {
    const skywalks = new THREE.Group();
    skywalks.userData.placeId = 'pg';
    skywalks.add(
      buildSkywalkBridge([-11.75, -3.35], [-6.45, 5.82], 2.78, palette, palette.terracottaRoof)
    );
    skywalks.add(
      buildSkywalkBridge([-20, -10.45], [-26.8, -11], 2.86, palette, palette.terracottaRoof)
    );
    groups.push(skywalks);
  }

  // 5. Canteen
  {
    const canteen = new THREE.Group();
    canteen.userData.placeId = 'canteen';
    buildMultiFloorBlock(canteen, 3.6, 8.8, 1, 3.1, palette, palette.stuccoCream);
    canteen.add(
      buildHippedRoof(
        {
          w: 3.6,
          d: 8.8,
          baseY: 3.1,
          roofH: 1.5,
          overhang: 0.55,
          roofMaterial: palette.keRoofGreen,
        },
        palette
      )
    );
    canteen.position.set(9.5, 0, -7.8);
    groups.push(canteen);
  }

  // 6. Chavara Hall
  {
    const chavara = new THREE.Group();
    chavara.userData.placeId = 'chavara';
    buildMultiFloorBlock(chavara, 9.6, 4.8, 1, 3.1, palette, palette.stuccoCream);
    chavara.add(buildHippedRoof({ w: 9.6, d: 4.8, baseY: 3.1, roofH: 1.5, overhang: 0.55 }, palette));
    addEntrancePortico(chavara, 0, 2.4, 0, palette);
    chavara.position.set(18.5, 0, -7.5);
    groups.push(chavara);
  }

  // 7. Exam Centre
  {
    const exam = new THREE.Group();
    exam.userData.placeId = 'exam';
    buildMultiFloorBlock(exam, 9.2, 6.8, 2, 2.35, palette, palette.stuccoCream);
    exam.add(buildHippedRoof({ w: 9.2, d: 6.8, baseY: 4.7, roofH: 2.1, overhang: 0.5 }, palette));
    exam.position.set(-2, 0, -26);
    groups.push(exam);
  }

  // 8. MBA Campus
  {
    const mba = new THREE.Group();
    mba.userData.placeId = 'mba';

    const westTower = new THREE.Group();
    buildMultiFloorBlock(westTower, 9.2, 8.2, 8, 2.1, palette, palette.mbaWall);
    westTower.add(buildHippedRoof({ w: 9.2, d: 8.2, baseY: 16.8, roofH: 2.5, overhang: 0.55 }, palette));
    westTower.position.set(-10.5, 0, -3.5);
    mba.add(westTower);

    const eastTower = new THREE.Group();
    buildMultiFloorBlock(eastTower, 9.6, 8.8, 9, 2.15, palette, palette.mbaWall);
    eastTower.add(
      buildHippedRoof(
        { w: 9.6, d: 8.8, baseY: 19.35, roofH: 2.8, overhang: 0.6, hasClerestoryCap: true },
        palette
      )
    );
    eastTower.position.set(2.5, 0, -5.5);
    mba.add(eastTower);

    const southBlock = new THREE.Group();
    buildMultiFloorBlock(southBlock, 9.5, 7.6, 3, 2.1, palette, palette.mbaWall);
    southBlock.add(buildHippedRoof({ w: 9.5, d: 7.6, baseY: 6.3, roofH: 2.1, overhang: 0.5 }, palette));
    const terracePad = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.3, 2.6),
      palette.keRoofGreen
    );
    terracePad.position.y = 8.45;
    southBlock.add(terracePad);
    southBlock.position.set(13.5, 0, 5.5);
    mba.add(southBlock);

    mba.position.set(44, 0, -22);
    groups.push(mba);
  }

  // 9. Main Gate (Rajagiri Vidya Peetham Gateway)
  {
    const gate = new THREE.Group();
    gate.userData.placeId = 'gate';

    const roadSlab = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.08, 5.2), palette.asphaltRoad);
    roadSlab.position.set(0, 0.04, 0);
    roadSlab.receiveShadow = true;
    gate.add(roadSlab);

    const diamondApron = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.07, 2.7),
      palette.diamondPaver
    );
    diamondApron.position.set(0, 0.036, 3.05);
    diamondApron.receiveShadow = true;
    gate.add(diamondApron);

    [-4.9, 4.9].forEach((px) => {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.28, 1.72), palette.plinthStone);
      pBase.position.set(px, 0.14, 0);
      pBase.castShadow = true;
      pBase.receiveShadow = true;
      gate.add(pBase);

      const pLower = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 2.08, 1.48),
        palette.terracottaWall
      );
      pLower.position.set(px, 1.32, 0);
      pLower.castShadow = true;
      pLower.receiveShadow = true;
      gate.add(pLower);

      const pUpper = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.1, 1.44), palette.stuccoCream);
      pUpper.position.set(px, 3.41, 0);
      pUpper.castShadow = true;
      pUpper.receiveShadow = true;
      gate.add(pUpper);

      [-0.62, 0.62].forEach((ox) => {
        const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.08, 1.6), palette.terracottaWall);
        ribL.position.set(px + ox, 1.32, 0);
        ribL.castShadow = true;
        gate.add(ribL);

        const ribU = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 1.56), palette.stuccoCream);
        ribU.position.set(px + ox, 3.41, 0);
        ribU.castShadow = true;
        gate.add(ribU);
      });

      const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.28, 1.72), palette.stuccoWarm);
      pCap.position.set(px, 4.58, 0);
      pCap.castShadow = true;
      gate.add(pCap);
    });

    // Center Belfry Pier
    {
      const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.28, 1.72), palette.plinthStone);
      cBase.position.set(0, 0.14, 0);
      cBase.castShadow = true;
      cBase.receiveShadow = true;
      gate.add(cBase);

      const cLower = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 1.98, 1.52),
        palette.terracottaWall
      );
      cLower.position.set(0, 1.27, 0);
      cLower.castShadow = true;
      cLower.receiveShadow = true;
      gate.add(cLower);

      [-0.59, 0.59].forEach((ox) => {
        const jLower = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.42, 1.48),
          palette.terracottaWall
        );
        jLower.position.set(ox, 2.42, 0);
        jLower.castShadow = true;
        gate.add(jLower);

        const jUpper = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.92, 1.4), palette.stuccoCream);
        jUpper.position.set(ox, 3.55, 0);
        jUpper.castShadow = true;
        jUpper.receiveShadow = true;
        gate.add(jUpper);
      });

      const cCap = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.3, 1.74), palette.stuccoWarm);
      cCap.position.set(0, 4.58, 0);
      cCap.castShadow = true;
      gate.add(cCap);

      const bellRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.78, 8),
        palette.darkChassis
      );
      bellRod.position.set(0, 4.05, 0);
      gate.add(bellRod);

      const bellYoke = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.14), palette.darkChassis);
      bellYoke.position.set(0, 3.68, 0);
      gate.add(bellYoke);

      const bellGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0.78),
          new THREE.Vector2(0.14, 0.74),
          new THREE.Vector2(0.19, 0.58),
          new THREE.Vector2(0.24, 0.32),
          new THREE.Vector2(0.36, 0.12),
          new THREE.Vector2(0.44, 0.02),
          new THREE.Vector2(0.4, 0),
          new THREE.Vector2(0.32, 0.1),
          new THREE.Vector2(0, 0.55),
        ],
        22
      );
      const bell = new THREE.Mesh(bellGeo, palette.bronzeBell);
      bell.position.set(0, 2.9, 0);
      bell.castShadow = true;
      gate.add(bell);

      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), palette.bronzeBell);
      clapper.position.set(0, 2.86, 0);
      gate.add(clapper);

      [-1, 1].forEach((dir) => {
        const crestRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.48, 0.06, 28),
          palette.crestMaroon
        );
        crestRim.rotation.x = Math.PI / 2;
        crestRim.position.set(0, 1.38, dir * 0.78);
        gate.add(crestRim);

        const crestFace = new THREE.Mesh(new THREE.CircleGeometry(0.46, 28), palette.gateCrest);
        crestFace.position.set(0, 1.38, dir * 0.815);
        if (dir < 0) crestFace.rotation.y = Math.PI;
        gate.add(crestFace);
      });
    }

    const lintel1 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 1.66), palette.stuccoCream);
    lintel1.position.set(0, 4.92, 0);
    lintel1.castShadow = true;
    lintel1.receiveShadow = true;
    gate.add(lintel1);

    const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.14, 1.8), palette.stuccoWarm);
    lintel2.position.set(0, 5.16, 0);
    lintel2.castShadow = true;
    gate.add(lintel2);

    const frieze = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.62, 1.52), palette.stuccoCream);
    frieze.position.set(0, 5.52, 0);
    frieze.castShadow = true;
    gate.add(frieze);

    const louverGeo = new THREE.BoxGeometry(0.09, 0.58, 0.12);
    for (let tx = -4.25; tx <= 4.25; tx += 0.53) {
      if (Math.abs(tx) < 0.72) continue;
      [-0.78, 0.78].forEach((tz) => {
        const louver = new THREE.Mesh(louverGeo, palette.teakTimber);
        louver.position.set(tx, 5.52, tz);
        louver.castShadow = true;
        gate.add(louver);
      });
    }

    const corbelShape = new THREE.Shape();
    corbelShape.moveTo(0, 0);
    corbelShape.lineTo(0.16, 0);
    corbelShape.quadraticCurveTo(0.18, 0.45, 0.55, 0.72);
    corbelShape.lineTo(0.55, 0.85);
    corbelShape.lineTo(0, 0.85);
    corbelShape.closePath();
    const corbelGeo = new THREE.ExtrudeGeometry(corbelShape, { depth: 0.12, bevelEnabled: false });
    corbelGeo.translate(0, 0, -0.06);

    [-5.5, -4.3, -1.05, 1.05, 4.3, 5.5].forEach((cx) => {
      [-0.84, 0.84].forEach((cz) => {
        const bracket = new THREE.Mesh(corbelGeo, palette.teakTimber);
        bracket.position.set(cx, 5.12, cz);
        bracket.rotation.y = cz > 0 ? -Math.PI / 2 : Math.PI / 2;
        bracket.castShadow = true;
        gate.add(bracket);
      });
    });

    [-4.9, 4.9].forEach((px) => {
      const pav = new THREE.Group();
      pav.position.set(px, 0, 0);
      pav.add(
        buildHippedRoof(
          { w: 2.5, d: 2.05, baseY: 5.84, roofH: 1.05, overhang: 0.42, hasGabletVents: false },
          palette
        )
      );
      [-1, 1].forEach((dir) => {
        const gable = buildMiniGable(1.2, 0.72, 0.58, palette);
        gable.position.set(0, 5.84, dir * 1.15);
        if (dir < 0) gable.rotation.y = Math.PI;
        pav.add(gable);
      });
      gate.add(pav);
    });

    {
      const cCapBase = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 1.85), palette.stuccoCream);
      cCapBase.position.set(0, 5.9, 0);
      gate.add(cCapBase);
      gate.add(
        buildHippedRoof(
          { w: 2.95, d: 2.25, baseY: 6.02, roofH: 1.24, overhang: 0.46, hasGabletVents: false },
          palette
        )
      );
      [-1, 1].forEach((dir) => {
        const gable = buildMiniGable(1.42, 0.85, 0.68, palette);
        gable.position.set(0, 6.02, dir * 1.28);
        if (dir < 0) gable.rotation.y = Math.PI;
        gate.add(gable);
      });
    }

    [-2.45, 2.45].forEach((sx) => {
      const spanRoof = buildHippedRoof(
        { w: 2.9, d: 1.65, baseY: 5.82, roofH: 0.78, overhang: 0.34, hasGabletVents: false },
        palette
      );
      spanRoof.position.x = sx;
      gate.add(spanRoof);
    });

    [-0.98, 0.98].forEach((ez) => {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.08, 0.06), palette.whiteTrim);
      fascia.position.set(0, 5.76, ez);
      gate.add(fascia);
    });

    // Curved Wing Walls
    const wingWallShape = new THREE.Shape();
    wingWallShape.moveTo(0, 0);
    wingWallShape.lineTo(0, 2.35);
    wingWallShape.bezierCurveTo(1.25, 2.3, 2.25, 1.32, 3.85, 1.15);
    wingWallShape.lineTo(3.85, 0);
    wingWallShape.closePath();
    const wingWallGeo = new THREE.ExtrudeGeometry(wingWallShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    wingWallGeo.translate(0, 0, -0.21);

    const wingCapShape = new THREE.Shape();
    wingCapShape.moveTo(-0.04, 2.34);
    wingCapShape.bezierCurveTo(1.25, 2.29, 2.25, 1.31, 3.88, 1.14);
    wingCapShape.lineTo(3.88, 1.3);
    wingCapShape.bezierCurveTo(2.25, 1.47, 1.25, 2.45, -0.04, 2.5);
    wingCapShape.closePath();
    const wingCapGeo = new THREE.ExtrudeGeometry(wingCapShape, { depth: 0.56, bevelEnabled: false });
    wingCapGeo.translate(0, 0, -0.28);

    [-1, 1].forEach((dir) => {
      const wing = new THREE.Group();
      const stone = new THREE.Mesh(wingWallGeo, palette.plinthStone);
      stone.castShadow = true;
      stone.receiveShadow = true;
      wing.add(stone);

      const cap = new THREE.Mesh(wingCapGeo, palette.terracottaRidge);
      cap.castShadow = true;
      wing.add(cap);

      wing.position.set(dir * 5.65, 0, 0);
      if (dir < 0) wing.scale.x = -1;
      gate.add(wing);
    });

    // Swinging Metal Gate Leaves
    const buildGateLeaf = (dir: number): THREE.Group => {
      const leaf = new THREE.Group();
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.05), palette.darkChassis);
      botBar.position.set(dir * 0.76, 0.25, 0);
      leaf.add(botBar);

      const goldBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.05), palette.busYellow);
      goldBar.position.set(dir * 0.76, 1.05, 0);
      leaf.add(goldBar);

      for (let i = 0; i <= 7; i++) {
        const px = dir * (0.08 + i * 0.195);
        const ph = 1.45 + (i / 7) * 0.55;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, ph, 0.04), palette.darkChassis);
        bar.position.set(px, 0.22 + ph / 2, 0);
        leaf.add(bar);
      }
      return leaf;
    };

    (
      [
        [-4.12, 1, -1.15],
        [-0.84, -1, 1.15],
        [0.84, 1, -1.15],
        [4.12, -1, 1.15],
      ] as [number, number, number][]
    ).forEach(([lx, dir, rot]) => {
      const leaf = buildGateLeaf(dir);
      leaf.position.set(lx, 0, -0.35);
      leaf.rotation.y = rot;
      gate.add(leaf);
    });

    // Potted Shrubs
    const potGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.18, 0),
        new THREE.Vector2(0.26, 0.25),
        new THREE.Vector2(0.28, 0.42),
        new THREE.Vector2(0.22, 0.52),
        new THREE.Vector2(0.3, 0.58),
        new THREE.Vector2(0.24, 0.6),
      ],
      14
    );
    const shrubGeo = new THREE.DodecahedronGeometry(0.36, 1);
    (
      [
        [-0.82, 0.96],
        [0.82, 0.96],
        [-6.35, 0.58],
        [-7.55, 0.58],
        [-8.75, 0.58],
        [6.35, 0.58],
        [7.55, 0.58],
        [8.75, 0.58],
      ] as Vec2Tuple[]
    ).forEach(([px, pz]) => {
      const pot = new THREE.Mesh(potGeo, palette.terracottaRidge);
      pot.position.set(px, 0, pz);
      pot.castShadow = true;
      gate.add(pot);

      const shrub = new THREE.Mesh(shrubGeo, palette.grassField);
      shrub.position.set(px, 0.78, pz);
      shrub.scale.set(1.05, 1.25, 1.05);
      shrub.castShadow = true;
      gate.add(shrub);
    });

    gate.position.set(30, 0, 38);
    groups.push(gate);
  }

  // 10. Roundabout
  {
    const round = new THREE.Group();
    round.userData.placeId = 'round';
    const outerAsphalt = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.3, 0.14, 36),
      palette.asphaltRoad
    );
    outerAsphalt.position.y = 0.07;
    outerAsphalt.receiveShadow = true;
    round.add(outerAsphalt);

    const islandCurb = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.7, 0.24, 32),
      palette.plinthStone
    );
    islandCurb.position.y = 0.12;
    islandCurb.receiveShadow = true;
    round.add(islandCurb);

    const islandGrass = new THREE.Mesh(
      new THREE.CylinderGeometry(3.35, 3.35, 0.28, 32),
      palette.grassField
    );
    islandGrass.position.y = 0.15;
    islandGrass.receiveShadow = true;
    round.add(islandGrass);

    round.position.set(30, 0, 22);
    groups.push(round);
  }

  // 11. Bus Bay
  {
    const busBay = new THREE.Group();
    busBay.userData.placeId = 'bus';

    const tarmac = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.12, 9.6), palette.asphaltRoad);
    tarmac.position.y = 0.06;
    tarmac.receiveShadow = true;
    busBay.add(tarmac);

    [-2.2, 2.2].forEach((rowZ) => {
      for (let i = 0; i < 5; i++) {
        const bus = new THREE.Group();
        const bx = -4.1 + i * 2.05;

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.3, 3.6), palette.busYellow);
        body.position.y = 0.95;
        body.castShadow = true;
        body.receiveShadow = true;
        bus.add(body);

        const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.13, 3.35), palette.whiteTrim);
        roofCap.position.y = 1.66;
        bus.add(roofCap);

        const sideWin = new THREE.Mesh(
          new THREE.BoxGeometry(1.19, 0.42, 2.95),
          palette.windowGlass
        );
        sideWin.position.y = 1.2;
        bus.add(sideWin);

        const windshield = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 0.48, 0.08),
          palette.windowGlass
        );
        windshield.position.set(0, 1.2, 1.81);
        bus.add(windshield);

        bus.position.set(bx, 0.08, rowZ);
        bus.rotation.y = 0.22;
        busBay.add(bus);
      }
    });

    const shelter = new THREE.Group();
    [-3.6, 0, 3.6].forEach((sx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2, 0.22), palette.plinthStone);
      post.position.set(sx, 1, 0);
      post.castShadow = true;
      shelter.add(post);
    });
    shelter.add(
      buildHippedRoof(
        { w: 8.6, d: 2.6, baseY: 2, roofH: 0.95, overhang: 0.25, hasGabletVents: false },
        palette
      )
    );
    shelter.position.set(0, 0, -6.2);
    busBay.add(shelter);

    busBay.position.set(-28, 0, 15);
    groups.push(busBay);
  }

  // 12. Cricket Ground
  {
    const cricket = new THREE.Group();
    cricket.userData.placeId = 'cricket';
    const oval = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 48), palette.grassField);
    oval.scale.set(9.5, 1, 23.5);
    oval.position.y = 0.05;
    oval.receiveShadow = true;
    cricket.add(oval);

    const boundary = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 0.895, 48),
      palette.roadStripe
    );
    boundary.rotation.x = -Math.PI / 2;
    boundary.scale.set(9.5, 23.5, 1);
    boundary.position.y = 0.12;
    cricket.add(boundary);

    const pitch = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 10.2), palette.sandPitch);
    pitch.position.y = 0.11;
    pitch.receiveShadow = true;
    cricket.add(pitch);

    cricket.position.set(-52.5, 0, -23.5);
    groups.push(cricket);
  }

  // 13. Football Ground
  {
    const football = new THREE.Group();
    football.userData.placeId = 'football';
    const field = new THREE.Mesh(new THREE.BoxGeometry(18, 0.1, 11.4), palette.grassField);
    field.position.y = 0.05;
    field.receiveShadow = true;
    football.add(field);

    const northBerm = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.18, 0.28), palette.soilEdge);
    northBerm.position.set(0, 0.09, -6.45);
    northBerm.receiveShadow = true;
    football.add(northBerm);

    const addLine = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), palette.roadStripe);
      m.position.set(x, 0.13, z);
      football.add(m);
    };

    addLine(16.4, 0.18, 0, -4.7);
    addLine(16.4, 0.18, 0, 4.7);
    addLine(0.18, 9.4, -8.2, 0);
    addLine(0.18, 9.4, 8.2, 0);
    addLine(0.18, 9.4, 0, 0);

    [-1, 1].forEach((dir) => {
      const gx = dir * 8.2;
      addLine(2.7, 0.16, gx - dir * 1.35, -2.9);
      addLine(2.7, 0.16, gx - dir * 1.35, 2.9);
      addLine(0.16, 5.8, gx - dir * 2.7, 0);
      addLine(1.1, 0.15, gx - dir * 0.55, -1.55);
      addLine(1.1, 0.15, gx - dir * 0.55, 1.55);
      addLine(0.15, 3.1, gx - dir * 1.1, 0);
    });

    const centerCircle = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.9, 36), palette.roadStripe);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.y = 0.14;
    football.add(centerCircle);

    [-8.2, 8.2].forEach((gx) => {
      const crossbar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8),
        palette.whiteTrim
      );
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(gx, 1.35, 0);
      football.add(crossbar);

      [-1.4, 1.4].forEach((gz) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 1.35, 8),
          palette.whiteTrim
        );
        post.position.set(gx, 0.675, gz);
        football.add(post);
      });
    });

    football.position.set(-52.5, 0, 7.2);
    groups.push(football);
  }

  // 14. Volleyball Court
  {
    const volley = new THREE.Group();
    volley.userData.placeId = 'volleyball';
    const sand = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.1, 9.4), palette.sandPitch);
    sand.position.y = 0.05;
    sand.receiveShadow = true;
    volley.add(sand);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.06, 9.7), palette.plinthStone);
    curb.position.y = 0.03;
    curb.receiveShadow = true;
    volley.add(curb);

    const addLine = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), palette.roadStripe);
      m.position.set(x, 0.115, z);
      volley.add(m);
    };
    addLine(4.2, 0.12, 0, -4.1);
    addLine(4.2, 0.12, 0, 4.1);
    addLine(0.12, 8.2, -2.1, 0);
    addLine(0.12, 8.2, 2.1, 0);
    addLine(4.2, 0.12, 0, 0);
    addLine(4.2, 0.1, 0, -1.4);
    addLine(4.2, 0.1, 0, 1.4);

    [-2.35, 2.35].forEach((px) => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.55, 8),
        palette.whiteTrim
      );
      pole.position.set(px, 0.78, 0);
      pole.castShadow = true;
      volley.add(pole);
    });
    const tape = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.08, 0.06), palette.whiteTrim);
    tape.position.set(0, 1.48, 0);
    volley.add(tape);
    const net = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.55, 0.03), palette.windowGlass);
    net.position.set(0, 1.18, 0);
    volley.add(net);

    volley.position.set(-59.5, 0, 32.5);
    groups.push(volley);
  }

  // 15. West Car Parking
  {
    const westPark = new THREE.Group();
    westPark.userData.placeId = 'west-parking';
    const border = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.08, 24.1), palette.soilEdge);
    border.position.y = 0.04;
    border.receiveShadow = true;
    westPark.add(border);

    const surface = new THREE.Mesh(new THREE.BoxGeometry(12, 0.1, 23.7), palette.sandPitch);
    surface.position.y = 0.055;
    surface.receiveShadow = true;
    westPark.add(surface);

    westPark.position.set(-48.8, 0, 26.85);
    groups.push(westPark);
  }

  // 16. Basketball Courts (Twin Courts)
  {
    const bball = new THREE.Group();
    bball.userData.placeId = 'basketball';
    const pad = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.08, 9.6), palette.plinthStone);
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    bball.add(pad);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.1, 9), palette.asphaltRoad);
    apron.position.y = 0.05;
    apron.receiveShadow = true;
    bball.add(apron);

    const addLine = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), palette.roadStripe);
      m.position.set(x, 0.125, z);
      bball.add(m);
    };

    [-2.55, 2.55].forEach((cx) => {
      const acrylic = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.02, 8.2),
        palette.terracottaRidge
      );
      acrylic.position.set(cx, 0.105, 0);
      acrylic.receiveShadow = true;
      bball.add(acrylic);

      addLine(4.2, 0.1, cx, -4.1);
      addLine(4.2, 0.1, cx, 4.1);
      addLine(0.1, 8.2, cx - 2.1, 0);
      addLine(0.1, 8.2, cx + 2.1, 0);
      addLine(4.2, 0.1, cx, 0);

      const centerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.65, 24),
        palette.roadStripe
      );
      centerRing.rotation.x = -Math.PI / 2;
      centerRing.position.set(cx, 0.13, 0);
      bball.add(centerRing);

      [-1, 1].forEach((dir) => {
        const endZ = dir * 4.1;
        const keyPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, 1.85), palette.keRoofGreen);
        keyPad.position.set(cx, 0.115, endZ - dir * 0.925);
        bball.add(keyPad);

        addLine(1.4, 0.09, cx, endZ - dir * 1.85);
        addLine(0.09, 1.85, cx - 0.7, endZ - dir * 0.925);
        addLine(0.09, 1.85, cx + 0.7, endZ - dir * 0.925);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.07, 1.85, 8),
          palette.darkChassis
        );
        pole.position.set(cx, 0.93, endZ + dir * 0.25);
        pole.castShadow = true;
        bball.add(pole);

        const board = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.6, 0.06), palette.whiteTrim);
        board.position.set(cx, 1.72, endZ - dir * 0.12);
        board.castShadow = true;
        bball.add(board);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 16), palette.busYellow);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(cx, 1.54, endZ - dir * 0.32);
        bball.add(rim);
      });
    });

    bball.position.set(-30, 0, 32.5);
    groups.push(bball);
  }

  // 17. Parking
  {
    const parking = new THREE.Group();
    parking.userData.placeId = 'parking';
    const tarmac = new THREE.Mesh(new THREE.BoxGeometry(15, 0.12, 9.6), palette.asphaltRoad);
    tarmac.position.y = 0.06;
    tarmac.receiveShadow = true;
    parking.add(tarmac);

    const shed = new THREE.Group();
    shed.add(
      buildHippedRoof(
        { w: 13, d: 2.6, baseY: 1.9, roofH: 0.75, overhang: 0.25, hasGabletVents: false },
        palette
      )
    );
    [-5.5, 0, 5.5].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.9, 0.22), palette.plinthStone);
      post.position.set(px, 0.95, 0);
      shed.add(post);
    });
    shed.position.set(0, 0, -2.6);
    parking.add(shed);

    for (let sx = -5; sx <= 5; sx += 2.5) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 3.2), palette.roadStripe);
      bay.position.set(sx, 0.13, 2.2);
      parking.add(bay);
    }

    parking.position.set(44, 0, 15);
    groups.push(parking);
  }

  // 18. Chaya Peddika Kiosk + Cafe Tables
  {
    const chaya = new THREE.Group();
    chaya.userData.placeId = 'chaya-peddika';

    const base = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 3.2), palette.plinthStone);
    base.position.y = 0.04;
    base.receiveShadow = true;
    chaya.add(base);

    const patio = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.04, 2.95), palette.brickPaver);
    patio.position.y = 0.095;
    patio.receiveShadow = true;
    chaya.add(patio);

    const kiosk = new THREE.Group();
    kiosk.position.set(0, 0.11, -0.78);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.92, 1.05), palette.terracottaWall);
    counter.position.y = 0.46;
    counter.castShadow = true;
    counter.receiveShadow = true;
    kiosk.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.08, 1.22), palette.stuccoWarm);
    counterTop.position.set(0, 0.95, 0.04);
    counterTop.castShadow = true;
    kiosk.add(counterTop);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.05, 0.14), palette.stuccoCream);
    backWall.position.set(0, 1.48, -0.44);
    backWall.castShadow = true;
    kiosk.add(backWall);

    const backGlow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.06), palette.lobbyGlow);
    backGlow.position.set(0, 1.42, -0.35);
    kiosk.add(backGlow);

    (
      [
        [-1.08, -0.44],
        [1.08, -0.44],
        [-1.08, 0.44],
        [1.08, 0.44],
      ] as Vec2Tuple[]
    ).forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.06, 0.11), palette.teakTimber);
      post.position.set(px, 1.48, pz);
      post.castShadow = true;
      kiosk.add(post);
    });

    const samovar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.15, 0.34, 14),
      palette.bronzeBell
    );
    samovar.position.set(-0.65, 1.16, 0.25);
    samovar.castShadow = true;
    kiosk.add(samovar);

    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.22, 10),
      palette.windowGlass
    );
    jar.position.set(0.62, 1.1, 0.28);
    kiosk.add(jar);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.06), palette.chayaSign);
    sign.position.set(0, 1.88, 0.5);
    sign.castShadow = true;
    kiosk.add(sign);

    kiosk.add(
      buildHippedRoof(
        { w: 2.35, d: 1.25, baseY: 2.02, roofH: 0.72, overhang: 0.34, hasGabletVents: false },
        palette
      )
    );
    chaya.add(kiosk);

    [-0.92, 0.92].forEach((tx) => {
      const tableGroup = new THREE.Group();
      tableGroup.position.set(tx, 0.115, 0.72);

      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.04, 14),
        palette.darkChassis
      );
      foot.position.y = 0.02;
      tableGroup.add(foot);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10),
        palette.darkChassis
      );
      stem.position.y = 0.33;
      stem.castShadow = true;
      tableGroup.add(stem);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 18), palette.stuccoWarm);
      top.position.y = 0.65;
      top.castShadow = true;
      top.receiveShadow = true;
      tableGroup.add(top);

      [-0.12, 0.11].forEach((cx, idx) => {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.028, 0.07, 8),
          palette.whiteTrim
        );
        cup.position.set(cx, 0.71, idx === 0 ? 0.08 : -0.1);
        tableGroup.add(cup);
      });

      [0.45, 2.55, 4.6].forEach((ang) => {
        const chair = new THREE.Group();
        const dist = 0.56;
        chair.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        chair.rotation.y = -ang + Math.PI / 2;

        const seat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12),
          palette.terracottaWall
        );
        seat.position.y = 0.38;
        seat.castShadow = true;
        chair.add(seat);

        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.035, 0.38, 8),
          palette.darkChassis
        );
        leg.position.y = 0.19;
        chair.add(leg);

        const back = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.035), palette.teakTimber);
        back.position.set(0, 0.54, -0.14);
        back.castShadow = true;
        chair.add(back);

        tableGroup.add(chair);
      });

      chaya.add(tableGroup);
    });

    chaya.position.set(24.5, 0, 14.5);
    chaya.rotation.y = -0.52;
    groups.push(chaya);
  }

  // 19. Rajagiri Valley Road Hit Volume
  {
    const valley = new THREE.Group();
    valley.userData.placeId = 'valley-road';
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    hitMat.userData.ownedByBuilder = true;
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(128, 0.2, 5.5),
      hitMat
    );
    hitBox.position.set(-48, 0.1, 0);
    valley.add(hitBox);
    valley.position.set(48, 0, 43);
    groups.push(valley);
  }

  return groups;
}

function buildStripPath(
  pts: Vec2Tuple[],
  width: number,
  y: number,
  material: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const seg = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, len), material);
    seg.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    seg.rotation.y = angle;
    seg.receiveShadow = true;
    group.add(seg);

    const capStart = new THREE.Mesh(
      new THREE.CylinderGeometry(width / 2, width / 2, 0.08, 16),
      material
    );
    capStart.position.set(x1, y, z1);
    capStart.receiveShadow = true;
    group.add(capStart);
  }

  const last = pts[pts.length - 1];
  const capEnd = new THREE.Mesh(
    new THREE.CylinderGeometry(width / 2, width / 2, 0.08, 16),
    material
  );
  capEnd.position.set(last[0], y, last[1]);
  capEnd.receiveShadow = true;
  group.add(capEnd);

  return group;
}

function addDashedCenterLine(
  parent: THREE.Object3D,
  pts: Vec2Tuple[],
  y: number,
  material: THREE.Material
): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const count = Math.max(2, Math.floor(len / 2.4));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.95), material);
      dash.position.set(x1 + dx * t, y, z1 + dz * t);
      dash.rotation.y = angle;
      parent.add(dash);
    }
  }
}

export function buildCampusSceneEnvironment(
  palette: CampusMaterialPalette,
  isDark = true
): THREE.Group {
  const env = new THREE.Group();

  const outerPlaneMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x18262e : 0xb8d3bc,
    roughness: 0.98,
    metalness: 0,
  });
  outerPlaneMat.userData.ownedByBuilder = true;
  const outerPlane = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), outerPlaneMat);
  outerPlane.rotation.x = -Math.PI / 2;
  outerPlane.position.y = -4.2;
  outerPlane.receiveShadow = true;
  env.add(outerPlane);

  const earthSlab = new THREE.Mesh(new THREE.BoxGeometry(132, 4.2, 96), palette.soilEdge);
  earthSlab.position.set(0, -2.12, 0);
  earthSlab.receiveShadow = true;
  env.add(earthSlab);

  const campusTurf = new THREE.Mesh(new THREE.BoxGeometry(132, 0.16, 96), palette.grassTurf);
  campusTurf.position.set(0, -0.08, 0);
  campusTurf.receiveShadow = true;
  env.add(campusTurf);

  // Chitrapuzha River & NW Bend
  const river = new THREE.Mesh(new THREE.BoxGeometry(108.9, 0.18, 12), palette.waterSurface);
  river.position.set(11.95, -0.02, -42);
  river.receiveShadow = true;
  env.add(river);

  const nwSoil = new THREE.Mesh(new THREE.BoxGeometry(24, 4.2, 6), palette.soilEdge);
  nwSoil.position.set(-54, -2.12, -51);
  nwSoil.receiveShadow = true;
  env.add(nwSoil);

  const nwTurf = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 6), palette.grassTurf);
  nwTurf.position.set(-54, -0.08, -51);
  nwTurf.receiveShadow = true;
  env.add(nwTurf);

  const nwWater = new THREE.Mesh(new THREE.BoxGeometry(24.2, 0.18, 6.2), palette.waterSurface);
  nwWater.position.set(-54.1, -0.02, -51.2);
  nwWater.receiveShadow = true;
  env.add(nwWater);

  // Mini Canal & Bridges
  const canalPts: Vec2Tuple[] = [
    [-40.5, 39.2],
    [-40.5, 10],
    [-40.5, -14],
    [-41.8, -28],
    [-42.5, -42],
  ];
  env.add(buildStripPath(canalPts, 3.3, 0.02, palette.soilEdge));
  env.add(buildStripPath(canalPts, 2.2, 0.05, palette.waterSurface));

  const culvertBridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 2.6), palette.plinthStone);
  culvertBridge.position.set(-40.5, 0.14, 12);
  culvertBridge.castShadow = true;
  culvertBridge.receiveShadow = true;
  env.add(culvertBridge);

  const walkBridge = new THREE.Group();
  const wbDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 1.75), palette.plinthStone);
  wbDeck.position.y = 0.15;
  wbDeck.castShadow = true;
  wbDeck.receiveShadow = true;
  walkBridge.add(wbDeck);

  const wbPaver = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.04, 1.25), palette.brickPaver);
  wbPaver.position.y = 0.27;
  wbPaver.receiveShadow = true;
  walkBridge.add(wbPaver);

  [-0.78, 0.78].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.36, 0.12), palette.whiteTrim);
    rail.position.set(0, 0.42, rz);
    rail.castShadow = true;
    walkBridge.add(rail);
  });
  walkBridge.position.set(-40.5, 0, 24.5);
  env.add(walkBridge);

  // Landscaped Ponds
  const pond1 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.14, 28), palette.waterSurface);
  pond1.scale.set(1.15, 1, 0.78);
  pond1.position.set(20, 0.02, 7);
  pond1.rotation.y = 0.35;
  pond1.receiveShadow = true;
  env.add(pond1);

  const pond1Rim = new THREE.Mesh(new THREE.TorusGeometry(2.34, 0.18, 8, 28), palette.plinthStone);
  pond1Rim.rotation.x = Math.PI / 2;
  pond1Rim.scale.set(1.15, 0.78, 1);
  pond1Rim.position.set(20, 0.06, 7);
  pond1Rim.rotation.z = -0.35;
  env.add(pond1Rim);

  const pond2 = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.14, 28), palette.waterSurface);
  pond2.scale.set(1.35, 1, 0.72);
  pond2.position.set(-5, 0.02, 32.5);
  pond2.receiveShadow = true;
  env.add(pond2);

  const pond2Rim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.2, 8, 28), palette.plinthStone);
  pond2Rim.rotation.x = Math.PI / 2;
  pond2Rim.scale.set(1.35, 0.72, 1);
  pond2Rim.position.set(-5, 0.06, 32.5);
  env.add(pond2Rim);

  // Rajagiri Valley Road
  const valleyPts: Vec2Tuple[] = [
    [-64, 43],
    [64, 43],
  ];
  env.add(buildStripPath(valleyPts, 6.2, 0.03, palette.plinthStone));
  env.add(buildStripPath(valleyPts, 5.2, 0.05, palette.asphaltRoad));
  addDashedCenterLine(env, valleyPts, 0.1, palette.roadStripe);

  // Compound Wall & West Car Parking Gates
  {
    const wallGroup = new THREE.Group();
    const addWallSeg = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const ang = Math.atan2(dz, dx);

      const segGroup = new THREE.Group();
      segGroup.position.set(mx, 0, mz);
      segGroup.rotation.y = -ang;

      const body = new THREE.Mesh(new THREE.BoxGeometry(len, 1.15, 0.36), palette.plinthStone);
      body.position.y = 0.575;
      body.castShadow = true;
      body.receiveShadow = true;
      segGroup.add(body);

      const coping = new THREE.Mesh(
        new THREE.BoxGeometry(len + 0.08, 0.14, 0.48),
        palette.terracottaRidge
      );
      coping.position.y = 1.22;
      coping.castShadow = true;
      segGroup.add(coping);

      wallGroup.add(segGroup);
    };

    const addWallPillar = (px: number, pz: number) => {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.42, 0.54), palette.stuccoWarm);
      shaft.position.set(px, 0.71, pz);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      wallGroup.add(shaft);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.24, 4), palette.terracottaRidge);
      cap.position.set(px, 1.54, pz);
      cap.rotation.y = Math.PI / 4;
      cap.castShadow = true;
      wallGroup.add(cap);
    };

    addWallSeg(39.5, 38, 39.5, 40);
    addWallSeg(20.5, 38, 20.5, 40);
    addWallPillar(39.5, 40);
    addWallPillar(20.5, 40);

    addWallSeg(39.5, 40, 63, 40);
    [44.2, 48.9, 53.6, 58.3, 63].forEach((px) => addWallPillar(px, 40));

    addWallSeg(20.5, 40, -46.2, 40);
    for (let px = 15.8; px >= -42.5; px -= 4.8) {
      if (Math.abs(px + 40.5) < 1.1) continue;
      addWallPillar(px, 40);
    }

    addWallSeg(-50.8, 40, -63, 40);
    addWallPillar(-56.9, 40);
    addWallPillar(-63, 40);

    (
      [
        { x: -46.2, dir: -1, rot: 1.2 },
        { x: -50.8, dir: 1, rot: -1.2 },
      ] as const
    ).forEach(({ x: gx, dir, rot }) => {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.84), palette.plinthStone);
      pBase.position.set(gx, 0.12, 40);
      pBase.castShadow = true;
      wallGroup.add(pBase);

      const pLow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.86, 0.72), palette.terracottaWall);
      pLow.position.set(gx, 0.67, 40);
      pLow.castShadow = true;
      wallGroup.add(pLow);

      const pHigh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.68), palette.stuccoCream);
      pHigh.position.set(gx, 1.47, 40);
      pHigh.castShadow = true;
      wallGroup.add(pHigh);

      const pCap = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.32, 4), palette.terracottaRidge);
      pCap.position.set(gx, 2, 40);
      pCap.rotation.y = Math.PI / 4;
      pCap.castShadow = true;
      wallGroup.add(pCap);

      const leaf = new THREE.Group();
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.05), palette.darkChassis);
      rail1.position.set(dir * 0.88, 1.25, 0);
      leaf.add(rail1);

      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.05), palette.busYellow);
      rail2.position.set(dir * 0.88, 0.72, 0);
      leaf.add(rail2);

      for (let b = 0; b <= 6; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), palette.darkChassis);
        bar.position.set(dir * (0.12 + b * 0.25), 0.72, 0);
        leaf.add(bar);
      }

      leaf.position.set(gx + dir * 0.36, 0, 39.82);
      leaf.rotation.y = rot;
      wallGroup.add(leaf);
    });

    env.add(wallGroup);
  }

  // Primary & Secondary Campus Roads
  const primaryRoads: Vec2Tuple[][] = [
    [
      [30, 34.2],
      [30, 29],
    ],
    [
      [23, 22],
      [12, 24.5],
      [-13.5, 24.5],
    ],
    [
      [30, 15],
      [30, 1.5],
      [14, 1.5],
      [9.2, 1.5],
    ],
    [
      [37, 22],
      [54, 22],
      [54, -4],
      [46, -14],
    ],
  ];

  const secondaryRoads: Vec2Tuple[][] = [
    [
      [9.2, 1.5],
      [6.2, -0.4],
      [4.5, -2],
      [1.8, -2.8],
    ],
    [
      [1.8, -2.8],
      [0.2, -5.6],
      [-2.5, -6.1],
      [-5.3, -4.1],
      [-5.5, -0.6],
      [-2.5, -0.1],
      [0.5, -0.9],
      [1.8, -2.8],
    ],
    [
      [-5.5, -0.6],
      [-9.1, 1.25],
      [-12, 5.4],
      [-13.5, 11.5],
      [-13.5, 24.5],
    ],
    [
      [-13.5, 15],
      [-22.4, 15],
    ],
    [
      [-48.5, 43],
      [-48.5, 38.6],
    ],
    [
      [27.55, 42.2],
      [27.55, 35.8],
      [30, 34.2],
    ],
    [
      [32.45, 42.2],
      [32.45, 35.8],
      [30, 34.2],
    ],
    [
      [-37.5, -16.5],
      [-37.5, -4.5],
      [-33, -3],
      [-25.5, -3],
      [-22.5, 2],
      [-16.5, 6],
      [-12, 5.4],
    ],
  ];

  primaryRoads.forEach((pts) => {
    env.add(buildStripPath(pts, 4.1, 0.03, palette.plinthStone));
    env.add(buildStripPath(pts, 3.4, 0.05, palette.asphaltRoad));
    addDashedCenterLine(env, pts, 0.1, palette.roadStripe);
  });

  secondaryRoads.forEach((pts) => {
    env.add(buildStripPath(pts, 3, 0.03, palette.plinthStone));
    env.add(buildStripPath(pts, 2.4, 0.05, palette.asphaltRoad));
    addDashedCenterLine(env, pts, 0.1, palette.roadStripe);
  });

  const allRoads = [...primaryRoads, ...secondaryRoads];

  // Brick Forecourts & Walkways
  (
    [
      [
        [3, 24.5],
        [1.6, 21],
        [0, 17],
      ],
      [
        [18.5, -3.8],
        [18.5, 1.5],
      ],
      [
        [9.5, -3.4],
        [9.5, 1.5],
      ],
    ] as Vec2Tuple[][]
  ).forEach((pts) => {
    env.add(buildStripPath(pts, 2.2, 0.04, palette.brickPaver));
  });

  const brickWalks: Vec2Tuple[][] = [
    [
      [-13.5, 24.5],
      [-25, 24.5],
      [-38.4, 24.5],
    ],
    [
      [-42.6, 24.5],
      [-43.2, 24.5],
    ],
    [
      [-30, 24.5],
      [-30, 27.7],
    ],
  ];
  brickWalks.forEach((pts) => {
    env.add(buildStripPath(pts, 1.55, 0.03, palette.plinthStone));
    env.add(buildStripPath(pts, 1.15, 0.05, palette.brickPaver));
  });

  // Procedural Instanced Canopy Trees & Coconut Palms
  const exclusions: [number, number, number, number][] = [
    [0, 10, 11, 10.5],
    [-28, -18, 15, 13],
    [-12, -6, 11, 10],
    [-2, -3, 4.5, 4],
    [18.5, -7.5, 7.5, 5.5],
    [9.5, -7.8, 3.5, 6],
    [-2, -26, 6, 5],
    [44, -22, 18, 12],
    [30, 38, 10.6, 5.2],
    [30, 22, 8.5, 8.5],
    [-28, 15, 7.5, 7.5],
    [-52.5, -23.5, 10.2, 24.5],
    [-52.5, 7.2, 10, 6.8],
    [-59.5, 32.5, 3.8, 5.6],
    [-48.8, 26.85, 7, 12.8],
    [-30, 32.5, 6.8, 6],
    [44, 15, 9, 6.5],
    [20, 7, 3.6, 2.8],
    [24.5, 14.5, 2.8, 2.4],
    [-5, 32.5, 6, 4],
  ];

  const distToSeg = (px: number, pz: number, a: Vec2Tuple, b: Vec2Tuple): number => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lenSq = dx * dx + dz * dz;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / lenSq));
    return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
  };

  let seed = 108;
  const rand = () => (seed = (seed * 16807) % 0x7fffffff) / 0x7fffffff;

  const palms: { x: number; z: number; s: number; rot: number }[] = [
    { x: 30, z: 22, s: 1.3, rot: 0.4 },
    { x: 28.8, z: 22.8, s: 0.95, rot: 2.1 },
    { x: 14.8, z: 13.5, s: 1.1, rot: 0.8 },
    { x: 19.5, z: 17.5, s: 1, rot: 1.9 },
    { x: 5.5, z: 20.5, s: 1.05, rot: 2.8 },
  ];
  const canopies: { x: number; z: number; s: number }[] = [];

  for (let z = 38.5; z >= 0.4; z -= 2.55) {
    if ((z > 10.3 && z < 13.7) || (z > 22.3 && z < 26.7)) continue;
    const jx = (rand() - 0.5) * 0.7;
    const jz = (rand() - 0.5) * 0.6;
    const x = -38.4 + jx;
    const pz = z + jz;
    const s = 0.88 + rand() * 0.42;
    if (rand() < 0.48) {
      palms.push({ x, z: pz, s, rot: rand() * Math.PI * 2 });
    } else {
      canopies.push({ x, z: pz, s });
    }
  }

  [26.8, 14.8, 8.6, 3.8].forEach((z) => {
    const s = 0.85 + rand() * 0.35;
    if (rand() < 0.5) {
      palms.push({ x: -42.3, z, s, rot: rand() * Math.PI * 2 });
    } else {
      canopies.push({ x: -42.3, z, s });
    }
  });

  const avoidPolylines = [...allRoads, ...brickWalks, valleyPts, canalPts];
  for (let i = 0; i < 420; i++) {
    const x = -56 + rand() * 116;
    const z = -34 + rand() * 72;
    if (z < -34 || z > 38) continue;
    if (exclusions.some(([ex, ez, hw, hd]) => Math.abs(x - ex) < hw + 1.5 && Math.abs(z - ez) < hd + 1.5)) {
      continue;
    }
    if (avoidPolylines.some((poly) => poly.slice(1).some((pt, idx) => distToSeg(x, z, poly[idx], pt) < 3.6))) {
      continue;
    }
    const s = 0.78 + rand() * 0.48;
    if (rand() < 0.44) {
      palms.push({ x, z, s, rot: rand() * Math.PI * 2 });
    } else {
      canopies.push({ x, z, s });
    }
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.95 });
  trunkMat.userData.ownedByBuilder = true;
  const canopyMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x2c5c3a : 0x3f8d50,
    roughness: 0.88,
  });
  canopyMat.userData.ownedByBuilder = true;
  const frondMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x3c754a : 0x56a662,
    roughness: 0.85,
  });
  frondMat.userData.ownedByBuilder = true;

  if (canopies.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.8, 7);
    trunkGeo.translate(0, 0.9, 0);
    const crownGeo = new THREE.DodecahedronGeometry(1.15, 1);
    crownGeo.translate(0, 2.35, 0);

    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, canopies.length);
    const crownMesh = new THREE.InstancedMesh(crownGeo, canopyMat, canopies.length);
    trunkMesh.castShadow = true;
    crownMesh.castShadow = true;
    crownMesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    canopies.forEach((c, idx) => {
      dummy.position.set(c.x, 0, c.z);
      dummy.scale.set(c.s, c.s, c.s);
      dummy.rotation.y = idx * 1.1;
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, dummy.matrix);
      crownMesh.setMatrixAt(idx, dummy.matrix);

      color.setHSL(0.34 + (idx % 5) * 0.012, 0.45, isDark ? 0.28 : 0.44);
      crownMesh.setColorAt(idx, color);
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
    trunkMesh.computeBoundingSphere();
    crownMesh.computeBoundingSphere();
    env.add(trunkMesh, crownMesh);
  }

  if (palms.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.1, 0.2, 3.6, 6);
    palmTrunkGeo.translate(0, 1.8, 0);
    const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, palms.length);
    palmTrunks.castShadow = true;

    const frondGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
    frondGeo.scale(0.55, 1, 0.2);
    frondGeo.rotateX(Math.PI * 0.38);
    frondGeo.translate(0, 0, 0.95);
    const palmFronds = new THREE.InstancedMesh(frondGeo, frondMat, palms.length * 6);
    palmFronds.castShadow = true;

    const dummy = new THREE.Object3D();
    palms.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0.06, p.rot, 0.04);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      palmTrunks.setMatrixAt(idx, dummy.matrix);

      for (let f = 0; f < 6; f++) {
        dummy.position.set(p.x, 3.5 * p.s, p.z);
        dummy.rotation.set(0, p.rot + (f * Math.PI) / 3, 0);
        dummy.scale.set(p.s, p.s, p.s);
        dummy.updateMatrix();
        palmFronds.setMatrixAt(idx * 6 + f, dummy.matrix);
      }
    });
    palmTrunks.instanceMatrix.needsUpdate = true;
    palmFronds.instanceMatrix.needsUpdate = true;
    palmTrunks.computeBoundingSphere();
    palmFronds.computeBoundingSphere();
    env.add(palmTrunks, palmFronds);
  }

  return env;
}

export function disposeObjectSubtree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh instanceof THREE.InstancedMesh) {
      mesh.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          if (m instanceof THREE.Material && m.userData?.ownedByBuilder) {
            m.dispose();
          }
        });
      } else if (mesh.material instanceof THREE.Material && mesh.material.userData?.ownedByBuilder) {
        mesh.material.dispose();
      }
    }
  });
}
