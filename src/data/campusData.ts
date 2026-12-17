export type RoomCategory =
  | 'lecture'
  | 'lab'
  | 'study'
  | 'event'
  | 'amenity'
  | 'transit';

export interface CampusRoom {
  id: string;
  code: string;
  name: string;
  buildingId: string;
  floor: number;
  category: RoomCategory;
  localPos: [number, number];
  size: [number, number];
  capacity?: number;
  accessible: boolean;
  description: string;
}

export interface BuildingFloor {
  level: number;
  label: string;
  elevation: number;
  rooms: CampusRoom[];
  elevatorPos: [number, number];
  stairsPos: [number, number];
  entrancePos?: [number, number];
}

export type BuildingStyle =
  | 'rotunda'
  | 'spire'
  | 'crystal'
  | 'cantilever'
  | 'curved'
  | 'courtyard'
  | 'conservatory'
  | 'vault'
  | 'brutalist'
  | 'arcade';

export interface BuildingEntrance {
  id: string;
  label: string;
  worldPos: [number, number, number];
  localOffset: [number, number];
  facingRad: number;
  accessible: boolean;
  walkNodeId: string;
}

export interface CampusBuilding {
  id: string;
  mapNumber: string;
  code: string;
  name: string;
  shortName: string;
  discipline: string;
  summary: string;
  hours: string;
  style: BuildingStyle;
  position: [number, number, number];
  footprint: [number, number];
  height: number;
  accentColor: string;
  primaryColor: string;
  entranceWorld: [number, number, number];
  entrances: BuildingEntrance[];
  floors: BuildingFloor[];
}

export type DropOffCategory = 'bus' | 'car' | 'accessibility' | 'delivery';

export interface DropOffZone {
  id: string;
  code: string;
  category: DropOffCategory;
  name: string;
  shortLabel: string;
  roadName: string;
  detail: string;
  rules: string;
  position: [number, number, number];
  facingRad: number;
  walkNodeId: string;
  nearbyBuildingIds: string[];
}

export interface CampusRoad {
  id: string;
  name: string;
  width: number;
  kind: 'arterial' | 'campus' | 'transit';
  points: [number, number, number][];
}

export interface CampusLandmark {
  id: string;
  name: string;
  kind: 'common' | 'pond' | 'woodlot' | 'field' | 'garage' | 'subway' | 'context';
  position: [number, number, number];
  size: [number, number];
  height?: number;
  color: string;
  shape?: 'box' | 'oval';
  mapNumber?: string;
}

export interface CampusEvent {
  id: string;
  title: string;
  organizer: string;
  dateLabel: string;
  timeLabel: string;
  buildingId: string;
  floor: number;
  roomId: string;
  category: string;
  description: string;
}

export interface CampusOriginPreset {
  id: string;
  label: string;
  kind: 'transit' | 'building';
  worldPos: [number, number, number];
  buildingId?: string;
}

export interface WalkwayNode {
  id: string;
  label: string;
  pos: [number, number, number];
}

export interface WalkwayEdge {
  from: string;
  to: string;
  streetName: string;
  width: number;
}

/**
 * Calibrated GPS -> Precinct Scene projection matching Google Maps &
 * April 2026 York University Keele Campus map around Accolade West (93) & East (92).
 * Origin [0, 0] anchored at Vari Hall / Central Walk (43.7731 N, -79.5034 W).
 */
export function latLngToWorld(
  lat: number,
  lng: number
): { x: number; z: number; inBounds: boolean } {
  const eastMeters = (lng - -79.5034) * 80240;
  const southMeters = -(lat - 43.7731) * 111111;
  const theta = (16.5 * Math.PI) / 180;
  const xMeters = eastMeters * Math.cos(theta) - southMeters * Math.sin(theta);
  const zMeters = eastMeters * Math.sin(theta) + southMeters * Math.cos(theta);
  const x = xMeters / 7.5;
  const z = zMeters / 7.5;
  const inBounds = x >= -24 && x <= 42 && z >= -20 && z <= 36;
  return { x, z, inBounds };
}

/**
 * Focused Precinct Scope: Accolade West (Map #93) & Accolade East (Map #92)
 */
