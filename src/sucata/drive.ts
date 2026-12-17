import balance from "./balance/tatu.json" with { type: "json" };

export type Box = { x: number; z: number; hx: number; hz: number };

/** Axis-aligned covers that match the scrap piles in the yard. */
export const OBSTACLES: Box[] = [
  { x: -7.2, z: 2.5, hx: 1.6, hz: 1.35 },
  { x: 7.05, z: -2.55, hx: 1.15, hz: 1.05 },
  { x: 3.8, z: 6.05, hx: 1.35, hz: 0.9 },
  { x: -1.2, z: -6.7, hx: 1.7, hz: 1.05 },
  { x: 8.4, z: 3.1, hx: 0.95, hz: 0.55 },
  { x: -4.5, z: -2.2, hx: 0.8, hz: 0.8 },
];

export const ARENA = 21;

export type Rig = { x: number; z: number; yaw: number; speed: number };

export function createRig(): Rig {
  return { x: 0, z: 7.2, yaw: 0, speed: 0 };
}

export function groundY(x: number, z: number) {
  const ripple = Math.sin(x * 0.22) * Math.cos(z * 0.18) * 0.28;
  const swell = Math.sin(x * 0.06 + z * 0.05) * 0.7;
  const rim = Math.min(1, Math.max(0, (Math.hypot(x, z) - 16) / 18));
  return ripple + swell * (0.25 + rim);
}

/** yaw 0 faces world −Z. +yaw turns the nose left under a chase camera. */
export function heading(yaw: number) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

function collide(rig: Rig, radius: number) {
  for (const box of OBSTACLES) {
    const minX = box.x - box.hx;
    const maxX = box.x + box.hx;
    const minZ = box.z - box.hz;
    const maxZ = box.z + box.hz;
    const cx = Math.min(maxX, Math.max(minX, rig.x));
    const cz = Math.min(maxZ, Math.max(minZ, rig.z));
    let dx = rig.x - cx;
    let dz = rig.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 > radius * radius) continue;
    if (d2 < 1e-8) {
      const px = Math.min(rig.x - minX, maxX - rig.x);
      const pz = Math.min(rig.z - minZ, maxZ - rig.z);
      if (px < pz) rig.x += (rig.x < box.x ? -1 : 1) * (px + radius);
      else rig.z += (rig.z < box.z ? -1 : 1) * (pz + radius);
    } else {
      const d = Math.sqrt(d2);
      const push = radius - d;
      rig.x += (dx / d) * push;
      rig.z += (dz / d) * push;
    }
    rig.speed *= 0.55;
  }
  const dist = Math.hypot(rig.x, rig.z);
  const limit = ARENA - radius;
  if (dist > limit && dist > 0) {
    rig.x *= limit / dist;
    rig.z *= limit / dist;
    rig.speed *= 0.45;
  }
}

/** steer +1 is player-left (A). throttle +1 is forward. */
export function stepRig(rig: Rig, throttle: number, steer: number, dt: number) {
  const t = balance.tatu;
  const reverse = rig.speed >= 0 ? 1 : -1;
  const turnFactor = 0.45 + 0.55 * Math.min(1, Math.abs(rig.speed) / t.maxSpeed);
  rig.yaw += steer * t.turnRate * turnFactor * reverse * dt;

  const target = throttle > 0 ? t.maxSpeed : throttle < 0 ? -t.reverseSpeed : 0;
  const pushing = throttle !== 0 && (rig.speed === 0 || Math.sign(throttle) === Math.sign(rig.speed));
  const rate = throttle === 0 ? t.drag : pushing ? t.accel : t.brake;
  const diff = target - rig.speed;
  rig.speed += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);

  const face = heading(rig.yaw);
  rig.x += face.x * rig.speed * dt;
  rig.z += face.z * rig.speed * dt;
  collide(rig, t.radius);
}
