import { ARENA, CRATE_SPOTS, GOLD_SPOTS, SPAWNS, WALLS, type Aabb } from "./arena.ts";
import {
  BULLET_COLOR,
  FRAG_LIMIT,
  HEAL_FRACTION,
  HULLS,
  MATCH_SECONDS,
  MAX_SUPPLIES,
  OVERDRIVE_TIME,
  SHIELD_HP,
  START_SUPPLIES,
  TURRETS,
} from "./catalog.ts";
import type { Loadout, SupplyId, TurretId } from "./types.ts";

export type Tank = {
  id: number;
  name: string;
  bot: boolean;
  x: number;
  y: number;
  yaw: number;
  aim: number;
  speed: number;
  yawRate: number;
  hp: number;
  alive: boolean;
  respawn: number;
  invuln: number;
  reload: number;
  loadout: Loadout;
  supplies: Record<SupplyId, number>;
  overdrive: number;
  shield: number;
  kills: number;
  deaths: number;
  score: number;
  crystals: number;
  flash: number;
  hurt: number;
  track: number;
  escape: number;
  escapeSide: number;
  stuckT: number;
  lastX: number;
  lastY: number;
  supplyCd: number;
};

export type Bullet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  splash: number;
  splashDmg: number;
  life: number;
  owner: number;
  color: string;
  kind: TurretId;
};

export type Crate = { x: number; y: number; s: number; hp: number };
export type Pickup = { x: number; y: number; kind: "crystal" | "gold"; life: number; value: number };
export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
};
export type Floater = { x: number; y: number; text: string; life: number; color: string };
export type FeedItem = { id: number; text: string; life: number };

export type GameEvent =
  | { kind: "shoot"; id: number; turret: TurretId }
  | { kind: "hit"; id: number; by: number }
  | { kind: "boom"; id: number; by: number }
  | { kind: "pickup"; id: number }
  | { kind: "heal"; id: number }
  | { kind: "shield"; id: number };

export type World = {
  t: number;
  timeLeft: number;
  tanks: Tank[];
  bullets: Bullet[];
  crates: Crate[];
  pickups: Pickup[];
  particles: Particle[];
  floaters: Floater[];
  feed: FeedItem[];
  events: GameEvent[];
  trauma: number;
  freeze: number;
  over: boolean;
  ai: boolean;
  rng: () => number;
  goldTimer: number;
  feedSeq: number;
};

export type PlayerInput = {
  throttle: number;
  steer: number;
  aimX: number;
  aimY: number;
  fire: boolean;
  supply: SupplyId | null;
};

const BOTS: { name: string; loadout: Loadout }[] = [
  { name: "Nox", loadout: { hull: "lince", turret: "agulha", paint: "geleira" } },
  { name: "Brasa", loadout: { hull: "muralha", turret: "estilhaco", paint: "brasa" } },
  { name: "Íris", loadout: { hull: "vanguarda", turret: "trilho", paint: "eclipse" } },
  { name: "Otto", loadout: { hull: "muralha", turret: "uivo", paint: "cobre" } },
];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function wrapAngle(a: number): number {
  const x = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return x - Math.PI;
}

export function rotateToward(from: number, to: number, max: number): number {
  const d = wrapAngle(to - from);
  if (Math.abs(d) <= max) return to;
  return from + Math.sign(d) * max;
}

export function heading(yaw: number): { x: number; y: number } {
  return { x: -Math.sin(yaw), y: -Math.cos(yaw) };
}

