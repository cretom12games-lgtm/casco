import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { HULLS, PAINTS } from "./catalog.ts";
import { SCALE } from "./scale.ts";
import type { Loadout } from "./types.ts";

export type TrackRig = {
  mixer: THREE.AnimationMixer;
  forward: THREE.AnimationAction;
  back: THREE.AnimationAction;
  left: THREE.AnimationAction;
  right: THREE.AnimationAction;
};

export type TankModel = {
  group: THREE.Group;
  turret: THREE.Group;
  paints: THREE.MeshStandardMaterial[];
  trackMap: THREE.Texture;
  flash: THREE.Mesh;
  glow: THREE.Color;
  tracks: TrackRig | null;
};

type Loaded = { scene: THREE.Group; animations: THREE.AnimationClip[] };

const TURRET_URL = "/models/battle-tank.glb";
const MODEL_LENGTH = 14.75;

const HULL_FILE: Record<string, { url: string; node: string; clip: string; body?: string[] }> = {
  lince: { url: "/models/tank-leve.glb", node: "RootNode", clip: "" },
  vanguarda: { url: "/models/tank-medio.glb", node: "RootNode001", clip: ".001" },
  muralha: {
    url: "/models/tank-pesadov2.glb",
    node: "RootNode002",
    clip: ".002",
    body: ["Main.003", "Main_Dark.003", "Main_Details.004", "Wheels.002"],
  },
};

const templates = new Map<string, Promise<Loaded>>();

function tagShared(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.userData.shared = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const standard = mat as THREE.MeshStandardMaterial;
      for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"] as const) {
        const tex = standard[key];
        if (tex) tex.userData.shared = true;
      }
    }
  });
}

function loadTemplate(url: string) {
  if (typeof window === "undefined") return Promise.reject(new Error("browser"));
  let pending = templates.get(url);
  if (!pending) {
    pending = new GLTFLoader().loadAsync(url).then((gltf) => {
      tagShared(gltf.scene);
      return { scene: gltf.scene, animations: gltf.animations };
    });
    templates.set(url, pending);
  }
  return pending;
}

function paintClone(source: THREE.Material, body: string, trim: string, track = false) {
  const mat = (source as THREE.MeshStandardMaterial).clone();
  const base = mat.name.replace(/[._]?\d+$/, "");
  if (!track) {
    if (base === "Main" || base === "Main_Light") mat.name = "Paint_Tan";
    if (base === "Main_Dark" || base === "Main_Details") mat.name = "Paint_Olive";
  }
  if (mat.name === "Paint_Tan") mat.color.set(body);
  if (mat.name === "Paint_Olive") mat.color.set(trim);
  if (mat.name === "Paint_Tan" || mat.name === "Paint_Olive") {
    mat.metalness = Math.min(mat.metalness, 0.18);
    mat.roughness = Math.max(mat.roughness, 0.64);
  }
  mat.side = THREE.DoubleSide;
  if (track) {
    mat.color.set("#242628");
    mat.metalness = 0.2;
    mat.roughness = 0.78;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = 1.5;
    mat.polygonOffsetUnits = 1.5;
  }
  if (mat.name === "Lamp") {
    mat.emissive.set("#fff1d2");
    mat.emissiveIntensity = 0.9;
  }
  if (mat.name === "Lamp_Red") {
    mat.emissive.set("#ff4030");
    mat.emissiveIntensity = 0.7;
  }
  return mat;
}

