import { useEffect, useRef, useState } from "react";
import { audio } from "./audio.ts";
import type { Binds } from "./binds.ts";
import { HULLS, TURRETS } from "./catalog.ts";
import { createWorld, heading, sayLine, scrapSelf, standings, stepWorld, wrapAngle, type PlayerInput, type World } from "./sim.ts";
import type { Loadout, SupplyId } from "./types.ts";

export type HudSnap = {
  hp: number;
  maxHp: number;
  ready: number;
  kills: number;
  deaths: number;
  score: number;
  crystals: number;
  timeLeft: number;
  place: number;
  alive: boolean;
  respawn: number;
  overdrive: number;
  shield: number;
  hull: string;
  turret: string;
  supplies: { id: SupplyId; n: number }[];
  feed: { id: number; text: string }[];
};

export type MatchResult = {
  place: number;
  kills: number;
  deaths: number;
  score: number;
  crystals: number;
  rows: { name: string; kills: number; deaths: number; score: number; you: boolean }[];
};

export type JoyState = {
  on: boolean;
  throttle: number;
  steer: number;
  aimOn: boolean;
  ax: number;
  ay: number;
};

export type BattleSession = {
  world: World;
  pointer: { x: number; y: number; dx: number; down: boolean; seen: boolean };
  aimPoint: { x: number; y: number };
  aimStick: () => boolean;
  step: (dt: number, aim: { x: number; y: number } | null) => void;
};

function readSnap(world: World): HudSnap {
  const you = world.tanks[0]!;
  const table = standings(world);
  const place = Math.max(1, table.findIndex((t) => t.you) + 1);
  const spec = TURRETS[you.loadout.turret];
  return {
    hp: Math.max(0, you.hp),
    maxHp: HULLS[you.loadout.hull].hp,
    ready: spec.reload <= 0 ? 1 : 1 - you.reload / spec.reload,
    kills: you.kills,
    deaths: you.deaths,
    score: you.score,
    crystals: you.crystals,
    timeLeft: world.timeLeft,
    place,
    alive: you.alive,
    respawn: Math.max(0, you.respawn),
    overdrive: you.overdrive,
    shield: you.shield,
    hull: HULLS[you.loadout.hull].name,
    turret: TURRETS[you.loadout.turret].name,
    supplies: [
      { id: "solda", n: you.supplies.solda },
      { id: "sobrecarga", n: you.supplies.sobrecarga },
      { id: "egide", n: you.supplies.egide },
    ],
    feed: world.feed.map((f) => ({ id: f.id, text: f.text })),
  };
}

function summarize(world: World): MatchResult {
  const rows = standings(world);
  const you = rows.find((r) => r.you) ?? rows[0]!;
  const tank = world.tanks[0]!;
  return {
    place: Math.max(1, rows.findIndex((r) => r.you) + 1),
    kills: you.kills,
    deaths: you.deaths,
    score: you.score,
    crystals: tank.crystals,
    rows,
  };
}

function playEvents(world: World) {
  for (const ev of world.events) {
    if (ev.kind === "shoot" && ev.id === 0) audio.shoot(ev.turret);
    else if (ev.kind === "hit" && (ev.id === 0 || ev.by === 0)) audio.hit();
    else if (ev.kind === "boom" && (ev.id === 0 || ev.by === 0)) audio.boom();
    else if (ev.kind === "pickup" && ev.id === 0) audio.pickup();
    else if (ev.kind === "heal" && ev.id === 0) audio.heal();
  }
}