function aimAt(x: number, y: number, tx: number, ty: number): number {
  return Math.atan2(-(tx - x), -(ty - y));
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function supplies(): Record<SupplyId, number> {
  return { solda: START_SUPPLIES, sobrecarga: START_SUPPLIES, egide: START_SUPPLIES };
}

function spawnYaw(spot: { x: number; y: number }) {
  const dx = ARENA.w / 2 - spot.x;
  const dy = ARENA.h / 2 - spot.y;
  return Math.atan2(-dx, -dy);
}

function makeTank(id: number, name: string, bot: boolean, spot: { x: number; y: number }, loadout: Loadout): Tank {
  const yaw = spawnYaw(spot);
  return {
    id,
    name,
    bot,
    x: spot.x,
    y: spot.y,
    yaw,
    aim: yaw,
    speed: 0,
    yawRate: 0,
    hp: HULLS[loadout.hull].hp,
    alive: true,
    respawn: 0,
    invuln: 1.2,
    reload: 0.25,
    loadout,
    supplies: supplies(),
    overdrive: 0,
    shield: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    crystals: 0,
    flash: 0,
    hurt: 0,
    track: 0,
    escape: 0,
    escapeSide: 1,
    stuckT: 0,
    lastX: spot.x,
    lastY: spot.y,
    supplyCd: 0,
  };
}

export function createWorld(loadout: Loadout, seed: number, opts?: { ai?: boolean }): World {
  const rng = mulberry32(seed);
  const tanks = [makeTank(0, "Você", false, SPAWNS[0]!, loadout)];
  BOTS.forEach((b, i) => {
    tanks.push(makeTank(i + 1, b.name, true, SPAWNS[i + 1]!, b.loadout));
  });
  const crates: Crate[] = CRATE_SPOTS.map((s) => ({ x: s.x, y: s.y, s: 46, hp: 70 }));
  return {
    t: 0,
    timeLeft: MATCH_SECONDS,
    tanks,
    bullets: [],
    crates,
    pickups: [{ x: GOLD_SPOTS[0]!.x, y: GOLD_SPOTS[0]!.y, kind: "gold", life: 999, value: 40 }],
    particles: [],
    floaters: [],
    feed: [],
    events: [],
    trauma: 0,
    freeze: 0,
    over: false,
    ai: opts?.ai !== false,
    rng,
    goldTimer: 14,
    feedSeq: 1,
  };
}

function pushCircle(x: number, y: number, r: number, box: Aabb): { x: number; y: number } | null {
  const cx = Math.max(box.x, Math.min(x, box.x + box.w));
  const cy = Math.max(box.y, Math.min(y, box.y + box.h));
  const dx = x - cx;
  const dy = y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 < 1e-6) {
    const left = x - box.x;
    const right = box.x + box.w - x;
    const top = y - box.y;
    const bottom = box.y + box.h - y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) return { x: box.x - r, y };
    if (m === right) return { x: box.x + box.w + r, y };
    if (m === top) return { x, y: box.y - r };
    return { x, y: box.y + box.h + r };
  }
  const d = Math.sqrt(d2);
  const pen = r - d;
  return { x: x + (dx / d) * pen, y: y + (dy / d) * pen };
}

function crateBox(c: Crate): Aabb {
  return { x: c.x - c.s / 2, y: c.y - c.s / 2, w: c.s, h: c.s };
}

function solids(world: World): Aabb[] {
  const boxes = WALLS.slice();
  for (const c of world.crates) {
    if (c.hp > 0) boxes.push(crateBox(c));
  }
  return boxes;
}

function bodyHalf(hull: { len: number }) {
  const len = hull.len * 2.75;
  const wid = len * (10.09 / 14.75);
  return { hl: len * 0.5, hw: wid * 0.5 };
}

function bodyAxes(yaw: number) {
  const f = heading(yaw);
  return { f, r: { x: -f.y, y: f.x } };
}

function pushBody(x: number, y: number, yaw: number, hl: number, hw: number, box: Aabb) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const { f, r } = bodyAxes(yaw);
  const dx = x - cx;
  const dy = y - cy;
  const axes = [f, r, { x: 1, y: 0 }, { x: 0, y: 1 }];
  let best = Infinity;
  let px = 0;
  let py = 0;
  for (const axis of axes) {
    const len = Math.hypot(axis.x, axis.y) || 1;
    const ax = axis.x / len;
    const ay = axis.y / len;
    const dist = dx * ax + dy * ay;
    const tankR = Math.abs(f.x * ax + f.y * ay) * hl + Math.abs(r.x * ax + r.y * ay) * hw;
    const boxR = (box.w / 2) * Math.abs(ax) + (box.h / 2) * Math.abs(ay);
    const overlap = tankR + boxR - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < best) {
      best = overlap;
      const sign = dist < 0 ? -1 : 1;
      px = ax * sign;
      py = ay * sign;
    }
  }
  return { x: x + px * best, y: y + py * best };
}

