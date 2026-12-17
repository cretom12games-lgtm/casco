import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWorld, stepWorld, wrapAngle, type PlayerInput } from "./sim.ts";
import type { Loadout } from "./types.ts";

const gear: Loadout = { hull: "lince", turret: "agulha", paint: "cobre" };
const idle = (over: Partial<PlayerInput> = {}): PlayerInput => ({
  throttle: 0,
  steer: 0,
  aimX: 800,
  aimY: 700,
  fire: false,
  supply: null,
  ...over,
});

function yawDelta(a: number, b: number) {
  return wrapAngle(b - a);
}

describe("casco controls and combat", () => {
  it("W builds forward speed", () => {
    const world = createWorld(gear, 3, { ai: false });
    for (let i = 0; i < 40; i++) stepWorld(world, idle({ throttle: 1 }), 1 / 60);
    assert.ok(world.tanks[0]!.speed > 40, `speed ${world.tanks[0]!.speed}`);
  });

  it("A increases yaw and D decreases it", () => {
    const world = createWorld(gear, 5, { ai: false });
    const tank = world.tanks[0]!;
    tank.x = 800;
    tank.y = 800;
    tank.speed = 180;
    const y0 = tank.yaw;
    for (let i = 0; i < 20; i++) stepWorld(world, idle({ throttle: 1, steer: 1, aimX: 800, aimY: 700 }), 1 / 60);
    const afterA = yawDelta(y0, world.tanks[0]!.yaw);
    assert.ok(afterA > 0.05, `A yaw ${afterA}`);

    const y1 = world.tanks[0]!.yaw;
    for (let i = 0; i < 20; i++) stepWorld(world, idle({ throttle: 1, steer: -1, aimX: 800, aimY: 700 }), 1 / 60);
    const afterD = yawDelta(y1, world.tanks[0]!.yaw);
    assert.ok(afterD < -0.05, `D yaw ${afterD}`);
  });

  it("keeps D to the right while reversing", () => {
    const world = createWorld(gear, 7, { ai: false });
    const tank = world.tanks[0]!;
    tank.x = 800;
    tank.y = 800;
    tank.speed = -160;
    const y0 = tank.yaw;
    for (let i = 0; i < 30; i++) stepWorld(world, idle({ throttle: -1, steer: -1, aimX: 800, aimY: 700 }), 1 / 60);
    const afterD = yawDelta(y0, world.tanks[0]!.yaw);
    assert.ok(afterD < -0.05, `reverse D yaw ${afterD}`);
    const y1 = world.tanks[0]!.yaw;
    for (let i = 0; i < 30; i++) stepWorld(world, idle({ throttle: -1, steer: 1, aimX: 800, aimY: 700 }), 1 / 60);
    const afterA = yawDelta(y1, world.tanks[0]!.yaw);
    assert.ok(afterA > 0.05, `reverse A yaw ${afterA}`);
  });

  it("does not drive through the north wall", () => {
    const world = createWorld(gear, 1, { ai: false });
    const tank = world.tanks[0]!;
    tank.x = 500;
    tank.y = 90;
    tank.yaw = 0;
    tank.speed = 260;
    for (let i = 0; i < 90; i++) stepWorld(world, idle({ throttle: 1, aimX: 500, aimY: 0 }), 1 / 60);
    assert.ok(world.tanks[0]!.y > 60, `y ${world.tanks[0]!.y}`);
  });

  it("agulha hurts a tank sitting in front of the barrel", () => {
    const world = createWorld(gear, 9, { ai: false });
    const player = world.tanks[0]!;
    const bot = world.tanks[1]!;
    player.x = 800;
    player.y = 800;
    player.yaw = 0;
    player.aim = 0;
    player.reload = 0;
    player.invuln = 0;
    bot.x = 800;
    bot.y = 720;
    bot.invuln = 0;
    bot.alive = true;
    const hp0 = bot.hp;
    stepWorld(world, idle({ aimX: 800, aimY: 720, fire: true }), 1 / 60);
    for (let i = 0; i < 20; i++) stepWorld(world, idle({ aimX: 800, aimY: 720 }), 1 / 60);
    assert.ok(world.tanks[1]!.hp < hp0, `hp ${world.tanks[1]!.hp} from ${hp0}`);
  });

  it("solda heals once per press", () => {
    const world = createWorld(gear, 2, { ai: false });
    const player = world.tanks[0]!;
    player.hp = 200;
    player.invuln = 0;
    const before = player.supplies.solda;
    stepWorld(world, idle({ supply: "solda" }), 1 / 60);
    const healed = world.tanks[0]!.hp;
    assert.ok(healed > 200, `hp ${healed}`);
    assert.equal(world.tanks[0]!.supplies.solda, before - 1);
    stepWorld(world, idle({ supply: "solda" }), 1 / 60);
    assert.equal(world.tanks[0]!.supplies.solda, before - 1);
  });
});
