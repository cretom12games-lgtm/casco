import { cleanBinds, DEFAULT_BINDS, type Binds } from "./binds.ts";
import { HULLS, PAINTS, TURRETS } from "./catalog.ts";
import type { HullId, Loadout } from "./types.ts";

export type Save = {
  v: 1;
  crystals: number;
  bestScore: number;
  bestKills: number;
  volume: number;
  shake: boolean;
  sensitivity: number;
  loadout: Loadout;
  binds: Binds;
};

export const DEFAULT_SAVE: Save = {
  v: 1,
  crystals: 0,
  bestScore: 0,
  bestKills: 0,
  volume: 0.85,
  shake: true,
  sensitivity: 30,
  loadout: { hull: "lince", turret: "agulha", paint: "cobre" },
  binds: { ...DEFAULT_BINDS },
};

const KEY = "casco-save-v1";

function cleanSensitivity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_SAVE.sensitivity;
  return Math.max(8, Math.min(100, Math.round(value)));
}

function cleanLoadout(loadout: Partial<Loadout> | undefined): Loadout {
  const base = { ...DEFAULT_SAVE.loadout };
  if (!loadout) return base;
  const rawHull = loadout.hull as string | undefined;
  const hull = rawHull === "colosso" ? "muralha" : rawHull;
  if (hull && hull in HULLS) base.hull = hull as HullId;
  if (loadout.turret && loadout.turret in TURRETS) base.turret = loadout.turret;
  if (loadout.paint && loadout.paint in PAINTS) base.paint = loadout.paint;
  return base;
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SAVE, loadout: { ...DEFAULT_SAVE.loadout } };
    const parsed = JSON.parse(raw) as Partial<Save>;
    if (parsed.v !== 1) return { ...DEFAULT_SAVE, loadout: { ...DEFAULT_SAVE.loadout } };
    return {
      ...DEFAULT_SAVE,
      crystals: typeof parsed.crystals === "number" ? parsed.crystals : 0,
      bestScore: typeof parsed.bestScore === "number" ? parsed.bestScore : 0,
      bestKills: typeof parsed.bestKills === "number" ? parsed.bestKills : 0,
      volume: typeof parsed.volume === "number" ? parsed.volume : DEFAULT_SAVE.volume,
      shake: typeof parsed.shake === "boolean" ? parsed.shake : true,
      sensitivity: cleanSensitivity(parsed.sensitivity),
      loadout: cleanLoadout(parsed.loadout),
      binds: cleanBinds(parsed.binds),
    };
  } catch {
    return { ...DEFAULT_SAVE, loadout: { ...DEFAULT_SAVE.loadout } };
  }
}

export function writeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* private mode */
  }
}
