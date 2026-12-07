export const WORLD_W = 2100;
export const WORLD_H = 1200;
export const PLAYER_RADIUS = 18;
export const PLANT_GATE_X = 810;

export type WorldZoneId = 'precinct_street' | 'harbor_blvd' | 'emissions_bay';

export interface WorldRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'building' | 'wall' | 'sedan' | 'squad_car' | 'prop' | 'barricade';
  label?: string;
}

export interface WorldInteractable {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: 'clue' | 'door' | 'lore';
  clueId?: string;
  label: string;
  loreTitle?: string;
  loreBody?: string;
}

export interface StreetLamp {
  x: number;
  y: number;
  color: string;
  radius: number;
}

export const WORLD_COLLIDERS: WorldRect[] = [
  // East Precinct Facade (entrance steps open at x=1565..1675, bottom at y=585)
  { x: 1410, y: 120, w: 630, h: 465, kind: 'building', label: 'PRECINCT HQ' },
  // East World Boundary
  { x: 2040, y: 120, w: 60, h: 1080, kind: 'wall' },

  // North Harbor Blvd Storefronts with Case 02 alley opening (x=1050..1190)
  { x: 840, y: 120, w: 210, h: 390, kind: 'building', label: 'NORTH HARBOR' },
  { x: 1190, y: 120, w: 220, h: 390, kind: 'building', label: 'WAREHOUSE' },
  { x: 1050, y: 470, w: 140, h: 34, kind: 'barricade', label: 'CASE 02 SEALED' },

  // Industrial Test Bay 04 Outer Shell (entrance gate open at x=820, y=610..850)
  { x: 70, y: 310, w: 775, h: 42, kind: 'wall' },
  { x: 70, y: 310, w: 42, h: 760, kind: 'wall' },
  { x: 70, y: 1030, w: 775, h: 42, kind: 'wall' },
  { x: 820, y: 345, w: 30, h: 265, kind: 'wall' },
  { x: 820, y: 850, w: 30, h: 195, kind: 'wall' },

  // South Harbor Blvd Buildings + Case 03 Financial Alley Barricade
  { x: 840, y: 950, w: 210, h: 250, kind: 'building' },
  { x: 1050, y: 955, w: 140, h: 34, kind: 'barricade', label: 'CASE 03 SEALED' },
  { x: 1190, y: 950, w: 850, h: 250, kind: 'building' },

  // Precinct Squad Car (parked cleanly east of spawn)
  { x: 1755, y: 695, w: 132, h: 58, kind: 'squad_car', label: 'UNIT 04' },

  // Dyno "Clean Diesel" Test Sedan inside Test Bay 04
  { x: 350, y: 635, w: 168, h: 86, kind: 'sedan', label: 'TDI TEST RIG' },

  // PEMS Exhaust Sensor Cart east of sedan
  { x: 545, y: 652, w: 42, h: 48, kind: 'prop' },

  // Diagnostic ECU Terminal Desk north of sedan
  { x: 325, y: 455, w: 144, h: 48, kind: 'prop' },

  // Compliance Alcove Filing Cabinets southwest of sedan
  { x: 145, y: 830, w: 72, h: 112, kind: 'prop' }
];

