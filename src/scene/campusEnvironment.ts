import * as THREE from 'three';
import type { CampusMaterialLibrary } from './materials';

function createRoadRibbon(
  points: [number, number][],
  width: number,
  y: number,
  material: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.08, len),
      material,
    );
    seg.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    seg.rotation.y = angle;
    seg.receiveShadow = true;
    group.add(seg);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(width / 2, width / 2, 0.08, 16),
      material,
    );
    cap.position.set(x1, y, z1);
    cap.receiveShadow = true;
    group.add(cap);
  }

  const last = points[points.length - 1];
  const endCap = new THREE.Mesh(
    new THREE.CylinderGeometry(width / 2, width / 2, 0.08, 16),
    material,
  );
  endCap.position.set(last[0], y, last[1]);
  endCap.receiveShadow = true;
  group.add(endCap);

  return group;
}

function addDashedCenterline(
  group: THREE.Group,
  points: [number, number][],
  y: number,
  mat: THREE.Material,
) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const count = Math.max(2, Math.floor(len / 2.4));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.02, 0.95),
        mat,
      );
      dash.position.set(x1 + dx * t, y, z1 + dz * t);
      dash.rotation.y = angle;
      group.add(dash);
    }
  }
}

export function createCampusEnvironment(
  mats: CampusMaterialLibrary,
  isDark: boolean,
): THREE.Group {
  const env = new THREE.Group();

  // 1. Wide outer horizon landscape apron
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x18262e : 0xb8d3bc,
    roughness: 0.98,
    metalness: 0,
  });
  const outerTerrain = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    outerGroundMat,
  );
  outerTerrain.rotation.x = -Math.PI / 2;
  outerTerrain.position.y = -4.2;
  outerTerrain.receiveShadow = true;
  env.add(outerTerrain);

  // 2. Main Campus Ground Plinth (132 wide x 96 deep)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(132, 4.2, 96),
    mats.soilEdge,
  );
  plinth.position.set(0, -2.12, 0);
  plinth.receiveShadow = true;
  env.add(plinth);

  const campusLawn = new THREE.Mesh(
    new THREE.BoxGeometry(132, 0.16, 96),
    mats.grassTurf,
  );
  campusLawn.position.set(0, -0.08, 0);
  campusLawn.receiveShadow = true;
  env.add(campusLawn);

  // 3. Chitrapuzha River running along the North (-Z) boundary (curving north behind Cricket Ground)
  const riverNorth = new THREE.Mesh(
    new THREE.BoxGeometry(108.9, 0.18, 12.0),
    mats.waterSurface,
  );
  riverNorth.position.set(11.95, -0.02, -42.0);
  riverNorth.receiveShadow = true;
  env.add(riverNorth);

  // Extended north plinth & riverbank behind Cricket Ground (Y = -54..-47.5)
  const cricketNorthPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(24.0, 4.2, 6.0),
    mats.soilEdge,
  );
  cricketNorthPlinth.position.set(-54.0, -2.12, -51.0);
  cricketNorthPlinth.receiveShadow = true;
  env.add(cricketNorthPlinth);

  const cricketNorthLawn = new THREE.Mesh(
    new THREE.BoxGeometry(24.0, 0.16, 6.0),
    mats.grassTurf,
  );
  cricketNorthLawn.position.set(-54.0, -0.08, -51.0);
  cricketNorthLawn.receiveShadow = true;
  env.add(cricketNorthLawn);

  const riverWestNorth = new THREE.Mesh(
    new THREE.BoxGeometry(24.2, 0.18, 6.2),
    mats.waterSurface,
  );
  riverWestNorth.position.set(-54.1, -0.02, -51.2);
  riverWestNorth.receiveShadow = true;
  env.add(riverWestNorth);

  // Mini Canal dividing Cricket Ground (west) from KE Block, Football & Bus Bay (east),
  // flowing north into the Chitrapuzha River at the back
  const miniCanalPath: [number, number][] = [
    [-40.5, 39.2],
    [-40.5, 10.0],
    [-40.5, -14.0],
    [-41.8, -28.0],
    [-42.5, -42.0],
  ];
  env.add(createRoadRibbon(miniCanalPath, 3.3, 0.02, mats.soilEdge));
  env.add(createRoadRibbon(miniCanalPath, 2.2, 0.05, mats.waterSurface));

  // Small stone culvert bridge across the mini canal between Cricket Ground and campus
  const canalBridge = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.24, 2.6),
    mats.plinthStone,
  );
  canalBridge.position.set(-40.5, 0.14, 12.0);
  canalBridge.castShadow = true;
  canalBridge.receiveShadow = true;
  env.add(canalBridge);

  // Small pedestrian walk bridge where the narrow Y = 24.5 walkway meets the mini canal
  const walkBridge = new THREE.Group();
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.22, 1.75),
    mats.plinthStone,
  );
  bridgeDeck.position.y = 0.15;
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  walkBridge.add(bridgeDeck);

  const bridgePaving = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 0.04, 1.25),
    mats.brickPaver,
  );
  bridgePaving.position.y = 0.27;
  bridgePaving.receiveShadow = true;
  walkBridge.add(bridgePaving);

  [-0.78, 0.78].forEach((rz) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 0.36, 0.12),
      mats.whiteTrim,
    );
    rail.position.set(0, 0.42, rz);
    rail.castShadow = true;
    walkBridge.add(rail);
  });

  walkBridge.position.set(-40.5, 0, 24.5);
  env.add(walkBridge);

  // 4. Campus Ponds (matching both aerial photo & routemap PDF)
  // Front lawn pond moved north along X = 20 to Y = 7 and reduced in size
  const lawnPond = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.3, 0.14, 28),
    mats.waterSurface,
  );
  lawnPond.scale.set(1.15, 1, 0.78);
  lawnPond.position.set(20.0, 0.02, 7.0);
  lawnPond.rotation.y = 0.35;
  lawnPond.receiveShadow = true;
  env.add(lawnPond);

  const lawnPondCurb = new THREE.Mesh(
    new THREE.TorusGeometry(2.34, 0.18, 8, 28),
    mats.plinthStone,
  );
  lawnPondCurb.rotation.x = Math.PI / 2;
  lawnPondCurb.scale.set(1.15, 0.78, 1);
  lawnPondCurb.position.set(20.0, 0.06, 7.0);
  lawnPondCurb.rotation.z = -0.35;
  env.add(lawnPondCurb);

  // South avenue pond (from routemap_314a6288.pdf) — south of the z=24.5 West Avenue
  const southPond = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 3.5, 0.14, 28),
    mats.waterSurface,
  );
  southPond.scale.set(1.35, 1, 0.72);
  southPond.position.set(-5.0, 0.02, 32.5);
  southPond.receiveShadow = true;
  env.add(southPond);

  const southPondCurb = new THREE.Mesh(
    new THREE.TorusGeometry(3.55, 0.2, 8, 28),
    mats.plinthStone,
  );
  southPondCurb.rotation.x = Math.PI / 2;
  southPondCurb.scale.set(1.35, 0.72, 1);
  southPondCurb.position.set(-5.0, 0.06, 32.5);
  env.add(southPondCurb);

  // 5. Rajagiri Valley Road (Main external road along south boundary, outside Main Gate)
  const valleyRoadPoints: [number, number][] = [
    [-64, 43],
    [64, 43],
  ];
  env.add(createRoadRibbon(valleyRoadPoints, 6.2, 0.03, mats.plinthStone));
  env.add(createRoadRibbon(valleyRoadPoints, 5.2, 0.05, mats.asphaltRoad));
  addDashedCenterline(env, valleyRoadPoints, 0.1, mats.roadStripe);

  // 5b. South Campus Boundary Compound Wall along Y = 40 (starting from Main Gate wing walls)
  //     with an open pillared driveway entrance into West Car Parking (X = -50.8..-46.2)
  {
    const wallGrp = new THREE.Group();

    const addWallSpan = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const angle = Math.atan2(dz, dx);

      const span = new THREE.Group();
      span.position.set(cx, 0, cz);
      span.rotation.y = -angle;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(len, 1.15, 0.36),
        mats.plinthStone,
      );
      body.position.y = 0.575;
      body.castShadow = true;
      body.receiveShadow = true;
      span.add(body);

      const coping = new THREE.Mesh(
        new THREE.BoxGeometry(len + 0.08, 0.14, 0.48),
        mats.terracottaRidge,
      );
      coping.position.y = 1.22;
      coping.castShadow = true;
      span.add(coping);

      wallGrp.add(span);
    };

    const addWallPier = (px: number, pz: number) => {
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 1.42, 0.54),
        mats.stuccoWarm,
      );
      pier.position.set(px, 0.71, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      wallGrp.add(pier);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.24, 4),
        mats.terracottaRidge,
      );
      cap.position.set(px, 1.54, pz);
      cap.rotation.y = Math.PI / 4;
      cap.castShadow = true;
      wallGrp.add(cap);
    };

    // Short return walls linking Main Gate curved stone wing ends (Z = 38) out to Y = 40
    addWallSpan(39.5, 38.0, 39.5, 40.0);
    addWallSpan(20.5, 38.0, 20.5, 40.0);
    addWallPier(39.5, 40.0);
    addWallPier(20.5, 40.0);

    // East wall from Main Gate east wing (39.5, 40) to east campus edge (63.0, 40)
    addWallSpan(39.5, 40.0, 63.0, 40.0);
    [44.2, 48.9, 53.6, 58.3, 63.0].forEach((px) => addWallPier(px, 40.0));

    // West-center wall from Main Gate west wing (20.5, 40) to West Car Parking east gatepost (-46.2, 40)
    addWallSpan(20.5, 40.0, -46.2, 40.0);
    for (let px = 15.8; px >= -42.5; px -= 4.8) {
      if (Math.abs(px + 40.5) < 1.1) continue; // Keep piers beside rather than over mini canal
      addWallPier(px, 40.0);
    }

    // Far west wall from West Car Parking west gatepost (-50.8, 40) to west edge (-63.0, 40)
    addWallSpan(-50.8, 40.0, -63.0, 40.0);
    addWallPier(-56.9, 40.0);
    addWallPier(-63.0, 40.0);

    // Pillared entry gateposts for West Car Parking entrance (centered on X = -48.5)
    [
      { x: -46.2, dir: -1, rot: 1.2 },
      { x: -50.8, dir: 1, rot: -1.2 },
    ].forEach(({ x, dir, rot }) => {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.24, 0.84),
        mats.plinthStone,
      );
      base.position.set(x, 0.12, 40.0);
      base.castShadow = true;
      wallGrp.add(base);

      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.86, 0.72),
        mats.terracottaWall,
      );
      lower.position.set(x, 0.67, 40.0);
      lower.castShadow = true;
      wallGrp.add(lower);

      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.74, 0.68),
        mats.stuccoCream,
      );
      upper.position.set(x, 1.47, 40.0);
      upper.castShadow = true;
      wallGrp.add(upper);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.6, 0.32, 4),
        mats.terracottaRidge,
      );
      cap.position.set(x, 2.0, 40.0);
      cap.rotation.y = Math.PI / 4;
      cap.castShadow = true;
      wallGrp.add(cap);

      // Swung-open iron gate leaf angled inward toward the parking lot
      const gateLeaf = new THREE.Group();
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.06, 0.05),
        mats.darkChassis,
      );
      topRail.position.set(dir * 0.88, 1.25, 0);
      gateLeaf.add(topRail);

      const midRail = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.06, 0.05),
        mats.busYellow,
      );
      midRail.position.set(dir * 0.88, 0.72, 0);
      gateLeaf.add(midRail);

      for (let i = 0; i <= 6; i++) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 1.05, 0.04),
          mats.darkChassis,
        );
        bar.position.set(dir * (0.12 + i * 0.25), 0.72, 0);
        gateLeaf.add(bar);
      }

      gateLeaf.position.set(x + dir * 0.36, 0, 39.82);
      gateLeaf.rotation.y = rot;
      wallGrp.add(gateLeaf);
    });

    env.add(wallGrp);
  }

  // 6. Campus Road Network (zero building overlaps, preserving exact layouts)
  const mainCampusRoads: [number, number][][] = [
    // South: North stem from Main Gate twin-bay apron up into Roundabout
    [
      [30, 34.2],
      [30, 29],
    ],
    // West avenue: Roundabout sweeping south of Main Building to a 90-deg turn north at (-13.5, 24.5)
    [
      [23, 22],
      [12, 24.5],
      [-13.5, 24.5],
    ],
    // North branch from Roundabout past Chavara & Canteen
    [
      [30, 15],
      [30, 1.5],
      [14, 1.5],
      [9.2, 1.5],
    ],
    // East avenue: Roundabout past Parking toward MBA Campus
    [
      [37, 22],
      [54, 22],
      [54, -4],
      [46, -14],
    ],
  ];

  // Inner campus loop & service lanes (cleanly threaded between buildings)
  const innerCampusRoads: [number, number][][] = [
    // Connector from North Branch into PG Centre teardrop roundabout
    [
      [9.2, 1.5],
      [6.2, -0.4],
      [4.5, -2.0],
      [1.8, -2.8],
    ],
    // PG Centre front roundabout loop encircling the teardrop island (-2.0, -3.0)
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
    // Road passing directly under Skywalk-1 (-9.1, +1.25) and heading down to Bus Bay & West Avenue
    [
      [-5.5, -0.6],
      [-9.1, 1.25],
      [-12.0, 5.4],
      [-13.5, 11.5],
      [-13.5, 24.5],
    ],
    // Direct Bus Bay entry spur off the under-skywalk road
    [
      [-13.5, 15.0],
      [-22.4, 15.0],
    ],
    // Entry driveway from Rajagiri Valley Road into West Car Parking (-48.5, 33.2)
    [
      [-48.5, 43.0],
      [-48.5, 38.6],
    ],
    // Twin entry/exit lanes passing cleanly through Left & Right Main Gate bays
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
    // West drive along KE Block (east of mini canal) looping south of KE lobby & PG sideWing
    [
      [-37.5, -16.5],
      [-37.5, -4.5],
      [-33.0, -3.0],
      [-25.5, -3.0],
      [-22.5, 2.0],
      [-16.5, 6.0],
      [-12.0, 5.4],
    ],
  ];

  mainCampusRoads.forEach((road) => {
    env.add(createRoadRibbon(road, 4.1, 0.03, mats.plinthStone));
    env.add(createRoadRibbon(road, 3.4, 0.05, mats.asphaltRoad));
    addDashedCenterline(env, road, 0.1, mats.roadStripe);
  });

  innerCampusRoads.forEach((road) => {
    env.add(createRoadRibbon(road, 3.0, 0.03, mats.plinthStone));
    env.add(createRoadRibbon(road, 2.4, 0.05, mats.asphaltRoad));
    addDashedCenterline(env, road, 0.1, mats.roadStripe);
  });

  const campusRoads = [...mainCampusRoads, ...innerCampusRoads];

  // 7. Terracotta Brick Forecourt Avenue & Walkways
  const brickWalks: [number, number][][] = [
    [
      [23, 21.5],
      [15, 18.5],
      [10, 14],
    ],
    [
      [18.5, -3.8],
      [18.5, 1.5],
    ],
    [
      [9.5, -3.4],
      [9.5, 1.5],
    ],
  ];
  brickWalks.forEach((walk) => {
    env.add(createRoadRibbon(walk, 2.2, 0.04, mats.brickPaver));
  });

  // Narrow pedestrian walk path replacing the former west road toward the canal & alongside Basketball Courts
  const narrowWalks: [number, number][][] = [
    [
      [-13.5, 24.5],
      [-25.0, 24.5],
      [-38.4, 24.5],
    ],
    [
      [-42.6, 24.5],
      [-43.2, 24.5],
    ],
    [
      [-30.0, 24.5],
      [-30.0, 27.7],
    ],
  ];
  narrowWalks.forEach((walk) => {
    env.add(createRoadRibbon(walk, 1.55, 0.03, mats.plinthStone));
    env.add(createRoadRibbon(walk, 1.15, 0.05, mats.brickPaver));
  });

  // 8. Instanced Coconut Palms & Tropical Canopy Trees
  // Exclusion bounding boxes [cx, cz, halfW, halfD] in world coordinates
  const occupied: [number, number, number, number][] = [
    [0, 10, 11, 10.5], // Main Building + forecourt
    [-28, -18, 15, 13], // KE Block
    [-12, -6, 11, 10], // PG Centre
    [-2.0, -3.0, 4.5, 4.0], // PG Centre teardrop roundabout
    [18.5, -7.5, 7.5, 5.5], // Chavara Hall
    [9.5, -7.8, 3.5, 6.0], // Canteen
    [-2, -26, 6, 5], // Exam Centre
    [44, -22, 18, 12], // MBA Campus
    [30, 38, 10.6, 5.2], // Main Gate + curved wing walls & approach forecourt
    [30, 22, 8.5, 8.5], // Roundabout
    [-28.0, 15.0, 7.5, 7.5], // Bus Bay
    [-52.5, -23.5, 10.2, 24.5], // Cricket Ground
    [-52.5, 7.2, 10.0, 6.8], // Football Ground
    [-59.5, 32.5, 3.8, 5.6], // Volleyball Court
    [-48.8, 26.85, 7.0, 12.8], // West Car Parking
    [-30.0, 32.5, 6.8, 6.0], // Basketball Courts
    [44, 15, 9, 6.5], // Parking
    [20.0, 7.0, 3.6, 2.8], // Reduced Lawn Pond at (20, 7)
    [24.5, 14.5, 2.8, 2.4], // Chaya Peddika tea spot
    [-5, 32.5, 6, 4], // South Pond
  ];

  const distToSeg = (
    px: number,
    pz: number,
    a: [number, number],
    b: [number, number],
  ) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lenSq = dx * dx + dz * dz;
    const t =
      lenSq === 0
        ? 0
        : Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / lenSq));
    return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
  };

  let seed = 108;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const palmSpots: { x: number; z: number; s: number; rot: number }[] = [
    // Roundabout central palm group
    { x: 30, z: 22, s: 1.3, rot: 0.4 },
    { x: 28.8, z: 22.8, s: 0.95, rot: 2.1 },
    // Main Building forecourt & lawn pond palms
    { x: 14.8, z: 13.5, s: 1.1, rot: 0.8 },
    { x: 19.5, z: 17.5, s: 1.0, rot: 1.9 },
    { x: 5.5, z: 20.5, s: 1.05, rot: 2.8 },
  ];

  const canopySpots: { x: number; z: number; s: number }[] = [];

  // Natural shelter-row of coconut palms & canopy trees lining the mini canal along X ≈ -40 (Y = 40 -> 0)
  for (let z = 38.5; z >= 0.4; z -= 2.55) {
    // Leave clear openings for the canal culvert bridge (Y=12) and West Avenue end (Y=24.5)
    if ((z > 10.3 && z < 13.7) || (z > 22.3 && z < 26.7)) continue;
    const jitterX = (rand() - 0.5) * 0.7;
    const jitterZ = (rand() - 0.5) * 0.6;
    const wx = -38.4 + jitterX;
    const wz = z + jitterZ;
    const s = 0.88 + rand() * 0.42;
    if (rand() < 0.48) {
      palmSpots.push({ x: wx, z: wz, s, rot: rand() * Math.PI * 2 });
    } else {
      canopySpots.push({ x: wx, z: wz, s });
    }
  }
  // Complementary west-bank trees at natural gaps along the canal
  [26.8, 14.8, 8.6, 3.8].forEach((wz) => {
    const s = 0.85 + rand() * 0.35;
    if (rand() < 0.5) {
      palmSpots.push({ x: -42.3, z: wz, s, rot: rand() * Math.PI * 2 });
    } else {
      canopySpots.push({ x: -42.3, z: wz, s });
    }
  });

  const allRoadSegments = [
    ...campusRoads,
    ...narrowWalks,
    valleyRoadPoints,
    miniCanalPath,
  ];

  for (let i = 0; i < 420; i++) {
    const wx = -56 + rand() * 116;
    const wz = -34 + rand() * 72;

    // Keep clear of North river & South valley road
    if (wz < -34 || wz > 38) continue;

    if (
      occupied.some(
        ([cx, cz, hw, hd]) =>
          Math.abs(wx - cx) < hw + 1.5 && Math.abs(wz - cz) < hd + 1.5,
      )
    ) {
      continue;
    }

    if (
      allRoadSegments.some((r) =>
        r.slice(1).some((q, j) => distToSeg(wx, wz, r[j], q) < 3.6),
      )
    ) {
      continue;
    }

    const s = 0.78 + rand() * 0.48;
    if (rand() < 0.44) {
      palmSpots.push({ x: wx, z: wz, s, rot: rand() * Math.PI * 2 });
    } else {
      canopySpots.push({ x: wx, z: wz, s });
    }
  }

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4b32,
    roughness: 0.95,
  });
  const leafDarkMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x2c5c3a : 0x3f8d50,
    roughness: 0.88,
  });
  const leafLightMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x3c754a : 0x56a662,
    roughness: 0.85,
  });

  if (canopySpots.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.8, 7);
    trunkGeo.translate(0, 0.9, 0);
    const crownGeo = new THREE.IcosahedronGeometry(1.15, 1);
    crownGeo.translate(0, 2.35, 0);

    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      trunkMat,
      canopySpots.length,
    );
    const crowns = new THREE.InstancedMesh(
      crownGeo,
      leafDarkMat,
      canopySpots.length,
    );
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    canopySpots.forEach((t, idx) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.rotation.y = idx * 1.1;
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);
      crowns.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.34 + (idx % 5) * 0.012, 0.45, isDark ? 0.28 : 0.44);
      crowns.setColorAt(idx, tint);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    env.add(trunks, crowns);
  }

  if (palmSpots.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.1, 0.2, 3.6, 6);
    palmTrunkGeo.translate(0, 1.8, 0);
    const palmTrunks = new THREE.InstancedMesh(
      palmTrunkGeo,
      trunkMat,
      palmSpots.length,
    );
    palmTrunks.castShadow = true;

    const frondGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
    frondGeo.scale(0.55, 1, 0.2);
    frondGeo.rotateX(Math.PI * 0.38);
    frondGeo.translate(0, 0, 0.95);

    const fronds = new THREE.InstancedMesh(
      frondGeo,
      leafLightMat,
      palmSpots.length * 6,
    );
    fronds.castShadow = true;

    const dummy = new THREE.Object3D();
    palmSpots.forEach((p, idx) => {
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
        fronds.setMatrixAt(idx * 6 + f, dummy.matrix);
      }
    });

    palmTrunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    palmTrunks.computeBoundingSphere();
    fronds.computeBoundingSphere();
    env.add(palmTrunks, fronds);
  }

  return env;
}
