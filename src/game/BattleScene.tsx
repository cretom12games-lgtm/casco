import { useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ARENA, WALLS } from "./arena.ts";
import { createArena } from "./arenaMesh.ts";
import { HULLS } from "./catalog.ts";
import { heading, wrapAngle, type World } from "./sim.ts";
import { toSimX, toSimY, toX, toZ, SCALE } from "./scale.ts";
import { createTankModel, disposeTree, type TankModel } from "./tankMesh.ts";
import type { BattleSession } from "./useBattle.ts";

const BULLET_POOL = 72;
const PICKUP_POOL = 20;
const _camFrom = new THREE.Vector3();
const _camDir = new THREE.Vector3();

type TankActor = {
  model: TankModel;
  shield: THREE.Mesh;
  bars: THREE.Group;
  hp: THREE.Mesh;
  label: THREE.Sprite;
  yawPrev: number;
  roll: number;
};

function pullCamera(raycaster: THREE.Raycaster, colliders: THREE.Object3D[], from: THREE.Vector3, want: THREE.Vector3) {
  _camDir.subVectors(want, from);
  const len = _camDir.length();
  if (len < 0.4) return;
  _camDir.multiplyScalar(1 / len);
  raycaster.set(from, _camDir);
  raycaster.far = len;
  const hit = raycaster.intersectObjects(colliders, false).find((item) => item.distance > 0.3 && item.distance < len - 0.2);
  if (!hit) return;
  want.copy(from).addScaledVector(_camDir, Math.max(1.25, hit.distance - 0.4));
}

function makeLabel(text: string, fill: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    g.font = "600 36px Outfit, sans-serif";
    g.fillStyle = fill;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 128, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(1.55, 0.39, 1);
  return sprite;
}

