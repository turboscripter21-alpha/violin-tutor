"use client";
import { Component, type ReactNode } from "react";

/** Renders `fallback` if a glTF fails to load or parse. */
export class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[violin-tutor] model failed to load, using procedural fallback", err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
