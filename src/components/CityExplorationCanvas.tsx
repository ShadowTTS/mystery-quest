import { useEffect, useRef } from 'react';
import { audioEngine } from '../utils/audioEngine';
import {
  getZoneInfo,
  PLANT_GATE_X,
  PLAYER_RADIUS,
  resolveCircleWorldCollision,
  STREET_LAMPS,
  WORLD_COLLIDERS,
  WORLD_H,
  WORLD_INTERACTABLES,
  WORLD_W,
  type WorldInteractable,
  type WorldZoneId
} from '../utils/worldMapData';

interface CityExplorationCanvasProps {
  initialPos: { x: number; y: number };
  collectedClueIds: string[];
  reducedMotion: boolean;
  paused: boolean;
  onPositionSync: (pos: { x: number; y: number }) => void;
  onZoneChange: (zoneId: WorldZoneId, label: string) => void;
  onEnterPlantGate: () => void;
  onInteract: (item: WorldInteractable) => void;
  onNearbyChange: (item: WorldInteractable | null) => void;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface PuddleSplash {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

const WALK_SPEED = 270;
const SPRINT_SPEED = 365;
const CAMERA_FOLLOW_RATE = 8.5;

export function CityExplorationCanvas({
  initialPos,
  collectedClueIds,
  reducedMotion,
  paused,
  onPositionSync,
  onZoneChange,
  onEnterPlantGate,
  onInteract,
  onNearbyChange
}: CityExplorationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync latest callbacks/props to mutable refs for rAF loop without resetting simulation state
  const propsRef = useRef({
    collectedClueIds,
    reducedMotion,
    paused,
    onPositionSync,
    onZoneChange,
    onEnterPlantGate,
    onInteract,
    onNearbyChange
  });

  useEffect(() => {
    propsRef.current = {
      collectedClueIds,
      reducedMotion,
      paused,
      onPositionSync,
      onZoneChange,
      onEnterPlantGate,
      onInteract,
      onNearbyChange
    };
  });

  // Persistent world/player state across React renders
  const simRef = useRef({
    px: initialPos.x,
    py: initialPos.y,
    vx: 0,
    vy: 0,
    facing: Math.PI, // start facing west down Harbor Blvd
    stridePhase: 0,
    footstepAcc: 0,
    camX: Math.max(0, initialPos.x - 640),
    camY: Math.max(0, initialPos.y - 400),
    lookAheadX: 0,
    lookAheadY: 0,
    trauma: 0,
    walkTarget: null as {
      x: number;
      y: number;
      interactId?: string;
      ringT: number;
    } | null,
    bufferedInteractAt: -1,
    nearbyId: null as string | null,
    zoneId: getZoneInfo(initialPos.x, initialPos.y).id as WorldZoneId,
    gateTriggered: initialPos.x < PLANT_GATE_X,
    syncTimer: 0,
    clock: 0,
    mouseWorld: null as { x: number; y: number } | null
  });

  // Only sync initialPos into simRef when changed externally (e.g., returnToCity / resetGame),
  // ignoring echoes from CityExplorationCanvas's own onPositionSync updates.
  const lastEmittedPosRef = useRef(initialPos);
  useEffect(() => {
    if (
      Math.hypot(
        initialPos.x - lastEmittedPosRef.current.x,
        initialPos.y - lastEmittedPosRef.current.y
      ) > 4
    ) {
      lastEmittedPosRef.current = initialPos;
      simRef.current.px = initialPos.x;
      simRef.current.py = initialPos.y;
      simRef.current.vx = 0;
      simRef.current.vy = 0;
      simRef.current.walkTarget = null;
      simRef.current.gateTriggered = initialPos.x < PLANT_GATE_X;
      const zone = getZoneInfo(initialPos.x, initialPos.y);
      simRef.current.zoneId = zone.id;
      propsRef.current.onZoneChange(zone.id, zone.label);
    }
  }, [initialPos]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keysDown = new Set<string>();
    const raindrops: RainDrop[] = Array.from({ length: 135 }, () => ({
      x: Math.random() * 1920,
      y: Math.random() * 1080,
      len: 14 + Math.random() * 14,
      speed: 520 + Math.random() * 260,
      alpha: 0.14 + Math.random() * 0.18
    }));
    const splashes: PuddleSplash[] = Array.from({ length: 16 }, () => ({
      x: 870 + Math.random() * 1080,
      y: 530 + Math.random() * 390,
      r: Math.random() * 12,
      maxR: 10 + Math.random() * 10,
      alpha: 0.35
    }));

    const syncCanvasSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      // Keep camera centered cleanly on initial frame / resize
      simRef.current.camX = Math.max(
        0,
        Math.min(WORLD_W - w, simRef.current.px - w * 0.5)
      );
      simRef.current.camY = Math.max(
        0,
        Math.min(WORLD_H - h, simRef.current.py - h * 0.5)
      );
    };
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    const findNearestInteractable = (px: number, py: number): WorldInteractable | null => {
      let best: WorldInteractable | null = null;
      let bestDist = Infinity;
      for (const item of WORLD_INTERACTABLES) {
        const d = Math.hypot(px - item.x, py - item.y);
        if (d <= item.radius && d < bestDist) {
          best = item;
          bestDist = d;
        }
      }
      return best;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.paused) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'BUTTON'
      ) {
        // Still allow WASD/Arrows for smooth movement if focus happened to rest on top HUD button
        const lower = e.key.toLowerCase();
        if (
          ![
            'w',
            'a',
            's',
            'd',
            'arrowup',
            'arrowdown',
            'arrowleft',
            'arrowright',
            'shift'
          ].includes(lower)
        ) {
          return;
        }
      }

      const key = e.key.toLowerCase();
      if (
        key === 'arrowup' ||
        key === 'arrowdown' ||
        key === 'arrowleft' ||
        key === 'arrowright' ||
        key === 'w' ||
        key === 'a' ||
        key === 's' ||
        key === 'd'
      ) {
        e.preventDefault();
        keysDown.add(key);
        simRef.current.walkTarget = null;
      } else if (key === 'shift') {
        keysDown.add('shift');
      } else if (key === 'e') {
        e.preventDefault();
        simRef.current.bufferedInteractAt = simRef.current.clock;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysDown.clear();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      simRef.current.mouseWorld = {
        x: e.clientX - rect.left + simRef.current.camX,
        y: e.clientY - rect.top + simRef.current.camY
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.paused || e.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const wx = Math.max(60, Math.min(WORLD_W - 60, e.clientX - rect.left + simRef.current.camX));
      const wy = Math.max(120, Math.min(WORLD_H - 40, e.clientY - rect.top + simRef.current.camY));

      // Did user click on an interactable hotspot?
      let clickedItem: WorldInteractable | null = null;
      let clickedDist = 78;
      for (const item of WORLD_INTERACTABLES) {
        const d = Math.hypot(wx - item.x, wy - item.y);
        if (d < clickedDist) {
          clickedDist = d;
          clickedItem = item;
        }
      }

      if (clickedItem) {
        const currentDist = Math.hypot(
          simRef.current.px - clickedItem.x,
          simRef.current.py - clickedItem.y
        );
        if (currentDist <= clickedItem.radius) {
          audioEngine.playUiTick();
          propsRef.current.onInteract(clickedItem);
          return;
        }
        simRef.current.walkTarget = {
          x: clickedItem.x,
          y: clickedItem.y,
          interactId: clickedItem.id,
          ringT: 0
        };
      } else {
        simRef.current.walkTarget = {
          x: wx,
          y: wy,
          ringT: 0
        };
      }
      audioEngine.playUiTick();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    const drawScene = (now: number, dt: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const sim = simRef.current;
      const {
        collectedClueIds: collected,
        reducedMotion: reduced,
        paused: isPaused,
        onPositionSync: syncPos,
        onZoneChange: emitZone,
        onEnterPlantGate: triggerGate,
        onInteract: triggerInteract,
        onNearbyChange: emitNearby
      } = propsRef.current;

      if (isPaused) {
        keysDown.clear();
      }

      const simDt = reduced ? Math.min(dt, 0.033) : dt;
      if (!reduced) {
        sim.clock += simDt;
      }

      // 1. Input -> Normalized movement vector (input-systems)
      let ix = 0;
      let iy = 0;
      if (!isPaused) {
        if (keysDown.has('a') || keysDown.has('arrowleft')) ix -= 1;
        if (keysDown.has('d') || keysDown.has('arrowright')) ix += 1;
        if (keysDown.has('w') || keysDown.has('arrowup')) iy -= 1;
        if (keysDown.has('s') || keysDown.has('arrowdown')) iy += 1;
      }

      let hasMoveInput = ix !== 0 || iy !== 0;
      if (hasMoveInput) {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
      } else if (!isPaused && sim.walkTarget) {
        const dx = sim.walkTarget.x - sim.px;
        const dy = sim.walkTarget.y - sim.py;
        const dist = Math.hypot(dx, dy);

        if (sim.walkTarget.interactId) {
          const item = WORLD_INTERACTABLES.find(
            (it) => it.id === sim.walkTarget?.interactId
          );
          if (item && dist <= item.radius * 0.72) {
            sim.walkTarget = null;
            triggerInteract(item);
          } else if (dist > 10) {
            ix = dx / dist;
            iy = dy / dist;
            hasMoveInput = true;
          } else {
            sim.walkTarget = null;
          }
        } else if (dist > 14) {
          ix = dx / dist;
          iy = dy / dist;
          hasMoveInput = true;
        } else {
          sim.walkTarget = null;
        }
      }

      // 2. Smooth velocity & sliding collision (level-design + game-feel)
      const topSpeed = keysDown.has('shift') ? SPRINT_SPEED : WALK_SPEED;
      const targetVx = ix * topSpeed;
      const targetVy = iy * topSpeed;
      const accelBlend = reduced ? 1 : 1 - Math.exp(-16 * simDt);
      sim.vx += (targetVx - sim.vx) * accelBlend;
      sim.vy += (targetVy - sim.vy) * accelBlend;

      if (!hasMoveInput && Math.hypot(sim.vx, sim.vy) < 4) {
        sim.vx = 0;
        sim.vy = 0;
      }

      const speed = Math.hypot(sim.vx, sim.vy);
      if (speed > 1 && !isPaused) {
        const next = resolveCircleWorldCollision(
          sim.px + sim.vx * simDt,
          sim.py + sim.vy * simDt,
          sim.px,
          sim.py,
          PLAYER_RADIUS
        );
        const movedDist = Math.hypot(next.x - sim.px, next.y - sim.py);
        sim.px = next.x;
        sim.py = next.y;

        if (hasMoveInput) {
          const desiredAngle = Math.atan2(iy, ix);
          let diff = desiredAngle - sim.facing;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          sim.facing += diff * (reduced ? 1 : Math.min(1, simDt * 14));
        }

        if (movedDist > 0.25) {
          sim.stridePhase += movedDist * 0.14;
          sim.footstepAcc += movedDist;
          if (sim.footstepAcc >= 68) {
            sim.footstepAcc = 0;
            const zone = getZoneInfo(sim.px, sim.py);
            audioEngine.playFootstep(zone.surface);
          }
        }
      } else if (sim.mouseWorld && !isPaused && !reduced) {
        // Aim flashlight gently toward cursor while inspecting stationary
        const aimAngle = Math.atan2(
          sim.mouseWorld.y - sim.py,
          sim.mouseWorld.x - sim.px
        );
        let diff = aimAngle - sim.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sim.facing += diff * Math.min(1, simDt * 6);
      }

      // 3. Zone & Cutscene Trigger + Interact Buffer
      const zone = getZoneInfo(sim.px, sim.py);
      if (zone.id !== sim.zoneId) {
        sim.zoneId = zone.id;
        emitZone(zone.id, zone.label);
        audioEngine.setAmbience(zone.id === 'emissions_bay' ? 'lab' : 'city');
      }

      if (!sim.gateTriggered && sim.px < PLANT_GATE_X) {
        sim.gateTriggered = true;
        const snapped = { x: Math.round(sim.px), y: Math.round(sim.py) };
        lastEmittedPosRef.current = snapped;
        syncPos(snapped);
        triggerGate();
      }

      const nearby = findNearestInteractable(sim.px, sim.py);
      if ((nearby?.id ?? null) !== sim.nearbyId) {
        sim.nearbyId = nearby?.id ?? null;
        emitNearby(nearby);
      }

      if (
        !isPaused &&
        sim.bufferedInteractAt >= 0 &&
        sim.clock - sim.bufferedInteractAt <= 0.18 &&
        nearby
      ) {
        sim.bufferedInteractAt = -1;
        sim.trauma = Math.min(1, sim.trauma + 0.28);
        triggerInteract(nearby);
      }

      sim.syncTimer += simDt;
      if ((sim.syncTimer >= 0.14 && speed > 1) || (speed === 0 && sim.syncTimer > 0)) {
        sim.syncTimer = 0;
        const snapped = { x: Math.round(sim.px), y: Math.round(sim.py) };
        lastEmittedPosRef.current = snapped;
        syncPos(snapped);
      }

      // 4. Frame-rate-independent camera follow + look-ahead + trauma shake (camera-systems + game-feel)
      const camBlend = reduced ? 1 : 1 - Math.exp(-CAMERA_FOLLOW_RATE * simDt);
      const goalLeadX = (sim.vx / WALK_SPEED) * 52;
      const goalLeadY = (sim.vy / WALK_SPEED) * 32;
      sim.lookAheadX += (goalLeadX - sim.lookAheadX) * camBlend * 0.65;
      sim.lookAheadY += (goalLeadY - sim.lookAheadY) * camBlend * 0.65;

      const targetCamX = Math.max(
        0,
        Math.min(WORLD_W - w, sim.px + sim.lookAheadX - w * 0.5)
      );
      const targetCamY = Math.max(
        0,
        Math.min(WORLD_H - h, sim.py + sim.lookAheadY - h * 0.5)
      );
      sim.camX += (targetCamX - sim.camX) * camBlend;
      sim.camY += (targetCamY - sim.camY) * camBlend;

      let shakeX = 0;
      let shakeY = 0;
      if (sim.trauma > 0 && !reduced) {
        sim.trauma = Math.max(0, sim.trauma - simDt * 1.8);
        const mag = sim.trauma * sim.trauma * 8;
        shakeX = mag * Math.sin(now * 0.045);
        shakeY = mag * Math.cos(now * 0.058);
      }

      const vxCam = Math.round(sim.camX + shakeX);
      const vyCam = Math.round(sim.camY + shakeY);

      // 5. Render Noir World Space
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#06080d';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(-vxCam, -vyCam);

      // Wet outdoor avenue asphalt
      ctx.fillStyle = '#0b0f16';
      ctx.fillRect(840, 480, 1200, 480);

      // Street sidewalk curbstones
      ctx.fillStyle = '#151b26';
      ctx.fillRect(840, 498, 1200, 56);
      ctx.fillRect(840, 896, 1200, 54);
      ctx.strokeStyle = '#232c3b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(840, 554);
      ctx.lineTo(2040, 554);
      ctx.moveTo(840, 896);
      ctx.lineTo(2040, 896);
      ctx.stroke();

      // Road center lane dashes (Harbor Blvd east-west spine)
      ctx.strokeStyle = 'rgba(220, 178, 86, 0.34)';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 26]);
      ctx.beginPath();
      ctx.moveTo(870, 725);
      ctx.lineTo(2000, 725);
      ctx.stroke();
      ctx.setLineDash([]);

      // Precinct pedestrian crosswalk outside Precinct HQ door
      ctx.fillStyle = 'rgba(210, 218, 228, 0.14)';
      for (let cy = 576; cy <= 860; cy += 36) {
        ctx.fillRect(1505, cy, 42, 16);
      }

      // Shimmering rain puddles on Harbor Blvd
      for (const puddle of [
        { x: 1465, y: 785, rx: 46, ry: 20 },
        { x: 1185, y: 660, rx: 58, ry: 22 },
        { x: 965, y: 790, rx: 48, ry: 18 }
      ]) {
        const g = ctx.createRadialGradient(
          puddle.x,
          puddle.y,
          4,
          puddle.x,
          puddle.y,
          puddle.rx
        );
        g.addColorStop(0, 'rgba(218, 176, 86, 0.15)');
        g.addColorStop(0.65, 'rgba(65, 88, 118, 0.12)');
        g.addColorStop(1, 'rgba(11, 15, 22, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(puddle.x, puddle.y, puddle.rx, puddle.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Industrial Test Bay 04 Interior Concrete Slab
      ctx.fillStyle = '#11161f';
      ctx.fillRect(112, 352, 708, 678);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 160; gx <= 800; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, 352);
        ctx.lineTo(gx, 1030);
        ctx.stroke();
      }
      for (let gy = 390; gy <= 1010; gy += 64) {
        ctx.beginPath();
        ctx.moveTo(112, gy);
        ctx.lineTo(820, gy);
        ctx.stroke();
      }

      // Dyno Pit Hazard Striping in Bay 04
      ctx.strokeStyle = 'rgba(232, 184, 75, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(310, 598, 250, 158);
      ctx.fillStyle = 'rgba(12, 16, 22, 0.65)';
      ctx.fillRect(368, 646, 132, 64);

      // Gate apron caution stripes at Test Bay 04 entrance (x = 815..852, y = 610..850)
      ctx.save();
      ctx.beginPath();
      ctx.rect(812, 610, 36, 240);
      ctx.clip();
      ctx.fillStyle = '#1d222b';
      ctx.fillRect(812, 610, 36, 240);
      ctx.strokeStyle = 'rgba(232, 184, 75, 0.48)';
      ctx.lineWidth = 8;
      for (let sy = 590; sy <= 870; sy += 24) {
        ctx.beginPath();
        ctx.moveTo(806, sy);
        ctx.lineTo(856, sy + 20);
        ctx.stroke();
      }
      ctx.restore();

      // Render Buildings, Barricades, Cars & Props
      for (const col of WORLD_COLLIDERS) {
        if (col.kind === 'building' || col.kind === 'wall') {
          ctx.fillStyle = col.kind === 'building' ? '#090c12' : '#161c26';
          ctx.fillRect(col.x, col.y, col.w, col.h);
          ctx.strokeStyle = '#283244';
          ctx.lineWidth = 2;
          ctx.strokeRect(col.x, col.y, col.w, col.h);
          if (col.label) {
            ctx.fillStyle = 'rgba(196, 206, 220, 0.24)';
            ctx.font = '600 13px Inter, sans-serif';
            ctx.fillText(col.label, col.x + 18, col.y + col.h - 20);
          }
        } else if (col.kind === 'barricade') {
          ctx.fillStyle = '#2b2012';
          ctx.fillRect(col.x, col.y, col.w, col.h);
          ctx.strokeStyle = '#e8b84b';
          ctx.lineWidth = 2;
          ctx.strokeRect(col.x, col.y, col.w, col.h);
          ctx.fillStyle = '#e8b84b';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(col.label ?? 'SEALED', col.x + col.w * 0.5, col.y + 20);
          ctx.textAlign = 'start';
        } else if (col.kind === 'squad_car') {
          // Parked Unit 04 Metro Cruiser
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(col.x - 4, col.y + 4, col.w + 8, col.h + 4);
          ctx.fillStyle = '#151c27';
          ctx.fillRect(col.x, col.y, col.w, col.h);
          ctx.fillStyle = '#dce3ee';
          ctx.fillRect(col.x + 36, col.y + 4, 56, col.h - 8);
          ctx.fillStyle = '#0c1119';
          ctx.fillRect(col.x + 42, col.y + 8, 44, col.h - 16);
          // Subtle cruiser lightbar
          const pulse = reduced ? 0.5 : 0.45 + 0.5 * Math.sin(now * 0.008);
          ctx.fillStyle = `rgba(220, 58, 58, ${pulse * 0.7})`;
          ctx.fillRect(col.x + 62, col.y + 12, 8, 14);
          ctx.fillStyle = `rgba(66, 145, 245, ${(1 - pulse) * 0.7})`;
          ctx.fillRect(col.x + 62, col.y + 30, 8, 14);
        } else if (col.kind === 'sedan') {
          // Strapped Clean Diesel Test Sedan on Dyno Rollers
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(col.x - 6, col.y + 6, col.w + 12, col.h + 6);
          ctx.fillStyle = '#1e2736';
          ctx.beginPath();
          ctx.roundRect(col.x, col.y, col.w, col.h, 12);
          ctx.fill();
          ctx.strokeStyle = '#3c4c66';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Cabin + Windshield
          ctx.fillStyle = '#0c121b';
          ctx.beginPath();
          ctx.roundRect(col.x + 42, col.y + 10, 84, col.h - 20, 6);
          ctx.fill();
          // Hazard lights pulsing subtly on tail & nose
          const hazAlpha = reduced ? 0.65 : 0.35 + 0.55 * Math.abs(Math.sin(now * 0.004));
          ctx.fillStyle = `rgba(245, 166, 35, ${hazAlpha})`;
          ctx.fillRect(col.x + col.w - 6, col.y + 8, 5, 14);
          ctx.fillRect(col.x + col.w - 6, col.y + col.h - 22, 5, 14);
        } else {
          // Forensic stations (PEMS Cart, ECU Laptop Desk, Filing Cabinets)
          ctx.fillStyle = '#1b2230';
          ctx.fillRect(col.x, col.y, col.w, col.h);
          ctx.strokeStyle = '#3c4960';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(col.x, col.y, col.w, col.h);
        }
      }

      // Draw PEMS hose -> car tailpipe + OBD-II cable -> ECU desk laptop
      ctx.strokeStyle = '#d49a38';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(518, 686);
      ctx.bezierCurveTo(532, 686, 534, 676, 545, 676);
      ctx.stroke();

      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(392, 635);
      ctx.bezierCurveTo(392, 580, 412, 540, 397, 503);
      ctx.stroke();
      // Glowing green ECU laptop screen
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(384, 472, 26, 16);

      // Precinct Interrogation Entrance Doorway (at 1620, 585)
      const allCluesCollected = collected.length >= 3;
      ctx.fillStyle = '#121822';
      ctx.fillRect(1584, 578, 72, 28);
      ctx.strokeStyle = allCluesCollected ? '#e8b84b' : '#4a5568';
      ctx.lineWidth = 2;
      ctx.strokeRect(1584, 578, 72, 28);
      ctx.fillStyle = allCluesCollected
        ? 'rgba(232, 184, 75, 0.25)'
        : 'rgba(100, 116, 139, 0.14)';
      ctx.fillRect(1588, 582, 64, 20);
      ctx.fillStyle = allCluesCollected ? '#f5d27a' : '#94a3b8';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PRECINCT ENTRY', 1620, 569);
      ctx.textAlign = 'start';

      // Ambient warm street & bay lamp pools
      for (const lamp of STREET_LAMPS) {
        const g = ctx.createRadialGradient(lamp.x, lamp.y, 6, lamp.x, lamp.y, lamp.radius);
        g.addColorStop(0, lamp.color);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, lamp.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Interactable Waypoint Beacons
      for (const item of WORLD_INTERACTABLES) {
        const isClue = item.kind === 'clue';
        const isCollected = isClue && item.clueId ? collected.includes(item.clueId) : false;
        const isDoorReady = item.kind === 'door' && allCluesCollected;
        const isHighlighted = (isClue && !isCollected) || isDoorReady;

        if (isHighlighted) {
          const pulse = reduced ? 0.5 : 0.4 + 0.6 * Math.abs(Math.sin(now * 0.004));
          ctx.strokeStyle = `rgba(232, 184, 75, ${0.35 + pulse * 0.55})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(item.x, item.y, 20 + (reduced ? 4 : pulse * 8), 0, Math.PI * 2);
          ctx.stroke();
        } else if (isCollected) {
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(item.x, item.y, 16, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Click-to-walk destination ring
      if (sim.walkTarget) {
        if (!reduced) {
          sim.walkTarget.ringT = (sim.walkTarget.ringT + simDt * 1.8) % 1;
        }
        const rr = 8 + sim.walkTarget.ringT * 14;
        ctx.strokeStyle = `rgba(232, 184, 75, ${1 - sim.walkTarget.ringT})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sim.walkTarget.x, sim.walkTarget.y, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Diegetic Ground Objective Chevron near detective's feet
      const nextTarget = allCluesCollected
        ? WORLD_INTERACTABLES.find((it) => it.id === 'precinct_door')
        : WORLD_INTERACTABLES.find(
            (it) => it.kind === 'clue' && it.clueId && !collected.includes(it.clueId)
          );
      if (nextTarget) {
        const distToGoal = Math.hypot(nextTarget.x - sim.px, nextTarget.y - sim.py);
        if (distToGoal > 110) {
          const ang = Math.atan2(nextTarget.y - sim.py, nextTarget.x - sim.px);
          const cx = sim.px + Math.cos(ang) * 34;
          const cy = sim.py + Math.sin(ang) * 34;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = allCluesCollected
            ? 'rgba(94, 234, 212, 0.85)'
            : 'rgba(232, 184, 75, 0.85)';
          ctx.beginPath();
          ctx.moveTo(7, 0);
          ctx.lineTo(-4, -5);
          ctx.lineTo(-4, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Volumetric Flashlight Cone (drawn beneath hat/shoulders slightly forward)
      ctx.save();
      ctx.translate(sim.px, sim.py);
      ctx.rotate(sim.facing);
      const cone = ctx.createRadialGradient(0, 0, 12, 0, 0, 230);
      cone.addColorStop(0, 'rgba(248, 224, 156, 0.22)');
      cone.addColorStop(0.55, 'rgba(232, 184, 75, 0.1)');
      cone.addColorStop(1, 'rgba(232, 184, 75, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.arc(0, 0, 230, -0.34, 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Physical Detective Character (top-down trench coat + stride feet + fedora)
      ctx.save();
      ctx.translate(sim.px, sim.py);
      ctx.rotate(sim.facing);

      const stride = speed > 10 ? Math.sin(sim.stridePhase) * 6 : 0;
      const sway = speed > 10 ? Math.cos(sim.stridePhase) * 0.06 : 0;
      ctx.rotate(sway);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.ellipse(-2, 3, 18, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Striding shoes
      ctx.fillStyle = '#090b10';
      ctx.fillRect(stride - 3, -10, 10, 5);
      ctx.fillRect(-stride - 3, 5, 10, 5);

      // Trench Coat Shoulders
      ctx.fillStyle = '#28303e';
      ctx.strokeStyle = '#53627a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flashlight hand
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(10, 6, 6, 3);

      // Wide-brim Fedora Hat + crown band
      ctx.fillStyle = '#11161f';
      ctx.strokeStyle = '#e8b84b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(1, 0, 11, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1d2534';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Diegetic Floating Interact Prompt above active nearby item
      if (nearby && !isPaused) {
        const isCollected =
          nearby.kind === 'clue' && nearby.clueId
            ? collected.includes(nearby.clueId)
            : false;
        const promptText = isCollected
          ? `[E] Review ${nearby.clueId?.replace('_', ' ')}`
          : `[E] ${nearby.label}`;
        ctx.font = '600 12px Inter, sans-serif';
        const metrics = ctx.measureText(promptText);
        const pw = metrics.width + 20;
        const pxBox = nearby.x - pw * 0.5;
        const pyBox = nearby.y - 46;

        ctx.fillStyle = 'rgba(10, 13, 19, 0.92)';
        ctx.fillRect(pxBox, pyBox, pw, 26);
        ctx.strokeStyle = '#e8b84b';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(pxBox, pyBox, pw, 26);

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.fillText(promptText, nearby.x, pyBox + 17);
        ctx.textAlign = 'start';
      }

      // Outdoor Puddle Splash Rings (world space on Harbor Blvd)
      if (!reduced) {
        for (const sp of splashes) {
          sp.r += simDt * 18;
          if (sp.r > sp.maxR) {
            sp.r = 1;
            sp.x = 870 + Math.random() * 1080;
            sp.y = 530 + Math.random() * 390;
          }
          const alpha = (1 - sp.r / sp.maxR) * 0.28;
          ctx.strokeStyle = `rgba(180, 202, 226, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();

      // 6. Screen-Space Diagonal Rain (only when outside Bay 04 or dimmed softly)
      const rainOpacity = sim.zoneId === 'emissions_bay' ? 0.25 : 1;
      ctx.save();
      ctx.strokeStyle = `rgba(182, 200, 224, ${0.22 * rainOpacity})`;
      ctx.lineWidth = 1;
      for (const drop of raindrops) {
        if (!reduced && !isPaused) {
          drop.x -= drop.speed * 0.24 * simDt;
          drop.y += drop.speed * simDt;
          if (drop.y > h + 20) {
            drop.y = -20;
            drop.x = Math.random() * (w + 180);
          }
        }
        ctx.globalAlpha = drop.alpha * rainOpacity;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.len * 0.24, drop.y + drop.len);
        ctx.stroke();
      }
      ctx.restore();

      // 7. Tactical Noir Minimap (Bottom-Right anchored)
      const mapW = 196;
      const mapH = 112;
      const mx = w - mapW - 18;
      const my = h - mapH - 18;
      const scaleX = mapW / WORLD_W;
      const scaleY = mapH / WORLD_H;

      ctx.save();
      ctx.fillStyle = 'rgba(8, 11, 16, 0.88)';
      ctx.fillRect(mx, my, mapW, mapH);
      ctx.strokeStyle = 'rgba(200, 210, 224, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx, my, mapW, mapH);

      // Roads & Test Bay footprint
      ctx.fillStyle = '#1b2230';
      ctx.fillRect(mx + 840 * scaleX, my + 540 * scaleY, 1200 * scaleX, 360 * scaleY);
      ctx.fillStyle = '#252f42';
      ctx.fillRect(mx + 110 * scaleX, my + 350 * scaleY, 710 * scaleX, 680 * scaleY);

      // Clue & Door Blips
      for (const it of WORLD_INTERACTABLES) {
        if (it.kind === 'lore') continue;
        const done =
          it.kind === 'clue' && it.clueId ? collected.includes(it.clueId) : false;
        ctx.fillStyle =
          it.kind === 'door'
            ? allCluesCollected
              ? '#5eead4'
              : '#64748b'
            : done
              ? '#5eead4'
              : '#e8b84b';
        ctx.beginPath();
        ctx.arc(mx + it.x * scaleX, my + it.y * scaleY, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player indicator dot on minimap
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx + sim.px * scaleX, my + sim.py * scaleY, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      drawScene(now, dt);
      if (!propsRef.current.reducedMotion) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        // Under Reduced Motion, only schedule next tick while player is holding a key or walking to click target
        if (keysDown.size > 0 || simRef.current.walkTarget !== null) {
          rafId = window.requestAnimationFrame(frame);
        } else {
          rafId = 0;
        }
      }
    };

    // Restart rAF briefly if keys pressed during reducedMotion
    const wakeIfReduced = (e: KeyboardEvent | PointerEvent) => {
      if (propsRef.current.reducedMotion && rafId === 0 && !propsRef.current.paused) {
        if (e instanceof KeyboardEvent) {
          const k = e.key.toLowerCase();
          if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'e'].includes(k)) {
            return;
          }
        }
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };
    window.addEventListener('keydown', wakeIfReduced);
    canvas.addEventListener('pointerdown', wakeIfReduced);

    drawScene(lastTime, 0.016);
    if (!propsRef.current.reducedMotion) {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', wakeIfReduced);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerdown', wakeIfReduced);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Playable Midtown Precinct and Harbor Boulevard crime scene map"
      className="block h-screen w-screen cursor-crosshair select-none"
    />
  );
}