function separateBodies(
  a: { x: number; y: number; yaw: number; hl: number; hw: number },
  b: { x: number; y: number; yaw: number; hl: number; hw: number },
) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const aa = bodyAxes(a.yaw);
  const bb = bodyAxes(b.yaw);
  const axes = [aa.f, aa.r, bb.f, bb.r];
  let best = Infinity;
  let px = 0;
  let py = 0;
  for (const axis of axes) {
    const len = Math.hypot(axis.x, axis.y) || 1;
    const ax = axis.x / len;
    const ay = axis.y / len;
    const dist = dx * ax + dy * ay;
    const ra =
      Math.abs(aa.f.x * ax + aa.f.y * ay) * a.hl + Math.abs(aa.r.x * ax + aa.r.y * ay) * a.hw;
    const rb =
      Math.abs(bb.f.x * ax + bb.f.y * ay) * b.hl + Math.abs(bb.r.x * ax + bb.r.y * ay) * b.hw;
    const overlap = ra + rb - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < best) {
      best = overlap;
      const sign = dist < 0 ? -1 : 1;
      px = ax * sign;
      py = ay * sign;
    }
  }
  return { x: px * best * 0.5, y: py * best * 0.5 };
}

function hitsBody(tank: Tank, x: number, y: number, pad: number) {
  const { f, r } = bodyAxes(tank.yaw);
  const half = bodyHalf(HULLS[tank.loadout.hull]);
  const dx = x - tank.x;
  const dy = y - tank.y;
  return Math.abs(dx * f.x + dy * f.y) <= half.hl + pad && Math.abs(dx * r.x + dy * r.y) <= half.hw + pad;
}

function resolveTank(world: World, tank: Tank) {
  const half = bodyHalf(HULLS[tank.loadout.hull]);
  const boxes = solids(world);
  for (let n = 0; n < 2; n++) {
    for (const box of boxes) {
      const p = pushBody(tank.x, tank.y, tank.yaw, half.hl, half.hw, box);
      if (p) {
        tank.x = p.x;
        tank.y = p.y;
      }
    }
  }
  for (const other of world.tanks) {
    if (other.id === tank.id || !other.alive) continue;
    const oh = bodyHalf(HULLS[other.loadout.hull]);
    const push = separateBodies(
      { x: tank.x, y: tank.y, yaw: tank.yaw, ...half },
      { x: other.x, y: other.y, yaw: other.yaw, ...oh },
    );
    if (!push) continue;
    tank.x += push.x;
    tank.y += push.y;
    other.x -= push.x;
    other.y -= push.y;
  }
  const { f, r } = bodyAxes(tank.yaw);
  const padX = Math.abs(f.x) * half.hl + Math.abs(r.x) * half.hw + 8;
  const padY = Math.abs(f.y) * half.hl + Math.abs(r.y) * half.hw + 8;
  tank.x = clamp(tank.x, padX, ARENA.w - padX);
  tank.y = clamp(tank.y, padY, ARENA.h - padY);
}

function pointSolid(world: World, x: number, y: number): boolean {
  for (const box of WALLS) {
    if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) return true;
  }
  for (const c of world.crates) {
    if (c.hp <= 0) continue;
    if (Math.abs(x - c.x) <= c.s / 2 && Math.abs(y - c.y) <= c.s / 2) return true;
  }
  return false;
}

function rayBlocked(world: World, x: number, y: number, angle: number, length: number): boolean {
  const steps = Math.max(2, Math.ceil(length / 18));
  const h = heading(angle);
  for (let i = 1; i <= steps; i++) {
    const t = (length * i) / steps;
    if (pointSolid(world, x + h.x * t, y + h.y * t)) return true;
  }
  return false;
}

