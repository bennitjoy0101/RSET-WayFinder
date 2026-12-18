export const ORIGIN_LAT = 9.9932;
export const ORIGIN_LNG = 76.3585;
const M_PER_LAT = 111111;
const M_PER_LNG = 109420;

export function worldToLatLng(x: number, y: number): { lat: number; lng: number } {
  return {
    lat: ORIGIN_LAT + y / M_PER_LAT,
    lng: ORIGIN_LNG + x / M_PER_LNG,
  };
}

export function formatGPS(x: number, y: number): string {
  const { lat, lng } = worldToLatLng(x, y);
  return `${lat.toFixed(5)}° N, ${lng.toFixed(5)}° E`;
}

export interface BoxPart {
  type: 'box';
  x: number;
  y: number;
  w: number;
  d: number;
  z0: number;
  z1: number;
  floors: number;
  wall: string;
  roof: string;
  hipped?: boolean;
  rh?: number;
  portico?: boolean;
  skylight?: boolean;
  solar?: boolean;
}

export interface PolyPart {
  type: 'poly';
  pts: [number, number][];
  z0: number;
  z1: number;
  floors: number;
  wall: string;
  wallAlt?: string;
  roof: string;
  parapet?: string;
  keFacade?: boolean;
  keWing?: boolean;
  solar?: boolean;
}

export type BuildingPart = BoxPart | PolyPart;

export type RoomCategory =
  | 'Classroom'
  | 'Lab'
  | 'Lecture Hall'
  | 'Staff Room'
  | 'Admin'
  | 'Hall'
  | 'Amenity';

export interface CampusRoom {
  id: string;
  name: string;
  code?: string;
  buildingId: string;
  floor: number; // 0 = Ground, 1 = 1F, etc.
  floorLabel: string;
  category: RoomCategory;
  department?: string;
  capacity?: string;
  nodeId: string;
  aliases: string;
}

export interface CampusBuilding {
  id: string;
  locId: string;
  name: string;
  shortName: string;
  category: string;
  storeys: number;
  center: { x: number; y: number };
  desc: string;
  labelPos: { x: number; y: number; z: number };
  parts: BuildingPart[];
}

export interface CampusLocation {
  id: string;
  name: string;
  tag: string;
  kind: 'landmark' | 'floor' | RoomCategory;
  aliases: string;
  nodeId: string;
  buildingId: string | null;
  floor?: number;
  floorLabel?: string;
  roomId?: string;
  hint: string;
}

export interface GraphNode {
  x: number;
  y: number;
  name: string;
}

export type RouteMode = 'shortest' | 'accessible';

export interface RouteResult {
  nodes: string[];
  distance: number;
}

export interface RouteStep {
  nodeId: string;
  text: string;
  dist: number;
  indoor?: boolean;
}

/**
 * Georeferenced Building Footprints (Origin: 9.99320°N, 76.35850°E = RSET Main Campus)
 * +x = East (m), +y = North (m)
 *
 * Calibrated Bearings:
 * - Main Academic Block: (-16, -6)  -> ~9.99315°N, 76.35835°E
 * - Chavara Circle:      (+62, -32) -> ~9.99291°N, 76.35907°E
 * - Main Gate (Valley Rd):(+98, -74) -> ~9.99253°N, 76.35940°E
 * - Playground & Bus Bay:(-82, -98) -> ~9.99232°N, 76.35775°E (SW of Main Block)
 * - Mech & Civil Workshops:(-146,-68)-> ~9.99259°N, 76.35717°E (West of Main Block / North of Ground)
 * - PG Block:            (-78, +26) -> ~9.99343°N, 76.35779°E (NW of Main Block, linked via skybridge)
 * - KE Block (7F):       (-132,+54) -> ~9.99369°N, 76.35729°E (NW along Kadambrayar River bend)
 * - Canteen & Cafeteria: (+24, +42) -> ~9.99358°N, 76.35872°E (NE of Main Block)
 * - Sanjoe Men's Hostel: (+188,+94) -> ~9.99405°N, 76.36022°E (Exact OSM anchor!)
 * - RCMAS Management Block:(+245,+54)-> ~9.99369°N, 76.36074°E (East across Rajagiri Valley Rd)
 * - Assumption Women's Hostel:(+265,+138)-> ~9.99444°N, 76.36092°E (NE Residential Lane)
 */
