export type PlaceCategoryId = 'acad' | 'fac' | 'sport' | 'entry';

export interface PlaceCategory {
  id: PlaceCategoryId;
  label: string;
  color: string;
}

export interface CameraPreset {
  id: 'isometric' | 'aerial';
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface CampusPlace {
  id: string;
  name: string;
  category: PlaceCategoryId;
  description: string;
  highlights: string[];
  floors?: string;
  worldCenter: [number, number];
  labelHeight: number;
  cameraOffset: [number, number, number];
  isFlat?: boolean;
  indoorBuildingId?: string;
}

export interface WalkNode {
  id: string;
  x: number;
  z: number;
  y?: number;
  label?: string;
}

export interface ExplorerRouteResult {
  points: [number, number, number][];
  distanceMeters: number;
  walkMinutes: number;
  viaLabels: string[];
}

export const PLACE_CATEGORIES: Record<PlaceCategoryId, PlaceCategory> = {
  acad: { id: 'acad', label: 'Academic', color: '#d4483b' },
  fac: { id: 'fac', label: 'Facilities', color: '#d98a26' },
  sport: { id: 'sport', label: 'Sports', color: '#2f9660' },
  entry: { id: 'entry', label: 'Entry & Roads', color: '#3a70d6' },
};

export const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'isometric', label: 'Overview', position: [12, 62, 86], target: [-2, 2, 2] },
  { id: 'aerial', label: 'Aerial View', position: [-4, 86, 42], target: [-2, 1, 2] },
];