function burstParticles(world: World, x: number, y: number, color: string, n: number, speed: number) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.35 + world.rng());
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.28 + world.rng() * 0.35,
      max: 0.55,
      r: 1.5 + world.rng() * 2.4,
      color,
    });
  }
  if (world.particles.length > 240) world.particles.splice(0, world.particles.length - 240);
}

function floatText(world: World, x: number, y: number, text: string, color: string) {
  world.floaters.push({ x, y, text, life: 0.8, color });
  if (world.floaters.length > 24) world.floaters.shift();
}

function say(world: World, text: string) {
  world.feed.push({ id: world.feedSeq++, text, life: 4.2 });
  if (world.feed.length > 5) world.feed.shift();
}

function farthestSpawn(world: World, self: Tank) {
  let best = SPAWNS[0]!;
  let bestD = -1;
  for (const s of SPAWNS) {
    let min = Infinity;
    for (const t of world.tanks) {
      if (t.id === self.id || !t.alive) continue;
      const d = (t.x - s.x) ** 2 + (t.y - s.y) ** 2;
      if (d < min) min = d;
    }
    if (min > bestD) {
      bestD = min;
      best = s;
    }
  }
  return best;
}

function killTank(world: World, tank: Tank, by: Tank | null) {
  tank.alive = false;
  tank.hp = 0;
  tank.deaths += 1;
  tank.respawn = 2.7;
  tank.speed = 0;
  tank.yawRate = 0;
  tank.shield = 0;
  burstParticles(world, tank.x, tank.y, "#e3924a", 18, 160);
  burstParticles(world, tank.x, tank.y, "#efe7d8", 8, 80);
  world.pickups.push({
    x: tank.x,
    y: tank.y,
    kind: "crystal",
    life: 16,
    value: 8,
  });
  const attacker = by && by.id !== tank.id ? by : null;
  if (attacker) {
    attacker.kills += 1;
    attacker.score += 100;
    attacker.crystals += 10;
    say(world, `${attacker.name} abateu ${tank.name}`);
    if (attacker.kills >= FRAG_LIMIT) world.over = true;
  } else {
    say(world, `${tank.name} caiu`);
  }
  world.events.push({ kind: "boom", id: tank.id, by: attacker?.id ?? -1 });
  if (tank.id === 0 || attacker?.id === 0) world.trauma = Math.min(1, world.trauma + 0.55);
  if (tank.id === 0 || attacker?.id === 0) world.freeze = Math.max(world.freeze, 0.045);
}

function hurt(world: World, tank: Tank, amount: number, by: Tank | null) {
  if (!tank.alive || tank.invuln > 0 || amount <= 0) return;
  let dmg = amount;
  if (tank.shield > 0) {
    const absorbed = Math.min(tank.shield, dmg);
    tank.shield -= absorbed;
    dmg -= absorbed;
    burstParticles(world, tank.x, tank.y, "#5ee0c8", 4, 70);
  }
  if (dmg <= 0) return;
  tank.hp -= dmg;
  tank.hurt = 0.12;
  world.events.push({ kind: "hit", id: tank.id, by: by?.id ?? -1 });
  if (tank.id === 0 || by?.id === 0) {
    world.trauma = Math.min(1, world.trauma + 0.22);
    world.freeze = Math.max(world.freeze, 0.03);
  }
  if (tank.hp <= 0) killTank(world, tank, by);
}

export function scrapSelf(world: World) {
  const tank = world.tanks[0];
  if (!tank?.alive || world.over) return;
  killTank(world, tank, null);
}

export function sayLine(world: World, text: string) {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 72);
  if (!clean) return;
  say(world, `Você: ${clean}`);
}

function splashAt(
  world: World,
  x: number,
  y: number,
  radius: number,
  dmg: number,
  owner: Tank | null,
  ignoreId = -1,
) {
  if (radius <= 0 || dmg <= 0) return;
  for (const tank of world.tanks) {
    if (!tank.alive || tank.id === ignoreId || (owner && tank.id === owner.id)) continue;
    const d = Math.hypot(tank.x - x, tank.y - y);
    const reach = radius + HULLS[tank.loadout.hull].radius * 0.35;
    if (d > reach) continue;
    const falloff = 1 - d / reach;
    hurt(world, tank, dmg * falloff, owner);
  }
  burstParticles(world, x, y, "#e3924a", 8, 110);
}

