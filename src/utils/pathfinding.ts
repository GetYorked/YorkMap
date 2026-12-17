import {
  CAMPUS_ORIGIN_PRESETS,
  CampusBuilding,
  CampusRoom,
  DROP_OFF_ZONES,
  DropOffCategory,
  DropOffZone,
  findBuildingById,
  findDropOffById,
  findRoomById,
  LIVE_LOCATION_PRESETS,
  WALKWAY_EDGES,
  WALKWAY_NODES,
} from '../data/campusData';

export type ManoeuvreKind =
  | 'head'
  | 'straight'
  | 'turn-left'
  | 'turn-right'
  | 'slight-left'
  | 'slight-right'
  | 'enter'
  | 'elevator'
  | 'stairs'
  | 'arrive';

export interface RouteSegment {
  kind: 'outdoor' | 'indoor' | 'vertical';
  buildingId?: string;
  floor?: number;
  points: [number, number, number][];
}

export interface RouteStep {
  id: string;
  instruction: string;
  detail: string;
  streetName?: string;
  distanceMeters: number;
  durationSec: number;
  floor?: number;
  buildingId?: string;
  kind: ManoeuvreKind;
  focusPoint: [number, number, number];
}

export interface ComputedRoute {
  originLabel: string;
  destinationRoom: CampusRoom;
  destinationBuilding: CampusBuilding;
  entryEntranceLabel: string;
  accessible: boolean;
  totalDistanceMeters: number;
  estimatedMinutes: number;
  arrivalTimeLabel: string;
  segments: RouteSegment[];
  steps: RouteStep[];
}

const METERS_PER_UNIT = 7.5;