export const CAMPUS_BUILDINGS: CampusBuilding[] = [
  {
    id: 'accolade-west',
    mapNumber: '93',
    code: 'ACW',
    name: 'Accolade West',
    shortName: 'Accolade West',
    discipline: 'Art Gallery (AGYU), Screening Halls & Spatial Studios',
    summary:
      'Western wing of the Accolade complex along Harry W. Arthurs Common and Fine Arts Rd, housing the Art Gallery of York University, tiered lecture halls, and digital media studios.',
    hours: '07:00 – 22:30',
    style: 'arcade',
    position: [3.2, 0, 12.2],
    footprint: [10.4, 7.6],
    height: 11.5,
    accentColor: '#E31837',
    primaryColor: '#E6EAEF',
    entranceWorld: [3.2, 0, 8.2],
    entrances: [
      {
        id: 'acw-north',
        label: 'Common & Subway North Doors',
        worldPos: [3.2, 0, 8.2],
        localOffset: [0, -4.0],
        facingRad: Math.PI,
        accessible: true,
        walkNodeId: 'ent-acw-north',
      },
      {
        id: 'acw-south',
        label: 'Fine Arts Rd Accessible Doors',
        worldPos: [3.2, 0, 16.2],
        localOffset: [0, 4.0],
        facingRad: 0,
        accessible: true,
        walkNodeId: 'ent-acw-south',
      },
      {
        id: 'acw-east',
        label: 'Central Breezeway Link (to ACE)',
        worldPos: [8.6, 0, 12.2],
        localOffset: [5.4, 0],
        facingRad: Math.PI / 2,
        accessible: true,
        walkNodeId: 'cw-breezeway',
      },
    ],
    floors: [
      {
        level: 1,
        label: 'L1 · AGYU Art Gallery & Concourse',
        elevation: 0.4,
        elevatorPos: [-3.1, -1.7],
        stairsPos: [3.1, -1.7],
        entrancePos: [0, -2.7],
        rooms: [
          {
            id: 'ACW-109',
            code: 'ACW 109',
            name: 'Art Gallery of York University (AGYU)',
            buildingId: 'accolade-west',
            floor: 1,
            category: 'event',
            localPos: [-2.2, 1.1],
            size: [4.0, 2.8],
            capacity: 110,
            accessible: true,
            description:
              'Contemporary public art gallery facing Harry W. Arthurs Common with step-free entry.',
          },
          {
            id: 'ACW-103',
            code: 'ACW 103',
            name: 'Screening & Lecture Hall',
            buildingId: 'accolade-west',
            floor: 1,
            category: 'lecture',
            localPos: [2.2, 1.1],
            size: [3.6, 2.8],
            capacity: 145,
            accessible: true,
            description:
              'Tiered screening theatre and main-floor lecture hall near the Central Breezeway.',
          },
          {
            id: 'ACW-106',
            code: 'ACW 106',
            name: 'Digital Media & Fabrication Lab',
            buildingId: 'accolade-west',
            floor: 1,
            category: 'lab',
            localPos: [0, -1.4],
            size: [3.2, 2.0],
            capacity: 36,
            accessible: true,
            description:
              'Computing and multimedia editing suite off the North Concourse.',
          },
        ],
      },
      {
        level: 2,
        label: 'L2 · Amphitheatre & Seminar Wing',
        elevation: 4.4,
        elevatorPos: [-3.1, -1.7],
        stairsPos: [3.1, -1.7],
        rooms: [
          {
            id: 'ACW-204',
            code: 'ACW 204',
            name: 'Accolade West Amphitheatre',
            buildingId: 'accolade-west',
            floor: 2,
            category: 'lecture',
            localPos: [-1.8, 1.1],
            size: [4.2, 2.8],
            capacity: 180,
            accessible: true,
            description:
              'Primary second-floor lecture hall with accessible rear and front seating.',
          },
          {
            id: 'ACW-206',
            code: 'ACW 206',
            name: 'Visual Arts Seminar Suite',
            buildingId: 'accolade-west',
            floor: 2,
            category: 'study',
            localPos: [2.3, 1.1],
            size: [3.4, 2.6],
            capacity: 42,
            accessible: true,
            description:
              'Collaborative critique room connected to the Level 2 ACE skybridge.',
          },
        ],
      },
      {
        level: 3,
        label: 'L3 · Design & Acoustic Studios',
        elevation: 8.4,
        elevatorPos: [-3.1, -1.7],
        stairsPos: [3.1, -1.7],
        rooms: [
          {
            id: 'ACW-304',
            code: 'ACW 304',
            name: 'Interactive Spatial Design Studio',
            buildingId: 'accolade-west',
            floor: 3,
            category: 'lab',
            localPos: [-1.7, 1.0],
            size: [4.2, 2.8],
            capacity: 40,
            accessible: true,
            description:
              'Digital media, interactive exhibition, and motion design studio.',
          },
          {
            id: 'ACW-302',
            code: 'ACW 302',
            name: 'Sound & Acoustic Production Lab',
            buildingId: 'accolade-west',
            floor: 3,
            category: 'lab',
            localPos: [2.4, 1.0],
            size: [3.2, 2.6],
            capacity: 24,
            accessible: true,
            description:
              'Isolated audio mixing and spatial sound engineering suite.',
          },
        ],
      },
    ],
  },
  {
    id: 'accolade-east',
    mapNumber: '92',
    code: 'ACE',
    name: 'Accolade East',
    shortName: 'Accolade East',
    discipline: 'Recital Hall, Fecan Theatre, Cinema & Music Studios',
    summary:
      'Flagship performance wing bordering Harry W. Arthurs Common and Ian Macdonald Blvd, housing the Tribute Communities Recital Hall, Sandra Faire & Ivan Fecan Theatre, Gales Gallery, and Price Family Cinema.',
    hours: '07:00 – 23:00',
    style: 'cantilever',
    position: [15.8, 0, 12.2],
    footprint: [10.8, 7.8],
    height: 12.8,
    accentColor: '#1A73E8',
    primaryColor: '#DFE4EB',
    entranceWorld: [15.8, 0, 8.1],
    entrances: [
      {
        id: 'ace-north',
        label: 'Common & Subway North Doors',
        worldPos: [15.8, 0, 8.1],
        localOffset: [0, -4.1],
        facingRad: Math.PI,
        accessible: true,
        walkNodeId: 'ent-ace-north',
      },
      {
        id: 'ace-east',
        label: 'Ian Macdonald Blvd Curbside Doors',
        worldPos: [21.4, 0, 12.2],
        localOffset: [5.6, 0],
        facingRad: Math.PI / 2,
        accessible: true,
        walkNodeId: 'ent-ace-east',
      },
      {
        id: 'ace-south',
        label: 'Fine Arts Rd Theatre Lobby Doors',
        worldPos: [15.8, 0, 16.3],
        localOffset: [0, 4.1],
        facingRad: 0,
        accessible: true,
        walkNodeId: 'ent-ace-south',
      },
      {
        id: 'ace-west',
        label: 'Central Breezeway Link (to ACW)',
        worldPos: [10.2, 0, 12.2],
        localOffset: [-5.6, 0],
        facingRad: -Math.PI / 2,
        accessible: true,
        walkNodeId: 'cw-breezeway',
      },
    ],
    floors: [
      {
        level: 1,
        label: 'L1 · Recital Hall, Theatre & Box Office',
        elevation: 0.4,
        elevatorPos: [-3.2, -1.8],
        stairsPos: [3.2, -1.8],
        entrancePos: [0, -2.8],
        rooms: [
          {
            id: 'ACE-102',
            code: 'ACE 102',
            name: 'Tribute Communities Recital Hall',
            buildingId: 'accolade-east',
            floor: 1,
            category: 'event',
            localPos: [-2.2, 1.0],
            size: [4.2, 3.0],
            capacity: 320,
            accessible: true,
            description:
              'Acoustically engineered 320-seat concert and keynote hall with barrier-free balcony & stalls.',
          },
          {
            id: 'ACE-104',
            code: 'ACE 104',
            name: 'Sandra Faire & Ivan Fecan Theatre',
            buildingId: 'accolade-east',
            floor: 1,
            category: 'event',
            localPos: [2.3, 1.0],
            size: [4.0, 3.0],
            capacity: 375,
            accessible: true,
            description:
              'Main proscenium theatre and stage venue off the Fine Arts Rd & Ian Macdonald lobbies.',
          },
          {
            id: 'ACE-108',
            code: 'ACE 108',
            name: 'Gales Gallery & Theatre Box Office',
            buildingId: 'accolade-east',
            floor: 1,
            category: 'amenity',
            localPos: [0, -1.5],
            size: [3.4, 2.0],
            accessible: true,
            description:
              'Student-run exhibition gallery, box office desk, and main lobby atrium.',
          },
        ],
      },
      {
        level: 2,
        label: 'L2 · Price Family Cinema & Rehearsal',
        elevation: 4.4,
        elevatorPos: [-3.2, -1.8],
        stairsPos: [3.2, -1.8],
        rooms: [
          {
            id: 'ACE-214',
            code: 'ACE 214',
            name: 'Price Family Screening Cinema',
            buildingId: 'accolade-east',
            floor: 2,
            category: 'lecture',
            localPos: [-1.8, 1.0],
            size: [4.4, 2.9],
            capacity: 150,
            accessible: true,
            description:
              '4K cinema screening room and film studies lecture theatre.',
          },
          {
            id: 'ACE-205',
            code: 'ACE 205',
            name: 'McLean Performance & Rehearsal Studio',
            buildingId: 'accolade-east',
            floor: 2,
            category: 'lab',
            localPos: [2.4, 1.0],
            size: [3.6, 2.7],
            capacity: 55,
            accessible: true,
            description:
              'Sprung-floor dance, black-box theatre, and ensemble rehearsal space.',
          },
        ],
      },
      {
        level: 3,
        label: 'L3 · Music Ensemble & Stagecraft',
        elevation: 8.4,
        elevatorPos: [-3.2, -1.8],
        stairsPos: [3.2, -1.8],
        rooms: [
          {
            id: 'ACE-301',
            code: 'ACE 301',
            name: 'Choral & Jazz Ensemble Hall',
            buildingId: 'accolade-east',
            floor: 3,
            category: 'event',
            localPos: [-1.8, 1.0],
            size: [4.2, 2.8],
            capacity: 85,
            accessible: true,
            description:
              'Acoustic timber-paneled rehearsal hall with panoramic Common views.',
          },
          {
            id: 'ACE-306',
            code: 'ACE 306',
            name: 'Motion Capture & Stagecraft Studio',
            buildingId: 'accolade-east',
            floor: 3,
            category: 'lab',
            localPos: [2.3, 1.0],
            size: [3.6, 2.6],
            capacity: 30,
            accessible: true,
            description:
              'Optical motion capture and digital scenic design laboratory.',
          },
        ],
      },
    ],
  },
];