export const BUILDINGS: CampusBuilding[] = [
  {
    id: 'b_main',
    locId: 'main_block',
    name: 'Main Academic Block (RSET)',
    shortName: 'Main Block',
    category: 'Academic',
    storeys: 4,
    center: { x: -16, y: -6 },
    desc: 'Signature triple-courtyard terracotta-roofed academic complex housing Admin Office, Central Library, Multimedia Hall, Sunya Lab, Placement Cell, and ECE/EEE/Civil/First-Year classrooms & labs.',
    labelPos: { x: -16, y: -6, z: 23 },
    parts: [
      // Central Courtyard South & North Wings
      { type: 'box', x: -46, y: -38, w: 62, d: 16, z0: 0, z1: 14.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.4 },
      { type: 'box', x: -46, y: 14, w: 62, d: 16, z0: 0, z1: 14.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.4 },
      // Central Courtyard West & East Spines
      { type: 'box', x: -46, y: -22, w: 16, d: 36, z0: 0, z1: 14.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.4 },
      { type: 'box', x: 0, y: -22, w: 16, d: 36, z0: 0, z1: 14.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.4 },
      // West Courtyard Wing + Teal Atrium Skylight
      { type: 'box', x: -74, y: -32, w: 28, d: 14, z0: 0, z1: 13.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.0 },
      { type: 'box', x: -74, y: 8, w: 28, d: 14, z0: 0, z1: 13.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.0 },
      { type: 'box', x: -74, y: -18, w: 13, d: 26, z0: 0, z1: 13.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.0 },
      { type: 'box', x: -61, y: -13, w: 13, d: 16, z0: 0, z1: 8.5, floors: 1, wall: '#cbd5e1', roof: '#1f9d8f', hipped: true, rh: 3.5, skylight: true },
      // East Courtyard Wing (Facing Chavara Circle)
      { type: 'box', x: 16, y: -32, w: 28, d: 14, z0: 0, z1: 13.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.0 },
      { type: 'box', x: 16, y: 8, w: 28, d: 14, z0: 0, z1: 13.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.0 },
      { type: 'box', x: 31, y: -18, w: 13, d: 26, z0: 0, z1: 13.5, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.0 },
      // Grand Entrance Portico facing SE toward Chavara Circle
      { type: 'box', x: 43, y: -13, w: 10, d: 16, z0: 0, z1: 8.2, floors: 2, wall: '#ffffff', roof: '#b92b27', hipped: true, rh: 2.5, portico: true },
    ],
  },
  {
    id: 'b_pg',
    locId: 'pg_block',
    name: 'PG Block (Post Graduate & IEDC)',
    shortName: 'PG Block',
    category: 'Academic',
    storeys: 5,
    center: { x: -78, y: 26 },
    desc: 'Houses RSET IEDC (2nd Floor), KleinRock Lab, Gallery Hall, M.Tech & AI/Research labs, and Conference Dining Area. Connected via elevated skybridges to Main Block & KE Block.',
    labelPos: { x: -78, y: 26, z: 24 },
    parts: [
      { type: 'box', x: -93, y: 4, w: 26, d: 46, z0: 0, z1: 17.8, floors: 5, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.3, solar: true },
      { type: 'box', x: -70, y: 28, w: 24, d: 18, z0: 0, z1: 17.8, floors: 5, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 3.1 },
      // Skybridge: Main Block <-> PG Block
      { type: 'box', x: -70, y: 2, w: 10, d: 8, z0: 7.5, z1: 11, floors: 1, wall: '#e2e8f0', roof: '#cbd5e1', portico: true },
      // Skybridge: PG Block <-> KE Block
      { type: 'box', x: -106, y: 28, w: 14, d: 8, z0: 7.5, z1: 11, floors: 1, wall: '#e2e8f0', roof: '#cbd5e1', portico: true },
    ],
  },
  {
    id: 'b_ke',
    locId: 'ke_auditorium',
    name: 'KE Block & KE Auditorium',
    shortName: 'KE Block (7F)',
    category: 'Auditorium',
    storeys: 7,
    center: { x: -132, y: 54 },
    desc: 'Iconic 7-storey glass-and-concrete landmark overlooking Kadambrayar River. Houses KE LH lecture halls, CSE/AI labs & staff rooms on lower floors and the 1,000-seat KE Auditorium on the top floor.',
    labelPos: { x: -132, y: 54, z: 35 },
    parts: [
      // Chamfered 7-storey Glass Auditorium Tower
      {
        type: 'poly',
        pts: [[-166, 26], [-118, 18], [-102, 48], [-122, 76], [-172, 64]],
        z0: 0,
        z1: 29,
        floors: 7,
        wall: '#1e293b',
        wallAlt: '#334155',
        roof: '#cfdcd3',
        parapet: '#0f172a',
        keFacade: true,
        solar: true,
      },
      // Sweeping Riverfront Academic Wing (CSE / AI Classrooms & Labs)
      {
        type: 'poly',
        pts: [[-122, 76], [-98, 70], [-82, 108], [-112, 116]],
        z0: 0,
        z1: 25,
        floors: 7,
        wall: '#e2e8f0',
        wallAlt: '#cbd5e1',
        roof: '#dce4de',
        parapet: '#475569',
        keWing: true,
      },
    ],
  },
  {
    id: 'b_mech',
    locId: 'mech_labs',
    name: 'Mechanical & Civil Engineering Workshops',
    shortName: 'Mech & Civil Labs',
    category: 'Academic',
    storeys: 2,
    center: { x: -144, y: -62 },
    desc: 'Heavy engineering workshops & labs: Fluid Mechanics, Heat Engines, Machine Tools & CNC, CAD/CAM, Geo-Tech, and Concrete Testing labs adjacent to the Sports Ground & Bus Bay.',
    labelPos: { x: -144, y: -62, z: 13 },
    parts: [
      { type: 'box', x: -176, y: -76, w: 62, d: 26, z0: 0, z1: 8.8, floors: 2, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 2.6 },
      { type: 'box', x: -172, y: -48, w: 40, d: 16, z0: 0, z1: 7.5, floors: 1, wall: '#e2e8f0', roof: '#b92b27', hipped: true, rh: 2.2 },
    ],
  },
  {
    id: 'b_canteen',
    locId: 'canteen',
    name: 'Campus Canteen & Cafeteria',
    shortName: 'Campus Canteen',
    category: 'Amenities',
    storeys: 2,
    center: { x: 21, y: 39 },
    desc: 'Multi-cuisine campus cafeteria, coffee & juice counters, and student dining pavilion along the central tree avenue.',
    labelPos: { x: 21, y: 39, z: 14 },
    parts: [
      { type: 'box', x: 0, y: 28, w: 42, d: 21, z0: 0, z1: 8.5, floors: 2, wall: '#f6f0e6', roof: '#d4423f', hipped: true, rh: 2.8 },
    ],
  },
  {
    id: 'b_chavara',
    locId: 'chavara_hall',
    name: 'Chavara Hall',
    shortName: 'Chavara Hall',
    category: 'Amenities',
    storeys: 1,
    center: { x: -10, y: 91 },
    desc: 'Dedicated campus event and gathering hall located on the left side of the Basketball & Outdoor Courts.',
    labelPos: { x: -10, y: 91, z: 13 },
    parts: [
      { type: 'box', x: -24, y: 82, w: 28, d: 18, z0: 0, z1: 7.5, floors: 1, wall: '#f2eee5', roof: '#b92b27', hipped: true, rh: 2.2 },
    ],
  },
  {
    id: 'b_sanjoe',
    locId: 'sanjoe_hostel',
    name: "Sanjoe Men's Hostel Complex (Towers 1 & 2)",
    shortName: 'Sanjoe Hostels',
    category: 'Hostel',
    storeys: 10,
    center: { x: 188, y: 94 },
    desc: 'Twin high-rise residential towers (9.99405°N, 76.36022°E) overlooking Kadambrayar backwaters, housing student rooms, dining mess, study halls, and Wi-Fi.',
    labelPos: { x: 188, y: 94, z: 40 },
    parts: [
      { type: 'box', x: 140, y: 78, w: 40, d: 32, z0: 0, z1: 31, floors: 9, wall: '#f4efe6', roof: '#d4423f', hipped: true, rh: 3.6, solar: true },
      { type: 'box', x: 192, y: 74, w: 42, d: 36, z0: 0, z1: 35, floors: 10, wall: '#f4efe6', roof: '#d4423f', hipped: true, rh: 3.9, solar: true },
      { type: 'box', x: 208, y: 110, w: 26, d: 22, z0: 0, z1: 31, floors: 9, wall: '#f4efe6', roof: '#d4423f', hipped: true, rh: 3.2 },
    ],
  },
  {
    id: 'b_rcmas',
    locId: 'rcmas_block',
    name: 'Rajagiri Management Block (RCMAS)',
    shortName: 'Management Block',
    category: 'Academic',
    storeys: 4,
    center: { x: 245, y: 54 },
    desc: '4-storey terracotta-roofed courtyard building (Rajagiri College of Management & Applied Sciences) along the eastern side of Rajagiri Valley Road.',
    labelPos: { x: 245, y: 54, z: 20 },
    parts: [
      { type: 'box', x: 215, y: 30, w: 60, d: 14, z0: 0, z1: 14, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 2.8 },
      { type: 'box', x: 215, y: 64, w: 60, d: 14, z0: 0, z1: 14, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 2.8 },
      { type: 'box', x: 215, y: 44, w: 14, d: 20, z0: 0, z1: 14, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 2.8 },
      { type: 'box', x: 261, y: 44, w: 14, d: 20, z0: 0, z1: 14, floors: 4, wall: '#f2eee5', roof: '#d4423f', hipped: true, rh: 2.8 },
    ],
  },
  {
    id: 'b_gate',
    locId: 'main_gate',
    name: 'Rajagiri Main Gate & Security Lodge',
    shortName: 'Main Gate',
    category: 'Entrance',
    storeys: 1,
    center: { x: 98, y: -74 },
    desc: 'Primary entry gate off Rajagiri Valley Road leading directly into Chavara Circle roundabout and Campus Plaza.',
    labelPos: { x: 98, y: -74, z: 13 },
    parts: [
      { type: 'box', x: 84, y: -82, w: 10, d: 12, z0: 0, z1: 6.2, floors: 1, wall: '#f8fafc', roof: '#b92b27', hipped: true, rh: 2.0 },
      { type: 'box', x: 106, y: -74, w: 10, d: 12, z0: 0, z1: 6.2, floors: 1, wall: '#f8fafc', roof: '#b92b27', hipped: true, rh: 2.0 },
      { type: 'box', x: 86, y: -78, w: 28, d: 5, z0: 5.2, z1: 7.2, floors: 1, wall: '#991b1b', roof: '#dc2626', portico: true },
    ],
  },
];