function dist3(a: [number, number, number], b: [number, number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function compassDirection(dx: number, dz: number): string {
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const norm = (deg + 360) % 360;
  if (norm < 22.5 || norm >= 337.5) return 'north';
  if (norm < 67.5) return 'northeast';
  if (norm < 112.5) return 'east';
  if (norm < 157.5) return 'southeast';
  if (norm < 202.5) return 'south';
  if (norm < 247.5) return 'southwest';
  if (norm < 292.5) return 'west';
  return 'northwest';
}

function classifyTurn(
  prev: [number, number, number],
  curr: [number, number, number],
  next: [number, number, number]
): { kind: ManoeuvreKind; phrase: string } {
  const ax = curr[0] - prev[0];
  const az = curr[2] - prev[2];
  const bx = next[0] - curr[0];
  const bz = next[2] - curr[2];
  const aLen = Math.hypot(ax, az);
  const bLen = Math.hypot(bx, bz);
  if (aLen < 0.01 || bLen < 0.01) {
    return { kind: 'straight', phrase: 'Continue straight' };
  }

  const cross = (ax * bz - az * bx) / (aLen * bLen);
  const dot = (ax * bx + az * bz) / (aLen * bLen);
  const angleDeg = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;

  if (angleDeg < 22) return { kind: 'straight', phrase: 'Continue straight' };
  if (cross > 0) {
    return angleDeg < 58
      ? { kind: 'slight-right', phrase: 'Keep right' }
      : { kind: 'turn-right', phrase: 'Turn right' };
  }
  return angleDeg < 58
    ? { kind: 'slight-left', phrase: 'Keep left' }
    : { kind: 'turn-left', phrase: 'Turn left' };
}

interface SolvedWalkChain {
  points: [number, number, number][];
  edgeNames: string[];
  nodeLabels: string[];
}

function solveWalkChain(
  startWorld: [number, number, number],
  targetNodeId: string,
  forcedStartNodeId?: string
): SolvedWalkChain {
  const nodeMap = new Map(WALKWAY_NODES.map((n) => [n.id, n]));
  const adj = new Map<string, { to: string; w: number; streetName: string }[]>();
  for (const n of WALKWAY_NODES) adj.set(n.id, []);

  for (const edge of WALKWAY_EDGES) {
    const nu = nodeMap.get(edge.from);
    const nv = nodeMap.get(edge.to);
    if (!nu || !nv) continue;
    const w = dist3(nu.pos, nv.pos);
    adj.get(edge.from)!.push({ to: edge.to, w, streetName: edge.streetName });
    adj.get(edge.to)!.push({ to: edge.from, w, streetName: edge.streetName });
  }

  let startId = forcedStartNodeId && nodeMap.has(forcedStartNodeId) ? forcedStartNodeId : '';
  if (!startId) {
    startId = 'cw-common-s';
    let bestD = Infinity;
    for (const n of WALKWAY_NODES) {
      const d = dist3(startWorld, n.pos);
      if (d < bestD) {
        bestD = d;
        startId = n.id;
      }
    }
  }

  if (startId === targetNodeId) {
    const tNode = nodeMap.get(targetNodeId)!;
    return {
      points: [
        [startWorld[0], 0.24, startWorld[2]],
        [tNode.pos[0], 0.24, tNode.pos[2]],
      ],
      edgeNames: ['Building Entrance Apron'],
      nodeLabels: ['Your Position', tNode.label],
    };
  }

  const distMap = new Map<string, number>();
  const prev = new Map<string, { id: string; street: string } | null>();
  const visited = new Set<string>();

  for (const n of WALKWAY_NODES) {
    distMap.set(n.id, Infinity);
    prev.set(n.id, null);
  }
  distMap.set(startId, 0);

  while (true) {
    let curr: string | null = null;
    let currD = Infinity;
    for (const [id, d] of distMap.entries()) {
      if (!visited.has(id) && d < currD) {
        curr = id;
        currD = d;
      }
    }
    if (!curr || curr === targetNodeId) break;
    visited.add(curr);

    for (const e of adj.get(curr) || []) {
      if (visited.has(e.to)) continue;
      const alt = currD + e.w;
      if (alt < (distMap.get(e.to) ?? Infinity)) {
        distMap.set(e.to, alt);
        prev.set(e.to, { id: curr, street: e.streetName });
      }
    }
  }

  const ids: string[] = [];
  const edgeNames: string[] = [];
  let trace: string | null = targetNodeId;
  while (trace) {
    ids.unshift(trace);
    const p = prev.get(trace);
    if (p) {
      edgeNames.unshift(p.street);
      trace = p.id;
    } else {
      trace = null;
    }
  }

  const points: [number, number, number][] = ids.map((id) => {
    const p = nodeMap.get(id)!.pos;
    return [p[0], 0.24, p[2]];
  });
  const nodeLabels = ids.map((id) => nodeMap.get(id)!.label);

  if (points.length > 0 && dist3(startWorld, points[0]) > 1.2) {
    points.unshift([startWorld[0], 0.24, startWorld[2]]);
    edgeNames.unshift('Campus Pedestrian Path');
    nodeLabels.unshift('Starting Point');
  }

  return { points, edgeNames, nodeLabels };
}

function formatArrivalClock(minutesFromNow: number): string {
  const arrival = new Date(Date.now() + minutesFromNow * 60_000);
  return arrival.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function findNearestDropOffForBuilding(
  buildingId: string,
  category?: DropOffCategory
): DropOffZone | null {
  const building = findBuildingById(buildingId);
  if (!building) return null;
  const pool = category
    ? DROP_OFF_ZONES.filter((z) => z.category === category)
    : DROP_OFF_ZONES;

  let best: DropOffZone | null = null;
  let bestD = Infinity;
  for (const zone of pool) {
    const d = dist3(zone.position, building.entranceWorld);
    if (d < bestD) {
      bestD = d;
      best = zone;
    }
  }
  return best;
}

export function computeCampusRoute(
  originId: string,
  destinationRoomId: string,
  accessible: boolean,
  liveUserPos: [number, number, number] = LIVE_LOCATION_PRESETS[0].pos
): ComputedRoute | null {
  const destLookup = findRoomById(destinationRoomId);
  if (!destLookup) return null;

  const { building, floor: targetFloorNum, room } = destLookup;
  const preset = CAMPUS_ORIGIN_PRESETS.find((p) => p.id === originId);
  const dropOff = originId.startsWith('dropoff-')
    ? findDropOffById(originId.slice('dropoff-'.length))
    : undefined;
  const originBuilding =
    !preset && !dropOff && originId.startsWith('b-')
      ? findBuildingById(originId.slice(2))
      : undefined;

  const isLiveOrigin = originId === 'origin-live';
  const originLabel = isLiveOrigin
    ? 'Your Live Location'
    : dropOff
    ? dropOff.name
    : preset
    ? preset.label
    : originBuilding
    ? `${originBuilding.shortName} Entrance`
    : 'Your Live Location';

  const startWorld: [number, number, number] = isLiveOrigin
    ? liveUserPos
    : dropOff
    ? dropOff.position
    : preset
    ? preset.worldPos
    : originBuilding
    ? originBuilding.entranceWorld
    : liveUserPos;

  const forcedStartNodeId = dropOff
    ? dropOff.walkNodeId
    : originId === 'origin-subway-yus'
    ? 'subway-yus'
    : originBuilding
    ? `b-${originBuilding.id}`
    : undefined;

  // Automatically pick the nearest entrance of Accolade West/East to the starting point
  let chosenEntrance = building.entrances[0];
  let bestEntranceDist = Infinity;
  for (const ent of building.entrances) {
    if (accessible && !ent.accessible) continue;
    const d = dist3(startWorld, ent.worldPos);
    if (d < bestEntranceDist) {
      bestEntranceDist = d;
      chosenEntrance = ent;
    }
  }

  const entryWorld = chosenEntrance
    ? chosenEntrance.worldPos
    : building.entranceWorld;
  const entryLabel = chosenEntrance
    ? chosenEntrance.label
    : `${building.shortName} Main Entrance`;

  const targetWalkNodeId = chosenEntrance?.walkNodeId ?? `b-${building.id}`;
  const segments: RouteSegment[] = [];
  const steps: RouteStep[] = [];
  let totalDist = 0;

  const startedAtTargetBuilding =
    (!isLiveOrigin && preset?.buildingId === building.id) ||
    originBuilding?.id === building.id ||
    dist3(startWorld, entryWorld) < 2.5;

  if (!startedAtTargetBuilding) {
    const directChain = solveWalkChain(startWorld, targetWalkNodeId, forcedStartNodeId);
    segments.push({
      kind: 'outdoor',
      points: directChain.points,
    });

    const pts = directChain.points;
    const names = directChain.edgeNames;
    let accDist = 0;
    let legStartIdx = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const segMeters = Math.max(
        6,
        Math.round(dist3(pts[i], pts[i + 1]) * METERS_PER_UNIT)
      );
      accDist += segMeters;
      totalDist += segMeters;

      const isLast = i === pts.length - 2;
      const currStreet = names[i] || 'Campus Walkway';
      const nextStreet = !isLast ? names[i + 1] || 'Campus Walkway' : '';

      if (isLast || currStreet !== nextStreet) {
        if (legStartIdx === 0) {
          const dir = compassDirection(
            pts[i + 1][0] - pts[0][0],
            pts[i + 1][2] - pts[0][2]
          );
          steps.push({
            id: `step-walk-${legStartIdx}`,
            kind: 'head',
            streetName: currStreet,
            instruction: `Head ${dir} on ${currStreet}`,
            detail: dropOff
              ? `Departing ${dropOff.shortLabel}`
              : isLast
              ? `Approach ${entryLabel}`
              : `Toward ${directChain.nodeLabels[i + 1] || nextStreet}`,
            distanceMeters: accDist,
            durationSec: Math.round(accDist / 1.35),
            focusPoint: pts[i + 1],
          });
        } else {
          const turn = classifyTurn(
            pts[legStartIdx - 1],
            pts[legStartIdx],
            pts[i + 1]
          );
          steps.push({
            id: `step-walk-${legStartIdx}`,
            kind: turn.kind,
            streetName: currStreet,
            instruction: `${turn.phrase} onto ${currStreet}`,
            detail: isLast
              ? `Entrance ahead (${entryLabel})`
              : `Continue toward ${directChain.nodeLabels[i + 1] || nextStreet}`,
            distanceMeters: accDist,
            durationSec: Math.round(accDist / 1.35),
            focusPoint: pts[legStartIdx],
          });
        }
        accDist = 0;
        legStartIdx = i + 1;
      }
    }
  }

  // Indoor Level 1 entry & multi-floor navigation
  const l1 = building.floors.find((f) => f.level === 1)!;
  const targetFloor = building.floors.find((f) => f.level === targetFloorNum)!;
  const bx = building.position[0];
  const bz = building.position[2];

  const toWorld = (
    localXZ: [number, number],
    elevation: number
  ): [number, number, number] => [bx + localXZ[0], elevation + 0.35, bz + localXZ[1]];

  const l1EntranceLocal = chosenEntrance
    ? [
        chosenEntrance.localOffset[0] * 0.72,
        chosenEntrance.localOffset[1] * 0.72,
      ] as [number, number]
    : l1.entrancePos ?? [0, -2.7];
  const l1EntryWorld = toWorld(l1EntranceLocal, l1.elevation);

  steps.push({
    id: 'step-enter',
    kind: 'enter',
    buildingId: building.id,
    floor: 1,
    streetName: entryLabel,
    instruction: `Enter ${building.shortName} via ${entryLabel}`,
    detail: 'Step-free automatic doors into Level 1 concourse',
    distanceMeters: 10,
    durationSec: 8,
    focusPoint: entryWorld,
  });
  totalDist += 10;

  if (targetFloorNum === 1) {
    const corridorMid: [number, number, number] = toWorld(
      [room.localPos[0] * 0.45, l1EntranceLocal[1] * 0.45],
      l1.elevation
    );
    const roomDoor: [number, number, number] = toWorld(room.localPos, l1.elevation);
    segments.push({
      kind: 'indoor',
      buildingId: building.id,
      floor: 1,
      points: [
        [entryWorld[0], l1.elevation + 0.35, entryWorld[2]],
        l1EntryWorld,
        corridorMid,
        roomDoor,
      ],
    });
    const indoorM = 24;
    totalDist += indoorM;
    steps.push({
      id: 'step-arrive',
      kind: 'arrive',
      buildingId: building.id,
      floor: 1,
      streetName: 'Level 1 Concourse',
      instruction: `Arrive at ${room.code} · ${room.name}`,
      detail: `Your destination is on Level 1`,
      distanceMeters: indoorM,
      durationSec: 18,
      focusPoint: roomDoor,
    });
  } else {
    const useElevator = accessible;
    const corePosL1 = useElevator ? l1.elevatorPos : l1.stairsPos;
    const corePosTarget = useElevator
      ? targetFloor.elevatorPos
      : targetFloor.stairsPos;

    const l1CoreWorld = toWorld(corePosL1, l1.elevation);
    const l1MidWorld = toWorld([corePosL1[0] * 0.5, 0], l1.elevation);

    segments.push({
      kind: 'indoor',
      buildingId: building.id,
      floor: 1,
      points: [
        [entryWorld[0], l1.elevation + 0.35, entryWorld[2]],
        l1EntryWorld,
        l1MidWorld,
        l1CoreWorld,
      ],
    });

    const coreLabel = useElevator ? 'Accessible Elevator Core' : 'Central Atrium Stairs';
    steps.push({
      id: 'step-to-core',
      kind: 'straight',
      buildingId: building.id,
      floor: 1,
      streetName: 'Level 1 Lobby',
      instruction: `Walk to ${coreLabel}`,
      detail: useElevator ? 'Barrier-free elevator bank' : 'Interior stairwell',
      distanceMeters: 20,
      durationSec: 16,
      focusPoint: l1CoreWorld,
    });
    totalDist += 20;

    const targetCoreWorld = toWorld(corePosTarget, targetFloor.elevation);
    segments.push({
      kind: 'vertical',
      buildingId: building.id,
      points: [l1CoreWorld, targetCoreWorld],
    });

    steps.push({
      id: 'step-vertical',
      kind: useElevator ? 'elevator' : 'stairs',
      buildingId: building.id,
      floor: targetFloorNum,
      streetName: targetFloor.label,
      instruction: `${useElevator ? 'Take Elevator' : 'Take Stairs'} to Level ${targetFloorNum}`,
      detail: `Exit onto ${targetFloor.label}`,
      distanceMeters: (targetFloorNum - 1) * 8,
      durationSec: useElevator ? 22 : 18,
      focusPoint: targetCoreWorld,
    });
    totalDist += (targetFloorNum - 1) * 8;

    const targetCorridorMid = toWorld(
      [(corePosTarget[0] + room.localPos[0]) * 0.5, 0.4],
      targetFloor.elevation
    );
    const roomWorld = toWorld(room.localPos, targetFloor.elevation);
    segments.push({
      kind: 'indoor',
      buildingId: building.id,
      floor: targetFloorNum,
      points: [targetCoreWorld, targetCorridorMid, roomWorld],
    });

    const hallM = 20;
    totalDist += hallM;
    steps.push({
      id: 'step-arrive',
      kind: 'arrive',
      buildingId: building.id,
      floor: targetFloorNum,
      streetName: `Level ${targetFloorNum} Corridor`,
      instruction: `Arrive at ${room.code} · ${room.name}`,
      detail: `${building.shortName} · Level ${targetFloorNum}`,
      distanceMeters: hallM,
      durationSec: 16,
      focusPoint: roomWorld,
    });
  }

  const totalSec = steps.reduce((acc, s) => acc + s.durationSec, 0);
  const estimatedMinutes = Math.max(1, Math.ceil(totalSec / 60));

  return {
    originLabel,
    destinationRoom: room,
    destinationBuilding: building,
    entryEntranceLabel: entryLabel,
    accessible,
    totalDistanceMeters: totalDist,
    estimatedMinutes,
    arrivalTimeLabel: formatArrivalClock(estimatedMinutes),
    segments,
    steps,
  };
}
