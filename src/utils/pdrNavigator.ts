import {
  CAMPUS_PLACES,
  CampusPlace,
  findExplorerRoute,
} from '../data/explorerCampus';
import {
  BUILDING_TO_EXPLORER_PLACE,
  EXPLORER_PLACE_TO_BUILDING,
  FloorPlanData,
  INDOOR_NAV_TARGETS,
  IndoorNavTarget,
  IndoorPathSegment,
  findIndoorPath,
  getBuildingFloorPlan,
} from '../data/floorPlans';

export const PDR_STRIDE_METERS = 0.72;
export const NEAR_DESTINATION_THRESHOLD_M = 14;

export interface NavEndpoint {
  id: string;
  name: string;
  shortLabel: string;
  explorerPlaceId: string;
  buildingId: string | null;
  floor: number | null; // null => exterior / building-level landmark
  floorLabel?: string;
  roomId?: string;
  kind: 'outdoor' | 'floor' | 'room';
  categoryLabel: string;
  aliases: string;
}

export interface PdrStepInstruction {
  id: string;
  text: string;
  distMeters: number;
  startDistM: number;
  endDistM: number;
  indoor: boolean;
  buildingId?: string;
  floor?: number;
}

export type PdrSegment =
  | {
      kind: 'indoor-walk';
      buildingId: string;
      floor: number;
      pts: [number, number][]; // floor plan coordinates (meters)
      startDistM: number;
      endDistM: number;
      lengthM: number;
      phase: 'source' | 'bridge' | 'dest';
    }
  | {
      kind: 'stair-climb';
      buildingId: string;
      fromFloor: number;
      toFloor: number;
      x: number;
      y: number;
      stairLabel: string;
      startDistM: number;
      endDistM: number;
      lengthM: number;
      phase: 'source' | 'bridge' | 'dest';
    }
  | {
      kind: 'skybridge-cross';
      fromBuildingId: string;
      toBuildingId: string;
      floor: number;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      label: string;
      startDistM: number;
      endDistM: number;
      lengthM: number;
    }
  | {
      kind: 'outdoor-walk';
      points: [number, number, number][]; // 3D world coordinates [x, y, z]
      startDistM: number;
      endDistM: number;
      lengthM: number;
    };

export interface PdrNavigationPlan {
  src: NavEndpoint;
  dst: NavEndpoint;
  hasIndoorSource: boolean;
  dstBuildingId: string | null;
  usesSkybridge: boolean;
  totalDistanceM: number;
  outdoorStartDistM: number | null;
  outdoorEndDistM: number | null;
  segments: PdrSegment[];
  indoorSegments: IndoorPathSegment[];
  outdoorRoutePoints: [number, number, number][] | null;
  steps: PdrStepInstruction[];
  viaLabels: string[];
}

export interface PdrLiveState {
  progressMeters: number;
  remainingMeters: number;
  stepsTaken: number;
  totalSteps: number;
  headingDeg: number;
  arrived: boolean;
  activeStepIndex: number;
  currentInstruction: string;
  mode: 'indoor' | 'outdoor';
  floorPlanVisible: boolean;
  visibilityReason: 'source-floor' | 'near-destination' | 'indoor-route' | 'hidden';
  indoorPos: {
    buildingId: string;
    floor: number;
    x: number;
    y: number;
  } | null;
  outdoorPos: [number, number, number] | null;
}

export function buildAllNavEndpoints(): NavEndpoint[] {
  const outdoorPlaces: NavEndpoint[] = CAMPUS_PLACES.map((p: CampusPlace) => ({
    id: `place:${p.id}`,
    name: p.name,
    shortLabel: p.name,
    explorerPlaceId: p.id,
    buildingId: EXPLORER_PLACE_TO_BUILDING[p.id] ?? null,
    floor: null,
    kind: 'outdoor',
    categoryLabel: p.indoorBuildingId ? 'Building Exterior' : 'Campus Landmark',
    aliases: `${p.name} ${p.description} ${p.highlights.join(' ')}`.toLowerCase(),
  }));

  const indoorTargets: NavEndpoint[] = INDOOR_NAV_TARGETS.map((t: IndoorNavTarget) => ({
    id: t.id,
    name: t.name,
    shortLabel: t.shortLabel,
    explorerPlaceId: t.explorerPlaceId,
    buildingId: t.buildingId,
    floor: t.floor,
    floorLabel: t.floorLabel,
    roomId: t.roomId,
    kind: t.kind,
    categoryLabel: t.categoryLabel,
    aliases: t.aliases,
  }));

  return [...outdoorPlaces, ...indoorTargets];
}

