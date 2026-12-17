import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  INK,
  PAPER,
  RUST,
  RUST_DARK,
  SAND,
  SAND_DEEP,
  SHADE,
  SKY_HORIZON,
  SKY_MID,
  SKY_TOP,
  SOLAR,
  STAIN,
  STEEL,
  SUN,
} from "./colors";
import { Battle } from "./Battle";

const _sun = new THREE.Vector3();

function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        glslVersion: THREE.GLSL3,
        uniforms: {
          top: { value: SKY_TOP },
          mid: { value: SKY_MID },
          horizon: { value: SKY_HORIZON },
        },
        vertexShader: `
          out vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          in vec3 vDir;
          uniform vec3 top;
          uniform vec3 mid;
          uniform vec3 horizon;
          out vec4 fragColor;
          void main() {
            float h = normalize(vDir).y;
            vec3 color = mix(horizon, mid, smoothstep(-0.08, 0.28, h));
            color = mix(color, top, smoothstep(0.22, 0.9, h));
            fragColor = vec4(color, 1.0);
          }
        `,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh frustumCulled={false} material={material}>
      <sphereGeometry args={[80, 28, 16]} />
    </mesh>
  );
}

function Dunes() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(72, 72, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ripple = Math.sin(x * 0.22) * Math.cos(z * 0.18) * 0.28;
      const swell = Math.sin(x * 0.06 + z * 0.05) * 0.7;
      const rim = Math.min(1, Math.max(0, (Math.hypot(x, z) - 16) / 18));
      pos.setY(i, ripple + swell * (0.25 + rim));
      const grain = Math.sin(x * 1.7 + z * 0.4) * Math.cos(z * 1.3);
      tint.copy(SAND);
      if (grain > 0.82) tint.lerp(STAIN, 0.6);
      else if (ripple < -0.12) tint.lerp(SHADE, 0.18);
      else tint.lerp(SAND_DEEP, rim * 0.35);
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.94} metalness={0.02} />
    </mesh>
  );
}

