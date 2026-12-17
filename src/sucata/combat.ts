import gear from "./balance/combat.json" with { type: "json" };
import tatu from "./balance/tatu.json" with { type: "json" };
import { ARENA, OBSTACLES, heading, type Rig } from "./drive.ts";

export type Kind = "you" | "scrap";

export type Fighter = Rig & {
  id: number;
  kind: Kind;
  aim: number;
  hp: number;
  max: number;
  alive: boolean;
  down: number;
  grace: number;
  cool: number;
  homeX: number;
  homeZ: number;
};

export type Disc = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  bounces: number;
  life: number;
  traveled: number;
  owner: number;
  alive: boolean;
};

export type World = {
  player: Fighter;
  bots: Fighter[];
  discs: Disc[];
  aimX: number;
  aimZ: number;
};

const POOL = 24;

function make(kind: Kind, id: number, x: number, z: number, max: number): Fighter {
  return {
    id,
    kind,
    x,
    z,
    yaw: 0,
    speed: 0,
    aim: 0,
    hp: max,
    max,
    alive: true,
    down: 0,
    grace: kind === "you" ? gear.vita.grace : 0,
    cool: 0.2,
    homeX: x,
    homeZ: z,
  };
}

export function createWorld(): World {
  const discs: Disc[] = [];
  for (let i = 0; i < POOL; i++) {
    discs.push({ x: 0, z: 0, vx: 0, vz: 0, bounces: 0, life: 0, traveled: 0, owner: -1, alive: false });
  }
  const player = make("you", 0, 0, 7.2, gear.vita.player);
  return {
    player,
    bots: [make("scrap", 1, -14, -10, gear.vita.bot), make("scrap", 2, 16, -8, gear.vita.bot)],
    discs,
    aimX: 0,
    aimZ: 4,
  };
}

export function fighters(world: World): Fighter[] {
  return [world.player, ...world.bots];
}

export function aimYaw(fromX: number, fromZ: number, toX: number, toZ: number) {
  return Math.atan2(-(toX - fromX), -(toZ - fromZ));
}

function revive(f: Fighter) {
  f.x = f.homeX;
  f.z = f.homeZ;
  f.yaw = 0;
  f.aim = 0;
  f.speed = 0;
  f.hp = f.max;
  f.alive = true;
  f.down = 0;
  f.grace = gear.vita.grace;
  f.cool = 0.35;
}

function hurt(f: Fighter, amount: number) {
  if (!f.alive || f.grace > 0) return;
  f.hp = Math.max(0, f.hp - amount);
  if (f.hp <= 0) {
    f.alive = false;
    f.speed = 0;
    f.down = gear.vita.respawn;
  }
}

export function launch(world: World, owner: Fighter) {
  const slot = world.discs.find((disc) => !disc.alive);
  if (!slot) return;
  const face = heading(owner.aim);
  const nose = owner.kind === "you" ? 1.55 : 1.15;
  slot.alive = true;
  slot.owner = owner.id;
  slot.x = owner.x + face.x * nose;
  slot.z = owner.z + face.z * nose;
  slot.vx = face.x * gear.gear.speed;
  slot.vz = face.z * gear.gear.speed;
  slot.bounces = 0;
  slot.life = gear.gear.life;
  slot.traveled = 0;
  owner.cool = owner.kind === "scrap" ? gear.bots.reload : gear.gear.reload;
}

function reflect(disc: Disc, nx: number, nz: number) {
  const dot = disc.vx * nx + disc.vz * nz;
  disc.vx -= 2 * dot * nx;
  disc.vz -= 2 * dot * nz;
}

function bounceOrDie(disc: Disc, nx: number, nz: number) {
  if (disc.bounces >= gear.gear.bounces) {
    disc.alive = false;
    return;
  }
  reflect(disc, nx, nz);
  disc.bounces += 1;
}

