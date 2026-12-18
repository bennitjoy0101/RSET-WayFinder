import React, { useEffect, useRef, useState } from 'react';
import {
  BUILDINGS,
  BoxPart,
  CampusBuilding,
  GRAPH_EDGES,
  GRAPH_NODES,
  PolyPart,
  RouteResult,
  TREE_CLUSTERS,
} from '../data/campusData';

export interface CameraCommand {
  id: number;
  type: 'fitRoute' | 'focusPoint' | 'reset' | 'setPitch' | 'zoomBy' | 'rotateBy' | 'replayWalk';
  x?: number;
  y?: number;
  zoom?: number;
  pitchDeg?: number;
  factor?: number;
  deltaYaw?: number;
  routeNodes?: string[];
}

interface CampusCanvasProps {
  route: RouteResult | null;
  pdrOutdoorPos?: { x: number; y: number; headingDeg: number } | null;
  onPitchChange: (pitchDeg: number) => void;
  cameraCommand: CameraCommand | null;
}

interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  persp: number;
}

interface HitRegion {
  building: CampusBuilding;
  poly: [number, number][];
}

function shadeHex(hex: string, factor: number): string {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function partBounds(p: BoxPart | PolyPart) {
  if (p.type === 'box') {
    return { x0: p.x, x1: p.x + p.w, y0: p.y, y1: p.y + p.d };
  }
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  p.pts.forEach(([x, y]) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  });
  return { x0, x1, y0, y1 };
}

function samplePolyline(pts: [number, number][], t: number): { x: number; y: number } {
  let total = 0;
  const segs: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(d);
    total += d;
  }
  if (total === 0) return { x: pts[0][0], y: pts[0][1] };
  let target = t * total;
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const f = segs[i] === 0 ? 0 : target / segs[i];
      return {
        x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
        y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
      };
    }
    target -= segs[i];
  }
  return { x: pts[0][0], y: pts[0][1] };
}