/**
 * Focused Drop-Off & Pick-Up Bays surrounding Accolade West (93) & Accolade East (92):
 * Buses, Cars (PPUDO), Accessibility / Wheel-Trans, and Delivery Drivers.
 */
export const DROP_OFF_ZONES: DropOffZone[] = [
  // 1. BUS DROP-OFF & PICK-UP
  {
    id: 'bus-common-yus',
    code: 'BUS · YUS',
    category: 'bus',
    name: 'YorkU Subway & Ian Macdonald Bus Hub',
    shortLabel: 'Subway Bus Hub',
    roadName: 'Ian Macdonald Blvd (North of Common)',
    detail:
      'Primary transit bus bays beside YorkU Subway Station (100), a 2-minute straight walk south across the Common to ACW & ACE North Doors.',
    rules: 'TTC / YRT Transit Corridor · No private cars',
    position: [13, 0, -14],
    facingRad: 0,
    walkNodeId: 'drop-bus-yus',
    nearbyBuildingIds: ['accolade-west', 'accolade-east'],
  },
  {
    id: 'bus-ian-finearts',
    code: 'BUS · IMB',
    category: 'bus',
    name: 'Ian Macdonald & Fine Arts Bus Stop',
    shortLabel: 'Ian Macdonald Stop',
    roadName: 'Ian Macdonald Blvd at Accolade East',
    detail:
      'Curbside transit bay directly east of Accolade East Curbside Doors for quick access to Recital Hall & Fecan Theatre.',
    rules: 'Transit shelter & level boarding pad',
    position: [24.2, 0, 8.5],
    facingRad: -Math.PI / 2,
    walkNodeId: 'drop-bus-imb',
    nearbyBuildingIds: ['accolade-east', 'accolade-west'],
  },

  // 2. CAR PASSENGER PICK-UP & DROP-OFF (PPUDO)
  {
    id: 'car-fine-arts',
    code: 'CAR · P1',
    category: 'car',
    name: 'Fine Arts Rd Accolade PPUDO Layby',
    shortLabel: 'Fine Arts Car Drop',
    roadName: 'Fine Arts Rd (South of ACW & ACE)',
    detail:
      'Main passenger car & rideshare pick-up/drop-off directly facing both Accolade West and Accolade East South Doors.',
    rules: '5-min active passenger pick-up / drop-off only',
    position: [9.5, 0, 19.8],
    facingRad: Math.PI,
    walkNodeId: 'drop-car-fine',
    nearbyBuildingIds: ['accolade-west', 'accolade-east'],
  },
  {
    id: 'car-ian-macdonald',
    code: 'CAR · P2',
    category: 'car',
    name: 'Ian Macdonald Blvd Accolade East PPUDO',
    shortLabel: 'East Curb Car Drop',
    roadName: 'Ian Macdonald Blvd (Outside ACE East)',
    detail:
      'Rideshare & visitor drop-off bay directly outside Accolade East Curbside Doors and near York Lanes Parking Garage (72).',
    rules: '5-min PPUDO · Adjacent to Garage 72',
    position: [24.2, 0, 14.2],
    facingRad: -Math.PI / 2,
    walkNodeId: 'drop-car-imb',
    nearbyBuildingIds: ['accolade-east'],
  },

  // 3. ACCESSIBILITY CARS / WHEEL-TRANS / MOBILITY ON-REQUEST
  {
    id: 'acc-ace-east',
    code: 'ACC · W1',
    category: 'accessibility',
    name: 'Accolade East Wheel-Trans & Accessible Bay',
    shortLabel: 'ACE Accessible Bay',
    roadName: 'Ian Macdonald & Fine Arts Corner',
    detail:
      'Barrier-free TTC Wheel-Trans, YRT Mobility On-Request & accessible permit layby with zero-step curb cut into ACE Lobby.',
    rules: 'Accessible permit / Wheel-Trans · Level entry',
    position: [22.8, 0, 18.8],
    facingRad: Math.PI,
    walkNodeId: 'drop-acc-ace',
    nearbyBuildingIds: ['accolade-east', 'accolade-west'],
  },
  {
    id: 'acc-acw-west',
    code: 'ACC · W2',
    category: 'accessibility',
    name: 'Accolade West Barrier-Free Drop-Off Bay',
    shortLabel: 'ACW Accessible Bay',
    roadName: 'Fine Arts Rd West (Outside ACW South)',
    detail:
      'Step-free accessible vehicle drop-off directly aligned with Accolade West automatic South Doors and elevator core.',
    rules: 'Zero-step ramp · Elevator 15m inside',
    position: [2.2, 0, 19.6],
    facingRad: Math.PI,
    walkNodeId: 'drop-acc-acw',
    nearbyBuildingIds: ['accolade-west'],
  },

  // 4. DELIVERY DRIVERS & LOADING DOCKS
  {
    id: 'del-ace-stage',
    code: 'DEL · D1',
    category: 'delivery',
    name: 'Accolade East Stage & Scene Shop Dock',
    shortLabel: 'ACE Stage Dock',
    roadName: 'Fine Arts Rd East Service Apron',
    detail:
      'Dedicated loading bay for instruments, AV gear, catering, and couriers serving Tribute Recital Hall & Fecan Theatre.',
    rules: 'Commercial delivery / courier check-in · 4.2m clearance',
    position: [19.2, 0, 19.8],
    facingRad: Math.PI,
    walkNodeId: 'drop-del-ace',
    nearbyBuildingIds: ['accolade-east'],
  },
  {
    id: 'del-acw-gallery',
    code: 'DEL · D2',
    category: 'delivery',
    name: 'Accolade West Gallery & Parcel Dock',
    shortLabel: 'ACW Service Dock',
    roadName: 'Fine Arts Rd West Service Apron',
    detail:
      'Service receiving bay for AGYU art shipments, courier parcels, and studio supplies off Fine Arts Rd West.',
    rules: '15-min courier / freight receiving bay',
    position: [-2.6, 0, 18.6],
    facingRad: Math.PI / 2,
    walkNodeId: 'drop-del-acw',
    nearbyBuildingIds: ['accolade-west'],
  },
];