// =========================================================================
// INDOOR CLASSROOMS, LABS, LECTURE HALLS, STAFF ROOMS & VENUES
// =========================================================================
export const CAMPUS_ROOMS: CampusRoom[] = [
  // --- MAIN ACADEMIC BLOCK (GROUND FLOOR + NEW 1F, 2F, 3F BLUEPRINTS) ---
  // Ground Floor (Floor 0)
  {
    id: 'rm_main_admin',
    name: "Principal's Office, Reception & Admin Wing",
    code: 'M-G01',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Admin',
    department: 'Administration',
    nodeId: 'n_main_e',
    aliases: 'principal office reception admission exam cell fee counter ground floor',
  },
  {
    id: 'rm_main_library',
    name: 'Central Library & Digital Knowledge Center',
    code: 'M-G04',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Amenity',
    department: 'Library',
    capacity: '220 seats',
    nodeId: 'n_main_e',
    aliases: 'books reading room reference digital library study ground floor',
  },
  {
    id: 'rm_main_cgpu',
    name: 'Placement Cell (CGPU) & Interview Suites',
    code: 'M-G08',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Admin',
    department: 'Placement',
    nodeId: 'n_main_e',
    aliases: 'placement cgpu career guidance interview room ground floor',
  },
  {
    id: 'rm_main_phy_chem',
    name: 'Engineering Physics & Chemistry Labs (GF)',
    code: 'M-G12',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Lab',
    department: 'Basic Sciences',
    capacity: '60 students',
    nodeId: 'n_main_s',
    aliases: 'physics lab chemistry lab first year optics titration ground floor',
  },
  {
    id: 'rm_main_bsh_staff',
    name: 'Basic Sciences & Humanities Staff Room (GF)',
    code: 'M-G15',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Staff Room',
    department: 'Basic Sciences',
    nodeId: 'n_main_s',
    aliases: 'maths physics chemistry humanities faculty staff room ground floor',
  },
  {
    id: 'rm_main_s1s2_lh',
    name: 'First-Year Lecture Halls (LH-M01 to LH-M08)',
    code: 'LH-M01–08',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Lecture Hall',
    department: 'First Year UG',
    capacity: '70 seats each',
    nodeId: 'n_main_s',
    aliases: 's1 s2 first year lecture hall classroom freshers lh-m01 lh-m02 ground floor',
  },

  // 1st Floor (New Blueprint - Door Nos 201–228)
  {
    id: 'rm_main_lh1',
    name: 'LH - 1',
    code: 'Door 202',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '980x985',
    nodeId: 'n_main_e',
    aliases: 'lh1 lh-1 lh - 1 door 202 lecture hall 1 main block 1st floor',
  },
  {
    id: 'rm_main_lh2',
    name: 'LH - 2',
    code: 'Door 204',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh2 lh-2 lh - 2 door 204 lecture hall 2 main block 1st floor',
  },
  {
    id: 'rm_main_lh3',
    name: 'LH - 3',
    code: 'Door 206',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh3 lh-3 lh - 3 door 206 lecture hall 3 main block 1st floor',
  },
  {
    id: 'rm_main_lh4',
    name: 'LH - 4',
    code: 'Door 215',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh4 lh-4 lh - 4 door 215 lecture hall 4 main block 1st floor',
  },
  {
    id: 'rm_main_lh5',
    name: 'LH - 5',
    code: 'Door 217',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh5 lh-5 lh - 5 door 217 lecture hall 5 main block 1st floor',
  },
  {
    id: 'rm_main_lh6',
    name: 'LH - 6',
    code: 'Door 219',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh6 lh-6 lh - 6 door 219 lecture hall 6 main block 1st floor',
  },
  {
    id: 'rm_main_lh7',
    name: 'LH - 7',
    code: 'Door 222',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '750x985',
    nodeId: 'n_main_s',
    aliases: 'lh7 lh-7 lh - 7 door 222 lecture hall 7 main block 1st floor',
  },
  {
    id: 'rm_main_lh8',
    name: 'LH - 8',
    code: 'Door 224',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh8 lh-8 lh - 8 door 224 lecture hall 8 main block 1st floor',
  },
  {
    id: 'rm_main_lh9',
    name: 'LH - 9',
    code: 'Door 226',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'CSE / Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh9 lh-9 lh - 9 door 226 lecture hall 9 main block 1st floor',
  },
  {
    id: 'rm_main_zuse_lab',
    name: 'Programming Lab (Zuse)',
    code: 'Door 207, 208',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_e',
    aliases: 'zuse programming lab door 207 208 computer coding lab 1st floor',
  },
  {
    id: 'rm_main_heisenberg_lab',
    name: 'Systems & IoT Lab (Heisenberg)',
    code: 'Door 220, 221',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_s',
    aliases: 'heisenberg systems iot lab door 220 221 1st floor',
  },
  {
    id: 'rm_main_db_photon_lab',
    name: 'Database & Networking Lab / Photon Lab',
    code: 'Door 210',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_e',
    aliases: 'database networking photon lab door 210 1st floor',
  },
  {
    id: 'rm_main_data_lab',
    name: '(D)ata Lab',
    code: 'Door 216',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_e',
    aliases: 'data lab door 216 1st floor',
  },
  {
    id: 'rm_main_bohr_lab',
    name: 'Bohr Lab',
    code: 'Door 218',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_s',
    aliases: 'bohr lab door 218 1st floor',
  },
  {
    id: 'rm_main_conf_1f',
    name: 'Conference Room (1st Floor)',
    code: 'Door 209',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Hall',
    department: 'CSE',
    nodeId: 'n_main_e',
    aliases: 'conference room door 209 1st floor meeting',
  },
  {
    id: 'rm_main_internet_1f',
    name: 'Internet Lab (1st Floor)',
    code: '1F East',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_e',
    aliases: 'internet lab 1st floor',
  },
  {
    id: 'rm_main_hercules_lab',
    name: 'Research / Project Hercules',
    code: 'Door 225',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE Research',
    nodeId: 'n_main_s',
    aliases: 'hercules research project lab door 225 1st floor',
  },
  {
    id: 'rm_main_proj_203',
    name: 'Project Lab (1st Floor)',
    code: 'Door 203',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    nodeId: 'n_main_e',
    aliases: 'project lab door 203 1st floor',
  },
  {
    id: 'rm_main_cs_faculty_1f',
    name: 'Faculty Room - CS & Staff Room CS-2 (1st Floor)',
    code: 'Door 201 / 214 / 223 / 227',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Staff Room',
    department: 'CSE',
    nodeId: 'n_main_s',
    aliases: 'faculty room cs staff room cs-2 door 201 214 223 227 1st floor',
  },

  // 2nd Floor (New Blueprint - Door Nos 301–328 + Skywalk to PG Block)
  {
    id: 'rm_main_lh10',
    name: 'LH - 10',
    code: 'Door 302',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '980x985',
    nodeId: 'n_main_e',
    aliases: 'lh10 lh-10 lh - 10 door 302 lecture hall 10 2nd floor',
  },
  {
    id: 'rm_main_lh11',
    name: 'LH - 11',
    code: 'Door 304',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh11 lh-11 lh - 11 door 304 lecture hall 11 2nd floor',
  },
  {
    id: 'rm_main_lh12',
    name: 'LH - 12',
    code: 'Door 306',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh12 lh-12 lh - 12 door 306 lecture hall 12 2nd floor',
  },
  {
    id: 'rm_main_lh13',
    name: 'LH - 13',
    code: 'Door 315',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_n',
    aliases: 'lh13 lh-13 lh - 13 door 315 lecture hall 13 2nd floor',
  },
  {
    id: 'rm_main_lh14',
    name: 'LH - 14',
    code: 'Door 317',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_n',
    aliases: 'lh14 lh-14 lh - 14 door 317 lecture hall 14 2nd floor',
  },
  {
    id: 'rm_main_lh15',
    name: 'LH - 15',
    code: 'Door 319',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh15 lh-15 lh - 15 door 319 lecture hall 15 2nd floor',
  },
  {
    id: 'rm_main_lh16',
    name: 'LH - 16',
    code: 'Door 322',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '750x985',
    nodeId: 'n_main_s',
    aliases: 'lh16 lh-16 lh - 16 door 322 lecture hall 16 2nd floor',
  },
  {
    id: 'rm_main_lh17',
    name: 'LH - 17',
    code: 'Door 324',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh17 lh-17 lh - 17 door 324 lecture hall 17 2nd floor',
  },
  {
    id: 'rm_main_lh18',
    name: 'LH - 18',
    code: 'Door 326',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh18 lh-18 lh - 18 door 326 lecture hall 18 2nd floor',
  },
  {
    id: 'rm_main_robotics_lab',
    name: 'Robotics Lab',
    code: 'Door 307, 308',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'ECE / Robotics',
    nodeId: 'n_main_e',
    aliases: 'robotics lab door 307 308 2nd floor',
  },
  {
    id: 'rm_main_hardware_lab',
    name: 'Hardware Lab',
    code: 'Door 310',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'CSE / ECE',
    nodeId: 'n_main_n',
    aliases: 'hardware lab door 310 2nd floor',
  },
  {
    id: 'rm_main_feynman_lab',
    name: "Feynman's Lab",
    code: 'Door 318',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'Research',
    nodeId: 'n_main_n',
    aliases: 'feynman feynmans lab door 318 2nd floor',
  },
  {
    id: 'rm_main_proj_320',
    name: 'Project Lab (West Wing)',
    code: 'Door 320, 321',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'Main Block',
    nodeId: 'n_main_s',
    aliases: 'project lab door 320 321 2nd floor',
  },
  {
    id: 'rm_main_adv_proj_lab',
    name: 'Advanced Project Lab',
    code: 'Door 325',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'Main Block',
    nodeId: 'n_main_s',
    aliases: 'advanced project lab door 325 2nd floor',
  },
  {
    id: 'rm_main_conf_2f',
    name: 'Conference Room (2nd Floor)',
    code: 'Door 309',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Hall',
    department: 'Main Block',
    nodeId: 'n_main_e',
    aliases: 'conference room door 309 2nd floor',
  },
  {
    id: 'rm_main_btech_proj_2f',
    name: 'B.Tech Project Lab & Project Lab (303)',
    code: 'Door 303 / 305',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'Main Block',
    nodeId: 'n_main_e',
    aliases: 'btech b.tech project lab door 303 305 2nd floor',
  },
  {
    id: 'rm_main_cs_faculty_2f',
    name: 'Faculty Room - CS & Staff Room CS-3 (2nd Floor)',
    code: 'Door 314 / 323 / 327',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Staff Room',
    department: 'CSE',
    nodeId: 'n_main_s',
    aliases: 'faculty room cs staff room cs-3 door 314 323 327 2nd floor',
  },

  // 3rd Floor (New Blueprint - Door Nos 401–428)
  {
    id: 'rm_main_lh20',
    name: 'LH - 20',
    code: 'Door 402',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Basic Sciences / Main Block',
    capacity: '980x985',
    nodeId: 'n_main_e',
    aliases: 'lh20 lh-20 lh - 20 door 402 lecture hall 20 3rd floor',
  },
  {
    id: 'rm_main_lh21',
    name: 'LH - 21',
    code: 'Door 404',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh21 lh-21 lh - 21 door 404 lecture hall 21 3rd floor',
  },
  {
    id: 'rm_main_lh22',
    name: 'LH - 22',
    code: 'Door 206',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_e',
    aliases: 'lh22 lh-22 lh - 22 lecture hall 22 3rd floor',
  },
  {
    id: 'rm_main_lh23',
    name: 'LH - 23',
    code: 'Door 415',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_n',
    aliases: 'lh23 lh-23 lh - 23 door 415 lecture hall 23 3rd floor',
  },
  {
    id: 'rm_main_lh24',
    name: 'LH - 24',
    code: 'Door 417',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_n',
    aliases: 'lh24 lh-24 lh - 24 door 417 lecture hall 24 3rd floor',
  },
  {
    id: 'rm_main_lh25',
    name: 'LH - 25',
    code: 'Door 419',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh25 lh-25 lh - 25 door 419 lecture hall 25 3rd floor',
  },
  {
    id: 'rm_main_lh26',
    name: 'LH - 26',
    code: 'Door 422',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '750x985',
    nodeId: 'n_main_s',
    aliases: 'lh26 lh-26 lh - 26 door 422 lecture hall 26 3rd floor',
  },
  {
    id: 'rm_main_lh27',
    name: 'LH - 27',
    code: 'Door 424',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh27 lh-27 lh - 27 door 424 lecture hall 27 3rd floor',
  },
  {
    id: 'rm_main_lh28',
    name: 'LH - 28',
    code: 'Door 426',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'Main Block',
    capacity: '985x985',
    nodeId: 'n_main_s',
    aliases: 'lh28 lh-28 lh - 28 door 426 lecture hall 28 3rd floor',
  },
  {
    id: 'rm_main_physics_lab_3f',
    name: 'Physics Lab (3rd Floor)',
    code: 'Door 418',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Basic Sciences',
    nodeId: 'n_main_n',
    aliases: 'physics lab door 418 3rd floor',
  },
  {
    id: 'rm_main_chemistry_lab_3f',
    name: 'Chemistry Lab (3rd Floor)',
    code: 'Door 420, 421',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Basic Sciences',
    nodeId: 'n_main_s',
    aliases: 'chemistry lab door 420 421 3rd floor',
  },
  {
    id: 'rm_main_env_lab_3f',
    name: 'Environmental Science Lab',
    code: 'Door 407, 408',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Basic Sciences',
    nodeId: 'n_main_e',
    aliases: 'environmental science lab door 407 408 3rd floor',
  },
  {
    id: 'rm_main_bs_research_lab',
    name: 'Basic Science Research Lab',
    code: 'Door 410',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Basic Sciences',
    nodeId: 'n_main_n',
    aliases: 'basic science research lab door 410 3rd floor',
  },
  {
    id: 'rm_main_language_lab',
    name: 'Language Lab',
    code: '3F East',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Basic Sciences & Humanities',
    nodeId: 'n_main_e',
    aliases: 'language lab english communication 3rd floor',
  },
  {
    id: 'rm_main_bs_lab_3f',
    name: 'Basic Science Lab (3rd Floor)',
    code: 'Door 425',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Basic Sciences',
    nodeId: 'n_main_s',
    aliases: 'basic science lab door 425 3rd floor',
  },
  {
    id: 'rm_main_seminar_3f',
    name: 'Seminar Room / Conf. Room (3rd Floor)',
    code: 'Door 409',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Hall',
    department: 'Basic Sciences',
    nodeId: 'n_main_e',
    aliases: 'seminar room conference room door 409 3rd floor',
  },
  {
    id: 'rm_main_btech_lab_3f',
    name: 'B.Tech Lab & Project Lab (3rd Floor)',
    code: 'Door 403 / 405',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Main Block',
    nodeId: 'n_main_e',
    aliases: 'btech b.tech lab project lab door 403 405 3rd floor',
  },
  {
    id: 'rm_main_bs_staff_3f',
    name: 'Basic Science Staff & Faculty Rooms (3rd Floor)',
    code: 'Door 401 / 414 / 423 / 427',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Staff Room',
    department: 'Basic Sciences',
    nodeId: 'n_main_s',
    aliases: 'basic science staff room bs-2 faculty room bs cs door 401 414 423 427 3rd floor',
  },

  // --- KE BLOCK (KURIAKOSE ELIAS BLOCK) ---
  {
    id: 'rm_ke_lobby',
    name: 'KE Block Grand Lobby & Student Atrium',
    code: 'KE-G01',
    buildingId: 'b_ke',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Amenity',
    department: 'KE Block',
    nodeId: 'n_ke',
    aliases: 'ke lobby entrance reception expo atrium',
  },
  {
    id: 'rm_ke_prog1',
    name: 'Foundations & C/Python Programming Lab',
    code: 'KE-004',
    buildingId: 'b_ke',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Lab',
    department: 'CSE',
    capacity: '72 terminals',
    nodeId: 'n_ke',
    aliases: 'programming lab python c coding ke004',
  },
  {
    id: 'rm_ke_lh1',
    name: 'KE LH - 1',
    code: 'KE LH - 1',
    buildingId: 'b_ke',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 1 ke lh-1 ke lecture hall 1 1st floor',
  },
  {
    id: 'rm_ke_lh2',
    name: 'KE LH - 2',
    code: 'KE LH - 2',
    buildingId: 'b_ke',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 2 ke lh-2 ke lecture hall 2 1st floor',
  },
  {
    id: 'rm_ke_lh3',
    name: 'KE LH - 3',
    code: 'KE LH - 3',
    buildingId: 'b_ke',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 3 ke lh-3 ke lecture hall 3 1st floor',
  },
  {
    id: 'rm_ke_cse_staff',
    name: 'CSE Department Staff Room & HOD Cabin',
    code: 'KE-101',
    buildingId: 'b_ke',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Staff Room',
    department: 'CSE',
    nodeId: 'n_ke',
    aliases: 'cse computer science staff room faculty cabin hod',
  },
  {
    id: 'rm_ke_dsa_lab',
    name: 'Data Structures, OS & Compiler Design Lab',
    code: 'KE-104',
    buildingId: 'b_ke',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'CSE',
    capacity: '68 terminals',
    nodeId: 'n_ke',
    aliases: 'dsa linux os compiler lab cse software lab',
  },
  {
    id: 'rm_ke_lh4',
    name: 'KE LH - 4',
    code: 'KE LH - 4',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 4 ke lh-4 ke lecture hall 4 2nd floor',
  },
  {
    id: 'rm_ke_lh5',
    name: 'KE LH - 5',
    code: 'KE LH - 5',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 5 ke lh-5 ke lecture hall 5 2nd floor',
  },
  {
    id: 'rm_ke_lh6',
    name: 'KE LH - 6',
    code: 'KE LH - 6',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 6 ke lh-6 ke lecture hall 6 2nd floor',
  },
  {
    id: 'rm_ke_ai_staff',
    name: 'AI & Data Science (AD) Staff Room',
    code: 'KE-201',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Staff Room',
    department: 'AI & DS',
    nodeId: 'n_ke',
    aliases: 'ai ds artificial intelligence data science staff room faculty',
  },
  {
    id: 'rm_ke_ml_lab',
    name: 'Machine Learning, Deep Learning & GPU Lab',
    code: 'KE-203',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'AI & DS',
    capacity: '64 workstations',
    nodeId: 'n_ke',
    aliases: 'ml dl ai gpu lab machine learning deep learning',
  },
  {
    id: 'rm_ke_net_lab',
    name: 'Computer Networks & Cybersecurity Lab',
    code: 'KE-205',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'CSE / Cyber',
    capacity: '60 terminals',
    nodeId: 'n_ke',
    aliases: 'networks cyber security ethical hacking lab',
  },
  {
    id: 'rm_ke_lh7',
    name: 'KE LH - 7',
    code: 'KE LH - 7',
    buildingId: 'b_ke',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 7 ke lh-7 ke lecture hall 7 3rd floor',
  },
  {
    id: 'rm_ke_lh8',
    name: 'KE LH - 8',
    code: 'KE LH - 8',
    buildingId: 'b_ke',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 8 ke lh-8 ke lecture hall 8 3rd floor',
  },
  {
    id: 'rm_ke_lh9',
    name: 'KE LH - 9',
    code: 'KE LH - 9',
    buildingId: 'b_ke',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 9 ke lh-9 ke lecture hall 9 3rd floor',
  },
  {
    id: 'rm_ke_csbs_staff',
    name: 'CSBS & IT Department Staff Room',
    code: 'KE-301',
    buildingId: 'b_ke',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Staff Room',
    department: 'CSBS / IT',
    nodeId: 'n_ke',
    aliases: 'csbs it staff room faculty cabin',
  },
  {
    id: 'rm_ke_cloud_lab',
    name: 'Cloud Computing, DevOps & DBMS Lab',
    code: 'KE-304',
    buildingId: 'b_ke',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'CSE / IT',
    capacity: '64 terminals',
    nodeId: 'n_ke',
    aliases: 'cloud devops dbms sql full stack lab',
  },
  {
    id: 'rm_ke_lh10',
    name: 'KE LH - 10',
    code: 'KE LH - 10',
    buildingId: 'b_ke',
    floor: 4,
    floorLabel: '4th Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 10 ke lh-10 ke lecture hall 10 4th floor',
  },
  {
    id: 'rm_ke_lh11',
    name: 'KE LH - 11',
    code: 'KE LH - 11',
    buildingId: 'b_ke',
    floor: 4,
    floorLabel: '4th Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 11 ke lh-11 ke lecture hall 11 4th floor',
  },
  {
    id: 'rm_ke_lh12',
    name: 'KE LH - 12',
    code: 'KE LH - 12',
    buildingId: 'b_ke',
    floor: 4,
    floorLabel: '4th Floor',
    category: 'Lecture Hall',
    department: 'KE Block',
    capacity: '75 seats',
    nodeId: 'n_ke',
    aliases: 'ke lh 12 ke lh-12 ke lecture hall 12 4th floor',
  },
  {
    id: 'rm_ke_auditorium',
    name: 'KE Auditorium',
    code: 'KE-TOP',
    buildingId: 'b_ke',
    floor: 5,
    floorLabel: 'Top Floor',
    category: 'Hall',
    department: 'KE Block Auditorium',
    capacity: '1,000 seats',
    nodeId: 'n_ke',
    aliases: 'ke auditorium top floor stage convocation cultural hackathon',
  },

  // --- PG BLOCK ---
  {
    id: 'rm_pg_gallery',
    name: 'Gallery Hall (Tiered Plenary & Seminar Hall)',
    code: 'PG-G01',
    buildingId: 'b_pg',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Hall',
    department: 'PG Block',
    capacity: '180 seats',
    nodeId: 'n_pg',
    aliases: 'gallery hall conference plenary registration seminar',
  },
  {
    id: 'rm_pg_staff',
    name: 'PG & Research Faculty Staff Room',
    code: 'PG-101',
    buildingId: 'b_pg',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Staff Room',
    department: 'M.Tech / Research',
    nodeId: 'n_pg',
    aliases: 'pg mtech staff room faculty research',
  },
  {
    id: 'rm_pg_vlsi_rob',
    name: 'Robotics, Automation & Signal Processing Labs',
    code: 'PG-104',
    buildingId: 'b_pg',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lab',
    department: 'M.Tech ECE/ME',
    capacity: '36 seats',
    nodeId: 'n_pg',
    aliases: 'robotics automation signal processing vlsi pg lab',
  },
  {
    id: 'rm_pg_rooms1',
    name: 'PG Lecture Halls (PG-106 to PG-109)',
    code: 'PG-106–109',
    buildingId: 'b_pg',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Lecture Hall',
    department: 'M.Tech',
    capacity: '40 seats each',
    nodeId: 'n_pg',
    aliases: 'pg106 pg107 pg108 lecture hall mtech classroom',
  },
  {
    id: 'rm_pg_kleinrock',
    name: 'KleinRock Lab (Browsing & High-Speed Lab)',
    code: 'PG-201',
    buildingId: 'b_pg',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'Central Computing',
    capacity: '80 terminals',
    nodeId: 'n_pg',
    aliases: 'kleinrock lab browsing center computer lab 2nd floor',
  },
  {
    id: 'rm_pg_iedc',
    name: 'RSET IEDC Incubator & IoT Tinkering Fab Lab',
    code: 'PG-204',
    buildingId: 'b_pg',
    floor: 2,
    floorLabel: '2nd Floor',
    category: 'Lab',
    department: 'IEDC / Innovation',
    capacity: '50 seats',
    nodeId: 'n_pg',
    aliases: 'iedc startup incubator tinkering iot fab lab 3d print',
  },
  {
    id: 'rm_pg_hpc',
    name: 'Data Analytics & HPC Server Research Lab',
    code: 'PG-302',
    buildingId: 'b_pg',
    floor: 3,
    floorLabel: '3rd Floor',
    category: 'Lab',
    department: 'Research Wing',
    capacity: '30 seats',
    nodeId: 'n_pg',
    aliases: 'hpc server data analytics research lab pg302',
  },
  {
    id: 'rm_pg_viva',
    name: 'PG Dissertation & Viva-Voce Hall',
    code: 'PG-401',
    buildingId: 'b_pg',
    floor: 4,
    floorLabel: '4th Floor',
    category: 'Lecture Hall',
    department: 'Doctoral & M.Tech',
    capacity: '45 seats',
    nodeId: 'n_pg',
    aliases: 'viva seminar doctoral phd conference pg401',
  },

  // --- MECHANICAL & CIVIL WORKSHOPS ---
  {
    id: 'rm_mech_workshop',
    name: 'Machine Tools, CNC & Production Workshop',
    code: 'WS-G01',
    buildingId: 'b_mech',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Lab',
    department: 'Mechanical (ME)',
    capacity: '60 students',
    nodeId: 'n_mech',
    aliases: 'machine tools lathe cnc welding carpentry foundry workshop',
  },
  {
    id: 'rm_mech_thermal',
    name: 'Heat Engines, Fluid Mechanics & Hydraulics Labs',
    code: 'WS-G04',
    buildingId: 'b_mech',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Lab',
    department: 'Mechanical / Civil',
    capacity: '50 students',
    nodeId: 'n_mech',
    aliases: 'heat engine thermal fluid mechanics hydraulics turbine lab',
  },
  {
    id: 'rm_civil_materials',
    name: 'Concrete, Geotechnical & Surveying Labs',
    code: 'WS-G07',
    buildingId: 'b_mech',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Lab',
    department: 'Civil (CE)',
    capacity: '45 students',
    nodeId: 'n_mech',
    aliases: 'strength of materials concrete geotech soil surveying lab',
  },
  {
    id: 'rm_mech_staff',
    name: 'Mechanical Staff Room & Engineering Drawing Hall',
    code: 'WS-101',
    buildingId: 'b_mech',
    floor: 1,
    floorLabel: '1st Floor',
    category: 'Staff Room',
    department: 'Mechanical (ME)',
    capacity: '70 drawing desks',
    nodeId: 'n_mech',
    aliases: 'mechanical staff room faculty drawing hall cad cam',
  },

  // --- CANTEEN & CHAVARA HALL ---
  {
    id: 'rm_canteen_hall',
    name: 'Main Student Cafeteria & Dining Hall',
    code: 'AM-G01',
    buildingId: 'b_canteen',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Amenity',
    department: 'Amenities',
    capacity: '320 seats',
    nodeId: 'n_canteen',
    aliases: 'cafeteria lunch meals tea coffee snacks dining canteen',
  },
  {
    id: 'rm_chavara_hall',
    name: 'Chavara Hall',
    code: 'CH-G01',
    buildingId: 'b_chavara',
    floor: 0,
    floorLabel: 'Ground Floor',
    category: 'Hall',
    department: 'Venues',
    capacity: '220 seats',
    nodeId: 'n_chavara',
    aliases: 'chavara hall auditorium seminar gathering venue',
  },
];