export const ALL_NAV_ENDPOINTS: NavEndpoint[] = buildAllNavEndpoints();

export function findNavEndpointById(id: string): NavEndpoint | null {
  return ALL_NAV_ENDPOINTS.find((e) => e.id === id) ?? null;
}

export function filterNavEndpoints(query: string): NavEndpoint[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_NAV_ENDPOINTS;
  return ALL_NAV_ENDPOINTS.filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      e.categoryLabel.toLowerCase().includes(q) ||
      e.aliases.includes(q)
  );
}

function resolveRoomNodeOnPlan(endpoint: NavEndpoint, plan: FloorPlanData): string {
  if (endpoint.roomId) {
    const room = plan.rooms.find((r) => r.roomId === endpoint.roomId);
    if (room?.navNodeId && plan.nodes[room.navNodeId]) return room.navNodeId;
  }
  if (plan.stairs[0]?.navNodeId) return plan.stairs[0].navNodeId;
  if (plan.exits[0]?.navNodeId) return plan.exits[0].navNodeId;
  return Object.keys(plan.nodes)[0];
}

function getStairToUse(plan: FloorPlanData, preferredStairId?: string) {
  if (preferredStairId) {
    const found = plan.stairs.find((s) => s.id === preferredStairId);
    if (found) return found;
  }
  return plan.stairs[0];
}

function pickBestSharedStair(
  planA: FloorPlanData,
  nodeA: string,
  planB: FloorPlanData,
  nodeB: string
) {
  const candidates = planA.stairs
    .map((stA) => {
      const stB = planB.stairs.find((s) => s.id === stA.id);
      if (!stB) return null;
      const d1 = findIndoorPath(planA, nodeA, stA.navNodeId).dist;
      const d2 = findIndoorPath(planB, stB.navNodeId, nodeB).dist;
      return { stA, stB, total: d1 + d2 };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.total - b.total);
    return { stA: candidates[0].stA, stB: candidates[0].stB };
  }

  return {
    stA: planA.stairs[0],
    stB: getStairToUse(planB, planA.stairs[0]?.id),
  };
}

function polylineLength2D(pts: [number, number][]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  return len;
}

function polylineLength3D(pts: [number, number, number][]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(
      pts[i + 1][0] - pts[i][0],
      pts[i + 1][1] - pts[i][1],
      pts[i + 1][2] - pts[i][2]
    );
  }
  return len;
}

function samplePolyline2D(
  pts: [number, number][],
  distAlong: number
): { x: number; y: number; headingDeg: number } {
  if (pts.length === 0) return { x: 0, y: 0, headingDeg: 0 };
  if (pts.length === 1) return { x: pts[0][0], y: pts[0][1], headingDeg: 0 };

  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const segLen = Math.hypot(x2 - x1, y2 - y1);
    const headingDeg = ((Math.atan2(x2 - x1, -(y2 - y1)) * 180) / Math.PI + 360) % 360;
    if (segLen < 1e-4) continue;
    if (acc + segLen >= distAlong) {
      const t = Math.max(0, Math.min(1, (distAlong - acc) / segLen));
      return {
        x: x1 + (x2 - x1) * t,
        y: y1 + (y2 - y1) * t,
        headingDeg,
      };
    }
    acc += segLen;
  }

  const n = pts.length;
  const headingDeg =
    ((Math.atan2(pts[n - 1][0] - pts[n - 2][0], -(pts[n - 1][1] - pts[n - 2][1])) * 180) /
      Math.PI +
      360) %
    360;
  return { x: pts[n - 1][0], y: pts[n - 1][1], headingDeg };
}