/**
 * Precinct Road Network (aligned to April 2026 Keele PDF & Google Maps)
 */
export const CAMPUS_ROADS: CampusRoad[] = [
  {
    id: 'road-ian-macdonald',
    name: 'Ian Macdonald Blvd',
    width: 4.4,
    kind: 'transit',
    points: [
      [-12, 0.05, -16],
      [14, 0.05, -16],
      [25, 0.05, -10],
      [25, 0.05, 5],
      [25, 0.05, 20.5],
      [25, 0.05, 32],
    ],
  },
  {
    id: 'road-fine-arts',
    name: 'Fine Arts Road',
    width: 3.6,
    kind: 'campus',
    points: [
      [-5, 0.045, 20.5],
      [10, 0.045, 20.5],
      [25, 0.045, 20.5],
    ],
  },
  {
    id: 'road-york-blvd',
    name: 'York Boulevard',
    width: 4.2,
    kind: 'arterial',
    points: [
      [25, 0.045, 3],
      [42, 0.045, 3],
    ],
  },
];

/**
 * Surrounding Precinct Context (Harry W. Arthurs Common, TTC Subway 100, and subtle neighboring context footprints)
 */
export const CAMPUS_LANDMARKS: CampusLandmark[] = [
  {
    id: 'harry-arthurs-common',
    name: 'Harry W. Arthurs Common',
    kind: 'common',
    position: [10, 0.03, -2],
    size: [18, 13],
    color: '#A7D7B1',
    shape: 'oval',
  },
  {
    id: 'yorku-subway-100',
    name: 'York University Subway Station (100)',
    kind: 'subway',
    position: [10.5, 0.08, -2.5],
    size: [5.4, 4.0],
    height: 3.1,
    color: '#E31837',
    shape: 'oval',
  },
  {
    id: 'ctx-vari-hall',
    name: 'Vari Hall (30)',
    kind: 'context',
    position: [-5.5, 0, -1],
    size: [7.5, 7.5],
    height: 2.2,
    color: '#CBD5E1',
    mapNumber: '30',
  },
  {
    id: 'ctx-york-lanes',
    name: 'York Lanes (24)',
    kind: 'context',
    position: [20.5, 0, -4.5],
    size: [6.8, 7.5],
    height: 2.2,
    color: '#CBD5E1',
    mapNumber: '24',
  },
  {
    id: 'ctx-schulich',
    name: 'Schulich (42)',
    kind: 'context',
    position: [33.5, 0, 14.5],
    size: [9.5, 8.5],
    height: 2.4,
    color: '#CBD5E1',
    mapNumber: '42',
  },
  {
    id: 'ctx-goldfarb',
    name: 'Goldfarb Centre (36)',
    kind: 'context',
    position: [3.0, 0, 27.5],
    size: [8.5, 6.2],
    height: 2.0,
    color: '#CBD5E1',
    mapNumber: '36',
  },
  {
    id: 'ctx-film-theatre',
    name: 'Film & Theatre (38)',
    kind: 'context',
    position: [15.5, 0, 27.5],
    size: [9.0, 6.2],
    height: 2.0,
    color: '#CBD5E1',
    mapNumber: '38',
  },
  {
    id: 'garage-york-lanes',
    name: 'York Lanes Parking Garage (72)',
    kind: 'garage',
    position: [33.5, 0.05, -8],
    size: [9.0, 6.5],
    height: 4.0,
    color: '#CBD5E1',
    shape: 'box',
  },
];

