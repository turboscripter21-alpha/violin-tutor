"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { stringBridge, stringNut } from "./FingerboardMath";
import type { SceneProps } from "./sceneTypes";
import { noteStateAt } from "@/lib/timeline";

const RADII = [0.00085, 0.0007, 0.0006, 0.00042];
const COLORS = ["#d8c7a0", "#c9cdd4", "#d6d9de", "#eef0f3"];

function cylinderBetween(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8, 1);
  const m = new THREE.Matrix4();
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

/** The four strings (nut -> bridge -> tailpiece). The sounding string glows gold. */
export default function Strings({ notes, getTime }: SceneProps) {
  const geos = useMemo(
    () =>
      [0, 1, 2, 3].map((i) => {
        const nut = stringNut(i);
        const br = stringBridge(i);
        const tail = new THREE.Vector3((i - 1.5) * 0.0065, -0.052, 0.016);
        const peg = nut.clone().add(new THREE.Vector3(0, 0.012 + i * 0.012, -0.012));
        return [cylinderBetween(nut, br, RADII[i]), cylinderBetween(br, tail, RADII[i]), cylinderBetween(peg, nut, RADII[i])];
      }),
    [],
  );
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  useFrame(() => {
    const st = noteStateAt(notes, getTime());
    const active = st.current?.stringIndex ?? -1;
    mats.current.forEach((m, i) => {
      if (!m) return;
      const target = i === active ? 1.6 : 0;
      m.emissiveIntensity += (target - m.emissiveIntensity) * 0.25;
    });
  });
  return (
    <group>
      {geos.map((g, i) =>
        g.map((geo, j) => (
          <mesh key={`${i}-${j}`} geometry={geo}>
            <meshStandardMaterial
              ref={(m) => {
                if (m && j === 0) mats.current[i] = m;
              }}
              color={COLORS[i]}
              metalness={0.85}
              roughness={0.25}
              emissive="#ffb300"
              emissiveIntensity={0}
            />
          </mesh>
        )),
      )}
    </group>
  );
}
