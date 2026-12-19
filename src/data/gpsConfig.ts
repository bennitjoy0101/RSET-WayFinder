/**
 * Real-World GPS Alignment Configuration for RSET WayFinder (2.5D Campus Map)
 *
 * IMPORTANT: No real-world latitude/longitude values are invented here.
 * Replace the `null` placeholders below with actual surveyed GPS coordinates
 * (e.g., measured on-site with a phone or picked from Google Maps / OSM).
 *
 * Coordinate convention of the existing 3D/2.5D map (`explorerCampus.ts`):
 *   - mapX: Three.js X axis (+East)
 *   - mapY: Three.js Z axis (+South, -North)  [matches the map's X / Y grid readout]
 *
 * Once at least 3 entries in `GPS_REFERENCE_POINTS` have real `lat` and `lng`
 * values, live GPS alignment activates automatically with no code changes.
 */

export interface GpsCoord {
  lat: number;
  lng: number;
}

export interface GpsReferencePoint {
  id: string;
  label: string;
  /** Existing map X coordinate (Three.js world X, East-West) */
  mapX: number;
  /** Existing map Y coordinate (Three.js world Z, North-South, matching the X/Y grid readout) */
  mapY: number;
  /** Real-world WGS84 latitude (placeholder until provided) */
  lat: number | null;
  /** Real-world WGS84 longitude (placeholder until provided) */
  lng: number | null;
}

export interface BuildingGpsBoundary {
  placeId: string;
  name: string;
  /** Existing map center [mapX, mapY] from explorerCampus.ts */
  mapCenter: [number, number];
  /**
   * Approximate footprint polygon in existing map coordinates [mapX, mapY][].
   * Used for point-in-building detection once live GPS is mapped into X/Y space.
   */
  mapPolygon: [number, number][];
  /** Placeholder for real-world GPS center coordinate */
  centerGps: { lat: number | null; lng: number | null };
  /**
   * Optional real-world GPS boundary polygon (array of { lat, lng } vertices).
   * When 3+ vertices are provided, GPS point-in-polygon detection runs directly in lat/lng space.
   */
  polygonGps: GpsCoord[];
}

export interface CampusGpsConfig {
  /** Optional reference origin; if null, computed from the centroid of reference points */
  origin: { lat: number | null; lng: number | null };
  /** Maximum distance (meters) to classify a nearby user as "nearest to" a building */
  nearestThresholdMeters: number;
  /** Fallback scale (meters per map unit) if calibration is not yet available */
  approxMetersPerUnit: number;
  /** 3–4 campus landmarks tying real-world GPS coordinates to existing map X/Y positions */
  referencePoints: GpsReferencePoint[];
  /** Per-building GPS placeholders and existing map-space footprint polygons */
  buildings: BuildingGpsBoundary[];
}

function rectPoly(cx: number, cy: number, halfW: number, halfD: number): [number, number][] {
  return [
    [cx - halfW, cy - halfD],
    [cx + halfW, cy - halfD],
    [cx + halfW, cy + halfD],
    [cx - halfW, cy + halfD],
  ];
}