const FLOOR_LOCATIONS: CampusLocation[] = [
  {
    id: 'fl_main_0',
    name: 'Main Block · Ground Floor',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'main block ground floor 0f admin library',
    nodeId: 'n_main_e',
    buildingId: 'b_main',
    floor: 0,
    floorLabel: 'Ground Floor',
    hint: 'Main Academic Block · Ground Floor',
  },
  {
    id: 'fl_main_1',
    name: 'Main Block · 1st Floor (LH-1 to LH-4)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'main block 1st floor lh-1 lh-2 lh-3 lh-4 multimedia sunya',
    nodeId: 'n_main_e',
    buildingId: 'b_main',
    floor: 1,
    floorLabel: '1st Floor',
    hint: 'Main Academic Block · 1st Floor',
  },
  {
    id: 'fl_main_2',
    name: 'Main Block · 2nd Floor (LH-5 to LH-8)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'main block 2nd floor lh-5 lh-6 lh-7 lh-8 ccf',
    nodeId: 'n_main_e',
    buildingId: 'b_main',
    floor: 2,
    floorLabel: '2nd Floor',
    hint: 'Main Academic Block · 2nd Floor',
  },
  {
    id: 'fl_main_3',
    name: 'Main Block · 3rd Floor / Top (LH-9 to LH-12)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'main block 3rd top floor lh-9 lh-10 lh-11 lh-12 civil',
    nodeId: 'n_main_e',
    buildingId: 'b_main',
    floor: 3,
    floorLabel: '3rd Floor (Top)',
    hint: 'Main Academic Block · Top Floor',
  },
  {
    id: 'fl_ke_0',
    name: 'KE Block · Ground Floor',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'ke block ground floor 0f lobby',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    floor: 0,
    floorLabel: 'Ground Floor',
    hint: 'KE Block · Ground Floor',
  },
  {
    id: 'fl_ke_1',
    name: 'KE Block · 1st Floor (KE LH - 1 to 3)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'ke block 1st floor ke lh 1 2 3 cse',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    floor: 1,
    floorLabel: '1st Floor',
    hint: 'KE Block · 1st Floor',
  },
  {
    id: 'fl_ke_2',
    name: 'KE Block · 2nd Floor (KE LH - 4 to 6)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'ke block 2nd floor ke lh 4 5 6 ml ai',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    floor: 2,
    floorLabel: '2nd Floor',
    hint: 'KE Block · 2nd Floor',
  },
  {
    id: 'fl_ke_3',
    name: 'KE Block · 3rd Floor (KE LH - 7 to 9)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'ke block 3rd floor ke lh 7 8 9 cloud',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    floor: 3,
    floorLabel: '3rd Floor',
    hint: 'KE Block · 3rd Floor',
  },
  {
    id: 'fl_ke_4',
    name: 'KE Block · 4th Floor (KE LH - 10 to 12)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'ke block 4th floor ke lh 10 11 12',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    floor: 4,
    floorLabel: '4th Floor',
    hint: 'KE Block · 4th Floor',
  },
  {
    id: 'fl_ke_5',
    name: 'KE Block · Top Floor (KE Auditorium)',
    tag: 'Floor',
    kind: 'floor',
    aliases: 'ke block top floor ke auditorium',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    floor: 5,
    floorLabel: 'Top Floor',
    hint: 'KE Block · Top Floor',
  },
];

