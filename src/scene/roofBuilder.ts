import * as THREE from 'three';
import type { CampusMaterialLibrary } from './materials';

function pushTri(
  pos: number[],
  uv: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  uvScale = 0.28,
) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  uv.push(
    (a[0] + a[2]) * uvScale,
    a[1] * uvScale * 1.4,
    (b[0] + b[2]) * uvScale,
    b[1] * uvScale * 1.4,
    (c[0] + c[2]) * uvScale,
    c[1] * uvScale * 1.4,
  );
}

function pushQuad(
  pos: number[],
  uv: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number],
  uvScale = 0.28,
) {
  pushTri(pos, uv, a, b, c, uvScale);
  pushTri(pos, uv, a, c, d, uvScale);
}

function addRidgeCap(
  group: THREE.Group,
  a: [number, number, number],
  b: [number, number, number],
  radius: number,
  mat: THREE.Material,
) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dist = va.distanceTo(vb);
  if (dist < 0.05) return;
  const geo = new THREE.CylinderGeometry(radius, radius, dist, 6);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    vb.clone().sub(va).normalize(),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

export interface HippedRoofOptions {
  w: number;
  d: number;
  baseY: number;
  roofH: number;
  overhang?: number;
  hasGabletVents?: boolean;
  hasClerestoryCap?: boolean;
  roofMaterial?: THREE.Material;
}

export function createHippedRoof(
  opts: HippedRoofOptions,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const {
    w,
    d,
    baseY,
    roofH,
    overhang = 0.55,
    hasGabletVents = true,
    hasClerestoryCap = false,
    roofMaterial = mats.terracottaRoof,
  } = opts;

  const group = new THREE.Group();
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;

  // White/cream overhanging soffit fascia
  const soffitGeo = new THREE.BoxGeometry(hw * 2, 0.16, hd * 2);
  const soffit = new THREE.Mesh(soffitGeo, mats.soffitCream);
  soffit.position.y = baseY - 0.06;
  soffit.castShadow = true;
  soffit.receiveShadow = true;
  group.add(soffit);

  const p0: [number, number, number] = [-hw, baseY, hd];
  const p1: [number, number, number] = [hw, baseY, hd];
  const p2: [number, number, number] = [hw, baseY, -hd];
  const p3: [number, number, number] = [-hw, baseY, -hd];

  const pos: number[] = [];
  const uv: number[] = [];
  const topY = baseY + roofH;

  if (Math.abs(hw - hd) < 0.25) {
    // Pyramidal hip roof
    const apex: [number, number, number] = [0, topY, 0];
    pushTri(pos, uv, p0, p1, apex);
    pushTri(pos, uv, p1, p2, apex);
    pushTri(pos, uv, p2, p3, apex);
    pushTri(pos, uv, p3, p0, apex);

    [p0, p1, p2, p3].forEach((p) =>
      addRidgeCap(group, p, apex, 0.09, mats.terracottaRidge),
    );
  } else if (hw > hd) {
    const rInset = hd * 0.92;
    const rA: [number, number, number] = [-hw + rInset, topY, 0];
    const rB: [number, number, number] = [hw - rInset, topY, 0];

    pushQuad(pos, uv, p0, p1, rB, rA);
    pushQuad(pos, uv, p2, p3, rA, rB);
    pushTri(pos, uv, p1, p2, rB);
    pushTri(pos, uv, p3, p0, rA);

    addRidgeCap(group, rA, rB, 0.1, mats.terracottaRidge);
    addRidgeCap(group, p0, rA, 0.08, mats.terracottaRidge);
    addRidgeCap(group, p3, rA, 0.08, mats.terracottaRidge);
    addRidgeCap(group, p1, rB, 0.08, mats.terracottaRidge);
    addRidgeCap(group, p2, rB, 0.08, mats.terracottaRidge);

    if (hasGabletVents && roofH > 1.4) {
      [-1, 1].forEach((dir) => {
        const vx = dir < 0 ? rA[0] - 0.18 : rB[0] + 0.18;
        const vent = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 0.45, 3),
          mats.gableVentDark,
        );
        vent.position.set(vx, topY - 0.28, 0);
        vent.rotation.z = dir < 0 ? Math.PI / 2 : -Math.PI / 2;
        vent.rotation.y = Math.PI / 2;
        group.add(vent);
      });
    }
  } else {
    const rInset = hw * 0.92;
    const rA: [number, number, number] = [0, topY, hd - rInset];
    const rB: [number, number, number] = [0, topY, -hd + rInset];

    pushTri(pos, uv, p0, p1, rA);
    pushTri(pos, uv, p2, p3, rB);
    pushQuad(pos, uv, p1, p2, rB, rA);
    pushQuad(pos, uv, p3, p0, rA, rB);

    addRidgeCap(group, rA, rB, 0.1, mats.terracottaRidge);
    addRidgeCap(group, p0, rA, 0.08, mats.terracottaRidge);
    addRidgeCap(group, p1, rA, 0.08, mats.terracottaRidge);
    addRidgeCap(group, p2, rB, 0.08, mats.terracottaRidge);
    addRidgeCap(group, p3, rB, 0.08, mats.terracottaRidge);

    if (hasGabletVents && roofH > 1.4) {
      [-1, 1].forEach((dir) => {
        const vz = dir < 0 ? rB[2] - 0.18 : rA[2] + 0.18;
        const vent = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 0.45, 3),
          mats.gableVentDark,
        );
        vent.position.set(0, topY - 0.28, vz);
        vent.rotation.x = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
        group.add(vent);
      });
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(geo, roofMaterial);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Raised clerestory lantern crown (signature feature on the Main Entrance tower in Photos 1 & 2)
  if (hasClerestoryCap) {
    const capY = baseY + roofH * 0.68;
    const capW = Math.min(w, d) * 0.42;
    const capD = capW;
    const clerestoryBox = new THREE.Mesh(
      new THREE.BoxGeometry(capW, 0.58, capD),
      mats.stuccoCream,
    );
    clerestoryBox.position.y = capY + 0.29;
    clerestoryBox.castShadow = true;
    group.add(clerestoryBox);

    const louverBand = new THREE.Mesh(
      new THREE.BoxGeometry(capW + 0.06, 0.3, capD + 0.06),
      mats.windowGlass,
    );
    louverBand.position.y = capY + 0.3;
    group.add(louverBand);

    const capRoof = createHippedRoof(
      {
        w: capW,
        d: capD,
        baseY: capY + 0.58,
        roofH: roofH * 0.36,
        overhang: 0.32,
        hasGabletVents: false,
        hasClerestoryCap: false,
        roofMaterial,
      },
      mats,
    );
    group.add(capRoof);
  }

  return group;
}

