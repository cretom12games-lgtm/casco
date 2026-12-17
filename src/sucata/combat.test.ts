import assert from "node:assert/strict";
import { aimYaw, createWorld, launch, stepCombat, stepDisc } from "./combat.ts";

const facing = aimYaw(0, 0, 0, -4);
assert.ok(Math.abs(facing) < 0.01, "aim along −Z is yaw 0");
const left = aimYaw(0, 0, -4, 0);
assert.ok(left > 1, "aim toward −X is +yaw");

const world = createWorld();
const boxZ = 2.5;
const disc = world.discs[0];
disc.alive = true;
disc.owner = 99;
disc.x = -4.2;
disc.z = boxZ;
disc.vx = -16;
disc.vz = 0;
disc.bounces = 0;
disc.life = 2;
disc.traveled = 3;
for (let i = 0; i < 20; i++) stepDisc(world, disc, 1 / 60);
assert.equal(disc.alive, true);
assert.equal(disc.bounces, 1, "first wall bounce");
assert.ok(disc.vx > 0, "disc comes back");

disc.bounces = 1;
disc.x = -4.2;
disc.z = boxZ;
disc.vx = -16;
disc.vz = 0;
for (let i = 0; i < 20; i++) stepDisc(world, disc, 1 / 60);
assert.equal(disc.alive, false, "second wall destroys the disc");

const bot = world.bots[0];
const hit = world.discs[1];
hit.alive = true;
hit.owner = world.player.id;
hit.x = bot.x;
hit.z = bot.z;
hit.vx = 0;
hit.vz = 0;
hit.bounces = 1;
hit.life = 2;
hit.traveled = 4;
const before = bot.hp;
stepDisc(world, hit, 1 / 60);
assert.ok(bot.hp < before, "disc deals damage");
assert.equal(hit.alive, false);

bot.hp = 10;
const kill = world.discs[2];
kill.alive = true;
kill.owner = world.player.id;
kill.x = bot.x;
kill.z = bot.z;
kill.vx = 0;
kill.vz = 0;
kill.bounces = 1;
kill.life = 2;
kill.traveled = 4;
stepDisc(world, kill, 1 / 60);
assert.equal(bot.alive, false, "lethal hit knocks it down");
stepCombat(world, 2.5, false);
assert.equal(bot.alive, true, "respawn");
assert.equal(bot.hp, bot.max);

world.player.grace = 0;
world.player.cool = 0;
world.player.aim = 0;
launch(world, world.player);
assert.ok(world.discs.some((item) => item.alive && item.owner === 0));
assert.ok(world.player.cool < 1, "player reload stays short");

const camp = createWorld();
camp.player.grace = 0;
camp.player.x = -14;
camp.player.z = -6;
camp.bots[0].cool = 0;
stepCombat(camp, 1 / 60, false);
assert.ok(camp.bots[0].cool > 1, "scrap turret reloads slower than the Tatu");

console.log("gear ok");