const BASE_LOCATIONS: CampusLocation[] = [
  {
    id: 'main_gate',
    name: 'Rajagiri Main Gate (Valley Rd)',
    tag: 'Entrance',
    kind: 'landmark',
    aliases: 'entrance gate security highway',
    nodeId: 'n_gate',
    buildingId: 'b_gate',
    hint: 'Primary entry off Rajagiri Valley Road (SE)',
  },
  {
    id: 'chavara_circle',
    name: 'Chavara Circle (Central Roundabout)',
    tag: 'Landmark',
    kind: 'landmark',
    aliases: 'roundabout plaza garden center',
    nodeId: 'n_circle',
    buildingId: null,
    hint: 'Circular landscaped roundabout inside Main Gate',
  },
  {
    id: 'main_block',
    name: 'Main Academic Block',
    tag: 'Academic Block',
    kind: 'landmark',
    aliases: 'admin office principal ug cse ece eee civil',
    nodeId: 'n_main_e',
    buildingId: 'b_main',
    hint: 'Triple-courtyard terracotta building · 4 Floors',
  },
  {
    id: 'pg_block',
    name: 'PG Block (IEDC & Research)',
    tag: 'Academic Block',
    kind: 'landmark',
    aliases: 'mtech ai ds kleinrock lab gallery hall',
    nodeId: 'n_pg',
    buildingId: 'b_pg',
    hint: 'NW of Main Block · Skybridge to Main & KE Blocks',
  },
  {
    id: 'ke_auditorium',
    name: 'KE Block & KE Auditorium',
    tag: 'Academic Block',
    kind: 'landmark',
    aliases: 'kuriakose elias ke auditorium stage top floor',
    nodeId: 'n_ke',
    buildingId: 'b_ke',
    hint: '7F Glass Landmark along Kadambrayar River',
  },
  {
    id: 'mech_labs',
    name: 'Mechanical & Civil Workshops',
    tag: 'Workshop Block',
    kind: 'landmark',
    aliases: 'workshop fluid heat engine civil mech',
    nodeId: 'n_mech',
    buildingId: 'b_mech',
    hint: 'West of Main Block beside Sports Playground',
  },
  {
    id: 'canteen',
    name: 'Campus Canteen & Cafeteria',
    tag: 'Dining',
    kind: 'landmark',
    aliases: 'food coffee ice cream snacks dining cafeteria',
    nodeId: 'n_canteen',
    buildingId: 'b_canteen',
    hint: 'North-East of Main Block along tree avenue',
  },
  {
    id: 'chavara_hall',
    name: 'Chavara Hall',
    tag: 'Venue',
    kind: 'landmark',
    aliases: 'chavara hall auditorium seminar event gathering',
    nodeId: 'n_chavara',
    buildingId: 'b_chavara',
    hint: 'Left (West) of Basketball & Outdoor Courts',
  },
  {
    id: 'sanjoe_hostel',
    name: "Sanjoe Men's Hostel (Towers 1 & 2)",
    tag: 'Hostel',
    kind: 'landmark',
    aliases: 'boys hostel mens hostel accommodation',
    nodeId: 'n_sanjoe',
    buildingId: 'b_sanjoe',
    hint: 'High-rise towers (9.99405°N, 76.36022°E)',
  },
  {
    id: 'rcmas_block',
    name: 'Rajagiri Management Block (RCMAS)',
    tag: 'Academic Block',
    kind: 'landmark',
    aliases: 'rcmas management bba bcom',
    nodeId: 'n_rcmas',
    buildingId: 'b_rcmas',
    hint: 'East side across Rajagiri Valley Road',
  },
  {
    id: 'playground',
    name: 'Rajagiri Playground & Stadium',
    tag: 'Sports',
    kind: 'landmark',
    aliases: 'football cricket ground stadium sports field',
    nodeId: 'n_ground',
    buildingId: null,
    hint: 'Football/Cricket field (SW)',
  },
  {
    id: 'bus_bay',
    name: 'College Bus Bay',
    tag: 'Transport',
    kind: 'landmark',
    aliases: 'bus bay parking college bus stop transport plaza',
    nodeId: 'n_busbay',
    buildingId: null,
    hint: 'South-West of Main Block via Parking Avenue',
  },
  {
    id: 'visitor_parking',
    name: 'Visitor Parking Area',
    tag: 'Parking',
    kind: 'landmark',
    aliases: 'car park visitor parking vehicle zone south avenue',
    nodeId: 'n_parking',
    buildingId: null,
    hint: 'South of Main Block Avenue in the open lawn behind the road',
  },
  {
    id: 'basketball_court',
    name: 'Basketball & Outdoor Courts',
    tag: 'Sports',
    kind: 'landmark',
    aliases: 'basketball volleyball courts',
    nodeId: 'n_courts',
    buildingId: null,
    hint: '170m West of Sanjoe 2 Hostel',
  },
  {
    id: 'campus_pond',
    name: 'Central Campus Pond & Park',
    tag: 'Landmark',
    kind: 'landmark',
    aliases: 'pond garden park lake',
    nodeId: 'n_pond',
    buildingId: null,
    hint: 'Landscaped pond between Main Block & Circle',
  },
];