function samplePolyline3D(
  pts: [number, number, number][],
  distAlong: number
): { pos: [number, number, number]; headingDeg: number } {
  if (pts.length === 0) return { pos: [0, 0.25, 0], headingDeg: 0 };
  if (pts.length === 1) return { pos: pts[0], headingDeg: 0 };

  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1, z1] = pts[i];
    const [x2, y2, z2] = pts[i + 1];
    const segLen = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    // In 3D campus world: +X is East, -Z is North
    const headingDeg = ((Math.atan2(x2 - x1, -(z2 - z1)) * 180) / Math.PI + 360) % 360;
    if (segLen < 1e-4) continue;
    if (acc + segLen >= distAlong) {
      const t = Math.max(0, Math.min(1, (distAlong - acc) / segLen));
      return {
        pos: [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z1 + (z2 - z1) * t],
        headingDeg,
      };
    }
    acc += segLen;
  }

  const n = pts.length;
  const headingDeg =
    ((Math.atan2(pts[n - 1][0] - pts[n - 2][0], -(pts[n - 1][2] - pts[n - 2][2])) * 180) /
      Math.PI +
      360) %
    360;
  return { pos: pts[n - 1], headingDeg };
}

const SKYBRIDGE_CHAIN = ['b_main', 'b_pg', 'b_ke'] as const;
type SkybridgeBuilding = (typeof SKYBRIDGE_CHAIN)[number];

function isSkybridgeBuilding(id: string | null): id is SkybridgeBuilding {
  return id === 'b_main' || id === 'b_pg' || id === 'b_ke';
}

function getSkybridgeConnection(fromId: SkybridgeBuilding, toId: SkybridgeBuilding) {
  if (fromId === 'b_main' && toId === 'b_pg') {
    return {
      exitNodeId: 'n_sky_pg',
      entryNodeId: 'n_sky_main',
      bridgeDist: 10,
      label: 'Cross Skywalk-1 into PG Centre (2nd Floor)',
    };
  }
  if (fromId === 'b_pg' && toId === 'b_ke') {
    return {
      exitNodeId: 'n_sky_ke',
      entryNodeId: 'n_sky_pg',
      bridgeDist: 14,
      label: 'Cross Skywalk-2 into KE Block (2nd Floor)',
    };
  }
  if (fromId === 'b_ke' && toId === 'b_pg') {
    return {
      exitNodeId: 'n_sky_pg',
      entryNodeId: 'n_sky_ke',
      bridgeDist: 14,
      label: 'Cross Skywalk-2 into PG Centre (2nd Floor)',
    };
  }
  return {
    exitNodeId: 'n_sky_main',
    entryNodeId: 'n_sky_pg',
    bridgeDist: 10,
    label: 'Cross Skywalk-1 into Main Building (2nd Floor)',
  };
}

