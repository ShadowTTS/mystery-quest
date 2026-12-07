export const MAP_IMG_W = 1376;
export const MAP_IMG_H = 768;

export interface MapPoint {
  x: number;
  y: number;
}

export interface CoverTransform {
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  scale: number;
}

export interface DistrictAnchor {
  id: string;
  ix: number;
  iy: number;
  active: boolean;
}

// Anchored in image-space (0..1 of 1376x768 city-map.png) so landmarks stay pinned across aspect ratios
export const DISTRICT_ANCHORS: readonly DistrictAnchor[] = [
  { id: 'case_01', ix: 0.3125, iy: 0.39, active: true },
  { id: 'case_02', ix: 0.5179, iy: 0.21, active: false },
  { id: 'case_03', ix: 0.4911, iy: 0.66, active: false }
] as const;

export function computeCoverTransform(
  viewW: number,
  viewH: number
): CoverTransform {
  const safeW = Math.max(1, viewW);
  const safeH = Math.max(1, viewH);
  const imgAspect = MAP_IMG_W / MAP_IMG_H;
  const viewAspect = safeW / safeH;

  if (viewAspect > imgAspect) {
    const drawW = safeW;
    const drawH = safeW / imgAspect;
    return {
      drawX: 0,
      drawY: (safeH - drawH) / 2,
      drawW,
      drawH,
      scale: drawW / MAP_IMG_W
    };
  }

  const drawH = safeH;
  const drawW = safeH * imgAspect;
  return {
    drawX: (safeW - drawW) / 2,
    drawY: 0,
    drawW,
    drawH,
    scale: drawW / MAP_IMG_W
  };
}

export function mapToScreen(
  ix: number,
  iy: number,
  t: CoverTransform
): MapPoint {
  return {
    x: t.drawX + ix * t.drawW,
    y: t.drawY + iy * t.drawH
  };
}
