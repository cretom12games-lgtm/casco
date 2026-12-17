import assert from "node:assert/strict";
import { createRig, stepRig } from "./drive.ts";

const rig = createRig();
for (let i = 0; i < 50; i++) stepRig(rig, 1, 0, 1 / 60);
assert.ok(rig.speed > 1, `W should move forward, speed ${rig.speed}`);
assert.ok(rig.z < 7.2, "forward is −Z");

const yawA = rig.yaw;
for (let i = 0; i < 30; i++) stepRig(rig, 1, 1, 1 / 60);
assert.ok(rig.yaw > yawA + 0.05, `steer +1 (A) must increase yaw, delta ${rig.yaw - yawA}`);

const yawD = rig.yaw;
for (let i = 0; i < 30; i++) stepRig(rig, 1, -1, 1 / 60);
assert.ok(rig.yaw < yawD - 0.05, `steer −1 (D) must decrease yaw, delta ${rig.yaw - yawD}`);

rig.x = -7.2;
rig.z = 2.5;
rig.speed = 6;
stepRig(rig, 1, 0, 1 / 60);
assert.ok(Math.hypot(rig.x + 7.2, rig.z - 2.5) > 1, "hull must leave the crate");

console.log("tatu drive ok");