export function computePdrNavigationPlan(
  src: NavEndpoint | null,
  dst: NavEndpoint | null
): PdrNavigationPlan | null {
  if (!src || !dst || src.id === dst.id) return null;

  const hasIndoorSource = src.floor !== null && src.buildingId !== null;
  const dstBuildingId = dst.buildingId;

  const segments: PdrSegment[] = [];
  const indoorSegments: IndoorPathSegment[] = [];
  const steps: PdrStepInstruction[] = [];
  let cursorDist = 0;

  const pushIndoorWalk = (
    plan: FloorPlanData,
    nodeIds: string[],
    phase: 'source' | 'bridge' | 'dest',
    instructionText: string
  ) => {
    const pts: [number, number][] = nodeIds.map((nid) => [plan.nodes[nid].x, plan.nodes[nid].y]);
    const rawLen = polylineLength2D(pts);
    const len = Math.max(2, rawLen);
    indoorSegments.push({ buildingId: plan.buildingId, floor: plan.floor, pts });
    segments.push({
      kind: 'indoor-walk',
      buildingId: plan.buildingId,
      floor: plan.floor,
      pts,
      startDistM: cursorDist,
      endDistM: cursorDist + len,
      lengthM: len,
      phase,
    });
    steps.push({
      id: `step_${steps.length}`,
      text: instructionText,
      distMeters: Math.round(len),
      startDistM: cursorDist,
      endDistM: cursorDist + len,
      indoor: true,
      buildingId: plan.buildingId,
      floor: plan.floor,
    });
    cursorDist += len;
  };

  const pushStairFlightByFloor = (
    buildingId: string,
    fromFloor: number,
    toFloor: number,
    stairPref: string | undefined,
    phase: 'source' | 'bridge' | 'dest'
  ) => {
    if (fromFloor === toFloor) return;
    const dir = toFloor > fromFloor ? 1 : -1;
    const floorDist = 4.5;
    for (let f = fromFloor; f !== toFloor; f += dir) {
      const nextF = f + dir;
      const planCurr = getBuildingFloorPlan(buildingId, f)!;
      const planNext = getBuildingFloorPlan(buildingId, nextF)!;
      const stair = getStairToUse(planCurr, stairPref);
      const nx = planCurr.nodes[stair.navNodeId]?.x ?? stair.x + stair.w / 2;
      const ny = planCurr.nodes[stair.navNodeId]?.y ?? stair.y + stair.h / 2;

      segments.push({
        kind: 'stair-climb',
        buildingId,
        fromFloor: f,
        toFloor: nextF,
        x: nx,
        y: ny,
        stairLabel: stair.label,
        startDistM: cursorDist,
        endDistM: cursorDist + floorDist,
        lengthM: floorDist,
        phase,
      });
      steps.push({
        id: `step_${steps.length}`,
        text: `Take ${stair.label} ${dir > 0 ? 'up' : 'down'} to ${planNext.floorLabel}`,
        distMeters: Math.round(floorDist),
        startDistM: cursorDist,
        endDistM: cursorDist + floorDist,
        indoor: true,
        buildingId,
        floor: nextF,
      });
      cursorDist += floorDist;
    }
  };

  // CASE A: Same building indoor-to-indoor
  if (
    src.buildingId &&
    dst.buildingId &&
    src.buildingId === dst.buildingId &&
    (src.floor !== null || dst.floor !== null)
  ) {
    const startFloor = src.floor ?? 0;
    const endFloor = dst.floor ?? 0;
    const planSrc = getBuildingFloorPlan(src.buildingId, startFloor);
    const planDst = getBuildingFloorPlan(dst.buildingId, endFloor);

    if (planSrc && planDst) {
      const startNode =
        src.floor === null && planSrc.exits[0]
          ? planSrc.exits[0].navNodeId
          : resolveRoomNodeOnPlan(src, planSrc);
      const endNode = resolveRoomNodeOnPlan(dst, planDst);

      if (startFloor === endFloor) {
        const res = findIndoorPath(planSrc, startNode, endNode);
        pushIndoorWalk(
          planSrc,
          res.nodes,
          hasIndoorSource ? 'source' : 'dest',
          `Walk via PDR along ${planSrc.buildingName} ${planSrc.floorLabel} to ${dst.shortLabel}`
        );
      } else {
        const { stA: stairSrc, stB: stairDst } = pickBestSharedStair(
          planSrc,
          startNode,
          planDst,
          endNode
        );
        const leg1 = findIndoorPath(planSrc, startNode, stairSrc.navNodeId);
        pushIndoorWalk(
          planSrc,
          leg1.nodes,
          hasIndoorSource ? 'source' : 'dest',
          `Walk along ${planSrc.floorLabel} to ${stairSrc.label}`
        );
        pushStairFlightByFloor(
          src.buildingId,
          startFloor,
          endFloor,
          stairSrc.id,
          hasIndoorSource ? 'source' : 'dest'
        );
        const leg2 = findIndoorPath(planDst, stairDst.navNodeId, endNode);
        pushIndoorWalk(
          planDst,
          leg2.nodes,
          'dest',
          `Walk along ${planDst.floorLabel} corridor to ${dst.shortLabel}`
        );
      }

      return {
        src,
        dst,
        hasIndoorSource,
        dstBuildingId,
        usesSkybridge: false,
        totalDistanceM: Math.max(2, Math.round(cursorDist)),
        outdoorStartDistM: null,
        outdoorEndDistM: null,
        segments,
        indoorSegments,
        outdoorRoutePoints: null,
        steps,
        viaLabels: [planSrc.buildingName],
      };
    }
  }

  // CASE B: Elevated Skywalk connection across Main Building <-> PG Centre <-> KE Block
  if (
    hasIndoorSource &&
    isSkybridgeBuilding(src.buildingId) &&
    isSkybridgeBuilding(dst.buildingId) &&
    src.buildingId !== dst.buildingId
  ) {
    const srcB = src.buildingId;
    const dstB = dst.buildingId;
    const iSrc = SKYBRIDGE_CHAIN.indexOf(srcB);
    const iDst = SKYBRIDGE_CHAIN.indexOf(dstB);
    const dir = iDst > iSrc ? 1 : -1;
    const chain: SkybridgeBuilding[] = [];
    for (let i = iSrc; dir > 0 ? i <= iDst : i >= iDst; i += dir) {
      chain.push(SKYBRIDGE_CHAIN[i]);
    }

    const srcF = src.floor ?? 0;
    const dstF = dst.floor ?? 0;
    const planSrc = getBuildingFloorPlan(srcB, srcF)!;
    const planSrc2 = getBuildingFloorPlan(srcB, 2)!;
    const planDst2 = getBuildingFloorPlan(dstB, 2)!;
    const planDst = getBuildingFloorPlan(dstB, dstF)!;

    const startNode = resolveRoomNodeOnPlan(src, planSrc);
    const firstBridge = getSkybridgeConnection(chain[0], chain[1]);

    if (srcF !== 2) {
      const { stA: stairSrc, stB: stairSrc2 } = pickBestSharedStair(
        planSrc,
        startNode,
        planSrc2,
        firstBridge.exitNodeId
      );
      const leg1 = findIndoorPath(planSrc, startNode, stairSrc.navNodeId);
      pushIndoorWalk(
        planSrc,
        leg1.nodes,
        'source',
        `Walk along ${planSrc.buildingName} ${planSrc.floorLabel} to ${stairSrc.label}`
      );
      pushStairFlightByFloor(srcB, srcF, 2, stairSrc.id, 'source');
      const leg2 = findIndoorPath(planSrc2, stairSrc2.navNodeId, firstBridge.exitNodeId);
      pushIndoorWalk(
        planSrc2,
        leg2.nodes,
        'source',
        `Walk along ${planSrc2.buildingName} 2nd Floor to ${planSrc2.nodes[firstBridge.exitNodeId]?.label ?? 'Skywalk'}`
      );
    } else {
      const leg = findIndoorPath(planSrc2, startNode, firstBridge.exitNodeId);
      pushIndoorWalk(
        planSrc2,
        leg.nodes,
        'source',
        `Walk along ${planSrc2.buildingName} 2nd Floor to ${planSrc2.nodes[firstBridge.exitNodeId]?.label ?? 'Skywalk'}`
      );
    }

    // Cross Skybridge 1
    const exitPt1 = planSrc2.nodes[firstBridge.exitNodeId];
    const nextPlan1 = getBuildingFloorPlan(chain[1], 2)!;
    const entryPt1 = nextPlan1.nodes[firstBridge.entryNodeId];
    segments.push({
      kind: 'skybridge-cross',
      fromBuildingId: chain[0],
      toBuildingId: chain[1],
      floor: 2,
      fromX: exitPt1.x,
      fromY: exitPt1.y,
      toX: entryPt1.x,
      toY: entryPt1.y,
      label: firstBridge.label,
      startDistM: cursorDist,
      endDistM: cursorDist + firstBridge.bridgeDist,
      lengthM: firstBridge.bridgeDist,
    });
    steps.push({
      id: `step_${steps.length}`,
      text: firstBridge.label,
      distMeters: firstBridge.bridgeDist,
      startDistM: cursorDist,
      endDistM: cursorDist + firstBridge.bridgeDist,
      indoor: true,
      buildingId: chain[1],
      floor: 2,
    });
    cursorDist += firstBridge.bridgeDist;

    let entryNodeInDst = firstBridge.entryNodeId;
    if (chain.length === 3) {
      const midB = chain[1];
      const planMid2 = getBuildingFloorPlan(midB, 2)!;
      const secondBridge = getSkybridgeConnection(midB, chain[2]);
      const legMid = findIndoorPath(planMid2, firstBridge.entryNodeId, secondBridge.exitNodeId);
      pushIndoorWalk(
        planMid2,
        legMid.nodes,
        'bridge',
        `Walk through ${planMid2.buildingName} (2nd Floor) to ${planMid2.nodes[secondBridge.exitNodeId]?.label ?? 'Skywalk'}`
      );
      const ex2 = planMid2.nodes[secondBridge.exitNodeId];
      const en2 = planDst2.nodes[secondBridge.entryNodeId];
      segments.push({
        kind: 'skybridge-cross',
        fromBuildingId: midB,
        toBuildingId: chain[2],
        floor: 2,
        fromX: ex2.x,
        fromY: ex2.y,
        toX: en2.x,
        toY: en2.y,
        label: secondBridge.label,
        startDistM: cursorDist,
        endDistM: cursorDist + secondBridge.bridgeDist,
        lengthM: secondBridge.bridgeDist,
      });
      steps.push({
        id: `step_${steps.length}`,
        text: secondBridge.label,
        distMeters: secondBridge.bridgeDist,
        startDistM: cursorDist,
        endDistM: cursorDist + secondBridge.bridgeDist,
        indoor: true,
        buildingId: chain[2],
        floor: 2,
      });
      cursorDist += secondBridge.bridgeDist;
      entryNodeInDst = secondBridge.entryNodeId;
    }

    const endNode = resolveRoomNodeOnPlan(dst, planDst);
    if (dstF === 2) {
      const legFinal = findIndoorPath(planDst2, entryNodeInDst, endNode);
      pushIndoorWalk(
        planDst2,
        legFinal.nodes,
        'dest',
        `Walk along ${planDst2.buildingName} 2nd Floor to ${dst.shortLabel}`
      );
    } else {
      const { stA: stairDst2, stB: stairDst } = pickBestSharedStair(
        planDst2,
        entryNodeInDst,
        planDst,
        endNode
      );
      const legToStair = findIndoorPath(planDst2, entryNodeInDst, stairDst2.navNodeId);
      pushIndoorWalk(
        planDst2,
        legToStair.nodes,
        'dest',
        `Walk along ${planDst2.buildingName} 2nd Floor to ${stairDst2.label}`
      );
      pushStairFlightByFloor(dstB, 2, dstF, stairDst2.id, 'dest');
      const legFinal = findIndoorPath(planDst, stairDst.navNodeId, endNode);
      pushIndoorWalk(
        planDst,
        legFinal.nodes,
        'dest',
        `Walk along ${planDst.floorLabel} to ${dst.shortLabel}`
      );
    }

    const outdoorRoute = findExplorerRoute(
      BUILDING_TO_EXPLORER_PLACE[srcB],
      BUILDING_TO_EXPLORER_PLACE[dstB]
    );

    return {
      src,
      dst,
      hasIndoorSource,
      dstBuildingId,
      usesSkybridge: true,
      totalDistanceM: Math.max(4, Math.round(cursorDist)),
      outdoorStartDistM: null,
      outdoorEndDistM: null,
      segments,
      indoorSegments,
      outdoorRoutePoints: outdoorRoute?.points ?? null,
      steps,
      viaLabels: chain.map((b) => getBuildingFloorPlan(b, 2)?.buildingName ?? b),
    };
  }

  // CASE C: Indoor Source Exit -> 3D Outdoor Walk -> Indoor Destination Entry
  if (hasIndoorSource && src.buildingId) {
    const srcF = src.floor ?? 0;
    const planSrc = getBuildingFloorPlan(src.buildingId, srcF);
    const planGround = getBuildingFloorPlan(src.buildingId, 0);
    if (planSrc && planGround && planGround.exits[0]) {
      const startNode = resolveRoomNodeOnPlan(src, planSrc);
      const exitDoor = planGround.exits[0];
      if (srcF > 0 && planSrc.stairs[0]) {
        const { stA: stairSrc, stB: stairGround } = pickBestSharedStair(
          planSrc,
          startNode,
          planGround,
          exitDoor.navNodeId
        );
        const leg1 = findIndoorPath(planSrc, startNode, stairSrc.navNodeId);
        pushIndoorWalk(
          planSrc,
          leg1.nodes,
          'source',
          `Walk along ${planSrc.buildingName} ${planSrc.floorLabel} to ${stairSrc.label}`
        );
        pushStairFlightByFloor(src.buildingId, srcF, 0, stairSrc.id, 'source');
        const legExit = findIndoorPath(planGround, stairGround.navNodeId, exitDoor.navNodeId);
        pushIndoorWalk(
          planGround,
          legExit.nodes,
          'source',
          `Exit ${planGround.buildingName} via ${exitDoor.label}`
        );
      } else {
        const legExit = findIndoorPath(planGround, startNode, exitDoor.navNodeId);
        pushIndoorWalk(
          planGround,
          legExit.nodes,
          'source',
          `Exit ${planGround.buildingName} via ${exitDoor.label}`
        );
      }
    }
  }

  // Outdoor 3D path between Explorer places
  let outdoorRoutePoints: [number, number, number][] | null = null;
  let outdoorStartDistM: number | null = null;
  let outdoorEndDistM: number | null = null;
  let viaLabels: string[] = [];

  if (src.explorerPlaceId !== dst.explorerPlaceId) {
    const outdoor = findExplorerRoute(src.explorerPlaceId, dst.explorerPlaceId);
    if (!outdoor) return null;
    outdoorRoutePoints = outdoor.points;
    viaLabels = outdoor.viaLabels;
    const rawWorldLen = polylineLength3D(outdoor.points);
    const scaledOutdoorM = outdoor.distanceMeters;
    outdoorStartDistM = cursorDist;
    outdoorEndDistM = cursorDist + scaledOutdoorM;
    segments.push({
      kind: 'outdoor-walk',
      points: outdoor.points,
      startDistM: cursorDist,
      endDistM: cursorDist + scaledOutdoorM,
      lengthM: scaledOutdoorM,
    });
    const viaHint = viaLabels.length > 0 ? ` via ${viaLabels.join(' → ')}` : '';
    steps.push({
      id: `step_${steps.length}`,
      text: `Walk outdoors${viaHint} toward ${CAMPUS_PLACES.find((p) => p.id === dst.explorerPlaceId)?.name ?? dst.shortLabel} (${Math.round(rawWorldLen * 3.6)} m)`,
      distMeters: scaledOutdoorM,
      startDistM: cursorDist,
      endDistM: cursorDist + scaledOutdoorM,
      indoor: false,
    });
    cursorDist += scaledOutdoorM;
  }

  // Destination indoor entry leg
  if (dstBuildingId && (dst.floor !== null || dst.kind === 'outdoor')) {
    const targetFloor = dst.floor ?? 0;
    const planGround = getBuildingFloorPlan(dstBuildingId, 0);
    const planDst = getBuildingFloorPlan(dstBuildingId, targetFloor);
    if (planGround && planDst && planGround.exits[0]) {
      const enterDoor = planGround.exits[0];
      const endNode = resolveRoomNodeOnPlan(dst, planDst);
      if (targetFloor > 0 && planGround.stairs[0]) {
        const { stA: stairGround, stB: stairDst } = pickBestSharedStair(
          planGround,
          enterDoor.navNodeId,
          planDst,
          endNode
        );
        const legEnter = findIndoorPath(planGround, enterDoor.navNodeId, stairGround.navNodeId);
        pushIndoorWalk(
          planGround,
          legEnter.nodes,
          'dest',
          `Enter ${planGround.buildingName} Ground Floor and walk to ${stairGround.label}`
        );
        pushStairFlightByFloor(dstBuildingId, 0, targetFloor, stairGround.id, 'dest');
        const legFinal = findIndoorPath(planDst, stairDst.navNodeId, endNode);
        pushIndoorWalk(
          planDst,
          legFinal.nodes,
          'dest',
          `Walk along ${planDst.floorLabel} corridor to ${dst.shortLabel}`
        );
      } else {
        const legFinal = findIndoorPath(planGround, enterDoor.navNodeId, endNode);
        pushIndoorWalk(
          planGround,
          legFinal.nodes,
          'dest',
          `Enter ${planGround.buildingName} Ground Floor → ${dst.shortLabel}`
        );
      }
    }
  }

  return {
    src,
    dst,
    hasIndoorSource,
    dstBuildingId,
    usesSkybridge: false,
    totalDistanceM: Math.max(2, Math.round(cursorDist)),
    outdoorStartDistM,
    outdoorEndDistM,
    segments,
    indoorSegments,
    outdoorRoutePoints,
    steps,
    viaLabels,
  };
}