/** One integration of a disc: flight, a single wall bounce, then damage. */
export function stepDisc(world: World, disc: Disc, dt: number) {
  if (!disc.alive) return;
  disc.x += disc.vx * dt;
  disc.z += disc.vz * dt;
  disc.life -= dt;
  disc.traveled += gear.gear.speed * dt;
  if (disc.life <= 0) {
    disc.alive = false;
    return;
  }

  const radius = gear.gear.radius;
  const dist = Math.hypot(disc.x, disc.z);
  if (dist + radius > ARENA && dist > 0) {
    const nx = disc.x / dist;
    const nz = disc.z / dist;
    if (disc.vx * nx + disc.vz * nz > 0) bounceOrDie(disc, nx, nz);
    const limit = ARENA - radius - 0.05;
    disc.x = nx * limit;
    disc.z = nz * limit;
    if (!disc.alive) return;
  }

  for (const box of OBSTACLES) {
    const minX = box.x - box.hx;
    const maxX = box.x + box.hx;
    const minZ = box.z - box.hz;
    const maxZ = box.z + box.hz;
    const cx = Math.min(maxX, Math.max(minX, disc.x));
    const cz = Math.min(maxZ, Math.max(minZ, disc.z));
    let dx = disc.x - cx;
    let dz = disc.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 > radius * radius) continue;
    let nx: number;
    let nz: number;
    if (d2 < 1e-8) {
      const left = disc.x - minX;
      const right = maxX - disc.x;
      const near = disc.z - minZ;
      const far = maxZ - disc.z;
      const face = Math.min(left, right, near, far);
      if (face === left) {
        nx = -1;
        nz = 0;
      } else if (face === right) {
        nx = 1;
        nz = 0;
      } else if (face === near) {
        nx = 0;
        nz = -1;
      } else {
        nx = 0;
        nz = 1;
      }
    } else {
      const d = Math.sqrt(d2);
      nx = dx / d;
      nz = dz / d;
    }
    if (disc.vx * nx + disc.vz * nz < 0) bounceOrDie(disc, nx, nz);
    disc.x += nx * (radius + 0.06);
    disc.z += nz * (radius + 0.06);
    break;
  }
  if (!disc.alive) return;

  for (const fighter of fighters(world)) {
    if (!fighter.alive || fighter.grace > 0) continue;
    if (fighter.id === disc.owner && disc.bounces === 0 && disc.traveled < 1.7) continue;
    const body = fighter.kind === "you" ? tatu.tatu.radius : 0.85;
    if (Math.hypot(fighter.x - disc.x, fighter.z - disc.z) <= body + radius) {
      hurt(fighter, gear.gear.damage);
      disc.alive = false;
      return;
    }
  }
}

function tickDown(f: Fighter, dt: number) {
  if (f.cool > 0) f.cool -= dt;
  if (f.grace > 0) f.grace -= dt;
  if (!f.alive) {
    f.down -= dt;
    if (f.down <= 0) revive(f);
  }
}

export function stepCombat(world: World, dt: number, fireHeld: boolean) {
  tickDown(world.player, dt);
  if (world.player.alive && fireHeld && world.player.cool <= 0) launch(world, world.player);

  for (const bot of world.bots) {
    tickDown(bot, dt);
    if (!bot.alive || !world.player.alive || world.player.grace > 0) continue;
    const dx = world.player.x - bot.x;
    const dz = world.player.z - bot.z;
    bot.aim = aimYaw(bot.x, bot.z, world.player.x, world.player.z);
    bot.yaw = bot.aim;
    if (Math.hypot(dx, dz) < gear.bots.range && bot.cool <= 0) launch(world, bot);
  }

  for (const disc of world.discs) stepDisc(world, disc, dt);
  writeHud(world);
}

export type Hud = { hp: number; max: number; alive: boolean; down: boolean };

let hud: Hud = { hp: gear.vita.player, max: gear.vita.player, alive: true, down: false };
const subs = new Set<() => void>();

export function readHud() {
  return hud;
}

export function subscribeHud(fn: () => void) {
  subs.add(fn);
  return () => subs.delete(fn);
}

function writeHud(world: World) {
  const next: Hud = {
    hp: world.player.hp,
    max: world.player.max,
    alive: world.player.alive,
    down: !world.player.alive,
  };
  if (next.hp === hud.hp && next.max === hud.max && next.alive === hud.alive && next.down === hud.down) return;
  hud = next;
  for (const fn of subs) fn();
}