export const WALKWAY_NODES: WalkwayNode[] = [
  // Common & Subway Spine
  { id: 'subway-yus', label: 'York University Subway Station (100)', pos: [10.5, 0.1, -2.5] },
  { id: 'cw-common-nw', label: 'Harry W. Arthurs Common NW', pos: [3.2, 0.1, 2.0] },
  { id: 'cw-common-ne', label: 'Harry W. Arthurs Common NE', pos: [15.8, 0.1, 2.0] },
  { id: 'cw-common-s', label: 'Accolade North Plaza', pos: [9.5, 0.1, 6.4] },

  // Central Breezeway & Entrances
  { id: 'ent-acw-north', label: 'ACW North Doors', pos: [3.2, 0.1, 8.0] },
  { id: 'ent-ace-north', label: 'ACE North Doors', pos: [15.8, 0.1, 7.9] },
  { id: 'cw-breezeway', label: 'ACW / ACE Central Breezeway', pos: [9.5, 0.1, 12.2] },
  { id: 'ent-ace-east', label: 'ACE Ian Macdonald Doors', pos: [21.6, 0.1, 12.2] },
  { id: 'ent-acw-south', label: 'ACW Fine Arts Doors', pos: [3.2, 0.1, 16.4] },
  { id: 'ent-ace-south', label: 'ACE Fine Arts Doors', pos: [15.8, 0.1, 16.5] },

  // Canonical building nodes for pathfinding
  { id: 'b-accolade-west', label: 'Accolade West Entrance', pos: [3.2, 0.1, 8.0] },
  { id: 'b-accolade-east', label: 'Accolade East Entrance', pos: [15.8, 0.1, 7.9] },

  // South Fine Arts & East Ian Macdonald Sidewalks
  { id: 'fa-west', label: 'Fine Arts Rd West Walk', pos: [3.2, 0.1, 18.2] },
  { id: 'fa-mid', label: 'Fine Arts Rd Central Walk', pos: [9.5, 0.1, 18.2] },
  { id: 'fa-east', label: 'Fine Arts Rd East Walk', pos: [15.8, 0.1, 18.2] },
  { id: 'imb-east-mid', label: 'Ian Macdonald Blvd Sidewalk', pos: [23.0, 0.1, 12.2] },
  { id: 'imb-corner', label: 'Ian Macdonald & Fine Arts Corner', pos: [22.8, 0.1, 18.2] },

  // Drop-off Nodes
  { id: 'drop-bus-yus', label: 'Subway Bus Hub', pos: [13, 0.1, -14] },
  { id: 'drop-bus-imb', label: 'Ian Macdonald Bus Stop', pos: [24.2, 0.1, 8.5] },
  { id: 'drop-car-fine', label: 'Fine Arts Car Drop', pos: [9.5, 0.1, 19.8] },
  { id: 'drop-car-imb', label: 'East Curb Car Drop', pos: [24.2, 0.1, 14.2] },
  { id: 'drop-acc-ace', label: 'ACE Accessible Bay', pos: [22.8, 0.1, 18.8] },
  { id: 'drop-acc-acw', label: 'ACW Accessible Bay', pos: [2.2, 0.1, 19.6] },
  { id: 'drop-del-ace', label: 'ACE Stage Dock', pos: [19.2, 0.1, 19.8] },
  { id: 'drop-del-acw', label: 'ACW Service Dock', pos: [-2.6, 0.1, 18.6] },
];

