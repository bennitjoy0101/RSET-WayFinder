import {
  BUILDINGS,
  CAMPUS_ROOMS,
  CampusLocation,
  GRAPH_NODES,
  RouteStep,
  findOptimalPath,
} from './campusData';

export type FloorRoomKind =
  | 'lecture'
  | 'lab'
  | 'hall'
  | 'staff'
  | 'admin'
  | 'amenity'
  | 'courtyard'
  | 'auditorium';

export type DoorSide = 'N' | 'S' | 'E' | 'W';

export interface FloorRoomBox {
  id: string;
  roomId?: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: FloorRoomKind;
  navNodeId?: string;
  doorSide?: DoorSide;
}

export interface FloorStaircase {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  navNodeId: string;
  hasUp: boolean;
  hasDown: boolean;
}

export interface FloorExitDoor {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  navNodeId: string;
}

export interface FloorSkybridge {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  navNodeId: string;
  targetBuildingId: string;
  targetFloor: number;
  targetX: number;
  targetY: number;
}

export interface FloorPlanData {
  buildingId: string;
  explorerPlaceId: string;
  buildingName: string;
  floor: number;
  floorLabel: string;
  widthM: number;
  heightM: number;
  blueprintImageSrc?: string;
  useBlueprintStyle?: boolean;
  corridors: { x: number; y: number; w: number; h: number }[];
  rooms: FloorRoomBox[];
  stairs: FloorStaircase[];
  exits: FloorExitDoor[];
  skybridges: FloorSkybridge[];
  nodes: Record<string, { x: number; y: number; label?: string }>;
  edges: [string, string][];
}

export interface IndoorNavTarget {
  id: string;
  name: string;
  shortLabel: string;
  explorerPlaceId: string;
  buildingId: string;
  floor: number;
  floorLabel: string;
  roomId?: string;
  kind: 'floor' | 'room';
  categoryLabel: string;
  aliases: string;
}

export interface IndoorPathSegment {
  buildingId: string;
  floor: number;
  pts: [number, number][];
}

export interface UnifiedNavigationPlan {
  srcBuildingId: string | null;
  srcFloor: number | null;
  dstBuildingId: string | null;
  dstFloor: number | null;
  dstEntranceNodeId: string;
  usesSkybridge: boolean;
  buildingChain: string[];
  outdoorNodes: string[];
  outdoorDistance: number;
  totalDistance: number;
  steps: RouteStep[];
  indoorSegments: IndoorPathSegment[];
  srcStartPoint: { buildingId: string; floor: number; x: number; y: number } | null;
  dstEndPoint: { buildingId: string; floor: number; x: number; y: number } | null;
}

export const BUILDING_TO_EXPLORER_PLACE: Record<string, string> = {
  b_main: 'main',
  b_ke: 'ke',
  b_pg: 'pg',
  b_canteen: 'canteen',
  b_chavara: 'chavara',
};

export const EXPLORER_PLACE_TO_BUILDING: Record<string, string> = {
  main: 'b_main',
  ke: 'b_ke',
  pg: 'b_pg',
  canteen: 'b_canteen',
  chavara: 'b_chavara',
};

