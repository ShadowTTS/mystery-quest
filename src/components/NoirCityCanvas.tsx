import { useEffect, useRef } from 'react';
import {
  DISTRICT_TARGET_NODE,
  findShortestPath,
  getEdgeEndpointTangent,
  getNearestNode,
  NODE_MAP,
  ROAD_EDGES,
  sampleEdgePoint
} from '../utils/cityRoadGraph';
import type { PathStep } from '../utils/cityRoadGraph';
import {
  computeCoverTransform,
  DISTRICT_ANCHORS,
  MAP_IMG_H,
  MAP_IMG_W,
  mapToScreen
} from '../utils/mapProjection';
import type { CoverTransform, MapPoint } from '../utils/mapProjection';

interface NoirCityCanvasProps {
  reducedMotion: boolean;
  selectedDistrictId?: string | null;
  routeRequest?: { districtId: string; nonce: number } | null;
  interactive?: boolean;
  onArriveDistrict?: (districtId: string) => void;
  onLocationChange?: (label: string, isDriving: boolean) => void;
}

interface RoadDef {
  id: string;
  points: MapPoint[];
  fadeStart: boolean;
  fadeEnd: boolean;
}

interface RoadPath extends RoadDef {
  cumLengths: number[];
  totalLength: number;
}

interface Vehicle {
  roadIndex: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  baseLength: number;
  baseWidth: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface PlayerCruiser {
  edgeIndex: number;
  edgeT: number;
  facingDir: 1 | -1;
  speed: number;
  route: PathStep[] | null;
  routeTargetDistrictId: string | null;
  lastTriggeredDistrictId: string | null;
}

interface CitySimulationState {
  width: number;
  height: number;
  elapsed: number;
  vehicles: Vehicle[];
  rain: RainDrop[];
  cruiser: PlayerCruiser;
  lastZoneLabel: string;
  lastDrivingFlag: boolean;
}

function createPrng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Explicit image-space (0..1 of 1376x768) centerlines measured from public/scenes/city-map.png
const ROAD_DEFS: RoadDef[] = [
  {
    id: 'coastal_ns',
    points: [
      { x: 0.232, y: 0.0 },
      { x: 0.205, y: 0.12 },
      { x: 0.175, y: 0.28 },
      { x: 0.165, y: 0.4 },
      { x: 0.178, y: 0.5 },
      { x: 0.195, y: 0.6 },
      { x: 0.208, y: 0.72 },
      { x: 0.232, y: 0.86 },
      { x: 0.254, y: 1.0 }
    ],
    fadeStart: false,
    fadeEnd: false
  },
  {
    id: 'overpass_mid_ew',
    points: [
      { x: 0.0, y: 0.835 },
      { x: 0.14, y: 0.768 },
      { x: 0.22, y: 0.728 },
      { x: 0.35, y: 0.668 },
      { x: 0.44, y: 0.655 },
      { x: 1.0, y: 0.655 }
    ],
    fadeStart: false,
    fadeEnd: false
  },
  {
    id: 'downtown_north_ew',
    points: [
      { x: 0.52, y: 0.5 },
      { x: 1.0, y: 0.5 }
    ],
    fadeStart: true,
    fadeEnd: false
  },
  {
    id: 'downtown_south_ew',
    points: [
      { x: 0.445, y: 0.782 },
      { x: 1.0, y: 0.782 }
    ],
    fadeStart: true,
    fadeEnd: false
  },
  {
    id: 'downtown_west_ns',
    points: [
      { x: 0.52, y: 0.5 },
      { x: 0.52, y: 1.0 }
    ],
    fadeStart: true,
    fadeEnd: false
  },
  {
    id: 'downtown_mid_ns',
    points: [
      { x: 0.602, y: 0.5 },
      { x: 0.602, y: 1.0 }
    ],
    fadeStart: true,
    fadeEnd: false
  },
  {
    id: 'river_bridge_turn',
    points: [
      { x: 0.756, y: 0.0 },
      { x: 0.756, y: 0.478 },
      { x: 0.772, y: 0.5 },
      { x: 1.0, y: 0.5 }
    ],
    fadeStart: false,
    fadeEnd: false
  },
  {
    id: 'downtown_east_ns',
    points: [
      { x: 0.922, y: 0.5 },
      { x: 0.922, y: 1.0 }
    ],
    fadeStart: true,
    fadeEnd: false
  }
];

const ROADS: RoadPath[] = ROAD_DEFS.map((def) => {
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < def.points.length; i++) {
    const dx = (def.points[i].x - def.points[i - 1].x) * MAP_IMG_W;
    const dy = (def.points[i].y - def.points[i - 1].y) * MAP_IMG_H;
    total += Math.hypot(dx, dy);
    cumLengths.push(total);
  }
  return {
    ...def,
    cumLengths,
    totalLength: Math.max(1, total)
  };
});

