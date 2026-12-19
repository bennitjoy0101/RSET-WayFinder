import {
  BuildingGpsBoundary,
  CAMPUS_GPS_CONFIG,
  CampusGpsConfig,
  GpsCoord,
  GpsReferencePoint,
} from '../data/gpsConfig';

export interface MapPoint2D {
  /** Three.js world X (East-West) */
  x: number;
  /** Three.js world Z (North-South, shown as Y on the campus X/Y grid) */
  z: number;
}

export interface PointAlignmentResidual {
  id: string;
  predictedX: number;
  predictedY: number;
  errMapUnits: number;
  errMeters: number;
}

export interface AffineGpsAlignment {
  originLat: number;
  originLng: number;
  metersPerDegLat: number;
  metersPerDegLng: number;
  /** Forward: mapX = a * eastM + b * northM + tx */
  a: number;
  b: number;
  tx: number;
  /** Forward: mapY (world Z) = c * eastM + d * northM + ty */
  c: number;
  d: number;
  ty: number;
  /** Derived average scale (meters per map unit) */
  metersPerMapUnit: number;
  /** Root-mean-square alignment error across reference points (in map units) */
  rmseMapUnits: number;
  /** Root-mean-square alignment error across reference points (in meters) */
  rmseMeters: number;
  /** Maximum single-point alignment error (in meters) */
  maxErrorMeters: number;
  /** Per-point alignment residuals */
  residuals: PointAlignmentResidual[];
  pointCount: number;
}

export const GPS_CALIBRATION_STORAGE_KEY = 'rset_wayfinder_gps_calibration_v1';

