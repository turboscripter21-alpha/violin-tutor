"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import ViolinModel from "@/components/three/ViolinModel";
import Strings from "@/components/three/Strings";
import GoldenDots from "@/components/three/GoldenDots";
import Bow from "@/components/three/Bow";
import { buildSong } from "@/lib/songs";
import { parseNotation } from "@/lib/notation";

/** Camera keyframes along the page scroll (0 = top, 1 = end of the story). */
const KEYS: { p: number; pos: [number, number, number]; target: [number, number, number]; spin: number }[] = [
  { p: 0, pos: [0.42, 0.42, 0.36], target: [0, 0.03, -0.12], spin: 0.5 }, // hero: whole violin, angled
  { p: 0.18, pos: [0.07, 0.26, -0.04], target: [0, 0.06, -0.25], spin: 0 }, // "See it": fingerboard + golden dots
  { p: 0.43, pos: [0.02, 0.12, 0.3], target: [0, 0.07, -0.03], spin: 0 }, // "Bow it": bow on the strings
  { p: 0.68, pos: [0.12, 0.42, 0.26], target: [0, 0.03, -0.15], spin: 0 }, // "Play it": player view
  { p: 1, pos: [0.6, 0.34, 0.12], target: [0, 0.03, -0.12], spin: -0.35 }, // "Any song": side view
];
const ease = (t: number) => t * t * (3 - 2 * t);

function Rig({ progress }: { progress: React.RefObject<number> }) {
  const { camera, invalidate, size } = useThree();
  // centre the violin in the right part of the screen (text sits on the left)
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const shift = size.width > 700 ? size.width * 0.62 : 0;
    if (shift) cam.setViewOffset(size.width + shift, size.height, 0, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  const group = useRef<THREE.Group>(null);
  const tgt = useMemo(() => new THREE.Vector3(), []);
  const cur = useRef(0);
  useEffect(() => {
    const on = () => invalidate();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [invalidate]);
  useFrame((_, dt) => {
    const want = progress.current ?? 0;
    cur.current += (want - cur.current) * Math.min(1, dt * 6);
    if (Math.abs(want - cur.current) > 0.0005) invalidate();
    const p = Math.min(1, Math.max(0, cur.current));
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = ease((p - a.p) / (b.p - a.p));
    camera.position.set(...(a.pos.map((v, k) => v + (b.pos[k] - v) * t) as [number, number, number]));
    tgt.set(...(a.target.map((v, k) => v + (b.target[k] - v) * t) as [number, number, number]));
    camera.lookAt(tgt);
    if (group.current) group.current.rotation.z = a.spin + (b.spin - a.spin) * t;
  });
  return <group ref={group} />;
}

/**
 * The home page's 3D violin. Scrolling drives the camera through close-ups and also
 * "plays" a short tune: the bow and golden finger dots follow the scroll position.
 */
export default function ScrollViolin({ progress, dark }: { progress: React.RefObject<number>; dark: boolean }) {
  const song = useMemo(
    () =>
      buildSong(
        "demo",
        "demo",
        "demo",
        parseNotation("D4:1v E4:1 F#4:1 G4:1 | A4:1 B4:1 C#5:1 D5:1 | E5:1 D5:1 C#5:1 B4:1 | A4:2 F#4:2 | G3:1 B3:1 D4:1 G4:1 | A4:4", 72),
        { bpm: 72 },
      ),
    [],
  );
  const getTime = () => Math.min(1, Math.max(0, progress.current ?? 0)) * song.duration * 0.98;
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ fov: 36, near: 0.01, far: 10, position: [0.42, 0.42, 0.36] }}
      gl={{ antialias: true, alpha: true }}
      style={{ background: "transparent" }}
      aria-hidden
    >
      <ambientLight intensity={dark ? 0.4 : 0.6} />
      <directionalLight position={[0.4, 0.9, 0.5]} intensity={dark ? 1.6 : 2.1} />
      <directionalLight position={[-0.6, 0.4, -0.4]} intensity={0.6} color="#b9c7ff" />
      <Environment resolution={64}>
        <Lightformer form="rect" intensity={2.2} position={[0, 2, 0]} rotation-x={Math.PI / 2} scale={[4, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffe2b8" position={[2, 1, 1]} rotation-y={-Math.PI / 2} scale={[3, 2, 1]} />
      </Environment>
      <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <ViolinModel />
        <Strings notes={song.notes} getTime={getTime} />
        <GoldenDots notes={song.notes} getTime={getTime} />
        <Bow notes={song.notes} getTime={getTime} />
      </group>
      <ContactShadows position={[0, 0, -0.1]} opacity={dark ? 0.55 : 0.3} scale={1.4} blur={2.6} far={0.3} />
      <Rig progress={progress} />
    </Canvas>
  );
}
