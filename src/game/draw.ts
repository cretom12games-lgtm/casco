import { ARENA, DECALS, WALLS } from "./arena.ts";
import { HULLS, PAINTS, TURRETS } from "./catalog.ts";
import type { Loadout } from "./types.ts";
import { heading, type World } from "./sim.ts";

export function drawTank(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  yaw: number,
  aim: number,
  loadout: Loadout,
  track: number,
  opts?: { flash?: number; alpha?: number; scale?: number; shield?: boolean },
) {
  const hull = HULLS[loadout.hull];
  const turret = TURRETS[loadout.turret];
  const paint = PAINTS[loadout.paint];
  const scale = opts?.scale ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = opts?.alpha ?? 1;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 8, hull.wid * 0.62, hull.len * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(-yaw);
  const len = hull.len;
  const wid = hull.wid;
  ctx.fillStyle = "#121418";
  ctx.fillRect(-wid / 2 - 5, -len / 2, 7, len);
  ctx.fillRect(wid / 2 - 2, -len / 2, 7, len);
  ctx.fillStyle = "rgba(239,231,216,0.28)";
  const shift = ((track * 0.08) % 7 + 7) % 7;
  for (let i = -len / 2; i < len / 2; i += 7) {
    ctx.fillRect(-wid / 2 - 5, i + shift, 7, 2);
    ctx.fillRect(wid / 2 - 2, i + shift, 7, 2);
  }
  ctx.fillStyle = paint.dark;
  ctx.beginPath();
  ctx.roundRect(-wid / 2, -len / 2, wid, len, 7);
  ctx.fill();
  ctx.fillStyle = paint.body;
  ctx.beginPath();
  ctx.roundRect(-wid / 2 + 3, -len / 2 + 5, wid - 6, len - 9, 5);
  ctx.fill();
  ctx.fillStyle = paint.trim;
  ctx.beginPath();
  ctx.moveTo(0, -len / 2 - hull.nose);
  ctx.lineTo(7, -len / 2 + 3);
  ctx.lineTo(-7, -len / 2 + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = paint.dark;
  ctx.beginPath();
  ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.rotate(-aim);
  ctx.fillStyle = "#101216";
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = paint.body;
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = paint.trim;
  const bw = turret.barrelW;
  const bl = turret.barrel;
  if (turret.barrels === 3) {
    for (const ox of [-6, 0, 6]) ctx.fillRect(ox - bw / 2, -bl, bw, bl - 6);
  } else {
    ctx.fillRect(-bw / 2, -bl, bw, bl - 4);
    if (turret.id === "trilho") {
      ctx.fillStyle = paint.glow;
      for (let s = 8; s < bl - 6; s += 8) ctx.fillRect(-bw, -s, bw * 2, 2);
    }
  }
  if ((opts?.flash ?? 0) > 0) {
    ctx.fillStyle = "#efe7d8";
    ctx.globalAlpha = (opts?.alpha ?? 1) * 0.9;
    ctx.beginPath();
    ctx.arc(0, -bl, turret.id === "estilhaco" ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (opts?.shield) {
    ctx.strokeStyle = "rgba(94,224,200,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, hull.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function roundWorld(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#16181d";
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.strokeStyle = "rgba(142,151,166,0.09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= ARENA.w; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA.h);
  }
  for (let y = 0; y <= ARENA.h; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.w, y);
  }
  ctx.stroke();
  for (const d of DECALS) {
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(227,146,74,0.35)";
  ctx.lineWidth = 8;
  ctx.strokeRect(70, 70, ARENA.w - 140, ARENA.h - 140);
  ctx.strokeStyle = "rgba(94,224,200,0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ARENA.w / 2, 120);
  ctx.lineTo(ARENA.w / 2, ARENA.h - 120);
  ctx.stroke();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  cam: { x: number; y: number },
  cssW: number,
  cssH: number,
  dpr: number,
  shakeOn: boolean,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = "#0c0d10";
  ctx.fillRect(0, 0, cssW, cssH);

  const viewW = cssW < 760 ? 720 : 1240;
  const viewH = viewW * (cssH / Math.max(1, cssW));
  const scale = cssW / viewW;
  const mag = shakeOn ? world.trauma * world.trauma : 0;
  const sx = Math.sin(world.t * 47) * 16 * mag;
  const sy = Math.cos(world.t * 39) * 12 * mag;

  ctx.save();
  ctx.translate(cssW / 2 + sx, cssH / 2 + sy);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);
  roundWorld(ctx);

  for (const c of world.crates) {
    if (c.hp <= 0) continue;
    ctx.fillStyle = "#2a3038";
    ctx.fillRect(c.x - c.s / 2, c.y - c.s / 2, c.s, c.s);
    ctx.strokeStyle = "#8e97a6";
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - c.s / 2 + 4, c.y - c.s / 2 + 4, c.s - 8, c.s - 8);
    ctx.beginPath();
    ctx.moveTo(c.x - 10, c.y - 10);
    ctx.lineTo(c.x + 10, c.y + 10);
    ctx.moveTo(c.x + 10, c.y - 10);
    ctx.lineTo(c.x - 10, c.y + 10);
    ctx.stroke();
  }

  for (const wall of WALLS) {
    ctx.fillStyle = "#2c313b";
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.fillStyle = "#454c5a";
    ctx.fillRect(wall.x, wall.y, wall.w, Math.min(6, wall.h));
    ctx.fillStyle = "#1a1d24";
    ctx.fillRect(wall.x, wall.y + wall.h - Math.min(5, wall.h), wall.w, Math.min(5, wall.h));
  }

  for (const p of world.pickups) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === "gold") {
      const pulse = 1 + Math.sin(world.t * 4) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "#e3924a";
      ctx.fillRect(-12, -12, 24, 24);
      ctx.strokeStyle = "#efe7d8";
      ctx.lineWidth = 2;
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.fillStyle = "#121418";
      ctx.font = "700 11px Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Au", 0, 1);
    } else {
      ctx.rotate(world.t * 2);
      ctx.fillStyle = "#5ee0c8";
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  for (const b of world.bullets) {
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = b.r;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const tank of world.tanks) {
    if (!tank.alive) continue;
    const blink = tank.invuln > 0 && Math.floor(world.t * 12) % 2 === 0;
    drawTank(ctx, tank.x, tank.y, tank.yaw, tank.aim, tank.loadout, tank.track, {
      flash: tank.flash,
      alpha: blink ? 0.45 : 1,
      shield: tank.shield > 0,
    });
    if (tank.hurt > 0) {
      ctx.fillStyle = `rgba(255,255,255,${tank.hurt * 3})`;
      ctx.beginPath();
      ctx.arc(tank.x, tank.y, HULLS[tank.loadout.hull].radius, 0, Math.PI * 2);
      ctx.fill();
    }
    const r = HULLS[tank.loadout.hull].radius;
    const pct = Math.max(0, tank.hp / HULLS[tank.loadout.hull].hp);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(tank.x - 18, tank.y - r - 16, 36, 4);
    ctx.fillStyle = tank.id === 0 ? "#5ee0c8" : pct > 0.35 ? "#e3924a" : "#e15a3a";
    ctx.fillRect(tank.x - 18, tank.y - r - 16, 36 * pct, 4);
    if (tank.id !== 0) {
      ctx.fillStyle = "#efe7d8";
      ctx.font = "600 11px Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(tank.name, tank.x, tank.y - r - 18);
    } else {
      const dir = heading(tank.yaw);
      ctx.fillStyle = "#5ee0c8";
      ctx.beginPath();
      ctx.moveTo(tank.x + dir.x * (r + 16), tank.y + dir.y * (r + 16));
      ctx.lineTo(tank.x + dir.x * (r + 8) - dir.y * 5, tank.y + dir.y * (r + 8) + dir.x * 5);
      ctx.lineTo(tank.x + dir.x * (r + 8) + dir.y * 5, tank.y + dir.y * (r + 8) - dir.x * 5);
      ctx.fill();
    }
  }

  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color;
    ctx.font = "700 14px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  const mw = 168;
  const mh = 118;
  const ox = cssW - mw - 14;
  const oy = 14;
  ctx.fillStyle = "rgba(18,20,24,0.82)";
  ctx.fillRect(ox, oy, mw, mh);
  ctx.strokeStyle = "#343842";
  ctx.strokeRect(ox + 0.5, oy + 0.5, mw - 1, mh - 1);
  const sxm = mw / ARENA.w;
  const sym = mh / ARENA.h;
  ctx.fillStyle = "#454c5a";
  for (const wall of WALLS) {
    ctx.fillRect(ox + wall.x * sxm, oy + wall.y * sym, Math.max(1, wall.w * sxm), Math.max(1, wall.h * sym));
  }
  for (const p of world.pickups) {
    if (p.kind !== "gold") continue;
    ctx.fillStyle = "#e3924a";
    ctx.fillRect(ox + p.x * sxm - 2, oy + p.y * sym - 2, 4, 4);
  }
  for (const tank of world.tanks) {
    if (!tank.alive) continue;
    ctx.fillStyle = tank.id === 0 ? "#5ee0c8" : "#efe7d8";
    ctx.beginPath();
    ctx.arc(ox + tank.x * sxm, oy + tank.y * sym, tank.id === 0 ? 3.2 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function worldPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  cam: { x: number; y: number },
): { x: number; y: number } {
  const cssW = rect.width;
  const cssH = rect.height;
  const viewW = cssW < 760 ? 720 : 1240;
  const viewH = viewW * (cssH / Math.max(1, cssW));
  const nx = (clientX - rect.left) / cssW;
  const ny = (clientY - rect.top) / cssH;
  return { x: cam.x - viewW / 2 + nx * viewW, y: cam.y - viewH / 2 + ny * viewH };
}