function Scrap() {
  const rust = useMemo(
    () => new THREE.MeshStandardMaterial({ color: RUST, roughness: 0.68, metalness: 0.28 }),
    [],
  );
  const rustDark = useMemo(
    () => new THREE.MeshStandardMaterial({ color: RUST_DARK, roughness: 0.74, metalness: 0.22 }),
    [],
  );
  const steel = useMemo(
    () => new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.48, metalness: 0.55 }),
    [],
  );
  const ink = useMemo(
    () => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.8, metalness: 0.1 }),
    [],
  );
  const paper = useMemo(
    () => new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.86, metalness: 0.02 }),
    [],
  );
  const solar = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: SOLAR,
        emissive: SOLAR,
        emissiveIntensity: 0.35,
        roughness: 0.4,
        metalness: 0.15,
      }),
    [],
  );
  const cloth = useMemo(
    () => new THREE.MeshStandardMaterial({ color: SHADE, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
    [],
  );
  useEffect(
    () => () => {
      rust.dispose();
      rustDark.dispose();
      steel.dispose();
      ink.dispose();
      paper.dispose();
      solar.dispose();
      cloth.dispose();
    },
    [rust, rustDark, steel, ink, paper, solar, cloth],
  );

  return (
    <group>
      <mesh position={[-7.2, 0.7, 2.4]} castShadow receiveShadow material={rust}>
        <boxGeometry args={[2.2, 1.4, 1.6]} />
      </mesh>
      <mesh position={[-6.4, 1.85, 2.1]} castShadow material={rustDark}>
        <boxGeometry args={[1.3, 0.9, 1.1]} />
      </mesh>
      <mesh position={[-8.1, 1.55, 3.2]} rotation={[0, 0.4, 0.15]} castShadow material={steel}>
        <boxGeometry args={[1.8, 0.12, 1.1]} />
      </mesh>

      <mesh position={[6.6, 0.55, -3.2]} castShadow receiveShadow material={steel}>
        <cylinderGeometry args={[0.48, 0.5, 1.1, 8]} />
      </mesh>
      <mesh position={[7.5, 0.55, -2.4]} castShadow receiveShadow material={rust}>
        <cylinderGeometry args={[0.48, 0.5, 1.1, 8]} />
      </mesh>
      <mesh position={[6.9, 0.55, -2.1]} castShadow receiveShadow material={ink}>
        <cylinderGeometry args={[0.42, 0.46, 1.1, 8]} />
      </mesh>

      <mesh position={[4.2, 0.9, 5.6]} rotation={[0.15, -0.6, 0.4]} castShadow material={paper}>
        <boxGeometry args={[2.4, 0.08, 1.3]} />
      </mesh>
      <mesh position={[3.4, 0.55, 6.4]} castShadow material={rustDark}>
        <boxGeometry args={[0.9, 1.1, 0.7]} />
      </mesh>

      <group position={[-2.4, 0, -6.8]} rotation={[0, 0.5, 0]}>
        <mesh position={[0, 1.15, 0]} castShadow material={ink}>
          <cylinderGeometry args={[0.06, 0.08, 2.3, 6]} />
        </mesh>
        <mesh position={[2.2, 1.15, 0]} castShadow material={ink}>
          <cylinderGeometry args={[0.06, 0.08, 2.3, 6]} />
        </mesh>
        <mesh position={[1.1, 2.15, 0]} rotation={[0.15, 0, 0]} castShadow material={solar}>
          <boxGeometry args={[2.8, 0.08, 1.5]} />
        </mesh>
      </group>

      <group position={[1.5, 0, -1.2]}>
        <mesh position={[-1.6, 1.3, 0]} castShadow material={ink}>
          <cylinderGeometry args={[0.05, 0.07, 2.6, 6]} />
        </mesh>
        <mesh position={[1.6, 1.3, 0]} castShadow material={ink}>
          <cylinderGeometry args={[0.05, 0.07, 2.6, 6]} />
        </mesh>
        <mesh position={[0, 2.45, 0]} castShadow receiveShadow material={cloth}>
          <cylinderGeometry args={[2.3, 2.3, 0.08, 16]} />
        </mesh>
      </group>

      <mesh position={[-4.5, 0.18, -2.2]} rotation={[Math.PI / 2, 0, 0.3]} castShadow material={ink}>
        <torusGeometry args={[0.55, 0.16, 8, 14]} />
      </mesh>
      <mesh position={[8.4, 0.42, 3.1]} rotation={[0, 0.2, 0]} castShadow material={steel}>
        <boxGeometry args={[1.6, 0.84, 0.7]} />
      </mesh>
    </group>
  );
}

function SunLight({ still }: { still: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useRef<THREE.Object3D>(null);
  const sun = useRef<THREE.Mesh>(null);
  const sunMat = useMemo(() => new THREE.MeshBasicMaterial({ color: SUN, toneMapped: false }), []);
  useEffect(() => () => sunMat.dispose(), [sunMat]);

  useFrame(({ clock }) => {
    const t = still ? 0.9 : clock.elapsedTime * 0.07;
    const sweep = Math.sin(t) * 0.95;
    _sun.set(Math.cos(sweep) * 26, 11 + Math.cos(sweep * 0.6) * 8, Math.sin(sweep) * 18);
    if (light.current) {
      light.current.position.copy(_sun);
      if (target.current) light.current.target = target.current;
    }
    if (sun.current) sun.current.position.copy(_sun);
  });

  return (
    <>
      <directionalLight
        ref={light}
        castShadow
        intensity={2.6}
        color={SUN}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={2}
        shadow-camera-far={70}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0004}
      />
      <object3D ref={target} />
      <mesh ref={sun} material={sunMat}>
        <sphereGeometry args={[1.35, 20, 16]} />
      </mesh>
    </>
  );
}

export function Yard({ still }: { still: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      style={{ width: "100%", height: "100%", display: "block" }}
      camera={{ position: [0, 6, 14], fov: 42, near: 0.1, far: 180 }}
      gl={{
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.setClearColor(SKY_HORIZON, 1);
      }}
    >
      <color attach="background" args={[SKY_HORIZON]} />
      <fog attach="fog" args={[SKY_HORIZON, 32, 74]} />
      <hemisphereLight args={[SKY_MID, SAND_DEEP, 0.55]} />
      <ambientLight intensity={0.18} color={PAPER} />
      <Sky />
      <Dunes />
      <Scrap />
      <SunLight still={still} />
      <Battle still={still} />
    </Canvas>
  );
}
