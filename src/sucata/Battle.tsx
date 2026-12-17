import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import balance from "./balance/tatu.json" with { type: "json" };
import { aimYaw, createWorld, fighters, stepCombat, type Disc, type World } from "./combat";
import { INK, SOLAR } from "./colors";
import { groundY, heading, stepRig } from "./drive";
import { bindKeys, pointer, readDrive, setInjectedKeys, trigger } from "./input";
import { Hull } from "./Tatu";

const STEP = 1 / 60;
const _cam = new THREE.Vector3();
const _look = new THREE.Vector3();
const _lookSm = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _hit = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function Battle({ still }: { still: boolean }) {
  const { camera, gl } = useThree();
  const world = useRef<World>(createWorld());
  const bodies = useRef(new Map<number, THREE.Group>());
  const turrets = useRef(new Map<number, THREE.Group>());
  const graces = useRef(new Map<number, THREE.Mesh>());
  const discs = useRef<THREE.Mesh[]>([]);
  const reticle = useRef<THREE.Mesh>(null);
  const acc = useRef(0);
  const snapped = useRef(false);

  const yours = useMemo(
    () => new THREE.MeshStandardMaterial({ color: SOLAR, metalness: 0.35, roughness: 0.4 }),
    [],
  );
  const theirs = useMemo(
    () => new THREE.MeshStandardMaterial({ color: INK, metalness: 0.2, roughness: 0.55 }),
    [],
  );
  const gearGeo = useMemo(() => makeGear(), []);
  useEffect(
    () => () => {
      yours.dispose();
      theirs.dispose();
      gearGeo.dispose();
    },
    [yours, theirs, gearGeo],
  );

  useEffect(() => {
    const el = gl.domElement;
    const place = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      pointer.nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };
    const down = (event: PointerEvent) => {
      place(event);
      if (event.pointerType === "mouse" && event.button === 0) pointer.down = true;
    };
    const up = (event: PointerEvent) => {
      if (event.button === 0) pointer.down = false;
    };
    el.addEventListener("pointermove", place);
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    const unbind = bindKeys();
    const state = world.current;
    const probe = {
      getYaw: () => state.player.yaw,
      getSpeed: () => state.player.speed,
      setKeys: (codes: string[]) => setInjectedKeys(codes),
    };
    window.__controlsTest = probe;
    return () => {
      el.removeEventListener("pointermove", place);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      pointer.down = false;
      unbind();
      if (window.__controlsTest === probe) delete window.__controlsTest;
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const state = world.current;
    const player = state.player;
    _ndc.set(pointer.nx, pointer.ny);
    _ray.setFromCamera(_ndc, camera);
    if (_ray.ray.intersectPlane(_plane, _hit)) {
      state.aimX = _hit.x;
      state.aimZ = _hit.z;
    }
    if (player.alive) player.aim = aimYaw(player.x, player.z, state.aimX, state.aimZ);

    const input = readDrive();
    acc.current += dt;
    let guard = 0;
    while (acc.current >= STEP && guard < 5) {
      if (player.alive) stepRig(player, input.throttle, input.steer, STEP);
      else player.speed = 0;
      stepCombat(state, STEP, pointer.down || trigger.held);
      acc.current -= STEP;
      guard += 1;
    }

    for (const fighter of fighters(state)) {
      const body = bodies.current.get(fighter.id);
      if (body) {
        body.visible = fighter.alive;
        body.position.set(fighter.x, groundY(fighter.x, fighter.z), fighter.z);
        body.rotation.y = fighter.yaw;
      }
      const turret = turrets.current.get(fighter.id);
      if (turret) turret.rotation.y = fighter.aim - fighter.yaw;
      const grace = graces.current.get(fighter.id);
      if (grace) grace.visible = fighter.alive && fighter.grace > 0;
    }

    state.discs.forEach((disc, index) => syncDisc(discs.current[index], disc, yours, theirs, dt));

    if (reticle.current) {
      reticle.current.visible = player.alive;
      reticle.current.position.set(state.aimX, groundY(state.aimX, state.aimZ) + 0.06, state.aimZ);
    }

    const face = heading(player.yaw);
    const y = groundY(player.x, player.z);
    const cam = balance.tatu;
    _cam.set(
      player.x - face.x * cam.cameraDistance,
      y + cam.cameraHeight,
      player.z - face.z * cam.cameraDistance,
    );
    _look.set(player.x + face.x * cam.lookAhead, y + 0.72, player.z + face.z * cam.lookAhead);
    const k = still || !snapped.current ? 1 : 1 - Math.exp(-5.4 * dt);
    camera.position.lerp(_cam, k);
    _lookSm.lerp(_look, k);
    camera.lookAt(_lookSm);
    snapped.current = true;
  });

  const roster = [world.current.player, ...world.current.bots];

  return (
    <>
      {roster.map((fighter) => (
        <Hull
          key={fighter.id}
          paint={fighter.kind}
          bodyRef={(group) => {
            if (group) bodies.current.set(fighter.id, group);
          }}
          turretRef={(group) => {
            if (group) turrets.current.set(fighter.id, group);
          }}
          graceRef={(mesh) => {
            if (mesh) graces.current.set(fighter.id, mesh);
          }}
        />
      ))}
      {world.current.discs.map((_, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            if (mesh) discs.current[index] = mesh;
          }}
          geometry={gearGeo}
          visible={false}
          material={yours}
        />
      ))}
      <mesh ref={reticle} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, 0.4, 20]} />
        <meshBasicMaterial color={SOLAR} transparent opacity={0.85} />
      </mesh>
    </>
  );
}

function makeGear() {
  const teeth = 8;
  const outer = 0.34;
  const root = 0.2;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const ring: Array<[number, number]> = [
      [a, root],
      [a + step * 0.2, outer],
      [a + step * 0.55, outer],
      [a + step * 0.75, root],
    ];
    ring.forEach(([ang, radius], index) => {
      const x = Math.cos(ang) * radius;
      const y = Math.sin(ang) * radius;
      if (i === 0 && index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.07, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.04, 0);
  return geo;
}

function syncDisc(
  mesh: THREE.Mesh | undefined,
  disc: Disc,
  yours: THREE.Material,
  theirs: THREE.Material,
  dt: number,
) {
  if (!mesh) return;
  mesh.visible = disc.alive;
  if (!disc.alive) {
    mesh.userData.pop = 0;
    mesh.userData.bounces = 0;
    mesh.scale.setScalar(1);
    return;
  }
  mesh.position.set(disc.x, groundY(disc.x, disc.z) + 0.55, disc.z);
  mesh.rotation.y += dt * 14;
  const prev = (mesh.userData.bounces as number) ?? 0;
  if (disc.bounces > prev) mesh.userData.pop = 1;
  mesh.userData.bounces = disc.bounces;
  const pop = (mesh.userData.pop as number) ?? 0;
  mesh.scale.setScalar(1 + pop * 0.55);
  if (pop > 0) mesh.userData.pop = Math.max(0, pop - dt * 3.2);
  mesh.material = disc.owner === 0 ? yours : theirs;
}