export const WALKWAY_EDGES: WalkwayEdge[] = [
  // Common to Accolade North Plazas
  { from: 'subway-yus', to: 'cw-common-nw', streetName: 'Harry W. Arthurs Common', width: 2.8 },
  { from: 'subway-yus', to: 'cw-common-ne', streetName: 'Harry W. Arthurs Common', width: 2.8 },
  { from: 'subway-yus', to: 'cw-common-s', streetName: 'Harry W. Arthurs Common', width: 3.2 },
  { from: 'cw-common-nw', to: 'ent-acw-north', streetName: 'ACW North Plaza', width: 2.8 },
  { from: 'cw-common-ne', to: 'ent-ace-north', streetName: 'ACE North Plaza', width: 2.8 },
  { from: 'cw-common-s', to: 'ent-acw-north', streetName: 'Accolade North Promenade', width: 2.8 },
  { from: 'cw-common-s', to: 'ent-ace-north', streetName: 'Accolade North Promenade', width: 2.8 },
  { from: 'cw-common-s', to: 'cw-breezeway', streetName: 'Central Breezeway', width: 2.6 },

  // Entrances <-> Canonical Building Nodes
  { from: 'ent-acw-north', to: 'b-accolade-west', streetName: 'ACW North Doors', width: 2.6 },
  { from: 'ent-ace-north', to: 'b-accolade-east', streetName: 'ACE North Doors', width: 2.6 },

  // Breezeway & South Entrances
  { from: 'cw-breezeway', to: 'fa-mid', streetName: 'Central Breezeway', width: 2.6 },
  { from: 'ent-acw-south', to: 'fa-west', streetName: 'ACW South Apron', width: 2.8 },
  { from: 'ent-ace-south', to: 'fa-east', streetName: 'ACE South Apron', width: 2.8 },
  { from: 'fa-west', to: 'fa-mid', streetName: 'Fine Arts Rd Walk', width: 2.8 },
  { from: 'fa-mid', to: 'fa-east', streetName: 'Fine Arts Rd Walk', width: 2.8 },
  { from: 'fa-east', to: 'imb-corner', streetName: 'Fine Arts Rd Walk', width: 2.8 },

  // East Sidewalk (Ian Macdonald Blvd)
  { from: 'ent-ace-east', to: 'imb-east-mid', streetName: 'ACE East Apron', width: 2.8 },
  { from: 'imb-east-mid', to: 'imb-corner', streetName: 'Ian Macdonald Sidewalk', width: 2.8 },
  { from: 'cw-common-ne', to: 'imb-east-mid', streetName: 'Ian Macdonald Sidewalk', width: 2.6 },

  // Drop-Off Bay Walk Connections
  { from: 'drop-bus-yus', to: 'subway-yus', streetName: 'Subway Plaza Walk', width: 3.0 },
  { from: 'drop-bus-imb', to: 'imb-east-mid', streetName: 'Ian Macdonald Sidewalk', width: 2.6 },
  { from: 'drop-car-imb', to: 'imb-east-mid', streetName: 'Ian Macdonald Sidewalk', width: 2.6 },
  { from: 'drop-acc-ace', to: 'imb-corner', streetName: 'ACE Accessible Curb Ramp', width: 2.6 },
  { from: 'drop-car-fine', to: 'fa-mid', streetName: 'Fine Arts Crosswalk', width: 2.8 },
  { from: 'drop-acc-acw', to: 'fa-west', streetName: 'ACW Accessible Curb Ramp', width: 2.6 },
  { from: 'drop-del-ace', to: 'fa-east', streetName: 'ACE Stage Service Walk', width: 2.4 },
  { from: 'drop-del-acw', to: 'fa-west', streetName: 'ACW West Service Walk', width: 2.4 },
];

