import * as THREE from 'three';
import type { CampusMaterialLibrary } from './materials';
import {
  createHippedRoof,
  createMiniGableHood,
  createRingHippedRoof,
} from './roofBuilder';

interface WingBayOptions {
  w: number;
  d: number;
  floors?: number;
  floorH?: number;
  openGroundPortico?: boolean;
  windowFaces?: {
    front?: boolean;
    back?: boolean;
    left?: boolean;
    right?: boolean;
  };
  miniGables?: {
    front?: boolean;
    right?: boolean;
    left?: boolean;
  };
}

function addWindowStrip(
  parent: THREE.Group,
  faceWidth: number,
  yBottom: number,
  bandH: number,
  faceOffset: number,
  axis: 'z' | 'x',
  sign: 1 | -1,
  mats: CampusMaterialLibrary,
) {
  const usableW = Math.max(0.8, faceWidth - 1.1);
  const bays = Math.max(1, Math.round(usableW / 2.2));
  const bayW = usableW / bays;

  for (let b = 0; b < bays; b++) {
    const offsetAlong = -usableW / 2 + (b + 0.5) * bayW;
    const winW = bayW * 0.78;
    const winH = bandH * 0.72;

    const frameMesh = new THREE.Mesh(
      axis === 'z'
        ? new THREE.BoxGeometry(winW + 0.18, winH + 0.18, 0.16)
        : new THREE.BoxGeometry(0.16, winH + 0.18, winW + 0.18),
      mats.windowFrameTaupe,
    );
    const glassMesh = new THREE.Mesh(
      axis === 'z'
        ? new THREE.BoxGeometry(winW, winH, 0.08)
        : new THREE.BoxGeometry(0.08, winH, winW),
      mats.windowGlass,
    );

    const cy = yBottom + bandH * 0.54;
    if (axis === 'z') {
      frameMesh.position.set(offsetAlong, cy, sign * (faceOffset - 0.03));
      glassMesh.position.set(offsetAlong, cy, sign * (faceOffset + 0.02));
    } else {
      frameMesh.position.set(sign * (faceOffset - 0.03), cy, offsetAlong);
      glassMesh.position.set(sign * (faceOffset + 0.02), cy, offsetAlong);
    }

    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    parent.add(frameMesh);
    parent.add(glassMesh);

    const mullions = 2;
    for (let m = 1; m <= mullions; m++) {
      const mOff = offsetAlong - winW / 2 + (m * winW) / (mullions + 1);
      const mullion = new THREE.Mesh(
        axis === 'z'
          ? new THREE.BoxGeometry(0.07, winH + 0.04, 0.14)
          : new THREE.BoxGeometry(0.14, winH + 0.04, 0.07),
        mats.stuccoCream,
      );
      if (axis === 'z') {
        mullion.position.set(mOff, cy, sign * (faceOffset + 0.01));
      } else {
        mullion.position.set(sign * (faceOffset + 0.01), cy, mOff);
      }
      parent.add(mullion);
    }
  }
}