function useSupply(world: World, tank: Tank, id: SupplyId) {
  if (!tank.alive || tank.supplyCd > 0 || tank.supplies[id] <= 0) return;
  if (id === "solda") {
    const max = HULLS[tank.loadout.hull].hp;
    if (tank.hp >= max - 1) return;
    tank.supplies[id] -= 1;
    tank.supplyCd = tank.bot ? 8 : 0.45;
    tank.hp = Math.min(max, tank.hp + max * HEAL_FRACTION);
    world.events.push({ kind: "heal", id: tank.id });
    floatText(world, tank.x, tank.y - 30, "solda", "#5ee0c8");
    burstParticles(world, tank.x, tank.y, "#5ee0c8", 8, 50);
    return;
  }
  tank.supplies[id] -= 1;
  tank.supplyCd = tank.bot ? 8 : 0.45;
  if (id === "sobrecarga") {
    tank.overdrive = OVERDRIVE_TIME;
    world.events.push({ kind: "shield", id: tank.id });
    floatText(world, tank.x, tank.y - 30, "sobrecarga", "#e3924a");
    return;
  }
  tank.shield = SHIELD_HP;
  world.events.push({ kind: "shield", id: tank.id });
  floatText(world, tank.x, tank.y - 30, "égide", "#9fd0dc");
}

function fire(world: World, tank: Tank) {
  const spec = TURRETS[tank.loadout.turret];
  if (tank.reload > 0) return;
  tank.reload = spec.reload;
  tank.flash = 0.07;
  const h = heading(tank.aim);
  const muzzle = HULLS[tank.loadout.hull].radius + spec.barrel * 0.55;
  for (let i = 0; i < spec.pellets; i++) {
    const jitter = (world.rng() - 0.5) * spec.spread;
    const a = tank.aim + jitter;
    const dir = heading(a);
    world.bullets.push({
      x: tank.x + h.x * muzzle,
      y: tank.y + h.y * muzzle,
      vx: dir.x * spec.speed,
      vy: dir.y * spec.speed,
      r: spec.bulletR,
      dmg: spec.damage,
      splash: spec.splash,
      splashDmg: spec.splashDmg,
      life: spec.range / spec.speed,
      owner: tank.id,
      color: BULLET_COLOR[spec.id],
      kind: spec.id,
    });
  }
  world.events.push({ kind: "shoot", id: tank.id, turret: spec.id });
  if (tank.id === 0) world.trauma = Math.min(1, world.trauma + (spec.id === "trilho" ? 0.18 : 0.08));
}