export const CAMPUS_PLACES: CampusPlace[] = [
  {
    id: 'main',
    name: 'Main Building',
    category: 'acad',
    description:
      'The central four-story heart of Rajagiri School of Engineering & Technology, connected to PG Centre by Skywalk-1 and featuring terracotta hipped roofs, a grand porte-cochère entrance tower, open courtyards, and a blue octagonal skylight.',
    highlights: [
      'Southwest porte-cochère entrance & pyramidal clerestory tower',
      'Southeast wing crowned with blue octagonal skylight dome',
      'Central courtyard, twin wing light-wells & Skywalk-1 to PG Centre',
    ],
    floors: '4 Floors · Multi-wing Courtyard Complex',
    worldCenter: [0, 10],
    labelHeight: 11,
    cameraOffset: [2, 10.5, 21.5],
    indoorBuildingId: 'b_main',
  },
  {
    id: 'ke',
    name: 'KE Block',
    category: 'acad',
    description:
      'The iconic riverfront academic block on the northwest edge, distinguished by its wedge-shaped sage-green roof framing a triangular open courtyard and connected to PG Centre via Skywalk-2.',
    highlights: [
      'Trapezoidal sage-green roof & triangular inner courtyard',
      'Curved riverfront wing overlooking Chitrapuzha River',
      'Elevated Skywalk-2 bridge connecting directly to PG Centre',
    ],
    floors: '7 Floors · Riverfront Complex',
    worldCenter: [-28, -18],
    labelHeight: 16,
    cameraOffset: [22, 16, 22],
    indoorBuildingId: 'b_ke',
  },
  {
    id: 'pg',
    name: 'PG Centre',
    category: 'acad',
    description:
      'Four-story postgraduate academic center linked via dual elevated skywalks (Skywalk-1 to Main Building and Skywalk-2 to KE Block), overlooking the central teardrop lawn island.',
    highlights: [
      '2nd-floor Skywalk-1 to Main Building & Skywalk-2 to KE Block',
      'Entrance facing the green teardrop campus loop island',
    ],
    floors: '4 Floors · Dual Skywalk Hub',
    worldCenter: [-12, -6],
    labelHeight: 10.5,
    cameraOffset: [18, 13, 20],
    indoorBuildingId: 'b_pg',
  },
  {
    id: 'chavara',
    name: 'Chavara Hall',
    category: 'fac',
    description:
      'The main campus auditorium and assembly hall positioned along the north campus loop road beside the Canteen.',
    highlights: [
      'Large terracotta-roofed assembly auditorium',
      'Direct road access north from the Roundabout',
    ],
    floors: 'Single Story · Assembly Hall',
    worldCenter: [18.5, -7.5],
    labelHeight: 7,
    cameraOffset: [16, 12, 18],
    indoorBuildingId: 'b_chavara',
  },
  {
    id: 'canteen',
    name: 'Canteen',
    category: 'fac',
    description:
      'Student dining hall and refreshment pavilion positioned right beside Chavara Hall along the inner loop road.',
    highlights: [
      'Long dining pavilion between PG loop and Chavara Hall',
      'Shaded walkway connection to Chavara Hall',
    ],
    floors: 'Single Story',
    worldCenter: [9.5, -7.8],
    labelHeight: 7,
    cameraOffset: [14, 10, 16],
    indoorBuildingId: 'b_canteen',
  },
  {
    id: 'chaya-peddika',
    name: 'Chaya Peddika',
    category: 'fac',
    description:
      'Cozy open-air Kerala tea spot nestled in the green lawn beside the Roundabout and south of the relocated lawn pond, featuring a traditional counter kiosk and two round outdoor café table sets.',
    highlights: [
      'Traditional terracotta-roofed tea counter & samovar',
      'Two round outdoor café tables with seating on brick paving',
    ],
    worldCenter: [24.5, 14.5],
    labelHeight: 4.5,
    cameraOffset: [8, 6, 9],
  },
  {
    id: 'exam',
    name: 'Exam Centre',
    category: 'acad',
    description:
      'Northern assessment and utility annex situated behind PG Centre and Chavara Hall toward the riverfront greens.',
    highlights: [
      'Quiet northern academic zone near riverfront trees',
      'Access via the inner campus service lane',
    ],
    floors: '2 Floors',
    worldCenter: [-2, -26],
    labelHeight: 8.5,
    cameraOffset: [15, 11, 16],
  },
  {
    id: 'mba',
    name: 'MBA Campus',
    category: 'acad',
    description:
      'Northeast riverfront complex featuring the twin multi-story Rajagiri towers and the adjacent courtyard pavilion along the eastern campus avenue.',
    highlights: [
      'Twin terracotta-crowned riverfront academic towers',
      'Adjacent low-rise courtyard building & landscaped lawns',
    ],
    floors: '8–10 Floors · Riverfront Towers',
    worldCenter: [44, -22],
    labelHeight: 22,
    cameraOffset: [22, 18, 24],
  },
  {
    id: 'gate',
    name: 'Main Gate',
    category: 'entry',
    description:
      'Traditional Kerala-style twin-lane campus gateway (Rajagiri Vidya Peetham) off Rajagiri Valley Road featuring an open central belfry with hanging bronze bell, maroon emblem medallion, carved teak roof brackets, and curved stone wing walls.',
    highlights: [
      'Twin entry/exit archway lanes with central hanging bell tower',
      'Triple-pavilion terracotta roof with Kerala timber corbel brackets',
      'Curved rubble-stone wing walls & diamond-paved forecourt',
    ],
    worldCenter: [30, 38],
    labelHeight: 9.2,
    cameraOffset: [12, 7.5, 16],
  },
  {
    id: 'round',
    name: 'Roundabout',
    category: 'entry',
    description:
      'Four-way landscaped traffic circle branching south to Main Gate, west to Main Building & Bus Bay, north to Chavara Hall & PG Centre, and east to MBA Campus.',
    highlights: [
      '4-way central campus junction with palm island',
      'Brick forecourt approach to Main Building entry',
    ],
    worldCenter: [30, 22],
    labelHeight: 6,
    cameraOffset: [18, 13, 18],
    isFlat: true,
  },
  {
    id: 'valley-road',
    name: 'Rajagiri Valley Road',
    category: 'entry',
    description:
      'The main public approach thoroughfare running along the southern boundary outside the Main Gate.',
    highlights: [
      'Primary city arterial access along southern frontage',
      'Connects directly into Main Gate entrance road',
    ],
    worldCenter: [48, 43],
    labelHeight: 4,
    cameraOffset: [18, 14, 20],
    isFlat: true,
  },
  {
    id: 'bus',
    name: 'Bus Bay',
    category: 'fac',
    description:
      'Dedicated parking ground on the southwest flank next to the Main Building, accommodating two full rows of yellow RSET college buses and a covered shelter.',
    highlights: [
      'Twin rows of college commuter buses',
      'Adjacent red-roofed bus bay shelter & service drive',
    ],
    worldCenter: [-28, 15],
    labelHeight: 6,
    cameraOffset: [18, 13, 20],
  },
  {
    id: 'cricket',
    name: 'Cricket Ground',
    category: 'sport',
    description:
      'Expansive open turf cricket oval on the far southwest side, separated from KE Block and the main campus grounds by a tree-lined mini canal flowing north into the river.',
    highlights: [
      'Full southwest outfield & central clay pitch',
      'Separated from campus area by the north-flowing mini canal',
    ],
    worldCenter: [-52.5, -23.5],
    labelHeight: 4.5,
    cameraOffset: [26, 22, 26],
    isFlat: true,
  },
  {
    id: 'football',
    name: 'Football Ground',
    category: 'sport',
    description:
      'Regulation grass football pitch situated directly south of the Cricket Ground west of the mini canal.',
    highlights: [
      'Marked grass field with center circle, penalty boxes & goalposts',
      'Bordered by the Cricket Ground on the north and mini canal on the east',
    ],
    worldCenter: [-52.5, 7.2],
    labelHeight: 4.5,
    cameraOffset: [20, 16, 20],
    isFlat: true,
  },
  {
    id: 'volleyball',
    name: 'Volleyball Court',
    category: 'sport',
    description:
      'Outdoor sand/clay volleyball court aligned north–south along the far western edge of the campus sports complex beside the West Car Parking.',
    highlights: [
      'North–south Y-axis court orientation on the western edge',
      'Positioned beside the West Car Parking',
    ],
    worldCenter: [-59.5, 32.5],
    labelHeight: 3.5,
    cameraOffset: [16, 13, 16],
    isFlat: true,
  },
  {
    id: 'basketball',
    name: 'Basketball Courts',
    category: 'sport',
    description:
      'Twin side-by-side outdoor basketball courts oriented north–south south of the Bus Bay avenue.',
    highlights: [
      'Double full-court layout oriented along the Y axis',
      'Painted acrylic surfaces, key lanes & four hoop stanchions',
    ],
    worldCenter: [-30, 32.5],
    labelHeight: 3.8,
    cameraOffset: [16, 13, 16],
    isFlat: true,
  },
  {
    id: 'west-parking',
    name: 'West Car Parking',
    category: 'fac',
    description:
      'Open rectangular sand-topped car parking ground along the southwest flank south of the Football Ground, accessed directly from Rajagiri Valley Road.',
    highlights: [
      'Rectangular sand-surfaced parking ground (X = -55 to -42.6)',
      'Direct vehicle entry from Rajagiri Valley Road & footbridge link',
    ],
    worldCenter: [-48.8, 26.85],
    labelHeight: 4,
    cameraOffset: [18, 14, 18],
    isFlat: true,
  },
  {
    id: 'parking',
    name: 'Parking',
    category: 'fac',
    description:
      'Covered vehicle sheds and visitor parking bays situated east of the Roundabout along the avenue to the MBA Campus.',
    highlights: [
      'Covered red-roofed parking sheds & paved bays',
      'Directly off the Roundabout-to-MBA eastern avenue',
    ],
    worldCenter: [44, 15],
    labelHeight: 5,
    cameraOffset: [16, 12, 16],
    isFlat: true,
  },
];