export function createTankModel(loadout: Loadout, marker = false): TankModel {
  const hull = HULLS[loadout.hull];
  const paint = PAINTS[loadout.paint];
  const glow = new THREE.Color(paint.glow);
  const group = new THREE.Group();
  const scaled = new THREE.Group();
  const spin = new THREE.Group();
  const turret = new THREE.Group();
  const paints: THREE.MeshStandardMaterial[] = [];
  const trackMap = new THREE.Texture();
  trackMap.wrapS = THREE.RepeatWrapping;
  trackMap.wrapT = THREE.RepeatWrapping;
  trackMap.colorSpace = THREE.SRGBColorSpace;

  const spec = HULL_FILE[hull.id] ?? HULL_FILE.lince!;
  scaled.scale.setScalar((hull.len * SCALE * 2.75) / MODEL_LENGTH);
  spin.rotation.y = Math.PI;
  scaled.add(spin);
  group.add(scaled);

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: "#fff6e8" }),
  );
  flash.position.set(0, 0.36, 6.95);
  flash.visible = false;
  flash.scale.setScalar(1);
  turret.add(flash);

  if (marker) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(hull.radius * SCALE * 1.05, hull.radius * SCALE * 1.35, 28),
      new THREE.MeshBasicMaterial({ color: "#5ee0c8", side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);
  }

  const model: TankModel = { group, turret, paints, trackMap, flash, glow, tracks: null };

  const paintNode = (node: THREE.Object3D) => {
    node.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const sources = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const track = mesh.name.startsWith("TrackMesh");
      const clones = sources.map((source) => {
        const mat = paintClone(source, paint.body, paint.trim, track);
        if (mat.name === "Track" && mat.map) {
          trackMap.image = mat.map.image;
          trackMap.needsUpdate = true;
          trackMap.repeat.copy(mat.map.repeat);
          mat.map = trackMap;
        }
        if (mat.name === "Paint_Tan" || mat.name === "Paint_Olive") paints.push(mat);
        return mat;
      });
      mesh.material = Array.isArray(mesh.material) ? clones : clones[0]!;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
  };

  const mountHull = async () => {
    const [bodyFile, battleFile] = await Promise.all([loadTemplate(spec.url), loadTemplate(TURRET_URL)]);
    const turretSource = battleFile.scene.getObjectByName("Hull")?.getObjectByName("Turret");
    const source = bodyFile.scene.getObjectByName(spec.node);
    if (!turretSource || !source) return;
    const rig = cloneRig(source) as THREE.Object3D;
    const holder = new THREE.Group();
    holder.rotation.y = Math.PI / 2;
    holder.add(rig);
    if (spec.body) {
      const wanted = new Set(spec.body);
      const shell = new THREE.Group();
      shell.name = "Tank_body";
      bodyFile.scene.getObjectByName("Cubo")?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        if (!mats.some((mat) => wanted.has(mat.name))) return;
        const clone = mesh.clone();
        mesh.updateWorldMatrix(true, false);
        clone.matrix.copy(mesh.matrixWorld);
        clone.matrix.decompose(clone.position, clone.quaternion, clone.scale);
        clone.matrixAutoUpdate = true;
        shell.add(clone);
      });
      holder.add(shell);
    }

    holder.updateMatrixWorld(true);
    const point = new THREE.Vector3();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const visit = (onlyBody: boolean, fn: (v: THREE.Vector3) => void) => {
      holder.traverse((obj) => {
        const mesh = obj as THREE.SkinnedMesh;
        if (!mesh.isMesh) return;
        if (onlyBody && !mesh.parent?.name.startsWith("Tank_body")) return;
        const position = mesh.geometry.attributes.position;
        if (!position) return;
        if (mesh.isSkinnedMesh) mesh.skeleton.update();
        for (let i = 0; i < position.count; i += 6) {
          if (mesh.isSkinnedMesh) mesh.getVertexPosition(i, point);
          else point.fromBufferAttribute(position, i);
          point.applyMatrix4(mesh.matrixWorld);
          fn(point);
        }
      });
    };
    visit(false, (v) => {
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y);
      minZ = Math.min(minZ, v.z);
      maxZ = Math.max(maxZ, v.z);
    });
    if (Number.isFinite(minY)) {
      holder.position.set(-(minX + maxX) / 2, -minY, -(minZ + maxZ) / 2);
    }
    holder.updateMatrixWorld(true);
    let deck = 0.4;
    visit(true, (v) => {
      if (v.x * v.x + v.z * v.z < 3.15 * 3.15) deck = Math.max(deck, v.y);
    });
    spin.add(holder);

    const turretNode = turretSource.clone(true);
    turretNode.position.set(0, 0, 0);
    turretNode.quaternion.identity();
    turretNode.scale.set(1, 1, 1);
    turret.scale.setScalar(1);
    turret.position.set(0, deck + 0.05, 0);
    turret.add(turretNode);
    paintNode(holder);
    paintNode(turret);
    spin.add(turret);

    const take = (token: string) => {
      const wanted = `Tank_${token}${spec.clip}`;
      return bodyFile.animations.find((clip) => clip.name.split("|").pop() === wanted);
    };
    const forward = take("Forward");
    const back = take("Backwards");
    const left = take("TurningLeft");
    const right = take("TurningRight");
    if (forward && back && left && right) {
      const mixer = new THREE.AnimationMixer(rig);
      const play = (clip: THREE.AnimationClip) => {
        const action = mixer.clipAction(clip);
        action.play();
        action.setEffectiveWeight(0);
        return action;
      };
      model.tracks = { mixer, forward: play(forward), back: play(back), left: play(left), right: play(right) };
    }
  };

  void mountHull().catch(() => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.28, 1.1),
      new THREE.MeshStandardMaterial({ color: paint.body }),
    );
    box.position.y = 0.2;
    group.add(box);
  });

  return model;
}

export function disposeTree(root: THREE.Object3D) {
  const seen = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !mesh.geometry.userData.shared && !seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat) || mat.userData.shared) continue;
      seen.add(mat);
      const mapped = mat as THREE.MeshStandardMaterial;
      for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"] as const) {
        const tex = mapped[key];
        if (tex && !tex.userData.shared && !seen.has(tex)) {
          seen.add(tex);
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
}