const ROOM_LOCATIONS: CampusLocation[] = CAMPUS_ROOMS.map((room) => {
  const b = BUILDINGS.find((x) => x.id === room.buildingId);
  return {
    id: room.id,
    name: room.code && room.name !== room.code ? `${room.name} (${room.code})` : room.name,
    tag: room.category,
    kind: room.category,
    aliases: `${room.aliases} ${room.code ?? ''} ${room.department ?? ''} ${b?.shortName ?? ''}`,
    nodeId: room.nodeId,
    buildingId: room.buildingId,
    floor: room.floor,
    floorLabel: room.floorLabel,
    roomId: room.id,
    hint: `${b?.shortName ?? 'Campus'} · ${room.floorLabel}${room.capacity ? ` · ${room.capacity}` : ''}`,
  };
});

export const LOCATIONS: CampusLocation[] = [...BASE_LOCATIONS, ...FLOOR_LOCATIONS, ...ROOM_LOCATIONS];

// =========================================================================
// WALKABLE CAMPUS NAVIGATION GRAPH (Aligned to Georeferenced Layout)
// =========================================================================
export const GRAPH_NODES: Record<string, GraphNode> = {
  n_gate: { x: 96, y: -68, name: 'Rajagiri Main Gate' },
  n_circle: { x: 62, y: -32, name: 'Chavara Circle Roundabout' },
  n_park_jct: { x: 30, y: -46, name: 'Parking Avenue Junction' },
  n_parking: { x: 30, y: -68, name: 'Visitor Parking Area' },
  n_pond: { x: 46, y: -18, name: 'Campus Pond & Garden Path' },
  n_main_e: { x: 44, y: -5, name: 'Main Block East Portico' },
  n_main_s: { x: -16, y: -46, name: 'Main Block South Avenue' },
  n_main_n: { x: -16, y: 34, name: 'Main Block North Courtyard' },
  n_busbay_e: { x: -40, y: -52, name: 'Bus Bay Entrance' },
  n_busbay: { x: -66, y: -52, name: 'College Bus Bay' },
  n_mech: { x: -118, y: -62, name: 'Mechanical & Civil Workshops' },
  n_ground: { x: -96, y: -96, name: 'Rajagiri Sports Playground' },
  n_pg: { x: -74, y: 20, name: 'PG Block Entrance' },
  n_ke: { x: -116, y: 34, name: 'KE Block & KE Auditorium Lobby' },
  n_ke_ramp: { x: -86, y: 66, name: 'PG–KE Accessible Ramp Walkway' },
  n_canteen: { x: 22, y: 26, name: 'Campus Canteen' },
  n_chavara: { x: -10, y: 76, name: 'Chavara Hall' },
  n_steps: { x: 4, y: 16, name: 'Central Grove Stair Shortcut' },
  n_courts: { x: 32, y: 94, name: 'Basketball Court' },
  n_valley_jct: { x: 92, y: 4, name: 'Rajagiri Valley Avenue Junction' },
  n_grove_e: { x: 108, y: 58, name: 'Hostel Avenue' },
  n_sanjoe: { x: 146, y: 92, name: "Sanjoe Men's Hostel" },
  n_rcmas: { x: 208, y: 52, name: 'Management Block (RCMAS)' },
};

