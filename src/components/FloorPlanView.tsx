import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Compass,
  FastForward,
  Footprints,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import {
  FloorPlanData,
  FloorRoomBox,
  FloorSkybridge,
  FloorStaircase,
  IndoorPathSegment,
} from '../data/floorPlans';

interface FloorPlanViewProps {
  plan: FloorPlanData;
  indoorSegments: IndoorPathSegment[];
  pdrPos: { x: number; y: number; headingDeg: number };
  targetRoomId?: string;
  targetFloor?: number | null;
  visibilityReason: 'source-floor' | 'near-destination' | 'indoor-route' | 'hidden';
  currentInstruction: string;
  stepsTaken: number;
  remainingMeters: number;
  pdrAutoWalk: boolean;
  atStaircase: FloorStaircase | null;
  atSkybridge: FloorSkybridge | null;
  floorOptions?: { floor: number; label: string }[];
  onSwitchFloor?: (floor: number) => void;
  onClimbUp: () => void;
  onClimbDown: () => void;
  onCrossSkybridge: (sky: FloorSkybridge) => void;
  onToggleAutoWalk: () => void;
  onPdrStep: () => void;
  onTurnHeading: (deltaDeg: number) => void;
  onSelectRoom?: (room: FloorRoomBox) => void;
  onMinimizeTo3D: () => void;
  arrived?: boolean;
  destinationLabel?: string;
  isFastWalk?: boolean;
  onToggleFastWalk?: () => void;
}

const ROOM_COLORS: Record<string, { fill: string; stroke: string; text: string; badge: string }> = {
  lecture: {
    fill: 'rgba(14, 165, 233, 0.14)',
    stroke: '#38bdf8',
    text: '#e0f2fe',
    badge: '#0284c7',
  },
  auditorium: {
    fill: 'rgba(168, 85, 247, 0.16)',
    stroke: '#c084fc',
    text: '#f3e8ff',
    badge: '#9333ea',
  },
  lab: {
    fill: 'rgba(16, 185, 129, 0.13)',
    stroke: '#34d399',
    text: '#d1fae5',
    badge: '#059669',
  },
  hall: {
    fill: 'rgba(245, 158, 11, 0.14)',
    stroke: '#fbbf24',
    text: '#fef3c7',
    badge: '#d97706',
  },
  staff: {
    fill: 'rgba(100, 116, 139, 0.22)',
    stroke: '#94a3b8',
    text: '#f1f5f9',
    badge: '#475569',
  },
  admin: {
    fill: 'rgba(244, 63, 94, 0.13)',
    stroke: '#fb7185',
    text: '#ffe4e6',
    badge: '#e11d48',
  },
  amenity: {
    fill: 'rgba(20, 184, 166, 0.14)',
    stroke: '#2dd4bf',
    text: '#ccfbf1',
    badge: '#0d9488',
  },
  courtyard: {
    fill: 'rgba(34, 197, 94, 0.09)',
    stroke: 'rgba(74, 222, 128, 0.45)',
    text: '#86efac',
    badge: '#16a34a',
  },
};

const MAIN_BLUEPRINT_PRELOAD = [
  '/assets/aistudio/1_f61e464d.png',
  '/assets/aistudio/2_8d5b0710.png',
  '/assets/aistudio/3_eb2aa859.png',
];

function drawOctagonPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  chamferFrac = 0.24
) {
  const c = Math.min(w, h) * chamferFrac;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

export const FloorPlanView: React.FC<FloorPlanViewProps> = ({
  plan,
  indoorSegments,
  pdrPos,
  targetRoomId,
  targetFloor,
  visibilityReason,
  currentInstruction,
  stepsTaken,
  remainingMeters,
  pdrAutoWalk,
  atStaircase,
  atSkybridge,
  floorOptions,
  onSwitchFloor,
  onClimbUp,
  onClimbDown,
  onCrossSkybridge,
  onToggleAutoWalk,
  onPdrStep,
  onTurnHeading,
  onSelectRoom,
  onMinimizeTo3D,
  arrived = false,
  destinationLabel,
  isFastWalk = false,
  onToggleFastWalk,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const blueprintCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [imgLoadTick, setImgLoadTick] = useState(0);

  const transformRef = useRef({ originX: 0, originY: 0, scale: 1 });
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; lastX: number; lastY: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    setPanOffset({ x: 0, y: 0 });
  }, [plan.buildingId, plan.floor]);

  useEffect(() => {
    const urls = [...MAIN_BLUEPRINT_PRELOAD];
    if (plan.blueprintImageSrc && !urls.includes(plan.blueprintImageSrc)) {
      urls.push(plan.blueprintImageSrc);
    }
    urls.forEach((src) => {
      if (blueprintCacheRef.current.has(src)) return;
      const img = new Image();
      img.onload = () => setImgLoadTick((t) => t + 1);
      img.src = src;
      blueprintCacheRef.current.set(src, img);
    });
  }, [plan.blueprintImageSrc]);

  const drawStateRef = useRef({
    atSkybridge,
    atStaircase,
    hoveredRoomId,
    imgLoadTick,
    indoorSegments,
    panOffset,
    pdrPos,
    plan,
    targetRoomId,
    zoom,
  });
  drawStateRef.current = {
    atSkybridge,
    atStaircase,
    hoveredRoomId,
    imgLoadTick,
    indoorSegments,
    panOffset,
    pdrPos,
    plan,
    targetRoomId,
    zoom,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (ts: number) => {
      const {
        atSkybridge,
        atStaircase,
        hoveredRoomId,
        indoorSegments,
        panOffset,
        pdrPos,
        plan,
        targetRoomId,
        zoom,
      } = drawStateRef.current;

      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      if (w < 10 || h < 10) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const targetW = Math.floor(w * dpr);
      const targetH = Math.floor(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bpImg = plan.blueprintImageSrc
        ? blueprintCacheRef.current.get(plan.blueprintImageSrc)
        : undefined;
      const hasBlueprintImage = Boolean(bpImg && bpImg.complete && bpImg.naturalWidth > 0);
      const isNeonBlueprint = Boolean(plan.useBlueprintStyle);

      // Architectural Blueprint Slate Field
      ctx.fillStyle = isNeonBlueprint ? '#06101c' : '#09111f';
      ctx.fillRect(0, 0, w, h);

      const pad = hasBlueprintImage ? 14 : 36;
      const baseScale = Math.min((w - pad * 2) / plan.widthM, (h - pad * 2) / plan.heightM);
      const scale = Math.max(2, baseScale * zoom);
      const originX = (w - plan.widthM * scale) / 2 + panOffset.x;
      const originY = (h - plan.heightM * scale) / 2 + panOffset.y;
      transformRef.current = { originX, originY, scale };

      const toPx = (mx: number, my: number) => ({
        x: originX + mx * scale,
        y: originY + my * scale,
      });

      const tl = toPx(0, 0);
      const bw = plan.widthM * scale;
      const bh = plan.heightM * scale;

      if (hasBlueprintImage && bpImg) {
        // Render the user's exact 2D architectural blueprint image
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bpImg, tl.x, tl.y, bw, bh);
        ctx.restore();

        // Subtle interactive highlights ONLY for target / hovered rooms (keeps image crisp)
        plan.rooms.forEach((r) => {
          if (r.kind === 'courtyard') return;
          const isTarget = Boolean(targetRoomId && r.roomId === targetRoomId);
          const isHovered = hoveredRoomId === r.id;
          if (!isTarget && !isHovered) return;

          const p = toPx(r.x, r.y);
          const rw = r.w * scale;
          const rh = r.h * scale;
          ctx.save();
          ctx.fillStyle = isTarget
            ? 'rgba(251, 191, 36, 0.24)'
            : 'rgba(56, 189, 248, 0.16)';
          ctx.strokeStyle = isTarget ? '#fbbf24' : '#7dd3fc';
          ctx.lineWidth = isTarget ? 2.8 : 2;
          if (isTarget) {
            ctx.shadowColor = 'rgba(251, 191, 36, 0.65)';
            ctx.shadowBlur = 12;
          }
          ctx.fillRect(p.x, p.y, rw, rh);
          ctx.strokeRect(p.x, p.y, rw, rh);
          ctx.restore();
        });

        // Subtle highlight around staircase when pedestrian is near it
        plan.stairs.forEach((st) => {
          if (atStaircase?.id !== st.id) return;
          const p = toPx(st.x, st.y);
          ctx.save();
          ctx.strokeStyle = '#fde047';
          ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
          ctx.lineWidth = 2.4;
          ctx.shadowColor = 'rgba(250, 204, 21, 0.7)';
          ctx.shadowBlur = 10;
          ctx.fillRect(p.x, p.y, st.w * scale, st.h * scale);
          ctx.strokeRect(p.x, p.y, st.w * scale, st.h * scale);
          ctx.restore();
        });

        // Subtle highlight on Skywalk portal when active
        plan.skybridges.forEach((sky) => {
          if (atSkybridge?.id !== sky.id) return;
          const p = toPx(sky.x, sky.y);
          ctx.save();
          ctx.strokeStyle = '#818cf8';
          ctx.fillStyle = 'rgba(129, 140, 248, 0.25)';
          ctx.lineWidth = 2.4;
          ctx.fillRect(p.x, p.y, sky.w * scale, sky.h * scale);
          ctx.strokeRect(p.x, p.y, sky.w * scale, sky.h * scale);
          ctx.restore();
        });
      } else {
        // Drafting fine grid (2m) and major grid (10m)
        for (let gx = 0; gx <= plan.widthM; gx += 2) {
          const isMajor = gx % 10 === 0;
          const p1 = toPx(gx, 0);
          const p2 = toPx(gx, plan.heightM);
          ctx.strokeStyle = isNeonBlueprint
            ? isMajor
              ? 'rgba(56, 189, 248, 0.09)'
              : 'rgba(56, 189, 248, 0.035)'
            : isMajor
              ? 'rgba(148, 163, 184, 0.14)'
              : 'rgba(148, 163, 184, 0.05)';
          ctx.lineWidth = isMajor ? 1 : 0.7;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        for (let gy = 0; gy <= plan.heightM; gy += 2) {
          const isMajor = gy % 10 === 0;
          const p1 = toPx(0, gy);
          const p2 = toPx(plan.widthM, gy);
          ctx.strokeStyle = isNeonBlueprint
            ? isMajor
              ? 'rgba(56, 189, 248, 0.09)'
              : 'rgba(56, 189, 248, 0.035)'
            : isMajor
              ? 'rgba(148, 163, 184, 0.14)'
              : 'rgba(148, 163, 184, 0.05)';
          ctx.lineWidth = isMajor ? 1 : 0.7;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }

        if (!isNeonBlueprint) {
          // Building structural slab & double-wall architectural shell
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          ctx.shadowBlur = 24;
          ctx.fillStyle = '#0f1a2d';
          ctx.fillRect(tl.x, tl.y, bw, bh);
          ctx.restore();

          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 4;
          ctx.strokeRect(tl.x, tl.y, bw, bh);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(tl.x + 3, tl.y + 3, Math.max(2, bw - 6), Math.max(2, bh - 6));
        } else {
          // Main Building Ground Floor blueprint title block & North arrow matching 1F/2F/3F
          ctx.save();
          ctx.fillStyle = '#f8fafc';
          ctx.font = `700 ${Math.max(13, Math.round(scale * 1.9))}px "Outfit", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('Ground Floor', tl.x + scale * 2.2, tl.y + scale * 1.6);
          ctx.fillStyle = '#94a3b8';
          ctx.font = `500 ${Math.max(10, Math.round(scale * 1.15))}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText('Main Building', tl.x + scale * 2.2, tl.y + scale * 4.0);
          ctx.restore();
        }

        // Corridors
        plan.corridors.forEach((c) => {
          const p = toPx(c.x, c.y);
          const cw = c.w * scale;
          const ch = c.h * scale;
          ctx.fillStyle = isNeonBlueprint ? 'rgba(14, 30, 52, 0.72)' : '#18263d';
          ctx.fillRect(p.x, p.y, cw, ch);
          ctx.strokeStyle = isNeonBlueprint ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(p.x, p.y, cw, ch);
        });

        // Rooms, Lecture Halls, Courtyards, and KE Auditorium
        plan.rooms.forEach((r) => {
          const p = toPx(r.x, r.y);
          const rw = r.w * scale;
          const rh = r.h * scale;
          const isTarget = Boolean(targetRoomId && r.roomId === targetRoomId);
          const isHovered = hoveredRoomId === r.id;
          const neonColors: Record<string, { fill: string; stroke: string; text: string }> = {
            lecture: { fill: 'rgba(22, 163, 74, 0.16)', stroke: '#4ade80', text: '#dcfce7' },
            lab: { fill: 'rgba(220, 38, 38, 0.16)', stroke: '#f87171', text: '#fee2e2' },
            hall: { fill: 'rgba(220, 38, 38, 0.16)', stroke: '#fb7185', text: '#ffe4e6' },
            admin: { fill: 'rgba(220, 38, 38, 0.18)', stroke: '#f87171', text: '#fee2e2' },
            staff: { fill: 'rgba(37, 99, 235, 0.18)', stroke: '#60a5fa', text: '#dbeafe' },
            amenity: { fill: 'rgba(56, 189, 248, 0.11)', stroke: '#7dd3fc', text: '#e0f2fe' },
            courtyard: { fill: 'rgba(8, 22, 42, 0.78)', stroke: '#38bdf8', text: '#bae6fd' },
            auditorium: { fill: 'rgba(168, 85, 247, 0.16)', stroke: '#c084fc', text: '#f3e8ff' },
          };
          const style = (isNeonBlueprint ? neonColors[r.kind] : ROOM_COLORS[r.kind]) ?? ROOM_COLORS.lecture;

          if (isNeonBlueprint && r.kind === 'courtyard') {
            ctx.save();
            drawOctagonPath(ctx, p.x, p.y, rw, rh, r.id === 'cy_main' ? 0.12 : 0.28);
            ctx.fillStyle = style.fill;
            ctx.fill();
            ctx.strokeStyle = style.stroke;
            ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
            ctx.shadowBlur = 10;
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.save();
            ctx.fillStyle = isTarget
              ? 'rgba(245, 158, 11, 0.26)'
              : isHovered && r.kind !== 'courtyard'
                ? 'rgba(56, 189, 248, 0.24)'
                : style.fill;
            ctx.strokeStyle = isTarget ? '#fbbf24' : isHovered ? '#7dd3fc' : style.stroke;
            ctx.lineWidth = isTarget ? 2.6 : isHovered ? 2 : 1.5;
            if (isNeonBlueprint) {
              ctx.shadowColor = isTarget ? 'rgba(251, 191, 36, 0.5)' : style.stroke;
              ctx.shadowBlur = 7;
            }
            ctx.fillRect(p.x, p.y, rw, rh);
            ctx.strokeRect(p.x, p.y, rw, rh);
            ctx.restore();
          }

          // Special architectural artwork for non-neon procedural courtyards
          if (!isNeonBlueprint && r.kind === 'courtyard') {
            const cx = p.x + rw / 2;
            const cy = p.y + rh / 2;
            if (r.id === 'cy_w') {
              const rad = Math.min(rw, rh) * 0.34;
              ctx.save();
              ctx.beginPath();
              for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI) / 4 + Math.PI / 8;
                const px = cx + Math.cos(a) * rad;
                const py = cy + Math.sin(a) * rad;
                if (k === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
              ctx.fill();
              ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
              ctx.lineWidth = 1.3;
              ctx.stroke();
              ctx.restore();
            } else {
              ctx.save();
              ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
              ctx.setLineDash([4, 4]);
              ctx.strokeRect(p.x + 6, p.y + 6, Math.max(4, rw - 12), Math.max(4, rh - 12));
              ctx.restore();
            }
          }

          // Special architectural artwork: KE Auditorium stage + tiered curved seating
          if (r.kind === 'auditorium') {
            ctx.save();
            const stageW = rw * 0.22;
            ctx.fillStyle = 'rgba(192, 132, 252, 0.22)';
            ctx.strokeStyle = 'rgba(216, 180, 254, 0.7)';
            ctx.lineWidth = 1.4;
            ctx.fillRect(p.x + rw - stageW - 6, p.y + rh * 0.16, stageW, rh * 0.68);
            ctx.strokeRect(p.x + rw - stageW - 6, p.y + rh * 0.16, stageW, rh * 0.68);

            ctx.fillStyle = '#e9d5ff';
            ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('STAGE', p.x + rw - stageW / 2 - 6, p.y + rh / 2);

            const tierCount = 6;
            const arcOriginX = p.x + rw - stageW - 8;
            const arcOriginY = p.y + rh / 2;
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
            ctx.lineWidth = 1.2;
            for (let t = 1; t <= tierCount; t++) {
              const rArc = (rw * 0.56 * t) / tierCount;
              ctx.beginPath();
              ctx.arc(arcOriginX, arcOriginY, rArc, Math.PI * 0.68, Math.PI * 1.32);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Architectural door swing into corridor
          if (r.doorSide) {
            const swingR = Math.min(10, Math.max(5, scale * 1.05));
            ctx.save();
            ctx.strokeStyle = isTarget ? '#fbbf24' : '#cbd5e1';
            ctx.lineWidth = 1.3;
            let dx = p.x + rw / 2;
            let dy = p.y + rh;
            if (r.doorSide === 'S') {
              dx = p.x + rw / 2 - swingR / 2;
              dy = p.y + rh;
              ctx.fillStyle = isNeonBlueprint ? '#06101c' : '#18263d';
              ctx.fillRect(dx, dy - 1.5, swingR, 3);
              ctx.beginPath();
              ctx.moveTo(dx, dy);
              ctx.lineTo(dx, dy + swingR);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(dx, dy, swingR, 0, Math.PI / 2);
              ctx.stroke();
            } else if (r.doorSide === 'N') {
              dx = p.x + rw / 2 - swingR / 2;
              dy = p.y;
              ctx.fillStyle = isNeonBlueprint ? '#06101c' : '#18263d';
              ctx.fillRect(dx, dy - 1.5, swingR, 3);
              ctx.beginPath();
              ctx.moveTo(dx, dy);
              ctx.lineTo(dx, dy - swingR);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(dx, dy, swingR, -Math.PI / 2, 0);
              ctx.stroke();
            } else if (r.doorSide === 'E') {
              dx = p.x + rw;
              dy = p.y + rh / 2 - swingR / 2;
              ctx.fillStyle = isNeonBlueprint ? '#06101c' : '#18263d';
              ctx.fillRect(dx - 1.5, dy, 3, swingR);
              ctx.beginPath();
              ctx.moveTo(dx, dy);
              ctx.lineTo(dx + swingR, dy);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(dx, dy, swingR, 0, Math.PI / 2);
              ctx.stroke();
            } else if (r.doorSide === 'W') {
              dx = p.x;
              dy = p.y + rh / 2 - swingR / 2;
              ctx.fillStyle = isNeonBlueprint ? '#06101c' : '#18263d';
              ctx.fillRect(dx - 1.5, dy, 3, swingR);
              ctx.beginPath();
              ctx.moveTo(dx, dy);
              ctx.lineTo(dx - swingR, dy);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(dx, dy, swingR, Math.PI / 2, Math.PI);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Room typography
          ctx.save();
          ctx.fillStyle = isTarget ? '#fef3c7' : style.text;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const labelX = r.kind === 'auditorium' ? p.x + rw * 0.38 : p.x + rw / 2;
          const labelY = p.y + rh / 2;
          const maxLabelW = r.kind === 'auditorium' ? rw * 0.62 : rw - 8;
          const fontSize = Math.max(9, Math.min(13, maxLabelW / Math.max(5.5, r.label.length * 0.68)));
          ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;

          if (r.sublabel && rh > 34) {
            ctx.fillText(r.label, labelX, labelY - 6.5, maxLabelW);
            ctx.font = `500 ${Math.max(8, fontSize - 2)}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
            ctx.fillText(r.sublabel, labelX, labelY + 7.5, maxLabelW);
          } else {
            ctx.fillText(r.label, labelX, labelY, maxLabelW);
          }
          ctx.restore();
        });

        // Staircases with architectural step risers and directional up/down cues
        plan.stairs.forEach((st) => {
          const p = toPx(st.x, st.y);
          const sw = st.w * scale;
          const sh = st.h * scale;
          const isNearStair = atStaircase?.id === st.id;

          ctx.fillStyle = isNearStair ? 'rgba(245, 158, 11, 0.34)' : 'rgba(245, 158, 11, 0.18)';
          ctx.strokeStyle = isNearStair ? '#fde047' : '#fbbf24';
          ctx.lineWidth = isNearStair ? 2.4 : 1.5;
          ctx.fillRect(p.x, p.y, sw, sh);
          ctx.strokeRect(p.x, p.y, sw, sh);

          ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
          ctx.lineWidth = 1;
          const treadCount = 6;
          for (let i = 1; i < treadCount; i++) {
            const sy = p.y + (sh * i) / treadCount;
            ctx.beginPath();
            ctx.moveTo(p.x + 2, sy);
            ctx.lineTo(p.x + sw - 2, sy);
            ctx.stroke();
          }

          ctx.strokeStyle = 'rgba(254, 243, 199, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(p.x + sw / 2, p.y + 4);
          ctx.lineTo(p.x + sw / 2, p.y + sh - 4);
          ctx.stroke();

          ctx.font = `700 ${Math.max(8, Math.min(10.5, sw / 5.5))}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const arrows = `${st.hasUp ? '↑' : ''}${st.hasDown ? '↓' : ''}`;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          ctx.fillRect(p.x + 3, p.y + sh / 2 - 7.5, sw - 6, 15);
          ctx.fillStyle = '#fde68a';
          ctx.fillText(`${st.label.replace(' Stairs', '')} ${arrows}`, p.x + sw / 2, p.y + sh / 2, sw - 8);
        });

        // Ground-floor Exits / Entrances
        plan.exits.forEach((ex) => {
          const p = toPx(ex.x, ex.y);
          const ew = ex.w * scale;
          const eh = ex.h * scale;
          ctx.fillStyle = 'rgba(34, 197, 94, 0.24)';
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.8;
          ctx.fillRect(p.x, p.y, ew, eh);
          ctx.strokeRect(p.x, p.y, ew, eh);

          ctx.fillStyle = '#dcfce7';
          ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ex.label, p.x + ew / 2, p.y + eh / 2, Math.max(ew + 8, 56));
        });

        // 2nd-Floor Skywalk Portals
        plan.skybridges.forEach((sky) => {
          const p = toPx(sky.x, sky.y);
          const sw = sky.w * scale;
          const sh = sky.h * scale;
          ctx.fillStyle = 'rgba(129, 140, 248, 0.28)';
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 2;
          ctx.fillRect(p.x, p.y, sw, sh);
          ctx.strokeRect(p.x, p.y, sw, sh);

          ctx.fillStyle = '#e0e7ff';
          ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sky.label, p.x + sw / 2, p.y + sh / 2, Math.max(sw + 18, 82));
        });
      }

      // Planned indoor PDR route on this floor
      const activeSegs = indoorSegments.filter(
        (s) => s.buildingId === plan.buildingId && s.floor === plan.floor
      );
      activeSegs.forEach((seg) => {
        if (seg.pts.length < 2) return;
        ctx.save();
        ctx.beginPath();
        seg.pts.forEach(([mx, my], idx) => {
          const pt = toPx(mx, my);
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -(ts / 45) % 14;
        ctx.stroke();
        ctx.restore();
      });

      // Live PDR Pedestrian Marker & Heading Cone
      const userPx = toPx(pdrPos.x, pdrPos.y);
      const rad = ((pdrPos.headingDeg - 90) * Math.PI) / 180;
      const coneLen = 34;
      ctx.save();
      ctx.translate(userPx.x, userPx.y);
      ctx.rotate(rad);

      const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, coneLen);
      coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
      coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneLen, -0.45, 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(4, -4.5);
      ctx.lineTo(4, 4.5);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      // Architectural Scale Bar (Bottom-Left)
      const scaleMeters = 10;
      const barPx = scaleMeters * scale;
      if (barPx >= 28 && barPx <= w * 0.35) {
        const bx = 20;
        const by = h - 18;
        ctx.save();
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, by - 5);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + barPx, by);
        ctx.lineTo(bx + barPx, by - 5);
        ctx.stroke();
        ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('0', bx, by - 9);
        ctx.textAlign = 'right';
        ctx.fillText(`${scaleMeters} m`, bx + barPx, by - 9);
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const hitTestPlan = (clientX: number, clientY: number) => {
    const container = containerRef.current;
    if (!container) return { room: null as FloorRoomBox | null, stair: null as FloorStaircase | null };
    const rect = container.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const { originX, originY, scale } = transformRef.current;
    const mx = (px - originX) / scale;
    const my = (py - originY) / scale;

    const stair =
      plan.stairs.find((s) => mx >= s.x && mx <= s.x + s.w && my >= s.y && my <= s.y + s.h) ?? null;
    const room =
      plan.rooms.find(
        (r) => r.kind !== 'courtyard' && mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h
      ) ?? null;
    return { room, stair };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      if (Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 6) {
        dragRef.current.moved = true;
      }
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      setPanOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      return;
    }

    if (e.pointerType === 'mouse') {
      const { room } = hitTestPlan(e.clientX, e.clientY);
      setHoveredRoomId(room?.id ?? null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasClick = dragRef.current.active && !dragRef.current.moved;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!wasClick) return;

    const { room, stair } = hitTestPlan(e.clientX, e.clientY);
    if (stair) {
      if (typeof targetFloor === 'number' && targetFloor < plan.floor && stair.hasDown) {
        onClimbDown();
      } else if (stair.hasUp) {
        onClimbUp();
      } else if (stair.hasDown) {
        onClimbDown();
      }
      return;
    }
    if (room && onSelectRoom) {
      onSelectRoom(room);
    }
  };

  const reasonLabel =
    visibilityReason === 'source-floor'
      ? 'Source Floor Active'
      : visibilityReason === 'near-destination'
        ? 'Arriving Near Destination'
        : 'Indoor Skywalk Route';

  const hoveredRoom = hoveredRoomId
    ? plan.rooms.find((r) => r.id === hoveredRoomId) ?? null
    : null;

  return (
    <section
      aria-label={`${plan.buildingName} ${plan.floorLabel} 2D Floor Plan`}
      className="fixed inset-2 sm:inset-4 z-30 isolate flex flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950 shadow-2xl"
    >
      {/* Header Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 sm:px-4 sm:py-2.5 bg-slate-900">
        <div className="min-w-0 flex flex-col">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-50 truncate">
            <span className="font-display">{plan.buildingName}</span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span className="text-sky-400">{plan.floorLabel}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
            <span>{reasonLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate text-slate-300">{currentInstruction}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {floorOptions && floorOptions.length > 1 && onSwitchFloor && (
            <div
              role="group"
              aria-label="Switch building floor"
              className="flex items-center gap-0.5 rounded-lg border border-white/12 bg-slate-950/90 p-0.5 mr-1"
            >
              {floorOptions.map((opt) => {
                const active = opt.floor === plan.floor;
                return (
                  <button
                    key={opt.floor}
                    type="button"
                    onClick={() => onSwitchFloor(opt.floor)}
                    className={`h-7 px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-sky-400 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {plan.skybridges.map((sky) => (
            <button
              key={sky.id}
              type="button"
              onClick={() => onCrossSkybridge(sky)}
              className={`flex h-8 items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                atSkybridge?.id === sky.id
                  ? 'border-indigo-400 bg-indigo-500/30 text-indigo-100'
                  : 'border-white/15 bg-slate-800/80 text-indigo-200 hover:border-indigo-400/70 hover:bg-indigo-500/20'
              }`}
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{sky.label}</span>
            </button>
          ))}

          {plan.stairs.some((s) => s.hasUp) && (
            <button
              type="button"
              onClick={onClimbUp}
              title="Climb staircase up 1 floor (U)"
              className={`flex h-8 items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                atStaircase?.hasUp
                  ? 'border-amber-400 bg-amber-400/25 text-amber-100'
                  : 'border-white/15 bg-slate-800/80 text-slate-200 hover:border-amber-400/60 hover:text-amber-200'
              }`}
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Climb Up</span>
            </button>
          )}

          {plan.stairs.some((s) => s.hasDown) && (
            <button
              type="button"
              onClick={onClimbDown}
              title="Climb staircase down 1 floor (J)"
              className={`flex h-8 items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                atStaircase?.hasDown
                  ? 'border-amber-400 bg-amber-400/25 text-amber-100'
                  : 'border-white/15 bg-slate-800/80 text-slate-200 hover:border-amber-400/60 hover:text-amber-200'
              }`}
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Climb Down</span>
            </button>
          )}

          <button
            type="button"
            onClick={onMinimizeTo3D}
            title="Close floor view and return to campus overview"
            aria-label="Back to overview"
            className="flex h-8 items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-white/15 bg-slate-800/90 px-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Overview</span>
          </button>
        </div>
      </div>

      {/* Interactive 2D Floor Plan Canvas */}
      <div
        ref={containerRef}
        onWheel={(e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.12 : 0.9;
          setZoom((z) => Math.max(0.7, Math.min(2.8, +(z * factor).toFixed(2))));
        }}
        className="relative flex-1 min-h-0 overflow-hidden touch-none select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
          onPointerLeave={() => {
            if (!dragRef.current.active) setHoveredRoomId(null);
          }}
          className={`absolute inset-0 block h-full w-full touch-none ${hoveredRoomId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
        />

        {/* Architectural Compass Rose (Top-Right) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-3 flex flex-col items-center gap-0.5 rounded-lg border border-white/10 bg-slate-900/90 px-2.5 py-1.5 text-[10px] font-mono-tabular text-slate-300"
        >
          <Compass
            className="h-4 w-4 text-sky-400 transition-transform duration-150"
            style={{ transform: `rotate(${pdrPos.headingDeg}deg)` }}
          />
          <span>{Math.round(pdrPos.headingDeg)}° N</span>
        </div>

        {/* Hovered Room Quick Action Hint */}
        {hoveredRoom && (
          <div className="pointer-events-none absolute bottom-10 left-4 flex items-center gap-2 rounded-lg border border-sky-400/40 bg-slate-950/92 px-3 py-1.5 text-xs text-slate-100 shadow-lg">
            <span className="font-semibold text-sky-300">{hoveredRoom.label}</span>
            {hoveredRoom.sublabel && (
              <span className="text-slate-400">{hoveredRoom.sublabel}</span>
            )}
            <span className="text-[11px] text-slate-400">· Click to navigate</span>
          </div>
        )}

        {/* Proximity Staircase Prompt */}
        {atStaircase && (
          <div className="absolute top-3 left-3 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-slate-900/95 px-3 py-2 text-xs text-amber-100 shadow-lg">
            <span className="font-semibold">At {atStaircase.label}</span>
            {atStaircase.hasUp && (
              <button
                type="button"
                onClick={onClimbUp}
                className="flex items-center gap-1 rounded-md bg-amber-400 px-2 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
              >
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
                <span>Go Up</span>
              </button>
            )}
            {atStaircase.hasDown && (
              <button
                type="button"
                onClick={onClimbDown}
                className="flex items-center gap-1 rounded-md bg-slate-800 border border-amber-400/50 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
                <span>Go Down</span>
              </button>
            )}
          </div>
        )}
        {/* Small Skip (Fast-Forward) corner button */}
        {onToggleFastWalk && !arrived && (
          <button
            type="button"
            onClick={onToggleFastWalk}
            aria-pressed={isFastWalk}
            aria-label={isFastWalk ? 'Stop fast walking' : 'Skip ahead faster'}
            title={isFastWalk ? 'Return to normal walking speed' : 'Move faster along the route'}
            className={`absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap ${
              isFastWalk
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/20 bg-slate-900/92 text-slate-100 hover:border-amber-400/70 hover:text-amber-200'
            }`}
          >
            <FastForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isFastWalk ? 'Fast' : 'Skip'}</span>
          </button>
        )}

        {/* Arrived Destination Overlay */}
        {arrived && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/65 px-4">
            <div
              role="alertdialog"
              aria-live="assertive"
              aria-label="Destination reached"
              className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-400/50 bg-slate-900 px-7 py-6 text-center shadow-2xl max-w-sm w-full"
            >
              <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-500/20 border border-emerald-400/50">
                <CheckCircle2 className="h-7 w-7 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Arrived</h2>
                <p className="mt-1 text-sm text-slate-300">
                  {destinationLabel
                    ? `You have reached ${destinationLabel}`
                    : 'You have reached your destination'}
                </p>
              </div>
              <button
                type="button"
                onClick={onMinimizeTo3D}
                className="mt-1 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Back to Overview</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom PDR Indoor Control & Legend Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-slate-900 px-3 py-2 sm:px-4 text-xs">
        <div className="flex items-center gap-3 text-slate-300 font-mono-tabular">
          <span>
            Steps <strong className="text-white">{stepsTaken}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>
            Left <strong className="text-sky-300">{remainingMeters} m</strong>
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-slate-400">Stride 0.72 m</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoWalk}
            className={`flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              pdrAutoWalk
                ? 'border-sky-400 bg-sky-500 text-slate-950'
                : 'border-white/15 bg-slate-800 text-slate-100 hover:border-sky-400/60'
            }`}
          >
            {pdrAutoWalk ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{pdrAutoWalk ? 'Pause PDR' : 'Walk PDR'}</span>
          </button>

          <button
            type="button"
            onClick={onPdrStep}
            title="Advance 1 PDR step (W or Up Arrow)"
            className="flex h-8 items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-white/15 bg-slate-800 px-2.5 text-xs font-semibold text-slate-100 hover:border-sky-400/60 cursor-pointer"
          >
            <Footprints className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>Step</span>
          </button>

          <button
            type="button"
            onClick={() => onTurnHeading(-30)}
            title="Turn PDR heading left 30° (A)"
            aria-label="Turn heading left"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:border-sky-400/60 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTurnHeading(30)}
            title="Turn PDR heading right 30° (D)"
            aria-label="Turn heading right"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:border-sky-400/60 cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <div className="w-px h-5 bg-white/10 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.2).toFixed(2)))}
            aria-label="Zoom in floor plan"
            title="Zoom in floor plan"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.2).toFixed(2)))}
            aria-label="Zoom out floor plan"
            title="Zoom out floor plan"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:text-white cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