function createArchitecturalBlock(
  opts: WingBayOptions,
  mats: CampusMaterialLibrary,
): THREE.Group {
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
    const groundH = floorH + 0.25;
    const upperH = totalH - groundH;

    const upperBody = new THREE.Mesh(
      new THREE.BoxGeometry(w, upperH, d),
      mats.stuccoCream,
    );
    upperBody.position.y = groundH + upperH / 2;
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    group.add(upperBody);

    const lobbyCore = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, groundH, d * 0.56),
      mats.lobbyDark,
    );
    lobbyCore.position.set(-w * 0.14, groundH / 2, -d * 0.14);
    lobbyCore.castShadow = true;
    lobbyCore.receiveShadow = true;
    group.add(lobbyCore);

    const entranceGlass = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.34, groundH * 0.72, 0.15),
      mats.lobbyGlow,
    );
    entranceGlass.position.set(-w * 0.06, groundH * 0.42, d * 0.145);
    group.add(entranceGlass);

    const colOffsets: [number, number][] = [
      [w / 2 - 0.38, d / 2 - 0.38],
      [-w / 2 + 0.38, d / 2 - 0.38],
      [w / 2 - 0.38, -d / 2 + 0.38],
      [0, d / 2 - 0.38],
      [w / 2 - 0.38, 0],
    ];
    colOffsets.forEach(([cx, cz]) => {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, groundH + 0.05, 0.55),
        mats.stuccoCream,
      );
      col.position.set(cx, groundH / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);

      const basePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.32, 0.68),
        mats.plinthStone,
      );
      basePlinth.position.set(cx, 0.16, cz);
      group.add(basePlinth);
    });
  } else {
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.12, 0.4, d + 0.12),
      mats.plinthStone,
    );
    plinth.position.y = 0.2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, totalH, d),
      mats.stuccoCream,
    );
    body.position.y = totalH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
  }

  for (let f = 1; f < floors; f++) {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.12),
      mats.stuccoWarm,
    );
    band.position.y = f * floorH;
    band.castShadow = true;
    band.receiveShadow = true;
    group.add(band);
  }

  const startFloor = openGroundPortico ? 1 : 0;
  for (let f = startFloor; f < floors; f++) {
    const yBottom = f * floorH + (f === 0 ? 0.3 : 0.12);
    const bandH = floorH - (f === 0 ? 0.35 : 0.18);

    if (windowFaces.front) {
      addWindowStrip(group, w, yBottom, bandH, d / 2, 'z', 1, mats);
    }
    if (windowFaces.back) {
      addWindowStrip(group, w, yBottom, bandH, d / 2, 'z', -1, mats);
    }
    if (windowFaces.right) {
      addWindowStrip(group, d, yBottom, bandH, w / 2, 'x', 1, mats);
    }
    if (windowFaces.left) {
      addWindowStrip(group, d, yBottom, bandH, w / 2, 'x', -1, mats);
    }
  }

  const gableY = Math.min(2, floors - 1) * floorH + 0.05;
  if (miniGables.front) {
    const hood = createMiniGableHood(2.3, 0.55, 0.85, mats);
    hood.position.set(0, gableY, d / 2 - 0.02);
    group.add(hood);
  }
  if (miniGables.right) {
    const hood = createMiniGableHood(2.3, 0.55, 0.85, mats);
    hood.rotation.y = Math.PI / 2;
    hood.position.set(w / 2 - 0.02, gableY, 0);
    group.add(hood);
  }
  if (miniGables.left) {
    const hood = createMiniGableHood(2.3, 0.55, 0.85, mats);
    hood.rotation.y = -Math.PI / 2;
    hood.position.set(-w / 2 + 0.02, gableY, 0);
    group.add(hood);
  }

  return group;
}

function createWingWithLightWell(
  outerW: number,
  outerD: number,
  wellW: number,
  wellD: number,
  floors: number,
  floorH: number,
  mats: CampusMaterialLibrary,
  exteriorFaces: {
    front?: boolean;
    back?: boolean;
    left?: boolean;
    right?: boolean;
  },
  miniGables?: { front?: boolean; right?: boolean; left?: boolean },
): THREE.Group {
  const group = new THREE.Group();
  const wallThickW = (outerW - wellW) / 2;
  const wallThickD = (outerD - wellD) / 2;

  const barF = createArchitecturalBlock(
    {
      w: outerW,
      d: wallThickD,
      floors,
      floorH,
      windowFaces: {
        front: exteriorFaces.front,
        back: true,
        left: exteriorFaces.left,
        right: exteriorFaces.right,
      },
      miniGables: exteriorFaces.front ? { front: miniGables?.front } : undefined,
    },
    mats,
  );
  barF.position.z = outerD / 2 - wallThickD / 2;
  group.add(barF);

  const barB = createArchitecturalBlock(
    {
      w: outerW,
      d: wallThickD,
      floors,
      floorH,
      windowFaces: {
        front: true,
        back: exteriorFaces.back,
        left: exteriorFaces.left,
        right: exteriorFaces.right,
      },
    },
    mats,
  );
  barB.position.z = -outerD / 2 + wallThickD / 2;
  group.add(barB);

  const barL = createArchitecturalBlock(
    {
      w: wallThickW,
      d: wellD,
      floors,
      floorH,
      windowFaces: {
        front: false,
        back: false,
        left: exteriorFaces.left,
        right: true,
      },
      miniGables: exteriorFaces.left ? { left: miniGables?.left } : undefined,
    },
    mats,
  );
  barL.position.x = -outerW / 2 + wallThickW / 2;
  group.add(barL);

  const barR = createArchitecturalBlock(
    {
      w: wallThickW,
      d: wellD,
      floors,
      floorH,
      windowFaces: {
        front: false,
        back: false,
        left: true,
        right: exteriorFaces.right,
      },
      miniGables: exteriorFaces.right ? { right: miniGables?.right } : undefined,
    },
    mats,
  );
  barR.position.x = outerW / 2 - wallThickW / 2;
  group.add(barR);

  const wellFloor = new THREE.Mesh(
    new THREE.BoxGeometry(wellW, 0.1, wellD),
    mats.brickPaver,
  );
  wellFloor.position.y = 0.05;
  wellFloor.receiveShadow = true;
  group.add(wellFloor);

  const ringRoof = createRingHippedRoof(
    {
      outerW,
      outerD,
      innerW: wellW,
      innerD: wellD,
      baseY: floors * floorH,
      roofH: 2.25,
      outerOverhang: 0.45,
      innerOverhang: 0.25,
    },
    mats,
  );
  group.add(ringRoof);

  return group;
}

