import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { INK, PAPER, RUST, RUST_DARK, SHADE, SOLAR, STEEL } from "./colors";

export function Hull({
  paint,
  bodyRef,
  turretRef,
  graceRef,
}: {
  paint: "you" | "scrap";
  bodyRef: (group: THREE.Group | null) => void;
  turretRef: (group: THREE.Group | null) => void;
  graceRef: (mesh: THREE.Mesh | null) => void;
}) {
  const shell = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: paint === "you" ? RUST : STEEL,
        roughness: 0.62,
        metalness: 0.32,
      }),
    [paint],
  );
  const plate = useMemo(
    () => new THREE.MeshStandardMaterial({ color: RUST_DARK, roughness: 0.7, metalness: 0.28 }),
    [],
  );
  const band = useMemo(
    () => new THREE.MeshStandardMaterial({ color: SHADE, roughness: 0.55, metalness: 0.2 }),
    [],
  );
  const solar = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: SOLAR,
        emissive: SOLAR,
        emissiveIntensity: 0.28,
        roughness: 0.4,
        metalness: 0.2,
      }),
    [],
  );
  const rubber = useMemo(
    () => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.9, metalness: 0.05 }),
    [],
  );
  const hub = useMemo(
    () => new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.4, metalness: 0.6 }),
    [],
  );
  const graceMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: PAPER,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    [],
  );

  useEffect(
    () => () => {
      shell.dispose();
      plate.dispose();
      band.dispose();
      solar.dispose();
      rubber.dispose();
      hub.dispose();
      graceMat.dispose();
    },
    [shell, plate, band, solar, rubber, hub, graceMat],
  );

  return (
    <group ref={bodyRef} scale={paint === "you" ? 1 : 0.78}>
      <mesh position={[0, 0.78, 0.08]} scale={[1.18, 0.58, 1.52]} castShadow material={shell}>
        <sphereGeometry args={[1, 20, 14]} />
      </mesh>
      <mesh position={[0, 0.62, 0.05]} scale={[1.22, 0.22, 1.48]} castShadow material={band}>
        <sphereGeometry args={[1, 16, 10]} />
      </mesh>
      <mesh position={[0, 0.46, -1.22]} castShadow material={plate}>
        <boxGeometry args={[0.95, 0.28, 0.42]} />
      </mesh>
      {paint === "you" ? (
        <mesh position={[0, 1.18, 0.05]} rotation={[-0.18, 0, 0]} castShadow material={solar}>
          <boxGeometry args={[1.15, 0.06, 0.72]} />
        </mesh>
      ) : null}
      <group ref={turretRef}>
        <mesh position={[0, 0.95, -1.25]} rotation={[Math.PI / 2, 0, 0]} castShadow material={plate}>
          <cylinderGeometry args={[0.22, 0.28, 0.16, 10]} />
        </mesh>
      </group>
      <mesh ref={graceRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} material={graceMat} visible={false}>
        <ringGeometry args={[1.2, 1.42, 24]} />
      </mesh>
      {[
        [-0.78, 0.32, -0.72],
        [0.78, 0.32, -0.72],
        [-0.78, 0.32, 0.78],
        [0.78, 0.32, 0.78],
      ].map((pos) => (
        <group key={pos.join(",")} position={pos as [number, number, number]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow material={rubber}>
            <cylinderGeometry args={[0.32, 0.32, 0.28, 12]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={hub}>
            <cylinderGeometry args={[0.14, 0.14, 0.3, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
