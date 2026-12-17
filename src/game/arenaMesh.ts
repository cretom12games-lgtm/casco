import * as THREE from "three";
import { ARENA, DECALS, WALLS, type Aabb } from "./arena.ts";
import { SCALE, toX, toZ } from "./scale.ts";

type Kind = "rim" | "block" | "tower" | "low";

function classify(wall: Aabb, index: number): { h: number; kind: Kind } {
  const edge =
    wall.x <= 0 || wall.y <= 0 || wall.x + wall.w >= ARENA.w - 1 || wall.y + wall.h >= ARENA.h - 1;
  if (edge && (wall.w > 400 || wall.h > 400)) return { h: 1.85, kind: "rim" };
  const min = Math.min(wall.w, wall.h);
  const max = Math.max(wall.w, wall.h);
  if (min <= 110 && max <= min * 1.45) return { h: 2.45, kind: "tower" };
  if (min >= 120) return { h: 1.28, kind: "block" };
  return { h: 0.92 + (index % 3) * 0.22, kind: "low" };
}

function concrete(hex: string, rough = 0.88): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.04 });
}

function groundTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = Math.round((w * ARENA.h) / ARENA.w);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (!g) return tex;

  const X = (sim: number) => (sim / ARENA.w) * w;
  const Y = (sim: number) => (sim / ARENA.h) * h;
  g.fillStyle = "#8d7d68";
  g.fillRect(0, 0, w, h);
  const cols = 24;
  const rows = 16;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const n = ((i * 13 + j * 7) % 11) - 5;
      g.fillStyle = `rgb(${132 + n},${116 + n},${96 + n})`;
      const x = (i * w) / cols;
      const y = (j * h) / rows;
      g.fillRect(x + 2, y + 2, w / cols - 4, h / rows - 4);
    }
  }
  g.fillStyle = "rgba(28,22,16,0.22)";
  g.fillRect(0, 0, w, 46);
  g.fillRect(0, h - 46, w, 46);
  g.fillRect(0, 0, 46, h);
  g.fillRect(w - 46, 0, 46, h);

  const zone = (x: number, y: number, radius: number, fill: string, ring: string) => {
    g.beginPath();
    g.arc(X(x), Y(y), radius, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = ring;
    g.stroke();
  };
  zone(ARENA.w * 0.06, ARENA.h * 0.1, 168, "rgba(94,224,200,0.30)", "rgba(94,224,200,0.95)");
  zone(ARENA.w * 0.08, ARENA.h * 0.5, 120, "rgba(94,224,200,0.16)", "rgba(94,224,200,0.7)");
  zone(ARENA.w * 0.06, ARENA.h * 0.9, 168, "rgba(94,224,200,0.24)", "rgba(94,224,200,0.85)");
  zone(ARENA.w * 0.94, ARENA.h * 0.1, 168, "rgba(227,146,74,0.30)", "rgba(227,146,74,0.95)");
  zone(ARENA.w * 0.92, ARENA.h * 0.5, 120, "rgba(227,146,74,0.16)", "rgba(227,146,74,0.7)");
  zone(ARENA.w * 0.94, ARENA.h * 0.9, 168, "rgba(227,146,74,0.24)", "rgba(227,146,74,0.85)");

  g.beginPath();
  g.arc(X(ARENA.w / 2), Y(ARENA.h / 2), 260, 0, Math.PI * 2);
  g.fillStyle = "rgba(255,248,230,0.22)";
  g.fill();
  g.lineWidth = 16;
  g.strokeStyle = "rgba(239,231,216,0.7)";
  g.stroke();
  g.beginPath();
  g.arc(X(ARENA.w / 2), Y(ARENA.h / 2), 86, 0, Math.PI * 2);
  g.strokeStyle = "rgba(227,146,74,0.85)";
  g.lineWidth = 10;
  g.stroke();

  g.strokeStyle = "rgba(239,231,216,0.38)";
  g.lineWidth = 8;
  g.setLineDash([26, 20]);
  g.beginPath();
  g.moveTo(X(ARENA.w / 2), Y(180));
  g.lineTo(X(ARENA.w / 2), Y(ARENA.h - 180));
  g.moveTo(X(220), Y(ARENA.h / 2));
  g.lineTo(X(ARENA.w - 220), Y(ARENA.h / 2));
  g.stroke();
  g.setLineDash([]);

  const inset = 110;
  g.strokeStyle = "rgba(227,146,74,0.55)";
  g.lineWidth = 14;
  g.strokeRect(X(inset), Y(inset), X(ARENA.w - inset) - X(inset), Y(ARENA.h - inset) - Y(inset));

  for (const d of DECALS) {
    g.fillStyle = "rgba(48,40,32,0.16)";
    g.beginPath();
    g.ellipse(X(d.x), Y(d.y), (d.rx / ARENA.w) * w, (d.ry / ARENA.h) * h, 0, 0, Math.PI * 2);
    g.fill();
  }

  g.strokeStyle = "rgba(42,34,28,0.28)";
  g.lineWidth = 7;
  for (let i = 0; i < 22; i++) {
    const x = ((i * 379) % Math.round(ARENA.w * 0.75)) + ARENA.w * 0.1;
    const y = ((i * 641) % Math.round(ARENA.h * 0.7)) + ARENA.h * 0.12;
    g.beginPath();
    g.moveTo(X(x), Y(y));
    g.quadraticCurveTo(X(x + 90), Y(y + 24), X(x + 170), Y(y - 12));
    g.stroke();
  }

  g.fillStyle = "rgba(18,14,10,0.34)";
  for (let i = 0; i < 8; i++) {
    const x = ARENA.w * 0.12 + ((i * 290) % Math.round(ARENA.w * 0.76));
    const y = ARENA.h * 0.12 + ((i * 410) % Math.round(ARENA.h * 0.72));
    g.beginPath();
    g.ellipse(X(x), Y(y), 70 + (i % 3) * 24, 28, i * 0.4, 0, Math.PI * 2);
    g.fill();
  }

  g.strokeStyle = "rgba(22,18,14,0.55)";
  g.lineWidth = 9;
  const rut = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ox = (-dy / len) * 11;
    const oy = (dx / len) * 11;
    g.beginPath();
    g.moveTo(X(x1 + ox), Y(y1 + oy));
    g.lineTo(X(x2 + ox), Y(y2 + oy));
    g.moveTo(X(x1 - ox), Y(y1 - oy));
    g.lineTo(X(x2 - ox), Y(y2 - oy));
    g.stroke();
  };
  rut(ARENA.w / 2, 220, ARENA.w / 2, ARENA.h - 220);
  rut(260, ARENA.h / 2, ARENA.w - 260, ARENA.h / 2);

  g.fillStyle = "#c4553a";
  const chevron = (x: number, y: number, dir: number) => {
    g.save();
    g.translate(X(x), Y(y));
    g.rotate(dir);
    g.beginPath();
    g.moveTo(-46, -26);
    g.lineTo(0, 26);
    g.lineTo(46, -26);
    g.lineTo(26, -26);
    g.lineTo(0, 6);
    g.lineTo(-26, -26);
    g.closePath();
    g.fill();
    g.restore();
  };
  for (let i = 0; i < 5; i++) {
    chevron(210 + i * 36, 250, 0.6);
    chevron(ARENA.w - 210 - i * 36, 250, -0.6);
    chevron(210 + i * 36, ARENA.h - 250, 2.5);
    chevron(ARENA.w - 210 - i * 36, ARENA.h - 250, -2.5);
  }

  tex.needsUpdate = true;
  return tex;
}

