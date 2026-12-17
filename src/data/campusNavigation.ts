export interface NavNode {
  id: string;
  x: number;
  z: number;
  y?: number;
  label?: string;
}

export interface RouteResult {
  points: [number, number, number][];
  distanceMeters: number;
  walkMinutes: number;
  viaLabels: string[];
}

const NAV_NODES: NavNode[] = [
  // External road & south boundaries
  { id: 'valley-road', x: 48, z: 43, label: 'Rajagiri Valley Road' },
  { id: 'valley-gate', x: 32.45, z: 42.6 },
  { id: 'gate', x: 32.45, z: 38.0, label: 'Main Gate' },
  { id: 'gate-north', x: 32.45, z: 35.8 },
  { id: 'gate-stem', x: 30, z: 34.2 },

  // Roundabout ring (radius ~5.4 around 30, 22)
  { id: 'round', x: 30, z: 27.4, label: 'Roundabout' },
  { id: 'round-w', x: 24.6, z: 22.0 },
  { id: 'round-nw', x: 26.2, z: 18.2 },
  { id: 'round-n', x: 30, z: 16.6 },
  { id: 'round-e', x: 35.4, z: 22.0 },

  // Chaya Peddika & Main Building forecourt
  { id: 'chaya-peddika', x: 24.5, z: 14.5, label: 'Chaya Peddika' },
  { id: 'brick-1', x: 23, z: 21.5 },
  { id: 'brick-2', x: 15, z: 18.5 },
  { id: 'main', x: 10, z: 14, label: 'Main Building' },

  // East avenue -> Parking & MBA Campus
  { id: 'east-1', x: 44, z: 22 },
  { id: 'parking', x: 44, z: 18.2, label: 'Parking' },
  { id: 'east-corner', x: 54, z: 22 },
  { id: 'east-north', x: 54, z: -4 },
  { id: 'mba', x: 46, z: -14, label: 'MBA Campus' },

  // North branch -> Chavara Hall, Canteen, Exam Centre, PG Centre
  { id: 'nb-1', x: 30, z: 15 },
  { id: 'nb-corner', x: 30, z: 1.5 },
  { id: 'nb-chavara', x: 18.5, z: 1.5 },
  { id: 'chavara', x: 18.5, z: -3.8, label: 'Chavara Hall' },
  { id: 'nb-canteen', x: 9.5, z: 1.5 },
  { id: 'canteen', x: 9.5, z: -3.4, label: 'Canteen' },
  { id: 'pg-conn-1', x: 6.2, z: -0.4 },
  { id: 'pg-conn-2', x: 4.5, z: -2.0 },
  { id: 'pg-loop-e', x: 1.8, z: -2.8 },
  { id: 'pg-loop-ne', x: 0.2, z: -5.6 },
  { id: 'pg-loop-n', x: -2.5, z: -6.1 },
  { id: 'exam-mid', x: -2.0, z: -15.0 },
  { id: 'exam', x: -2.0, z: -21.5, label: 'Exam Centre' },
  { id: 'pg', x: -5.3, z: -4.1, label: 'PG Centre' },
  { id: 'pg-loop-w', x: -5.5, z: -0.6 },
  { id: 'pg-loop-s', x: -2.5, z: -0.1 },
  { id: 'pg-loop-se', x: 0.5, z: -0.9 },

  // Under Skywalk-1 -> Bus Bay & West Avenue
  { id: 'skywalk-1', x: -9.1, z: 1.25, label: 'Skywalk-1' },
  { id: 'ke-jct', x: -12.0, z: 5.4 },
  { id: 'west-bus-jct', x: -13.5, z: 15.0 },
  { id: 'bus', x: -22.4, z: 15.0, label: 'Bus Bay' },
  { id: 'west-ave-mid', x: 12, z: 24.5 },
  { id: 'west-ave-turn', x: -13.5, z: 24.5 },

  // KE Block drive
  { id: 'ke-1', x: -16.5, z: 6.0 },
  { id: 'ke-2', x: -22.5, z: 2.0 },
  { id: 'ke-3', x: -25.5, z: -3.0 },
  { id: 'ke-4', x: -33.0, z: -3.0 },
  { id: 'ke-5', x: -37.5, z: -4.5 },
  { id: 'ke', x: -37.5, z: -13.5, label: 'KE Block' },

  // West walk path, Basketball, Walk Bridge & West Grounds
  { id: 'walk-1', x: -25.0, z: 24.5 },
  { id: 'walk-bball', x: -30.0, z: 24.5 },
  { id: 'basketball', x: -30.0, z: 27.7, label: 'Basketball Courts' },
  { id: 'bridge-e', x: -38.4, z: 24.5 },
  { id: 'walk-bridge', x: -40.5, z: 24.5, y: 0.36, label: 'Canal Walk Bridge' },
  { id: 'bridge-w', x: -42.6, z: 24.5 },
  { id: 'west-parking', x: -48.5, z: 24.5, label: 'West Car Parking' },
  { id: 'west-parking-s', x: -48.5, z: 38.6 },
  { id: 'valley-west', x: -48.5, z: 43.0 },
  { id: 'volleyball', x: -56.6, z: 32.5, label: 'Volleyball Court' },

  // Canal culvert bridge & Football / Cricket Grounds
  { id: 'canal-path-e', x: -37.5, z: 12.0 },
  { id: 'canal-bridge', x: -40.5, z: 12.0, y: 0.28, label: 'Canal Culvert Bridge' },
  { id: 'canal-path-w', x: -43.2, z: 12.0 },
  { id: 'football', x: -52.5, z: 12.0, label: 'Football Ground' },
  { id: 'cricket-south', x: -52.5, z: 0.0 },
  { id: 'cricket', x: -52.5, z: -14.0, label: 'Cricket Ground' },
];

