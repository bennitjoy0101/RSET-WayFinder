import * as THREE from 'three';
import type { CampusMaterialLibrary } from './materials';
import { createHippedRoof, createMiniGableHood } from './roofBuilder';

function addMultiStoryWindowBands(
  group: THREE.Group,
  w: number,
  d: number,
  floors: number,
  floorH: number,
  mats: CampusMaterialLibrary,
  wallMat: THREE.Material,
  plinthH = 0.35,
) {
  const totalH = floors * floorH;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.14, plinthH, d + 0.14),
    mats.plinthStone,
  );
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), wallMat);
  body.position.y = totalH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (let f = 0; f < floors; f++) {
    const cy = f * floorH + floorH * 0.56;
    const bandH = floorH * 0.48;

    const glassBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, bandH, d + 0.08),
      mats.windowGlass,
    );
    glassBand.position.y = cy;
    group.add(glassBand);

    if (f > 0) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14),
        mats.stuccoWarm,
      );
      slab.position.y = f * floorH;
      group.add(slab);
    }
  }

  const corners: [number, number][] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ];
  corners.forEach(([cx, cz]) => {
    const pilaster = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, totalH + 0.04, 0.45),
      wallMat,
    );
    pilaster.position.set(cx, totalH / 2, cz);
    pilaster.castShadow = true;
    group.add(pilaster);
  });
}

function addEntrancePortico(
  group: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  mats: CampusMaterialLibrary,
) {
  const p = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.25, 1.8),
    mats.stuccoCream,
  );
  canopy.position.set(0, 2.3, 0.75);
  canopy.castShadow = true;
  p.add(canopy);

  const roof = createHippedRoof(
    {
      w: 3.1,
      d: 1.7,
      baseY: 2.42,
      roofH: 0.7,
      overhang: 0.2,
      hasGabletVents: false,
    },
    mats,
  );
  roof.position.z = 0.75;
  p.add(roof);

  [-1.25, 1.25].forEach((cx) => {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 2.3, 0.28),
      mats.stuccoCream,
    );
    col.position.set(cx, 1.15, 1.45);
    col.castShadow = true;
    p.add(col);
  });

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.9, 0.14),
    mats.lobbyDark,
  );
  door.position.set(0, 0.95, 0.02);
  p.add(door);

  p.position.set(x, 0, z);
  p.rotation.y = rotY;
  group.add(p);
}

function createSkywalkBetween(
  start: [number, number],
  end: [number, number],
  deckY: number,
  mats: CampusMaterialLibrary,
  roofMat: THREE.Material,
): THREE.Group {
  const skywalk = new THREE.Group();
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.24, length),
    mats.stuccoWarm,
  );
  deck.position.y = deckY;
  deck.castShadow = true;
  skywalk.add(deck);

  const glassL = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.95, length),
    mats.windowGlass,
  );
  glassL.position.set(-0.68, deckY + 0.58, 0);
  skywalk.add(glassL);

  const glassR = glassL.clone();
  glassR.position.x = 0.68;
  skywalk.add(glassR);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.2, length + 0.2),
    roofMat,
  );
  roof.position.y = deckY + 1.14;
  roof.castShadow = true;
  skywalk.add(roof);

  // Support columns flanking the road span cleanly near the building ends
  [-length * 0.36, length * 0.36].forEach((pz) => {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, deckY, 0.26),
      mats.plinthStone,
    );
    col.position.set(0, deckY / 2, pz);
    col.castShadow = true;
    skywalk.add(col);
  });

  skywalk.position.set((start[0] + end[0]) / 2, 0, (start[1] + end[1]) / 2);
  skywalk.rotation.y = angle;
  return skywalk;
}