export const GRAPH_EDGES: [string, string, boolean][] = [
  ['n_gate', 'n_circle', true],
  ['n_gate', 'n_valley_jct', true],
  ['n_circle', 'n_pond', true],
  ['n_circle', 'n_park_jct', true],
  ['n_circle', 'n_valley_jct', true],
  ['n_park_jct', 'n_parking', true],
  ['n_park_jct', 'n_main_s', true],
  ['n_pond', 'n_main_e', true],
  ['n_main_e', 'n_main_s', true],
  ['n_main_e', 'n_main_n', true],
  ['n_main_s', 'n_busbay_e', true],
  ['n_busbay_e', 'n_busbay', true],
  ['n_busbay', 'n_mech', true],
  ['n_busbay', 'n_ground', true],
  ['n_mech', 'n_ground', true],
  ['n_mech', 'n_pg', true],
  ['n_mech', 'n_ke', true],
  ['n_pg', 'n_ke', true],
  ['n_pg', 'n_main_n', true],
  ['n_pg', 'n_ke_ramp', true],
  ['n_ke', 'n_ke_ramp', true],
  ['n_ke_ramp', 'n_chavara', true],
  ['n_main_n', 'n_steps', false],
  ['n_steps', 'n_canteen', false],
  ['n_main_n', 'n_canteen', true],
  ['n_main_n', 'n_chavara', true],
  ['n_canteen', 'n_chavara', true],
  ['n_chavara', 'n_courts', true],
  ['n_canteen', 'n_courts', true],
  ['n_canteen', 'n_valley_jct', true],
  ['n_courts', 'n_grove_e', true],
  ['n_valley_jct', 'n_grove_e', true],
  ['n_valley_jct', 'n_rcmas', true],
  ['n_grove_e', 'n_sanjoe', true],
  ['n_grove_e', 'n_rcmas', true],
];