function sampleRoad(road: RoadPath, t: number, transform: CoverTransform) {
  const clampedT = Math.max(0, Math.min(1, t));
  const targetDist = clampedT * road.totalLength;

  let segIdx = 0;
  for (let i = 0; i < road.cumLengths.length - 1; i++) {
    if (
      targetDist <= road.cumLengths[i + 1] ||
      i === road.cumLengths.length - 2
    ) {
      segIdx = i;
      break;
    }
  }

  const d0 = road.cumLengths[segIdx];
  const d1 = road.cumLengths[segIdx + 1];
  const segLen = Math.max(1e-6, d1 - d0);
  const localT = Math.max(0, Math.min(1, (targetDist - d0) / segLen));

  const a = road.points[segIdx];
  const b = road.points[segIdx + 1];
  const ix = a.x + (b.x - a.x) * localT;
  const iy = a.y + (b.y - a.y) * localT;

  const p = mapToScreen(ix, iy, transform);
  const p1 = mapToScreen(a.x, a.y, transform);
  const p2 = mapToScreen(b.x, b.y, transform);
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

  return { x: p.x, y: p.y, angle };
}

function createRainDrops(count: number): RainDrop[] {
  const rand = createPrng(991043);
  return Array.from({ length: count }, () => ({
    x: rand(),
    y: rand(),
    len: 14 + rand() * 14,
    speed: 0.42 + rand() * 0.38
  }));
}

function createInitialSimulation(): CitySimulationState {
  const rand = createPrng(20150918);
  const vehicles: Vehicle[] = [];

  const lanes: Array<{
    roadId: string;
    dir: 1 | -1;
    speed: number;
    count: number;
  }> = [
    { roadId: 'coastal_ns', dir: 1, speed: 0.048, count: 3 },
    { roadId: 'coastal_ns', dir: -1, speed: 0.045, count: 3 },
    { roadId: 'overpass_mid_ew', dir: 1, speed: 0.042, count: 3 },
    { roadId: 'overpass_mid_ew', dir: -1, speed: 0.044, count: 3 },
    { roadId: 'downtown_north_ew', dir: 1, speed: 0.052, count: 2 },
    { roadId: 'downtown_north_ew', dir: -1, speed: 0.048, count: 2 },
    { roadId: 'downtown_south_ew', dir: 1, speed: 0.046, count: 2 },
    { roadId: 'downtown_south_ew', dir: -1, speed: 0.05, count: 2 },
    { roadId: 'downtown_west_ns', dir: 1, speed: 0.055, count: 2 },
    { roadId: 'downtown_west_ns', dir: -1, speed: 0.051, count: 2 },
    { roadId: 'downtown_mid_ns', dir: 1, speed: 0.053, count: 2 },
    { roadId: 'downtown_mid_ns', dir: -1, speed: 0.049, count: 2 },
    { roadId: 'river_bridge_turn', dir: 1, speed: 0.047, count: 2 },
    { roadId: 'river_bridge_turn', dir: -1, speed: 0.043, count: 2 },
    { roadId: 'downtown_east_ns', dir: 1, speed: 0.052, count: 2 },
    { roadId: 'downtown_east_ns', dir: -1, speed: 0.048, count: 2 }
  ];

  for (const lane of lanes) {
    const roadIndex = ROADS.findIndex((r) => r.id === lane.roadId);
    if (roadIndex === -1) continue;
    const phaseOffset = rand() * 0.3;
    for (let i = 0; i < lane.count; i++) {
      const slot = (i + 0.18 + rand() * 0.3) / lane.count;
      vehicles.push({
        roadIndex,
        pos: (slot + phaseOffset) % 1,
        dir: lane.dir,
        speed: lane.speed,
        baseLength: 9 + rand() * 3.5,
        baseWidth: 3.8
      });
    }
  }

  // Spawn Detective Cruiser at Midtown Dispatch (node M_M on edge m_wm at edgeT=1)
  const startEdgeIdx = ROAD_EDGES.findIndex((e) => e.id === 'm_wm');

  return {
    width: 0,
    height: 0,
    elapsed: 0,
    vehicles,
    rain: createRainDrops(68),
    cruiser: {
      edgeIndex: startEdgeIdx >= 0 ? startEdgeIdx : 0,
      edgeT: 1,
      facingDir: -1,
      speed: 0,
      route: null,
      routeTargetDistrictId: null,
      lastTriggeredDistrictId: null
    },
    lastZoneLabel: 'Midtown Dispatch',
    lastDrivingFlag: false
  };
}

