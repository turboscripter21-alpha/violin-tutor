"use client";
import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import ViolinModel from "./ViolinModel";
import Strings from "./Strings";
import GoldenDots from "./GoldenDots";
import Bow from "./Bow";
import CameraRig from "./CameraPresets";
import type { CameraPreset, SceneProps } from "./sceneTypes";

function Invalidator({ tick }: { tick: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [tick, invalidate]);
  return null;
}

export interface ViolinSceneProps extends SceneProps {
  preset: CameraPreset;
  playing: boolean;
  /** Bump to force a redraw while paused (after seek, song change...). */
  tick: number;
  dark: boolean;
  onViolinGlb?: (loaded: boolean) => void;
  /** Width (px) of the side panel covering the right of the canvas. */
  panel?: number;
}

export default function ViolinScene({ notes, getTime, preset, playing, tick, dark, onViolinGlb, panel = 310 }: ViolinSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      frameloop={playing ? "always" : "demand"}
      camera={{ fov: 38, near: 0.01, far: 10, position: [0.12, 0.3, 0.3] }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      style={{ background: "transparent" }}
    >
      <Invalidator tick={tick} />
      <ambientLight intensity={dark ? 0.35 : 0.55} />
      <directionalLight
        position={[0.4, 0.9, 0.5]}
        intensity={dark ? 1.6 : 2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-0.6}
        shadow-camera-right={0.6}
        shadow-camera-top={0.6}
        shadow-camera-bottom={-0.6}
      />
      <directionalLight position={[-0.6, 0.4, -0.4]} intensity={0.6} color="#b9c7ff" />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2.2} position={[0, 2, 0]} rotation-x={Math.PI / 2} scale={[4, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffe2b8" position={[2, 1, 1]} rotation-y={-Math.PI / 2} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#c8d2ff" position={[-2, 1, -1]} rotation-y={Math.PI / 2} scale={[3, 2, 1]} />
      </Environment>

      {/* Violin space: +Y towards the scroll, +Z out of the top plate. */}
      <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <ViolinModel onGlb={onViolinGlb} />
        <Strings notes={notes} getTime={getTime} />
        <GoldenDots notes={notes} getTime={getTime} />
        <Bow notes={notes} getTime={getTime} />
      </group>
      <ContactShadows position={[0, 0, -0.1]} opacity={dark ? 0.6 : 0.35} scale={1.4} blur={2.6} far={0.3} />
      <CameraRig preset={preset} panel={panel} />
    </Canvas>
  );
}