export const CAMPUS_GPS_CONFIG: CampusGpsConfig = {
  origin: {
    lat: 9.993275,
    lng: 76.35835,
  },
  nearestThresholdMeters: 85,
  approxMetersPerUnit: 3.785,

  /**
   * 18 calibrated campus reference points tying real-world WGS84 GPS coordinates
   * to existing 2.5D map coordinates (mapX = world X, mapY = world Z).
   */
  referencePoints: [
    { id: 'ref_1', label: 'Ref Point 1', mapX: -1.91, mapY: 16.78, lat: 9.99368947616188, lng: 76.35829101878093 },
    { id: 'ref_2', label: 'Ref Point 2', mapX: 3.22, mapY: 0.91, lat: 9.993000807303702, lng: 76.3584369854287 },
    { id: 'ref_3', label: 'Ref Point 3', mapX: 8, mapY: 10.74, lat: 9.993283143874166, lng: 76.35803230932665 },
    { id: 'ref_4', label: 'Ref Point 4', mapX: -8.65, mapY: 8.86, lat: 9.993299086825713, lng: 76.35864253499135 },
    { id: 'ref_5', label: 'Ref Point 5', mapX: -17.18, mapY: -4.33, lat: 9.992660932937536, lng: 76.35874666232476 },
    { id: 'ref_6', label: 'Ref Point 6', mapX: -6.46, mapY: -8.46, lat: 9.992295642655339, lng: 76.3583746806786 },
    { id: 'ref_7', label: 'Ref Point 7', mapX: -20.58, mapY: 13.7, lat: 9.99310286247435, lng: 76.35897437111336 },
    { id: 'ref_8', label: 'Ref Point 8', mapX: 18.28, mapY: -7.69, lat: 9.992243240866603, lng: 76.35762786155247 },
    { id: 'ref_9', label: 'Ref Point 9', mapX: 10, mapY: -7.74, lat: 9.992720808706999, lng: 76.35789400582078 },
    { id: 'ref_10', label: 'Ref Point 10', mapX: -19.4, mapY: 24.56, lat: 9.993900131852111, lng: 76.35857583312249 },
    { id: 'ref_11', label: 'Ref Point 11', mapX: -44.96, mapY: 24.97, lat: 9.994116799997139, lng: 76.35931740690735 },
    { id: 'ref_12', label: 'Ref Point 12', mapX: -30.2, mapY: 33.36, lat: 9.994254420672455, lng: 76.35889472859884 },
    { id: 'ref_13', label: 'Ref Point 13', mapX: 26.32, mapY: 10.87, lat: 9.99299867501216, lng: 76.35749052931884 },
    { id: 'ref_14', label: 'Ref Point 14', mapX: -30.46, mapY: -18.44, lat: 9.992249290150008, lng: 76.35884955696132 },
    { id: 'ref_15', label: 'Ref Point 15', mapX: 30.91, mapY: 37.89, lat: 9.994042941583448, lng: 76.35737997833601 },
    { id: 'ref_16', label: 'Ref Point 16', mapX: 13.72, mapY: 31.55, lat: 9.993971964087436, lng: 76.35775929996511 },
    { id: 'ref_17', label: 'Ref Point 17', mapX: 29.47, mapY: 21.83, lat: 9.9937814454689, lng: 76.35733825295682 },
    { id: 'ref_18', label: 'Ref Point 18', mapX: -52.78, mapY: 7.17, lat: 9.993331487806307, lng: 76.35967363377726 },
  ],

  /**
   * Building boundaries aligned to the existing 3D campus map layout.
   * Populate `centerGps` and `polygonGps` when real surveyed coordinates are available.
   */
  buildings: [
    {
      placeId: 'main',
      name: 'Main Building',
      mapCenter: [0, 10],
      mapPolygon: rectPoly(0, 10, 10.5, 9.5),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'ke',
      name: 'KE Block',
      mapCenter: [-28, -18],
      mapPolygon: rectPoly(-28, -18, 12.5, 11.5),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'pg',
      name: 'PG Centre',
      mapCenter: [-12, -6],
      mapPolygon: rectPoly(-12, -6, 7.2, 6.2),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'chavara',
      name: 'Chavara Hall',
      mapCenter: [18.5, -7.5],
      mapPolygon: rectPoly(18.5, -7.5, 5.2, 3.0),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'canteen',
      name: 'Canteen',
      mapCenter: [9.5, -7.8],
      mapPolygon: rectPoly(9.5, -7.8, 2.6, 4.8),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'chaya-peddika',
      name: 'Chaya Peddika',
      mapCenter: [24.5, 14.5],
      mapPolygon: rectPoly(24.5, 14.5, 2.6, 2.4),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'exam',
      name: 'Exam Centre',
      mapCenter: [-2, -26],
      mapPolygon: rectPoly(-2, -26, 5.0, 3.8),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'mba',
      name: 'MBA Campus',
      mapCenter: [44, -22],
      mapPolygon: rectPoly(44, -22, 12.5, 11.0),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'gate',
      name: 'Main Gate',
      mapCenter: [30, 38],
      mapPolygon: rectPoly(30, 38, 6.2, 3.2),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'round',
      name: 'Roundabout',
      mapCenter: [30, 22],
      mapPolygon: rectPoly(30, 22, 7.2, 7.2),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'bus',
      name: 'Bus Bay',
      mapCenter: [-28, 15],
      mapPolygon: rectPoly(-28, 15, 6.2, 5.2),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'cricket',
      name: 'Cricket Ground',
      mapCenter: [-52.5, -23.5],
      mapPolygon: rectPoly(-52.5, -23.5, 10.5, 12.0),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'football',
      name: 'Football Ground',
      mapCenter: [-52.5, 7.2],
      mapPolygon: rectPoly(-52.5, 7.2, 9.5, 11.5),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'volleyball',
      name: 'Volleyball Court',
      mapCenter: [-59.5, 32.5],
      mapPolygon: rectPoly(-59.5, 32.5, 4.0, 6.0),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'basketball',
      name: 'Basketball Courts',
      mapCenter: [-30, 32.5],
      mapPolygon: rectPoly(-30, 32.5, 6.5, 6.0),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'west-parking',
      name: 'West Car Parking',
      mapCenter: [-48.8, 26.85],
      mapPolygon: rectPoly(-48.8, 26.85, 6.4, 9.5),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
    {
      placeId: 'parking',
      name: 'Parking',
      mapCenter: [44, 15],
      mapPolygon: rectPoly(44, 15, 7.0, 5.5),
      centerGps: { lat: null, lng: null },
      polygonGps: [],
    },
  ],
};
