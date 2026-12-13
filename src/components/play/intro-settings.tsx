"use client";

import { useEffect, useRef, useState } from "react";
import { MUSIC } from "./audio.js";
import { DEF, PRESETS, loadSettings, saveSettings } from "./settings.js";
import { startPreview, type Look } from "./look-preview";

type Settings = typeof DEF;

const STYLES = [["ink", "Ink"], ["halftone", "Halftone"], ["sketch", "Sketch"]] as const;
const PALETTES = [["slate", "Slate"], ["moonlit", "Moonlit"], ["paper", "Paper"]] as const;
const SLIDERS = [
  ["outline", "Ink outline", 0, 3, 0.1],
  ["dot", "Dot or hatch size", 3, 14, 0.5],
  ["offset", "Color offset", 0, 6, 0.5],
  ["grain", "Paper grain", 0, 0.3, 0.01],
] as const;

/**
 * The intro's settings card: pick the look and music before entering, with a
 * live 2D preview. Picks are saved as the game's settings (play-settings),
 * so the world starts with them; the in-game Settings menu still works.
 */
export function IntroSettings(props: {
  apply: (s: Settings) => void;
  listen: (on: boolean) => void;
}) {
  const [s, setS] = useState<Settings>(DEF);
  const [listening, setListening] = useState(false);
  const [more, setMore] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const look = useRef<Look>(DEF);

  // saved picks (from an earlier visit) replace the defaults after hydration
  useEffect(() => {
    const saved = loadSettings();
    look.current = saved;
    setS(saved); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    if (!cv.current) return;
    const p = startPreview(cv.current, () => look.current);
    return p.stop;
  }, []);

  const update = (patch: Partial<Settings>) => {
    const next = { ...s, ...patch };
    look.current = next;
    setS(next);
    saveSettings(next);
    props.apply(next);
  };

  const seg = (key: "style" | "palette" | "music", opts: readonly (readonly [string, string])[], on?: (v: string) => Partial<Settings>) => (
    <div className="i-seg" role="group">
      {opts.map(([v, n]) => (
        <button key={v} type="button" aria-pressed={s[key] === v} onClick={() => update(on ? on(v) : { [key]: v })}>
          {n}
        </button>
      ))}
    </div>
  );

  // Two pages share one fixed-size card (the taller one sets its height), so
  // opening "More options" never resizes the card or moves the Play button.
  return (
    <section className="i-card" aria-label="Look and sound">
      <canvas ref={cv} className="i-preview" aria-label="Preview of the chosen look" role="img" />
      <div className="i-pages">
        <div className="i-page" inert={more} data-on={!more}>
          <div className="i-row">
            <span>Style</span>
            {seg("style", STYLES, (v) => ({ style: v, ...PRESETS[v as keyof typeof PRESETS] }))}
          </div>
          <div className="i-row">
            <span>Palette</span>
            {seg("palette", PALETTES)}
          </div>
          <div className="i-row">
            <span>
              Music
              <button
                type="button"
                className="i-listen"
                aria-pressed={listening}
                onClick={() => {
                  props.listen(!listening);
                  setListening(!listening);
                }}
              >
                {listening ? "Stop" : "Listen"}
              </button>
            </span>
            {seg("music", Object.entries(MUSIC).map(([id, m]) => [id, m.name] as const))}
          </div>
          <button type="button" className="i-link" onClick={() => setMore(true)}>
            More options <span aria-hidden>→</span>
          </button>
        </div>
        <div className="i-page" inert={!more} data-on={more}>
          {SLIDERS.map(([k, label, min, max, step]) => (
            <label key={k} className="i-slider">
              <span>
                {label} <output>{(+s[k]).toFixed(k === "grain" ? 2 : 1)}</output>
              </span>
              <input type="range" min={min} max={max} step={step} value={s[k]} onChange={(e) => update({ [k]: +e.target.value })} />
            </label>
          ))}
          <label className="i-chk">
            <input type="checkbox" checked={s.twos} onChange={(e) => update({ twos: e.target.checked })} /> Animate on twos
          </label>
          <div className="i-foot">
            <button type="button" className="i-link" onClick={() => setMore(false)}>
              <span aria-hidden>←</span> Back
            </button>
            <button type="button" className="i-link" onClick={() => update({ ...DEF })}>
              Reset
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