function getCruiserCurrentNodeId(cruiser: PlayerCruiser): string {
  const edge = ROAD_EDGES[cruiser.edgeIndex];
  if (!edge) return 'M_M';
  return cruiser.edgeT < 0.5 ? edge.from : edge.to;
}

function pickBestOutgoingEdge(
  nodeId: string,
  vx: number,
  vy: number
): { edgeIndex: number; forward: boolean; dot: number } | null {
  let best: { edgeIndex: number; forward: boolean; dot: number } | null = null;
  for (let i = 0; i < ROAD_EDGES.length; i++) {
    const edge = ROAD_EDGES[i];
    if (edge.from === nodeId) {
      const tan = getEdgeEndpointTangent(edge, true);
      const dot = vx * tan.x + vy * tan.y;
      if (!best || dot > best.dot) {
        best = { edgeIndex: i, forward: true, dot };
      }
    } else if (edge.to === nodeId) {
      const tan = getEdgeEndpointTangent(edge, false);
      const dot = vx * tan.x + vy * tan.y;
      if (!best || dot > best.dot) {
        best = { edgeIndex: i, forward: false, dot };
      }
    }
  }
  return best;
}

export function NoirCityCanvas({
  reducedMotion,
  selectedDistrictId = null,
  routeRequest = null,
  interactive = true,
  onArriveDistrict,
  onLocationChange
}: NoirCityCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<CitySimulationState | null>(null);
  const selectedRef = useRef<string | null>(selectedDistrictId);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const interactiveRef = useRef<boolean>(interactive);
  const rafIdRef = useRef<number>(0);
  const drawRef = useRef<((dt: number) => void) | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const callbacksRef = useRef({ onArriveDistrict, onLocationChange });
  const lastRouteNonceRef = useRef<number>(-1);

  useEffect(() => {
    callbacksRef.current = { onArriveDistrict, onLocationChange };
  }, [onArriveDistrict, onLocationChange]);

  useEffect(() => {
    interactiveRef.current = interactive;
    if (!interactive) {
      keysRef.current.clear();
    }
  }, [interactive]);

  // Manual driving keys (WASD / Arrow keys)
  useEffect(() => {
    const DRIVE_KEYS = new Set([
      'w',
      'a',
      's',
      'd',
      'arrowup',
      'arrowdown',
      'arrowleft',
      'arrowright'
    ]);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!interactiveRef.current) return;
      const target = event.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (inInput) return;

      const k = event.key.toLowerCase();
      if (!DRIVE_KEYS.has(k)) return;
      event.preventDefault();
      keysRef.current.add(k);

      // In Motion: Off mode, nudge cruiser synchronously per keypress step
      if (reducedMotionRef.current) {
        drawRef.current?.(0.06);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.key.toLowerCase());
    };

    const handleBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Route cruiser to a clicked case district
  useEffect(() => {
    if (!routeRequest || routeRequest.nonce === lastRouteNonceRef.current) {
      return;
    }
    lastRouteNonceRef.current = routeRequest.nonce;

    const sim = simRef.current;
    if (!sim) return;

    const targetNodeId = DISTRICT_TARGET_NODE[routeRequest.districtId];
    if (!targetNodeId) return;

    const cruiser = sim.cruiser;
    const currentNodeId = getCruiserCurrentNodeId(cruiser);
    const steps = findShortestPath(currentNodeId, targetNodeId);

    if (reducedMotionRef.current || steps.length === 0) {
      const snappedEdgeIdx = ROAD_EDGES.findIndex(
        (e) => e.from === targetNodeId || e.to === targetNodeId
      );
      if (snappedEdgeIdx >= 0) {
        const edge = ROAD_EDGES[snappedEdgeIdx];
        cruiser.edgeIndex = snappedEdgeIdx;
        cruiser.edgeT = edge.from === targetNodeId ? 0 : 1;
        cruiser.facingDir = edge.from === targetNodeId ? -1 : 1;
      }
      cruiser.route = null;
      cruiser.routeTargetDistrictId = null;
      cruiser.speed = 0;
      cruiser.lastTriggeredDistrictId = routeRequest.districtId;
      const node = NODE_MAP.get(targetNodeId);
      if (node) {
        sim.lastZoneLabel = node.label;
        sim.lastDrivingFlag = false;
        callbacksRef.current.onLocationChange?.(node.label, false);
      }
      drawRef.current?.(0);
      callbacksRef.current.onArriveDistrict?.(routeRequest.districtId);
      return;
    }

    cruiser.route = steps;
    cruiser.routeTargetDistrictId = routeRequest.districtId;
    cruiser.lastTriggeredDistrictId = null;
    const first = steps[0];
    cruiser.edgeIndex = first.edgeIndex;
    cruiser.edgeT = first.forward ? 0 : 1;
    cruiser.facingDir = first.forward ? 1 : -1;
    cruiser.speed = 230;
  }, [routeRequest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!simRef.current) {
      simRef.current = createInitialSimulation();
    }
    const sim = simRef.current;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sim.width = window.innerWidth;
      sim.height = window.innerHeight;
      canvas.width = Math.floor(sim.width * dpr);
      canvas.height = Math.floor(sim.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const areaRatio = Math.max(
        0.5,
        Math.min(1.8, (sim.width * sim.height) / (1280 * 800))
      );
      const targetRain = Math.round(68 * areaRatio);
      if (Math.abs(sim.rain.length - targetRain) > 12) {
        sim.rain = createRainDrops(targetRain);
      }
    };

    const updateCruiser = (dt: number, cover: CoverTransform) => {
      const cruiser = sim.cruiser;
      const keys = keysRef.current;

      let inX = 0;
      let inY = 0;
      if (keys.has('w') || keys.has('arrowup')) inY -= 1;
      if (keys.has('s') || keys.has('arrowdown')) inY += 1;
      if (keys.has('a') || keys.has('arrowleft')) inX -= 1;
      if (keys.has('d') || keys.has('arrowright')) inX += 1;

      const hasManualInput = inX !== 0 || inY !== 0;

      if (hasManualInput && dt > 0) {
        const len = Math.hypot(inX, inY);
        inX /= len;
        inY /= len;

        // Manual input cancels active auto-route
        cruiser.route = null;
        cruiser.routeTargetDistrictId = null;

        const edge = ROAD_EDGES[cruiser.edgeIndex];
        const pt = sampleEdgePoint(edge, cruiser.edgeT, cover);
        const edgeTanX = Math.cos(pt.angle);
        const edgeTanY = Math.sin(pt.angle);
        const dot = inX * edgeTanX + inY * edgeTanY;

        const distFromStart = cruiser.edgeT * edge.totalLength;
        const distFromEnd = (1 - cruiser.edgeT) * edge.totalLength;
        const nearStart = distFromStart < 22;
        const nearEnd = distFromEnd < 22;

        if ((nearStart || nearEnd) && Math.abs(dot) < 0.52) {
          const pivotId = nearStart ? edge.from : edge.to;
          const choice = pickBestOutgoingEdge(pivotId, inX, inY);
          if (choice && choice.dot > 0.35 && choice.edgeIndex !== cruiser.edgeIndex) {
            cruiser.edgeIndex = choice.edgeIndex;
            cruiser.edgeT = choice.forward ? 0.02 : 0.98;
            cruiser.facingDir = choice.forward ? 1 : -1;
          }
        }

        const activeEdge = ROAD_EDGES[cruiser.edgeIndex];
        const moveSign = dot >= 0 ? 1 : -1;
        if (Math.abs(dot) >= 0.16) {
          cruiser.facingDir = moveSign;
          const stepT = (moveSign * 220 * dt) / activeEdge.totalLength;
          let nextT = cruiser.edgeT + stepT;

          if (nextT >= 1) {
            const nextNode = activeEdge.to;
            const cont = pickBestOutgoingEdge(nextNode, inX, inY);
            if (cont && cont.dot > 0.25) {
              cruiser.edgeIndex = cont.edgeIndex;
              cruiser.edgeT = cont.forward ? 0.01 : 0.99;
              cruiser.facingDir = cont.forward ? 1 : -1;
            } else {
              nextT = 1;
              cruiser.edgeT = 1;
            }
          } else if (nextT <= 0) {
            const nextNode = activeEdge.from;
            const cont = pickBestOutgoingEdge(nextNode, inX, inY);
            if (cont && cont.dot > 0.25) {
              cruiser.edgeIndex = cont.edgeIndex;
              cruiser.edgeT = cont.forward ? 0.01 : 0.99;
              cruiser.facingDir = cont.forward ? 1 : -1;
            } else {
              nextT = 0;
              cruiser.edgeT = 0;
            }
          } else {
            cruiser.edgeT = nextT;
          }
        }

        // Check manual arrival at a district node
        const nowEdge = ROAD_EDGES[cruiser.edgeIndex];
        const curPt = sampleEdgePoint(nowEdge, cruiser.edgeT, cover);
        const nearest = getNearestNode(curPt.ix, curPt.iy);
        const distToNearest = Math.hypot(
          (nearest.x - curPt.ix) * MAP_IMG_W,
          (nearest.y - curPt.iy) * MAP_IMG_H
        );
        if (nearest.districtId && distToNearest < 28) {
          if (cruiser.lastTriggeredDistrictId !== nearest.districtId) {
            cruiser.lastTriggeredDistrictId = nearest.districtId;
            keysRef.current.clear();
            callbacksRef.current.onArriveDistrict?.(nearest.districtId);
          }
        } else if (distToNearest > 60) {
          cruiser.lastTriggeredDistrictId = null;
        }
      } else if (cruiser.route && cruiser.route.length > 0 && dt > 0) {
        const step = cruiser.route[0];
        const edge = ROAD_EDGES[step.edgeIndex];
        cruiser.edgeIndex = step.edgeIndex;
        cruiser.facingDir = step.forward ? 1 : -1;

        const remainingEdgesDist = cruiser.route.reduce((acc, s, idx) => {
          const e = ROAD_EDGES[s.edgeIndex];
          if (idx === 0) {
            return acc + (s.forward ? 1 - cruiser.edgeT : cruiser.edgeT) * e.totalLength;
          }
          return acc + e.totalLength;
        }, 0);

        const targetSpeed = Math.min(280, Math.max(95, remainingEdgesDist * 2.4));
        cruiser.speed += (targetSpeed - cruiser.speed) * Math.min(1, dt * 8);
        const deltaT =
          ((step.forward ? 1 : -1) * cruiser.speed * dt) / edge.totalLength;
        cruiser.edgeT += deltaT;

        if ((step.forward && cruiser.edgeT >= 1) || (!step.forward && cruiser.edgeT <= 0)) {
          cruiser.edgeT = step.forward ? 1 : 0;
          const arrivedNodeId = step.toNodeId;
          cruiser.route.shift();

          if (cruiser.route.length > 0) {
            const nextStep = cruiser.route[0];
            cruiser.edgeIndex = nextStep.edgeIndex;
            cruiser.edgeT = nextStep.forward ? 0 : 1;
            cruiser.facingDir = nextStep.forward ? 1 : -1;
          } else {
            const arrivedDistrictId = cruiser.routeTargetDistrictId;
            cruiser.route = null;
            cruiser.routeTargetDistrictId = null;
            cruiser.speed = 0;
            const endNode = NODE_MAP.get(arrivedNodeId);
            if (endNode && endNode.districtId) {
              cruiser.lastTriggeredDistrictId = endNode.districtId;
            }
            if (arrivedDistrictId) {
              callbacksRef.current.onArriveDistrict?.(arrivedDistrictId);
            }
          }
        }
      }

      // Report location zone & driving status cleanly on change
      const curEdge = ROAD_EDGES[cruiser.edgeIndex];
      if (curEdge) {
        const curPt = sampleEdgePoint(curEdge, cruiser.edgeT, cover);
        const nearest = getNearestNode(curPt.ix, curPt.iy);
        const isDrivingNow =
          hasManualInput || (cruiser.route !== null && cruiser.route.length > 0);
        const label =
          cruiser.routeTargetDistrictId && cruiser.route && cruiser.route.length > 0
            ? `En route to ${NODE_MAP.get(DISTRICT_TARGET_NODE[cruiser.routeTargetDistrictId])?.label ?? nearest.label}`
            : nearest.label;
        if (
          label !== sim.lastZoneLabel ||
          isDrivingNow !== sim.lastDrivingFlag
        ) {
          sim.lastZoneLabel = label;
          sim.lastDrivingFlag = isDrivingNow;
          callbacksRef.current.onLocationChange?.(label, isDrivingNow);
        }
      }
    };

    const drawFrame = (dt: number) => {
      const { width, height } = sim;
      if (dt > 0) {
        sim.elapsed += dt;
      }

      const cover = computeCoverTransform(width, height);
      const scale = cover.scale;

      updateCruiser(dt, cover);

      ctx.clearRect(0, 0, width, height);

      // Projected district beacons
      for (const anchor of DISTRICT_ANCHORS) {
        const pt = mapToScreen(anchor.ix, anchor.iy, cover);
        const isPicked = selectedRef.current === anchor.id;
        const radius = (isPicked ? 72 : 44) * scale;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, radius);
        if (anchor.active) {
          grad.addColorStop(
            0,
            isPicked ? 'rgba(220, 38, 38, 0.34)' : 'rgba(234, 179, 8, 0.24)'
          );
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          grad.addColorStop(
            0,
            isPicked ? 'rgba(226, 232, 240, 0.2)' : 'rgba(148, 163, 184, 0.08)'
          );
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active district target ring
      const c1 = mapToScreen(
        DISTRICT_ANCHORS[0].ix,
        DISTRICT_ANCHORS[0].iy,
        cover
      );
      const pulse = reducedMotionRef.current
        ? 0.5
        : 0.5 + 0.5 * Math.sin(sim.elapsed * 2);
      ctx.strokeStyle = `rgba(234, 179, 8, ${0.28 + pulse * 0.28})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(c1.x, c1.y, 14 * scale, 0, Math.PI * 2);
      ctx.stroke();

      // Animated dashed GPS route line along exact road segments (map-animation pattern)
      const cruiser = sim.cruiser;
      if (cruiser.route && cruiser.route.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const drawPathSegments = () => {
          ctx.beginPath();
          const curEdge = ROAD_EDGES[cruiser.edgeIndex];
          const startPt = sampleEdgePoint(curEdge, cruiser.edgeT, cover);
          ctx.moveTo(startPt.x, startPt.y);

          cruiser.route?.forEach((step, idx) => {
            const edge = ROAD_EDGES[step.edgeIndex];
            const pts = step.forward ? edge.points : [...edge.points].reverse();
            if (idx === 0) {
              // Trace remaining points after current cruiser edgeT
              const minSegT = step.forward ? cruiser.edgeT : 1 - cruiser.edgeT;
              const edgeToUse = edge;
              for (let s = 1; s < edgeToUse.points.length; s++) {
                const segStartT = edgeToUse.cumLengths[s - 1] / edgeToUse.totalLength;
                const ptNorm = step.forward
                  ? segStartT >= minSegT
                  : 1 - edgeToUse.cumLengths[s - 1] / edgeToUse.totalLength >= cruiser.edgeT;
                if (ptNorm || s === edgeToUse.points.length - 1) {
                  const p = mapToScreen(pts[s].x, pts[s].y, cover);
                  ctx.lineTo(p.x, p.y);
                }
              }
            } else {
              for (let s = 1; s < pts.length; s++) {
                const p = mapToScreen(pts[s].x, pts[s].y, cover);
                ctx.lineTo(p.x, p.y);
              }
            }
          });
        };

        // Soft outer tungsten glow
        ctx.strokeStyle = 'rgba(245, 178, 60, 0.24)';
        ctx.lineWidth = 6 * scale;
        drawPathSegments();
        ctx.stroke();

        // Crisp animated dashed GPS line
        ctx.strokeStyle = 'rgba(250, 210, 110, 0.92)';
        ctx.lineWidth = 2.2 * scale;
        ctx.setLineDash([8 * scale, 6 * scale]);
        ctx.lineDashOffset = -sim.elapsed * 32 * scale;
        drawPathSegments();
        ctx.stroke();

        // Destination pulse ring
        const lastStep = cruiser.route[cruiser.route.length - 1];
        const destNode = NODE_MAP.get(lastStep.toNodeId);
        if (destNode) {
          const destPt = mapToScreen(destNode.x, destNode.y, cover);
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(245, 178, 60, 0.85)';
          ctx.lineWidth = 1.6 * scale;
          ctx.beginPath();
          ctx.arc(destPt.x, destPt.y, (10 + pulse * 5) * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Civilian traffic along painted roads
      for (const v of sim.vehicles) {
        if (dt > 0) {
          v.pos = (v.pos + v.dir * v.speed * dt + 1) % 1;
        }

        const road = ROADS[v.roadIndex];
        if (!road) continue;

        const pt = sampleRoad(road, v.pos, cover);
        const travelAngle = v.dir === 1 ? pt.angle : pt.angle + Math.PI;
        const laneOffset = 2.6 * scale;
        const cx = pt.x + -Math.sin(travelAngle) * laneOffset;
        const cy = pt.y + Math.cos(travelAngle) * laneOffset;

        let alpha = 1;
        if (road.fadeStart && v.pos < 0.06) {
          alpha = Math.min(alpha, Math.max(0, v.pos / 0.06));
        }
        if (road.fadeEnd && v.pos > 0.94) {
          alpha = Math.min(alpha, Math.max(0, (1 - v.pos) / 0.06));
        }

        const carLen = v.baseLength * scale;
        const carWidth = v.baseWidth * scale;
        const halfL = carLen / 2;
        const halfW = carWidth / 2;
        const beamLen = 34 * scale;
        const beamSpread = 7 * scale;
        const tailLen = 16 * scale;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate(travelAngle);

        const coneGrad = ctx.createLinearGradient(halfL, 0, halfL + beamLen, 0);
        coneGrad.addColorStop(0, 'rgba(245, 178, 60, 0.42)');
        coneGrad.addColorStop(1, 'rgba(245, 178, 60, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(halfL, -halfW);
        ctx.lineTo(halfL + beamLen, -halfW - beamSpread);
        ctx.lineTo(halfL + beamLen, halfW + beamSpread);
        ctx.lineTo(halfL, halfW);
        ctx.closePath();
        ctx.fill();

        const tailGrad = ctx.createLinearGradient(-halfL, 0, -halfL - tailLen, 0);
        tailGrad.addColorStop(0, 'rgba(220, 38, 38, 0.65)');
        tailGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = tailGrad;
        ctx.fillRect(-halfL - tailLen, -halfW, tailLen, carWidth);

        ctx.fillStyle = 'rgba(10, 12, 16, 0.9)';
        ctx.fillRect(-halfL, -halfW, carLen, carWidth);

        ctx.fillStyle = '#fde68a';
        ctx.fillRect(
          halfL - 1.4 * scale,
          -halfW + 0.4 * scale,
          1.8 * scale,
          1.3 * scale
        );
        ctx.fillRect(
          halfL - 1.4 * scale,
          halfW - 1.7 * scale,
          1.8 * scale,
          1.3 * scale
        );

        ctx.fillStyle = '#ef4444';
        ctx.fillRect(
          -halfL - 0.4 * scale,
          -halfW + 0.4 * scale,
          1.6 * scale,
          1.3 * scale
        );
        ctx.fillRect(
          -halfL - 0.4 * scale,
          halfW - 1.7 * scale,
          1.6 * scale,
          1.3 * scale
        );

        ctx.restore();
      }

      // Playable Detective Cruiser (sleek unmarked noir sedan + tungsten locator + high beams)
      const cEdge = ROAD_EDGES[cruiser.edgeIndex];
      if (cEdge) {
        const cPt = sampleEdgePoint(cEdge, cruiser.edgeT, cover);
        const angle = cruiser.facingDir === 1 ? cPt.angle : cPt.angle + Math.PI;
        const laneOff = 2.2 * scale;
        const px = cPt.x + -Math.sin(angle) * laneOff;
        const py = cPt.y + Math.cos(angle) * laneOff;

        // Subtle locator halo
        const haloRadius = (18 + pulse * 4) * scale;
        const halo = ctx.createRadialGradient(px, py, 2, px, py, haloRadius);
        halo.addColorStop(0, 'rgba(245, 178, 60, 0.36)');
        halo.addColorStop(1, 'rgba(245, 178, 60, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        const pLen = 13.5 * scale;
        const pWidth = 5.4 * scale;
        const hL = pLen / 2;
        const hW = pWidth / 2;
        const pBeam = 48 * scale;
        const pSpread = 9.5 * scale;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);

        // Brighter twin high-beams
        const hiGrad = ctx.createLinearGradient(hL, 0, hL + pBeam, 0);
        hiGrad.addColorStop(0, 'rgba(254, 243, 199, 0.62)');
        hiGrad.addColorStop(1, 'rgba(245, 178, 60, 0)');
        ctx.fillStyle = hiGrad;
        ctx.beginPath();
        ctx.moveTo(hL, -hW);
        ctx.lineTo(hL + pBeam, -hW - pSpread);
        ctx.lineTo(hL + pBeam, hW + pSpread);
        ctx.lineTo(hL, hW);
        ctx.closePath();
        ctx.fill();

        // Dark sedan chassis + crisp tungsten edge outline
        ctx.fillStyle = 'rgba(12, 16, 22, 0.96)';
        ctx.strokeStyle = 'rgba(245, 178, 60, 0.85)';
        ctx.lineWidth = 1.1 * scale;
        ctx.fillRect(-hL, -hW, pLen, pWidth);
        ctx.strokeRect(-hL, -hW, pLen, pWidth);

        // Subtle undercover roof bar glint
        const dashBlink = reducedMotionRef.current
          ? true
          : Math.sin(sim.elapsed * 9) > 0;
        ctx.fillStyle = dashBlink ? '#dc2626' : '#f59e0b';
        ctx.fillRect(-1 * scale, -hW + 0.8 * scale, 2 * scale, pWidth - 1.6 * scale);

        // Headlights & taillights
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(hL - 1.6 * scale, -hW + 0.5 * scale, 1.8 * scale, 1.5 * scale);
        ctx.fillRect(hL - 1.6 * scale, hW - 2 * scale, 1.8 * scale, 1.5 * scale);

        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-hL - 0.3 * scale, -hW + 0.5 * scale, 1.6 * scale, 1.5 * scale);
        ctx.fillRect(-hL - 0.3 * scale, hW - 2 * scale, 1.6 * scale, 1.5 * scale);

        ctx.restore();
      }

      // Atmospheric rain streaks
      ctx.strokeStyle = 'rgba(214, 224, 238, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const drop of sim.rain) {
        if (dt > 0) {
          drop.y = (drop.y + drop.speed * dt) % 1;
          drop.x = (drop.x + drop.speed * 0.16 * dt) % 1;
        }
        const rx = drop.x * width;
        const ry = drop.y * height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + drop.len * 0.22, ry + drop.len);
      }
      ctx.stroke();
    };

    drawRef.current = drawFrame;
    resizeCanvas();
    drawFrame(0);

    const handleResize = () => {
      resizeCanvas();
      drawFrame(0);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafIdRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      drawRef.current = null;
    };
  }, []);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;

    const stopLoop = () => {
      if (rafIdRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
    };

    if (reducedMotion) {
      stopLoop();
      return;
    }

    let lastTime = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        stopLoop();
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      drawRef.current?.(dt);
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (document.hidden || rafIdRef.current) return;
      lastTime = performance.now();
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopLoop();
    };
  }, [reducedMotion]);

  useEffect(() => {
    selectedRef.current = selectedDistrictId;
    if (reducedMotionRef.current) {
      drawRef.current?.(0);
    }
  }, [selectedDistrictId]);

  const handleMapClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!interactiveRef.current) return;
    const sim = simRef.current;
    if (!sim) return;

    const cover = computeCoverTransform(sim.width, sim.height);
    const ix = (event.clientX - cover.drawX) / cover.drawW;
    const iy = (event.clientY - cover.drawY) / cover.drawH;
    const targetNode = getNearestNode(ix, iy);
    const curNodeId = getCruiserCurrentNodeId(sim.cruiser);
    const steps = findShortestPath(curNodeId, targetNode.id);

    if (reducedMotionRef.current || steps.length === 0) {
      const snappedIdx = ROAD_EDGES.findIndex(
        (e) => e.from === targetNode.id || e.to === targetNode.id
      );
      if (snappedIdx >= 0) {
        const edge = ROAD_EDGES[snappedIdx];
        sim.cruiser.edgeIndex = snappedIdx;
        sim.cruiser.edgeT = edge.from === targetNode.id ? 0 : 1;
        sim.cruiser.facingDir = edge.from === targetNode.id ? -1 : 1;
      }
      sim.cruiser.route = null;
      sim.cruiser.routeTargetDistrictId = null;
      sim.lastZoneLabel = targetNode.label;
      callbacksRef.current.onLocationChange?.(targetNode.label, false);
      drawRef.current?.(0);
      if (targetNode.districtId) {
        callbacksRef.current.onArriveDistrict?.(targetNode.districtId);
      }
      return;
    }

    sim.cruiser.route = steps;
    sim.cruiser.routeTargetDistrictId = targetNode.districtId ?? null;
    sim.cruiser.lastTriggeredDistrictId = null;
    const first = steps[0];
    sim.cruiser.edgeIndex = first.edgeIndex;
    sim.cruiser.edgeT = first.forward ? 0 : 1;
    sim.cruiser.facingDir = first.forward ? 1 : -1;
    sim.cruiser.speed = 230;
  };

  return (
    <div
      aria-hidden="true"
      onClick={handleMapClick}
      className="absolute inset-0 h-full w-full cursor-crosshair overflow-hidden bg-canvas"
    >
      <img
        src={`${import.meta.env.BASE_URL}scenes/city-map.png`}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90"
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