function nearestEnemy(world: World, tank: Tank): Tank | null {
  let best: Tank | null = null;
  let bestD = Infinity;
  for (const o of world.tanks) {
    if (o.id === tank.id || !o.alive) continue;
    const d = (o.x - tank.x) ** 2 + (o.y - tank.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

function thinkBot(world: World, tank: Tank, dt: number) {
  const enemy = nearestEnemy(world, tank);
  let throttle = 0.6;
  let steer = 0;
  let aimX = tank.x;
  let aimY = tank.y - 100;
  let fireWant = false;
  let supply: SupplyId | null = null;
  const spec = TURRETS[tank.loadout.turret];
  const hull = HULLS[tank.loadout.hull];

  tank.stuckT += dt;
  if (tank.stuckT > 0.55) {
    const moved = Math.hypot(tank.x - tank.lastX, tank.y - tank.lastY);
    tank.lastX = tank.x;
    tank.lastY = tank.y;
    tank.stuckT = 0;
    if (moved < 6 && tank.alive) {
      tank.escape = 0.45;
      tank.escapeSide = world.rng() < 0.5 ? 1 : -1;
    }
  }

  if (enemy) {
    const d = dist(tank, enemy);
    const lead = clamp(d / spec.speed, 0, 0.45);
    const ev = heading(enemy.yaw);
    aimX = enemy.x + ev.x * enemy.speed * lead;
    aimY = enemy.y + ev.y * enemy.speed * lead;
    const prefer = spec.comfort;
    if (spec.id === "estilhaco") throttle = d > 150 ? 1 : 0.25;
    else if (d > prefer + 90) throttle = 1;
    else if (d < prefer - 80) throttle = -0.75;
    else throttle = 0.15;

    let desired = aimAt(tank.x, tank.y, enemy.x, enemy.y);
    const ahead = rayBlocked(world, tank.x, tank.y, tank.yaw, hull.radius + 78);
    const left = rayBlocked(world, tank.x, tank.y, tank.yaw + 0.7, hull.radius + 64);
    const right = rayBlocked(world, tank.x, tank.y, tank.yaw - 0.7, hull.radius + 64);
    if (ahead) {
      desired = tank.yaw + (left && !right ? -1 : 1);
      if (left && right) throttle = -1;
    }
    if (tank.escape > 0) {
      tank.escape -= dt;
      throttle = -0.7;
      desired = tank.yaw + tank.escapeSide;
    }
    const diff = wrapAngle(desired - tank.yaw);
    steer = clamp(diff * 2.2, -1, 1);

    const gold = world.pickups.find((p) => p.kind === "gold");
    if (gold && dist(tank, gold) < 240 && d > 380 && tank.hp > hull.hp * 0.45) {
      const gAim = aimAt(tank.x, tank.y, gold.x, gold.y);
      const gd = wrapAngle(gAim - tank.yaw);
      steer = clamp(gd * 2.2, -1, 1);
      throttle = 1;
    }

    const aimErr = Math.abs(wrapAngle(aimAt(tank.x, tank.y, aimX, aimY) - tank.aim));
    const los = !rayBlocked(world, tank.x, tank.y, aimAt(tank.x, tank.y, enemy.x, enemy.y), d);
    const gate = spec.id === "estilhaco" ? 0.45 : spec.id === "trilho" ? 0.12 : 0.2;
    fireWant = los && d < spec.range * 0.96 && aimErr < gate && world.rng() > 0.08;

    if (tank.hp < hull.hp * 0.42 && tank.supplies.solda > 0) supply = "solda";
    else if (tank.shield <= 0 && d < 230 && spec.id === "estilhaco" && tank.supplies.egide > 0) supply = "egide";
    else if (tank.overdrive <= 0 && d > prefer && d < prefer + 220 && tank.supplies.sobrecarga > 0 && world.rng() < 0.004)
      supply = "sobrecarga";
  }

  return { throttle, steer, aimX, aimY, fire: fireWant, supply };
}

function drive(world: World, tank: Tank, input: PlayerInput, dt: number) {
  const hull = HULLS[tank.loadout.hull];
  const turret = TURRETS[tank.loadout.turret];
  const throttle = clamp(input.throttle, -1, 1);
  const boost = tank.overdrive > 0 ? 1.36 : 1;
  const cap = hull.speed * boost;
  const target = throttle * cap;
  const accel = hull.accel * (tank.overdrive > 0 ? 1.15 : 1);
  const opposing =
    throttle !== 0 && Math.sign(throttle) !== Math.sign(tank.speed) && Math.abs(tank.speed) > 10;
  const coast = throttle === 0;
  const gap = Math.abs(target - tank.speed);
  const punch = 0.62 + 0.7 * Math.min(1, gap / Math.max(80, cap * 0.55));
  const rate = opposing ? accel * 2.55 : coast ? accel * 0.36 : accel * punch;
  if (tank.speed < target) tank.speed = Math.min(target, tank.speed + rate * dt);
  else tank.speed = Math.max(target, tank.speed - rate * dt);

  const steer = clamp(input.steer, -1, 1);
  const pace = Math.min(1, Math.abs(tank.speed) / Math.max(40, hull.speed * 0.55));
  const turnFactor = 1.22 - 0.78 * pace;
  const wantRate = steer * hull.turn * boost * turnFactor;
  const response = 1.6 + hull.turn * 1.1;
  tank.yawRate += (wantRate - tank.yawRate) * (1 - Math.exp(-response * dt));
  tank.yaw = wrapAngle(tank.yaw + tank.yawRate * dt);
  const scrub = Math.abs(steer) * (0.15 + 0.45 * pace);
  if (scrub > 0) tank.speed *= Math.max(0, 1 - scrub * dt);

  const h = heading(tank.yaw);
  tank.x += h.x * tank.speed * dt;
  tank.y += h.y * tank.speed * dt;
  tank.track += tank.speed * dt;
  if (Math.abs(tank.speed) > 120 && world.particles.length < 150 && world.rng() < dt * (tank.id === 0 ? 9 : 3.5)) {
    const side = (world.rng() - 0.5) * 18;
    world.particles.push({
      x: tank.x - h.x * 20 + -h.y * side,
      y: tank.y - h.y * 20 + h.x * side,
      vx: -h.x * 22 + (world.rng() - 0.5) * 16,
      vy: -h.y * 22 + (world.rng() - 0.5) * 16,
      life: 0.38,
      max: 0.38,
      r: 2.2,
      color: "#a89478",
    });
  }
  resolveTank(world, tank);

  const desired = aimAt(tank.x, tank.y, input.aimX, input.aimY);
  const turn = turret.turn * (tank.overdrive > 0 ? 1.12 : 1) * dt;
  tank.aim = rotateToward(tank.aim, desired, turn);
  if (input.fire) fire(world, tank);
  if (input.supply) useSupply(world, tank, input.supply);
}

function hitCrate(world: World, bullet: Bullet): boolean {
  for (const c of world.crates) {
    if (c.hp <= 0) continue;
    if (Math.abs(bullet.x - c.x) <= c.s / 2 + bullet.r && Math.abs(bullet.y - c.y) <= c.s / 2 + bullet.r) {
      c.hp -= bullet.dmg;
      burstParticles(world, bullet.x, bullet.y, "#8e97a6", 6, 90);
      if (c.hp <= 0) {
        world.pickups.push({ x: c.x, y: c.y, kind: "crystal", life: 14, value: 6 });
        burstParticles(world, c.x, c.y, "#e3924a", 10, 120);
      }
      return true;
    }
  }
  return false;
}

function stepBullets(world: World, dt: number) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i]!;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const owner = world.tanks.find((t) => t.id === b.owner) ?? null;
    let dead = b.life <= 0 || b.x < 0 || b.y < 0 || b.x > ARENA.w || b.y > ARENA.h;
    if (!dead && pointSolid(world, b.x, b.y) && hitWallOnly(b.x, b.y)) {
      splashAt(world, b.x, b.y, b.splash, b.splashDmg, owner);
      dead = true;
    } else if (!dead && hitCrate(world, b)) {
      splashAt(world, b.x, b.y, b.splash, b.splashDmg, owner);
      dead = true;
    }
    if (!dead) {
      for (const tank of world.tanks) {
        if (!tank.alive || tank.id === b.owner || tank.invuln > 0) continue;
        if (!hitsBody(tank, b.x, b.y, b.r)) continue;
        hurt(world, tank, b.dmg, owner);
        splashAt(world, b.x, b.y, b.splash, b.splashDmg, owner, tank.id);
        burstParticles(world, b.x, b.y, b.color, 5, 80);
        dead = true;
        break;
      }
    }
    if (dead) world.bullets.splice(i, 1);
  }
}

