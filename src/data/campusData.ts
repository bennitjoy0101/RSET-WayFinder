export type PlaceCategory = 'acad' | 'fac' | 'sport' | 'entry';

export interface CategoryMeta {
  id: PlaceCategory;
  label: string;
  color: string;
}

export interface CampusPlace {
  id: string;
  name: string;
  shortName?: string;
  category: PlaceCategory;
  description: string;
  highlights: string[];
  floors?: string;
  // Direct world coordinates (X: West- -> East+, Z: North/River- -> South/Road+)
  worldCenter: [number, number];
  labelHeight: number;
  cameraOffset: [number, number, number];
  isFlat?: boolean;
}

export type CameraPresetId = 'isometric' | 'main-front' | 'aerial' | 'lake-side';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CATEGORIES: Record<PlaceCategory, CategoryMeta> = {
  acad: { id: 'acad', label: 'Academic', color: '#d4483b' },
  fac: { id: 'fac', label: 'Facilities', color: '#d98a26' },
  sport: { id: 'sport', label: 'Sports', color: '#2f9660' },
  entry: { id: 'entry', label: 'Entry & Roads', color: '#3a70d6' },
};

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'isometric',
    label: 'Overview',
    position: [12, 62, 86],
    target: [-2, 2, 2],
  },
  {
    id: 'main-front',
    label: 'Main Front',
    position: [26, 13.5, 30],
    target: [1, 4.5, 11],
  },
  {
    id: 'aerial',
    label: 'Aerial View',
    position: [-4, 86, 42],
    target: [-2, 1, 2],
  },
  {
    id: 'lake-side',
    label: 'Riverfront',
    position: [-66, 36, -54],
    target: [-10, 4, -14],
  },
];

export const CAMPUS_PLACES: CampusPlace[] = [
  {
    id: 'main',
    name: 'Main Building',
    category: 'acad',
    description:
      'The central four-story heart of Rajagiri School of Engineering & Technology, connected to PG Centre by Skywalk-1 and featuring terracotta hipped roofs, a grand porte-cochère entrance tower, open courtyards, and a blue octagonal skylight.',
    highlights: [
      'Southeast porte-cochère entrance & pyramidal clerestory tower',
      'Southwest wing crowned with blue octagonal skylight dome',
      'Central courtyard, twin wing light-wells & Skywalk-1 to PG Centre',
    ],
    floors: '4 Floors · Multi-wing Courtyard Complex',
    worldCenter: [0, 10],
    labelHeight: 11,
    cameraOffset: [18, 11.5, 20],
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
    cameraOffset: [22, 18, 24],
  },
  {
    id: 'pg',
    name: 'PG Centre',
    category: 'acad',
    description:
      'L-shaped postgraduate academic block nestled between KE Block and the Main Building, linked at the 2nd floor by Skywalk-1 and Skywalk-2 and fronted by the landscaped teardrop traffic island.',
    highlights: [
      '2nd-floor Skywalk-1 to Main Building & Skywalk-2 to KE Block',
      'Entrance facing the green teardrop campus loop island',
    ],
    floors: '4 Floors · Dual Skywalk Hub',
    worldCenter: [-12, -6],
    labelHeight: 10.5,
    cameraOffset: [18, 13, 20],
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
    labelHeight: 4.0,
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