function buildMainBlockFloor(floor: number): FloorPlanData {
  const floorLabels = ['Ground Floor', '1st Floor', '2nd Floor', '3rd Floor'];
  const blueprintImages: Record<number, string> = {
    1: '/assets/aistudio/1_f61e464d.png',
    2: '/assets/aistudio/2_8d5b0710.png',
    3: '/assets/aistudio/3_eb2aa859.png',
  };

  // All 4 staircases matching the exact positions on the 96x72 Main Building blueprint
  const stairSC: FloorStaircase = {
    id: 'stair_sc',
    label: 'South Stairs',
    x: 43.8,
    y: 49.8,
    w: 4.8,
    h: 5.2,
    navNodeId: 'n_stair_sc',
    hasUp: floor < 3,
    hasDown: floor > 0,
  };
  const stairNC: FloorStaircase = {
    id: 'stair_nc',
    label: 'North Stairs',
    x: 44.2,
    y: 17.2,
    w: 4.6,
    h: 5.0,
    navNodeId: 'n_stair_nc',
    hasUp: floor < 3,
    hasDown: floor > 0,
  };
  const stairE: FloorStaircase = {
    id: 'stair_e',
    label: 'East Stairs',
    x: 63.0,
    y: 24.8,
    w: 5.0,
    h: 3.6,
    navNodeId: 'n_stair_e',
    hasUp: floor < 3,
    hasDown: floor > 0,
  };
  const stairW: FloorStaircase = {
    id: 'stair_w',
    label: 'West Stairs',
    x: 23.2,
    y: 44.2,
    w: 5.2,
    h: 3.8,
    navNodeId: 'n_stair_w',
    hasUp: floor < 3,
    hasDown: floor > 0,
  };

  // Passages framing the Central Courtyard and 4 Octagonal Courtyards
  const corridors = [
    { x: 20, y: 21.8, w: 51, h: 2.8 },
    { x: 19, y: 47.4, w: 52, h: 2.8 },
    { x: 31.4, y: 21.8, w: 2.6, h: 28.4 },
    { x: 57.6, y: 21.8, w: 2.8, h: 28.4 },
    { x: 19.2, y: 12.2, w: 15.2, h: 11.4 },
    { x: 57.6, y: 12.2, w: 13.4, h: 11.4 },
    { x: 18.8, y: 48.2, w: 14.2, h: 11.8 },
    { x: 57.6, y: 48.2, w: 13.6, h: 11.8 },
  ];

  // Connected corridor navigation graph aligned to the passages on the new blueprints
  const nodes: Record<string, { x: number; y: number; label?: string }> = {
    // Central courtyard ring passages
    c_nw: { x: 32.6, y: 23.0 },
    c_nc: { x: 46.2, y: 23.0 },
    c_ne: { x: 59.0, y: 23.0 },
    c_w_mid: { x: 32.6, y: 36.0 },
    c_e_mid: { x: 59.0, y: 36.0 },
    c_sw: { x: 32.6, y: 48.8 },
    c_sc: { x: 46.2, y: 48.8 },
    c_se: { x: 59.0, y: 48.8 },

    // Staircases
    n_stair_sc: { x: 46.2, y: 51.4, label: 'South-Central Stairs' },
    n_stair_nc: { x: 46.4, y: 19.8, label: 'North-Central Stairs' },
    n_stair_e: { x: 64.2, y: 26.2, label: 'East Stairs' },
    n_stair_w: { x: 25.8, y: 46.6, label: 'West Stairs' },

    // Top-left wing ring
    p_tl_e: { x: 33.4, y: 18.0 },
    p_tl_ne: { x: 32.8, y: 13.6 },
    p_tl_n: { x: 27.6, y: 11.8 },
    p_tl_nw: { x: 21.4, y: 13.6 },
    p_tl_w: { x: 20.0, y: 18.0 },
    p_tl_sw: { x: 20.4, y: 23.0 },
    p_tl_s: { x: 27.5, y: 23.6 },

    // Top-right wing ring
    p_tr_w: { x: 58.2, y: 18.0 },
    p_tr_nw: { x: 59.0, y: 13.6 },
    p_tr_n: { x: 64.5, y: 12.6 },
    p_tr_ne: { x: 69.8, y: 14.8 },
    p_tr_se: { x: 69.8, y: 23.0 },
    p_tr_s: { x: 64.2, y: 23.6 },

    // Bottom-left wing ring
    p_sw_top: { x: 25.8, y: 48.8 },
    p_bl_nw: { x: 19.4, y: 50.2 },
    p_bl_w: { x: 18.6, y: 54.0 },
    p_bl_sw: { x: 19.8, y: 58.4 },
    p_bl_s: { x: 26.0, y: 59.2 },
    p_bl_se: { x: 32.0, y: 58.4 },
    p_bl_e: { x: 32.6, y: 54.2 },

    // Bottom-right Lobby ring + East Portico Exit
    p_se_top: { x: 64.2, y: 48.8 },
    p_lobby_nw: { x: 59.0, y: 50.6 },
    p_lobby_w: { x: 58.2, y: 54.8 },
    p_lobby_sw: { x: 59.8, y: 58.8 },
    p_lobby_s: { x: 64.4, y: 59.2 },
    p_lobby_se: { x: 69.4, y: 58.6 },
    p_lobby_e: { x: 70.4, y: 54.4 },
    p_lobby_ne: { x: 69.4, y: 50.2 },
    n_exit_e: { x: 75.5, y: 54.0, label: 'Main Portico Exit' },

    // 2nd Floor Skywalk-1 to PG Block (Top Center)
    n_sky_pg: { x: 46.4, y: 4.5, label: 'Skywalk-1 to PG Block' },
  };

  const edges: [string, string][] = [
    // Central ring
    ['c_nw', 'c_nc'],
    ['c_nc', 'c_ne'],
    ['c_nw', 'c_w_mid'],
    ['c_w_mid', 'c_sw'],
    ['c_ne', 'c_e_mid'],
    ['c_e_mid', 'c_se'],
    ['c_sw', 'c_sc'],
    ['c_sc', 'c_se'],

    // Stair connections
    ['c_sc', 'n_stair_sc'],
    ['c_nc', 'n_stair_nc'],
    ['c_nc', 'n_sky_pg'],
    ['p_tr_s', 'n_stair_e'],
    ['p_sw_top', 'n_stair_w'],

    // Top-left ring
    ['c_nw', 'p_tl_e'],
    ['p_tl_e', 'p_tl_ne'],
    ['p_tl_ne', 'p_tl_n'],
    ['p_tl_n', 'p_tl_nw'],
    ['p_tl_nw', 'p_tl_w'],
    ['p_tl_w', 'p_tl_sw'],
    ['p_tl_sw', 'p_tl_s'],
    ['p_tl_s', 'c_nw'],

    // Top-right ring
    ['c_ne', 'p_tr_w'],
    ['p_tr_w', 'p_tr_nw'],
    ['p_tr_nw', 'p_tr_n'],
    ['p_tr_n', 'p_tr_ne'],
    ['p_tr_ne', 'p_tr_se'],
    ['p_tr_se', 'p_tr_s'],
    ['p_tr_s', 'c_ne'],

    // Bottom-left ring
    ['c_sw', 'p_sw_top'],
    ['p_sw_top', 'p_bl_nw'],
    ['p_bl_nw', 'p_bl_w'],
    ['p_bl_w', 'p_bl_sw'],
    ['p_bl_sw', 'p_bl_s'],
    ['p_bl_s', 'p_bl_se'],
    ['p_bl_se', 'p_bl_e'],
    ['p_bl_e', 'c_sw'],

    // Bottom-right Lobby ring & Portico Exit
    ['c_se', 'p_se_top'],
    ['c_se', 'p_lobby_nw'],
    ['p_se_top', 'p_lobby_ne'],
    ['p_lobby_nw', 'p_lobby_w'],
    ['p_lobby_w', 'p_lobby_sw'],
    ['p_lobby_sw', 'p_lobby_s'],
    ['p_lobby_s', 'p_lobby_se'],
    ['p_lobby_se', 'p_lobby_e'],
    ['p_lobby_e', 'p_lobby_ne'],
    ['p_lobby_e', 'n_exit_e'],
  ];

  const courtyards: FloorRoomBox[] = [
    { id: 'cy_main', label: 'Central Courtyard', x: 34.2, y: 24.6, w: 23.2, h: 22.8, kind: 'courtyard' },
    { id: 'cy_tl', label: 'Open Courtyard', x: 20.6, y: 12.6, w: 12.2, h: 10.6, kind: 'courtyard' },
    { id: 'cy_tr', label: 'Open Courtyard', x: 58.6, y: 12.6, w: 11.8, h: 10.6, kind: 'courtyard' },
    { id: 'cy_bl', label: 'Open Courtyard', x: 19.0, y: 49.4, w: 12.4, h: 10.8, kind: 'courtyard' },
    { id: 'cy_br', label: 'Main Lobby', x: 58.6, y: 49.4, w: 11.6, h: 10.8, kind: 'courtyard' },
  ];

  let rooms: FloorRoomBox[] = [];
  if (floor === 0) {
    rooms = [
      ...courtyards,
      { id: 'r_gf_lhm5', roomId: 'rm_main_s1s2_lh', label: 'LH - M05', sublabel: 'First Year UG', x: 14.5, y: 5.2, w: 9.5, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_nw', doorSide: 'S' },
      { id: 'r_gf_diglib', roomId: 'rm_main_library', label: 'Digital Library', sublabel: 'Knowledge Ctr', x: 24.0, y: 2.3, w: 7.5, h: 8.9, kind: 'amenity', navNodeId: 'p_tl_n', doorSide: 'S' },
      { id: 'r_gf_lhm4', roomId: 'rm_main_s1s2_lh', label: 'LH - M04', sublabel: '70 seats', x: 31.5, y: 5.2, w: 9.0, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_ne', doorSide: 'S' },
      { id: 'r_gf_lib', roomId: 'rm_main_library', label: 'Central Library', sublabel: 'M-G04 · 220 seats', x: 51.0, y: 5.2, w: 16.5, h: 8.4, kind: 'amenity', navNodeId: 'p_tr_nw', doorSide: 'S' },
      { id: 'r_gf_principal', roomId: 'rm_main_admin', label: "Principal's Office", sublabel: 'M-G01', x: 67.5, y: 5.2, w: 11.0, h: 9.5, kind: 'admin', navNodeId: 'p_tr_ne', doorSide: 'W' },
      { id: 'r_gf_chem', roomId: 'rm_main_phy_chem', label: 'Chemistry Lab', sublabel: 'M-G12', x: 9.5, y: 14.2, w: 10.7, h: 7.3, kind: 'lab', navNodeId: 'p_tl_w', doorSide: 'E' },
      { id: 'r_gf_lhm6', roomId: 'rm_main_s1s2_lh', label: 'LH - M06', sublabel: 'First Year UG', x: 13.0, y: 21.5, w: 10.0, h: 9.0, kind: 'lecture', navNodeId: 'p_tl_sw', doorSide: 'E' },
      { id: 'r_gf_phy', roomId: 'rm_main_phy_chem', label: 'Physics Lab', sublabel: 'M-G12 · 60 seats', x: 23.2, y: 24.5, w: 8.4, h: 19.5, kind: 'lab', navNodeId: 'p_tl_s', doorSide: 'N' },
      { id: 'r_gf_bsh', roomId: 'rm_main_bsh_staff', label: 'BSH Staff Room', sublabel: 'M-G15', x: 34.2, y: 14.2, w: 6.3, h: 8.0, kind: 'staff', navNodeId: 'p_tl_e', doorSide: 'S' },
      { id: 'r_gf_adm', roomId: 'rm_main_admin', label: 'Admissions & Office', sublabel: 'Reception', x: 48.8, y: 14.2, w: 9.2, h: 8.0, kind: 'admin', navNodeId: 'p_tr_w', doorSide: 'S' },
      { id: 'r_gf_admin_e', roomId: 'rm_main_admin', label: 'Admin Wing', sublabel: 'M-G01', x: 68.0, y: 22.0, w: 9.2, h: 6.5, kind: 'admin', navNodeId: 'p_tr_se', doorSide: 'W' },
      { id: 'r_gf_cgpu', roomId: 'rm_main_cgpu', label: 'CGPU Placement', sublabel: 'M-G08', x: 60.0, y: 28.5, w: 8.0, h: 19.0, kind: 'admin', navNodeId: 'p_se_top', doorSide: 'S' },
      { id: 'r_gf_lhm3', roomId: 'rm_main_s1s2_lh', label: 'LH - M03', sublabel: '70 seats', x: 68.0, y: 41.2, w: 9.2, h: 8.6, kind: 'lecture', navNodeId: 'p_lobby_ne', doorSide: 'S' },
      { id: 'r_gf_bsh2', roomId: 'rm_main_bsh_staff', label: 'First Year Staff', sublabel: 'BSH-2', x: 8.5, y: 49.5, w: 10.0, h: 8.0, kind: 'staff', navNodeId: 'p_bl_w', doorSide: 'E' },
      { id: 'r_gf_lhm7', roomId: 'rm_main_s1s2_lh', label: 'LH - M07', sublabel: '70 seats', x: 11.4, y: 58.0, w: 10.0, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_sw', doorSide: 'N' },
      { id: 'r_gf_lhm8', roomId: 'rm_main_s1s2_lh', label: 'LH - M08', sublabel: '70 seats', x: 30.6, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_se', doorSide: 'N' },
      { id: 'r_gf_lhm1', roomId: 'rm_main_s1s2_lh', label: 'LH - M01', sublabel: '70 seats', x: 51.0, y: 58.0, w: 9.0, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_sw', doorSide: 'N' },
      { id: 'r_gf_lhm2', roomId: 'rm_main_s1s2_lh', label: 'LH - M02', sublabel: '70 seats', x: 68.0, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_se', doorSide: 'N' },
    ];
  } else if (floor === 1) {
    rooms = [
      ...courtyards,
      { id: 'r_1f_lh5', roomId: 'rm_main_lh5', label: 'LH - 5', sublabel: 'Door 217', x: 14.5, y: 5.2, w: 9.5, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_nw' },
      { id: 'r_1f_res_n', roomId: 'rm_main_hercules_lab', label: 'Research Project', sublabel: '1st Floor', x: 24.0, y: 2.3, w: 7.5, h: 8.9, kind: 'lab', navNodeId: 'p_tl_n' },
      { id: 'r_1f_lh4', roomId: 'rm_main_lh4', label: 'LH - 4', sublabel: 'Door 215', x: 31.5, y: 5.2, w: 9.0, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_ne' },
      { id: 'r_1f_data', roomId: 'rm_main_data_lab', label: '(D)ata Lab', sublabel: 'Door 216', x: 51.0, y: 5.2, w: 16.5, h: 8.4, kind: 'lab', navNodeId: 'p_tr_nw' },
      { id: 'r_1f_db', roomId: 'rm_main_db_photon_lab', label: 'Database / Photon Lab', sublabel: 'Door 210', x: 67.5, y: 5.2, w: 11.0, h: 14.0, kind: 'lab', navNodeId: 'p_tr_ne' },
      { id: 'r_1f_inet', roomId: 'rm_main_internet_1f', label: 'Internet Lab', sublabel: '1F East', x: 77.0, y: 14.5, w: 4.0, h: 8.0, kind: 'lab', navNodeId: 'p_tr_ne' },
      { id: 'r_1f_bohr', roomId: 'rm_main_bohr_lab', label: 'Bohr Lab', sublabel: 'Door 218', x: 9.5, y: 14.2, w: 10.7, h: 7.3, kind: 'lab', navNodeId: 'p_tl_w' },
      { id: 'r_1f_cs214', roomId: 'rm_main_cs_faculty_1f', label: 'Faculty Room - CS', sublabel: 'Door 214', x: 34.2, y: 14.2, w: 6.3, h: 8.0, kind: 'staff', navNodeId: 'p_tl_e' },
      { id: 'r_1f_print', roomId: 'rm_main_cs_faculty_1f', label: 'Faculty Room (Archives)', sublabel: '1F North', x: 48.8, y: 14.2, w: 9.2, h: 8.0, kind: 'staff', navNodeId: 'p_tr_w' },
      { id: 'r_1f_lh6', roomId: 'rm_main_lh6', label: 'LH - 6', sublabel: 'Door 219', x: 13.0, y: 21.5, w: 10.0, h: 9.0, kind: 'lecture', navNodeId: 'p_tl_sw' },
      { id: 'r_1f_heisen', roomId: 'rm_main_heisenberg_lab', label: 'Systems & IoT (Heisenberg)', sublabel: 'Door 220, 221', x: 23.2, y: 24.5, w: 8.4, h: 19.5, kind: 'lab', navNodeId: 'p_tl_s' },
      { id: 'r_1f_lh7', roomId: 'rm_main_lh7', label: 'LH - 7', sublabel: 'Door 222', x: 12.5, y: 40.5, w: 10.5, h: 9.0, kind: 'lecture', navNodeId: 'p_bl_nw' },
      { id: 'r_1f_conf', roomId: 'rm_main_conf_1f', label: 'Conference Room', sublabel: 'Door 209', x: 68.0, y: 22.0, w: 9.2, h: 6.5, kind: 'hall', navNodeId: 'p_tr_se' },
      { id: 'r_1f_zuse', roomId: 'rm_main_zuse_lab', label: 'Programming Lab (Zuse)', sublabel: 'Door 207, 208', x: 60.0, y: 28.5, w: 8.0, h: 19.0, kind: 'lab', navNodeId: 'p_se_top' },
      { id: 'r_1f_lh3', roomId: 'rm_main_lh3', label: 'LH - 3', sublabel: 'Door 206', x: 68.0, y: 41.2, w: 9.2, h: 8.6, kind: 'lecture', navNodeId: 'p_lobby_ne' },
      { id: 'r_1f_cs223', roomId: 'rm_main_cs_faculty_1f', label: 'Staff Room CS-2', sublabel: 'Door 223', x: 8.5, y: 49.5, w: 10.0, h: 8.0, kind: 'staff', navNodeId: 'p_bl_w' },
      { id: 'r_1f_lh8', roomId: 'rm_main_lh8', label: 'LH - 8', sublabel: 'Door 224', x: 11.4, y: 58.0, w: 10.0, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_sw' },
      { id: 'r_1f_herc', roomId: 'rm_main_hercules_lab', label: 'Hercules Project', sublabel: 'Door 225', x: 21.4, y: 59.0, w: 9.2, h: 10.0, kind: 'lab', navNodeId: 'p_bl_s' },
      { id: 'r_1f_lh9', roomId: 'rm_main_lh9', label: 'LH - 9', sublabel: 'Door 226', x: 30.6, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_se' },
      { id: 'r_1f_cs227', roomId: 'rm_main_cs_faculty_1f', label: 'Faculty Room - CS', sublabel: 'Door 227', x: 33.0, y: 49.8, w: 7.0, h: 7.7, kind: 'staff', navNodeId: 'p_bl_e' },
      { id: 'r_1f_cs201', roomId: 'rm_main_cs_faculty_1f', label: 'Faculty Room - CS', sublabel: 'Door 201', x: 48.8, y: 49.8, w: 9.2, h: 7.7, kind: 'staff', navNodeId: 'p_lobby_w' },
      { id: 'r_1f_lh1', roomId: 'rm_main_lh1', label: 'LH - 1', sublabel: 'Door 202', x: 51.0, y: 58.0, w: 9.0, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_sw' },
      { id: 'r_1f_proj203', roomId: 'rm_main_proj_203', label: 'Project Lab', sublabel: 'Door 203', x: 60.0, y: 59.0, w: 8.0, h: 10.0, kind: 'lab', navNodeId: 'p_lobby_s' },
      { id: 'r_1f_lh2', roomId: 'rm_main_lh2', label: 'LH - 2', sublabel: 'Door 204', x: 68.0, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_se' },
      { id: 'r_1f_boar', roomId: 'rm_main_proj_203', label: 'B.O.A.R (EE/EC/CS)', sublabel: 'Door 205', x: 70.6, y: 49.8, w: 10.2, h: 7.7, kind: 'lab', navNodeId: 'p_lobby_e' },
    ];
  } else if (floor === 2) {
    rooms = [
      ...courtyards,
      { id: 'r_2f_lh14', roomId: 'rm_main_lh14', label: 'LH - 14', sublabel: 'Door 317', x: 14.5, y: 5.2, w: 9.5, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_nw' },
      { id: 'r_2f_res_n', roomId: 'rm_main_proj_320', label: 'Research Project', sublabel: 'Door 316', x: 24.0, y: 2.3, w: 7.5, h: 8.9, kind: 'lab', navNodeId: 'p_tl_n' },
      { id: 'r_2f_lh13', roomId: 'rm_main_lh13', label: 'LH - 13', sublabel: 'Door 315', x: 31.5, y: 5.2, w: 9.0, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_ne' },
      { id: 'r_2f_hw', roomId: 'rm_main_hardware_lab', label: 'Hardware Lab', sublabel: 'Door 310', x: 67.5, y: 5.2, w: 11.0, h: 11.5, kind: 'lab', navNodeId: 'p_tr_ne' },
      { id: 'r_2f_inet', roomId: 'rm_main_hardware_lab', label: 'Internet Lab', sublabel: '2F East', x: 77.0, y: 14.5, w: 4.0, h: 8.0, kind: 'lab', navNodeId: 'p_tr_ne' },
      { id: 'r_2f_feynman', roomId: 'rm_main_feynman_lab', label: "Feynman's Lab", sublabel: 'Door 318', x: 9.5, y: 14.2, w: 10.7, h: 7.3, kind: 'lab', navNodeId: 'p_tl_w' },
      { id: 'r_2f_cs314', roomId: 'rm_main_cs_faculty_2f', label: 'Faculty Room - CS', sublabel: 'Door 314', x: 34.2, y: 14.2, w: 6.3, h: 8.0, kind: 'staff', navNodeId: 'p_tl_e' },
      { id: 'r_2f_print', roomId: 'rm_main_cs_faculty_2f', label: 'Faculty Room (Archives)', sublabel: '2F North', x: 48.8, y: 14.2, w: 9.2, h: 8.0, kind: 'staff', navNodeId: 'p_tr_w' },
      { id: 'r_2f_lh15', roomId: 'rm_main_lh15', label: 'LH - 15', sublabel: 'Door 319', x: 13.0, y: 21.5, w: 10.0, h: 9.0, kind: 'lecture', navNodeId: 'p_tl_sw' },
      { id: 'r_2f_proj320', roomId: 'rm_main_proj_320', label: 'Project Lab', sublabel: 'Door 320, 321', x: 23.2, y: 24.5, w: 8.4, h: 19.5, kind: 'lab', navNodeId: 'p_tl_s' },
      { id: 'r_2f_lh16', roomId: 'rm_main_lh16', label: 'LH - 16', sublabel: 'Door 322', x: 12.5, y: 40.5, w: 10.5, h: 9.0, kind: 'lecture', navNodeId: 'p_bl_nw' },
      { id: 'r_2f_conf', roomId: 'rm_main_conf_2f', label: 'Conference Room', sublabel: 'Door 309', x: 68.0, y: 22.0, w: 9.2, h: 6.5, kind: 'hall', navNodeId: 'p_tr_se' },
      { id: 'r_2f_robotics', roomId: 'rm_main_robotics_lab', label: 'Robotics Lab', sublabel: 'Door 307, 308', x: 60.0, y: 28.5, w: 8.0, h: 19.0, kind: 'lab', navNodeId: 'p_se_top' },
      { id: 'r_2f_lh12', roomId: 'rm_main_lh12', label: 'LH - 12', sublabel: 'Door 306', x: 68.0, y: 41.2, w: 9.2, h: 8.6, kind: 'lecture', navNodeId: 'p_lobby_ne' },
      { id: 'r_2f_cs323', roomId: 'rm_main_cs_faculty_2f', label: 'Staff Room CS-3', sublabel: 'Door 323', x: 8.5, y: 49.5, w: 10.0, h: 8.0, kind: 'staff', navNodeId: 'p_bl_w' },
      { id: 'r_2f_lh17', roomId: 'rm_main_lh17', label: 'LH - 17', sublabel: 'Door 324', x: 11.4, y: 58.0, w: 10.0, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_sw' },
      { id: 'r_2f_advproj', roomId: 'rm_main_adv_proj_lab', label: 'Advanced Project Lab', sublabel: 'Door 325', x: 21.4, y: 59.0, w: 9.2, h: 10.0, kind: 'lab', navNodeId: 'p_bl_s' },
      { id: 'r_2f_lh18', roomId: 'rm_main_lh18', label: 'LH - 18', sublabel: 'Door 326', x: 30.6, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_se' },
      { id: 'r_2f_cs327', roomId: 'rm_main_cs_faculty_2f', label: 'Faculty Room - CS', sublabel: 'Door 327', x: 33.0, y: 49.8, w: 7.0, h: 7.7, kind: 'staff', navNodeId: 'p_bl_e' },
      { id: 'r_2f_cs301', roomId: 'rm_main_cs_faculty_2f', label: 'Faculty Room - CS', sublabel: 'Door 201', x: 48.8, y: 49.8, w: 9.2, h: 7.7, kind: 'staff', navNodeId: 'p_lobby_w' },
      { id: 'r_2f_lh10', roomId: 'rm_main_lh10', label: 'LH - 10', sublabel: 'Door 302', x: 51.0, y: 58.0, w: 9.0, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_sw' },
      { id: 'r_2f_proj303', roomId: 'rm_main_btech_proj_2f', label: 'Project Lab', sublabel: 'Door 303', x: 60.0, y: 59.0, w: 8.0, h: 10.0, kind: 'lab', navNodeId: 'p_lobby_s' },
      { id: 'r_2f_lh11', roomId: 'rm_main_lh11', label: 'LH - 11', sublabel: 'Door 304', x: 68.0, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_se' },
      { id: 'r_2f_btech', roomId: 'rm_main_btech_proj_2f', label: 'B.Tech Project Lab', sublabel: 'Door 305', x: 70.6, y: 49.8, w: 10.2, h: 7.7, kind: 'lab', navNodeId: 'p_lobby_e' },
    ];
  } else {
    rooms = [
      ...courtyards,
      { id: 'r_3f_lh24', roomId: 'rm_main_lh24', label: 'LH - 24', sublabel: 'Door 417', x: 14.5, y: 5.2, w: 9.5, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_nw' },
      { id: 'r_3f_res_n', roomId: 'rm_main_bs_research_lab', label: 'Research Project', sublabel: 'Door 416', x: 24.0, y: 2.3, w: 7.5, h: 8.9, kind: 'lab', navNodeId: 'p_tl_n' },
      { id: 'r_3f_lh23', roomId: 'rm_main_lh23', label: 'LH - 23', sublabel: 'Door 415', x: 31.5, y: 5.2, w: 9.0, h: 8.4, kind: 'lecture', navNodeId: 'p_tl_ne' },
      { id: 'r_3f_bsres', roomId: 'rm_main_bs_research_lab', label: 'Basic Science Research Lab', sublabel: 'Door 410', x: 67.5, y: 5.2, w: 11.0, h: 9.5, kind: 'lab', navNodeId: 'p_tr_ne' },
      { id: 'r_3f_lang', roomId: 'rm_main_language_lab', label: 'Language Lab', sublabel: '3F East', x: 70.5, y: 14.5, w: 10.2, h: 7.8, kind: 'lab', navNodeId: 'p_tr_ne' },
      { id: 'r_3f_phys', roomId: 'rm_main_physics_lab_3f', label: 'Physics Lab', sublabel: 'Door 418', x: 9.5, y: 14.2, w: 10.7, h: 7.3, kind: 'lab', navNodeId: 'p_tl_w' },
      { id: 'r_3f_bs414', roomId: 'rm_main_bs_staff_3f', label: 'Basic Science Staff', sublabel: 'Door 414', x: 34.2, y: 14.2, w: 6.3, h: 8.0, kind: 'staff', navNodeId: 'p_tl_e' },
      { id: 'r_3f_print', roomId: 'rm_main_bs_staff_3f', label: 'Faculty Room - BS', sublabel: 'Archives', x: 48.8, y: 14.2, w: 9.2, h: 8.0, kind: 'staff', navNodeId: 'p_tr_w' },
      { id: 'r_3f_lh25', roomId: 'rm_main_lh25', label: 'LH - 25', sublabel: 'Door 419', x: 13.0, y: 21.5, w: 10.0, h: 9.0, kind: 'lecture', navNodeId: 'p_tl_sw' },
      { id: 'r_3f_chem', roomId: 'rm_main_chemistry_lab_3f', label: 'Chemistry Lab', sublabel: 'Door 420, 421', x: 23.2, y: 24.5, w: 8.4, h: 19.5, kind: 'lab', navNodeId: 'p_tl_s' },
      { id: 'r_3f_lh26', roomId: 'rm_main_lh26', label: 'LH - 26', sublabel: 'Door 422', x: 12.5, y: 40.5, w: 10.5, h: 9.0, kind: 'lecture', navNodeId: 'p_bl_nw' },
      { id: 'r_3f_sem', roomId: 'rm_main_seminar_3f', label: 'Seminar / Conf. Room', sublabel: 'Door 409', x: 68.0, y: 22.0, w: 9.2, h: 6.5, kind: 'hall', navNodeId: 'p_tr_se' },
      { id: 'r_3f_env', roomId: 'rm_main_env_lab_3f', label: 'Env. Science Lab', sublabel: 'Door 407, 408', x: 60.0, y: 28.5, w: 8.0, h: 19.0, kind: 'lab', navNodeId: 'p_se_top' },
      { id: 'r_3f_lh22', roomId: 'rm_main_lh22', label: 'LH - 22', sublabel: 'Door 206', x: 68.0, y: 41.2, w: 9.2, h: 8.6, kind: 'lecture', navNodeId: 'p_lobby_ne' },
      { id: 'r_3f_bs423', roomId: 'rm_main_bs_staff_3f', label: 'Staff Room BS-2', sublabel: 'Door 423', x: 8.5, y: 49.5, w: 10.0, h: 8.0, kind: 'staff', navNodeId: 'p_bl_w' },
      { id: 'r_3f_lh27', roomId: 'rm_main_lh27', label: 'LH - 27', sublabel: 'Door 424', x: 11.4, y: 58.0, w: 10.0, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_sw' },
      { id: 'r_3f_bs425', roomId: 'rm_main_bs_lab_3f', label: 'Basic Science Lab', sublabel: 'Door 425', x: 21.4, y: 59.0, w: 9.2, h: 10.0, kind: 'lab', navNodeId: 'p_bl_s' },
      { id: 'r_3f_lh28', roomId: 'rm_main_lh28', label: 'LH - 28', sublabel: 'Door 426', x: 30.6, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_bl_se' },
      { id: 'r_3f_cs427', roomId: 'rm_main_bs_staff_3f', label: 'Faculty Room - CS', sublabel: 'Door 427', x: 33.0, y: 49.8, w: 7.0, h: 7.7, kind: 'staff', navNodeId: 'p_bl_e' },
      { id: 'r_3f_bs401', roomId: 'rm_main_bs_staff_3f', label: 'Faculty Room - BS', sublabel: 'Door 401', x: 48.8, y: 49.8, w: 9.2, h: 7.7, kind: 'staff', navNodeId: 'p_lobby_w' },
      { id: 'r_3f_lh20', roomId: 'rm_main_lh20', label: 'LH - 20', sublabel: 'Door 402', x: 51.0, y: 58.0, w: 9.0, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_sw' },
      { id: 'r_3f_proj403', roomId: 'rm_main_btech_lab_3f', label: 'Project Lab', sublabel: 'Door 403', x: 60.0, y: 59.0, w: 8.0, h: 10.0, kind: 'lab', navNodeId: 'p_lobby_s' },
      { id: 'r_3f_lh21', roomId: 'rm_main_lh21', label: 'LH - 21', sublabel: 'Door 404', x: 68.0, y: 58.0, w: 9.2, h: 8.2, kind: 'lecture', navNodeId: 'p_lobby_se' },
      { id: 'r_3f_btech', roomId: 'rm_main_btech_lab_3f', label: 'B.Tech Lab', sublabel: 'Door 405', x: 70.6, y: 49.8, w: 10.2, h: 7.7, kind: 'lab', navNodeId: 'p_lobby_e' },
    ];
  }

  return {
    buildingId: 'b_main',
    explorerPlaceId: 'main',
    buildingName: 'Main Building',
    floor,
    floorLabel: floorLabels[floor] ?? `Floor ${floor}`,
    widthM: 96,
    heightM: 72,
    blueprintImageSrc: blueprintImages[floor],
    useBlueprintStyle: true,
    corridors,
    rooms,
    stairs: floor === 2 ? [stairSC, stairE, stairW] : [stairSC, stairNC, stairE, stairW],
    exits:
      floor === 0
        ? [
            {
              id: 'exit_e',
              label: 'Main Portico Exit',
              x: 70.8,
              y: 50.2,
              w: 7.5,
              h: 7.5,
              navNodeId: 'n_exit_e',
            },
          ]
        : [],
    skybridges:
      floor === 2
        ? [
            {
              id: 'sky_main_pg',
              label: 'Skywalk → PG Block',
              x: 44.0,
              y: 0.8,
              w: 4.8,
              h: 9.5,
              navNodeId: 'n_sky_pg',
              targetBuildingId: 'b_pg',
              targetFloor: 2,
              targetX: 43,
              targetY: 30,
            },
          ]
        : [],
    nodes,
    edges,
  };
}

function buildKEBlockFloor(floor: number): FloorPlanData {
  const floorLabels = [
    'Ground Floor',
    '1st Floor',
    '2nd Floor',
    '3rd Floor',
    '4th Floor',
    '5th Floor',
    '6th Floor · Top (KE Auditorium)',
  ];
  const stairN: FloorStaircase = {
    id: 'ke_stair_n',
    label: 'North Stairs',
    x: 4,
    y: 4,
    w: 9,
    h: 8,
    navNodeId: 'n_stair_n',
    hasUp: floor < 6,
    hasDown: floor > 0,
  };
  const stairS: FloorStaircase = {
    id: 'ke_stair_s',
    label: 'South Stairs',
    x: 4,
    y: 34,
    w: 9,
    h: 8,
    navNodeId: 'n_stair_s',
    hasUp: floor < 6,
    hasDown: floor > 0,
  };

  const corridors =
    floor === 6
      ? [
          { x: 4, y: 12, w: 12, h: 22 },
          { x: 14, y: 19, w: 8, h: 8 },
        ]
      : [
          { x: 14, y: 6, w: 4, h: 34 },
          { x: 14, y: 20, w: 46, h: 6 },
        ];

  const nodes: Record<string, { x: number; y: number; label?: string }> = {
    n_stair_n: { x: 9, y: 8, label: 'North Stairs' },
    n_stair_s: { x: 9, y: 38, label: 'South Stairs' },
    c_n: { x: 16, y: 8 },
    c_mid: { x: 16, y: 23 },
    c_s: { x: 16, y: 38 },
    d_w: { x: 26, y: 23 },
    d_m: { x: 39, y: 23 },
    d_e: { x: 52, y: 23 },
    n_sky_pg: { x: 59, y: 23, label: 'Skywalk-2 to PG Centre' },
    n_exit_s: { x: 30, y: 42, label: 'KE Lobby Exit' },
  };

  const edges: [string, string][] = [
    ['n_stair_n', 'c_n'],
    ['c_n', 'c_mid'],
    ['c_mid', 'c_s'],
    ['c_s', 'n_stair_s'],
    ['c_mid', 'd_w'],
    ['d_w', 'd_m'],
    ['d_m', 'd_e'],
    ['d_e', 'n_sky_pg'],
    ['c_s', 'n_exit_s'],
  ];

  let rooms: FloorRoomBox[] = [];
  if (floor === 0) {
    rooms = [
      { id: 'r_ke_lob', roomId: 'rm_ke_lobby', label: 'KE Grand Lobby', sublabel: 'Atrium & Reception', x: 20, y: 28, w: 22, h: 12, kind: 'amenity', navNodeId: 'd_w', doorSide: 'N' },
      { id: 'r_ke_prog', roomId: 'rm_ke_prog1', label: 'C / Python Lab (KE-004)', sublabel: '72 PCs', x: 20, y: 4, w: 36, h: 14, kind: 'lab', navNodeId: 'd_m', doorSide: 'S' },
    ];
  } else if (floor === 1) {
    rooms = [
      { id: 'r_kelh1', roomId: 'rm_ke_lh1', label: 'KE LH - 1', sublabel: '75 seats', x: 20, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_w', doorSide: 'S' },
      { id: 'r_kelh2', roomId: 'rm_ke_lh2', label: 'KE LH - 2', sublabel: '75 seats', x: 33, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_m', doorSide: 'S' },
      { id: 'r_kelh3', roomId: 'rm_ke_lh3', label: 'KE LH - 3', sublabel: '75 seats', x: 46, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_e', doorSide: 'S' },
      { id: 'r_cse_st', roomId: 'rm_ke_cse_staff', label: 'CSE Staff Room', sublabel: 'KE-101', x: 20, y: 28, w: 16, h: 14, kind: 'staff', navNodeId: 'd_w', doorSide: 'N' },
      { id: 'r_dsa', roomId: 'rm_ke_dsa_lab', label: 'DSA & OS Lab', sublabel: '68 PCs', x: 38, y: 28, w: 20, h: 14, kind: 'lab', navNodeId: 'd_e', doorSide: 'N' },
    ];
  } else if (floor === 2) {
    rooms = [
      { id: 'r_kelh4', roomId: 'rm_ke_lh4', label: 'KE LH - 4', sublabel: '75 seats', x: 20, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_w', doorSide: 'S' },
      { id: 'r_kelh5', roomId: 'rm_ke_lh5', label: 'KE LH - 5', sublabel: '75 seats', x: 33, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_m', doorSide: 'S' },
      { id: 'r_kelh6', roomId: 'rm_ke_lh6', label: 'KE LH - 6', sublabel: '75 seats', x: 46, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_e', doorSide: 'S' },
      { id: 'r_ai_st', roomId: 'rm_ke_ai_staff', label: 'AI & DS Staff', sublabel: 'KE-201', x: 20, y: 28, w: 12, h: 14, kind: 'staff', navNodeId: 'd_w', doorSide: 'N' },
      { id: 'r_ml', roomId: 'rm_ke_ml_lab', label: 'ML / GPU Lab', sublabel: '64 PCs', x: 33, y: 28, w: 12, h: 14, kind: 'lab', navNodeId: 'd_m', doorSide: 'N' },
      { id: 'r_net', roomId: 'rm_ke_net_lab', label: 'Networks Lab', sublabel: '60 PCs', x: 46, y: 28, w: 12, h: 14, kind: 'lab', navNodeId: 'd_e', doorSide: 'N' },
    ];
  } else if (floor === 3) {
    rooms = [
      { id: 'r_kelh7', roomId: 'rm_ke_lh7', label: 'KE LH - 7', sublabel: '75 seats', x: 20, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_w', doorSide: 'S' },
      { id: 'r_kelh8', roomId: 'rm_ke_lh8', label: 'KE LH - 8', sublabel: '75 seats', x: 33, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_m', doorSide: 'S' },
      { id: 'r_kelh9', roomId: 'rm_ke_lh9', label: 'KE LH - 9', sublabel: '75 seats', x: 46, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_e', doorSide: 'S' },
      { id: 'r_csbs', roomId: 'rm_ke_csbs_staff', label: 'CSBS & IT Staff', sublabel: 'KE-301', x: 20, y: 28, w: 16, h: 14, kind: 'staff', navNodeId: 'd_w', doorSide: 'N' },
      { id: 'r_cloud', roomId: 'rm_ke_cloud_lab', label: 'Cloud & DBMS Lab', sublabel: '64 PCs', x: 38, y: 28, w: 20, h: 14, kind: 'lab', navNodeId: 'd_e', doorSide: 'N' },
    ];
  } else if (floor === 4) {
    rooms = [
      { id: 'r_kelh10', roomId: 'rm_ke_lh10', label: 'KE LH - 10', sublabel: '75 seats', x: 20, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_w', doorSide: 'S' },
      { id: 'r_kelh11', roomId: 'rm_ke_lh11', label: 'KE LH - 11', sublabel: '75 seats', x: 33, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_m', doorSide: 'S' },
      { id: 'r_kelh12', roomId: 'rm_ke_lh12', label: 'KE LH - 12', sublabel: '75 seats', x: 46, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_e', doorSide: 'S' },
      { id: 'r_ke_sem', label: 'IEEE & Seminar Wing', sublabel: 'KE-401', x: 20, y: 28, w: 38, h: 14, kind: 'hall', navNodeId: 'd_m', doorSide: 'N' },
    ];
  } else if (floor === 5) {
    rooms = [
      { id: 'r_kelh13', roomId: 'rm_ke_lh13', label: 'KE LH - 13', sublabel: '75 seats', x: 20, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_w', doorSide: 'S' },
      { id: 'r_kelh14', roomId: 'rm_ke_lh14', label: 'KE LH - 14', sublabel: '75 seats', x: 33, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_m', doorSide: 'S' },
      { id: 'r_kelh15', roomId: 'rm_ke_lh15', label: 'KE LH - 15', sublabel: '75 seats', x: 46, y: 4, w: 12, h: 14, kind: 'lecture', navNodeId: 'd_e', doorSide: 'S' },
      { id: 'r_ke_res', roomId: 'rm_ke_research', label: 'Research & Project Studio', sublabel: 'KE-501', x: 20, y: 28, w: 38, h: 14, kind: 'lab', navNodeId: 'd_m', doorSide: 'N' },
    ];
  } else {
    rooms = [
      {
        id: 'r_ke_audi',
        roomId: 'rm_ke_auditorium',
        label: 'KE Auditorium',
        sublabel: '1,000-Seat Main Hall & Stage',
        x: 20,
        y: 4,
        w: 40,
        h: 38,
        kind: 'auditorium',
        navNodeId: 'd_w',
        doorSide: 'W',
      },
    ];
  }

  return {
    buildingId: 'b_ke',
    explorerPlaceId: 'ke',
    buildingName: 'KE Block',
    floor,
    floorLabel: floorLabels[floor] ?? `Floor ${floor}`,
    widthM: 64,
    heightM: 46,
    corridors,
    rooms,
    stairs: [stairN, stairS],
    exits:
      floor === 0
        ? [{ id: 'ke_exit', label: 'Lobby Exit', x: 25, y: 41, w: 12, h: 4, navNodeId: 'n_exit_s' }]
        : [],
    skybridges:
      floor === 2
        ? [
            {
              id: 'sky_ke_pg',
              label: 'Skywalk-2 ↔ PG',
              x: 56,
              y: 20,
              w: 7,
              h: 6,
              navNodeId: 'n_sky_pg',
              targetBuildingId: 'b_pg',
              targetFloor: 2,
              targetX: 6,
              targetY: 6,
            },
          ]
        : [],
    nodes,
    edges,
  };
}

function buildPGBlockFloor(floor: number): FloorPlanData {
  const labels = ['Ground Floor', '1st Floor', '2nd Floor', '3rd Floor (Top)'];
  const stair: FloorStaircase = {
    id: 'pg_stair',
    label: 'PG Stairs',
    x: 4,
    y: 14,
    w: 8,
    h: 8,
    navNodeId: 'n_stair',
    hasUp: floor < 3,
    hasDown: floor > 0,
  };

  let rooms: FloorRoomBox[] = [];
  if (floor === 0) {
    rooms = [{ id: 'pg_gal', roomId: 'rm_pg_gallery', label: 'Gallery Hall', sublabel: '180 seats', x: 18, y: 4, w: 28, h: 22, kind: 'hall', navNodeId: 'c_e', doorSide: 'S' }];
  } else if (floor === 1) {
    rooms = [
      { id: 'pg_st', roomId: 'rm_pg_staff', label: 'PG Staff Room', sublabel: 'PG-101', x: 18, y: 4, w: 13, h: 11, kind: 'staff', navNodeId: 'c_w', doorSide: 'S' },
      { id: 'pg_rob', roomId: 'rm_pg_vlsi_rob', label: 'Robotics Lab', sublabel: 'PG-104', x: 33, y: 4, w: 13, h: 11, kind: 'lab', navNodeId: 'c_e', doorSide: 'S' },
      { id: 'pg_lh', roomId: 'rm_pg_rooms1', label: 'PG Lecture Halls', sublabel: 'PG-106–109', x: 18, y: 21, w: 28, h: 9, kind: 'lecture', navNodeId: 'c_e', doorSide: 'N' },
    ];
  } else if (floor === 2) {
    rooms = [
      { id: 'pg_kr', roomId: 'rm_pg_kleinrock', label: 'KleinRock Lab', sublabel: '80 PCs', x: 18, y: 4, w: 28, h: 11, kind: 'lab', navNodeId: 'c_e', doorSide: 'S' },
      { id: 'pg_ie', roomId: 'rm_pg_iedc', label: 'RSET IEDC & Fab Lab', sublabel: 'PG-204', x: 18, y: 21, w: 20, h: 9, kind: 'lab', navNodeId: 'c_e', doorSide: 'N' },
    ];
  } else {
    rooms = [
      { id: 'pg_hpc', roomId: 'rm_pg_hpc', label: 'HPC & Data Analytics Lab', sublabel: 'PG-302', x: 18, y: 4, w: 28, h: 11, kind: 'lab', navNodeId: 'c_e', doorSide: 'S' },
      { id: 'pg_viva', roomId: 'rm_pg_viva', label: 'PG Viva & Seminar Hall', sublabel: 'PG-305', x: 18, y: 21, w: 28, h: 9, kind: 'hall', navNodeId: 'c_e', doorSide: 'N' },
    ];
  }

  return {
    buildingId: 'b_pg',
    explorerPlaceId: 'pg',
    buildingName: 'PG Centre',
    floor,
    floorLabel: labels[floor] ?? `Floor ${floor}`,
    widthM: 50,
    heightM: 34,
    corridors:
      floor === 2
        ? [
            { x: 4, y: 6, w: 12, h: 14 },
            { x: 12, y: 15, w: 34, h: 5 },
            { x: 40, y: 15, w: 6, h: 16 },
          ]
        : [{ x: 12, y: 15, w: 34, h: 5 }],
    rooms,
    stairs: [stair],
    exits: floor === 0 ? [{ id: 'pg_exit', label: 'PG Exit', x: 14, y: 28, w: 10, h: 4, navNodeId: 'n_exit' }] : [],
    skybridges:
      floor === 2
        ? [
            {
              id: 'sky_pg_main',
              label: 'Skywalk-1 → Main',
              x: 39,
              y: 28,
              w: 9,
              h: 5,
              navNodeId: 'n_sky_main',
              targetBuildingId: 'b_main',
              targetFloor: 2,
              targetX: 46.4,
              targetY: 4.5,
            },
            {
              id: 'sky_pg_ke',
              label: 'Skywalk-2 → KE',
              x: 2,
              y: 2,
              w: 9,
              h: 5,
              navNodeId: 'n_sky_ke',
              targetBuildingId: 'b_ke',
              targetFloor: 2,
              targetX: 59,
              targetY: 23,
            },
          ]
        : [],
    nodes: {
      n_stair: { x: 8, y: 18, label: 'PG Stairs' },
      c_w: { x: 15, y: 18 },
      c_e: { x: 32, y: 18 },
      c_se: { x: 43, y: 18 },
      n_sky_main: { x: 43, y: 30, label: 'Skywalk-1 to Main Building' },
      n_sky_ke: { x: 6, y: 6, label: 'Skywalk-2 to KE Block' },
      n_exit: { x: 19, y: 30, label: 'PG Entrance Exit' },
    },
    edges: [
      ['n_stair', 'c_w'],
      ['c_w', 'c_e'],
      ['c_e', 'c_se'],
      ['c_se', 'n_sky_main'],
      ['c_w', 'n_sky_ke'],
      ['n_stair', 'n_sky_ke'],
      ['c_w', 'n_exit'],
    ],
  };
}

function buildCanteenFloor(): FloorPlanData {
  return {
    buildingId: 'b_canteen',
    explorerPlaceId: 'canteen',
    buildingName: 'Campus Canteen',
    floor: 0,
    floorLabel: 'Ground Floor',
    widthM: 42,
    heightM: 28,
    corridors: [{ x: 4, y: 14, w: 34, h: 5 }],
    rooms: [
      {
        id: 'cn_main',
        roomId: 'rm_canteen_hall',
        label: 'Student Cafeteria & Dining Hall',
        sublabel: '320 seats',
        x: 4,
        y: 3,
        w: 34,
        h: 11,
        kind: 'amenity',
        navNodeId: 'c_m',
        doorSide: 'S',
      },
    ],
    stairs: [],
    exits: [{ id: 'cn_exit', label: 'Canteen Entrance', x: 15, y: 22, w: 12, h: 4, navNodeId: 'n_exit' }],
    skybridges: [],
    nodes: {
      c_m: { x: 21, y: 16 },
      n_exit: { x: 21, y: 24, label: 'Canteen Exit' },
    },
    edges: [['c_m', 'n_exit']],
  };
}

function buildChavaraHallFloor(): FloorPlanData {
  return {
    buildingId: 'b_chavara',
    explorerPlaceId: 'chavara',
    buildingName: 'Chavara Hall',
    floor: 0,
    floorLabel: 'Ground Floor',
    widthM: 34,
    heightM: 24,
    corridors: [{ x: 4, y: 15, w: 26, h: 4 }],
    rooms: [
      {
        id: 'ch_main',
        roomId: 'rm_chavara_hall',
        label: 'Chavara Hall',
        sublabel: '220-Seat Venue & Stage',
        x: 4,
        y: 3,
        w: 26,
        h: 12,
        kind: 'hall',
        navNodeId: 'c_m',
        doorSide: 'S',
      },
    ],
    stairs: [],
    exits: [{ id: 'ch_exit', label: 'Main Entrance', x: 11, y: 19, w: 12, h: 4, navNodeId: 'n_exit' }],
    skybridges: [],
    nodes: {
      c_m: { x: 17, y: 16 },
      n_exit: { x: 17, y: 21, label: 'Chavara Hall Entrance' },
    },
    edges: [['c_m', 'n_exit']],
  };
}

export function getBuildingFloorRange(buildingId: string): { minFloor: number; maxFloor: number } | null {
  switch (buildingId) {
    case 'b_main':
      return { minFloor: 0, maxFloor: 3 };
    case 'b_ke':
      return { minFloor: 0, maxFloor: 6 };
    case 'b_pg':
      return { minFloor: 0, maxFloor: 3 };
    case 'b_canteen':
    case 'b_chavara':
      return { minFloor: 0, maxFloor: 0 };
    default:
      return null;
  }
}

export function getBuildingFloorPlan(buildingId: string, floor: number): FloorPlanData | null {
  const range = getBuildingFloorRange(buildingId);
  if (!range) return null;
  const clamped = Math.max(range.minFloor, Math.min(range.maxFloor, floor));
  switch (buildingId) {
    case 'b_main':
      return buildMainBlockFloor(clamped);
    case 'b_ke':
      return buildKEBlockFloor(clamped);
    case 'b_pg':
      return buildPGBlockFloor(clamped);
    case 'b_canteen':
      return buildCanteenFloor();
    case 'b_chavara':
      return buildChavaraHallFloor();
    default:
      return null;
  }
}

export const INDOOR_NAV_TARGETS: IndoorNavTarget[] = (() => {
  const list: IndoorNavTarget[] = [];
  const specs: { buildingId: string; maxFloor: number }[] = [
    { buildingId: 'b_main', maxFloor: 3 },
    { buildingId: 'b_ke', maxFloor: 6 },
    { buildingId: 'b_pg', maxFloor: 3 },
    { buildingId: 'b_canteen', maxFloor: 0 },
    { buildingId: 'b_chavara', maxFloor: 0 },
  ];

  for (const { buildingId, maxFloor } of specs) {
    const explorerPlaceId = BUILDING_TO_EXPLORER_PLACE[buildingId];
    for (let f = 0; f <= maxFloor; f++) {
      const plan = getBuildingFloorPlan(buildingId, f);
      if (!plan) continue;
      const roomLabels = plan.rooms
        .filter((r) => r.kind !== 'courtyard')
        .map((r) => r.label)
        .join(', ');
      list.push({
        id: `floor:${buildingId}:${f}`,
        name: `${plan.buildingName} · ${plan.floorLabel}`,
        shortLabel: `${plan.buildingName} (${plan.floorLabel})`,
        explorerPlaceId,
        buildingId,
        floor: f,
        floorLabel: plan.floorLabel,
        kind: 'floor',
        categoryLabel: 'Floor',
        aliases: `${plan.buildingName} ${plan.floorLabel} ${roomLabels}`.toLowerCase(),
      });

      for (const room of plan.rooms) {
        if (room.kind === 'courtyard' || !room.roomId) continue;
        list.push({
          id: `room:${room.roomId}`,
          name: `${room.label} (${plan.buildingName} · ${plan.floorLabel})`,
          shortLabel: room.label,
          explorerPlaceId,
          buildingId,
          floor: f,
          floorLabel: plan.floorLabel,
          roomId: room.roomId,
          kind: 'room',
          categoryLabel: plan.buildingName,
          aliases: `${room.label} ${room.sublabel ?? ''} ${plan.buildingName} ${plan.floorLabel}`.toLowerCase(),
        });
      }
    }
  }
  return list;
})();

export function findIndoorPath(plan: FloorPlanData, startId: string, endId: string): { nodes: string[]; dist: number } {
  if (startId === endId) return { nodes: [startId], dist: 0 };
  const adj: Record<string, { to: string; w: number }[]> = {};
  Object.keys(plan.nodes).forEach((k) => {
    adj[k] = [];
  });
  plan.edges.forEach(([a, b]) => {
    const na = plan.nodes[a];
    const nb = plan.nodes[b];
    if (!na || !nb) return;
    const w = Math.hypot(nb.x - na.x, nb.y - na.y);
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  });

  const dist: Record<string, number> = {};
  const prev: Record<string, string | undefined> = {};
  const visited = new Set<string>();
  Object.keys(plan.nodes).forEach((k) => {
    dist[k] = Infinity;
  });
  dist[startId] = 0;

  while (true) {
    let best: string | null = null;
    let bestD = Infinity;
    for (const k of Object.keys(plan.nodes)) {
      if (!visited.has(k) && dist[k] < bestD) {
        best = k;
        bestD = dist[k];
      }
    }
    if (!best || best === endId) break;
    visited.add(best);
    for (const edge of adj[best] ?? []) {
      const nd = dist[best] + edge.w;
      if (nd < dist[edge.to]) {
        dist[edge.to] = nd;
        prev[edge.to] = best;
      }
    }
  }

  if (!Number.isFinite(dist[endId])) return { nodes: [startId], dist: 0 };
  const path: string[] = [];
  let cur: string | undefined = endId;
  while (cur) {
    path.unshift(cur);
    cur = prev[cur];
  }
  return { nodes: path, dist: dist[endId] };
}

function resolveIndoorNodeForLocation(loc: CampusLocation, plan: FloorPlanData): string {
  if (loc.roomId) {
    const room = plan.rooms.find((r) => r.roomId === loc.roomId);
    if (room?.navNodeId && plan.nodes[room.navNodeId]) return room.navNodeId;
  }
  if (plan.stairs[0]?.navNodeId) return plan.stairs[0].navNodeId;
  if (plan.exits[0]?.navNodeId) return plan.exits[0].navNodeId;
  return Object.keys(plan.nodes)[0];
}

function getLocationFloor(loc: CampusLocation): number | null {
  if (typeof loc.floor === 'number') return loc.floor;
  if (loc.roomId) {
    const r = CAMPUS_ROOMS.find((x) => x.id === loc.roomId);
    if (r) return r.floor;
  }
  return null;
}

const SKYBRIDGE_CHAIN = ['b_main', 'b_pg', 'b_ke'] as const;
type SkybridgeBuildingId = (typeof SKYBRIDGE_CHAIN)[number];

function isSkybridgeBuilding(id: string | null): id is SkybridgeBuildingId {
  return id === 'b_main' || id === 'b_pg' || id === 'b_ke';
}

function getSkybridgeEdge(
  fromId: SkybridgeBuildingId,
  toId: SkybridgeBuildingId
): { exitNodeId: string; entryNodeId: string; bridgeDist: number; label: string } {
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

function computeSkybridgePlan(
  srcLoc: CampusLocation,
  dstLoc: CampusLocation,
  srcBuildingId: SkybridgeBuildingId,
  srcFloor: number,
  dstBuildingId: SkybridgeBuildingId,
  dstFloor: number
): UnifiedNavigationPlan | null {
  const iSrc = SKYBRIDGE_CHAIN.indexOf(srcBuildingId);
  const iDst = SKYBRIDGE_CHAIN.indexOf(dstBuildingId);
  if (iSrc === -1 || iDst === -1 || iSrc === iDst) return null;

  const dir = iDst > iSrc ? 1 : -1;
  const buildingChain: SkybridgeBuildingId[] = [];
  for (let i = iSrc; dir > 0 ? i <= iDst : i >= iDst; i += dir) {
    buildingChain.push(SKYBRIDGE_CHAIN[i]);
  }

  const planSrc = getBuildingFloorPlan(srcBuildingId, srcFloor);
  const planDst = getBuildingFloorPlan(dstBuildingId, dstFloor);
  if (!planSrc || !planDst) return null;

  const startNode = resolveIndoorNodeForLocation(srcLoc, planSrc);
  const endNode = resolveIndoorNodeForLocation(dstLoc, planDst);
  const sp = planSrc.nodes[startNode];
  const ep = planDst.nodes[endNode];

  const steps: RouteStep[] = [];
  const indoorSegments: IndoorPathSegment[] = [];
  let totalDistance = 0;

  const firstEdge = getSkybridgeEdge(buildingChain[0], buildingChain[1]);
  const planSrc2 = getBuildingFloorPlan(srcBuildingId, 2)!;

  if (srcFloor !== 2) {
    const stairSrc = planSrc.stairs[0];
    const leg1 = findIndoorPath(planSrc, startNode, stairSrc.navNodeId);
    indoorSegments.push({
      buildingId: srcBuildingId,
      floor: srcFloor,
      pts: leg1.nodes.map((id) => [planSrc.nodes[id].x, planSrc.nodes[id].y]),
    });
    totalDistance += leg1.dist;
    if (leg1.dist > 1) {
      steps.push({
        nodeId: srcLoc.nodeId,
        text: `Walk along ${planSrc.buildingName} ${planSrc.floorLabel} to ${stairSrc.label}`,
        dist: Math.round(leg1.dist),
        indoor: true,
      });
    }

    const diff = 2 - srcFloor;
    const stairDist = Math.abs(diff) * 4.5;
    totalDistance += stairDist;
    steps.push({
      nodeId: srcLoc.nodeId,
      text: `Take ${stairSrc.label} ${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)} floor${Math.abs(diff) > 1 ? 's' : ''} to 2nd Floor`,
      dist: Math.round(stairDist),
      indoor: true,
    });

    const stairSrc2 = planSrc2.stairs[0];
    const leg2 = findIndoorPath(planSrc2, stairSrc2.navNodeId, firstEdge.exitNodeId);
    indoorSegments.push({
      buildingId: srcBuildingId,
      floor: 2,
      pts: leg2.nodes.map((id) => [planSrc2.nodes[id].x, planSrc2.nodes[id].y]),
    });
    totalDistance += leg2.dist;
    steps.push({
      nodeId: srcLoc.nodeId,
      text: `Walk along ${planSrc2.buildingName} 2nd Floor to ${planSrc2.nodes[firstEdge.exitNodeId]?.label ?? 'Skywalk'}`,
      dist: Math.round(leg2.dist),
      indoor: true,
    });
  } else {
    const legToSky = findIndoorPath(planSrc2, startNode, firstEdge.exitNodeId);
    indoorSegments.push({
      buildingId: srcBuildingId,
      floor: 2,
      pts: legToSky.nodes.map((id) => [planSrc2.nodes[id].x, planSrc2.nodes[id].y]),
    });
    totalDistance += legToSky.dist;
    steps.push({
      nodeId: srcLoc.nodeId,
      text: `Walk along ${planSrc2.buildingName} 2nd Floor to ${planSrc2.nodes[firstEdge.exitNodeId]?.label ?? 'Skywalk'}`,
      dist: Math.round(legToSky.dist),
      indoor: true,
    });
  }

  totalDistance += firstEdge.bridgeDist;
  steps.push({
    nodeId: buildingChain[1] === 'b_pg' ? 'n_pg' : buildingChain[1] === 'b_ke' ? 'n_ke' : 'n_main_n',
    text: firstEdge.label,
    dist: firstEdge.bridgeDist,
    indoor: true,
  });

  let entryNodeInDst = firstEdge.entryNodeId;
  if (buildingChain.length === 3) {
    const midId = buildingChain[1];
    const nextEdge = getSkybridgeEdge(midId, buildingChain[2]);
    const planMid2 = getBuildingFloorPlan(midId, 2)!;
    const legAcrossMid = findIndoorPath(planMid2, firstEdge.entryNodeId, nextEdge.exitNodeId);
    indoorSegments.push({
      buildingId: midId,
      floor: 2,
      pts: legAcrossMid.nodes.map((id) => [planMid2.nodes[id].x, planMid2.nodes[id].y]),
    });
    totalDistance += legAcrossMid.dist;
    steps.push({
      nodeId: 'n_pg',
      text: `Walk through ${planMid2.buildingName} (2nd Floor) to ${planMid2.nodes[nextEdge.exitNodeId]?.label ?? 'Skywalk'}`,
      dist: Math.round(legAcrossMid.dist),
      indoor: true,
    });

    totalDistance += nextEdge.bridgeDist;
    steps.push({
      nodeId: dstLoc.nodeId,
      text: nextEdge.label,
      dist: nextEdge.bridgeDist,
      indoor: true,
    });
    entryNodeInDst = nextEdge.entryNodeId;
  }

  const planDst2 = getBuildingFloorPlan(dstBuildingId, 2)!;
  if (dstFloor === 2) {
    const legInDst = findIndoorPath(planDst2, entryNodeInDst, endNode);
    indoorSegments.push({
      buildingId: dstBuildingId,
      floor: 2,
      pts: legInDst.nodes.map((id) => [planDst2.nodes[id].x, planDst2.nodes[id].y]),
    });
    totalDistance += legInDst.dist;
    steps.push({
      nodeId: dstLoc.nodeId,
      text: `Walk along ${planDst2.buildingName} 2nd Floor corridor to ${dstLoc.name}`,
      dist: Math.round(legInDst.dist),
      indoor: true,
    });
  } else {
    const stairDst2 = planDst2.stairs[0];
    const legToStair = findIndoorPath(planDst2, entryNodeInDst, stairDst2.navNodeId);
    indoorSegments.push({
      buildingId: dstBuildingId,
      floor: 2,
      pts: legToStair.nodes.map((id) => [planDst2.nodes[id].x, planDst2.nodes[id].y]),
    });
    totalDistance += legToStair.dist;
    steps.push({
      nodeId: dstLoc.nodeId,
      text: `Walk along ${planDst2.buildingName} 2nd Floor corridor to ${stairDst2.label}`,
      dist: Math.round(legToStair.dist),
      indoor: true,
    });

    const diff = dstFloor - 2;
    const stairDist = Math.abs(diff) * 4.5;
    totalDistance += stairDist;
    steps.push({
      nodeId: dstLoc.nodeId,
      text: `Climb ${stairDst2.label} ${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)} floor${Math.abs(diff) > 1 ? 's' : ''} to ${planDst.floorLabel}`,
      dist: Math.round(stairDist),
      indoor: true,
    });

    const stairDst = planDst.stairs[0];
    const legFinal = findIndoorPath(planDst, stairDst.navNodeId, endNode);
    indoorSegments.push({
      buildingId: dstBuildingId,
      floor: dstFloor,
      pts: legFinal.nodes.map((id) => [planDst.nodes[id].x, planDst.nodes[id].y]),
    });
    totalDistance += legFinal.dist;
    steps.push({
      nodeId: dstLoc.nodeId,
      text: `Walk along ${planDst.floorLabel} to ${dstLoc.name}`,
      dist: Math.round(legFinal.dist),
      indoor: true,
    });
  }

  const outdoorNodes = buildingChain.map((b) =>
    b === 'b_main' ? 'n_main_n' : b === 'b_pg' ? 'n_pg' : 'n_ke'
  );

  return {
    srcBuildingId,
    srcFloor,
    dstBuildingId,
    dstFloor,
    dstEntranceNodeId: dstLoc.nodeId,
    usesSkybridge: true,
    buildingChain,
    outdoorNodes,
    outdoorDistance: 0,
    totalDistance,
    steps,
    indoorSegments,
    srcStartPoint: { buildingId: srcBuildingId, floor: srcFloor, x: sp.x, y: sp.y },
    dstEndPoint: { buildingId: dstBuildingId, floor: dstFloor, x: ep.x, y: ep.y },
  };
}

export function computeFullPdrRoute(
  srcLoc: CampusLocation,
  dstLoc: CampusLocation
): UnifiedNavigationPlan | null {
  const srcFloor = getLocationFloor(srcLoc);
  const dstFloor = getLocationFloor(dstLoc);
  const srcBuildingId = srcLoc.buildingId && getBuildingFloorRange(srcLoc.buildingId) ? srcLoc.buildingId : null;
  const dstBuildingId = dstLoc.buildingId && getBuildingFloorRange(dstLoc.buildingId) ? dstLoc.buildingId : null;

  if (
    isSkybridgeBuilding(srcBuildingId) &&
    srcFloor !== null &&
    isSkybridgeBuilding(dstBuildingId) &&
    srcBuildingId !== dstBuildingId
  ) {
    const skybridgeCandidate = computeSkybridgePlan(
      srcLoc,
      dstLoc,
      srcBuildingId,
      srcFloor,
      dstBuildingId,
      dstFloor ?? 0
    );
    if (skybridgeCandidate) return skybridgeCandidate;
  }

  const outdoor = findOptimalPath(srcLoc.nodeId, dstLoc.nodeId, 'shortest');
  if (!outdoor) return null;

  const steps: RouteStep[] = [];
  const indoorSegments: IndoorPathSegment[] = [];
  let totalDistance = 0;

  let srcStartPoint: { buildingId: string; floor: number; x: number; y: number } | null = null;
  let dstEndPoint: { buildingId: string; floor: number; x: number; y: number } | null = null;

  if (srcBuildingId && dstBuildingId && srcBuildingId === dstBuildingId && srcFloor !== null) {
    const targetFloor = dstFloor ?? 0;
    const planSrc = getBuildingFloorPlan(srcBuildingId, srcFloor);
    const planDst = getBuildingFloorPlan(dstBuildingId, targetFloor);
    if (planSrc && planDst) {
      const startNode = resolveIndoorNodeForLocation(srcLoc, planSrc);
      const endNode = resolveIndoorNodeForLocation(dstLoc, planDst);
      const sp = planSrc.nodes[startNode];
      const ep = planDst.nodes[endNode];
      srcStartPoint = { buildingId: srcBuildingId, floor: srcFloor, x: sp.x, y: sp.y };
      dstEndPoint = { buildingId: dstBuildingId, floor: targetFloor, x: ep.x, y: ep.y };

      if (srcFloor === targetFloor) {
        const res = findIndoorPath(planSrc, startNode, endNode);
        const pts: [number, number][] = res.nodes.map((id) => [planSrc.nodes[id].x, planSrc.nodes[id].y]);
        indoorSegments.push({ buildingId: srcBuildingId, floor: srcFloor, pts });
        totalDistance += res.dist;
        steps.push({
          nodeId: srcLoc.nodeId,
          text: `Walk along ${planSrc.floorLabel} corridor to ${dstLoc.name}`,
          dist: Math.round(res.dist),
          indoor: true,
        });
      } else {
        const stairSrc = planSrc.stairs[0];
        const stairDst = planDst.stairs[0];
        const leg1 = findIndoorPath(planSrc, startNode, stairSrc.navNodeId);
        indoorSegments.push({
          buildingId: srcBuildingId,
          floor: srcFloor,
          pts: leg1.nodes.map((id) => [planSrc.nodes[id].x, planSrc.nodes[id].y]),
        });
        totalDistance += leg1.dist;
        if (leg1.dist > 1) {
          steps.push({
            nodeId: srcLoc.nodeId,
            text: `Walk to ${stairSrc.label} on ${planSrc.floorLabel}`,
            dist: Math.round(leg1.dist),
            indoor: true,
          });
        }

        const floorsDiff = targetFloor - srcFloor;
        const stairDist = Math.abs(floorsDiff) * 4.5;
        totalDistance += stairDist;
        steps.push({
          nodeId: srcLoc.nodeId,
          text: `Climb ${stairSrc.label} ${floorsDiff > 0 ? 'up' : 'down'} ${Math.abs(floorsDiff)} floor${Math.abs(floorsDiff) > 1 ? 's' : ''} to ${planDst.floorLabel}`,
          dist: Math.round(stairDist),
          indoor: true,
        });

        const leg2 = findIndoorPath(planDst, stairDst.navNodeId, endNode);
        indoorSegments.push({
          buildingId: dstBuildingId,
          floor: targetFloor,
          pts: leg2.nodes.map((id) => [planDst.nodes[id].x, planDst.nodes[id].y]),
        });
        totalDistance += leg2.dist;
        steps.push({
          nodeId: dstLoc.nodeId,
          text: `Walk along ${planDst.floorLabel} corridor to ${dstLoc.name}`,
          dist: Math.round(leg2.dist),
          indoor: true,
        });
      }

      return {
        srcBuildingId,
        srcFloor,
        dstBuildingId,
        dstFloor: targetFloor,
        dstEntranceNodeId: dstLoc.nodeId,
        usesSkybridge: false,
        buildingChain: [srcBuildingId],
        outdoorNodes: [srcLoc.nodeId],
        outdoorDistance: 0,
        totalDistance,
        steps,
        indoorSegments,
        srcStartPoint,
        dstEndPoint,
      };
    }
  }

  if (srcBuildingId && srcFloor !== null) {
    const planSrc = getBuildingFloorPlan(srcBuildingId, srcFloor);
    const planGround = getBuildingFloorPlan(srcBuildingId, 0);
    if (planSrc && planGround) {
      const startNode = resolveIndoorNodeForLocation(srcLoc, planSrc);
      const sp = planSrc.nodes[startNode];
      srcStartPoint = { buildingId: srcBuildingId, floor: srcFloor, x: sp.x, y: sp.y };

      const exitDoor = planGround.exits[0];
      if (srcFloor > 0 && planSrc.stairs[0] && planGround.stairs[0] && exitDoor) {
        const stairSrc = planSrc.stairs[0];
        const stairGround = planGround.stairs[0];
        const legToStair = findIndoorPath(planSrc, startNode, stairSrc.navNodeId);
        indoorSegments.push({
          buildingId: srcBuildingId,
          floor: srcFloor,
          pts: legToStair.nodes.map((id) => [planSrc.nodes[id].x, planSrc.nodes[id].y]),
        });
        totalDistance += legToStair.dist;
        steps.push({
          nodeId: srcLoc.nodeId,
          text: `Walk along ${planSrc.floorLabel} to ${stairSrc.label}`,
          dist: Math.round(legToStair.dist),
          indoor: true,
        });

        const stairDist = srcFloor * 4.5;
        totalDistance += stairDist;
        steps.push({
          nodeId: srcLoc.nodeId,
          text: `Take ${stairSrc.label} down ${srcFloor} floor${srcFloor > 1 ? 's' : ''} to Ground Floor`,
          dist: Math.round(stairDist),
          indoor: true,
        });

        const legToExit = findIndoorPath(planGround, stairGround.navNodeId, exitDoor.navNodeId);
        indoorSegments.push({
          buildingId: srcBuildingId,
          floor: 0,
          pts: legToExit.nodes.map((id) => [planGround.nodes[id].x, planGround.nodes[id].y]),
        });
        totalDistance += legToExit.dist;
        steps.push({
          nodeId: srcLoc.nodeId,
          text: `Exit ${planGround.buildingName} through ${exitDoor.label}`,
          dist: Math.round(legToExit.dist),
          indoor: true,
        });
      } else if (exitDoor) {
        const legToExit = findIndoorPath(planGround, startNode, exitDoor.navNodeId);
        indoorSegments.push({
          buildingId: srcBuildingId,
          floor: 0,
          pts: legToExit.nodes.map((id) => [planGround.nodes[id].x, planGround.nodes[id].y]),
        });
        totalDistance += legToExit.dist;
        steps.push({
          nodeId: srcLoc.nodeId,
          text: `Exit ${planGround.buildingName} through ${exitDoor.label}`,
          dist: Math.round(legToExit.dist),
          indoor: true,
        });
      }
    }
  }

  for (let i = 0; i < outdoor.nodes.length - 1; i++) {
    const a = GRAPH_NODES[outdoor.nodes[i]];
    const b = GRAPH_NODES[outdoor.nodes[i + 1]];
    const d = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
    steps.push({ nodeId: outdoor.nodes[i + 1], text: `Walk from ${a.name} toward ${b.name}`, dist: d });
  }
  totalDistance += outdoor.distance;

  if (dstBuildingId) {
    const targetFloor = dstFloor ?? 0;
    const planGround = getBuildingFloorPlan(dstBuildingId, 0);
    const planDst = getBuildingFloorPlan(dstBuildingId, targetFloor);
    const dstBldg = BUILDINGS.find((b) => b.id === dstBuildingId);

    if (planGround && planDst) {
      const enterDoor = planGround.exits[0];
      const endNode = resolveIndoorNodeForLocation(dstLoc, planDst);
      const ep = planDst.nodes[endNode];
      dstEndPoint = { buildingId: dstBuildingId, floor: targetFloor, x: ep.x, y: ep.y };

      if (targetFloor > 0 && enterDoor && planGround.stairs[0] && planDst.stairs[0]) {
        const stairGround = planGround.stairs[0];
        const stairDst = planDst.stairs[0];
        const legEnter = findIndoorPath(planGround, enterDoor.navNodeId, stairGround.navNodeId);
        indoorSegments.push({
          buildingId: dstBuildingId,
          floor: 0,
          pts: legEnter.nodes.map((id) => [planGround.nodes[id].x, planGround.nodes[id].y]),
        });
        totalDistance += legEnter.dist;
        steps.push({
          nodeId: dstLoc.nodeId,
          text: `Enter ${dstBldg?.shortName ?? planGround.buildingName} Ground Floor and walk to ${stairGround.label}`,
          dist: Math.round(legEnter.dist),
          indoor: true,
        });

        const stairDist = targetFloor * 4.5;
        totalDistance += stairDist;
        steps.push({
          nodeId: dstLoc.nodeId,
          text: `Climb ${stairGround.label} up ${targetFloor} floor${targetFloor > 1 ? 's' : ''} to ${planDst.floorLabel}`,
          dist: Math.round(stairDist),
          indoor: true,
        });

        const legFinal = findIndoorPath(planDst, stairDst.navNodeId, endNode);
        indoorSegments.push({
          buildingId: dstBuildingId,
          floor: targetFloor,
          pts: legFinal.nodes.map((id) => [planDst.nodes[id].x, planDst.nodes[id].y]),
        });
        totalDistance += legFinal.dist;
        steps.push({
          nodeId: dstLoc.nodeId,
          text: `Walk along ${planDst.floorLabel} corridor to ${dstLoc.name}`,
          dist: Math.round(legFinal.dist),
          indoor: true,
        });
      } else if (enterDoor) {
        const legFinal = findIndoorPath(planGround, enterDoor.navNodeId, endNode);
        indoorSegments.push({
          buildingId: dstBuildingId,
          floor: 0,
          pts: legFinal.nodes.map((id) => [planGround.nodes[id].x, planGround.nodes[id].y]),
        });
        totalDistance += legFinal.dist;
        steps.push({
          nodeId: dstLoc.nodeId,
          text: `Enter ${dstBldg?.shortName ?? planGround.buildingName} Ground Floor → ${dstLoc.name}`,
          dist: Math.round(legFinal.dist),
          indoor: true,
        });
      }
    }
  } else {
    steps.push({
      nodeId: dstLoc.nodeId,
      text: `Arrive at ${dstLoc.name}`,
      dist: 0,
    });
  }

  return {
    srcBuildingId,
    srcFloor,
    dstBuildingId,
    dstFloor,
    dstEntranceNodeId: dstLoc.nodeId,
    usesSkybridge: false,
    buildingChain: [srcBuildingId, dstBuildingId].filter((x): x is string => Boolean(x)),
    outdoorNodes: outdoor.nodes,
    outdoorDistance: outdoor.distance,
    totalDistance,
    steps,
    indoorSegments,
    srcStartPoint,
    dstEndPoint,
  };
}
