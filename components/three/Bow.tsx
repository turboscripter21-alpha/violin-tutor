"use client";
import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { bowContact, STRING_TILT } from "./FingerboardMath";
import { ModelBoundary } from "./ModelBoundary";
import { noteStateAt } from "@/lib/timeline";
import type { SceneProps } from "./sceneTypes";

/**
 * Bow local frame (shared by bow.glb and the procedural bow):
 * +X runs frog -> tip, the hair lies along y = 0, the stick is above it (+Y).
 * bow.glb (3DAssets.dev, CC0) already uses this frame: frog at x≈0, tip at x≈0.744.
 */
export const BOW_GLB = "/models/bow.glb";
const HAIR_FROG_X = 0.065;
const HAIR_TIP_X = 0.725;
const HAIR_Y = 0.002; // underside of the hair ribbon in bow.glb

const BASE = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)),
);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const smooth = (x: number) => x * x * (3 - 2 * x);
const CROSS_TIME = 0.09; // seconds the bow takes to roll to a new string

function ProceduralBow() {
  const stick = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const x = -0.04 + (0.78 * i) / 20;
      const u = i / 20;
      // camber: the stick bends slightly towards the hair in the middle
      pts.push(new THREE.Vector3(x, 0.019 - 0.008 * u - 0.004 * Math.sin(Math.PI * u), 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0036, 8, false);
  }, []);
  return (
    <group>
      <mesh geometry={stick} castShadow>
        <meshStandardMaterial color="#6b3413" roughness={0.4} />
      </mesh>
      <mesh position={[(HAIR_FROG_X + HAIR_TIP_X) / 2 - 0.01, 0.0026, 0]}>
        <boxGeometry args={[HAIR_TIP_X - HAIR_FROG_X + 0.03, 0.0012, 0.009]} />
        <meshStandardMaterial color="#f3ecd9" roughness={0.9} />
      </mesh>
      <mesh position={[0.02, 0.009, 0]}>
        <boxGeometry args={[0.05, 0.018, 0.011]} />
        <meshStandardMaterial color="#141110" roughness={0.35} />
      </mesh>
      <mesh position={[0.045, 0.004, 0]}>
        <boxGeometry args={[0.004, 0.008, 0.0115]} />
        <meshStandardMaterial color="#c9ccd2" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0.738, 0.007, 0]}>
        <boxGeometry args={[0.012, 0.014, 0.008]} />
        <meshStandardMaterial color="#f1ead8" roughness={0.5} />
      </mesh>
      <mesh position={[-0.05, 0.019, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0035, 0.0035, 0.02, 12]} />
        <meshStandardMaterial color="#c9ccd2" metalness={0.9} roughness={0.25} />
      </mesh>
    </group>
  );
}

function GlbBow() {
  const { scene } = useGLTF(BOW_GLB);
  const obj = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    return c;
  }, [scene]);
  return <primitive object={obj} />;
}

export default function Bow({ notes, getTime }: SceneProps) {
  const group = useRef<THREE.Group>(null);
  const state = useRef({ str: notes[0]?.stringIndex ?? 1, lift: 0.01 });
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const off = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g || !notes.length) return;
    const t = getTime();
    const st = noteStateAt(notes, t);
    const cur = st.current;
    const last = st.index >= 0 ? notes[st.index] : null;

    // Bow position along the hair (0 = frog, 1 = tip)
    let s: number;
    if (cur) s = cur.bowStart + (cur.bowEnd - cur.bowStart) * st.progress;
    else if (last) s = last.bowEnd;
    else s = notes[0].bowStart;

    // String (fractional while crossing)
    let target = cur?.stringIndex ?? last?.stringIndex ?? notes[0].stringIndex;
    const nxt = st.next;
    if (nxt && nxt.stringIndex !== target && nxt.time - t < CROSS_TIME) {
      const k = smooth(Math.min(1, Math.max(0, 1 - (nxt.time - t) / CROSS_TIME)));
      target = target + (nxt.stringIndex - target) * k;
    }
    const S = state.current;
    const ease = 1 - Math.exp(-Math.min(dt, 0.1) * 30);
    S.str += (target - S.str) * ease;
    const liftTarget = cur ? 0 : 0.006;
    S.lift += (liftTarget - S.lift) * (1 - Math.exp(-Math.min(dt, 0.1) * 12));

    const i0 = Math.max(0, Math.min(3, Math.floor(S.str)));
    const i1 = Math.min(3, i0 + 1);
    const f = S.str - i0;
    bowContact(i0, a);
    bowContact(i1, b);
    a.lerp(b, f);
    a.z += 0.0006 + S.lift;
    const tilt = STRING_TILT[i0] + (STRING_TILT[i1] - STRING_TILT[i0]) * f;

    q.setFromAxisAngle(Y_AXIS, tilt).multiply(BASE);
    const hx = HAIR_FROG_X + s * (HAIR_TIP_X - HAIR_FROG_X);
    off.set(hx, HAIR_Y, 0).applyQuaternion(q);
    g.quaternion.copy(q);
    g.position.copy(a).sub(off);
  });

  return (
    <group ref={group}>
      <ModelBoundary fallback={<ProceduralBow />}>
        <Suspense fallback={<ProceduralBow />}>
          <GlbBow />
        </Suspense>
      </ModelBoundary>
    </group>
  );
}