const NAV_EDGES: [string, string][] = [
  // Valley Road & Main Gate
  ['valley-road', 'valley-gate'],
  ['valley-gate', 'gate'],
  ['gate', 'gate-north'],
  ['gate-north', 'gate-stem'],
  ['gate-stem', 'round'],
  ['valley-gate', 'valley-west'],
  ['valley-west', 'west-parking-s'],
  ['west-parking-s', 'west-parking'],

  // Roundabout loop
  ['round', 'round-w'],
  ['round-w', 'round-nw'],
  ['round-nw', 'round-n'],
  ['round-n', 'round-e'],
  ['round-e', 'round'],

  // Chaya Peddika & Main Building
  ['round-nw', 'chaya-peddika'],
  ['round-w', 'brick-1'],
  ['brick-1', 'brick-2'],
  ['brick-2', 'main'],

  // East avenue -> Parking & MBA
  ['round-e', 'east-1'],
  ['east-1', 'parking'],
  ['east-1', 'east-corner'],
  ['east-corner', 'east-north'],
  ['east-north', 'mba'],

  // West avenue & North branch
  ['round-w', 'west-ave-mid'],
  ['west-ave-mid', 'west-ave-turn'],
  ['round-n', 'nb-1'],
  ['nb-1', 'nb-corner'],
  ['nb-corner', 'nb-chavara'],
  ['nb-chavara', 'chavara'],
  ['nb-chavara', 'nb-canteen'],
  ['nb-canteen', 'canteen'],
  ['nb-canteen', 'pg-conn-1'],

  // PG Centre loop & Exam Centre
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

  // Under Skywalk-1 -> Bus Bay & West Avenue
  ['pg-loop-w', 'skywalk-1'],
  ['skywalk-1', 'ke-jct'],
  ['ke-jct', 'west-bus-jct'],
  ['west-bus-jct', 'bus'],
  ['west-bus-jct', 'west-ave-turn'],

  // KE Block drive
  ['ke-jct', 'ke-1'],
  ['ke-1', 'ke-2'],
  ['ke-2', 'ke-3'],
  ['ke-3', 'ke-4'],
  ['ke-4', 'ke-5'],
  ['ke-5', 'ke'],

  // West walk path & bridges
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

  // Canal culvert bridge & Football / Cricket
  ['ke-5', 'canal-path-e'],
  ['canal-path-e', 'canal-bridge'],
  ['canal-bridge', 'canal-path-w'],
  ['canal-path-w', 'football'],
  ['football', 'cricket-south'],
  ['cricket-south', 'cricket'],
];

const nodeMap = new Map<string, NavNode>(NAV_NODES.map((n) => [n.id, n]));
const adjacency = new Map<string, { to: string; cost: number }[]>();

NAV_NODES.forEach((n) => adjacency.set(n.id, []));
NAV_EDGES.forEach(([aId, bId]) => {
  const a = nodeMap.get(aId);
  const b = nodeMap.get(bId);
  if (!a || !b) return;
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  adjacency.get(aId)!.push({ to: bId, cost: dist });
  adjacency.get(bId)!.push({ to: aId, cost: dist });
});

export function findCampusRoute(
  sourceId: string,
  destinationId: string,
): RouteResult | null {
  if (!sourceId || !destinationId || sourceId === destinationId) return null;
  if (!nodeMap.has(sourceId) || !nodeMap.has(destinationId)) return null;

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();

  NAV_NODES.forEach((n) => {
    dist.set(n.id, Infinity);
    prev.set(n.id, null);
  });
  dist.set(sourceId, 0);

  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || u === destinationId || best === Infinity) break;
    visited.add(u);

    const neighbors = adjacency.get(u) ?? [];
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.cost;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  const totalUnits = dist.get(destinationId) ?? Infinity;
  if (!Number.isFinite(totalUnits)) return null;

  const pathIds: string[] = [];
  let curr: string | null = destinationId;
  while (curr) {
    pathIds.unshift(curr);
    curr = prev.get(curr) ?? null;
  }

  const points: [number, number, number][] = pathIds.map((id) => {
    const n = nodeMap.get(id)!;
    return [n.x, n.y ?? 0.22, n.z];
  });

  const viaLabels: string[] = [];
  for (let i = 1; i < pathIds.length - 1; i++) {
    const lbl = nodeMap.get(pathIds[i])?.label;
    if (lbl && !viaLabels.includes(lbl)) {
      viaLabels.push(lbl);
    }
  }

  // Approximate real-world scale (~3.6 meters per scene unit) & 1.35 m/s walk pace
  const distanceMeters = Math.max(15, Math.round(totalUnits * 3.6));
  const walkMinutes = Math.max(1, Math.round(distanceMeters / 80));

  return {
    points,
    distanceMeters,
    walkMinutes,
    viaLabels: viaLabels.slice(0, 3),
  };
}