function Field({
  sessionRef,
  shake,
  followTurret,
}: {
  sessionRef: RefObject<BattleSession | null>;
  shake: boolean;
  followTurret: boolean;
}) {
  const arena = useMemo(() => createArena(), []);
  const { camera, gl } = useThree();
  const root = useRef<THREE.Group>(null);
  const actors = useRef<TankActor[] | null>(null);
  const bullets = useRef<THREE.Mesh[]>([]);
  const pickups = useRef<THREE.Group[]>([]);
  const crates = useRef<THREE.Group[]>([]);
  const points = useRef<THREE.Points | null>(null);
  const reticle = useRef<THREE.Mesh | null>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const camWant = useMemo(() => new THREE.Vector3(), []);
  const lookWant = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(0, 0.6, 0), []);
  const color = useMemo(() => new THREE.Color(), []);
  const followRef = useRef(followTurret);
  followRef.current = followTurret;
  const zoom = useRef(1);
  const shakeOn = useRef(shake);
  const booted = useRef(false);
  const snapped = useRef(false);
  const sun = useRef<THREE.DirectionalLight>(null);
  shakeOn.current = shake;

  useEffect(() => {
    const el = gl.domElement;
    let lastX: number | null = null;
    const move = (e: PointerEvent) => {
      const s = sessionRef.current;
      if (!s) return;
      s.pointer.x = e.clientX;
      s.pointer.y = e.clientY;
      const locked = document.pointerLockElement === el;
      const dx = locked || lastX == null ? e.movementX : e.clientX - lastX;
      if (!locked) lastX = e.clientX;
      s.pointer.dx += Math.max(-2400, Math.min(2400, dx));
      s.pointer.seen = true;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const s = sessionRef.current;
      if (!s) return;
      lastX = e.clientX;
      s.pointer.x = e.clientX;
      s.pointer.y = e.clientY;
      s.pointer.seen = true;
      s.pointer.down = true;
      if (followRef.current && document.pointerLockElement !== el) {
        void el.requestPointerLock()?.catch(() => {});
      }
    };
    const up = () => {
      const s = sessionRef.current;
      if (s) s.pointer.down = false;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = Math.max(-180, Math.min(180, e.deltaY));
      zoom.current = Math.max(0.42, Math.min(2.6, zoom.current * Math.exp(dy * 0.0016)));
    };
    const leave = () => {
      lastX = null;
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerleave", leave);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("wheel", wheel, { passive: false });
    const blockMenu = (e: Event) => e.preventDefault();
    el.addEventListener("contextmenu", blockMenu);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("contextmenu", blockMenu);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("wheel", wheel);
      const bag = new THREE.Group();
      const rootNow = root.current;
      if (rootNow) {
        for (const child of [...rootNow.children]) {
          if (child !== arena.group && !(child as { isLight?: boolean }).isLight) bag.add(child);
        }
      }
      disposeTree(bag);
      disposeTree(arena.group);
    };
  }, [arena.group, gl, sessionRef]);

  useFrame((_, raw) => {
    const session = sessionRef.current;
    const host = root.current;
    if (!session || !host) return;
    const dt = Math.min(0.05, raw);
    let aim: { x: number; y: number } | null = null;
    if (session.pointer.seen && !session.aimStick()) {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(
        ((session.pointer.x - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((session.pointer.y - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(arena.colliders, false);
      const point = hits[0]?.point;
      if (point) aim = { x: toSimX(point.x), y: toSimY(point.z) };
      else if (raycaster.ray.intersectPlane(plane, hit)) aim = { x: toSimX(hit.x), y: toSimY(hit.z) };
    }
    session.step(dt, aim);
    const dust = arena.group.getObjectByName("yard-dust") as THREE.Points | undefined;
    const dustPos = dust?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (dustPos) {
      const arr = dustPos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += dt * 0.22;
        arr[i + 1] += Math.sin(arr[i + 2] + arr[i]) * dt * 0.08;
        if (arr[i] > 20) arr[i] = -20;
        if (arr[i + 1] > 3.3) arr[i + 1] = 0.4;
        if (arr[i + 1] < 0.25) arr[i + 1] = 2.6;
      }
      dustPos.needsUpdate = true;
    }
    if (!booted.current) {
      boot(session.world, host, actors, bullets, pickups, crates, points, reticle);
      booted.current = true;
    }
    sync(
      session,
      actors.current!,
      bullets.current,
      pickups.current,
      crates.current,
      points.current!,
      reticle.current!,
      camera,
      color,
      shakeOn.current,
      dt,
      !snapped.current,
      camWant,
      lookWant,
      look,
      raycaster,
      arena.colliders,
      followTurret,
      zoom.current,
    );
    snapped.current = true;
    const you = session.world.tanks[0];
    if (sun.current && you) {
      const x = toX(you.x);
      const z = toZ(you.y);
      sun.current.position.set(x + 12, 16, z + 5);
      sun.current.target.position.set(x, 0, z);
      sun.current.target.updateMatrixWorld();
    }
  });

  return (
    <group ref={root}>
      <primitive object={arena.group} />
      <hemisphereLight args={["#d5deea", "#7a624c", 0.58]} />
      <ambientLight intensity={0.14} color="#ffe4c4" />
      <directionalLight
        ref={sun}
        position={[18, 13, 6]}
        intensity={2.65}
        color="#ffc48a"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={36}
        shadow-bias={-0.00015}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-16, 7, -9]} intensity={0.38} color="#9eb4c8" />
    </group>
  );
}

function boot(
  world: World,
  host: THREE.Group,
  actors: MutableRefObject<TankActor[] | null>,
  bullets: MutableRefObject<THREE.Mesh[]>,
  pickups: MutableRefObject<THREE.Group[]>,
  crates: MutableRefObject<THREE.Group[]>,
  points: MutableRefObject<THREE.Points | null>,
  reticle: MutableRefObject<THREE.Mesh | null>,
) {
  const list: TankActor[] = [];
  for (const tank of world.tanks) {
    const model = createTankModel(tank.loadout, tank.id === 0);
    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(HULLS[tank.loadout.hull].radius * SCALE * 1.35, 18, 12),
      new THREE.MeshStandardMaterial({
        color: "#5ee0c8",
        emissive: "#5ee0c8",
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.28,
        roughness: 0.15,
        depthWrite: false,
      }),
    );
    shield.position.y = 0.38;
    shield.visible = false;
    model.group.add(shield);
    const bars = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.09),
      new THREE.MeshBasicMaterial({ color: "#121418", transparent: true, opacity: 0.78 }),
    );
    const hp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.09),
      new THREE.MeshBasicMaterial({ color: tank.id === 0 ? "#5ee0c8" : "#e3924a" }),
    );
    hp.position.z = 0.01;
    bars.add(bg, hp);
    const label = makeLabel(tank.name, tank.id === 0 ? "#5ee0c8" : "#efe7d8");
    host.add(model.group, bars, label);
    list.push({ model, shield, bars, hp, label, yawPrev: tank.yaw, roll: 0 });
  }
  actors.current = list;

  const bulletGeo = new THREE.SphereGeometry(1, 8, 8);
  for (let i = 0; i < BULLET_POOL; i++) {
    const mesh = new THREE.Mesh(
      bulletGeo,
      new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff", emissiveIntensity: 1.6, roughness: 0.25 }),
    );
    mesh.visible = false;
    host.add(mesh);
    bullets.current.push(mesh);
  }

  const braceMat = new THREE.MeshStandardMaterial({ color: "#2c3238", roughness: 0.45, metalness: 0.35 });
  for (const crate of world.crates) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(crate.s * SCALE, 0.7, crate.s * SCALE),
      new THREE.MeshStandardMaterial({ color: "#d9d3c6", roughness: 0.7, metalness: 0.12 }),
    );
    box.position.y = 0.35;
    box.castShadow = true;
    box.receiveShadow = true;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, crate.s * SCALE * 0.92), braceMat);
    brace.position.y = 0.68;
    brace.rotation.y = Math.PI / 4;
    const brace2 = brace.clone();
    brace2.rotation.y = -Math.PI / 4;
    g.add(box, brace, brace2);
    g.position.set(toX(crate.x), 0, toZ(crate.y));
    host.add(g);
    crates.current.push(g);
  }

  const goldMat = new THREE.MeshStandardMaterial({
    color: "#f0c14a",
    emissive: "#e3924a",
    emissiveIntensity: 0.7,
    metalness: 0.7,
    roughness: 0.28,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: "#5ee0c8",
    emissive: "#5ee0c8",
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  for (let i = 0; i < PICKUP_POOL; i++) {
    const g = new THREE.Group();
    const gold = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), goldMat);
    gold.castShadow = true;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.03, 8, 18),
      new THREE.MeshBasicMaterial({ color: "#ffe7a8" }),
    );
    halo.rotation.x = Math.PI / 2;
    gold.add(halo);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crystalMat);
    crystal.position.y = 0.35;
    g.add(gold, crystal);
    g.visible = false;
    host.add(g);
    pickups.current.push(g);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(240 * 3), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(240 * 3), 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, depthWrite: false }),
  );
  host.add(pts);
  points.current = pts;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.28, 22),
    new THREE.MeshBasicMaterial({
      color: "#efe7d8",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  host.add(ring);
  reticle.current = ring;
}

function sync(
  session: BattleSession,
  actors: TankActor[],
  bulletViews: THREE.Mesh[],
  pickupViews: THREE.Group[],
  crateViews: THREE.Group[],
  points: THREE.Points,
  reticle: THREE.Mesh,
  camera: THREE.Camera,
  color: THREE.Color,
  shake: boolean,
  dt: number,
  snapCam: boolean,
  camWant: THREE.Vector3,
  lookWant: THREE.Vector3,
  look: THREE.Vector3,
  raycaster: THREE.Raycaster,
  colliders: THREE.Object3D[],
  followTurret: boolean,
  zoom: number,
) {
  const world = session.world;
  const you = world.tanks[0];
  if (!you) return;
  const face = heading(followTurret && you.alive ? you.aim : you.yaw);
  const px = toX(you.x);
  const pz = toZ(you.y);
  const pace = Math.min(1, Math.abs(you.speed) / 220);
  const dist = (you.alive ? 6.3 + pace * 1.7 : 11) * zoom;
  const height = (you.alive ? 2.2 + pace * 0.65 : 7.2) * zoom;
  const ahead = 2.4 + pace * 1.3;
  camWant.set(px - face.x * dist, height, pz - face.y * dist);
  lookWant.set(px + face.x * ahead, 0.62, pz + face.y * ahead);
  _camFrom.set(px, 0.7, pz);
  pullCamera(raycaster, colliders, _camFrom, camWant);
  if (shake && world.trauma > 0.01) {
    const m = world.trauma * world.trauma;
    camWant.x += Math.sin(world.t * 47) * 0.22 * m;
    camWant.y += Math.cos(world.t * 53) * 0.12 * m;
  }
  const k = snapCam ? 1 : 1 - Math.exp((followTurret ? -12 : -4.6) * dt);
  camera.position.lerp(camWant, k);
  look.lerp(lookWant, k);
  camera.lookAt(look);

  for (let i = 0; i < actors.length; i++) {
    const tank = world.tanks[i];
    const actor = actors[i];
    if (!tank || !actor) continue;
    const show = tank.alive;
    actor.model.group.visible = show;
    actor.bars.visible = show;
    actor.label.visible = show;
    if (!show) continue;
    const x = toX(tank.x);
    const z = toZ(tank.y);
    actor.model.group.position.set(x, 0, z);
    const yawRate = wrapAngle(tank.yaw - actor.yawPrev) / Math.max(0.001, dt);
    actor.yawPrev = tank.yaw;
    const wantRoll = THREE.MathUtils.clamp(-yawRate * 0.055, -0.12, 0.12);
    actor.roll += (wantRoll - actor.roll) * (1 - Math.exp(-9 * dt));
    actor.model.group.rotation.order = "YXZ";
    actor.model.group.rotation.y = tank.yaw;
    actor.model.group.rotation.x = THREE.MathUtils.clamp(-tank.speed * 0.00025, -0.045, 0.045);
    actor.model.group.rotation.z = actor.roll;
    actor.model.turret.rotation.y = wrapAngle(tank.aim - tank.yaw);
    const tracks = actor.model.tracks;
    if (tracks) {
      const spinning = Math.abs(tank.speed) < 28 && Math.abs(yawRate) > 0.35;
      const key = spinning ? (yawRate > 0 ? "left" : "right") : tank.speed < 0 ? "back" : "forward";
      const moving = Math.abs(tank.speed) > 8 || Math.abs(yawRate) > 0.25;
      for (const name of ["forward", "back", "left", "right"] as const) {
        const action = tracks[name];
        const on = moving && name === key;
        action.setEffectiveWeight(on ? 1 : 0);
        action.paused = !on;
      }
      tracks.mixer.timeScale = spinning
        ? Math.min(2.6, Math.abs(yawRate) * 0.5)
        : Math.min(3.4, Math.abs(tank.speed) / 110);
      if (moving) tracks.mixer.update(dt);
    } else {
      actor.model.trackMap.offset.y = -tank.track * 0.0035;
    }
    const hurt = tank.hurt > 0.02;
    const boost = tank.overdrive > 0;
    const spawn = tank.invuln > 0 && Math.sin(world.t * 18) > 0;
    for (const mat of actor.model.paints) {
      mat.emissive.set(hurt || spawn ? "#ffffff" : actor.model.glow);
      mat.emissiveIntensity = hurt ? 0.75 : spawn ? 0.55 : boost ? 0.45 : 0.08;
    }
    actor.model.flash.visible = tank.flash > 0;
    actor.model.flash.scale.setScalar(0.55 + tank.flash * 10);
    actor.shield.visible = tank.shield > 0;
    const pct = Math.max(0, Math.min(1, tank.hp / HULLS[tank.loadout.hull].hp));
    actor.hp.scale.x = Math.max(0.001, pct);
    actor.hp.position.x = -0.48 * (1 - pct);
    (actor.hp.material as THREE.MeshBasicMaterial).color.set(tank.id === 0 ? "#5ee0c8" : pct > 0.35 ? "#e3924a" : "#e15a3a");
    actor.bars.position.set(x, 1.22, z);
    actor.bars.lookAt(camera.position);
    actor.label.position.set(x, 1.52, z);
  }

  for (let i = 0; i < bulletViews.length; i++) {
    const mesh = bulletViews[i]!;
    const b = world.bullets[i];
    if (!b) {
      mesh.visible = false;
      continue;
    }
    mesh.visible = true;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.color.set(b.color);
    mat.emissive.set(b.color);
    const r = Math.max(0.07, b.r * SCALE * 2.8);
    const stretch = b.kind === "trilho" ? 3.4 : b.kind === "uivo" ? 1.45 : 1;
    mesh.scale.set(r, r, r * stretch);
    mesh.position.set(toX(b.x), 0.42, toZ(b.y));
    mesh.rotation.y = Math.atan2(-b.vx, -b.vy);
  }

  for (let i = 0; i < crateViews.length; i++) {
    const view = crateViews[i]!;
    const crate = world.crates[i];
    if (!crate || crate.hp <= 0) {
      view.visible = false;
      continue;
    }
    view.visible = true;
    const box = view.children[0] as THREE.Mesh;
    const mat = box.material as THREE.MeshStandardMaterial;
    const wear = 1 - crate.hp / 70;
    mat.color.setRGB(0.85 - wear * 0.35, 0.83 - wear * 0.35, 0.78 - wear * 0.3);
  }

  for (let i = 0; i < pickupViews.length; i++) {
    const view = pickupViews[i]!;
    const p = world.pickups[i];
    if (!p) {
      view.visible = false;
      continue;
    }
    view.visible = true;
    const gold = view.children[0] as THREE.Mesh;
    const crystal = view.children[1] as THREE.Mesh;
    const isGold = p.kind === "gold";
    gold.visible = isGold;
    crystal.visible = !isGold;
    view.position.set(toX(p.x), isGold ? 0.78 + Math.sin(world.t * 3 + i) * 0.08 : 0, toZ(p.y));
    view.rotation.y = world.t * (isGold ? 1.4 : 2.2);
  }

  const pos = points.geometry.attributes.position as THREE.BufferAttribute;
  const col = points.geometry.attributes.color as THREE.BufferAttribute;
  const n = Math.min(world.particles.length, 240);
  for (let i = 0; i < n; i++) {
    const p = world.particles[i]!;
    pos.setXYZ(i, toX(p.x), 0.22 + (1 - p.life / p.max) * 0.55, toZ(p.y));
    color.set(p.color);
    const a = Math.max(0, p.life / p.max);
    col.setXYZ(i, color.r * a, color.g * a, color.b * a);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
  points.geometry.setDrawRange(0, n);

  reticle.visible = you.alive;
  reticle.position.set(toX(session.aimPoint.x), 0.045, toZ(session.aimPoint.y));
}

export function BattleScene({
  sessionRef,
  shake,
  followTurret,
}: {
  sessionRef: RefObject<BattleSession | null>;
  shake: boolean;
  followTurret: boolean;
}) {
  return (
    <div className="absolute inset-0 cursor-crosshair">
      <Canvas
        className="touch-none"
        shadows
        dpr={[1, 1.6]}
        camera={{ fov: 46, near: 0.12, far: 220, position: [0, 4.2, 8] }}
        gl={{
          antialias: true,
          alpha: false,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          gl.shadowMap.type = THREE.PCFShadowMap;
        }}
      >
        <color attach="background" args={["#d9c0a0"]} />
        <fog attach="fog" args={["#d9c0a0", 34, 132]} />
        <Field sessionRef={sessionRef} shake={shake} followTurret={followTurret} />
      </Canvas>
    </div>
  );
}

export function Minimap({ sessionRef }: { sessionRef: RefObject<BattleSession | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    const draw = () => {
      const world = sessionRef.current?.world;
      const ctx = canvas.getContext("2d");
      if (world && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = "#1a2218";
        ctx.fillRect(0, 0, w, h);
        const sx = w / ARENA.w;
        const sy = h / ARENA.h;
        ctx.fillStyle = "#8d9474";
        for (const wall of WALLS) {
          ctx.fillRect(wall.x * sx, wall.y * sy, Math.max(1, wall.w * sx), Math.max(1, wall.h * sy));
        }
        for (const p of world.pickups) {
          if (p.kind !== "gold") continue;
          ctx.fillStyle = "#e3924a";
          ctx.fillRect(p.x * sx - 2, p.y * sy - 2, 4, 4);
        }
        for (const tank of world.tanks) {
          if (!tank.alive) continue;
          ctx.fillStyle = tank.id === 0 ? "#5ee0c8" : "#efe7d8";
          ctx.beginPath();
          ctx.arc(tank.x * sx, tank.y * sy, tank.id === 0 ? 3.4 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [sessionRef]);
  return (
    <canvas
      ref={ref}
      width={192}
      height={128}
      className="pointer-events-none absolute top-14 right-3 h-24 w-36 border border-line bg-ink/80"
    />
  );
}