export const WALK_NODES: WalkNode[] = [
  { id: 'valley-road', x: 48, z: 43, label: 'Rajagiri Valley Road' },
  { id: 'valley-gate', x: 32.45, z: 42.6 },
  { id: 'gate', x: 32.45, z: 38, label: 'Main Gate' },
  { id: 'gate-north', x: 32.45, z: 35.8 },
  { id: 'gate-stem', x: 30, z: 34.2 },
  { id: 'round', x: 30, z: 27.4, label: 'Roundabout' },
  { id: 'round-w', x: 24.6, z: 22 },
  { id: 'round-nw', x: 26.2, z: 18.2 },
  { id: 'round-n', x: 30, z: 16.6 },
  { id: 'round-e', x: 35.4, z: 22 },
  { id: 'chaya-peddika', x: 24.5, z: 14.5, label: 'Chaya Peddika' },
  { id: 'brick-1', x: 1.6, z: 21 },
  { id: 'main', x: 0, z: 17, label: 'Main Building' },
  { id: 'east-1', x: 44, z: 22 },
  { id: 'parking', x: 44, z: 18.2, label: 'Parking' },
  { id: 'east-corner', x: 54, z: 22 },
  { id: 'east-north', x: 54, z: -4 },
  { id: 'mba', x: 46, z: -14, label: 'MBA Campus' },
  { id: 'nb-1', x: 30, z: 15 },
  { id: 'nb-corner', x: 30, z: 1.5 },
  { id: 'nb-chavara', x: 18.5, z: 1.5 },
  { id: 'chavara', x: 18.5, z: -3.8, label: 'Chavara Hall' },
  { id: 'nb-canteen', x: 9.5, z: 1.5 },
  { id: 'canteen', x: 9.5, z: -3.4, label: 'Canteen' },
  { id: 'pg-conn-1', x: 6.2, z: -0.4 },
  { id: 'pg-conn-2', x: 4.5, z: -2 },
  { id: 'pg-loop-e', x: 1.8, z: -2.8 },
  { id: 'pg-loop-ne', x: 0.2, z: -5.6 },
  { id: 'pg-loop-n', x: -2.5, z: -6.1 },
  { id: 'exam-mid', x: -2, z: -15 },
  { id: 'exam', x: -2, z: -21.5, label: 'Exam Centre' },
  { id: 'pg', x: -5.3, z: -4.1, label: 'PG Centre' },
  { id: 'pg-loop-w', x: -5.5, z: -0.6 },
  { id: 'pg-loop-s', x: -2.5, z: -0.1 },
  { id: 'pg-loop-se', x: 0.5, z: -0.9 },
  { id: 'skywalk-1', x: -9.1, z: 1.25, label: 'Skywalk-1' },
  { id: 'ke-jct', x: -12, z: 5.4 },
  { id: 'west-bus-jct', x: -13.5, z: 15 },
  { id: 'bus', x: -22.4, z: 15, label: 'Bus Bay' },
  { id: 'west-ave-mid', x: 12, z: 24.5 },
  { id: 'west-ave-main', x: 3, z: 24.5 },
  { id: 'west-ave-turn', x: -13.5, z: 24.5 },
  { id: 'ke-1', x: -16.5, z: 6 },
  { id: 'ke-2', x: -22.5, z: 2 },
  { id: 'ke-3', x: -25.5, z: -3 },
  { id: 'ke-4', x: -33, z: -3 },
  { id: 'ke-5', x: -37.5, z: -4.5 },
  { id: 'ke', x: -37.5, z: -13.5, label: 'KE Block' },
  { id: 'walk-1', x: -25, z: 24.5 },
  { id: 'walk-bball', x: -30, z: 24.5 },
  { id: 'basketball', x: -30, z: 27.7, label: 'Basketball Courts' },
  { id: 'bridge-e', x: -38.4, z: 24.5 },
  { id: 'walk-bridge', x: -40.5, z: 24.5, y: 0.36, label: 'Canal Walk Bridge' },
  { id: 'bridge-w', x: -42.6, z: 24.5 },
  { id: 'west-parking', x: -48.5, z: 24.5, label: 'West Car Parking' },
  { id: 'west-parking-s', x: -48.5, z: 38.6 },
  { id: 'valley-west', x: -48.5, z: 43 },
  { id: 'volleyball', x: -56.6, z: 32.5, label: 'Volleyball Court' },
  { id: 'canal-path-e', x: -37.5, z: 12 },
  { id: 'canal-bridge', x: -40.5, z: 12, y: 0.28, label: 'Canal Culvert Bridge' },
  { id: 'canal-path-w', x: -43.2, z: 12 },
  { id: 'football', x: -52.5, z: 12, label: 'Football Ground' },
  { id: 'cricket-south', x: -52.5, z: 0 },
  { id: 'cricket', x: -52.5, z: -14, label: 'Cricket Ground' },
];