export function loadSavedCalibrationPoints(): GpsReferencePoint[] {
  try {
    const raw = window.localStorage.getItem(GPS_CALIBRATION_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: GpsReferencePoint[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (
        typeof rec.id !== 'string' ||
        typeof rec.label !== 'string' ||
        typeof rec.mapX !== 'number' ||
        !Number.isFinite(rec.mapX) ||
        typeof rec.mapY !== 'number' ||
        !Number.isFinite(rec.mapY)
      ) {
        continue;
      }
      const lat =
        typeof rec.lat === 'number' && Number.isFinite(rec.lat) && rec.lat >= -90 && rec.lat <= 90
          ? rec.lat
          : null;
      const lng =
        typeof rec.lng === 'number' && Number.isFinite(rec.lng) && rec.lng >= -180 && rec.lng <= 180
          ? rec.lng
          : null;
      out.push({
        id: rec.id,
        label: rec.label,
        mapX: rec.mapX,
        mapY: rec.mapY,
        lat,
        lng,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCalibrationPoints(points: GpsReferencePoint[]): void {
  try {
    window.localStorage.setItem(GPS_CALIBRATION_STORAGE_KEY, JSON.stringify(points));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function clearSavedCalibrationPoints(): void {
  try {
    window.localStorage.removeItem(GPS_CALIBRATION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function validateLatLng(
  latInput: string,
  lngInput: string
): { ok: true; lat: number; lng: number } | { ok: false; error: string } {
  const latStr = latInput.trim();
  const lngStr = lngInput.trim();
  if (!latStr || !lngStr) {
    return { ok: false, error: 'Enter both latitude and longitude.' };
  }
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ok: false, error: 'Latitude and longitude must be valid decimal numbers.' };
  }
  if (lat < -90 || lat > 90) {
    return { ok: false, error: 'Latitude must be between -90 and 90.' };
  }
  if (lng < -180 || lng > 180) {
    return { ok: false, error: 'Longitude must be between -180 and 180.' };
  }
  return { ok: true, lat, lng };
}

export interface DetectedBuildingMatch {
  placeId: string;
  name: string;
  match: 'inside' | 'nearest';
  distanceMeters: number;
}

const EARTH_RADIUS_M = 6371000;
const DEG_TO_RAD = Math.PI / 180;

export function haversineMeters(a: GpsCoord, b: GpsCoord): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function getCalibratedRefPoints(
  points: GpsReferencePoint[]
): (GpsReferencePoint & { lat: number; lng: number })[] {
  return points.filter(
    (p): p is GpsReferencePoint & { lat: number; lng: number } =>
      typeof p.lat === 'number' &&
      Number.isFinite(p.lat) &&
      typeof p.lng === 'number' &&
      Number.isFinite(p.lng)
  );
}

/**
 * Returns true if at least 3 reference points in config have real lat/lng values.
 */
export function isGpsAlignmentConfigured(config: CampusGpsConfig = CAMPUS_GPS_CONFIG): boolean {
  return getCalibratedRefPoints(config.referencePoints).length >= 3;
}

function solve3x3(M: number[][], rhs: number[]): [number, number, number] | null {
  // Gaussian elimination with partial pivoting
  const A = M.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    }
    if (Math.abs(A[pivot][col]) < 1e-10) return null;
    [A[col], A[pivot]] = [A[pivot], A[col]];
    const div = A[col][col];
    for (let c = col; c < 4; c++) A[col][c] /= div;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c < 4; c++) A[r][c] -= factor * A[col][c];
    }
  }
  return [A[0][3], A[1][3], A[2][3]];
}

/**
 * Computes an exact (3 points) or least-squares (4+ points) 2D affine mapping
 * between local tangent GPS meters (eastM, northM) and existing map coordinates (mapX, mapY).
 * Returns null if fewer than 3 calibrated reference points are provided or points are collinear.
 */
export function computeAffineAlignment(
  config: CampusGpsConfig = CAMPUS_GPS_CONFIG
): AffineGpsAlignment | null {
  const valid = getCalibratedRefPoints(config.referencePoints);
  if (valid.length < 3) return null;

  const originLat =
    config.origin.lat !== null && Number.isFinite(config.origin.lat)
      ? config.origin.lat
      : valid.reduce((s, p) => s + p.lat, 0) / valid.length;
  const originLng =
    config.origin.lng !== null && Number.isFinite(config.origin.lng)
      ? config.origin.lng
      : valid.reduce((s, p) => s + p.lng, 0) / valid.length;

  const metersPerDegLat = 111132.92;
  const metersPerDegLng = 111412.84 * Math.cos(originLat * DEG_TO_RAD);

  const localPts = valid.map((p) => ({
    id: p.id,
    e: (p.lng - originLng) * metersPerDegLng,
    n: (p.lat - originLat) * metersPerDegLat,
    x: p.mapX,
    y: p.mapY,
  }));

  // Build normal equations (A^T A) for [e, n, 1]
  const ATA = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const ATx = [0, 0, 0];
  const ATy = [0, 0, 0];

  for (const p of localPts) {
    const row = [p.e, p.n, 1];
    for (let i = 0; i < 3; i++) {
      ATx[i] += row[i] * p.x;
      ATy[i] += row[i] * p.y;
      for (let j = 0; j < 3; j++) {
        ATA[i][j] += row[i] * row[j];
      }
    }
  }

  const sx = solve3x3(ATA, ATx);
  const sy = solve3x3(ATA, ATy);
  if (!sx || !sy) return null;

  const [a, b, tx] = sx;
  const [c, d, ty] = sy;

  // Estimate meters per map unit from determinant magnitude
  const det = Math.abs(a * d - b * c);
  const metersPerMapUnit =
    det > 1e-12 ? 1 / Math.sqrt(det) : config.approxMetersPerUnit;

  // Alignment residuals (RMSE & per-point error)
  let sumSq = 0;
  let maxErrorMeters = 0;
  const residuals: PointAlignmentResidual[] = [];
  for (const p of localPts) {
    const px = a * p.e + b * p.n + tx;
    const py = c * p.e + d * p.n + ty;
    const errMapUnits = Math.hypot(px - p.x, py - p.y);
    const errMeters = errMapUnits * metersPerMapUnit;
    sumSq += errMapUnits * errMapUnits;
    if (errMeters > maxErrorMeters) maxErrorMeters = errMeters;
    residuals.push({
      id: p.id,
      predictedX: px,
      predictedY: py,
      errMapUnits,
      errMeters,
    });
  }
  const rmseMapUnits = Math.sqrt(sumSq / localPts.length);

  return {
    originLat,
    originLng,
    metersPerDegLat,
    metersPerDegLng,
    a,
    b,
    tx,
    c,
    d,
    ty,
    metersPerMapUnit,
    rmseMapUnits,
    rmseMeters: rmseMapUnits * metersPerMapUnit,
    maxErrorMeters,
    residuals,
    pointCount: valid.length,
  };
}

/**
 * Computes an affine alignment directly from a list of user-calibrated reference points.
 */
export function computeAlignmentFromPoints(
  points: GpsReferencePoint[]
): AffineGpsAlignment | null {
  return computeAffineAlignment({
    ...CAMPUS_GPS_CONFIG,
    origin: { lat: null, lng: null },
    referencePoints: points,
  });
}

/**
 * Converts live GPS coordinates (lat, lng) into existing 2.5D map world coordinates (x, z).
 */
export function gpsToMapPosition(
  lat: number,
  lng: number,
  alignment: AffineGpsAlignment
): MapPoint2D {
  const eastM = (lng - alignment.originLng) * alignment.metersPerDegLng;
  const northM = (lat - alignment.originLat) * alignment.metersPerDegLat;
  return {
    x: alignment.a * eastM + alignment.b * northM + alignment.tx,
    z: alignment.c * eastM + alignment.d * northM + alignment.ty,
  };
}

/**
 * Inverse conversion: existing 2.5D map coordinates (x, z) back to GPS (lat, lng).
 */
export function mapPositionToGps(
  x: number,
  z: number,
  alignment: AffineGpsAlignment
): GpsCoord | null {
  const det = alignment.a * alignment.d - alignment.b * alignment.c;
  if (Math.abs(det) < 1e-12) return null;
  const dx = x - alignment.tx;
  const dz = z - alignment.ty;
  const eastM = (alignment.d * dx - alignment.b * dz) / det;
  const northM = (-alignment.c * dx + alignment.a * dz) / det;
  return {
    lat: alignment.originLat + northM / alignment.metersPerDegLat,
    lng: alignment.originLng + eastM / alignment.metersPerDegLng,
  };
}

/**
 * Ray-casting point-in-polygon test in 2D space.
 */
export function isPointInPolygon(
  px: number,
  py: number,
  poly: [number, number][]
): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function distancePointToPolygon(
  px: number,
  py: number,
  poly: [number, number][]
): number {
  if (poly.length === 0) return Infinity;
  if (isPointInPolygon(px, py, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const d = distPointToSegment(px, py, x1, y1, x2, y2);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Detects which building contains the user (priority: real GPS polygon -> map polygon)
 * or, if outside all polygons, the nearest building within `nearestThresholdMeters`.
 */
export function detectUserBuilding(
  gps: GpsCoord,
  mapPos: MapPoint2D,
  alignment: AffineGpsAlignment | null,
  config: CampusGpsConfig = CAMPUS_GPS_CONFIG
): DetectedBuildingMatch | null {
  const mPerUnit = alignment?.metersPerMapUnit ?? config.approxMetersPerUnit;

  // 1. Check real GPS boundary polygons first (if supplied)
  for (const b of config.buildings) {
    if (b.polygonGps.length >= 3) {
      const gpsPoly: [number, number][] = b.polygonGps.map((p) => [p.lng, p.lat]);
      if (isPointInPolygon(gps.lng, gps.lat, gpsPoly)) {
        return { placeId: b.placeId, name: b.name, match: 'inside', distanceMeters: 0 };
      }
    }
  }

  // 2. Check existing map-space footprint polygons
  for (const b of config.buildings) {
    if (isPointInPolygon(mapPos.x, mapPos.z, b.mapPolygon)) {
      return { placeId: b.placeId, name: b.name, match: 'inside', distanceMeters: 0 };
    }
  }

  // 3. Otherwise return nearest building
  let nearest: BuildingGpsBoundary | null = null;
  let bestDistM = Infinity;

  for (const b of config.buildings) {
    let distM: number;
    if (b.centerGps.lat !== null && b.centerGps.lng !== null) {
      distM = haversineMeters(gps, { lat: b.centerGps.lat, lng: b.centerGps.lng });
    } else if (b.mapPolygon.length >= 3) {
      distM = distancePointToPolygon(mapPos.x, mapPos.z, b.mapPolygon) * mPerUnit;
    } else {
      distM = Math.hypot(mapPos.x - b.mapCenter[0], mapPos.z - b.mapCenter[1]) * mPerUnit;
    }
    if (distM < bestDistM) {
      bestDistM = distM;
      nearest = b;
    }
  }

  if (!nearest) return null;
  if (bestDistM > config.nearestThresholdMeters) return null;

  return {
    placeId: nearest.placeId,
    name: nearest.name,
    match: 'nearest',
    distanceMeters: Math.round(bestDistM),
  };
}

/**
 * Axis-aligned bounds of the rendered RSET campus turf (132 x 96 centered at 0,0)
 * with a small 2-unit margin for GPS jitter at the perimeter gate and sidewalks.
 */
export const CAMPUS_MAP_BOUNDS = {
  minX: -68,
  maxX: 68,
  minZ: -48,
  maxZ: 50,
} as const;

export function isPointInsideCampus(mapPos: MapPoint2D): boolean {
  if (!Number.isFinite(mapPos.x) || !Number.isFinite(mapPos.z)) return false;
  return (
    mapPos.x >= CAMPUS_MAP_BOUNDS.minX &&
    mapPos.x <= CAMPUS_MAP_BOUNDS.maxX &&
    mapPos.z >= CAMPUS_MAP_BOUNDS.minZ &&
    mapPos.z <= CAMPUS_MAP_BOUNDS.maxZ
  );
}

