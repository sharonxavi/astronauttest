"use client";

import { Component, Suspense, type ReactNode } from "react";
import AstronautPrimitive from "./AstronautPrimitive";
import AstronautModel from "./AstronautModel";

/**
 * If the GLB fails - network, decoder, or a WebGL quirk - fall back to the
 * primitive build rather than leaving a hole where the astronaut should be.
 */
class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("[orbit] astronaut model failed, using primitive fallback:", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function Astronaut({ reduce = false }: { reduce?: boolean }) {
  const fallback = <AstronautPrimitive reduce={reduce} />;
  return (
    <ModelBoundary fallback={fallback}>
      {/* The primitive stands in while the 10 MB GLB streams. */}
      <Suspense fallback={fallback}>
        <AstronautModel reduce={reduce} />
      </Suspense>
    </ModelBoundary>
  );
}