export const WALK_EDGES: [string, string][] = [
  ['valley-road', 'valley-gate'],
  ['valley-gate', 'gate'],
  ['gate', 'gate-north'],
  ['gate-north', 'gate-stem'],
  ['gate-stem', 'round'],
  ['valley-gate', 'valley-west'],
  ['valley-west', 'west-parking-s'],
  ['west-parking-s', 'west-parking'],
  ['round', 'round-w'],
  ['round-w', 'round-nw'],
  ['round-nw', 'round-n'],
  ['round-n', 'round-e'],
  ['round-e', 'round'],
  ['round-nw', 'chaya-peddika'],
  ['west-ave-main', 'brick-1'],
  ['brick-1', 'main'],
  ['round-e', 'east-1'],
  ['east-1', 'parking'],
  ['east-1', 'east-corner'],
  ['east-corner', 'east-north'],
  ['east-north', 'mba'],
  ['round-w', 'west-ave-mid'],
  ['west-ave-mid', 'west-ave-main'],
  ['west-ave-main', 'west-ave-turn'],
  ['round-n', 'nb-1'],
  ['nb-1', 'nb-corner'],
  ['nb-corner', 'nb-chavara'],
  ['nb-chavara', 'chavara'],
  ['nb-chavara', 'nb-canteen'],
  ['nb-canteen', 'canteen'],
  ['nb-canteen', 'pg-conn-1'],
  ['pg-conn-1', 'pg-conn-2'],
  ['pg-conn-2', 'pg-loop-e'],
  ['pg-loop-e', 'pg-loop-ne'],
  ['pg-loop-ne', 'pg-loop-n'],
  ['pg-loop-n', 'exam-mid'],
  ['exam-mid', 'exam'],
  ['pg-loop-n', 'pg'],
  ['pg', 'pg-loop-w'],
  ['pg-loop-w', 'pg-loop-s'],
  ['pg-loop-s', 'pg-loop-se'],
  ['pg-loop-se', 'pg-loop-e'],
  ['pg-loop-w', 'skywalk-1'],
  ['skywalk-1', 'ke-jct'],
  ['ke-jct', 'west-bus-jct'],
  ['west-bus-jct', 'bus'],
  ['west-bus-jct', 'west-ave-turn'],
  ['ke-jct', 'ke-1'],
  ['ke-1', 'ke-2'],
  ['ke-2', 'ke-3'],
  ['ke-3', 'ke-4'],
  ['ke-4', 'ke-5'],
  ['ke-5', 'ke'],
  ['west-ave-turn', 'walk-1'],
  ['walk-1', 'walk-bball'],
  ['walk-bball', 'basketball'],
  ['walk-bball', 'bridge-e'],
  ['bridge-e', 'walk-bridge'],
  ['walk-bridge', 'bridge-w'],
  ['bridge-w', 'west-parking'],
  ['bridge-w', 'canal-path-w'],
  ['west-parking', 'volleyball'],
  ['west-parking-s', 'volleyball'],
  ['ke-5', 'canal-path-e'],
  ['canal-path-e', 'canal-bridge'],
  ['canal-bridge', 'canal-path-w'],
  ['canal-path-w', 'football'],
  ['football', 'cricket-south'],
  ['cricket-south', 'cricket'],
];