export function createOtherCampusBuildings(
  mats: CampusMaterialLibrary,
): THREE.Group[] {
  const buildings: THREE.Group[] = [];

  // ------------------------------------------------------------------
  // 1. KE BLOCK (-28, -18): Iconic wedge/trapezoidal green-roofed complex
  //    2nd floor slab aligns at y = 2.96 for Skywalk-2
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'ke';

    const floors = 7;
    const floorH = 1.48;
    const totalH = floors * floorH; // 10.36

    const outerShape = new THREE.Shape();
    outerShape.moveTo(-10.5, -6.0); // NW corner
    outerShape.lineTo(9.8, -3.2); // NE corner
    outerShape.lineTo(-0.8, 8.6); // South apex facing PG Centre
    outerShape.lineTo(-10.5, -6.0);

    const innerHole = new THREE.Path();
    innerHole.moveTo(-6.4, -3.3);
    innerHole.lineTo(3.8, -1.7);
    innerHole.lineTo(-1.1, 4.0);
    innerHole.lineTo(-6.4, -3.3);
    outerShape.holes.push(innerHole);

    const keGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: totalH,
      bevelEnabled: false,
    });
    keGeo.rotateX(Math.PI / 2);
    keGeo.translate(0, totalH, 0);

    const keMain = new THREE.Mesh(keGeo, mats.keWall);
    keMain.castShadow = true;
    keMain.receiveShadow = true;
    g.add(keMain);

    for (let f = 0; f < floors; f++) {
      const bandGeo = new THREE.ExtrudeGeometry(outerShape, {
        depth: floorH * 0.45,
        bevelEnabled: false,
      });
      bandGeo.rotateX(Math.PI / 2);
      bandGeo.translate(0, f * floorH + floorH * 0.72, 0);
      const band = new THREE.Mesh(bandGeo, mats.windowGlass);
      band.scale.set(1.008, 1, 1.008);
      g.add(band);
    }

    const roofCapGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.36,
      bevelEnabled: false,
    });
    roofCapGeo.rotateX(Math.PI / 2);
    roofCapGeo.translate(0, totalH + 0.36, 0);
    const keGreenRoof = new THREE.Mesh(roofCapGeo, mats.keRoofGreen);
    keGreenRoof.scale.set(1.02, 1, 1.02);
    keGreenRoof.castShadow = true;
    keGreenRoof.receiveShadow = true;
    g.add(keGreenRoof);

    // Rear curved/angled riverfront wing extending East along Chitrapuzha River
    const rearWing = new THREE.Group();
    addMultiStoryWindowBands(rearWing, 12.2, 4.4, 7, 1.46, mats, mats.keWall);
    const rearRoof = new THREE.Mesh(
      new THREE.BoxGeometry(12.6, 0.36, 4.8),
      mats.keRoofGreen,
    );
    rearRoof.position.y = 7 * 1.46 + 0.18;
    rearRoof.castShadow = true;
    rearWing.add(rearRoof);
    rearWing.position.set(12.5, 0, -4.0);
    rearWing.rotation.y = -0.18;
    g.add(rearWing);

    // Front apex multi-level lobby with blue T-skylight (reaches 2nd floor for Skywalk-2)
    const frontLobby = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 4.3, 3.4),
      mats.keWall,
    );
    frontLobby.position.set(-0.9, 2.15, 9.5);
    frontLobby.rotation.y = 0.55;
    frontLobby.castShadow = true;
    g.add(frontLobby);

    const lobbySkylight = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.28, 1.7),
      mats.skylightBlue,
    );
    lobbySkylight.position.set(-0.9, 4.4, 9.5);
    lobbySkylight.rotation.y = 0.55;
    g.add(lobbySkylight);

    g.position.set(-28, 0, -18);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 2. PG CENTRE (-12, -6): L-shaped angled building + Teardrop island
  //    2nd floor slab aligns at y = 2.84 (matching Main Building & KE Block!)
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'pg';

    const pgFloorH = 1.42;
    const pgFloors = 4;
    const pgH = pgFloorH * pgFloors; // 5.68

    const pgCluster = new THREE.Group();
    const mainBar = new THREE.Group();
    addMultiStoryWindowBands(mainBar, 13.5, 4.8, pgFloors, pgFloorH, mats, mats.stuccoCream);
    mainBar.add(
      createHippedRoof(
        { w: 13.5, d: 4.8, baseY: pgH, roofH: 1.9, overhang: 0.45 },
        mats,
      ),
    );
    pgCluster.add(mainBar);

    const sideWing = new THREE.Group();
    addMultiStoryWindowBands(sideWing, 5.0, 7.2, pgFloors, pgFloorH, mats, mats.stuccoCream);
    sideWing.add(
      createHippedRoof(
        { w: 5.0, d: 7.2, baseY: pgH, roofH: 1.85, overhang: 0.42 },
        mats,
      ),
    );
    sideWing.position.set(-4.2, 0, -4.4);
    pgCluster.add(sideWing);

    addEntrancePortico(pgCluster, 2.0, 2.4, 0, mats);

    pgCluster.rotation.y = 0.55;
    g.add(pgCluster);

    // Landscaped green teardrop island inside the PG Centre front roundabout loop
    // World center: (-12 + 10.0, -6 + 3.0) = (-2.0, -3.0)
    const teardropCurb = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.2, 24),
      mats.plinthStone,
    );
    teardropCurb.scale.set(0.92, 1, 1.28);
    teardropCurb.position.set(10.0, 0.1, 3.0);
    teardropCurb.rotation.y = 0.52;
    teardropCurb.receiveShadow = true;
    g.add(teardropCurb);

    const teardropLawn = new THREE.Mesh(
      new THREE.CylinderGeometry(1.04, 1.04, 0.23, 24),
      mats.grassField,
    );
    teardropLawn.scale.set(0.92, 1, 1.28);
    teardropLawn.position.set(10.0, 0.12, 3.0);
    teardropLawn.rotation.y = 0.52;
    teardropLawn.receiveShadow = true;
    g.add(teardropLawn);

    g.position.set(-12, 0, -6);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // SKYWALK-1 (Main Building 2nd Floor <-> PG Centre 2nd Floor)
  // & SKYWALK-2 (PG Centre 2nd Floor <-> KE Block 2nd Floor)
  // ------------------------------------------------------------------
  {
    const skywalks = new THREE.Group();
    skywalks.userData.placeId = 'pg';
    // Skywalk-1: PG Centre SE 2nd-floor wall (-11.75, -3.35) to Main Building NW 2nd-floor wall (-6.45, 5.82)
    skywalks.add(
      createSkywalkBetween(
        [-11.75, -3.35],
        [-6.45, 5.82],
        2.78,
        mats,
        mats.terracottaRoof,
      ),
    );
    // Skywalk-2: PG Centre NW wing 2nd-floor wall (-20.0, -10.45) to KE Block SE 2nd-floor wall (-26.8, -11.0)
    skywalks.add(
      createSkywalkBetween(
        [-20.0, -10.45],
        [-26.8, -11.0],
        2.86,
        mats,
        mats.terracottaRoof,
      ),
    );
    buildings.push(skywalks);
  }

  // ------------------------------------------------------------------
  // 3. CANTEEN (9.5, -7.8): Long pavilion beside Chavara Hall
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'canteen';
    addMultiStoryWindowBands(g, 3.6, 8.8, 1, 3.1, mats, mats.stuccoCream);
    g.add(
      createHippedRoof(
        {
          w: 3.6,
          d: 8.8,
          baseY: 3.1,
          roofH: 1.5,
          overhang: 0.55,
          roofMaterial: mats.keRoofGreen,
        },
        mats,
      ),
    );
    g.position.set(9.5, 0, -7.8);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 4. CHAVARA HALL (18.5, -7.5): Rectangular auditorium beside Canteen
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'chavara';
    addMultiStoryWindowBands(g, 9.6, 4.8, 1, 3.1, mats, mats.stuccoCream);
    g.add(
      createHippedRoof(
        { w: 9.6, d: 4.8, baseY: 3.1, roofH: 1.5, overhang: 0.55 },
        mats,
      ),
    );
    addEntrancePortico(g, 0, 2.4, 0, mats);
    g.position.set(18.5, 0, -7.5);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 5. EXAM CENTRE (-2, -26): Northern academic annex near river greens
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'exam';
    addMultiStoryWindowBands(g, 9.2, 6.8, 2, 2.35, mats, mats.stuccoCream);
    g.add(
      createHippedRoof(
        { w: 9.2, d: 6.8, baseY: 4.7, roofH: 2.1, overhang: 0.5 },
        mats,
      ),
    );
    g.position.set(-2, 0, -26);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 6. MBA CAMPUS (44, -22): Twin tall riverfront towers + right courtyard wing
  //    Faithfully matching the top-right complex in Untitled1_e6a8e5fe.png
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'mba';

    // West Tower
    const tower1 = new THREE.Group();
    addMultiStoryWindowBands(tower1, 9.2, 8.2, 8, 2.1, mats, mats.mbaWall);
    tower1.add(
      createHippedRoof(
        { w: 9.2, d: 8.2, baseY: 16.8, roofH: 2.5, overhang: 0.55 },
        mats,
      ),
    );
    tower1.position.set(-10.5, 0, -3.5);
    g.add(tower1);

    // East Tallest Tower
    const tower2 = new THREE.Group();
    addMultiStoryWindowBands(tower2, 9.6, 8.8, 9, 2.15, mats, mats.mbaWall);
    tower2.add(
      createHippedRoof(
        {
          w: 9.6,
          d: 8.8,
          baseY: 19.35,
          roofH: 2.8,
          overhang: 0.6,
          hasClerestoryCap: true,
        },
        mats,
      ),
    );
    tower2.position.set(2.5, 0, -5.5);
    g.add(tower2);

    // Adjacent low-rise courtyard building on the far east (visible far-right of aerial photo)
    const eastWing = new THREE.Group();
    addMultiStoryWindowBands(eastWing, 9.5, 7.6, 3, 2.1, mats, mats.mbaWall);
    eastWing.add(
      createHippedRoof(
        { w: 9.5, d: 7.6, baseY: 6.3, roofH: 2.1, overhang: 0.5 },
        mats,
      ),
    );
    const centerWell = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.3, 2.6),
      mats.keRoofGreen,
    );
    centerWell.position.y = 8.45;
    eastWing.add(centerWell);
    eastWing.position.set(13.5, 0, 5.5);
    g.add(eastWing);

    g.position.set(44, 0, -22);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 7. MAIN GATE (30, 38): Rajagiri Vidya Peetham Twin-Arch Kerala Gate
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'gate';

    // Wide paved twin-lane apron & south diamond-grid approach forecourt
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.08, 5.2),
      mats.asphaltRoad,
    );
    apron.position.set(0, 0.04, 0);
    apron.receiveShadow = true;
    g.add(apron);

    const approachPad = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.07, 2.7),
      mats.diamondPaver,
    );
    approachPad.position.set(0, 0.036, 3.05);
    approachPad.receiveShadow = true;
    g.add(approachPad);

    // Outer left & right main piers (two-tone terracotta base + cream upper + corner pilasters)
    [-4.9, 4.9].forEach((px) => {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, 0.28, 1.72),
        mats.plinthStone,
      );
      plinth.position.set(px, 0.14, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      g.add(plinth);

      const lowerShaft = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 2.08, 1.48),
        mats.terracottaWall,
      );
      lowerShaft.position.set(px, 1.32, 0);
      lowerShaft.castShadow = true;
      lowerShaft.receiveShadow = true;
      g.add(lowerShaft);

      const upperShaft = new THREE.Mesh(
        new THREE.BoxGeometry(1.44, 2.1, 1.44),
        mats.stuccoCream,
      );
      upperShaft.position.set(px, 3.41, 0);
      upperShaft.castShadow = true;
      upperShaft.receiveShadow = true;
      g.add(upperShaft);

      // Vertical corner pilasters for recessed center panel look
      [-0.62, 0.62].forEach((dx) => {
        const lowerPil = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 2.08, 1.6),
          mats.terracottaWall,
        );
        lowerPil.position.set(px + dx, 1.32, 0);
        lowerPil.castShadow = true;
        g.add(lowerPil);

        const upperPil = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 2.1, 1.56),
          mats.stuccoCream,
        );
        upperPil.position.set(px + dx, 3.41, 0);
        upperPil.castShadow = true;
        g.add(upperPil);
      });

      const capital = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, 0.28, 1.72),
        mats.stuccoWarm,
      );
      capital.position.set(px, 4.58, 0);
      capital.castShadow = true;
      g.add(capital);
    });

    // Central Bell Tower Pier (solid terracotta pedestal + open U-cradle belfry)
    {
      const cPlinth = new THREE.Mesh(
        new THREE.BoxGeometry(1.82, 0.28, 1.72),
        mats.plinthStone,
      );
      cPlinth.position.set(0, 0.14, 0);
      cPlinth.castShadow = true;
      cPlinth.receiveShadow = true;
      g.add(cPlinth);

      const cPedestal = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 1.98, 1.52),
        mats.terracottaWall,
      );
      cPedestal.position.set(0, 1.27, 0);
      cPedestal.castShadow = true;
      cPedestal.receiveShadow = true;
      g.add(cPedestal);

      // U-cradle shoulders + upper cream belfry columns flanking open sky void
      [-0.59, 0.59].forEach((cx) => {
        const shoulder = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.42, 1.48),
          mats.terracottaWall,
        );
        shoulder.position.set(cx, 2.42, 0);
        shoulder.castShadow = true;
        g.add(shoulder);

        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 1.92, 1.4),
          mats.stuccoCream,
        );
        col.position.set(cx, 3.55, 0);
        col.castShadow = true;
        col.receiveShadow = true;
        g.add(col);
      });

      const cCapital = new THREE.Mesh(
        new THREE.BoxGeometry(1.82, 0.3, 1.74),
        mats.stuccoWarm,
      );
      cCapital.position.set(0, 4.58, 0);
      cCapital.castShadow = true;
      g.add(cCapital);

      // Hanging Bronze Bell inside open belfry
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.78, 8),
        mats.darkChassis,
      );
      rod.position.set(0, 4.05, 0);
      g.add(rod);

      const yoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.08, 0.14),
        mats.darkChassis,
      );
      yoke.position.set(0, 3.68, 0);
      g.add(yoke);

      const bellProfile = [
        new THREE.Vector2(0.0, 0.78),
        new THREE.Vector2(0.14, 0.74),
        new THREE.Vector2(0.19, 0.58),
        new THREE.Vector2(0.24, 0.32),
        new THREE.Vector2(0.36, 0.12),
        new THREE.Vector2(0.44, 0.02),
        new THREE.Vector2(0.4, 0.0),
        new THREE.Vector2(0.32, 0.1),
        new THREE.Vector2(0.0, 0.55),
      ];
      const bellMesh = new THREE.Mesh(
        new THREE.LatheGeometry(bellProfile, 22),
        mats.bronzeBell,
      );
      bellMesh.position.set(0, 2.9, 0);
      bellMesh.castShadow = true;
      g.add(bellMesh);

      const clapper = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 8),
        mats.bronzeBell,
      );
      clapper.position.set(0, 2.86, 0);
      g.add(clapper);

      // Rajagiri Vidya Peetham maroon & gold circular crest medallion on both faces
      [-1, 1].forEach((dir) => {
        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.48, 0.06, 28),
          mats.crestMaroon,
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0, 1.38, dir * 0.78);
        g.add(rim);

        const crestFace = new THREE.Mesh(
          new THREE.CircleGeometry(0.46, 28),
          mats.gateCrest,
        );
        crestFace.position.set(0, 1.38, dir * 0.815);
        if (dir < 0) crestFace.rotation.y = Math.PI;
        g.add(crestFace);
      });
    }

    // Continuous Cream Entablature Beam + Recessed Frieze with Kerala Teak Timber Brackets
    const lintelLower = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 0.42, 1.66),
      mats.stuccoCream,
    );
    lintelLower.position.set(0, 4.92, 0);
    lintelLower.castShadow = true;
    lintelLower.receiveShadow = true;
    g.add(lintelLower);

    const lintelTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.14, 1.8),
      mats.stuccoWarm,
    );
    lintelTrim.position.set(0, 5.16, 0);
    lintelTrim.castShadow = true;
    g.add(lintelTrim);

    const friezeWall = new THREE.Mesh(
      new THREE.BoxGeometry(11.3, 0.62, 1.52),
      mats.stuccoCream,
    );
    friezeWall.position.set(0, 5.52, 0);
    friezeWall.castShadow = true;
    g.add(friezeWall);

    // Dark teak vertical frieze slats across front & back
    const slatGeo = new THREE.BoxGeometry(0.09, 0.58, 0.12);
    for (let sx = -4.25; sx <= 4.25; sx += 0.53) {
      if (Math.abs(sx) < 0.72) continue;
      [-0.78, 0.78].forEach((sz) => {
        const slat = new THREE.Mesh(slatGeo, mats.teakTimber);
        slat.position.set(sx, 5.52, sz);
        slat.castShadow = true;
        g.add(slat);
      });
    }

    // Curved Kerala teak corbel brackets supporting the 3 pavilion overhangs
    const bracketShape = new THREE.Shape();
    bracketShape.moveTo(0, 0);
    bracketShape.lineTo(0.16, 0);
    bracketShape.quadraticCurveTo(0.18, 0.45, 0.55, 0.72);
    bracketShape.lineTo(0.55, 0.85);
    bracketShape.lineTo(0, 0.85);
    bracketShape.closePath();
    const bracketGeo = new THREE.ExtrudeGeometry(bracketShape, {
      depth: 0.12,
      bevelEnabled: false,
    });
    bracketGeo.translate(0, 0, -0.06);

    [-5.5, -4.3, -1.05, 1.05, 4.3, 5.5].forEach((bx) => {
      [-0.84, 0.84].forEach((bz) => {
        const br = new THREE.Mesh(bracketGeo, mats.teakTimber);
        br.position.set(bx, 5.12, bz);
        br.rotation.y = bz > 0 ? -Math.PI / 2 : Math.PI / 2;
        br.castShadow = true;
        g.add(br);
      });
    });

    // Three Projecting Terracotta Roof Pavilions + Two Connecting Hipped Spans
    [-4.9, 4.9].forEach((rx) => {
      const sidePav = new THREE.Group();
      sidePav.position.set(rx, 0, 0);
      sidePav.add(
        createHippedRoof(
          {
            w: 2.5,
            d: 2.05,
            baseY: 5.84,
            roofH: 1.05,
            overhang: 0.42,
            hasGabletVents: false,
          },
          mats,
        ),
      );
      [-1, 1].forEach((dir) => {
        const gable = createMiniGableHood(1.2, 0.72, 0.58, mats);
        gable.position.set(0, 5.84, dir * 1.15);
        if (dir < 0) gable.rotation.y = Math.PI;
        sidePav.add(gable);
      });
      g.add(sidePav);
    });

    // Center Pavilion (taller & wider, matching photo centerpiece)
    {
      const centerRiser = new THREE.Mesh(
        new THREE.BoxGeometry(2.85, 0.22, 1.85),
        mats.stuccoCream,
      );
      centerRiser.position.set(0, 5.9, 0);
      g.add(centerRiser);

      g.add(
        createHippedRoof(
          {
            w: 2.95,
            d: 2.25,
            baseY: 6.02,
            roofH: 1.24,
            overhang: 0.46,
            hasGabletVents: false,
          },
          mats,
        ),
      );

      [-1, 1].forEach((dir) => {
        const gable = createMiniGableHood(1.42, 0.85, 0.68, mats);
        gable.position.set(0, 6.02, dir * 1.28);
        if (dir < 0) gable.rotation.y = Math.PI;
        g.add(gable);
      });
    }

    // Two Recessed Connecting Roof Spans
    [-2.45, 2.45].forEach((cx) => {
      const linkRoof = createHippedRoof(
        {
          w: 2.9,
          d: 1.65,
          baseY: 5.82,
          roofH: 0.78,
          overhang: 0.34,
          hasGabletVents: false,
        },
        mats,
      );
      linkRoof.position.x = cx;
      g.add(linkRoof);
    });

    // White scalloped fascia accent strip along south & north eaves
    [-0.98, 0.98].forEach((ez) => {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(11.8, 0.08, 0.06),
        mats.whiteTrim,
      );
      trim.position.set(0, 5.76, ez);
      g.add(trim);
    });

    // Curved Random-Rubble Stone Wing Walls with Terracotta Coping (|x| = 5.65..9.5)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0, 2.35);
    wingShape.bezierCurveTo(1.25, 2.3, 2.25, 1.32, 3.85, 1.15);
    wingShape.lineTo(3.85, 0);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    wingGeo.translate(0, 0, -0.21);

    const copingShape = new THREE.Shape();
    copingShape.moveTo(-0.04, 2.34);
    copingShape.bezierCurveTo(1.25, 2.29, 2.25, 1.31, 3.88, 1.14);
    copingShape.lineTo(3.88, 1.3);
    copingShape.bezierCurveTo(2.25, 1.47, 1.25, 2.45, -0.04, 2.5);
    copingShape.closePath();
    const copingGeo = new THREE.ExtrudeGeometry(copingShape, {
      depth: 0.56,
      bevelEnabled: false,
    });
    copingGeo.translate(0, 0, -0.28);

    [-1, 1].forEach((side) => {
      const wingGrp = new THREE.Group();
      const wall = new THREE.Mesh(wingGeo, mats.plinthStone);
      wall.castShadow = true;
      wall.receiveShadow = true;
      wingGrp.add(wall);

      const coping = new THREE.Mesh(copingGeo, mats.terracottaRidge);
      coping.castShadow = true;
      wingGrp.add(coping);

      wingGrp.position.set(side * 5.65, 0, 0);
      if (side < 0) wingGrp.scale.x = -1;
      g.add(wingGrp);
    });

    // Open Ornate Wrought-Iron Gates (swung inward into campus so roadways are clear)
    const createGateLeaf = (hingeDir: number) => {
      const leaf = new THREE.Group();
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.52, 0.07, 0.05),
        mats.darkChassis,
      );
      frame.position.set(hingeDir * 0.76, 0.25, 0);
      leaf.add(frame);

      const midRail = new THREE.Mesh(
        new THREE.BoxGeometry(1.52, 0.08, 0.05),
        mats.busYellow,
      );
      midRail.position.set(hingeDir * 0.76, 1.05, 0);
      leaf.add(midRail);

      for (let i = 0; i <= 7; i++) {
        const px = hingeDir * (0.08 + i * 0.195);
        const h = 1.45 + (i / 7) * 0.55;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, h, 0.04),
          mats.darkChassis,
        );
        bar.position.set(px, 0.22 + h / 2, 0);
        leaf.add(bar);
      }
      return leaf;
    };

    const gateConfigs: [number, number, number][] = [
      [-4.12, 1, -1.15],
      [-0.84, -1, 1.15],
      [0.84, 1, -1.15],
      [4.12, -1, 1.15],
    ];
    gateConfigs.forEach(([hx, dir, rot]) => {
      const leaf = createGateLeaf(dir);
      leaf.position.set(hx, 0, -0.35);
      leaf.rotation.y = rot;
      g.add(leaf);
    });

    // Terracotta Planter Urns & Shrubs flanking center pier & wing walls
    const urnProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.26, 0.25),
      new THREE.Vector2(0.28, 0.42),
      new THREE.Vector2(0.22, 0.52),
      new THREE.Vector2(0.3, 0.58),
      new THREE.Vector2(0.24, 0.6),
    ];
    const urnGeo = new THREE.LatheGeometry(urnProfile, 14);
    const shrubGeo = new THREE.DodecahedronGeometry(0.36, 1);

    const planterSpots: [number, number][] = [
      [-0.82, 0.96],
      [0.82, 0.96],
      [-6.35, 0.58],
      [-7.55, 0.58],
      [-8.75, 0.58],
      [6.35, 0.58],
      [7.55, 0.58],
      [8.75, 0.58],
    ];
    planterSpots.forEach(([ux, uz]) => {
      const urn = new THREE.Mesh(urnGeo, mats.terracottaRidge);
      urn.position.set(ux, 0, uz);
      urn.castShadow = true;
      g.add(urn);

      const shrub = new THREE.Mesh(shrubGeo, mats.grassField);
      shrub.position.set(ux, 0.78, uz);
      shrub.scale.set(1.05, 1.25, 1.05);
      shrub.castShadow = true;
      g.add(shrub);
    });

    g.position.set(30, 0, 38);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 8. ROUNDABOUT (30, 22): 4-way central junction
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'round';

    const asphaltRing = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.3, 0.14, 36),
      mats.asphaltRoad,
    );
    asphaltRing.position.y = 0.07;
    asphaltRing.receiveShadow = true;
    g.add(asphaltRing);

    const curbRing = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.7, 0.24, 32),
      mats.plinthStone,
    );
    curbRing.position.y = 0.12;
    curbRing.receiveShadow = true;
    g.add(curbRing);

    const centerLawn = new THREE.Mesh(
      new THREE.CylinderGeometry(3.35, 3.35, 0.28, 32),
      mats.grassField,
    );
    centerLawn.position.y = 0.15;
    centerLawn.receiveShadow = true;
    g.add(centerLawn);

    g.position.set(30, 0, 22);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 9. BUS BAY (-28, 15): Twin rows of yellow college buses + shelter
  //    Moved west toward the former football ground zone, clear of roads
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'bus';

    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.12, 9.6),
      mats.asphaltRoad,
    );
    lot.position.y = 0.06;
    lot.receiveShadow = true;
    g.add(lot);

    // 2 rows x 5 yellow college buses cleanly inside the paved lot
    [-2.2, 2.2].forEach((rowZ) => {
      for (let i = 0; i < 5; i++) {
        const bus = new THREE.Group();
        const bx = -4.1 + i * 2.05;

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 1.3, 3.6),
          mats.busYellow,
        );
        body.position.y = 0.95;
        body.castShadow = true;
        body.receiveShadow = true;
        bus.add(body);

        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(1.04, 0.13, 3.35),
          mats.whiteTrim,
        );
        roof.position.y = 1.66;
        bus.add(roof);

        const sideWindows = new THREE.Mesh(
          new THREE.BoxGeometry(1.19, 0.42, 2.95),
          mats.windowGlass,
        );
        sideWindows.position.y = 1.2;
        bus.add(sideWindows);

        const windshield = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 0.48, 0.08),
          mats.windowGlass,
        );
        windshield.position.set(0, 1.2, 1.81);
        bus.add(windshield);

        bus.position.set(bx, 0.08, rowZ);
        bus.rotation.y = 0.22;
        g.add(bus);
      }
    });

    // Red-roofed bus shelter along northern edge of Bus Bay
    const shed = new THREE.Group();
    const shedPosts = [-3.6, 0, 3.6];
    shedPosts.forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 2.0, 0.22),
        mats.plinthStone,
      );
      post.position.set(px, 1.0, 0);
      post.castShadow = true;
      shed.add(post);
    });
    shed.add(
      createHippedRoof(
        {
          w: 8.6,
          d: 2.6,
          baseY: 2.0,
          roofH: 0.95,
          overhang: 0.25,
          hasGabletVents: false,
        },
        mats,
      ),
    );
    shed.position.set(0, 0, -6.2);
    g.add(shed);

    g.position.set(-28.0, 0, 15.0);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 10. CRICKET GROUND (-52.5, -23.5) — spanning north to Y = -47, ending at Y = 0
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'cricket';

    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.1, 48),
      mats.grassField,
    );
    turf.scale.set(9.5, 1, 23.5);
    turf.position.y = 0.05;
    turf.receiveShadow = true;
    g.add(turf);

    const boundary = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 0.895, 48),
      mats.roadStripe,
    );
    boundary.rotation.x = -Math.PI / 2;
    boundary.scale.set(9.5, 23.5, 1);
    boundary.position.y = 0.12;
    g.add(boundary);

    const pitch = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.04, 10.2),
      mats.sandPitch,
    );
    pitch.position.y = 0.11;
    pitch.receiveShadow = true;
    g.add(pitch);

    g.position.set(-52.5, 0, -23.5);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 11. FOOTBALL GROUND (-52.5, 7.2) — right south of Cricket (Y = 1.5..12.9),
  //     west of the mini canal, oriented East-West with division border at Y = 0.75
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'football';

    const turf = new THREE.Mesh(
      new THREE.BoxGeometry(18.0, 0.1, 11.4),
      mats.grassField,
    );
    turf.position.y = 0.05;
    turf.receiveShadow = true;
    g.add(turf);

    // Subtle division curb along the north edge separating Football & Cricket (at Y ≈ 0.75)
    const division = new THREE.Mesh(
      new THREE.BoxGeometry(18.4, 0.18, 0.28),
      mats.soilEdge,
    );
    division.position.set(0, 0.09, -6.45);
    division.receiveShadow = true;
    g.add(division);

    const lineH = 0.13;
    const addStripe = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.03, d),
        mats.roadStripe,
      );
      m.position.set(x, lineH, z);
      g.add(m);
    };
    // Outer pitch lines & halfway line (East-West orientation)
    addStripe(16.4, 0.18, 0, -4.7);
    addStripe(16.4, 0.18, 0, 4.7);
    addStripe(0.18, 9.4, -8.2, 0);
    addStripe(0.18, 9.4, 8.2, 0);
    addStripe(0.18, 9.4, 0, 0);

    // Penalty boxes & goal areas on both West & East ends (right next to canal)
    [-1, 1].forEach((dir) => {
      const goalX = dir * 8.2;
      // 18-yard penalty box
      addStripe(2.7, 0.16, goalX - dir * 1.35, -2.9);
      addStripe(2.7, 0.16, goalX - dir * 1.35, 2.9);
      addStripe(0.16, 5.8, goalX - dir * 2.7, 0);
      // 6-yard goal box
      addStripe(1.1, 0.15, goalX - dir * 0.55, -1.55);
      addStripe(1.1, 0.15, goalX - dir * 0.55, 1.55);
      addStripe(0.15, 3.1, goalX - dir * 1.1, 0);
    });

    const centerCircle = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 1.9, 36),
      mats.roadStripe,
    );
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.y = lineH + 0.01;
    g.add(centerCircle);

    // Goalposts on West (-8.2) and East (+8.2, near canal) ends
    [-8.2, 8.2].forEach((gx) => {
      const crossbar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8),
        mats.whiteTrim,
      );
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(gx, 1.35, 0);
      g.add(crossbar);

      [-1.4, 1.4].forEach((gz) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 1.35, 8),
          mats.whiteTrim,
        );
        post.position.set(gx, 0.675, gz);
        g.add(post);
      });
    });

    g.position.set(-52.5, 0, 7.2);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 11b. VOLLEYBALL COURT (-59.5, 32.5) — Y-axis oriented on far west edge
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'volleyball';

    // Compacted clay/sand court surface (no grass)
    const courtFloor = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.1, 9.4),
      mats.sandPitch,
    );
    courtFloor.position.y = 0.05;
    courtFloor.receiveShadow = true;
    g.add(courtFloor);

    const border = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.06, 9.7),
      mats.plinthStone,
    );
    border.position.y = 0.03;
    border.receiveShadow = true;
    g.add(border);

    // White court lines (long axis along Y)
    const lineY = 0.115;
    const addCourtLine = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.02, d),
        mats.roadStripe,
      );
      m.position.set(x, lineY, z);
      g.add(m);
    };
    addCourtLine(4.2, 0.12, 0, -4.1);
    addCourtLine(4.2, 0.12, 0, 4.1);
    addCourtLine(0.12, 8.2, -2.1, 0);
    addCourtLine(0.12, 8.2, 2.1, 0);
    addCourtLine(4.2, 0.12, 0, 0);
    // Attack lines
    addCourtLine(4.2, 0.1, 0, -1.4);
    addCourtLine(4.2, 0.1, 0, 1.4);

    // Net posts & net spanning X at Z = 0
    [-2.35, 2.35].forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.55, 8),
        mats.whiteTrim,
      );
      post.position.set(px, 0.78, 0);
      post.castShadow = true;
      g.add(post);
    });
    const netTop = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.08, 0.06),
      mats.whiteTrim,
    );
    netTop.position.set(0, 1.48, 0);
    g.add(netTop);
    const netMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.65, 0.55, 0.03),
      mats.windowGlass,
    );
    netMesh.position.set(0, 1.18, 0);
    g.add(netMesh);

    g.position.set(-59.5, 0, 32.5);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 11c. WEST CAR PARKING (-48.8, 26.85) — simple rectangular sand-topped
  //      parking ground (X = -55..-42.6, Y = 14.8..38.9), no markings
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'west-parking';

    const soilBase = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, 0.08, 24.1),
      mats.soilEdge,
    );
    soilBase.position.y = 0.04;
    soilBase.receiveShadow = true;
    g.add(soilBase);

    const sandGround = new THREE.Mesh(
      new THREE.BoxGeometry(12.0, 0.1, 23.7),
      mats.sandPitch,
    );
    sandGround.position.y = 0.055;
    sandGround.receiveShadow = true;
    g.add(sandGround);

    g.position.set(-48.8, 0, 26.85);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 11d. BASKETBALL COURTS (-30, 32.5) — Double court oriented along Y axis
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'basketball';

    // Outer curb + dark paved apron holding two side-by-side courts
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.08, 9.6),
      mats.plinthStone,
    );
    curb.position.y = 0.04;
    curb.receiveShadow = true;
    g.add(curb);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 0.1, 9.0),
      mats.asphaltRoad,
    );
    apron.position.y = 0.05;
    apron.receiveShadow = true;
    g.add(apron);

    const lineY = 0.125;
    const addLine = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.02, d),
        mats.roadStripe,
      );
      m.position.set(x, lineY, z);
      g.add(m);
    };

    // Two parallel courts centered at cx = -2.55 and +2.55 (oriented along Y)
    [-2.55, 2.55].forEach((cx) => {
      const courtPad = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.02, 8.2),
        mats.terracottaRidge,
      );
      courtPad.position.set(cx, 0.105, 0);
      courtPad.receiveShadow = true;
      g.add(courtPad);

      // Perimeter & center line
      addLine(4.2, 0.1, cx, -4.1);
      addLine(4.2, 0.1, cx, 4.1);
      addLine(0.1, 8.2, cx - 2.1, 0);
      addLine(0.1, 8.2, cx + 2.1, 0);
      addLine(4.2, 0.1, cx, 0);

      const centerCircle = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.65, 24),
        mats.roadStripe,
      );
      centerCircle.rotation.x = -Math.PI / 2;
      centerCircle.position.set(cx, lineY + 0.005, 0);
      g.add(centerCircle);

      // Keys, free-throw circles & basketball hoops at North (-4.1) and South (+4.1)
      [-1, 1].forEach((dir) => {
        const endZ = dir * 4.1;
        const keyPaint = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.02, 1.85),
          mats.keRoofGreen,
        );
        keyPaint.position.set(cx, 0.115, endZ - dir * 0.925);
        g.add(keyPaint);

        addLine(1.4, 0.09, cx, endZ - dir * 1.85);
        addLine(0.09, 1.85, cx - 0.7, endZ - dir * 0.925);
        addLine(0.09, 1.85, cx + 0.7, endZ - dir * 0.925);

        // Stanchion, backboard & hoop rim
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.07, 1.85, 8),
          mats.darkChassis,
        );
        pole.position.set(cx, 0.93, endZ + dir * 0.25);
        pole.castShadow = true;
        g.add(pole);

        const backboard = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.6, 0.06),
          mats.whiteTrim,
        );
        backboard.position.set(cx, 1.72, endZ - dir * 0.12);
        backboard.castShadow = true;
        g.add(backboard);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.18, 0.03, 6, 16),
          mats.busYellow,
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(cx, 1.54, endZ - dir * 0.32);
        g.add(rim);
      });
    });

    g.position.set(-30.0, 0, 32.5);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 12. PARKING & COVERED SHEDS (44, 15) along eastern road to MBA
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'parking';

    const asphalt = new THREE.Mesh(
      new THREE.BoxGeometry(15.0, 0.12, 9.6),
      mats.asphaltRoad,
    );
    asphalt.position.y = 0.06;
    asphalt.receiveShadow = true;
    g.add(asphalt);

    // Long red-roofed covered parking shed visible along eastern avenue in aerial photo
    const shed = new THREE.Group();
    shed.add(
      createHippedRoof(
        {
          w: 13.0,
          d: 2.6,
          baseY: 1.9,
          roofH: 0.75,
          overhang: 0.25,
          hasGabletVents: false,
        },
        mats,
      ),
    );
    [-5.5, 0, 5.5].forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 1.9, 0.22),
        mats.plinthStone,
      );
      post.position.set(px, 0.95, 0);
      shed.add(post);
    });
    shed.position.set(0, 0, -2.6);
    g.add(shed);

    for (let i = -5; i <= 5; i += 2.5) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.03, 3.2),
        mats.roadStripe,
      );
      stripe.position.set(i, 0.13, 2.2);
      g.add(stripe);
    }

    g.position.set(44, 0, 15);
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 13. CHAYA PEDDIKA (24.5, 14.5): Traditional campus tea spot + 2 round table sets
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'chaya-peddika';

    // Brick-paved courtyard seating terrace
    const terraceCurb = new THREE.Mesh(
      new THREE.BoxGeometry(3.9, 0.08, 3.2),
      mats.plinthStone,
    );
    terraceCurb.position.y = 0.04;
    terraceCurb.receiveShadow = true;
    g.add(terraceCurb);

    const terraceDeck = new THREE.Mesh(
      new THREE.BoxGeometry(3.65, 0.04, 2.95),
      mats.brickPaver,
    );
    terraceDeck.position.y = 0.095;
    terraceDeck.receiveShadow = true;
    g.add(terraceDeck);

    // Traditional wooden & terracotta-roofed tea kiosk on the north side (z = -0.78)
    const kiosk = new THREE.Group();
    kiosk.position.set(0, 0.11, -0.78);

    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.92, 1.05),
      mats.terracottaWall,
    );
    counterBase.position.y = 0.46;
    counterBase.castShadow = true;
    counterBase.receiveShadow = true;
    kiosk.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.08, 1.22),
      mats.stuccoWarm,
    );
    counterTop.position.set(0, 0.95, 0.04);
    counterTop.castShadow = true;
    kiosk.add(counterTop);

    // Back wall & warm interior alcove
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 1.05, 0.14),
      mats.stuccoCream,
    );
    backWall.position.set(0, 1.48, -0.44);
    backWall.castShadow = true;
    kiosk.add(backWall);

    const glowPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.72, 0.06),
      mats.lobbyGlow,
    );
    glowPanel.position.set(0, 1.42, -0.35);
    kiosk.add(glowPanel);

    // Four teak timber corner posts supporting roof
    [
      [-1.08, -0.44],
      [1.08, -0.44],
      [-1.08, 0.44],
      [1.08, 0.44],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 1.06, 0.11),
        mats.teakTimber,
      );
      post.position.set(px, 1.48, pz);
      post.castShadow = true;
      kiosk.add(post);
    });

    // Brass tea boiler / samovar on the counter
    const samovar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.15, 0.34, 14),
      mats.bronzeBell,
    );
    samovar.position.set(-0.65, 1.16, 0.25);
    samovar.castShadow = true;
    kiosk.add(samovar);

    const glassJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.22, 10),
      mats.windowGlass,
    );
    glassJar.position.set(0.62, 1.1, 0.28);
    kiosk.add(glassJar);

    // Front CHAYA PEDDIKA wooden signboard
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.34, 0.06),
      mats.chayaSign,
    );
    signBoard.position.set(0, 1.88, 0.5);
    signBoard.castShadow = true;
    kiosk.add(signBoard);

    kiosk.add(
      createHippedRoof(
        {
          w: 2.35,
          d: 1.25,
          baseY: 2.02,
          roofH: 0.72,
          overhang: 0.34,
          hasGabletVents: false,
        },
        mats,
      ),
    );
    g.add(kiosk);

    // Two Round Tables with Chairs on the front terrace (z = +0.72, x = -0.92 & +0.92)
    [-0.92, 0.92].forEach((tx) => {
      const tableGrp = new THREE.Group();
      tableGrp.position.set(tx, 0.115, 0.72);

      // Pedestal foot, stem & round tabletop
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.04, 14),
        mats.darkChassis,
      );
      foot.position.y = 0.02;
      tableGrp.add(foot);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10),
        mats.darkChassis,
      );
      stem.position.y = 0.33;
      stem.castShadow = true;
      tableGrp.add(stem);

      const tableTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 0.05, 18),
        mats.stuccoWarm,
      );
      tableTop.position.y = 0.65;
      tableTop.castShadow = true;
      tableTop.receiveShadow = true;
      tableGrp.add(tableTop);

      // Two tea cups on each round table
      [-0.12, 0.11].forEach((cx, ci) => {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.028, 0.07, 8),
          mats.whiteTrim,
        );
        cup.position.set(cx, 0.71, ci === 0 ? 0.08 : -0.1);
        tableGrp.add(cup);
      });

      // Three chairs tucked neatly around each round table
      [0.45, 2.55, 4.6].forEach((ang) => {
        const chair = new THREE.Group();
        const r = 0.56;
        chair.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
        chair.rotation.y = -ang + Math.PI / 2;

        const seat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12),
          mats.terracottaWall,
        );
        seat.position.y = 0.38;
        seat.castShadow = true;
        chair.add(seat);

        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.035, 0.38, 8),
          mats.darkChassis,
        );
        leg.position.y = 0.19;
        chair.add(leg);

        const backrest = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.24, 0.035),
          mats.teakTimber,
        );
        backrest.position.set(0, 0.54, -0.14);
        backrest.castShadow = true;
        chair.add(backrest);

        tableGrp.add(chair);
      });

      g.add(tableGrp);
    });

    // Positioned in the cleared space at X ≈ 25, Y ≈ 15 with clean roundabout clearance
    g.position.set(24.5, 0, 14.5);
    g.rotation.y = -0.52;
    buildings.push(g);
  }

  // ------------------------------------------------------------------
  // 14. RAJAGIRI VALLEY ROAD MARKER (48, 43) for interactive selection
  // ------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.userData.placeId = 'valley-road';
    const hitPlane = new THREE.Mesh(
      new THREE.BoxGeometry(128, 0.2, 5.5),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitPlane.position.set(-48, 0.1, 0);
    g.add(hitPlane);
    g.position.set(48, 0, 43);
    buildings.push(g);
  }

  return buildings;
}
