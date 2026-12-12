"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { starfield, type StarfieldConfig } from "./config";
import { Starfield } from "./engine";
import { loadTuned } from "./tune-storage";

// Loaded only when the URL has ?tune, so visitors never download it.
const TunePanel = dynamic(() => import("./tune-panel"), { ssr: false });

/**
 * Starfield canvas for the home hero only. It sits behind the hero, spans the
 * full window width, and fades out at the bottom so it blends into the page.
 * The parent section must be `relative`.
 */
export function StarfieldBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Starfield | null>(null);
  const [tuning, setTuning] = useState<StarfieldConfig | null>(null);

  useEffect(() => {
    const tune = new URLSearchParams(location.search).has("tune");
    const cfg = tune ? loadTuned() : starfield;
    engine.current = new Starfield(ref.current!, cfg);
    // Reading the URL is only possible after mount; this is a one-time sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tune) setTuning(cfg);
    return () => engine.current?.destroy();
  }, []);

  return (
    <>
      <canvas
        ref={ref}
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 h-full w-screen -translate-x-1/2 [mask-image:linear-gradient(to_bottom,black_62%,transparent)]"
      />
      {tuning && (
        <TunePanel
          initial={tuning}
          onChange={(cfg) => engine.current?.update(cfg)}
        />
      )}
    </>
  );
}
