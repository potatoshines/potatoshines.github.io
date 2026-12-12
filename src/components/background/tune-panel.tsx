"use client";

import { useState } from "react";
import { starfield, type StarfieldConfig } from "./config";
import { clearTuned, saveTuned } from "./tune-storage";

type NumKey = Exclude<keyof StarfieldConfig, "cursor">;

const SLIDERS: { key: NumKey; label: string; min: number; max: number; step: number; unit?: string }[] = [
  { key: "intensity", label: "Intensity", min: 0.1, max: 1.5, step: 0.01 },
  { key: "speed", label: "Speed", min: 0, max: 1, step: 0.01 },
  { key: "polygon", label: "Polygon", min: 15, max: 120, step: 1, unit: "px" },
  { key: "halo", label: "Halo", min: 30, max: 220, step: 1, unit: "px" },
  { key: "haloStars", label: "Halo stars", min: 0, max: 1, step: 0.01 },
  { key: "resting", label: "Resting dots", min: 0, max: 0.6, step: 0.005 },
];

const configText = (c: StarfieldConfig) =>
  `export const starfield = {\n${Object.entries(c)
    .map(([k, v]) => `  ${k}: ${v},`)
    .join("\n")}\n};`;

/** Hidden tuning panel. Visit any page with ?tune to open it. */
export default function TunePanel({
  initial,
  onChange,
}: {
  initial: StarfieldConfig;
  onChange: (cfg: StarfieldConfig) => void;
}) {
  const [cfg, setCfg] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(true);

  const set = (next: StarfieldConfig) => {
    setCfg(next);
    saveTuned(next);
    onChange(next);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(configText(cfg)).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <aside
      data-no-ripple
      aria-label="Background tuning"
      className="fixed right-4 bottom-4 z-50 w-72 rounded-xl border border-hairline bg-bg/85 p-4 text-sm shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between">
        <strong className="font-medium">Background tuning</strong>
        <button type="button" onClick={() => setOpen(!open)} className="text-muted hover:text-text">
          {open ? "Hide" : "Show"}
        </button>
      </div>
      {open && (
        <>
          <div className="mt-3 grid gap-2.5">
            {SLIDERS.map(({ key, label, min, max, step, unit }) => (
              <label key={key} className="grid gap-1">
                <span className="flex justify-between text-muted">
                  {label}
                  <span className="text-text tabular-nums">
                    {cfg[key]}
                    {unit}
                  </span>
                </span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={cfg[key]}
                  onChange={(e) => set({ ...cfg, [key]: Number(e.target.value) })}
                  className="accent-accent"
                />
              </label>
            ))}
            <label className="flex items-center gap-2 text-muted">
              <input
                type="checkbox"
                checked={cfg.cursor}
                onChange={(e) => set({ ...cfg, cursor: e.target.checked })}
                className="accent-accent"
              />
              Cursor
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={copy}
              className="flex-1 rounded-lg bg-text px-3 py-2 font-medium text-bg"
            >
              {copied ? "Copied" : "Copy config"}
            </button>
            <button
              type="button"
              onClick={() => {
                clearTuned();
                set({ ...starfield });
                clearTuned();
              }}
              className="rounded-lg border border-hairline px-3 py-2 font-medium"
            >
              Reset
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Paste the copied object into <code>src/components/background/config.ts</code> and commit.
          </p>
        </>
      )}
    </aside>
  );
}