export interface RingHippedRoofOptions {
  outerW: number;
  outerD: number;
  innerW: number;
  innerD: number;
  baseY: number;
  roofH: number;
  outerOverhang?: number;
  innerOverhang?: number;
}

export function createRingHippedRoof(
  opts: RingHippedRoofOptions,
  mats: CampusMaterialLibrary,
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
  const ohw = outerW / 2 + outerOverhang;
  const ohd = outerD / 2 + outerOverhang;
  const ihw = innerW / 2 - innerOverhang;
  const ihd = innerD / 2 - innerOverhang;

  // Ridge loop runs midway between outer wall and inner courtyard wall
  const rhw = (outerW / 2 + innerW / 2) / 2;
  const rhd = (outerD / 2 + innerD / 2) / 2;
  const topY = baseY + roofH;

  // 4 soffit beams around the perimeter
  const barN = new THREE.Mesh(
    new THREE.BoxGeometry(ohw * 2, 0.14, ohd - ihd),
    mats.soffitCream,
  );
  barN.position.set(0, baseY - 0.05, -(ohd + ihd) / 2);
  const barS = barN.clone();
  barS.position.z = (ohd + ihd) / 2;
  const barW = new THREE.Mesh(
    new THREE.BoxGeometry(ohw - ihw, 0.14, ihd * 2),
    mats.soffitCream,
  );
  barW.position.set(-(ohw + ihw) / 2, baseY - 0.05, 0);
  const barE = barW.clone();
  barE.position.x = (ohw + ihw) / 2;
  [barN, barS, barW, barE].forEach((b) => {
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);
  });

  const p: [number, number, number][] = [
    [-ohw, baseY, ohd],
    [ohw, baseY, ohd],
    [ohw, baseY, -ohd],
    [-ohw, baseY, -ohd],
  ];
  const q: [number, number, number][] = [
    [-ihw, baseY, ihd],
    [ihw, baseY, ihd],
    [ihw, baseY, -ihd],
    [-ihw, baseY, -ihd],
  ];
  const r: [number, number, number][] = [
    [-rhw, topY, rhd],
    [rhw, topY, rhd],
    [rhw, topY, -rhd],
    [-rhw, topY, -rhd],
  ];

  const pos: number[] = [];
  const uv: number[] = [];

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // Outer slope (facing outward + upward)
    pushQuad(pos, uv, p[i], p[j], r[j], r[i]);
    // Inner courtyard slope (facing inward + upward)
    pushQuad(pos, uv, q[j], q[i], r[i], r[j]);
    // Ridge cap around the loop
    addRidgeCap(group, r[i], r[j], 0.09, mats.terracottaRidge);
    // Diagonal hip ridges
    addRidgeCap(group, p[i], r[i], 0.075, mats.terracottaRidge);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mats.terracottaRoof);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return group;
}

export function createMiniGableHood(
  width: number,
  depth: number,
  height: number,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  const hw = width / 2;
  const pos: number[] = [];
  const uv: number[] = [];

  // Gable projecting forward along +Z
  const fl: [number, number, number] = [-hw, 0, depth];
  const fr: [number, number, number] = [hw, 0, depth];
  const bl: [number, number, number] = [-hw, 0, 0];
  const br: [number, number, number] = [hw, 0, 0];
  const ft: [number, number, number] = [0, height, depth];
  const bt: [number, number, number] = [0, height, 0];

  // Left roof slope
  pushQuad(pos, uv, bl, fl, ft, bt);
  // Right roof slope
  pushQuad(pos, uv, fr, br, bt, ft);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();

  const roof = new THREE.Mesh(geo, mats.terracottaRoof);
  roof.castShadow = true;
  group.add(roof);

  // Triangular cream pediment tympanum on the front face
  const tympPos = new Float32Array([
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
  tympGeo.setAttribute('position', new THREE.BufferAttribute(tympPos, 3));
  tympGeo.computeVertexNormals();
  const tymp = new THREE.Mesh(tympGeo, mats.stuccoCream);
  group.add(tymp);

  return group;
}
