import { ARENA } from "./arena.ts";

/** Sim units → meters. Arena becomes 48 × 33.6. */
export const SCALE = 0.02;

export function toX(simX: number): number {
  return (simX - ARENA.w / 2) * SCALE;
}

export function toZ(simY: number): number {
  return (simY - ARENA.h / 2) * SCALE;
}

export function toSimX(worldX: number): number {
  return worldX / SCALE + ARENA.w / 2;
}

export function toSimY(worldZ: number): number {
  return worldZ / SCALE + ARENA.h / 2;
}