export const CAMPUS_ORIGIN_PRESETS: CampusOriginPreset[] = [
  {
    id: 'origin-subway-yus',
    label: 'York University TTC Subway Station (100)',
    kind: 'transit',
    worldPos: [10.5, 0, -2.5],
  },
];

export const LIVE_LOCATION_PRESETS: {
  id: string;
  label: string;
  pos: [number, number, number];
  headingRad: number;
}[] = [
  {
    id: 'loc-subway',
    label: 'YorkU Subway Exit (Common)',
    pos: [10.5, 0.15, -1.0],
    headingRad: Math.PI,
  },
  {
    id: 'loc-breezeway',
    label: 'ACW / ACE Breezeway',
    pos: [9.5, 0.15, 11.5],
    headingRad: 0,
  },
  {
    id: 'loc-finearts',
    label: 'Fine Arts Rd Car Drop',
    pos: [9.5, 0.15, 18.8],
    headingRad: 0,
  },
  {
    id: 'loc-ian',
    label: 'Ian Macdonald Curbside',
    pos: [22.8, 0.15, 12.2],
    headingRad: -Math.PI / 2,
  },
];

export const CAMPUS_EVENTS: CampusEvent[] = [
  {
    id: 'recital-gala',
    title: 'YorkU Wind & Chamber Symphony Gala',
    organizer: 'Department of Music · AMPD',
    dateLabel: 'Today',
    timeLabel: '19:30 – 21:30',
    buildingId: 'accolade-east',
    floor: 1,
    roomId: 'ACE-102',
    category: 'Concert',
    description:
      'Evening orchestral performance inside Tribute Communities Recital Hall; step-free seating via ACE South or East lobbies.',
  },
  {
    id: 'agyu-exhibition',
    title: 'AGYU Opening: Speculative Architectures',
    organizer: 'Art Gallery of York University',
    dateLabel: 'Today',
    timeLabel: '16:00 – 19:00',
    buildingId: 'accolade-west',
    floor: 1,
    roomId: 'ACW-109',
    category: 'Exhibition',
    description:
      'Curator walkthrough and spatial installations inside the AGYU ground-floor gallery in Accolade West.',
  },
  {
    id: 'cinema-showcase',
    title: 'Cinespace Student Film Screening',
    organizer: 'Department of Cinema & Media Arts',
    dateLabel: 'Tomorrow',
    timeLabel: '14:00 – 16:30',
    buildingId: 'accolade-east',
    floor: 2,
    roomId: 'ACE-214',
    category: 'Screening',
    description:
      '4K thesis film showcase inside Price Family Cinema on Level 2 of Accolade East.',
  },
  {
    id: 'spatial-design-crit',
    title: 'Interactive Spatial Design Open Critique',
    organizer: 'Design Studio · AMPD',
    dateLabel: 'Fri, Dec 18',
    timeLabel: '13:00 – 16:00',
    buildingId: 'accolade-west',
    floor: 3,
    roomId: 'ACW-304',
    category: 'Studio Demo',
    description:
      'Open third-floor studio showcase featuring physical prototypes and spatial wayfinding installations.',
  },
];

export function getAllRooms(): CampusRoom[] {
  return CAMPUS_BUILDINGS.flatMap((b) => b.floors.flatMap((f) => f.rooms));
}

export function findBuildingById(id: string): CampusBuilding | undefined {
  return CAMPUS_BUILDINGS.find((b) => b.id === id);
}

export function findDropOffById(id: string): DropOffZone | undefined {
  return DROP_OFF_ZONES.find((d) => d.id === id);
}

export function findRoomById(roomId: string): {
  building: CampusBuilding;
  floor: number;
  room: CampusRoom;
} | undefined {
  for (const building of CAMPUS_BUILDINGS) {
    for (const floor of building.floors) {
      const room = floor.rooms.find(
        (r) => r.id.toLowerCase() === roomId.toLowerCase()
      );
      if (room) {
        return { building, floor: floor.level, room };
      }
    }
  }
  return undefined;
}