export const CampusCanvas: React.FC<CampusCanvasProps> = ({
  route,
  pdrOutdoorPos,
  onPitchChange,
  cameraCommand,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cursorMode, setCursorMode] = useState<'grab' | 'grabbing'>('grab');

  const routeRef = useRef<RouteResult | null>(route);
  const pdrRef = useRef<{ x: number; y: number; headingDeg: number } | null>(pdrOutdoorPos ?? null);
  const callbacksRef = useRef({ onPitchChange });

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  useEffect(() => {
    pdrRef.current = pdrOutdoorPos ?? null;
  }, [pdrOutdoorPos]);

  useEffect(() => {
    callbacksRef.current = { onPitchChange };
  }, [onPitchChange]);

  const camRef = useRef({
    targetX: 16,
    targetY: 22,
    yaw: -0.32,
    pitch: (38 * Math.PI) / 180,
    zoom: 1.48,
    animTarget: null as { x: number; y: number; zoom: number } | null,
  });

  const simRef = useRef({
    time: 0,
    walkAnimT: 0,
    isWalkPlaying: true,
    hitPolys: [] as HitRegion[],
  });

  useEffect(() => {
    if (!cameraCommand) return;
    const cam = camRef.current;
    switch (cameraCommand.type) {
      case 'reset':
        cam.yaw = -0.32;
        cam.pitch = (38 * Math.PI) / 180;
        cam.animTarget = { x: 16, y: 22, zoom: 1.48 };
        callbacksRef.current.onPitchChange(38);
        break;
      case 'setPitch':
        if (cameraCommand.pitchDeg !== undefined) {
          cam.pitch = (cameraCommand.pitchDeg * Math.PI) / 180;
          callbacksRef.current.onPitchChange(cameraCommand.pitchDeg);
        }
        break;
      case 'zoomBy':
        cam.animTarget = null;
        cam.zoom = Math.max(0.5, Math.min(3.8, cam.zoom * (cameraCommand.factor ?? 1)));
        break;
      case 'rotateBy':
        cam.yaw += cameraCommand.deltaYaw ?? 0;
        break;
      case 'focusPoint':
        if (cameraCommand.x !== undefined && cameraCommand.y !== undefined) {
          cam.animTarget = {
            x: cameraCommand.x,
            y: cameraCommand.y,
            zoom: cameraCommand.zoom ?? Math.max(cam.zoom, 1.75),
          };
        }
        break;
      case 'fitRoute': {
        const nodes = cameraCommand.routeNodes;
        if (!nodes || nodes.length === 0) break;
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        nodes.forEach((id) => {
          const n = GRAPH_NODES[id];
          if (!n) return;
          minX = Math.min(minX, n.x);
          maxX = Math.max(maxX, n.x);
          minY = Math.min(minY, n.y);
          maxY = Math.max(maxY, n.y);
        });
        const span = Math.max(120, maxX - minX, maxY - minY);
        cam.animTarget = {
          x: (minX + maxX) / 2,
          y: (minY + maxY) / 2,
          zoom: Math.max(0.95, Math.min(2.1, 340 / span)),
        };
        break;
      }
      case 'replayWalk':
        simRef.current.walkAnimT = 0;
        simRef.current.isWalkPlaying = true;
        break;
    }
  }, [cameraCommand]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const project = (wx: number, wy: number, wz = 0): ProjectedPoint => {
      const cam = camRef.current;
      const dx = wx - cam.targetX;
      const dy = wy - cam.targetY;
      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const rx = dx * cosY - dy * sinY;
      const ry = dx * sinY + dy * cosY;

      const sinP = Math.sin(cam.pitch);
      const cosP = Math.cos(cam.pitch);
      const depth = -ry * cosP + wz * sinP;
      const cameraDist = 1600;
      const persp = cameraDist / Math.max(260, cameraDist - depth);

      const cx = window.innerWidth * 0.56;
      const cy = window.innerHeight * 0.54;
      return {
        x: cx + rx * cam.zoom * persp,
        y: cy - (ry * sinP + wz * cosP) * cam.zoom * persp,
        depth,
        persp,
      };
    };

    const poly2D = (
      pts: [number, number][],
      fill: string | CanvasGradient | null,
      stroke: string | null = null,
      lw = 1
    ) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const p = project(x, y, 0);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    };

    const strokePath2D = (
      pts: [number, number][],
      color: string,
      widthMeters: number,
      dash: number[] | null = null,
      cap: CanvasLineCap = 'round'
    ) => {
      ctx.save();
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const p = project(x, y, 0);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, widthMeters * camRef.current.zoom);
      ctx.lineCap = cap;
      ctx.lineJoin = 'round';
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      ctx.restore();
    };

    const circle2D = (
      cx: number,
      cy: number,
      r: number,
      segs: number,
      fill: string | null,
      stroke: string | null = null,
      lw = 1
    ) => {
      const pts: [number, number][] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      poly2D(pts, fill, stroke, lw);
    };

    const ellipse2D = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      segs: number,
      fill: string | null,
      stroke: string | null = null,
      lw = 1
    ) => {
      const pts: [number, number][] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      poly2D(pts, fill, stroke, lw);
    };

    const draw2DFloorLabel = (wx: number, wy: number, text: string, offsetY = 0) => {
      if (camRef.current.zoom < 0.72) return;
      const p = project(wx, wy, 0);
      ctx.save();
      ctx.font = `700 ${Math.max(9.5, Math.min(12, 9.8 * camRef.current.zoom))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.shadowColor = 'rgba(2, 6, 23, 0.92)';
      ctx.shadowBlur = 5;
      ctx.fillText(text, p.x, p.y + offsetY);
      ctx.restore();
    };

    const draw2DFloor = () => {
      // 1. Lush Kerala Valley Terrain Base & Hill Contours
      poly2D([[-460, -280], [440, -280], [440, 340], [-460, 340]], '#345937');
      poly2D([[-280, -190], [280, -190], [280, 230], [-280, 230]], '#3b643d');
      ellipse2D(62, -16, 115, 78, 30, '#416d43');
      ellipse2D(-20, 40, 95, 65, 28, '#2d5131'); // Shaded tree grove hillock
      ellipse2D(-100, -96, 84, 58, 28, '#467443'); // Sports turf surround

      // 2. Kadambrayar / Chitrapuzha River Bend (NW & North of KE Block + West Edge)
      // Riparian wetland / marsh margin
      poly2D(
        [
          [-460, -140],
          [-260, -90],
          [-225, 25],
          [-188, 92],
          [-115, 134],
          [-20, 146],
          [110, 152],
          [260, 178],
          [440, 195],
          [440, 340],
          [-460, 340],
        ],
        '#477456'
      );
      // River channel water
      poly2D(
        [
          [-460, -110],
          [-290, -70],
          [-245, 36],
          [-200, 108],
          [-126, 150],
          [-22, 162],
          [125, 168],
          [285, 198],
          [440, 212],
          [440, 295],
          [-460, 295],
        ],
        '#496f7b',
        '#7aa0a8',
        1.4
      );
      // Soft deeper water center channel
      poly2D(
        [
          [-460, -82],
          [-310, -45],
          [-262, 48],
          [-214, 118],
          [-132, 162],
          [-20, 174],
          [132, 180],
          [440, 224],
          [440, 265],
          [-460, 265],
        ],
        '#3d626e'
      );

      // Animated subtle river water shimmer
      const shimmerShift = prefersReducedMotion ? 0 : Math.sin(simRef.current.time * 1.1) * 4;
      strokePath2D(
        [
          [-225 + shimmerShift, 75],
          [-155 + shimmerShift, 132],
          [-55 + shimmerShift, 158],
          [85 + shimmerShift, 166],
        ],
        'rgba(186, 230, 253, 0.22)',
        1.8,
        [10, 14]
      );

      // Mangrove / reed islands in river
      ellipse2D(-62, 176, 36, 12, 18, '#4f7f58');
      ellipse2D(92, 186, 48, 13, 18, '#4f7f58');
      ellipse2D(-258, 72, 24, 14, 16, '#4f7f58');

      // 3. Central Campus Landscaped Pond (between Main Block East Portico & Chavara Circle)
      ellipse2D(46, -20, 13, 10, 22, '#3d6975', '#86efac', 1.1);
      ellipse2D(45, -21, 7, 5, 16, '#50808c');

      // 4. Rajagiri Football & Cricket Ground (SW of Main Block, with mowed turf stripes & markings!)
      poly2D([[-148, -138], [-44, -138], [-44, -64], [-148, -64]], '#3f7b3e', '#d1d5db', 1.3);
      // Alternating mowed grass bands
      for (let i = 0; i < 6; i += 2) {
        const sx = -148 + i * 17.3;
        poly2D([[sx, -138], [sx + 17.3, -138], [sx + 17.3, -64], [sx, -64]], '#478645');
      }
      // Laterite Cricket Pitch center & white field markings
      poly2D([[-112, -104], [-80, -104], [-80, -98], [-112, -98]], '#b6896b');
      strokePath2D(
        [[-143, -133], [-49, -133], [-49, -69], [-143, -69], [-143, -133]],
        'rgba(255,255,255,0.65)',
        0.9
      );
      strokePath2D([[-96, -133], [-96, -69]], 'rgba(255,255,255,0.55)', 0.8);
      circle2D(-96, -101, 13, 22, null, 'rgba(255,255,255,0.6)', 1);

      // 5. College Bus Parking Bay & Main Block Visitor Parking
      poly2D([[-86, -65], [-44, -65], [-44, -39], [-86, -39]], '#525a67', '#94a3b8', 1);
      // Marked parking stalls for college buses flanking central Bus Bay road (y=-52)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const bx = -82 + c * 9.5 + 1.45;
          const by = r === 0 ? -63.0 : -46.8;
          strokePath2D(
            [[bx - 0.5, by - 0.4], [bx + 4.3, by - 0.4], [bx + 4.3, by + 6.2], [bx - 0.5, by + 6.2]],
            'rgba(248, 250, 252, 0.35)',
            0.35
          );
        }
      }
      // Visitor car park in the open lawn behind Parking Avenue (x=10..50, y=-82..-54)
      poly2D([[10, -82], [50, -82], [50, -54], [10, -54]], '#525a67', '#94a3b8', 0.9);
      [12.5, 18.3, 24.1, 29.9, 35.7, 41.5, 47.5].forEach((sx) => {
        strokePath2D([[sx, -81.0], [sx, -76.5]], 'rgba(255,255,255,0.48)', 0.5);
      });
      [12.5, 18.0, 23.5, 36.5, 42.0, 47.5].forEach((sx) => {
        strokePath2D([[sx, -59.5], [sx, -55.0]], 'rgba(255,255,255,0.48)', 0.5);
      });
      // Stylized parked visitor cars in south & north bays
      [
        [15.4, -78.8, '#e2e8f0'],
        [27.0, -78.8, '#38bdf8'],
        [38.6, -78.8, '#cbd5e1'],
        [44.5, -78.8, '#f8fafc'],
        [20.75, -57.3, '#94a3b8'],
        [39.25, -57.3, '#60a5fa'],
      ].forEach(([cx, cy, col]) => {
        const x0 = (cx as number) - 1.2;
        const y0 = (cy as number) - 2.0;
        poly2D(
          [
            [x0, y0],
            [x0 + 2.4, y0],
            [x0 + 2.4, y0 + 4.0],
            [x0, y0 + 4.0],
          ],
          col as string,
          '#1e293b',
          0.6
        );
      });

      // 6. Basketball & Volleyball Outdoor Courts (170m W of Sanjoe 2!)
      poly2D([[14, 78], [52, 78], [52, 108], [14, 108]], '#1d4ed8', '#e2e8f0', 1.3);
      poly2D([[17, 81], [49, 81], [49, 105], [17, 105]], '#2563eb', '#f8fafc', 1);
      strokePath2D([[33, 81], [33, 105]], '#ffffff', 0.9);
      circle2D(33, 93, 4.5, 16, null, '#ffffff', 1);

      // 7. Rajagiri Valley Road (SE -> NE main public avenue passing Main Gate & RCMAS)
      strokePath2D([[-15, -145], [116, -78], [186, -12], [238, 92]], '#334155', 18, null, 'butt'); // Curb bed
      strokePath2D([[-15, -145], [116, -78], [186, -12], [238, 92]], '#475569', 15, null, 'butt');
      strokePath2D(
        [[-15, -145], [116, -78], [186, -12], [238, 92]],
        'rgba(253, 224, 71, 0.6)',
        0.8,
        [7, 8],
        'butt'
      );

      // Neighborhood residential houses South-East of Valley Road
      [[148, -94], [178, -74], [206, -52], [168, -118]].forEach(([hx, hy]) => {
        poly2D([[hx, hy], [hx + 15, hy], [hx + 15, hy + 11], [hx, hy + 11]], '#64748b', '#334155', 0.8);
      });

      // 8. Paved Campus Roads, Sidewalks & Walkways
      GRAPH_EDGES.forEach(([a, b, accessible]) => {
        const na = GRAPH_NODES[a];
        const nb = GRAPH_NODES[b];
        const isDriveway =
          (a === 'n_gate' && b === 'n_circle') ||
          (a === 'n_gate' && b === 'n_valley_jct') ||
          (a === 'n_circle' && b === 'n_valley_jct') ||
          (a === 'n_circle' && b === 'n_pond') ||
          (a === 'n_circle' && b === 'n_park_jct') ||
          (a === 'n_park_jct' && b === 'n_parking') ||
          (a === 'n_park_jct' && b === 'n_main_s') ||
          (a === 'n_main_s' && b === 'n_busbay_e') ||
          (a === 'n_busbay_e' && b === 'n_busbay') ||
          (a === 'n_valley_jct' && b === 'n_rcmas') ||
          (a === 'n_valley_jct' && b === 'n_grove_e') ||
          (a === 'n_grove_e' && b === 'n_sanjoe');
        if (isDriveway) {
          strokePath2D([[na.x, na.y], [nb.x, nb.y]], '#94a3b8', 9.6); // Sidewalk curb edge
          strokePath2D([[na.x, na.y], [nb.x, nb.y]], '#4b5563', 8.0); // Asphalt
          strokePath2D([[na.x, na.y], [nb.x, nb.y]], 'rgba(255,255,255,0.28)', 0.6, [5, 5]);
        } else {
          strokePath2D(
            [[na.x, na.y], [nb.x, nb.y]],
            accessible ? '#a69382' : '#cbd5e1',
            accessible ? 4.6 : 3.0,
            accessible ? null : [3, 3]
          );
        }
      });

      // 9. Chavara Circle Roundabout with Central Garden Island
      circle2D(62, -32, 18, 28, '#94a3b8');
      circle2D(62, -32, 16, 28, '#4b5563', 'rgba(255,255,255,0.35)', 1);
      circle2D(62, -32, 9.5, 24, '#2d6a36', '#fde047', 1.4);
      circle2D(62, -32, 3.5, 16, '#cbd5e1', '#64748b', 1); // Center stone planter

      // 10. Main Block Interior Lush Courtyards & RCMAS Courtyard
      poly2D([[-30, -22], [0, -22], [0, 14], [-30, 14]], '#417642', '#cbd5e1', 0.9);
      poly2D([[16, -18], [31, -18], [31, 8], [16, 8]], '#417642', '#cbd5e1', 0.9);
      poly2D([[229, 44], [261, 44], [261, 64], [229, 64]], '#2a9d8f', '#cbd5e1', 0.8);

      // 11. Directional Sunlight Ground Cast Shadows (Buildings & Trees)
      const sunX = 0.46;
      const sunY = 0.34;
      BUILDINGS.forEach((b) => {
        b.parts.forEach((p) => {
          if (p.z0 > 1) return;
          const h = p.z1 - p.z0;
          const sx = h * sunX;
          const sy = h * sunY;
          if (p.type === 'box') {
            poly2D(
              [
                [p.x + p.w, p.y],
                [p.x + p.w + sx, p.y + sy],
                [p.x + p.w + sx, p.y + p.d + sy],
                [p.x + sx, p.y + p.d + sy],
                [p.x, p.y + p.d],
                [p.x + p.w, p.y + p.d],
              ],
              'rgba(15, 23, 42, 0.34)'
            );
          } else {
            poly2D(
              p.pts.map(([px, py]) => [px + sx * 0.72, py + sy * 0.72]),
              'rgba(15, 23, 42, 0.34)'
            );
          }
        });
      });

      TREE_CLUSTERS.forEach(([tx, ty, tr]) => {
        circle2D(tx + 4.5, ty + 3.2, tr * 0.9, 12, 'rgba(15, 23, 42, 0.25)');
      });

      // Bus directional cast shadows
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const bx = -82 + c * 9.5 + 1.45;
          const by = r === 0 ? -63.0 : -46.8;
          const bw = 3.8;
          const bd = 5.8;
          const sx = 3.6 * sunX;
          const sy = 3.6 * sunY;
          poly2D(
            [
              [bx + bw, by],
              [bx + bw + sx, by + sy],
              [bx + bw + sx, by + bd + sy],
              [bx + sx, by + bd + sy],
              [bx, by + bd],
              [bx + bw, by + bd],
            ],
            'rgba(15, 23, 42, 0.36)'
          );
        }
      }

      // 12. 2D Ground Feature Labels
      draw2DFloorLabel(-96, -101, 'Football & Cricket Ground');
      draw2DFloorLabel(-65, -52, 'Bus Bay');
      draw2DFloorLabel(30, -68, 'Parking Area');
      draw2DFloorLabel(62, -32, 'Chavara Circle', 14);
      draw2DFloorLabel(33, 93, 'Basketball Court');
      draw2DFloorLabel(-95, 178, 'Kadambrayar / Chitrapuzha River');
    };

    const drawEndpointMarker = (wx: number, wy: number, color: string, label: string) => {
      const pulse = prefersReducedMotion ? 0.35 : (simRef.current.time * 1.4) % 1;
      circle2D(wx, wy, 5 + pulse * 12, 22, null, color, 2);
      circle2D(wx, wy, 5, 18, color, '#ffffff', 1.8);
      const p = project(wx, wy, 24);
      const base = project(wx, wy, 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(p.x - 22, p.y - 17, 44, 17, 8);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, p.y - 8.5);
      ctx.restore();
    };

    const drawOptimalRoute = () => {
      const activeRoute = routeRef.current;
      if (!activeRoute || activeRoute.nodes.length === 0) return;
      const pts: [number, number][] = activeRoute.nodes.map((id) => [
        GRAPH_NODES[id].x,
        GRAPH_NODES[id].y,
      ]);

      if (pts.length >= 2) {
        strokePath2D(pts, 'rgba(0, 229, 255, 0.35)', 9.5);
        strokePath2D(pts, '#00e5ff', 4.2);
        ctx.save();
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
          const p = project(x, y, 0);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, 2 * camRef.current.zoom);
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 10]);
        ctx.lineDashOffset = prefersReducedMotion ? 0 : -simRef.current.time * 36;
        ctx.stroke();
        ctx.restore();
      }

      if (pdrRef.current) {
        const pos = pdrRef.current;
        const p = project(pos.x, pos.y, 1.5);
        const hRad = (pos.headingDeg * Math.PI) / 180;
        const tipWorldX = pos.x + Math.sin(hRad) * 9;
        const tipWorldY = pos.y + Math.cos(hRad) * 9;
        const tip = project(tipWorldX, tipWorldY, 1.5);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      } else if (pts.length >= 2 && simRef.current.isWalkPlaying) {
        const pos = samplePolyline(pts, simRef.current.walkAnimT);
        const p = project(pos.x, pos.y, 1.2);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      drawEndpointMarker(pts[0][0], pts[0][1], '#22c55e', 'START');
      const last = pts[pts.length - 1];
      drawEndpointMarker(last[0], last[1], '#f97316', 'DEST');
    };

    const drawTree3D = (tx: number, ty: number, tr: number, kind: 'canopy' | 'palm') => {
      const base = project(tx, ty, 0);
      const trunkTop = project(tx, ty, kind === 'palm' ? tr * 1.65 : tr * 0.65);

      ctx.save();
      ctx.strokeStyle = '#5c4033';
      ctx.lineWidth = Math.max(1.6, (kind === 'palm' ? 2.1 : 2.8) * camRef.current.zoom);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(trunkTop.x, trunkTop.y);
      ctx.stroke();

      if (kind === 'palm') {
        const frondR = tr * 0.9 * camRef.current.zoom * trunkTop.persp;
        for (let a = 0; a < 6; a++) {
          const ang = (a / 6) * Math.PI * 2 + 0.3;
          const fx = trunkTop.x + Math.cos(ang) * frondR;
          const fy = trunkTop.y + Math.sin(ang) * frondR * 0.55;
          ctx.strokeStyle = a % 2 === 0 ? '#2f7a38' : '#3d8f46';
          ctx.lineWidth = Math.max(1.5, 2.2 * camRef.current.zoom);
          ctx.beginPath();
          ctx.moveTo(trunkTop.x, trunkTop.y);
          ctx.quadraticCurveTo(
            (trunkTop.x + fx) / 2,
            trunkTop.y - frondR * 0.28,
            fx,
            fy + frondR * 0.16
          );
          ctx.stroke();
        }
      } else {
        const crown = project(tx, ty, tr * 0.95);
        const rPx = tr * 0.88 * camRef.current.zoom * crown.persp;
        // Shadow base lobe
        ctx.beginPath();
        ctx.ellipse(crown.x + rPx * 0.1, crown.y + rPx * 0.14, rPx * 0.98, rPx * 0.72, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#1f4924';
        ctx.fill();
        // Midtone foliage
        ctx.beginPath();
        ctx.ellipse(crown.x, crown.y, rPx * 0.92, rPx * 0.66, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#2e6b35';
        ctx.fill();
        // Sunlit crown highlight
        ctx.beginPath();
        ctx.ellipse(crown.x - rPx * 0.22, crown.y - rPx * 0.16, rPx * 0.52, rPx * 0.36, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#478e4d';
        ctx.fill();
      }
      ctx.restore();
    };

    const buildSortedRenderables = () => {
      type BuildingItem = {
        kind: 'building';
        building: CampusBuilding;
        part: BoxPart | PolyPart;
        x0: number;
        x1: number;
        y0: number;
        y1: number;
      };
      const items: BuildingItem[] = [];

      BUILDINGS.forEach((b) => {
        b.parts.forEach((p) => {
          const bounds = partBounds(p);
          items.push({ kind: 'building', building: b, part: p, ...bounds });
        });
      });

      const fx = Math.sin(camRef.current.yaw);
      const fy = Math.cos(camRef.current.yaw);
      const n = items.length;
      const adj: number[][] = Array.from({ length: n }, () => []);
      const indeg = new Array<number>(n).fill(0);

      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = items[i];
          const b = items[j];
          const overlapX = a.x0 < b.x1 && b.x0 < a.x1;
          const overlapY = a.y0 < b.y1 && b.y0 < a.y1;
          if (overlapX && overlapY) {
            if (a.part.z1 <= b.part.z0 + 0.05) {
              adj[i].push(j);
              indeg[j]++;
              continue;
            }
            if (b.part.z1 <= a.part.z0 + 0.05) {
              adj[j].push(i);
              indeg[i]++;
              continue;
            }
          }
          let aBehindB = false;
          let bBehindA = false;
          if (a.x1 <= b.x0 + 0.05 && fx > 0.001) bBehindA = true;
          if (b.x1 <= a.x0 + 0.05 && fx < -0.001) bBehindA = true;
          if (b.x1 <= a.x0 + 0.05 && fx > 0.001) aBehindB = true;
          if (a.x1 <= b.x0 + 0.05 && fx < -0.001) aBehindB = true;

          if (a.y1 <= b.y0 + 0.05 && fy > 0.001) bBehindA = true;
          if (b.y1 <= a.y0 + 0.05 && fy < -0.001) bBehindA = true;
          if (b.y1 <= a.y0 + 0.05 && fy > 0.001) aBehindB = true;
          if (a.y1 <= b.y0 + 0.05 && fy < -0.001) aBehindB = true;

          if (aBehindB && !bBehindA) {
            adj[i].push(j);
            indeg[j]++;
          } else if (bBehindA && !aBehindB) {
            adj[j].push(i);
            indeg[i]++;
          }
        }
      }

      const depthOf = (it: BuildingItem) =>
        project((it.x0 + it.x1) * 0.5, (it.y0 + it.y1) * 0.5, (it.part.z0 + it.part.z1) * 0.5).depth;
      const ready: number[] = [];
      for (let i = 0; i < n; i++) if (indeg[i] === 0) ready.push(i);
      const ordered: BuildingItem[] = [];
      while (ready.length > 0) {
        ready.sort((i, j) => depthOf(items[i]) - depthOf(items[j]));
        const idx = ready.shift()!;
        ordered.push(items[idx]);
        for (const nxt of adj[idx]) {
          indeg[nxt]--;
          if (indeg[nxt] === 0) ready.push(nxt);
        }
      }
      if (ordered.length < n) {
        const used = new Set(ordered);
        items
          .filter((x) => !used.has(x))
          .sort((a, b) => depthOf(a) - depthOf(b))
          .forEach((x) => ordered.push(x));
      }
      return ordered;
    };

    const drawBoxBuilding = (
      part: BoxPart,
      building: CampusBuilding,
      isSel: boolean,
      edgeStroke: string,
      edgeW: number,
      fx: number,
      fy: number,
      hitRegions: HitRegion[]
    ) => {
      const { x, y, w, d, z0, z1, floors, wall, roof, hipped, rh = 3, portico, skylight, solar } = part;
      const c = [
        project(x, y, z0),
        project(x + w, y, z0),
        project(x + w, y + d, z0),
        project(x, y + d, z0),
        project(x, y, z1),
        project(x + w, y, z1),
        project(x + w, y + d, z1),
        project(x, y + d, z1),
      ];

      const drawWall = (idx: number[], shadeFactor: number, faceType: 'S' | 'N' | 'E' | 'W') => {
        const pBot = c[idx[0]];
        const pTop = c[idx[3]];
        const wallGrad = ctx.createLinearGradient(pBot.x, pBot.y, pTop.x, pTop.y);
        wallGrad.addColorStop(0, shadeHex(wall, shadeFactor * 0.86)); // Ambient occlusion near ground
        wallGrad.addColorStop(0.75, shadeHex(wall, shadeFactor));
        wallGrad.addColorStop(1, shadeHex(wall, shadeFactor * 0.92)); // Eaves shadow

        ctx.beginPath();
        idx.forEach((k, i) => (i === 0 ? ctx.moveTo(c[k].x, c[k].y) : ctx.lineTo(c[k].x, c[k].y)));
        ctx.closePath();
        ctx.fillStyle = wallGrad;
        ctx.fill();

        // Recessed Window Bays & Architectural Mullions
        if (!portico && !skylight && floors >= 1 && camRef.current.pitch < 1.48) {
          ctx.save();
          const spanLen = faceType === 'S' || faceType === 'N' ? w : d;
          const bays = Math.max(2, Math.floor(spanLen / 6.5));
          for (let fl = 0; fl < floors; fl++) {
            const zWin0 = z0 + ((z1 - z0) * (fl + 0.24)) / floors;
            const zWin1 = z0 + ((z1 - z0) * (fl + 0.72)) / floors;
            for (let b = 0; b < bays; b++) {
              const t0 = (b + 0.16) / bays;
              const t1 = (b + 0.84) / bays;
              let wA: ProjectedPoint;
              let wB: ProjectedPoint;
              let wC: ProjectedPoint;
              let wD: ProjectedPoint;

              if (faceType === 'S') {
                wA = project(x + w * t0, y, zWin0);
                wB = project(x + w * t1, y, zWin0);
                wC = project(x + w * t1, y, zWin1);
                wD = project(x + w * t0, y, zWin1);
              } else if (faceType === 'N') {
                wA = project(x + w * (1 - t0), y + d, zWin0);
                wB = project(x + w * (1 - t1), y + d, zWin0);
                wC = project(x + w * (1 - t1), y + d, zWin1);
                wD = project(x + w * (1 - t0), y + d, zWin1);
              } else if (faceType === 'E') {
                wA = project(x + w, y + d * t0, zWin0);
                wB = project(x + w, y + d * t1, zWin0);
                wC = project(x + w, y + d * t1, zWin1);
                wD = project(x + w, y + d * t0, zWin1);
              } else {
                wA = project(x, y + d * (1 - t0), zWin0);
                wB = project(x, y + d * (1 - t1), zWin0);
                wC = project(x, y + d * (1 - t1), zWin1);
                wD = project(x, y + d * (1 - t0), zWin1);
              }

              ctx.beginPath();
              ctx.moveTo(wA.x, wA.y);
              ctx.lineTo(wB.x, wB.y);
              ctx.lineTo(wC.x, wC.y);
              ctx.lineTo(wD.x, wD.y);
              ctx.closePath();
              ctx.fillStyle =
                fl === 0 && building.id === 'b_main'
                  ? 'rgba(30, 41, 59, 0.55)'
                  : 'rgba(51, 78, 104, 0.65)';
              ctx.fill();
            }
          }
          ctx.restore();
        }

        ctx.strokeStyle = edgeStroke;
        ctx.lineWidth = edgeW;
        ctx.stroke();
        hitRegions.push({ building, poly: idx.map((k) => [c[k].x, c[k].y]) });
      };

      if (fy > -0.02) drawWall([0, 1, 5, 4], 0.98, 'S');
      if (fy < 0.02) drawWall([2, 3, 7, 6], 0.74, 'N');
      if (fx < 0.02) drawWall([1, 2, 6, 5], 0.84, 'E');
      if (fx > -0.02) drawWall([3, 0, 4, 7], 0.91, 'W');

      if (hipped) {
        const zTop = z1 + rh;
        let rA: { x: number; y: number; z: number };
        let rB: { x: number; y: number; z: number };
        if (w >= d) {
          const inset = Math.min(w * 0.42, d * 0.45);
          rA = { x: x + inset, y: y + d * 0.5, z: zTop };
          rB = { x: x + w - inset, y: y + d * 0.5, z: zTop };
        } else {
          const inset = Math.min(d * 0.42, w * 0.45);
          rA = { x: x + w * 0.5, y: y + inset, z: zTop };
          rB = { x: x + w * 0.5, y: y + d - inset, z: zTop };
        }
        const pRA = project(rA.x, rA.y, rA.z);
        const pRB = project(rB.x, rB.y, rB.z);

        const facets =
          w >= d
            ? [
                { pts: [c[4], c[5], pRB, pRA], shade: 1.08, cx: x + w * 0.5, cy: y + d * 0.25 },
                { pts: [c[5], c[6], pRB], shade: 0.86, cx: x + w - d * 0.2, cy: y + d * 0.5 },
                { pts: [c[6], c[7], pRA, pRB], shade: 0.74, cx: x + w * 0.5, cy: y + d * 0.75 },
                { pts: [c[7], c[4], pRA], shade: 0.95, cx: x + d * 0.2, cy: y + d * 0.5 },
              ]
            : [
                { pts: [c[4], c[5], pRA], shade: 1.08, cx: x + w * 0.5, cy: y + d * 0.2 },
                { pts: [c[5], c[6], pRB, pRA], shade: 0.86, cx: x + w * 0.75, cy: y + d * 0.5 },
                { pts: [c[6], c[7], pRB], shade: 0.74, cx: x + w * 0.5, cy: y + d * 0.8 },
                { pts: [c[7], c[4], pRA, pRB], shade: 0.95, cx: x + w * 0.25, cy: y + d * 0.5 },
              ];

        facets.sort(
          (a, b) =>
            project(a.cx, a.cy, z1 + rh * 0.4).depth - project(b.cx, b.cy, z1 + rh * 0.4).depth
        );
        const baseRoof = isSel ? shadeHex(roof, 1.15) : roof;
        facets.forEach((f) => {
          ctx.beginPath();
          f.pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.closePath();
          ctx.fillStyle = shadeHex(baseRoof, f.shade);
          ctx.fill();

          // Subtle clay tile / skylight rib lines
          if (camRef.current.zoom > 0.9 && f.pts.length === 4) {
            ctx.save();
            ctx.strokeStyle = skylight
              ? 'rgba(226, 232, 240, 0.5)'
              : 'rgba(127, 29, 29, 0.22)';
            ctx.lineWidth = 0.7;
            const ribs = skylight ? 4 : 6;
            for (let r = 1; r < ribs; r++) {
              const t = r / ribs;
              const x0r = f.pts[0].x + (f.pts[1].x - f.pts[0].x) * t;
              const y0r = f.pts[0].y + (f.pts[1].y - f.pts[0].y) * t;
              const x1r = f.pts[3].x + (f.pts[2].x - f.pts[3].x) * t;
              const y1r = f.pts[3].y + (f.pts[2].y - f.pts[3].y) * t;
              ctx.beginPath();
              ctx.moveTo(x0r, y0r);
              ctx.lineTo(x1r, y1r);
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.strokeStyle = isSel ? '#00e5ff' : skylight ? 'rgba(15, 23, 42, 0.45)' : 'rgba(127, 29, 29, 0.45)';
          ctx.lineWidth = isSel ? 1.8 : 0.75;
          ctx.stroke();
          hitRegions.push({ building, poly: f.pts.map((pt) => [pt.x, pt.y]) });
        });

        // Clay Ridge Cap highlight along roof crest
        ctx.save();
        ctx.strokeStyle = skylight ? '#e2e8f0' : 'rgba(254, 202, 202, 0.6)';
        ctx.lineWidth = Math.max(1.2, 1.5 * camRef.current.zoom);
        ctx.beginPath();
        ctx.moveTo(pRA.x, pRA.y);
        ctx.lineTo(pRB.x, pRB.y);
        ctx.stroke();
        ctx.restore();

        // Rooftop Solar Panels if present
        if (solar && camRef.current.zoom > 0.95) {
          const s0 = project(x + w * 0.25, y + d * 0.16, z1 + rh * 0.45);
          const s1 = project(x + w * 0.75, y + d * 0.16, z1 + rh * 0.45);
          const s2 = project(x + w * 0.75, y + d * 0.34, z1 + rh * 0.78);
          const s3 = project(x + w * 0.25, y + d * 0.34, z1 + rh * 0.78);
          ctx.beginPath();
          ctx.moveTo(s0.x, s0.y);
          ctx.lineTo(s1.x, s1.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.lineTo(s3.x, s3.y);
          ctx.closePath();
          ctx.fillStyle = '#1e3a8a';
          ctx.fill();
          ctx.strokeStyle = '#93c5fd';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        [4, 5, 6, 7].forEach((k, i) =>
          i === 0 ? ctx.moveTo(c[k].x, c[k].y) : ctx.lineTo(c[k].x, c[k].y)
        );
        ctx.closePath();
        ctx.fillStyle = isSel ? shadeHex(roof, 1.15) : roof;
        ctx.fill();
        ctx.strokeStyle = edgeStroke;
        ctx.lineWidth = edgeW;
        ctx.stroke();
        hitRegions.push({ building, poly: [4, 5, 6, 7].map((k) => [c[k].x, c[k].y]) });
      }
    };

    const drawPolyBuilding = (
      part: PolyPart,
      building: CampusBuilding,
      isSel: boolean,
      edgeStroke: string,
      edgeW: number,
      fx: number,
      fy: number,
      hitRegions: HitRegion[]
    ) => {
      const { pts, z0, z1, floors, wall, roof, parapet, keFacade, solar } = part;
      const m = pts.length;
      const bot = pts.map(([x, y]) => project(x, y, z0));
      const top = pts.map(([x, y]) => project(x, y, z1));

      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        const [xA, yA] = pts[i];
        const [xB, yB] = pts[j];
        const ex = xB - xA;
        const ey = yB - yA;
        const len = Math.hypot(ex, ey) || 1;
        const nx = ey / len;
        const ny = -ex / len;
        if (nx * fx + ny * fy > 0.03) continue;

        const light = 0.78 + 0.2 * Math.max(0, -ny * 0.8 + nx * 0.5);
        const wallGrad = ctx.createLinearGradient(bot[i].x, bot[i].y, top[i].x, top[i].y);
        if (keFacade && i === 0) {
          wallGrad.addColorStop(0, '#0f172a');
          wallGrad.addColorStop(0.55, '#1e3a5f');
          wallGrad.addColorStop(1, '#334155');
        } else {
          wallGrad.addColorStop(0, shadeHex(wall, light * 0.85));
          wallGrad.addColorStop(1, shadeHex(wall, light));
        }

        ctx.beginPath();
        ctx.moveTo(bot[i].x, bot[i].y);
        ctx.lineTo(bot[j].x, bot[j].y);
        ctx.lineTo(top[j].x, top[j].y);
        ctx.lineTo(top[i].x, top[i].y);
        ctx.closePath();
        ctx.fillStyle = wallGrad;
        ctx.fill();

        if (floors > 1 && camRef.current.pitch < 1.48) {
          ctx.save();
          // Glass ribbon spandrel bands
          for (let fl = 0; fl < floors; fl++) {
            const zf0 = z0 + ((z1 - z0) * (fl + 0.22)) / floors;
            const zf1 = z0 + ((z1 - z0) * (fl + 0.72)) / floors;
            const g1 = project(xA, yA, zf0);
            const g2 = project(xB, yB, zf0);
            const g3 = project(xB, yB, zf1);
            const g4 = project(xA, yA, zf1);
            ctx.beginPath();
            ctx.moveTo(g1.x, g1.y);
            ctx.lineTo(g2.x, g2.y);
            ctx.lineTo(g3.x, g3.y);
            ctx.lineTo(g4.x, g4.y);
            ctx.closePath();
            ctx.fillStyle = keFacade
              ? 'rgba(56, 189, 248, 0.22)'
              : 'rgba(30, 58, 95, 0.55)';
            ctx.fill();
          }

          if (keFacade && (i === 0 || i === 1)) {
            const fins = i === 0 ? 6 : 4;
            for (let f = 1; f < fins; f++) {
              const t = f / fins;
              const fxw = xA + ex * t;
              const fyw = yA + ey * t;
              const pb = project(fxw, fyw, z0);
              const pt = project(fxw, fyw, z1);
              ctx.strokeStyle = '#e2e8f0';
              ctx.lineWidth = Math.max(1.2, 1.8 * camRef.current.zoom);
              ctx.beginPath();
              ctx.moveTo(pb.x, pb.y);
              ctx.lineTo(pt.x, pt.y);
              ctx.stroke();
            }
            if (i === 0) {
              const e1 = project(xA + ex * 0.42, yA + ey * 0.42, z0);
              const e2 = project(xA + ex * 0.58, yA + ey * 0.58, z0);
              const e3 = project(xA + ex * 0.58, yA + ey * 0.58, z1 * 0.52);
              const e4 = project(xA + ex * 0.42, yA + ey * 0.42, z1 * 0.52);
              ctx.beginPath();
              ctx.moveTo(e1.x, e1.y);
              ctx.lineTo(e2.x, e2.y);
              ctx.lineTo(e3.x, e3.y);
              ctx.lineTo(e4.x, e4.y);
              ctx.closePath();
              ctx.fillStyle = '#7f1d1d';
              ctx.fill();

              const c1 = project(xA + ex * 0.45, yA + ey * 0.45, z1 * 0.8);
              const c2 = project(xA + ex * 0.55, yA + ey * 0.55, z1 * 0.8);
              const c3 = project(xA + ex * 0.55, yA + ey * 0.55, z1 * 0.94);
              const c4 = project(xA + ex * 0.45, yA + ey * 0.45, z1 * 0.94);
              ctx.beginPath();
              ctx.moveTo(c1.x, c1.y);
              ctx.lineTo(c2.x, c2.y);
              ctx.lineTo(c3.x, c3.y);
              ctx.lineTo(c4.x, c4.y);
              ctx.closePath();
              ctx.fillStyle = '#f8fafc';
              ctx.fill();
            }
          }
          ctx.restore();
        }

        ctx.strokeStyle = edgeStroke;
        ctx.lineWidth = edgeW;
        ctx.stroke();
        hitRegions.push({
          building,
          poly: [bot[i], bot[j], top[j], top[i]].map((pt) => [pt.x, pt.y]),
        });
      }

      // Flat Terrace Roof + Parapet Rim
      ctx.beginPath();
      top.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.fillStyle = isSel ? shadeHex(roof, 1.1) : roof;
      ctx.fill();
      ctx.strokeStyle = isSel ? '#00e5ff' : parapet || edgeStroke;
      ctx.lineWidth = isSel ? 2.2 : 2.2;
      ctx.stroke();

      // Rooftop HVAC & Solar Penthouse on KE Block
      if (solar) {
        const cxR = pts.reduce((acc, p) => acc + p[0], 0) / m;
        const cyR = pts.reduce((acc, p) => acc + p[1], 0) / m;
        const p1 = project(cxR - 14, cyR - 8, z1 + 0.3);
        const p2 = project(cxR + 12, cyR - 8, z1 + 0.3);
        const p3 = project(cxR + 12, cyR + 8, z1 + 0.3);
        const p4 = project(cxR - 14, cyR + 8, z1 + 0.3);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.fillStyle = '#1e3a8a';
        ctx.fill();
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      hitRegions.push({ building, poly: top.map((pt) => [pt.x, pt.y]) });
    };

    const drawBus3D = (bx: number, by: number, fx: number, fy: number) => {
      const bw = 3.8;
      const bd = 5.8;
      const zChassis = 0.45;
      const zBody = 3.25;
      const zRoof = 3.55;

      const drawBoxFaces = (
        x0: number,
        y0: number,
        w: number,
        d: number,
        za: number,
        zb: number,
        baseHex: string,
        roofHex: string,
        winType: 'body' | 'none'
      ) => {
        const pts = [
          project(x0, y0, za),
          project(x0 + w, y0, za),
          project(x0 + w, y0 + d, za),
          project(x0, y0 + d, za),
          project(x0, y0, zb),
          project(x0 + w, y0, zb),
          project(x0 + w, y0 + d, zb),
          project(x0, y0 + d, zb),
        ];

        const face = (idx: number[], shade: number, kind: 'S' | 'N' | 'E' | 'W') => {
          ctx.beginPath();
          idx.forEach((k, i) => (i === 0 ? ctx.moveTo(pts[k].x, pts[k].y) : ctx.lineTo(pts[k].x, pts[k].y)));
          ctx.closePath();
          ctx.fillStyle = shadeHex(baseHex, shade);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.lineWidth = 0.65;
          ctx.stroke();

          if (winType === 'body' && camRef.current.pitch < 1.48) {
            const zw0 = za + (zb - za) * 0.42;
            const zw1 = za + (zb - za) * 0.84;
            let wPts: ProjectedPoint[];
            if (kind === 'N') {
              // Front windshield facing North
              wPts = [
                project(x0 + w * 0.12, y0 + d, zw0),
                project(x0 + w * 0.88, y0 + d, zw0),
                project(x0 + w * 0.88, y0 + d, zw1),
                project(x0 + w * 0.12, y0 + d, zw1),
              ];
            } else if (kind === 'S') {
              // Rear window facing South
              wPts = [
                project(x0 + w * 0.2, y0, zw0 + 0.2),
                project(x0 + w * 0.8, y0, zw0 + 0.2),
                project(x0 + w * 0.8, y0, zw1),
                project(x0 + w * 0.2, y0, zw1),
              ];
            } else {
              // East & West passenger window strips
              const wx = kind === 'E' ? x0 + w : x0;
              wPts = [
                project(wx, y0 + d * 0.08, zw0),
                project(wx, y0 + d * 0.9, zw0),
                project(wx, y0 + d * 0.9, zw1),
                project(wx, y0 + d * 0.08, zw1),
              ];
            }
            ctx.beginPath();
            wPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.closePath();
            ctx.fillStyle = kind === 'N' ? '#0f172a' : '#1e293b';
            ctx.fill();
          }
        };

        if (fy > -0.02) face([0, 1, 5, 4], 0.98, 'S');
        if (fy < 0.02) face([2, 3, 7, 6], 0.74, 'N');
        if (fx < 0.02) face([1, 2, 6, 5], 0.86, 'E');
        if (fx > -0.02) face([3, 0, 4, 7], 0.9, 'W');

        ctx.beginPath();
        [4, 5, 6, 7].forEach((k, i) =>
          i === 0 ? ctx.moveTo(pts[k].x, pts[k].y) : ctx.lineTo(pts[k].x, pts[k].y)
        );
        ctx.closePath();
        ctx.fillStyle = roofHex;
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 0.65;
        ctx.stroke();
      };

      // Undercarriage / wheels base
      drawBoxFaces(bx + 0.15, by + 0.25, bw - 0.3, bd - 0.5, 0, zChassis, '#1e293b', '#1e293b', 'none');
      // Main yellow bus body
      drawBoxFaces(bx, by, bw, bd, zChassis, zBody, '#eab308', '#f8fafc', 'body');
      // White roof & AC unit
      drawBoxFaces(bx + 0.25, by + 0.35, bw - 0.5, bd - 0.7, zBody, zRoof, '#e2e8f0', '#f8fafc', 'none');
      drawBoxFaces(bx + 0.9, by + 2.2, bw - 1.8, 2.2, zRoof, zRoof + 0.38, '#cbd5e1', '#f1f5f9', 'none');
    };

    const draw3DScene = () => {
      const ordered = buildSortedRenderables();
      const fx = Math.sin(camRef.current.yaw);
      const fy = Math.cos(camRef.current.yaw);
      const hitRegions: HitRegion[] = [];

      type PropEntry =
        | { kind: 'tree'; depth: number; tree: (typeof TREE_CLUSTERS)[number] }
        | { kind: 'bus'; depth: number; bx: number; by: number };

      const propEntries: PropEntry[] = [];
      TREE_CLUSTERS.forEach((tr) => {
        const d = project(tr[0], tr[1], 4).depth;
        propEntries.push({ kind: 'tree', depth: d, tree: tr });
      });

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const bx = -82 + c * 9.5 + 1.45;
          const by = r === 0 ? -63.0 : -46.8;
          const d = project(bx + 1.9, by + 2.9, 1.8).depth;
          propEntries.push({ kind: 'bus', depth: d, bx, by });
        }
      }
      propEntries.sort((a, b) => a.depth - b.depth);

      // Keep topological building order intact while interleaving trees & 3D buses by depth
      let bIdx = 0;
      let pIdx = 0;

      while (bIdx < ordered.length || pIdx < propEntries.length) {
        const nextBDepth =
          bIdx < ordered.length
            ? project(
                (ordered[bIdx].x0 + ordered[bIdx].x1) * 0.5,
                (ordered[bIdx].y0 + ordered[bIdx].y1) * 0.5,
                (ordered[bIdx].part.z0 + ordered[bIdx].part.z1) * 0.5
              ).depth
            : Infinity;
        const nextPDepth = pIdx < propEntries.length ? propEntries[pIdx].depth : Infinity;

        if (nextPDepth <= nextBDepth) {
          const prop = propEntries[pIdx];
          if (prop.kind === 'tree') {
            const [tx, ty, tr, kind] = prop.tree;
            drawTree3D(tx, ty, tr, kind);
          } else {
            drawBus3D(prop.bx, prop.by, fx, fy);
          }
          pIdx++;
        } else {
          const { building, part } = ordered[bIdx];
          const edgeStroke = 'rgba(15, 23, 42, 0.45)';
          const edgeW = 0.8;

          if (part.type === 'box') {
            drawBoxBuilding(part, building, false, edgeStroke, edgeW, fx, fy, hitRegions);
          } else {
            drawPolyBuilding(part, building, false, edgeStroke, edgeW, fx, fy, hitRegions);
          }
          bIdx++;
        }
      }

      simRef.current.hitPolys = hitRegions.reverse();

      BUILDINGS.forEach((b) => {
        const p = project(b.labelPos.x, b.labelPos.y, b.labelPos.z + 2.5);
        ctx.save();
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(b.shortName).width;
        const bw = tw + 14;
        const bh = 20;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(p.x - bw / 2, p.y - bh / 2, bw, bh, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.shortName, p.x, p.y);
        ctx.restore();
      });
    };

    let dragMode: 'pan' | 'orbit' | null = null;
    let lastX = 0;
    let lastY = 0;

    const handleContextMenu = (e: MouseEvent) => e.preventDefault();

    const handleMouseDown = (e: MouseEvent) => {
      camRef.current.animTarget = null;
      lastX = e.clientX;
      lastY = e.clientY;
      dragMode = e.button === 2 || e.shiftKey ? 'orbit' : 'pan';
      setCursorMode('grabbing');
    };

    const handleMouseMove = (e: MouseEvent) => {
      const cam = camRef.current;
      if (!dragMode) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (dragMode === 'pan') {
        const cosY = Math.cos(cam.yaw);
        const sinY = Math.sin(cam.yaw);
        const sinP = Math.max(0.25, Math.sin(cam.pitch));
        const wx = dx / cam.zoom;
        const wy = -dy / (cam.zoom * sinP);
        cam.targetX = Math.max(-360, Math.min(360, cam.targetX - (wx * cosY + wy * sinY)));
        cam.targetY = Math.max(-280, Math.min(280, cam.targetY - (-wx * sinY + wy * cosY)));
      } else {
        cam.yaw += dx * 0.007;
        cam.pitch = Math.max(
          (20 * Math.PI) / 180,
          Math.min((90 * Math.PI) / 180, cam.pitch + dy * 0.006)
        );
        callbacksRef.current.onPitchChange(Math.round((cam.pitch * 180) / Math.PI));
      }
    };

    const handleMouseUp = () => {
      if (!dragMode) return;
      dragMode = null;
      setCursorMode('grab');
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      camRef.current.animTarget = null;
      camRef.current.zoom = Math.max(
        0.5,
        Math.min(3.8, camRef.current.zoom * (e.deltaY < 0 ? 1.1 : 0.91))
      );
    };

    let touchActive = false;
    let touchLastX = 0;
    let touchLastY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        camRef.current.animTarget = null;
        touchActive = true;
        touchLastX = e.touches[0].clientX;
        touchLastY = e.touches[0].clientY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchActive || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - touchLastX;
      const dy = t.clientY - touchLastY;
      touchLastX = t.clientX;
      touchLastY = t.clientY;
      const cam = camRef.current;
      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const sinP = Math.max(0.25, Math.sin(cam.pitch));
      const wx = dx / cam.zoom;
      const wy = -dy / (cam.zoom * sinP);
      cam.targetX = Math.max(-360, Math.min(360, cam.targetX - (wx * cosY + wy * sinY)));
      cam.targetY = Math.max(-280, Math.min(280, cam.targetY - (-wx * sinY + wy * cosY)));
    };

    const handleTouchEnd = () => {
      touchActive = false;
    };

    canvas.addEventListener('contextmenu', handleContextMenu);
    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: true });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: true });

    let rafId = 0;
    let lastTs = performance.now();
    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      simRef.current.time += dt;

      const activeRoute = routeRef.current;
      if (
        !prefersReducedMotion &&
        activeRoute &&
        activeRoute.nodes.length > 1 &&
        simRef.current.isWalkPlaying
      ) {
        simRef.current.walkAnimT = (simRef.current.walkAnimT + dt * 0.22) % 1;
      }

      const cam = camRef.current;
      if (cam.animTarget) {
        const t = cam.animTarget;
        const lerp = Math.min(1, dt * 6.5);
        cam.targetX += (t.x - cam.targetX) * lerp;
        cam.targetY += (t.y - cam.targetY) * lerp;
        cam.zoom += (t.zoom - cam.zoom) * lerp;
        if (
          Math.abs(t.x - cam.targetX) < 0.4 &&
          Math.abs(t.y - cam.targetY) < 0.4 &&
          Math.abs(t.zoom - cam.zoom) < 0.01
        ) {
          cam.animTarget = null;
        }
      }

      const grad = ctx.createLinearGradient(0, 0, 0, window.innerHeight);
      grad.addColorStop(0, '#789b96');
      grad.addColorStop(0.28, '#4e755b');
      grad.addColorStop(1, '#2c4e33');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

      draw2DFloor();
      drawOptimalRoute();
      draw3DScene();

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      canvas.removeEventListener('contextmenu', handleContextMenu);
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="RSET 2.5D Interactive Campus Map"
      className={`fixed inset-0 block h-full w-full ${
        cursorMode === 'grabbing' ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    />
  );
};