function hitWallOnly(x: number, y: number): boolean {
  for (const box of WALLS) {
    if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) return true;
  }
  return false;
}

function grantCharge(world: World, tank: Tank) {
  const ids: SupplyId[] = ["solda", "sobrecarga", "egide"];
  const low = ids.filter((id) => tank.supplies[id] < MAX_SUPPLIES);
  if (low.length === 0) return;
  const id = low[Math.floor(world.rng() * low.length)]!;
  tank.supplies[id] += 1;
}

function stepPickups(world: World, dt: number) {
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const p = world.pickups[i]!;
    if (p.kind !== "gold") {
      p.life -= dt;
      if (p.life <= 0) {
        world.pickups.splice(i, 1);
        continue;
      }
    }
    let taken = false;
    for (const tank of world.tanks) {
      if (!tank.alive) continue;
      const r = HULLS[tank.loadout.hull].radius + (p.kind === "gold" ? 22 : 16);
      if ((tank.x - p.x) ** 2 + (tank.y - p.y) ** 2 <= r * r) {
        tank.crystals += p.value;
        tank.score += p.value;
        if (p.kind === "gold") grantCharge(world, tank);
        floatText(world, tank.x, tank.y - 36, `+${p.value}`, p.kind === "gold" ? "#e3924a" : "#5ee0c8");
        world.events.push({ kind: "pickup", id: tank.id });
        taken = true;
        break;
      }
    }
    if (taken) world.pickups.splice(i, 1);
  }
  const hasGold = world.pickups.some((p) => p.kind === "gold");
  if (!hasGold) {
    world.goldTimer -= dt;
    if (world.goldTimer <= 0) {
      world.goldTimer = 16;
      const spot = GOLD_SPOTS[Math.floor(world.rng() * GOLD_SPOTS.length)]!;
      world.pickups.push({ x: spot.x, y: spot.y, kind: "gold", life: 999, value: 40 });
    }
  }
}