export const WORLD_INTERACTABLES: WorldInteractable[] = [
  {
    id: 'clue_01',
    x: 566,
    y: 676,
    radius: 120,
    kind: 'clue',
    clueId: 'clue_01',
    label: 'Inspect PEMS exhaust rig'
  },
  {
    id: 'clue_02',
    x: 397,
    y: 526,
    radius: 120,
    kind: 'clue',
    clueId: 'clue_02',
    label: 'Inspect ECU diagnostic laptop'
  },
  {
    id: 'clue_03',
    x: 248,
    y: 866,
    radius: 120,
    kind: 'clue',
    clueId: 'clue_03',
    label: 'Search compliance cabinet'
  },
  {
    id: 'precinct_door',
    x: 1620,
    y: 604,
    radius: 92,
    kind: 'door',
    label: 'Enter Precinct Interrogation'
  },
  {
    id: 'gate_logbook',
    x: 785,
    y: 590,
    radius: 78,
    kind: 'lore',
    label: 'Read security gate log',
    loreTitle: 'Test Bay 04 Gate Log · 02:14 AM',
    loreBody:
      'Entry reads: "J. Liang — Late dyno acoustic calibration check. Regulators arriving 08:00." The bay lights were left running.'
  },
  {
    id: 'barricade_c2',
    x: 1120,
    y: 526,
    radius: 82,
    kind: 'lore',
    label: 'Check north barricade',
    loreTitle: 'Municipal Waterworks Route · Sealed',
    loreBody:
      'Crime tape blocks the river approach toward Municipal Waterworks (Case 02: The Flint Lead Cover-Up). Unlocked in an upcoming episode.'
  },
  {
    id: 'barricade_c3',
    x: 1120,
    y: 924,
    radius: 82,
    kind: 'lore',
    label: 'Check south barricade',
    loreTitle: 'Financial District Route · Sealed',
    loreBody:
      'Metro cruisers seal the southern avenue toward the Financial District (Case 03: Phantom Carbon Credits). Unlocked in an upcoming episode.'
  }
];

export const STREET_LAMPS: StreetLamp[] = [
  { x: 1620, y: 595, color: 'rgba(232, 184, 75, 0.36)', radius: 220 },
  { x: 1845, y: 630, color: 'rgba(220, 165, 65, 0.28)', radius: 195 },
  { x: 1380, y: 610, color: 'rgba(232, 184, 75, 0.3)', radius: 210 },
  { x: 1120, y: 615, color: 'rgba(232, 184, 75, 0.28)', radius: 205 },
  { x: 890, y: 620, color: 'rgba(232, 184, 75, 0.32)', radius: 215 },
  { x: 1260, y: 890, color: 'rgba(220, 165, 65, 0.26)', radius: 190 },
  { x: 960, y: 890, color: 'rgba(220, 165, 65, 0.25)', radius: 185 },
  { x: 435, y: 678, color: 'rgba(238, 198, 102, 0.38)', radius: 240 },
  { x: 397, y: 500, color: 'rgba(130, 214, 178, 0.24)', radius: 150 },
  { x: 210, y: 870, color: 'rgba(232, 184, 75, 0.28)', radius: 170 }
];

export function getZoneInfo(x: number, y: number): {
  id: WorldZoneId;
  label: string;
  surface: 'wet' | 'indoor';
} {
  if (x <= 835 && y >= 340 && y <= 1040) {
    return {
      id: 'emissions_bay',
      label: 'Industrial Test Bay 04 · Emissions Plant',
      surface: 'indoor'
    };
  }
  if (x < 1380) {
    return {
      id: 'harbor_blvd',
      label: 'Harbor Blvd · Industrial Approach',
      surface: 'wet'
    };
  }
  return {
    id: 'precinct_street',
    label: 'Midtown Precinct · Harbor Blvd',
    surface: 'wet'
  };
}

export function resolveCircleWorldCollision(
  nextX: number,
  nextY: number,
  currX: number,
  currY: number,
  radius = PLAYER_RADIUS
): { x: number; y: number } {
  const clampX = (val: number) =>
    Math.max(120 + radius, Math.min(WORLD_W - 70 - radius, val));
  const clampY = (val: number) =>
    Math.max(140 + radius, Math.min(WORLD_H - 60 - radius, val));

  const intersects = (px: number, py: number, r: WorldRect) => {
    const cx = Math.max(r.x, Math.min(px, r.x + r.w));
    const cy = Math.max(r.y, Math.min(py, r.y + r.h));
    const dx = px - cx;
    const dy = py - cy;
    return dx * dx + dy * dy < radius * radius;
  };

  let x = clampX(nextX);
  let y = currY;
  for (const col of WORLD_COLLIDERS) {
    if (intersects(x, y, col)) {
      x = currX;
      break;
    }
  }

  const candidateY = clampY(nextY);
  y = candidateY;
  for (const col of WORLD_COLLIDERS) {
    if (intersects(x, y, col)) {
      y = currY;
      break;
    }
  }

  return { x, y };
}

