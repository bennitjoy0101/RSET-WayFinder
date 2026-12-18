import * as THREE from 'three';
import { BUILDINGS, GRAPH_NODES } from '../data/campusData';

/**
 * Centralized Coordinate Conversion Utility
 *
 * Campus Space (georeferenced meters around 9.9932°N, 76.3585°E):
 *   +X = East
 *   +Y = North
 *   +Z = Up
 *
 * Three.js World Space (right-handed):
 *   +X = East   (campusX)
 *   +Y = Up     (campusZ)
 *   +Z = South  (-campusY)
 */

export interface CampusPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface ThreeBoxPlacement {
  width: number;
  height: number;
  depth: number;
  centerX: number;
  centerY: number;
  centerZ: number;
}

/**
 * Converts campus coordinates (East, North, Up) to Three.js world coordinates (East, Up, South).
 */
export function campusToThree(
  campusX: number,
  campusY: number,
  campusZ = 0,
  out = new THREE.Vector3()
): THREE.Vector3 {
  return out.set(campusX, campusZ, -campusY);
}

/**
 * Converts Three.js world coordinates (East, Up, South) back to campus coordinates (East, North, Up).
 */
export function threeToCampus(vec: THREE.Vector3): CampusPoint3D {
  return {
    x: vec.x,
    y: -vec.z,
    z: vec.y,
  };
}

/**
 * Converts a campus BoxPart definition [x..x+w, y..y+d, z0..z1] into Three.js BoxGeometry
 * dimensions and center position.
 */
export function campusBoxToThreePlacement(
  x: number,
  y: number,
  w: number,
  d: number,
  z0: number,
  z1: number
): ThreeBoxPlacement {
  return {
    width: w,
    height: z1 - z0,
    depth: d,
    centerX: x + w * 0.5,
    centerY: (z0 + z1) * 0.5,
    centerZ: -(y + d * 0.5),
  };
}

/**
 * Converts a campus 2D polygon [(campusX, campusY), ...] into a CCW THREE.Shape
 * suitable for ExtrudeGeometry rotated into (East, Up, South) via rotateX(-Math.PI / 2).
 */
export function campusPolyToShape(pts: [number, number][]): THREE.Shape {
  const vec2s = pts.map(([px, py]) => new THREE.Vector2(px, py));
  if (THREE.ShapeUtils.isClockWise(vec2s)) {
    vec2s.reverse();
  }
  const shape = new THREE.Shape();
  vec2s.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, p.y);
    else shape.lineTo(p.x, p.y);
  });
  shape.closePath();
  return shape;
}

/**
 * Converts compass heading in degrees (0° = North/+campusY, 90° = East/+campusX)
 * into a Y-axis rotation (radians) for a Three.js object whose forward axis is -Z (North).
 */
export function campusHeadingToThreeRotY(headingDeg: number): number {
  const rad = THREE.MathUtils.degToRad(headingDeg);
  return -rad;
}

export interface CoordinateValidationReport {
  valid: boolean;
  checkedBuildings: number;
  checkedNodes: number;
  errors: string[];
}

/**
 * Validates round-trip coordinate conversion and relative spatial invariants
 * using known campus buildings and navigation graph nodes.
 */
export function validateCoordinateMapping(): CoordinateValidationReport {
  const errors: string[] = [];
  const tmp = new THREE.Vector3();

  // 1. Validate building centers & part bounds
  for (const b of BUILDINGS) {
    campusToThree(b.center.x, b.center.y, b.labelPos.z, tmp);
    const back = threeToCampus(tmp);
    if (
      Math.abs(back.x - b.center.x) > 1e-6 ||
      Math.abs(back.y - b.center.y) > 1e-6 ||
      Math.abs(back.z - b.labelPos.z) > 1e-6
    ) {
      errors.push(`Round-trip mismatch on building ${b.id}`);
    }
    if (Math.sign(tmp.z) !== -Math.sign(b.center.y) && b.center.y !== 0) {
      errors.push(`North/South sign mismatch on building ${b.id}`);
    }
  }

  // 2. Validate key directional bearings between landmarks
  const main = BUILDINGS.find((b) => b.id === 'b_main');
  const ke = BUILDINGS.find((b) => b.id === 'b_ke');
  const gate = BUILDINGS.find((b) => b.id === 'b_gate');
  const sanjoe = BUILDINGS.find((b) => b.id === 'b_sanjoe');
  if (main && ke && gate && sanjoe) {
    const pMain = campusToThree(main.center.x, main.center.y, 0);
    const pKe = campusToThree(ke.center.x, ke.center.y, 0);
    const pGate = campusToThree(gate.center.x, gate.center.y, 0);
    const pSanjoe = campusToThree(sanjoe.center.x, sanjoe.center.y, 0);

    // KE Block is NW of Main Block => smaller X (West), smaller Z (North)
    if (!(pKe.x < pMain.x && pKe.z < pMain.z)) {
      errors.push('KE Block should be North-West of Main Block in Three.js coordinates');
    }
    // Main Gate is SE of Main Block => larger X (East), larger Z (South)
    if (!(pGate.x > pMain.x && pGate.z > pMain.z)) {
      errors.push('Main Gate should be South-East of Main Block in Three.js coordinates');
    }
    // Sanjoe Hostel is NE of Main Gate => larger X (East), smaller Z (North)
    if (!(pSanjoe.x > pGate.x && pSanjoe.z < pGate.z)) {
      errors.push('Sanjoe Hostel should be North-East of Main Gate in Three.js coordinates');
    }
  }

  // 3. Validate all navigation graph nodes preserve planar distances
  const nodeKeys = Object.keys(GRAPH_NODES);
  for (const key of nodeKeys) {
    const n = GRAPH_NODES[key];
    campusToThree(n.x, n.y, 0, tmp);
    const back = threeToCampus(tmp);
    if (Math.abs(back.x - n.x) > 1e-6 || Math.abs(back.y - n.y) > 1e-6) {
      errors.push(`Graph node ${key} failed round-trip conversion`);
    }
  }

  if (GRAPH_NODES.n_gate && GRAPH_NODES.n_ke) {
    const a = GRAPH_NODES.n_gate;
    const b = GRAPH_NODES.n_ke;
    const campusDist = Math.hypot(b.x - a.x, b.y - a.y);
    const ta = campusToThree(a.x, a.y, 0);
    const tb = campusToThree(b.x, b.y, 0);
    const threeDist = Math.hypot(tb.x - ta.x, tb.z - ta.z);
    if (Math.abs(campusDist - threeDist) > 1e-6) {
      errors.push('Planar distance mismatch between campus and Three.js space');
    }
  }

  return {
    valid: errors.length === 0,
    checkedBuildings: BUILDINGS.length,
    checkedNodes: nodeKeys.length,
    errors,
  };
}
