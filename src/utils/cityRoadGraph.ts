import { MAP_IMG_H, MAP_IMG_W, mapToScreen } from './mapProjection';
import type { CoverTransform, MapPoint } from './mapProjection';

export interface RoadNode {
  id: string;
  label: string;
  x: number;
  y: number;
  districtId?: string;
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  points: MapPoint[];
  cumLengths: number[];
  totalLength: number;
}

export interface PathStep {
  edgeIndex: number;
  forward: boolean;
  fromNodeId: string;
  toNodeId: string;
}

export const DISTRICT_TARGET_NODE: Record<string, string> = {
  case_01: 'CASE_01',
  case_02: 'CASE_02',
  case_03: 'M_W'
};

export const ROAD_NODES: readonly RoadNode[] = [
  // Downtown grid
  { id: 'N_W', label: 'Waterfront Ave & West St', x: 0.52, y: 0.5 },
  { id: 'N_M', label: 'Waterfront Ave & Center St', x: 0.602, y: 0.5 },
  { id: 'N_B', label: 'River Bridge South Plaza', x: 0.756, y: 0.5 },
  { id: 'N_E', label: 'Waterfront Ave & East St', x: 0.922, y: 0.5 },

  { id: 'M_C', label: 'Overpass Ramp Entry', x: 0.44, y: 0.655 },
  {
    id: 'M_W',
    label: 'Financial District · Tower Corner',
    x: 0.52,
    y: 0.655,
    districtId: 'case_03'
  },
  { id: 'M_M', label: 'Midtown Dispatch', x: 0.602, y: 0.655 },
  { id: 'M_E', label: 'Midtown East & Dockside', x: 0.922, y: 0.655 },

  { id: 'S_W', label: 'South Ave & West St', x: 0.52, y: 0.782 },
  { id: 'S_M', label: 'South Ave & Center St', x: 0.602, y: 0.782 },
  { id: 'S_E', label: 'South Ave & East St', x: 0.922, y: 0.782 },

  // Coastal Highway & Cloverleaf
  { id: 'CLOV', label: 'Coastal Cloverleaf Interchange', x: 0.212, y: 0.728 },
  { id: 'HWY_MID', label: 'Coastal Highway South', x: 0.178, y: 0.5 },
  {
    id: 'CASE_01',
    label: 'Industrial Highway Sector · Plant Gate',
    x: 0.166,
    y: 0.39,
    districtId: 'case_01'
  },
  { id: 'HWY_N', label: 'North Coastal Causeway', x: 0.205, y: 0.12 },

  // Waterfront Boulevard & North River Bridge
  { id: 'WF_MID', label: 'Harbor Pier Boulevard', x: 0.442, y: 0.3 },
  {
    id: 'CASE_02',
    label: 'Municipal Waterworks · North Pier',
    x: 0.405,
    y: 0.21,
    districtId: 'case_02'
  },
  { id: 'WF_N', label: 'North Basin Causeway', x: 0.36, y: 0.1 },
  { id: 'BRIDGE_N', label: 'North River Bridge', x: 0.756, y: 0.08 }
] as const;

const RAW_EDGES: Array<{ id: string; from: string; to: string; via?: MapPoint[] }> = [
  // North horizontal avenue
  { id: 'n_wm', from: 'N_W', to: 'N_M' },
  { id: 'n_mb', from: 'N_M', to: 'N_B' },
  { id: 'n_be', from: 'N_B', to: 'N_E' },

  // Middle horizontal avenue + cloverleaf overpass
  {
    id: 'clov_mc',
    from: 'CLOV',
    to: 'M_C',
    via: [{ x: 0.35, y: 0.668 }]
  },
  { id: 'm_cw', from: 'M_C', to: 'M_W' },
  { id: 'm_wm', from: 'M_W', to: 'M_M' },
  { id: 'm_me', from: 'M_M', to: 'M_E' },

  // South horizontal avenue
  { id: 's_wm', from: 'S_W', to: 'S_M' },
  { id: 's_me', from: 'S_M', to: 'S_E' },

  // Downtown vertical streets
  { id: 'vw_nm', from: 'N_W', to: 'M_W' },
  { id: 'vw_ms', from: 'M_W', to: 'S_W' },
  { id: 'vm_nm', from: 'N_M', to: 'M_M' },
  { id: 'vm_ms', from: 'M_M', to: 'S_M' },
  { id: 've_nm', from: 'N_E', to: 'M_E' },
  { id: 've_ms', from: 'M_E', to: 'S_E' },

  // River bridge
  {
    id: 'bridge_bn',
    from: 'N_B',
    to: 'BRIDGE_N',
    via: [{ x: 0.756, y: 0.3 }]
  },

  // Coastal highway northbound / southbound
  {
    id: 'hwy_cm',
    from: 'CLOV',
    to: 'HWY_MID',
    via: [{ x: 0.195, y: 0.6 }]
  },
  { id: 'hwy_mc1', from: 'HWY_MID', to: 'CASE_01' },
  {
    id: 'hwy_c1n',
    from: 'CASE_01',
    to: 'HWY_N',
    via: [{ x: 0.175, y: 0.28 }]
  },

  // Waterfront boulevard
  {
    id: 'wf_nw',
    from: 'N_W',
    to: 'WF_MID',
    via: [{ x: 0.493, y: 0.42 }]
  },
  { id: 'wf_mc2', from: 'WF_MID', to: 'CASE_02' },
  { id: 'wf_c2n', from: 'CASE_02', to: 'WF_N' }
];