export function evaluatePdrState(
  plan: PdrNavigationPlan,
  progressMeters: number,
  options?: { deferBuildingEntry?: boolean }
): PdrLiveState {
  const maxProgress =
    options?.deferBuildingEntry && plan.outdoorEndDistM !== null
      ? Math.min(plan.totalDistanceM, plan.outdoorEndDistM)
      : plan.totalDistanceM;
  const clamped = Math.max(0, Math.min(maxProgress, progressMeters));
  const remainingMeters = Math.max(0, Math.round(maxProgress - clamped));
  const stepsTaken = Math.round(clamped / PDR_STRIDE_METERS);
  const totalSteps = Math.max(1, Math.round(maxProgress / PDR_STRIDE_METERS));
  const arrived = !options?.deferBuildingEntry && clamped >= plan.totalDistanceM - 0.35;

  let activeStepIndex = 0;
  for (let i = 0; i < plan.steps.length; i++) {
    if (clamped >= plan.steps[i].startDistM) activeStepIndex = i;
  }
  const currentInstruction = arrived
    ? `Arrived at ${plan.dst.shortLabel}`
    : plan.steps[activeStepIndex]?.text ?? 'Follow the PDR path';

  const seg =
    plan.segments.find((s) => clamped >= s.startDistM && clamped <= s.endDistM + 0.01) ??
    plan.segments[plan.segments.length - 1];

  let mode: 'indoor' | 'outdoor' = 'outdoor';
  let indoorPos: PdrLiveState['indoorPos'] = null;
  let outdoorPos: PdrLiveState['outdoorPos'] = null;
  let headingDeg = 0;
  let visibilityReason: PdrLiveState['visibilityReason'] = 'hidden';

  if (seg.kind === 'indoor-walk') {
    mode = 'indoor';
    const localDist = clamped - seg.startDistM;
    const sampled = samplePolyline2D(seg.pts, localDist);
    indoorPos = {
      buildingId: seg.buildingId,
      floor: seg.floor,
      x: sampled.x,
      y: sampled.y,
    };
    headingDeg = sampled.headingDeg;
    visibilityReason =
      seg.phase === 'source'
        ? 'source-floor'
        : seg.phase === 'dest'
          ? 'near-destination'
          : 'indoor-route';
  } else if (seg.kind === 'stair-climb') {
    mode = 'indoor';
    const t = Math.max(0, Math.min(1, (clamped - seg.startDistM) / Math.max(0.1, seg.lengthM)));
    const activeFloor = t >= 0.5 ? seg.toFloor : seg.fromFloor;
    indoorPos = {
      buildingId: seg.buildingId,
      floor: activeFloor,
      x: seg.x,
      y: seg.y,
    };
    headingDeg = seg.toFloor > seg.fromFloor ? 0 : 180;
    visibilityReason =
      seg.phase === 'source'
        ? 'source-floor'
        : seg.phase === 'dest'
          ? 'near-destination'
          : 'indoor-route';
  } else if (seg.kind === 'skybridge-cross') {
    mode = 'indoor';
    const t = Math.max(0, Math.min(1, (clamped - seg.startDistM) / Math.max(0.1, seg.lengthM)));
    const showDest = t >= 0.5;
    indoorPos = {
      buildingId: showDest ? seg.toBuildingId : seg.fromBuildingId,
      floor: seg.floor,
      x: showDest ? seg.toX : seg.fromX,
      y: showDest ? seg.toY : seg.fromY,
    };
    headingDeg = 90;
    visibilityReason = 'indoor-route';
  } else {
    // outdoor-walk
    mode = 'outdoor';
    const frac = Math.max(0, Math.min(1, (clamped - seg.startDistM) / Math.max(0.1, seg.lengthM)));
    const worldLen = polylineLength3D(seg.points);
    const sampled = samplePolyline3D(seg.points, frac * worldLen);
    outdoorPos = sampled.pos;
    headingDeg = sampled.headingDeg;

    // Check strict visibility rule:
    // Visible ONLY when a floor is chosen as source (while indoors) OR when we reach near to destination
    // (suppressed while deferring building entry so user clicks "Enter Building" first).
    const distLeftToOutdoorEnd = seg.endDistM - clamped;
    if (
      !options?.deferBuildingEntry &&
      plan.dstBuildingId &&
      distLeftToOutdoorEnd <= NEAR_DESTINATION_THRESHOLD_M
    ) {
      const dstGround = getBuildingFloorPlan(plan.dstBuildingId, 0);
      const entryDoor = dstGround?.exits[0];
      const entryNode = entryDoor ? dstGround?.nodes[entryDoor.navNodeId] : null;
      indoorPos = {
        buildingId: plan.dstBuildingId,
        floor: 0,
        x: entryNode?.x ?? (dstGround?.widthM ?? 60) / 2,
        y: entryNode?.y ?? (dstGround?.heightM ?? 40) - 4,
      };
      visibilityReason = 'near-destination';
    }
  }

  const floorPlanVisible = indoorPos !== null;

  return {
    progressMeters: clamped,
    remainingMeters,
    stepsTaken,
    totalSteps,
    headingDeg,
    arrived,
    activeStepIndex,
    currentInstruction,
    mode,
    floorPlanVisible,
    visibilityReason,
    indoorPos,
    outdoorPos,
  };
}