// Tropical tree clusters (x, y, radius, type: 'canopy' | 'palm')
export const TREE_CLUSTERS: [number, number, number, 'canopy' | 'palm'][] = [
  // Central green grove between Main Block, Canteen & Courts
  [2, 54, 10, 'canopy'],
  [54, 34, 11, 'canopy'],
  [66, 52, 10, 'canopy'],
  [56, 72, 11, 'canopy'],
  [76, 80, 12, 'canopy'],
  [-36, 54, 10, 'canopy'],
  [-52, 62, 11, 'canopy'],
  // Palms & trees around Chavara Circle & Campus Pond
  [62, -32, 7, 'palm'],
  [48, -26, 6, 'canopy'],
  [78, -14, 8, 'palm'],
  [124, -38, 10, 'canopy'],
  [144, -18, 9, 'canopy'],
  [158, 14, 10, 'canopy'],
  // Kadambrayar riverfront trees & mangroves
  [-176, 86, 11, 'canopy'],
  [-154, 104, 12, 'canopy'],
  [-128, 124, 11, 'canopy'],
  [-92, 130, 12, 'canopy'],
  [-56, 134, 11, 'canopy'],
  [58, 132, 11, 'canopy'],
  [88, 140, 11, 'canopy'],
  [116, 128, 10, 'canopy'],
  // Palms near Playground & Bus Bay
  [-136, -98, 7, 'palm'],
  [-142, -118, 7, 'palm'],
  [-42, -96, 8, 'palm'],
  [-14, -84, 9, 'canopy'],
  // Hostel & RBS perimeter trees
  [222, 92, 10, 'canopy'],
  [254, 102, 10, 'canopy'],
  [-74, 184, 10, 'canopy'],
  [36, 198, 10, 'canopy'],
];

export const POPULAR_PRESETS: { label: string; src: string; dst: string }[] = [
  { label: 'Main Gate → KE Block', src: 'main_gate', dst: 'ke_auditorium' },
  { label: 'Chavara Circle → Bus Bay', src: 'chavara_circle', dst: 'bus_bay' },
  { label: 'Main Block → KleinRock Lab', src: 'main_block', dst: 'rm_pg_kleinrock' },
  { label: 'Chavara Circle → ML/GPU Lab', src: 'chavara_circle', dst: 'rm_ke_ml_lab' },
  { label: 'Sanjoe Hostel → Canteen', src: 'sanjoe_hostel', dst: 'canteen' },
  { label: 'Main Gate → CSE Staff Room', src: 'main_gate', dst: 'rm_ke_cse_staff' },
];

const ADJ: Record<string, { to: string; dist: number; accessible: boolean }[]> = {};
Object.keys(GRAPH_NODES).forEach((k) => {
  ADJ[k] = [];
});
GRAPH_EDGES.forEach(([a, b, accessible]) => {
  const na = GRAPH_NODES[a];
  const nb = GRAPH_NODES[b];
  const dist = Math.hypot(nb.x - na.x, nb.y - na.y);
  ADJ[a].push({ to: b, dist, accessible });
  ADJ[b].push({ to: a, dist, accessible });
});

export function findOptimalPath(
  startNode: string,
  endNode: string,
  mode: RouteMode = 'shortest'
): RouteResult | null {
  if (!GRAPH_NODES[startNode] || !GRAPH_NODES[endNode]) return null;
  if (startNode === endNode) return { nodes: [startNode], distance: 0 };

  const distMap: Record<string, number> = {};
  const prev: Record<string, string | undefined> = {};
  const visited = new Set<string>();
  const pq: { id: string; f: number }[] = [];

  Object.keys(GRAPH_NODES).forEach((k) => {
    distMap[k] = Infinity;
  });
  distMap[startNode] = 0;

  const heuristic = (id: string) => {
    const a = GRAPH_NODES[id];
    const b = GRAPH_NODES[endNode];
    return Math.hypot(b.x - a.x, b.y - a.y);
  };
  pq.push({ id: startNode, f: heuristic(startNode) });

  while (pq.length > 0) {
    pq.sort((a, b) => a.f - b.f);
    const curr = pq.shift()!.id;
    if (visited.has(curr)) continue;
    visited.add(curr);
    if (curr === endNode) break;

    for (const edge of ADJ[curr]) {
      if (mode === 'accessible' && !edge.accessible) continue;
      const nd = distMap[curr] + edge.dist;
      if (nd < distMap[edge.to]) {
        distMap[edge.to] = nd;
        prev[edge.to] = curr;
        pq.push({ id: edge.to, f: nd + heuristic(edge.to) });
      }
    }
  }

  if (!Number.isFinite(distMap[endNode])) return null;
  const nodes: string[] = [];
  let cur: string | undefined = endNode;
  while (cur) {
    nodes.unshift(cur);
    cur = prev[cur];
  }
  return { nodes, distance: distMap[endNode] };
}

export function buildDirections(
  pathNodes: string[],
  srcLoc: CampusLocation,
  dstLoc: CampusLocation,
  mode: RouteMode = 'shortest'
): RouteStep[] {
  const srcRoom = srcLoc.roomId ? CAMPUS_ROOMS.find((r) => r.id === srcLoc.roomId) : null;
  const dstRoom = dstLoc.roomId ? CAMPUS_ROOMS.find((r) => r.id === dstLoc.roomId) : null;
  const liftWord = mode === 'accessible' ? 'elevator' : 'stairs or elevator';

  if (pathNodes.length === 1) {
    const steps: RouteStep[] = [];
    if (srcRoom && dstRoom && srcRoom.floor !== dstRoom.floor) {
      steps.push({
        nodeId: pathNodes[0],
        text: `Leave ${srcRoom.name} (${srcRoom.floorLabel}) and take the ${liftWord} to ${dstRoom.floorLabel}.`,
        dist: 0,
        indoor: true,
      });
    }
    steps.push({
      nodeId: pathNodes[0],
      text: `Arrive at ${dstLoc.name}.`,
      dist: 0,
      indoor: !!dstRoom,
    });
    return steps;
  }

  const steps: RouteStep[] = [];
  if (srcRoom && srcRoom.floor > 0) {
    steps.push({
      nodeId: pathNodes[0],
      text: `Exit ${srcRoom.name} (${srcRoom.floorLabel}) and take the ${liftWord} down to the Ground Floor exit.`,
      dist: 0,
      indoor: true,
    });
  }

  const bearing = (dx: number, dy: number) => {
    const deg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
    return [
      'North',
      'North-East',
      'East',
      'South-East',
      'South',
      'South-West',
      'West',
      'North-West',
    ][Math.round(deg / 45) % 8];
  };

  for (let i = 0; i < pathNodes.length - 1; i++) {
    const a = GRAPH_NODES[pathNodes[i]];
    const b = GRAPH_NODES[pathNodes[i + 1]];
    const d = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
    const dir = bearing(b.x - a.x, b.y - a.y);
    let action =
      i === 0
        ? `Start from ${a.name} and walk ${dir} toward ${b.name}`
        : `Head ${dir} along the campus pathway to ${b.name}`;

    if (i < pathNodes.length - 2) {
      const c = GRAPH_NODES[pathNodes[i + 2]];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
      const ang = (Math.atan2(cross, dot) * 180) / Math.PI;
      if (ang > 28) action += ' (then turn left)';
      else if (ang < -28) action += ' (then turn right)';
    }
    steps.push({ nodeId: pathNodes[i + 1], text: action, dist: d });
  }

  if (dstRoom) {
    const building = BUILDINGS.find((b) => b.id === dstRoom.buildingId);
    if (dstRoom.floor > 0) {
      steps.push({
        nodeId: pathNodes[pathNodes.length - 1],
        text: `Enter ${building?.shortName ?? 'the building'} and take the ${liftWord} to ${dstRoom.floorLabel} → ${dstRoom.name}.`,
        dist: 0,
        indoor: true,
      });
    } else {
      steps.push({
        nodeId: pathNodes[pathNodes.length - 1],
        text: `Enter ${building?.shortName ?? 'the building'} Ground Floor → ${dstRoom.name}.`,
        dist: 0,
        indoor: true,
      });
    }
  } else {
    steps.push({
      nodeId: pathNodes[pathNodes.length - 1],
      text: `Arrive at ${dstLoc.name}${dstLoc.hint ? ` — ${dstLoc.hint}` : ''}`,
      dist: 0,
    });
  }

  return steps;
}

export function filterLocations(query: string): CampusLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return LOCATIONS;
  return LOCATIONS.filter(
    (loc) =>
      loc.name.toLowerCase().includes(q) ||
      loc.tag.toLowerCase().includes(q) ||
      loc.aliases.toLowerCase().includes(q) ||
      loc.hint.toLowerCase().includes(q)
  );
}
