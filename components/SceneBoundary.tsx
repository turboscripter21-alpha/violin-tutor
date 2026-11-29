"use client";
import { Component, type ReactNode } from "react";

/** Catches WebGL / 3D failures so the rest of the player (fingering map, audio, mic) keeps working. */
export default class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div className="loading" role="status">
          3D view isn&apos;t available on this device (WebGL is off or unsupported). The fingering map, sound and listening still work.
        </div>
      );
    return this.props.children;
  }
}
