"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Loader from "./Loader";
import { scrollLock, scrollState } from "@/lib/scrollStore";

// The whole WebGL bundle stays out of the server render and off the critical path.
const Scene = dynamic(() => import("./three/Scene"), { ssr: false });

export default function Stage() {
  const [glReady, setGlReady] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [gated, setGated] = useState(true);

  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setFontsReady(true);
    };
    document.fonts?.ready.then(done).catch(done);
    // Safety net: never let a font stall keep the gate closed.
    const t = window.setTimeout(done, 3000);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, []);

  // Hold the page at the pad while the gate is up.
  useEffect(() => {
    if (gated) {
      scrollLock.stop();
      window.scrollTo(0, 0);
    } else {
      scrollLock.start();
      scrollState.ready = true;
    }
  }, [gated]);

  const onDone = useCallback(() => setGated(false), []);
  const onGlReady = useCallback(() => setGlReady(true), []);

  return (
    <>
      <Scene onReady={onGlReady} />
      <Loader ready={glReady && fontsReady} onDone={onDone} />
    </>
  );
}