const walkNodeMap = new Map(WALK_NODES.map((n) => [n.id, n]));
const walkAdj = new Map<string, { to: string; cost: number }[]>();
WALK_NODES.forEach((n) => walkAdj.set(n.id, []));
WALK_EDGES.forEach(([a, b]) => {
  const na = walkNodeMap.get(a);
  const nb = walkNodeMap.get(b);
  if (!na || !nb) return;
  const cost = Math.hypot(nb.x - na.x, nb.z - na.z);
  walkAdj.get(a)?.push({ to: b, cost });
  walkAdj.get(b)?.push({ to: a, cost });
});

export function findExplorerRoute(srcId: string, dstId: string): ExplorerRouteResult | null {
  if (!srcId || !dstId || srcId === dstId || !walkNodeMap.has(srcId) || !walkNodeMap.has(dstId)) {
    return null;
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();

  WALK_NODES.forEach((n) => {
    dist.set(n.id, Infinity);
    prev.set(n.id, null);
  });
  dist.set(srcId, 0);

  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || u === dstId || best === Infinity) break;
    visited.add(u);
    const neighbors = walkAdj.get(u) ?? [];
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.cost;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  const totalCost = dist.get(dstId) ?? Infinity;
  if (!Number.isFinite(totalCost)) return null;

  const pathIds: string[] = [];
  let cur: string | null = dstId;
  while (cur) {
    pathIds.unshift(cur);
    cur = prev.get(cur) ?? null;
  }

  const points: [number, number, number][] = pathIds.map((id) => {
    const n = walkNodeMap.get(id)!;
    return [n.x, n.y ?? 0.22, n.z];
  });

  const viaLabels: string[] = [];
  for (let i = 1; i < pathIds.length - 1; i++) {
    const label = walkNodeMap.get(pathIds[i])?.label;
    if (label && !viaLabels.includes(label)) {
      viaLabels.push(label);
    }
  }

  const distanceMeters = Math.max(15, Math.round(totalCost * 3.6));
  return {
    points,
    distanceMeters,
    walkMinutes: Math.max(1, Math.round(distanceMeters / 80)),
    viaLabels: viaLabels.slice(0, 3),
  };
}
