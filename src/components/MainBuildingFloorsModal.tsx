import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers,
  LocateFixed,
  Maximize2,
  Navigation,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FloorRoomBox, getBuildingFloorPlan } from '../data/floorPlans';
import { computePdrNavigationPlan, findNavEndpointById } from '../utils/pdrNavigator';

export interface MainFloorItem {
  floor: 0 | 1 | 2 | 3;
  shortLabel: string;
  title: string;
  highlights: string;
  imageSrc?: string;
}

export const MAIN_BUILDING_FLOORS: MainFloorItem[] = [
  {
    floor: 0,
    shortLabel: 'Ground Floor',
    title: 'Ground Floor',
    highlights: 'Central Library · Admin & Principal · CGPU · Physics & Chemistry Labs · First-Year LHs',
  },
  {
    floor: 1,
    shortLabel: '1st Floor',
    title: '1st Floor',
    highlights: 'LH-1 to LH-9 · Zuse Programming Lab · Heisenberg IoT Lab · Bohr & Database Labs',
    imageSrc: '/assets/aistudio/1_f61e464d.png',
  },
  {
    floor: 2,
    shortLabel: '2nd Floor',
    title: '2nd Floor',
    highlights: 'LH-10 to LH-18 · Robotics & Hardware Labs · Feynman Lab · Skywalk to PG Block',
    imageSrc: '/assets/aistudio/2_8d5b0710.png',
  },
  {
    floor: 3,
    shortLabel: '3rd Floor',
    title: '3rd Floor',
    highlights: 'LH-20 to LH-28 · Physics, Chemistry & Env. Science Labs · Basic Science Wing',
    imageSrc: '/assets/aistudio/3_eb2aa859.png',
  },
];

interface MainBuildingFloorsModalProps {
  initialSrcId?: string;
  initialDstId?: string;
  onClose: () => void;
  onNavigateFloor: (floor: number) => void;
  onStartNavigation: (srcId: string, dstId: string) => void;
}

function GroundFloorBlueprintSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 720"
      role="img"
      aria-label="Ground Floor Main Building 2D Blueprint"
      className={`w-full h-full select-none ${className}`}
    >
      <defs>
        <pattern id="gf-grid-minor" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="rgba(56,189,248,0.06)"
            strokeWidth="1"
          />
        </pattern>
        <pattern id="gf-grid-major" width="96" height="96" patternUnits="userSpaceOnUse">
          <rect width="96" height="96" fill="url(#gf-grid-minor)" />
          <path
            d="M 96 0 L 0 0 0 96"
            fill="none"
            stroke="rgba(56,189,248,0.12)"
            strokeWidth="1"
          />
        </pattern>
        <pattern id="gf-hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(148,163,184,0.22)" strokeWidth="1.5" />
        </pattern>
      </defs>

      {/* Blueprint Field */}
      <rect width="1024" height="720" fill="#06101c" />
      <rect width="1024" height="720" fill="url(#gf-grid-major)" />

      {/* Title Box Top-Left */}
      <path
        d="M 18 16 H 158 L 166 24 V 68 L 158 76 H 18 Z"
        fill="rgba(15,23,42,0.85)"
        stroke="#38bdf8"
        strokeWidth="1.5"
        strokeOpacity="0.6"
      />
      <text x="32" y="42" fill="#f8fafc" fontSize="21" fontWeight="700" fontFamily="Outfit, sans-serif">
        Ground Floor
      </text>
      <text x="32" y="62" fill="#94a3b8" fontSize="13" fontFamily="Plus Jakarta Sans, sans-serif">
        Main Building
      </text>

      {/* North Arrow Top-Right */}
      <g transform="translate(972, 42)">
        <text x="0" y="-12" textAnchor="middle" fill="#cbd5e1" fontSize="13" fontWeight="700">
          N
        </text>
        <polygon points="0,-6 12,18 0,12 -12,18" fill="#a5b4fc" stroke="#c7d2fe" strokeWidth="1" />
      </g>

      {/* Main Architectural Corridors / Structural Frame */}
      <g stroke="#38bdf8" strokeWidth="1.5" strokeOpacity="0.7" fill="rgba(15,34,58,0.55)">
        {/* Central Open Courtyard */}
        <polygon points="354,252 606,252 606,466 354,466" fill="rgba(6,16,28,0.9)" />
        {/* Top-Left Octagonal Courtyard */}
        <polygon points="236,136 312,136 336,160 336,214 312,238 236,238 212,214 212,160" fill="rgba(6,16,28,0.9)" />
        {/* Top-Right Octagonal Courtyard */}
        <polygon points="642,136 718,136 742,160 742,214 718,238 642,238 618,214 618,160" fill="rgba(6,16,28,0.9)" />
        {/* Bottom-Left Octagonal Courtyard */}
        <polygon points="236,486 312,486 336,510 336,564 312,588 236,588 212,564 212,510" fill="rgba(6,16,28,0.9)" />
        {/* Bottom-Right Main Entrance Lobby */}
        <polygon points="642,486 718,486 742,510 742,564 718,588 642,588 618,564 618,510" fill="rgba(14,116,144,0.22)" />
      </g>

      {/* Courtyard Labels */}
      <g textAnchor="middle" fill="#cbd5e1" fontSize="12" fontWeight="500" fontFamily="Plus Jakarta Sans, sans-serif">
        <text x="480" y="355" fontSize="14" fill="#e2e8f0">
          CENTRAL COURTYARD
        </text>
        <text x="480" y="374" fontSize="11" fill="#64748b">
          Open Sky Atrium
        </text>
        <text x="274" y="185">OCTAGONAL</text>
        <text x="274" y="201">COURTYARD</text>
        <text x="680" y="185">OPEN</text>
        <text x="680" y="201">COURTYARD</text>
        <text x="274" y="535">OPEN</text>
        <text x="274" y="551">COURTYARD</text>
        <text x="680" y="533" fill="#7dd3fc" fontWeight="700">MAIN LOBBY</text>
        <text x="680" y="550" fontSize="11" fill="#94a3b8">&amp; RECEPTION</text>
      </g>

      {/* Passage Labels */}
      <g textAnchor="middle" fill="#94a3b8" fontSize="10" letterSpacing="1.5">
        <text x="480" y="242">PASSAGE</text>
        <text x="480" y="484">PASSAGE</text>
        <text x="341" y="362" transform="rotate(-90 341 362)">PASSAGE</text>
        <text x="619" y="362" transform="rotate(-90 619 362)">PASSAGE</text>
      </g>

      {/* Top Row Rooms: Library + Lecture Halls + Admin */}
      {/* LH-M05 / Reading Hall (Top Left) */}
      <rect x="156" y="50" width="96" height="82" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="204" y="86" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M05</text>
      <text x="204" y="102" textAnchor="middle" fill="#bbf7d0" fontSize="10">First Year UG</text>

      {/* Digital Knowledge Center */}
      <rect x="256" y="24" width="84" height="108" fill="url(#gf-hatch)" stroke="#64748b" strokeWidth="1.5" />
      <text x="298" y="68" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="600">DIGITAL</text>
      <text x="298" y="84" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="600">LIBRARY</text>

      {/* LH-M04 */}
      <rect x="344" y="50" width="88" height="82" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="388" y="86" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M04</text>
      <text x="388" y="102" textAnchor="middle" fill="#bbf7d0" fontSize="10">70 seats</text>

      {/* Central Library (Large Top-Right Block) */}
      <rect x="546" y="48" width="166" height="84" fill="rgba(20,184,166,0.22)" stroke="#2dd4bf" strokeWidth="2" />
      <text x="629" y="82" textAnchor="middle" fill="#f0fdfa" fontSize="13" fontWeight="700">CENTRAL LIBRARY</text>
      <text x="629" y="100" textAnchor="middle" fill="#99f6e4" fontSize="10.5">M-G04 · 220 Seats</text>

      {/* Principal's Office & Board Room */}
      <rect x="716" y="50" width="114" height="92" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="773" y="86" textAnchor="middle" fill="#eff6ff" fontSize="12" fontWeight="700">PRINCIPAL&apos;S</text>
      <text x="773" y="102" textAnchor="middle" fill="#eff6ff" fontSize="12" fontWeight="700">OFFICE</text>
      <text x="773" y="118" textAnchor="middle" fill="#bfdbfe" fontSize="10">Door No: M-G01</text>

      {/* Exam Cell / Fee Counter */}
      <rect x="814" y="146" width="44" height="78" fill="rgba(220,38,38,0.22)" stroke="#f87171" strokeWidth="1.8" />
      <text x="836" y="185" textAnchor="middle" fill="#fee2e2" fontSize="10" fontWeight="700" transform="rotate(-90 836 185)">
        EXAM CELL
      </text>

      {/* Left Wing Rooms */}
      {/* Chemistry Lab */}
      <rect x="100" y="140" width="108" height="74" fill="rgba(220,38,38,0.24)" stroke="#ef4444" strokeWidth="2" />
      <text x="154" y="172" textAnchor="middle" fill="#fef2f2" fontSize="11.5" fontWeight="700">CHEMISTRY LAB</text>
      <text x="154" y="188" textAnchor="middle" fill="#fecaca" fontSize="10">Door No: M-G12</text>

      {/* LH-M06 */}
      <rect x="134" y="218" width="100" height="84" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="184" y="256" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M06</text>
      <text x="184" y="272" textAnchor="middle" fill="#bbf7d0" fontSize="10">First Year UG</text>

      {/* Engineering Physics Lab (Long Vertical West Wing) */}
      <rect x="240" y="252" width="88" height="196" fill="rgba(220,38,38,0.24)" stroke="#ef4444" strokeWidth="2" />
      <text x="284" y="335" textAnchor="middle" fill="#fef2f2" fontSize="12" fontWeight="700">PHYSICS</text>
      <text x="284" y="352" textAnchor="middle" fill="#fef2f2" fontSize="12" fontWeight="700">LAB</text>
      <text x="284" y="370" textAnchor="middle" fill="#fecaca" fontSize="10">M-G12 · 60 Seats</text>

      {/* BSH Faculty Room (West-North Inner) */}
      <rect x="356" y="142" width="70" height="82" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="391" y="176" textAnchor="middle" fill="#eff6ff" fontSize="10.5" fontWeight="700">BSH STAFF</text>
      <text x="391" y="192" textAnchor="middle" fill="#bfdbfe" fontSize="10">M-G15</text>

      {/* Office & Admissions */}
      <rect x="512" y="142" width="96" height="82" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="560" y="176" textAnchor="middle" fill="#eff6ff" fontSize="11" fontWeight="700">ADMISSIONS</text>
      <text x="560" y="192" textAnchor="middle" fill="#bfdbfe" fontSize="10">&amp; ACCOUNTS</text>

      {/* East Wing Rooms */}
      {/* Admin & Reception Hall */}
      <rect x="720" y="226" width="96" height="62" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="768" y="254" textAnchor="middle" fill="#eff6ff" fontSize="11" fontWeight="700">ADMIN WING</text>
      <text x="768" y="270" textAnchor="middle" fill="#bfdbfe" fontSize="10">Reception</text>

      {/* Placement Cell CGPU (Long Vertical East Wing) */}
      <rect x="630" y="292" width="84" height="170" fill="rgba(220,38,38,0.24)" stroke="#ef4444" strokeWidth="2" />
      <text x="672" y="364" textAnchor="middle" fill="#fef2f2" fontSize="12" fontWeight="700">CGPU</text>
      <text x="672" y="381" textAnchor="middle" fill="#fef2f2" fontSize="11" fontWeight="700">PLACEMENT</text>
      <text x="672" y="398" textAnchor="middle" fill="#fecaca" fontSize="10">Door No: M-G08</text>

      {/* Bottom Wings: Lecture Halls + Staff + Main Portico */}
      {/* LH-M03 */}
      <rect x="716" y="424" width="94" height="72" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="763" y="458" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M03</text>
      <text x="763" y="474" textAnchor="middle" fill="#bbf7d0" fontSize="10">70 seats</text>

      {/* LH-M02 */}
      <rect x="742" y="592" width="96" height="76" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="790" y="628" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M02</text>
      <text x="790" y="644" textAnchor="middle" fill="#bbf7d0" fontSize="10">70 seats</text>

      {/* Main Entrance Portico (East-South) */}
      <rect x="748" y="502" width="98" height="82" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 3" />
      <text x="797" y="540" textAnchor="middle" fill="#e0f2fe" fontSize="11.5" fontWeight="700">MAIN</text>
      <text x="797" y="556" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="600">PORTICO</text>

      {/* LH-M01 */}
      <rect x="536" y="590" width="96" height="78" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="584" y="626" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M01</text>
      <text x="584" y="642" textAnchor="middle" fill="#bbf7d0" fontSize="10">70 seats</text>

      {/* Reprography / Store */}
      <rect x="636" y="600" width="84" height="88" fill="url(#gf-hatch)" stroke="#64748b" strokeWidth="1.5" />
      <text x="678" y="642" textAnchor="middle" fill="#e2e8f0" fontSize="10.5" fontWeight="600">STUDENT</text>
      <text x="678" y="658" textAnchor="middle" fill="#94a3b8" fontSize="10">DESK</text>

      {/* Faculty Rooms (Bottom Center) */}
      <rect x="514" y="498" width="94" height="76" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="561" y="534" textAnchor="middle" fill="#eff6ff" fontSize="11" fontWeight="700">FACULTY</text>
      <text x="561" y="549" textAnchor="middle" fill="#bfdbfe" fontSize="10">Room G-1</text>

      <rect x="348" y="498" width="70" height="76" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="383" y="534" textAnchor="middle" fill="#eff6ff" fontSize="11" fontWeight="700">STAFF</text>
      <text x="383" y="549" textAnchor="middle" fill="#bfdbfe" fontSize="10">BSH-2</text>

      {/* First Year LH Wing (Bottom Left) */}
      <rect x="134" y="410" width="104" height="74" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="186" y="445" textAnchor="middle" fill="#f0fdf4" fontSize="11.5" fontWeight="700">SEMINAR G1</text>
      <text x="186" y="460" textAnchor="middle" fill="#bbf7d0" fontSize="10">Ground Floor</text>

      <rect x="90" y="494" width="108" height="78" fill="rgba(37,99,235,0.26)" stroke="#3b82f6" strokeWidth="2" />
      <text x="144" y="530" textAnchor="middle" fill="#eff6ff" fontSize="11" fontWeight="700">FIRST YEAR</text>
      <text x="144" y="546" textAnchor="middle" fill="#bfdbfe" fontSize="10">Coord. Room</text>

      <rect x="122" y="590" width="96" height="78" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="170" y="626" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M07</text>
      <text x="170" y="642" textAnchor="middle" fill="#bbf7d0" fontSize="10">First Year UG</text>

      <rect x="228" y="600" width="92" height="90" fill="rgba(220,38,38,0.24)" stroke="#ef4444" strokeWidth="2" />
      <text x="274" y="642" textAnchor="middle" fill="#fef2f2" fontSize="11" fontWeight="700">WORKSHOP</text>
      <text x="274" y="658" textAnchor="middle" fill="#fecaca" fontSize="10">Drawing Hall</text>

      <rect x="324" y="590" width="94" height="78" fill="rgba(22,163,74,0.22)" stroke="#22c55e" strokeWidth="2" />
      <text x="371" y="626" textAnchor="middle" fill="#f0fdf4" fontSize="12" fontWeight="700">LH - M08</text>
      <text x="371" y="642" textAnchor="middle" fill="#bbf7d0" fontSize="10">First Year UG</text>

      {/* Stairs (Yellow), Lifts (Cyan), Toilets (Purple) */}
      {/* North Central Stairs & Ladies Toilet */}
      <rect x="428" y="142" width="32" height="58" fill="rgba(147,51,234,0.28)" stroke="#a855f7" strokeWidth="1.5" />
      <text x="444" y="168" textAnchor="middle" fill="#f3e8ff" fontSize="8.5" fontWeight="600">TOILET</text>
      <rect x="462" y="164" width="44" height="54" fill="rgba(234,179,8,0.25)" stroke="#eab308" strokeWidth="1.8" />
      <line x1="470" y1="170" x2="470" y2="212" stroke="#eab308" strokeWidth="1.2" />
      <line x1="478" y1="170" x2="478" y2="212" stroke="#eab308" strokeWidth="1.2" />
      <line x1="486" y1="170" x2="486" y2="212" stroke="#eab308" strokeWidth="1.2" />
      <line x1="494" y1="170" x2="494" y2="212" stroke="#eab308" strokeWidth="1.2" />
      <text x="502" y="232" fill="#fde047" fontSize="10" fontWeight="700">UP</text>

      {/* East Stairs */}
      <rect x="664" y="252" width="48" height="32" fill="rgba(234,179,8,0.25)" stroke="#eab308" strokeWidth="1.8" />
      <line x1="672" y1="256" x2="672" y2="280" stroke="#eab308" strokeWidth="1.2" />
      <line x1="680" y1="256" x2="680" y2="280" stroke="#eab308" strokeWidth="1.2" />
      <line x1="688" y1="256" x2="688" y2="280" stroke="#eab308" strokeWidth="1.2" />
      <line x1="696" y1="256" x2="696" y2="280" stroke="#eab308" strokeWidth="1.2" />
      <text x="642" y="272" fill="#fde047" fontSize="10" fontWeight="700">UP</text>

      {/* West Stairs */}
      <rect x="242" y="452" width="48" height="32" fill="rgba(234,179,8,0.25)" stroke="#eab308" strokeWidth="1.8" />
      <line x1="250" y1="456" x2="250" y2="480" stroke="#eab308" strokeWidth="1.2" />
      <line x1="258" y1="456" x2="258" y2="480" stroke="#eab308" strokeWidth="1.2" />
      <line x1="266" y1="456" x2="266" y2="480" stroke="#eab308" strokeWidth="1.2" />
      <line x1="274" y1="456" x2="274" y2="480" stroke="#eab308" strokeWidth="1.2" />
      <text x="296" y="472" fill="#fde047" fontSize="10" fontWeight="700">UP</text>

      {/* South Central Stairs, Lift & Boys Toilet */}
      <rect x="420" y="498" width="28" height="26" fill="rgba(14,165,233,0.25)" stroke="#38bdf8" strokeWidth="1.5" />
      <text x="434" y="514" textAnchor="middle" fill="#e0f2fe" fontSize="9" fontWeight="700">LIFT</text>
      <rect x="462" y="498" width="44" height="50" fill="rgba(234,179,8,0.25)" stroke="#eab308" strokeWidth="1.8" />
      <line x1="470" y1="504" x2="470" y2="542" stroke="#eab308" strokeWidth="1.2" />
      <line x1="478" y1="504" x2="478" y2="542" stroke="#eab308" strokeWidth="1.2" />
      <line x1="486" y1="504" x2="486" y2="542" stroke="#eab308" strokeWidth="1.2" />
      <line x1="494" y1="504" x2="494" y2="542" stroke="#eab308" strokeWidth="1.2" />
      <rect x="448" y="550" width="44" height="26" rx="4" fill="rgba(147,51,234,0.28)" stroke="#a855f7" strokeWidth="1.5" />
      <text x="470" y="566" textAnchor="middle" fill="#f3e8ff" fontSize="8.5" fontWeight="600">TOILET</text>

      {/* Legend Card Right */}
      <g transform="translate(876, 196)">
        <rect
          width="132"
          height="240"
          rx="10"
          fill="rgba(10,18,32,0.9)"
          stroke="rgba(56,189,248,0.35)"
          strokeWidth="1.4"
        />
        <text x="14" y="26" fill="#f8fafc" fontSize="14" fontWeight="700">Legend</text>
        <rect x="14" y="44" width="16" height="16" rx="3" fill="rgba(22,163,74,0.45)" stroke="#22c55e" strokeWidth="1.5" />
        <text x="38" y="56" fill="#cbd5e1" fontSize="11">Lecture Halls</text>

        <rect x="14" y="74" width="16" height="16" rx="3" fill="rgba(220,38,38,0.45)" stroke="#ef4444" strokeWidth="1.5" />
        <text x="38" y="86" fill="#cbd5e1" fontSize="11">Labs &amp; CGPU</text>

        <rect x="14" y="104" width="16" height="16" rx="3" fill="rgba(37,99,235,0.45)" stroke="#3b82f6" strokeWidth="1.5" />
        <text x="38" y="116" fill="#cbd5e1" fontSize="11">Admin &amp; Staff</text>

        <rect x="14" y="134" width="16" height="16" rx="3" fill="rgba(20,184,166,0.45)" stroke="#2dd4bf" strokeWidth="1.5" />
        <text x="38" y="146" fill="#cbd5e1" fontSize="11">Library</text>

        <rect x="14" y="164" width="16" height="16" rx="3" fill="rgba(234,179,8,0.35)" stroke="#eab308" strokeWidth="1.5" />
        <text x="38" y="176" fill="#cbd5e1" fontSize="11">Stairs</text>

        <rect x="14" y="194" width="16" height="16" rx="3" fill="rgba(147,51,234,0.35)" stroke="#a855f7" strokeWidth="1.5" />
        <text x="38" y="206" fill="#cbd5e1" fontSize="11">Toilets</text>
      </g>

      {/* Bottom-Right Building Badge */}
      <g transform="translate(886, 636)">
        <path d="M 10 24 L 58 4 L 110 18 L 110 34 L 10 34 Z" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
        <text x="60" y="54" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="700">
          RSET Main Building
        </text>
      </g>
    </svg>
  );
}