export function createMainBuildingGroup(
  mats: CampusMaterialLibrary,
): THREE.Group {
  const mainGroup = new THREE.Group();
  mainGroup.userData.placeId = 'main';

  const floorH = 2.1;
  const ringFloors = 4;
  const ringH = ringFloors * floorH;

  // 1. Central Courtyard Ring
  const outerW = 15.6;
  const outerD = 14.4;
  const innerW = 8.4;
  const innerD = 7.4;
  const wingThickX = (outerW - innerW) / 2;
  const wingThickZ = (outerD - innerD) / 2;

  const southRing = createArchitecturalBlock(
    {
      w: outerW,
      d: wingThickZ,
      floors: ringFloors,
      floorH,
      windowFaces: { front: true, back: true, left: false, right: false },
      miniGables: { front: true },
    },
    mats,
  );
  southRing.position.z = outerD / 2 - wingThickZ / 2;
  mainGroup.add(southRing);

  const northRing = createArchitecturalBlock(
    {
      w: outerW,
      d: wingThickZ,
      floors: ringFloors,
      floorH,
      windowFaces: { front: true, back: true, left: false, right: false },
    },
    mats,
  );
  northRing.position.z = -outerD / 2 + wingThickZ / 2;
  mainGroup.add(northRing);

  const westRing = createArchitecturalBlock(
    {
      w: wingThickX,
      d: innerD,
      floors: ringFloors,
      floorH,
      windowFaces: { front: false, back: false, left: true, right: true },
      miniGables: { left: true },
    },
    mats,
  );
  westRing.position.x = -outerW / 2 + wingThickX / 2;
  mainGroup.add(westRing);

  const eastRing = createArchitecturalBlock(
    {
      w: wingThickX,
      d: innerD,
      floors: ringFloors,
      floorH,
      windowFaces: { front: false, back: false, left: true, right: true },
      miniGables: { right: true },
    },
    mats,
  );
  eastRing.position.x = outerW / 2 - wingThickX / 2;
  mainGroup.add(eastRing);

  const courtLawn = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, 0.08, innerD),
    mats.grassField,
  );
  courtLawn.position.y = 0.04;
  courtLawn.receiveShadow = true;
  mainGroup.add(courtLawn);

  const courtPathX = new THREE.Mesh(
    new THREE.BoxGeometry(innerW, 0.11, 1.3),
    mats.brickPaver,
  );
  courtPathX.position.y = 0.055;
  courtPathX.receiveShadow = true;
  mainGroup.add(courtPathX);

  const courtPathZ = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.11, innerD),
    mats.brickPaver,
  );
  courtPathZ.position.y = 0.055;
  courtPathZ.receiveShadow = true;
  mainGroup.add(courtPathZ);

  const centerPlanter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.25, 0.35, 16),
    mats.plinthStone,
  );
  centerPlanter.position.y = 0.18;
  centerPlanter.receiveShadow = true;
  centerPlanter.castShadow = true;
  mainGroup.add(centerPlanter);

  mainGroup.add(
    createRingHippedRoof(
      {
        outerW,
        outerD,
        innerW,
        innerD,
        baseY: ringH,
        roofH: 2.35,
        outerOverhang: 0.52,
        innerOverhang: 0.32,
      },
      mats,
    ),
  );

  // 2. Front-Right Grand Entrance Wing & Porte-Cochère Tower (faces Southeast toward Roundabout)
  const towerW = 7.8;
  const towerD = 7.4;
  const towerFloors = 4;
  const towerFloorH = 2.22;
  const towerWing = createArchitecturalBlock(
    {
      w: towerW,
      d: towerD,
      floors: towerFloors,
      floorH: towerFloorH,
      openGroundPortico: true,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true, right: true },
    },
    mats,
  );
  towerWing.position.set(7.6, 0, 7.0);
  mainGroup.add(towerWing);

  const frontBay = createArchitecturalBlock(
    {
      w: 3.4,
      d: 1.5,
      floors: towerFloors,
      floorH: towerFloorH,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true },
    },
    mats,
  );
  frontBay.position.set(5.4, 0, 11.1);
  mainGroup.add(frontBay);

  const frontBayRoof = createHippedRoof(
    {
      w: 3.4,
      d: 1.5,
      baseY: towerFloors * towerFloorH,
      roofH: 1.55,
      overhang: 0.4,
    },
    mats,
  );
  frontBayRoof.position.set(5.4, 0, 11.1);
  mainGroup.add(frontBayRoof);

  const rightBay = createArchitecturalBlock(
    {
      w: 1.5,
      d: 3.6,
      floors: towerFloors,
      floorH: towerFloorH,
      windowFaces: { front: true, back: true, left: false, right: true },
      miniGables: { right: true },
    },
    mats,
  );
  rightBay.position.set(11.9, 0, 5.2);
  mainGroup.add(rightBay);

  const rightBayRoof = createHippedRoof(
    {
      w: 1.5,
      d: 3.6,
      baseY: towerFloors * towerFloorH,
      roofH: 1.55,
      overhang: 0.4,
    },
    mats,
  );
  rightBayRoof.position.set(11.9, 0, 5.2);
  mainGroup.add(rightBayRoof);

  const towerRoof = createHippedRoof(
    {
      w: towerW,
      d: towerD,
      baseY: towerFloors * towerFloorH,
      roofH: 4.5,
      overhang: 0.65,
      hasClerestoryCap: true,
      hasGabletVents: false,
    },
    mats,
  );
  towerRoof.position.set(7.6, 0, 7.0);
  mainGroup.add(towerRoof);

  // 3. Front-Left Wing with Blue Glazed Octagonal Skylight (matches aerial photo above Bus Bay!)
  const flSkylightWing = createArchitecturalBlock(
    {
      w: 7.4,
      d: 7.0,
      floors: ringFloors,
      floorH,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true, left: true },
    },
    mats,
  );
  flSkylightWing.position.set(-7.6, 0, 6.8);
  mainGroup.add(flSkylightWing);

  const flRoofBase = createHippedRoof(
    {
      w: 7.4,
      d: 7.0,
      baseY: ringH,
      roofH: 1.55,
      overhang: 0.55,
      hasGabletVents: false,
    },
    mats,
  );
  flRoofBase.position.set(-7.6, 0, 6.8);
  mainGroup.add(flRoofBase);

  const skylightFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.7, 0.45, 8),
    mats.stuccoCream,
  );
  skylightFrame.position.set(-7.6, ringH + 1.15, 6.8);
  skylightFrame.castShadow = true;
  mainGroup.add(skylightFrame);

  const skylightGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 2.25, 0.85, 8),
    mats.skylightBlue,
  );
  skylightGlass.position.set(-7.6, ringH + 1.75, 6.8);
  skylightGlass.castShadow = true;
  mainGroup.add(skylightGlass);

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 2.05),
      mats.whiteTrim,
    );
    rib.position.set(
      -7.6 + Math.sin(angle) * 1.15,
      ringH + 1.75,
      6.8 + Math.cos(angle) * 1.15,
    );
    rib.rotation.y = angle;
    rib.rotation.x = -0.38;
    mainGroup.add(rib);
  }

  // 4. Rear-Left Projecting Wing with Light-Well Courtyard (matches aerial photo top-left of Main Building)
  const rlWing = createWingWithLightWell(
    7.6,
    7.2,
    2.5,
    2.3,
    ringFloors,
    floorH,
    mats,
    { front: false, back: true, left: true, right: true },
    { left: true },
  );
  rlWing.position.set(-7.6, 0, -6.9);
  mainGroup.add(rlWing);

  // 5. Rear-Right Projecting Wing with Second Light-Well Courtyard (matches aerial photo right of Main Building)
  const rrWing = createWingWithLightWell(
    7.6,
    7.2,
    2.5,
    2.3,
    ringFloors,
    floorH,
    mats,
    { front: true, back: true, left: false, right: true },
    { right: true },
  );
  rrWing.position.set(7.6, 0, -6.9);
  mainGroup.add(rrWing);

  // 6. Mid-Facade Projecting Bays (Front, Left, Right, Rear)
  const midFrontBay = createArchitecturalBlock(
    {
      w: 3.4,
      d: 1.4,
      floors: ringFloors,
      floorH,
      windowFaces: { front: true, back: false, left: true, right: true },
      miniGables: { front: true },
    },
    mats,
  );
  midFrontBay.position.set(0, 0, 7.6);
  mainGroup.add(midFrontBay);

  const midFrontRoof = createHippedRoof(
    { w: 3.4, d: 1.4, baseY: ringH, roofH: 1.45, overhang: 0.38 },
    mats,
  );
  midFrontRoof.position.set(0, 0, 7.6);
  mainGroup.add(midFrontRoof);

  const midLeftBay = createArchitecturalBlock(
    {
      w: 1.4,
      d: 3.4,
      floors: ringFloors,
      floorH,
      windowFaces: { front: true, back: true, left: true, right: false },
      miniGables: { left: true },
    },
    mats,
  );
  midLeftBay.position.set(-8.1, 0, 0);
  mainGroup.add(midLeftBay);

  const midLeftRoof = createHippedRoof(
    { w: 1.4, d: 3.4, baseY: ringH, roofH: 1.45, overhang: 0.38 },
    mats,
  );
  midLeftRoof.position.set(-8.1, 0, 0);
  mainGroup.add(midLeftRoof);

  const midRightBay = createArchitecturalBlock(
    {
      w: 1.4,
      d: 3.4,
      floors: ringFloors,
      floorH,
      windowFaces: { front: true, back: true, left: false, right: true },
      miniGables: { right: true },
    },
    mats,
  );
  midRightBay.position.set(8.1, 0, 0);
  mainGroup.add(midRightBay);

  const midRightRoof = createHippedRoof(
    { w: 1.4, d: 3.4, baseY: ringH, roofH: 1.45, overhang: 0.38 },
    mats,
  );
  midRightRoof.position.set(8.1, 0, 0);
  mainGroup.add(midRightRoof);

  // 7. Front Lawn Garden Pavilion / Security Kiosk
  const kiosk = new THREE.Group();
  const kioskWalls = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.75, 1.8),
    mats.stuccoCream,
  );
  kioskWalls.position.y = 0.875;
  kioskWalls.castShadow = true;
  kioskWalls.receiveShadow = true;
  kiosk.add(kioskWalls);

  const kioskWindow = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.75, 0.1),
    mats.windowGlass,
  );
  kioskWindow.position.set(0, 1.05, 0.91);
  kiosk.add(kioskWindow);

  kiosk.add(
    createHippedRoof(
      {
        w: 2.4,
        d: 1.8,
        baseY: 1.75,
        roofH: 0.95,
        overhang: 0.35,
        hasGabletVents: false,
      },
      mats,
    ),
  );
  kiosk.position.set(13.6, 0, 2.2);
  mainGroup.add(kiosk);

  // 8. Terracotta Brick Forecourt Plaza & Circular Planter Island at Porte-Cochère
  const forecourt = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.08, 9.6),
    mats.brickPaver,
  );
  forecourt.position.set(10.6, 0.04, 8.8);
  forecourt.receiveShadow = true;
  mainGroup.add(forecourt);

  const islandCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.85, 0.18, 24),
    mats.plinthStone,
  );
  islandCurb.position.set(10.6, 0.09, 10.6);
  islandCurb.receiveShadow = true;
  islandCurb.castShadow = true;
  mainGroup.add(islandCurb);

  const islandLawn = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 0.2, 24),
    mats.grassField,
  );
  islandLawn.position.set(10.6, 0.11, 10.6);
  islandLawn.receiveShadow = true;
  mainGroup.add(islandLawn);

  // Match the diagonal site orientation in routemap_314a6288.pdf & aerial photo
  mainGroup.rotation.y = 0.55;
  mainGroup.scale.setScalar(0.66);

  return mainGroup;
}