function sky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    glslVersion: THREE.GLSL3,
    uniforms: {
      top: { value: new THREE.Color("#3f556c") },
      horizon: { value: new THREE.Color("#d9c0a0") },
      sun: { value: new THREE.Vector3(0.78, 0.16, 0.18).normalize() },
    },
    vertexShader: `
      out vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      in vec3 vPos;
      uniform vec3 top;
      uniform vec3 horizon;
      uniform vec3 sun;
      out vec4 fragColor;
      void main() {
        vec3 dir = normalize(vPos);
        float h = smoothstep(-0.02, 0.55, dir.y);
        vec3 col = mix(horizon, top, h);
        float s = pow(max(dot(dir, sun), 0.0), 64.0);
        col += vec3(1.0, 0.62, 0.28) * s * 1.6;
        float haze = smoothstep(0.42, -0.08, dir.y);
        col = mix(col, horizon, haze * 0.42);
        fragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(170, 28, 18), mat);
  mesh.frustumCulled = false;
  return mesh;
}

function stackContainers(group: THREE.Group, x: number, z: number, seed: number) {
  const cols = ["#c4553a", "#3d6f8c", "#e4dccd", "#d09a3c"];
  let y = 0;
  for (let i = 0; i < 3; i++) {
    const ww = 1.15 + ((seed + i) % 3) * 0.35;
    const hh = 0.62 + ((seed + i * 2) % 2) * 0.28;
    const dd = 2.15 + (i % 2) * 0.4;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(ww, hh, dd),
      new THREE.MeshStandardMaterial({
        color: cols[(seed + i) % cols.length]!,
        roughness: 0.58,
        metalness: 0.22,
      }),
    );
    y += hh / 2;
    mesh.position.set(x + (i - 1) * 0.2, y, z + (i % 2) * 0.15);
    mesh.rotation.y = (seed % 2 === 0 ? 0.08 : -0.12) * i;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    y += hh / 2;
  }
}

function addHorizon(group: THREE.Group) {
  const halfW = (ARENA.w / 2) * SCALE;
  const halfH = (ARENA.h / 2) * SCALE;
  const reach = Math.hypot(halfW, halfH) + 18;
  const duneMat = new THREE.MeshStandardMaterial({ color: "#d9c4a4", roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.35;
    const r = reach + (i % 3) * 4;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), duneMat);
    dune.scale.set(10 + (i % 3) * 2.4, 2.6 + (i % 2) * 0.7, 7.2);
    dune.position.set(Math.cos(a) * r, -0.7, Math.sin(a) * r);
    dune.receiveShadow = true;
    group.add(dune);
  }

  const hangarMat = concrete("#8a837c", 0.8);
  for (const z of [-halfH - 8.2, halfH + 8.2]) {
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.5, 4.4), hangarMat);
    hangar.position.set(0, 1.25, z);
    hangar.castShadow = true;
    hangar.receiveShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(10.55, 0.26, 4.46),
      new THREE.MeshStandardMaterial({ color: "#e3924a", roughness: 0.45, metalness: 0.15 }),
    );
    band.position.y = 0.55;
    hangar.add(band);
    group.add(hangar);
  }

  stackContainers(group, halfW + 7.5, -halfH + 2, 1);
  stackContainers(group, -halfW - 7.2, halfH - 1, 2);
  stackContainers(group, halfW + 6, halfH + 5.5, 3);
  stackContainers(group, -halfW - 6.5, -halfH - 5, 4);

  const rampMat = concrete("#b7aa96", 0.9);
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 2.3), rampMat);
    ramp.position.set(side * (halfW + 3.3), 0.62, side * 4.2);
    ramp.rotation.z = -side * 0.42;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
  }

  const mastMat = new THREE.MeshStandardMaterial({ color: "#5e656c", metalness: 0.62, roughness: 0.32 });
  const dishMat = new THREE.MeshStandardMaterial({
    color: "#d5dbe2",
    metalness: 0.7,
    roughness: 0.22,
    side: THREE.DoubleSide,
  });
  for (const [x, z] of [
    [halfW + 11, -4],
    [-halfW - 11, 6],
  ] as const) {
    const rig = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 5.2, 8), mastMat);
    mast.position.y = 2.6;
    mast.castShadow = true;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 10, 0, Math.PI), dishMat);
    dish.rotation.z = Math.PI / 2.4;
    dish.position.y = 5.05;
    rig.add(mast, dish);
    rig.position.set(x, 0, z);
    group.add(rig);
  }
}

function yardDressing(group: THREE.Group) {
  const halfW = (ARENA.w / 2) * SCALE;
  const halfH = (ARENA.h / 2) * SCALE;
  const pipeMat = new THREE.MeshStandardMaterial({ color: "#5c5146", metalness: 0.48, roughness: 0.42 });
  const rust = new THREE.MeshStandardMaterial({ color: "#8a4530", roughness: 0.74, metalness: 0.18 });
  const steel = new THREE.MeshStandardMaterial({ color: "#3a424c", metalness: 0.62, roughness: 0.34 });

  for (const z of [-halfH - 1.2, halfH + 1.2]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, halfW * 1.55, 8), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 0.42, z);
    pipe.castShadow = true;
    group.add(pipe);
  }

  const heapGeo = new THREE.ConeGeometry(1.15, 1.35, 5);
  const heaps: [number, number][] = [
    [halfW + 3.4, -halfH + 3.2],
    [-halfW - 3.2, halfH - 2.6],
    [halfW - 1.4, halfH + 3.8],
    [-halfW + 2.2, -halfH - 3.5],
  ];
  heaps.forEach(([x, z], i) => {
    const heap = new THREE.Mesh(heapGeo, i % 2 === 0 ? rust : pipeMat);
    heap.position.set(x, 0.5, z);
    heap.rotation.y = i * 0.7;
    heap.castShadow = true;
    group.add(heap);
  });

  const gantry = new THREE.Group();
  for (const x of [-6.4, 6.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.16), steel);
    leg.position.set(x, 2.2, 0);
    gantry.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.2, 0.2), steel);
  beam.position.y = 4.35;
  const copper = new THREE.Mesh(
    new THREE.BoxGeometry(13.7, 0.07, 0.24),
    new THREE.MeshStandardMaterial({ color: "#e3924a", roughness: 0.42, metalness: 0.22 }),
  );
  copper.position.y = 4.48;
  gantry.add(beam, copper);
  gantry.position.set(0, 0, -halfH - 6.2);
  group.add(gantry);

  const gantryFar = gantry.clone();
  gantryFar.position.set(0, 0, halfH + 6.2);
  gantryFar.rotation.y = Math.PI;
  group.add(gantryFar);

  for (let i = 0; i < 4; i++) {
    const z = -halfH * 0.72 + i * (halfH * 0.48);
    stackContainers(group, halfW + 7.2, z, i + 6);
    stackContainers(group, -halfW - 7.2, -z, i + 2);
  }
}

function yardDust(group: THREE.Group) {
  const n = 140;
  const pos = new Float32Array(n * 3);
  const spanX = ARENA.w * SCALE * 0.42;
  const spanZ = ARENA.h * SCALE * 0.42;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spanX * 2;
    pos[i * 3 + 1] = 0.35 + Math.random() * 2.8;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spanZ * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: "#f3e2c8",
      size: 0.05,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  pts.name = "yard-dust";
  pts.frustumCulled = false;
  group.add(pts);
}

function yardLamps(group: THREE.Group) {
  const poleMat = new THREE.MeshStandardMaterial({ color: "#3a4046", metalness: 0.55, roughness: 0.38 });
  const headMat = new THREE.MeshStandardMaterial({
    color: "#fff1d2",
    emissive: "#ffc98a",
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  const spots = [0.14, 0.32, 0.5, 0.68, 0.86];
  for (const t of spots) {
    const x = ARENA.w * t;
    for (const y of [22, ARENA.h - 22]) {
      const rig = new THREE.Group();
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.1, 6), poleMat);
      mast.position.y = 1.05;
      mast.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.22), headMat);
      head.position.set(0, 2.05, 0.42);
      rig.add(mast, head);
      rig.position.set(toX(x), 1.75, toZ(y));
      if (y > ARENA.h / 2) rig.rotation.y = Math.PI;
      group.add(rig);
      if (t === 0.32 || t === 0.5 || t === 0.68) {
        const light = new THREE.PointLight("#ffc98a", 2.4, 14, 2);
        light.position.set(toX(x), 3.55, toZ(y));
        group.add(light);
      }
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(1.7, 18),
        new THREE.MeshBasicMaterial({ color: "#ffc98a", transparent: true, opacity: 0.16, depthWrite: false }),
      );
      pool.rotation.x = -Math.PI / 2;
      const inward = y < ARENA.h / 2 ? 90 : -90;
      pool.position.set(toX(x), 0.03, toZ(y + inward));
      group.add(pool);
    }
  }
}

export type ArenaVisual = {
  group: THREE.Group;
  colliders: THREE.Object3D[];
};

export function createArena(): ArenaVisual {
  const group = new THREE.Group();
  const colliders: THREE.Object3D[] = [];
  group.add(sky());

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(ARENA.w * SCALE + 40, 0.9, ARENA.h * SCALE + 40),
    concrete("#7d6e5c", 1),
  );
  apron.position.y = -0.62;
  apron.receiveShadow = true;
  group.add(apron);

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(ARENA.w * SCALE, 0.4, ARENA.h * SCALE),
    new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.93, metalness: 0.02 }),
  );
  ground.position.y = -0.2;
  ground.receiveShadow = true;
  group.add(ground);
  colliders.push(ground);

  const capMat = concrete("#d7cebe", 0.72);
  const rimMat = concrete("#6e6558", 0.9);
  const blockMat = concrete("#877866", 0.86);
  const lowMat = concrete("#9a8b74", 0.84);
  const accents = ["#b4633e", "#3c6c86", "#c49a4a", "#4f6d5c"];
  const accentMats = accents.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.18 }));
  const stripeMat = new THREE.MeshStandardMaterial({ color: "#e3924a", roughness: 0.5, metalness: 0.1 });
  const metal = new THREE.MeshStandardMaterial({ color: "#2a2e33", metalness: 0.55, roughness: 0.4 });

  WALLS.forEach((wall, index) => {
    const { h, kind } = classify(wall, index);
    const ww = wall.w * SCALE;
    const dd = wall.h * SCALE;
    const mat = kind === "rim" ? rimMat : kind === "block" || kind === "tower" ? blockMat : lowMat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(ww, h, dd), mat);
    mesh.position.set(toX(wall.x + wall.w / 2), h / 2, toZ(wall.y + wall.h / 2));
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.1, 0.1, dd + 0.1), capMat);
    cap.position.y = h / 2 + 0.05;
    cap.castShadow = true;
    mesh.add(cap);

    if (kind === "block") {
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(ww * 0.66, 0.72, dd * 0.66),
        accentMats[index % accentMats.length]!,
      );
      roof.position.y = h / 2 + 0.42;
      roof.castShadow = true;
      mesh.add(roof);
    }
    if (kind === "tower") {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.15, 6), metal);
      mast.position.y = h / 2 + 0.62;
      const flagColor = index % 2 === 0 ? "#5ee0c8" : "#e3924a";
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.26),
        new THREE.MeshStandardMaterial({ color: flagColor, side: THREE.DoubleSide, roughness: 0.6 }),
      );
      flag.position.set(0.22, h / 2 + 1.02, 0);
      mesh.add(mast, flag);
    }
    if (kind === "rim") {
      const hazard = new THREE.Mesh(new THREE.BoxGeometry(ww * 0.98, 0.07, 0.09), stripeMat);
      hazard.position.set(0, h * 0.42, Math.sign(wall.y + wall.h / 2 - ARENA.h / 2) * (dd / 2 - 0.02) || dd / 2);
      mesh.add(hazard);
    }
    if (kind === "low") {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.12, ww * 0.92), 0.07, 0.08), stripeMat);
      stripe.position.set(0, h / 2 - 0.02, dd / 2 - 0.02);
      mesh.add(stripe);
    }
    group.add(mesh);
    colliders.push(mesh);
  });

  const corners: [number, number, string][] = [
    [22, 22, "#5ee0c8"],
    [ARENA.w - 22, 22, "#e3924a"],
    [22, ARENA.h - 22, "#5ee0c8"],
    [ARENA.w - 22, ARENA.h - 22, "#e3924a"],
  ];
  for (const [x, y, color] of corners) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.86, 3.35, 0.86), blockMat);
    tower.position.set(toX(x), 1.675, toZ(y));
    tower.castShadow = true;
    tower.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 1.02), capMat);
    cap.position.y = 1.74;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 8),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.3 }),
    );
    lamp.position.y = 1.95;
    tower.add(cap, lamp);
    group.add(tower);
    colliders.push(tower);
  }

  addHorizon(group);
  yardDressing(group);
  yardLamps(group);
  yardDust(group);
  group.updateMatrixWorld(true);
  return { group, colliders };
}