function stepTankStatus(world: World, tank: Tank, dt: number) {
  tank.reload = Math.max(0, tank.reload - dt);
  tank.flash = Math.max(0, tank.flash - dt);
  tank.hurt = Math.max(0, tank.hurt - dt);
  tank.overdrive = Math.max(0, tank.overdrive - dt);
  tank.invuln = Math.max(0, tank.invuln - dt);
  tank.supplyCd = Math.max(0, tank.supplyCd - dt);
  if (!tank.alive) {
    tank.respawn -= dt;
    if (tank.respawn <= 0 && !world.over) {
      const spot = farthestSpawn(world, tank);
      tank.x = spot.x;
      tank.y = spot.y;
      tank.lastX = spot.x;
      tank.lastY = spot.y;
      tank.hp = HULLS[tank.loadout.hull].hp;
      tank.alive = true;
      tank.speed = 0;
  tank.yawRate = 0;
      tank.invuln = 1.45;
      tank.reload = 0.35;
      tank.shield = 0;
    }
  }
}

const IDLE: PlayerInput = { throttle: 0, steer: 0, aimX: 0, aimY: 0, fire: false, supply: null };

export function stepWorld(world: World, input: PlayerInput, dt: number) {
  if (world.over) return;
  world.events.length = 0;
  world.t += dt;
  world.timeLeft = Math.max(0, world.timeLeft - dt);
  world.trauma = Math.max(0, world.trauma - dt * 1.55);
  if (world.timeLeft <= 0) world.over = true;

  for (const tank of world.tanks) {
    stepTankStatus(world, tank, dt);
    if (!tank.alive) continue;
    if (!tank.bot) drive(world, tank, input, dt);
    else if (world.ai) drive(world, tank, thinkBot(world, tank, dt), dt);
    else drive(world, tank, { ...IDLE, aimX: tank.x, aimY: tank.y - 10 }, dt);
  }
  stepBullets(world, dt);
  stepPickups(world, dt);

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i]!;
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i]!;
    f.life -= dt;
    f.y -= 28 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
  for (const f of world.feed) f.life -= dt;
  world.feed = world.feed.filter((f) => f.life > 0);
}

export type Standing = { id: number; name: string; kills: number; deaths: number; score: number; you: boolean };

export function standings(world: World): Standing[] {
  return [...world.tanks]
    .sort((a, b) => b.kills - a.kills || b.score - a.score || a.deaths - b.deaths)
    .map((t) => ({
      id: t.id,
      name: t.name,
      kills: t.kills,
      deaths: t.deaths,
      score: t.score,
      you: t.id === 0,
    }));
}