export const MainBuildingFloorsModal: React.FC<MainBuildingFloorsModalProps> = ({
  initialSrcId = '',
  initialDstId = '',
  onClose,
  onNavigateFloor,
  onStartNavigation,
}) => {
  const [enlargedFloor, setEnlargedFloor] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  // Source / Destination selection directly on the enlarged floor map
  const [srcId, setSrcId] = useState<string>(initialSrcId);
  const [dstId, setDstId] = useState<string>(initialDstId);
  const [srcBoxKey, setSrcBoxKey] = useState<string | null>(null);
  const [dstBoxKey, setDstBoxKey] = useState<string | null>(null);
  const [pickTarget, setPickTarget] = useState<'source' | 'destination'>(
    initialSrcId && !initialDstId ? 'destination' : 'source'
  );
  const [hoveredRoom, setHoveredRoom] = useState<FloorRoomBox | null>(null);

  const activeItem =
    enlargedFloor !== null
      ? MAIN_BUILDING_FLOORS.find((f) => f.floor === enlargedFloor) ?? null
      : null;

  const activePlan = useMemo(
    () => (enlargedFloor !== null ? getBuildingFloorPlan('b_main', enlargedFloor) : null),
    [enlargedFloor]
  );

  const srcEndpoint = useMemo(() => (srcId ? findNavEndpointById(srcId) : null), [srcId]);
  const dstEndpoint = useMemo(() => (dstId ? findNavEndpointById(dstId) : null), [dstId]);

  const previewPlan = useMemo(
    () =>
      srcEndpoint && dstEndpoint && srcEndpoint.id !== dstEndpoint.id
        ? computePdrNavigationPlan(srcEndpoint, dstEndpoint)
        : null,
    [srcEndpoint, dstEndpoint]
  );

  const activeFloorRouteSegs = useMemo(() => {
    if (!previewPlan || enlargedFloor === null) return [];
    return previewPlan.indoorSegments.filter(
      (s) => s.buildingId === 'b_main' && s.floor === enlargedFloor
    );
  }, [previewPlan, enlargedFloor]);

  const activeFloorStairHint = useMemo(() => {
    if (!previewPlan || enlargedFloor === null) return null;
    const stairSeg = previewPlan.segments.find(
      (s) =>
        s.kind === 'stair-climb' &&
        s.buildingId === 'b_main' &&
        s.fromFloor === enlargedFloor
    );
    if (!stairSeg || stairSeg.kind !== 'stair-climb') return null;
    return {
      x: stairSeg.x,
      y: stairSeg.y,
      label: stairSeg.toFloor > stairSeg.fromFloor ? `↑ To ${stairSeg.toFloor}F` : `↓ To ${stairSeg.toFloor === 0 ? 'GF' : `${stairSeg.toFloor}F`}`,
      targetFloor: stairSeg.toFloor,
    };
  }, [previewPlan, enlargedFloor]);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHoveredRoom(null);
  }, [enlargedFloor]);

  useEffect(() => {
    if (enlargedFloor === null) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({ w: Math.max(0, rect.width - 24), h: Math.max(0, rect.height - 24) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [enlargedFloor]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (enlargedFloor !== null) {
          setEnlargedFloor(null);
        } else {
          onClose();
        }
      } else if (enlargedFloor !== null && e.key === 'ArrowRight') {
        setEnlargedFloor((prev) => (prev === null ? 0 : Math.min(3, prev + 1)));
      } else if (enlargedFloor !== null && e.key === 'ArrowLeft') {
        setEnlargedFloor((prev) => (prev === null ? 0 : Math.max(0, prev - 1)));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enlargedFloor, onClose]);

  const handleWheel = (e: React.WheelEvent) => {
    if (enlargedFloor === null) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => {
      const next = Math.max(1, Math.min(3.2, +(z * factor).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleRoomPick = (room: FloorRoomBox) => {
    if (!activePlan || room.kind === 'courtyard') return;
    const epId = room.roomId
      ? findNavEndpointById(`room:${room.roomId}`)?.id ?? `floor:b_main:${activePlan.floor}`
      : `floor:b_main:${activePlan.floor}`;
    const boxKey = `${activePlan.floor}:${room.id}`;

    if (pickTarget === 'source') {
      setSrcId(epId);
      setSrcBoxKey(boxKey);
      if (dstId === epId && dstBoxKey === boxKey) {
        setDstId('');
        setDstBoxKey(null);
      }
      setPickTarget('destination');
    } else {
      setDstId(epId);
      setDstBoxKey(boxKey);
      if (srcId === epId && srcBoxKey === boxKey) {
        setSrcId('');
        setSrcBoxKey(null);
      }
    }
  };

  const handleSwapEndpoints = () => {
    setSrcId(dstId);
    setDstId(srcId);
    setSrcBoxKey(dstBoxKey);
    setDstBoxKey(srcBoxKey);
  };

  const isRoomSource = (room: FloorRoomBox) => {
    if (enlargedFloor === null || room.kind === 'courtyard') return false;
    const boxKey = `${enlargedFloor}:${room.id}`;
    if (srcBoxKey) return srcBoxKey === boxKey;
    return Boolean(srcEndpoint?.roomId && srcEndpoint.floor === enlargedFloor && room.roomId === srcEndpoint.roomId);
  };

  const isRoomDest = (room: FloorRoomBox) => {
    if (enlargedFloor === null || room.kind === 'courtyard') return false;
    const boxKey = `${enlargedFloor}:${room.id}`;
    if (dstBoxKey) return dstBoxKey === boxKey;
    return Boolean(dstEndpoint?.roomId && dstEndpoint.floor === enlargedFloor && room.roomId === dstEndpoint.roomId);
  };

  const getRoomDisplayName = (epId: string, boxKey: string | null) => {
    if (boxKey) {
      const [flStr, roomIdPart] = boxKey.split(':');
      const fl = Number(flStr);
      const pl = getBuildingFloorPlan('b_main', fl);
      const r = pl?.rooms.find((x) => x.id === roomIdPart);
      if (r) {
        return `${r.label} (${fl === 0 ? 'GF' : `${fl}F`})`;
      }
    }
    const ep = epId ? findNavEndpointById(epId) : null;
    if (!ep) return '';
    return ep.floor !== null
      ? `${ep.shortLabel} (${ep.floor === 0 ? 'GF' : `${ep.floor}F`})`
      : ep.shortLabel;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Main Building Floor Maps"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/92 animate-floor-gallery"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (enlargedFloor !== null) {
            setEnlargedFloor(null);
          } else {
            onClose();
          }
        }
      }}
    >
      {activeItem === null ? (
        /* 4-Floor Grid Overview */
        <div className="w-full max-w-6xl max-h-[94vh] flex flex-col bg-slate-900/95 border border-white/14 rounded-2xl shadow-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
                <Layers className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate">
                  Main Building · 4 Floor Maps
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  Ground, 1st, 2nd &amp; 3rd Floors · Click any floor plan to enlarge
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Exit Main Building floor maps"
              className="h-9 px-3 flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Exit Building</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {MAIN_BUILDING_FLOORS.map((item, idx) => (
              <button
                key={item.floor}
                type="button"
                onClick={() => setEnlargedFloor(item.floor)}
                style={{ animationDelay: `${idx * 45}ms` }}
                className="group animate-floor-card flex flex-col text-left rounded-2xl bg-[#06101c] border border-white/12 hover:border-sky-400/65 hover:shadow-xl hover:shadow-sky-500/10 overflow-hidden transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                <div className="relative aspect-[16/10] w-full bg-[#06101c] overflow-hidden">
                  {item.imageSrc ? (
                    <img
                      src={item.imageSrc}
                      alt={`${item.title} floor map of RSET Main Building`}
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.025]"
                    />
                  ) : (
                    <GroundFloorBlueprintSvg className="transition-transform duration-300 group-hover:scale-[1.025]" />
                  )}

                  <div className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/15 text-[11px] font-semibold text-sky-200 opacity-85 group-hover:opacity-100 group-hover:border-sky-400/50 transition-opacity">
                    <Maximize2 className="w-3 h-3 text-sky-300" aria-hidden="true" />
                    <span>Enlarge</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-900/95 border-t border-white/10">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.highlights}</p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-sky-300 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                    Open →
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Enlarged Single Floor View */
        <div className="w-full max-w-6xl h-[92vh] flex flex-col bg-slate-900/95 border border-white/14 rounded-2xl shadow-2xl overflow-hidden animate-floor-enlarge">
          {/* Enlarged Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setEnlargedFloor(null)}
                className="h-9 px-2.5 flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>All 4 Floors</span>
              </button>
              <div className="min-w-0 pl-1">
                <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
                  Main Building · {activeItem.title}
                </h2>
                <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                  {activeItem.highlights}
                </p>
              </div>
            </div>

            {/* Floor Switcher Pills */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-800/90 border border-white/8">
              {MAIN_BUILDING_FLOORS.map((fl) => (
                <button
                  key={fl.floor}
                  type="button"
                  onClick={() => setEnlargedFloor(fl.floor)}
                  className={`h-7 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    fl.floor === activeItem.floor
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                  }`}
                >
                  {fl.shortLabel.replace(' Floor', 'F')}
                </button>
              ))}
            </div>

            {/* Zoom + Nav + Close Controls */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-0.5 rounded-xl bg-slate-800/90 border border-white/10 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom((z) => {
                      const next = Math.max(1, +(z - 0.4).toFixed(2));
                      if (next === 1) setPan({ x: 0, y: 0 });
                      return next;
                    });
                  }}
                  aria-label="Zoom out floor map"
                  className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-[11px] font-mono-tabular text-slate-300 min-w-[42px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3.2, +(z + 0.4).toFixed(2)))}
                  aria-label="Zoom in floor map"
                  className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    aria-label="Reset zoom"
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigateFloor(activeItem.floor)}
                className="h-9 px-3 flex items-center gap-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Navigate Floor</span>
              </button>

              <button
                type="button"
                onClick={() => onClose()}
                aria-label="Close floor maps"
                className="h-9 w-9 flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Direct Source & Destination Picker Bar inside Enlarged Map */}
          <div className="flex flex-wrap items-center gap-2 px-3.5 sm:px-5 py-2.5 bg-slate-950/90 border-b border-white/10">
            <button
              type="button"
              onClick={() => setPickTarget('source')}
              className={`h-9 flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer max-w-[260px] min-w-0 ${
                pickTarget === 'source'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50'
                  : srcId
                    ? 'border-emerald-400/40 bg-slate-900 text-emerald-200 hover:border-emerald-400/70'
                    : 'border-white/15 bg-slate-900 text-slate-300 hover:border-emerald-400/50'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="text-emerald-300/90 shrink-0">From:</span>
              <span className="truncate font-medium text-white">
                {srcId ? getRoomDisplayName(srcId, srcBoxKey) : 'Click a room'}
              </span>
              {srcId && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear source"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSrcId('');
                    setSrcBoxKey(null);
                    setPickTarget('source');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      setSrcId('');
                      setSrcBoxKey(null);
                      setPickTarget('source');
                    }
                  }}
                  className="ml-0.5 p-0.5 rounded hover:bg-white/10 text-slate-300 hover:text-white shrink-0"
                >
                  <X className="w-3 h-3" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleSwapEndpoints}
              disabled={!srcId && !dstId}
              aria-label="Swap source and destination"
              title="Swap source and destination"
              className="h-9 w-9 flex items-center justify-center rounded-xl border border-white/12 bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 cursor-pointer shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setPickTarget('destination')}
              className={`h-9 flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer max-w-[260px] min-w-0 ${
                pickTarget === 'destination'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/50'
                  : dstId
                    ? 'border-amber-400/40 bg-slate-900 text-amber-200 hover:border-amber-400/70'
                    : 'border-white/15 bg-slate-900 text-slate-300 hover:border-amber-400/50'
              }`}
            >
              <Flag className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="text-amber-300/90 shrink-0">To:</span>
              <span className="truncate font-medium text-white">
                {dstId ? getRoomDisplayName(dstId, dstBoxKey) : 'Click a room'}
              </span>
              {dstId && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear destination"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDstId('');
                    setDstBoxKey(null);
                    setPickTarget('destination');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      setDstId('');
                      setDstBoxKey(null);
                      setPickTarget('destination');
                    }
                  }}
                  className="ml-0.5 p-0.5 rounded hover:bg-white/10 text-slate-300 hover:text-white shrink-0"
                >
                  <X className="w-3 h-3" />
                </span>
              )}
            </button>

            <div className="flex-1 min-w-[120px] flex items-center justify-end gap-2">
              {previewPlan ? (
                <>
                  <span className="hidden md:inline text-xs font-mono-tabular text-sky-300 whitespace-nowrap">
                    ~{previewPlan.totalDistanceM} m route
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartNavigation(srcId, dstId)}
                    className="h-9 px-3.5 flex items-center gap-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold shadow-md shadow-sky-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Start Navigation</span>
                  </button>
                </>
              ) : (
                <>
                  <span className="hidden lg:inline text-[11px] text-slate-400 truncate">
                    {pickTarget === 'source'
                      ? 'Select a room on the map as Source'
                      : 'Select a room on any floor (GF–3F) as Destination'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateFloor(activeItem.floor)}
                    className="h-9 px-3 flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/12 text-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                    <span>Navigate Floor</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Interactive Enlarged Canvas / Image Stage */}
          <div
            ref={stageRef}
            onWheel={handleWheel}
            onPointerDown={(e) => {
              dragRef.current = {
                active: zoom > 1,
                moved: false,
                startX: e.clientX,
                startY: e.clientY,
                lastX: e.clientX,
                lastY: e.clientY,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              if (
                Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 5
              ) {
                dragRef.current.moved = true;
              }
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerLeave={() => {
              dragRef.current.active = false;
              setHoveredRoom(null);
            }}
            className={`relative flex-1 bg-[#06101c] overflow-hidden flex items-center justify-center p-3 ${
              zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
          >
            <div
              className="flex items-center justify-center transition-transform duration-100 ease-out"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              }}
            >
              {(() => {
                const ratio = activeItem.imageSrc ? 4 / 3 : 1024 / 720;
                const availW = stageSize.w > 0 ? stageSize.w : 960;
                const availH = stageSize.h > 0 ? stageSize.h : 640;
                const fitW = Math.min(availW, availH * ratio);
                const fitH = fitW / ratio;
                return (
                  <div
                    className="relative shrink-0"
                    style={{ width: `${Math.max(120, Math.floor(fitW))}px`, height: `${Math.max(90, Math.floor(fitH))}px` }}
                  >
                {activeItem.imageSrc ? (
                  <img
                    src={activeItem.imageSrc}
                    alt={`${activeItem.title} floor map of RSET Main Building`}
                    draggable={false}
                    className="w-full h-full object-fill rounded-lg select-none"
                  />
                ) : (
                  <GroundFloorBlueprintSvg className="w-full h-full rounded-lg" />
                )}

                {/* Interactive Room Hit Boxes & Live Route Preview Overlay */}
                {activePlan && (
                  <svg
                    viewBox={`0 0 ${activePlan.widthM} ${activePlan.heightM}`}
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full"
                    aria-label={`Interactive room selector for ${activeItem.title}`}
                  >
                    {/* Clickable Rooms */}
                    {activePlan.rooms
                      .filter((r) => r.kind !== 'courtyard')
                      .map((room) => {
                        const isSrc = isRoomSource(room);
                        const isDst = isRoomDest(room);
                        const isHov = hoveredRoom?.id === room.id;
                        const fill = isSrc
                          ? 'rgba(16, 185, 129, 0.28)'
                          : isDst
                            ? 'rgba(245, 158, 11, 0.28)'
                            : isHov
                              ? pickTarget === 'source'
                                ? 'rgba(52, 211, 153, 0.22)'
                                : 'rgba(251, 191, 36, 0.22)'
                              : 'rgba(255, 255, 255, 0.001)';
                        const stroke = isSrc
                          ? '#34d399'
                          : isDst
                            ? '#fbbf24'
                            : isHov
                              ? pickTarget === 'source'
                                ? '#6ee7b7'
                                : '#fde68a'
                              : 'transparent';
                        return (
                          <g key={room.id}>
                            <rect
                              x={room.x}
                              y={room.y}
                              width={room.w}
                              height={room.h}
                              rx={0.5}
                              fill={fill}
                              stroke={stroke}
                              strokeWidth={isSrc || isDst ? 0.55 : isHov ? 0.4 : 0}
                              className="cursor-pointer transition-colors"
                              onPointerEnter={() => setHoveredRoom(room)}
                              onPointerLeave={() =>
                                setHoveredRoom((curr) => (curr?.id === room.id ? null : curr))
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                if (dragRef.current.moved) return;
                                handleRoomPick(room);
                              }}
                            >
                              <title>
                                {room.label}
                                {room.sublabel ? ` · ${room.sublabel}` : ''} (Click to set as{' '}
                                {pickTarget === 'source' ? 'Source' : 'Destination'})
                              </title>
                            </rect>

                            {(isSrc || isDst) && (
                              <g pointerEvents="none">
                                <rect
                                  x={room.x + room.w / 2 - 2.6}
                                  y={Math.max(0.4, room.y + 0.35)}
                                  width={5.2}
                                  height={2.1}
                                  rx={0.6}
                                  fill={isSrc ? '#059669' : '#d97706'}
                                  stroke="#ffffff"
                                  strokeWidth={0.22}
                                />
                                <text
                                  x={room.x + room.w / 2}
                                  y={Math.max(0.4, room.y + 0.35) + 1.45}
                                  textAnchor="middle"
                                  fill="#ffffff"
                                  fontSize={1.25}
                                  fontWeight={800}
                                  fontFamily="Plus Jakarta Sans, sans-serif"
                                >
                                  {isSrc && isDst ? 'START/END' : isSrc ? 'FROM' : 'TO'}
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })}

                    {/* Preview PDR Route Path on Current Floor */}
                    {activeFloorRouteSegs.map((seg, i) => {
                      if (seg.pts.length < 2) return null;
                      const d = seg.pts
                        .map(([px, py], idx) => `${idx === 0 ? 'M' : 'L'} ${px} ${py}`)
                        .join(' ');
                      return (
                        <g key={i} pointerEvents="none">
                          <path
                            d={d}
                            fill="none"
                            stroke="rgba(56, 189, 248, 0.38)"
                            strokeWidth={1.35}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d={d}
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth={0.55}
                            strokeDasharray="1.4 1.0"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </g>
                      );
                    })}

                    {/* Cross-Floor Stair Cue Badge */}
                    {activeFloorStairHint && (
                      <g
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEnlargedFloor(activeFloorStairHint.targetFloor);
                        }}
                      >
                        <rect
                          x={activeFloorStairHint.x - 4.2}
                          y={activeFloorStairHint.y - 3.6}
                          width={8.4}
                          height={2.6}
                          rx={0.7}
                          fill="#0f172a"
                          stroke="#fbbf24"
                          strokeWidth={0.35}
                        />
                        <text
                          x={activeFloorStairHint.x}
                          y={activeFloorStairHint.y - 1.85}
                          textAnchor="middle"
                          fill="#fde68a"
                          fontSize={1.35}
                          fontWeight={700}
                          fontFamily="Plus Jakarta Sans, sans-serif"
                        >
                          {activeFloorStairHint.label}
                        </text>
                      </g>
                    )}
                  </svg>
                )}
                  </div>
                );
              })()}
            </div>

            {/* Hovered Room Tooltip */}
            {hoveredRoom && (
              <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/92 px-3 py-2 text-xs text-slate-100 shadow-xl">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    pickTarget === 'source' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-bold text-white">{hoveredRoom.label}</span>
                {hoveredRoom.sublabel && (
                  <span className="text-slate-400">{hoveredRoom.sublabel}</span>
                )}
                <span className="text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span
                  className={
                    pickTarget === 'source'
                      ? 'font-semibold text-emerald-300'
                      : 'font-semibold text-amber-300'
                  }
                >
                  Click to set {pickTarget === 'source' ? 'Source' : 'Destination'}
                </span>
              </div>
            )}

            {/* Prev / Next Floor Quick Arrows */}
            {activeItem.floor > 0 && (
              <button
                type="button"
                onClick={() => setEnlargedFloor(activeItem.floor - 1)}
                aria-label="Previous floor"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 flex items-center justify-center text-white shadow-lg cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {activeItem.floor < 3 && (
              <button
                type="button"
                onClick={() => setEnlargedFloor(activeItem.floor + 1)}
                aria-label="Next floor"
                className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 flex items-center justify-center text-white shadow-lg cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