export const NODE_MAP = new Map<string, RoadNode>(
  ROAD_NODES.map((n) => [n.id, n])
);

export const ROAD_EDGES: RoadEdge[] = RAW_EDGES.map((raw) => {
  const fromNode = NODE_MAP.get(raw.from)!;
  const toNode = NODE_MAP.get(raw.to)!;
  const points: MapPoint[] = [
    { x: fromNode.x, y: fromNode.y },
    ...(raw.via ?? []),
    { x: toNode.x, y: toNode.y }
  ];
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i].x - points[i - 1].x) * MAP_IMG_W;
    const dy = (points[i].y - points[i - 1].y) * MAP_IMG_H;
    total += Math.hypot(dx, dy);
    cumLengths.push(total);
  }
  return {
    id: raw.id,
    from: raw.from,
    to: raw.to,
    points,
    cumLengths,
    totalLength: Math.max(1, total)
  };
});

export function sampleEdgePoint(
  edge: RoadEdge,
  t: number,
  cover: CoverTransform
) {
  const clampedT = Math.max(0, Math.min(1, t));
  const targetDist = clampedT * edge.totalLength;

  let segIdx = 0;
  for (let i = 0; i < edge.cumLengths.length - 1; i++) {
    if (
      targetDist <= edge.cumLengths[i + 1] ||
      i === edge.cumLengths.length - 2
    ) {
      segIdx = i;
      break;
    }
  }

  const d0 = edge.cumLengths[segIdx];
  const d1 = edge.cumLengths[segIdx + 1];
  const segLen = Math.max(1e-6, d1 - d0);
  const localT = Math.max(0, Math.min(1, (targetDist - d0) / segLen));

  const a = edge.points[segIdx];
  const b = edge.points[segIdx + 1];
  const ix = a.x + (b.x - a.x) * localT;
  const iy = a.y + (b.y - a.y) * localT;

  const p = mapToScreen(ix, iy, cover);
  const p1 = mapToScreen(a.x, a.y, cover);
  const p2 = mapToScreen(b.x, b.y, cover);
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

  return { x: p.x, y: p.y, ix, iy, angle };
}

export function getEdgeEndpointTangent(edge: RoadEdge, atFrom: boolean): MapPoint {
  const p0 = atFrom ? edge.points[0] : edge.points[edge.points.length - 1];
  const p1 = atFrom ? edge.points[1] : edge.points[edge.points.length - 2];
  const dx = (p1.x - p0.x) * MAP_IMG_W;
  const dy = (p1.y - p0.y) * MAP_IMG_H;
  const len = Math.max(1e-6, Math.hypot(dx, dy));
  return { x: dx / len, y: dy / len };
}

export function findShortestPath(
  startNodeId: string,
  endNodeId: string
): PathStep[] {
  if (startNodeId === endNodeId) return [];

  const dist = new Map<string, number>();
  const prev = new Map<
    string,
    { prevNodeId: string; edgeIndex: number; forward: boolean }
  >();
  const unvisited = new Set<string>();

  for (const node of ROAD_NODES) {
    dist.set(node.id, node.id === startNodeId ? 0 : Infinity);
    unvisited.add(node.id);
  }

  while (unvisited.size > 0) {
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
      }
    }

    if (!bestId || bestDist === Infinity) break;
    if (bestId === endNodeId) break;
    unvisited.delete(bestId);

    for (let edgeIdx = 0; edgeIdx < ROAD_EDGES.length; edgeIdx++) {
      const edge = ROAD_EDGES[edgeIdx];
      let neighbor: string | null = null;
      let forward = true;
      if (edge.from === bestId) {
        neighbor = edge.to;
        forward = true;
      } else if (edge.to === bestId) {
        neighbor = edge.from;
        forward = false;
      }
      if (!neighbor || !unvisited.has(neighbor)) continue;

      const alt = bestDist + edge.totalLength;
      if (alt < (dist.get(neighbor) ?? Infinity)) {
        dist.set(neighbor, alt);
        prev.set(neighbor, {
          prevNodeId: bestId,
          edgeIndex: edgeIdx,
          forward
        });
      }
    }
  }

  const steps: PathStep[] = [];
  let cursor = endNodeId;
  while (cursor !== startNodeId) {
    const link = prev.get(cursor);
    if (!link) return [];
    steps.unshift({
      edgeIndex: link.edgeIndex,
      forward: link.forward,
      fromNodeId: link.prevNodeId,
      toNodeId: cursor
    });
    cursor = link.prevNodeId;
  }

  return steps;
}

export function getNearestNode(ix: number, iy: number): RoadNode {
  let best = ROAD_NODES[0];
  let bestDist = Infinity;
  for (const node of ROAD_NODES) {
    const d = Math.hypot((node.x - ix) * MAP_IMG_W, (node.y - iy) * MAP_IMG_H);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}