export function useBattle(
  loadout: Loadout,
  onEnd: (result: MatchResult) => void,
  volume: number,
  sensitivity: number,
  binds: Binds,
  onBinds: (next: Binds) => void,
) {
  const sessionRef = useRef<BattleSession | null>(null);
  const joy = useRef<JoyState>({ on: false, throttle: 0, steer: 0, aimOn: false, ax: 0, ay: 0 });
  const [snap, setSnap] = useState<HudSnap | null>(null);
  const [paused, setPaused] = useState(false);
  const [board, setBoard] = useState(false);
  const [radio, setRadio] = useState(false);
  const pausedRef = useRef(false);
  const radioRef = useRef(false);
  const bindsRef = useRef(binds);
  const onBindsRef = useRef(onBinds);
  const onEndRef = useRef(onEnd);
  const volumeRef = useRef(volume);
  const sensitivityRef = useRef(sensitivity);
  const supplyQueue = useRef<SupplyId | null>(null);
  bindsRef.current = binds;
  onBindsRef.current = onBinds;
  onEndRef.current = onEnd;
  volumeRef.current = volume;
  sensitivityRef.current = sensitivity;
  pausedRef.current = paused;

  useEffect(() => {
    const world = createWorld(loadout, (Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const you = world.tanks[0]!;
    const keys = new Set<string>();
    let injected: Set<string> | null = null;
    const pointer = { x: 0, y: 0, dx: 0, down: false, seen: false };
    const aimPoint = { x: you.x, y: you.y - 120 };
    let lookYaw = you.aim;
    let mouseWas = binds.mouseAim;
    let acc = 0;
    let hudAcc = 0;
    let ended = false;
    let centerOnce = false;

    const held = () => injected ?? keys;
    const openRadio = () => {
      radioRef.current = true;
      keys.clear();
      setRadio(true);
    };
    const closeRadio = () => {
      radioRef.current = false;
      setRadio(false);
    };

    const step = (dt: number, aim: { x: number; y: number } | null) => {
      audio.setVolume(volumeRef.current);
      const player = world.tanks[0]!;
      const down = held();
      const map = bindsRef.current;
      let throttle = 0;
      let steer = 0;
      if (down.has(map.forward) || down.has("ArrowUp")) throttle += 1;
      if (down.has(map.back) || down.has("ArrowDown")) throttle -= 1;
      if (down.has(map.left) || down.has("ArrowLeft")) steer += 1;
      if (down.has(map.right) || down.has("ArrowRight")) steer -= 1;
      if (joy.current.on) {
        throttle = joy.current.throttle;
        steer = joy.current.steer;
      }
      const keyboardTurret = !map.mouseAim && !joy.current.aimOn;
      let aimYaw = player.aim;
      if (!keyboardTurret) centerOnce = false;
      if (map.mouseAim && !mouseWas) lookYaw = player.aim;
      mouseWas = map.mouseAim;
      if (keyboardTurret && centerOnce) {
        centerOnce = false;
        pointer.seen = false;
        pointer.down = false;
        player.aim = player.yaw;
        aimYaw = player.yaw;
      } else if (keyboardTurret) {
        const dir = (down.has(map.turretLeft) ? 1 : 0) + (down.has(map.turretRight) ? -1 : 0);
        if (dir !== 0) aimYaw = wrapAngle(player.aim + dir * 0.5);
      }
      let aimX = player.x;
      let aimY = player.y - 120;
      if (joy.current.aimOn) {
        pointer.dx = 0;
        aimX = player.x + joy.current.ax * 460;
        aimY = player.y + joy.current.ay * 460;
      } else if (map.mouseAim) {
        const dx = pointer.dx;
        pointer.dx = 0;
        if (!pausedRef.current && dx !== 0) {
          lookYaw = wrapAngle(lookYaw - dx * (sensitivityRef.current / 100) * 0.0055);
        }
        const look = heading(lookYaw);
        aimX = player.x + look.x * 480;
        aimY = player.y + look.y * 480;
      } else {
        pointer.dx = 0;
        const look = heading(aimYaw);
        aimX = player.x + look.x * 360;
        aimY = player.y + look.y * 360;
      }
      aimPoint.x = aimX;
      aimPoint.y = aimY;
      const supply = supplyQueue.current;
      supplyQueue.current = null;
      const input: PlayerInput = {
        throttle: Math.max(-1, Math.min(1, throttle)),
        steer: Math.max(-1, Math.min(1, steer)),
        aimX,
        aimY,
        fire: down.has(map.fire) || (map.mouseAim && pointer.down) || joy.current.aimOn,
        supply,
      };

      if (!pausedRef.current && !world.over) {
        if (world.freeze > 0) world.freeze = Math.max(0, world.freeze - dt);
        else {
          acc += dt;
          const stepDt = 1 / 60;
          let n = 0;
          let current = input;
          while (acc >= stepDt && n < 5 && !world.over) {
            stepWorld(world, current, stepDt);
            playEvents(world);
            current = { ...current, supply: null };
            acc -= stepDt;
            n += 1;
          }
        }
      }

      hudAcc += dt;
      if (hudAcc > 0.1) {
        hudAcc = 0;
        setSnap(readSnap(world));
      }
      if (world.over && !ended) {
        ended = true;
        setSnap(readSnap(world));
        onEndRef.current(summarize(world));
      }
    };

    const session: BattleSession = {
      world,
      pointer,
      aimPoint,
      aimStick: () => joy.current.aimOn,
      step,
    };
    sessionRef.current = session;
    setSnap(readSnap(world));

    const read = () => {
      const tank = world.tanks[0];
      return {
        yaw: tank?.yaw ?? 0,
        aim: tank?.aim ?? 0,
        speed: tank?.speed ?? 0,
        alive: Boolean(tank?.alive),
        hp: tank?.hp ?? 0,
        shield: tank?.shield ?? 0,
        overdrive: tank?.overdrive ?? 0,
        solda: tank?.supplies.solda ?? 0,
        egide: tank?.supplies.egide ?? 0,
        sobrecarga: tank?.supplies.sobrecarga ?? 0,
        bullets: world.bullets.length,
        reload: tank?.reload ?? 0,
        feed: world.feed.map((item) => item.text),
      };
    };
    const probe = {
      getYaw: () => world.tanks[0]?.yaw ?? 0,
      getSpeed: () => world.tanks[0]?.speed ?? 0,
      setKeys: (codes: string[]) => {
        injected = new Set(codes);
      },
      getState: read,
      tick: (dt = 1 / 60, aim: { x: number; y: number } | null = null) => {
        step(dt, aim);
        return read();
      },
      setPointer: (seen: boolean) => {
        pointer.seen = seen;
        if (!seen) pointer.down = false;
      },
    };
    window.__controlsTest = probe;

    const onKeyDown = (e: KeyboardEvent) => {
      const map = bindsRef.current;
      if (radioRef.current) {
        if (e.code === "Escape") {
          e.preventDefault();
          closeRadio();
        }
        return;
      }
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (e.code === "Escape") {
        setPaused((p) => !p);
        return;
      }
      if (e.code === map.score) {
        e.preventDefault();
        setBoard(true);
        return;
      }
      if (e.code === map.radio) {
        e.preventDefault();
        openRadio();
        return;
      }
      if (e.code === map.scrap) {
        e.preventDefault();
        if (!e.repeat && !pausedRef.current) scrapSelf(world);
        return;
      }
      if (e.code === map.mouse) {
        e.preventDefault();
        if (!e.repeat) {
          const next = !bindsRef.current.mouseAim;
          if (!next) {
            pointer.seen = false;
            pointer.down = false;
          }
          onBindsRef.current({ ...bindsRef.current, mouseAim: next });
          if (!next && document.pointerLockElement) document.exitPointerLock();
        }
        return;
      }
      if (e.code === map.center && !bindsRef.current.mouseAim) centerOnce = true;
      if (e.repeat) return;
      keys.add(e.code);
      if (e.code === map.supply1) supplyQueue.current = "solda";
      if (e.code === map.supply2) supplyQueue.current = "egide";
      if (e.code === map.supply3 || e.code === map.overdrive) supplyQueue.current = "sobrecarga";
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      if (e.code === bindsRef.current.score) setBoard(false);
    };
    const clearKeys = () => keys.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);

    return () => {
      sessionRef.current = null;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      if (window.__controlsTest === probe) delete window.__controlsTest;
      radioRef.current = false;
    };
    // loadout identity is the match
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadout.hull, loadout.turret, loadout.paint]);

  const closeRadio = () => {
    radioRef.current = false;
    setRadio(false);
  };

  return {
    sessionRef,
    snap,
    paused,
    setPaused,
    board,
    radio,
    closeRadio,
    postRadio: (text: string) => {
      const world = sessionRef.current?.world;
      if (world) sayLine(world, text);
    },
    joy,
    queueSupply: (id: SupplyId) => {
      supplyQueue.current = id;
    },
  };
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setKeys?: (codes: string[]) => void;
      getState?: () => {
        yaw: number;
        aim: number;
        speed: number;
        alive: boolean;
        hp: number;
        shield: number;
        overdrive: number;
        solda: number;
        egide: number;
        sobrecarga: number;
        bullets: number;
        reload: number;
        feed: string[];
      };
      tick?: (dt?: number, aim?: { x: number; y: number } | null) => void;
      setPointer?: (seen: boolean) => void;
    };
  }
}
