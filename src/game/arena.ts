export type Aabb = { x: number; y: number; w: number; h: number };
export type Spot = { x: number; y: number };

export const ARENA = {
  name: "Pátio Norte",
  w: 4000,
  h: 2800,
};

/** Pátio largo: borda, bunkers nos cantos e cobertura no miolo — vão livre no eixo. */
export const WALLS: Aabb[] = [
  { x: 0, y: 0, w: 4000, h: 44 },
  { x: 0, y: 2756, w: 4000, h: 44 },
  { x: 0, y: 0, w: 44, h: 2800 },
  { x: 3956, y: 0, w: 44, h: 2800 },
  { x: 160, y: 620, w: 240, h: 52 },
  { x: 160, y: 620, w: 52, h: 240 },
  { x: 3600, y: 620, w: 240, h: 52 },
  { x: 3788, y: 620, w: 52, h: 240 },
  { x: 160, y: 1940, w: 52, h: 240 },
  { x: 160, y: 2128, w: 240, h: 52 },
  { x: 3600, y: 2128, w: 240, h: 52 },
  { x: 3788, y: 1940, w: 52, h: 240 },
  { x: 720, y: 1180, w: 420, h: 56 },
  { x: 2860, y: 1560, w: 420, h: 56 },
  { x: 1680, y: 520, w: 56, h: 340 },
  { x: 2260, y: 1940, w: 56, h: 340 },
  { x: 1720, y: 1100, w: 180, h: 160 },
  { x: 2100, y: 1540, w: 180, h: 160 },
  { x: 980, y: 420, w: 90, h: 90 },
  { x: 2920, y: 2280, w: 90, h: 90 },
  { x: 860, y: 2200, w: 110, h: 100 },
  { x: 3040, y: 480, w: 100, h: 100 },
  { x: 1280, y: 860, w: 280, h: 48 },
  { x: 2440, y: 1900, w: 280, h: 48 },
];

export const SPAWNS: Spot[] = [
  { x: 2000, y: 780 },
  { x: 640, y: 480 },
  { x: 3360, y: 480 },
  { x: 640, y: 2320 },
  { x: 3360, y: 2320 },
  { x: 2000, y: 2100 },
  { x: 520, y: 1400 },
  { x: 3480, y: 1400 },
];

export const CRATE_SPOTS: Spot[] = [
  { x: 700, y: 980 },
  { x: 1400, y: 2060 },
  { x: 2620, y: 720 },
  { x: 3180, y: 1960 },
  { x: 1500, y: 1500 },
  { x: 2520, y: 1280 },
  { x: 860, y: 1680 },
  { x: 3120, y: 1080 },
];

export const GOLD_SPOTS: Spot[] = [
  { x: 2000, y: 1400 },
  { x: 780, y: 560 },
  { x: 3220, y: 2240 },
];

export const DECALS: { x: number; y: number; rx: number; ry: number; color: string }[] = [
  { x: 1100, y: 700, rx: 180, ry: 60, color: "rgba(227,146,74,0.09)" },
  { x: 2900, y: 1500, rx: 200, ry: 70, color: "rgba(94,224,200,0.05)" },
  { x: 2000, y: 2300, rx: 240, ry: 50, color: "rgba(225,90,58,0.06)" },
  { x: 560, y: 2360, rx: 120, ry: 46, color: "rgba(142,151,166,0.08)" },
  { x: 3400, y: 640, rx: 140, ry: 48, color: "rgba(227,146,74,0.07)" },
];

export function pointInAabb(x: number, y: number, box: Aabb, pad = 0): boolean {
  return x >= box.x - pad && x <= box.x + box.w + pad && y >= box.y - pad && y <= box.y + box.h + pad;
}
