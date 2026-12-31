"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { about, education, site } from "@/content/site";
import { experience } from "@/content/experience";
import { projects } from "@/content/projects";
import { plain } from "@/lib/placeholder";
import { IntroSettings } from "./intro-settings";
import { startIntroStars } from "./intro-stars";
import "./play.css";

/**
 * Play mode: the floating Play button plus the 3D comic world it opens.
 * Design is locked (see the reference demo). The three.js engine lives in
 * ./game.js and is only downloaded on idle or when the button is hovered or
 * focused, so normal page loads don't pay for it.
 */

// Site content, shared with the game. Same source as the pages.
const content = {
  name: site.name,
  tagline: plain(site.tagline),
  about: about.body,
  projects: projects.map((p) => ({
    slug: p.slug,
    title: p.title,
    summary: plain(p.summary),
    tags: p.tags,
    href: `/projects#${p.slug}`,
  })),
  experience: experience.map((r) => ({
    title: r.title,
    org: r.org,
    dates: r.dates,
    points: r.points,
    // Short name for the road signs.
    sign: r.short,
  })),
  education: { degree: education.degree, dates: education.dates },
  links: [
    { label: "Email", href: `mailto:${site.email}` },
    { label: "GitHub", href: site.links.github },
    { label: "LinkedIn", href: site.links.linkedin },
  ],
};

type GameApi = {
  toggle: (origin?: Element) => Promise<void>;
  apply?: (s: object) => void;
  listen?: (on: boolean) => void;
};
let loading: Promise<GameApi> | null = null;

export function PlayMode() {
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const load = () =>
    (loading ??= import("./game").then((m) =>
      m.mount({ content, navigate: (href: string) => routerRef.current.push(href) }) as GameApi,
    ));

  // Intro: for now every visit opens on a comic title card with a big Play
  // button and a settings card; Play leads into the rover world ("Back to the
  // site" leaves it). To retire it later, start `intro` as false.
  const [intro, setIntro] = useState(true);
  const introBtn = useRef<HTMLButtonElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (intro && starsRef.current) return startIntroStars(starsRef.current);
  }, [intro]);
  const going = useRef(false);
  const start = () => {
    if (going.current) return;
    going.current = true;
    void load()
      .then((g) => g.toggle(introBtn.current ?? undefined))
      .then(() => setIntro(false));
  };

  // Preload: right away while the intro is up, else once the page is idle.
  useEffect(() => {
    if (intro) {
      void load();
      return;
    }
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    idle(() => void load());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div id="game" aria-label="Play mode" data-no-ripple>
        <div id="stamps" className="hud chip" aria-live="polite">
          Stamps <b id="sc">0/8</b>
          <span id="sd" />
        </div>
        <div id="gfade" />
        <nav id="travel" className="hud" aria-label="Fast travel" />
        <div id="area" className="hud" aria-live="polite" hidden>
          <span className="fx" aria-hidden>
            <i className="c" />
            <i className="r" />
            <i className="d" />
          </span>
          <small />
          <b />
        </div>
        <aside id="panel" className="hud" hidden>
          {/* Resize grip: a folded-down page corner (dog-ear). */}
          <div id="presize" aria-hidden title="Drag to resize. Double-click to reset.">
            <svg viewBox="0 0 26 26" width="26" height="26">
              <defs>
                <pattern id="presize-dots" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <circle cx="1.6" cy="1.6" r=".75" fill="#0b0d12" opacity=".35" />
                </pattern>
              </defs>
              {/* hard shadow the flap casts on the page */}
              <path d="M1 1 L25 25 L3 25 Z" transform="translate(-2.5 2.5)" fill="#0b0d12" opacity=".85" />
              {/* print misregistration along the fold */}
              <path d="M1 1 L25 25" stroke="#4FD1FF" strokeOpacity=".5" strokeWidth="2" transform="translate(1.1 .4)" />
              <path d="M1 1 L25 25" stroke="#FF5A5A" strokeOpacity=".45" strokeWidth="2" transform="translate(2.2 .8)" />
              {/* the folded flap: back of the paper, shaded with dots */}
              <path className="flap" d="M1 1 L25 25 L1 25 Z" fill="#f4efe1" />
              <path d="M1 1 L25 25 L1 25 Z" fill="url(#presize-dots)" />
              <path d="M1 1 L25 25 L1 25 Z" fill="none" stroke="#0b0d12" strokeWidth="2.6" strokeLinejoin="round" />
            </svg>
          </div>
          <button id="pclose" aria-label="Close panel">
            ×
          </button>
          <div className="kind" id="pk" />
          <h3 id="pt" />
          <div id="pb" />
          <div className="pfoot">
            <kbd>E</kbd> or <kbd>Esc</kbd> to close
          </div>
        </aside>
        <div id="demoCap" className="hud" hidden aria-hidden />
        <button id="ikey" className="hud" hidden>
          <kbd>E</kbd>
          <span>Read</span>
        </button>
        <button id="mute" className="hud" aria-pressed="false" aria-label="Mute sound">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 9h3l5-4v14l-5-4H4z" fill="currentColor" />
            <g className="on">
              <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
              <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
            </g>
            <g className="off">
              <path d="M16 9.5l5 5M21 9.5l-5 5" />
            </g>
          </svg>
        </button>
        <details id="look" className="hud chip">
          <summary>
            <span>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
              </svg>
              Settings
            </span>
          </summary>
          <div className="in">
            <div>
              <div style={{ fontSize: 13, marginBottom: 4 }}>Style</div>
              <div className="seg" id="segStyle" />
            </div>
            <div>
              <div style={{ fontSize: 13, marginBottom: 4 }}>Palette</div>
              <div className="seg" id="segPal" />
            </div>
            <div>
              <div style={{ fontSize: 13, marginBottom: 4 }}>Music</div>
              <div className="seg" id="segMusic" />
            </div>
            <Slider id="musicVol" label="Music volume" min={0} max={1} step={0.05} />
            <Slider id="sfxVol" label="Effects volume" min={0} max={1} step={0.05} />
            <div>
              <div style={{ fontSize: 13, marginBottom: 4 }}>Phase sound<span className="k-key"> (hold Shift to hear)</span></div>
              <div className="seg" id="segPhase" />
            </div>
            <Slider id="outline" label="Ink outline" min={0} max={3} step={0.1} />
            <Slider id="dot" label="Dot or hatch size" min={3} max={14} step={0.5} />
            <Slider id="offset" label="Color offset" min={0} max={6} step={0.5} />
            <Slider id="grain" label="Paper grain" min={0} max={0.3} step={0.01} />
            <label className="chk">
              <input type="checkbox" id="twos" /> Animate on twos (choppy, comic timing)
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button className="tbtn" id="copy">
                Copy settings
              </button>
              <button className="tbtn" id="reset">
                Reset
              </button>
              <span id="copied" />
            </div>
          </div>
        </details>
        <div id="joy" aria-hidden>
          <b />
        </div>
        <button id="phb" className="hud">
          Phase
        </button>
      </div>

      {intro && (
        <div id="play-intro" data-no-ripple>
          <canvas ref={starsRef} className="i-stars" aria-hidden />
          <div className="i-main">
            <div className="i-stack">
              <h1 data-text={site.name}>
                <span>{site.name}</span>
              </h1>
              <button ref={introBtn} id="iplay" aria-label="Play" onClick={start}>
                <span aria-hidden className="block size-full" dangerouslySetInnerHTML={{ __html: PLAY_SVG }} />
              </button>
              <p className="i-cap">Press play</p>
              <ul className="i-links">
                <li>
                  <a href={site.links.github} target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 16 16" aria-hidden fill="currentColor">
                      <path d={GITHUB_ICON} />
                    </svg>
                    GitHub
                  </a>
                </li>
                <li>
                  <a href={site.links.linkedin} target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24" aria-hidden fill="currentColor">
                      <path d={LINKEDIN_ICON} />
                    </svg>
                    LinkedIn
                  </a>
                </li>
              </ul>
            </div>
            <IntroSettings
              apply={(st) => void load().then((g) => g.apply?.(st))}
              listen={(on) => void load().then((g) => g.listen?.(on))}
            />
          </div>
          <div className="i-grain" aria-hidden />
        </div>
      )}

      <div className="play-wipe" id="w1" />

      <button
        id="play"
        aria-label="Enter play mode"
        data-no-ripple
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        onClick={() => void load().then((g) => g.toggle())}
      >
        <span className="tip">
          <span className="pl">Play</span>
          <span className="ex">Back to the site</span>
        </span>
        <span aria-hidden className="block size-full" dangerouslySetInnerHTML={{ __html: PLAY_SVG }} />
      </button>
    </>
  );
}

const GITHUB_ICON =
  "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z";
const LINKEDIN_ICON =
  "M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.55V9h3.57v11.45ZM22.23 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.23 0Z";

function Slider(props: { id: string; label: string; min: number; max: number; step: number }) {
  return (
    <label>
      <span>
        {props.label} <output id={`o_${props.id}`} />
      </span>
      <input type="range" id={props.id} min={props.min} max={props.max} step={props.step} />
    </label>
  );
}

/* ---------- Play button art: the locked "Print" style from the demo ---------- */
function printButtonSVG() {
  const inC = (x: number, y: number, r = 32) => Math.hypot(x - 42, y - 42) < r;
  // halftone whose dot size fades along a direction (a true comic gradient)
  const grad = (cls: string, dx: number, dy: number, max: number, sp = 5.2, rot = 45) => {
    let o = "";
    const a = (rot * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    for (let i = -12; i <= 12; i++)
      for (let j = -12; j <= 12; j++) {
        const x = 42 + (i * ca - j * sa) * sp, y = 42 + (i * sa + j * ca) * sp;
        if (!inC(x, y, 33.5)) continue;
        const t = ((x - 42) * dx + (y - 42) * dy) / 33;
        const r = max * Math.min(1, Math.max(0, (t + 0.15) / 1.15));
        if (r < 0.35) continue;
        o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}"/>`;
      }
    return `<g class="${cls}" clip-path="url(#fc)" fill="#0b0d12">${o}</g>`;
  };
  const defs = `<defs><clipPath id="fc"><circle cx="42" cy="42" r="33"/></clipPath>
<filter id="gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.05"/></filter></defs>`;
  const mis = `<circle cx="44.2" cy="42.7" r="33" fill="none" stroke="#FF5A5A" stroke-opacity=".34" stroke-width="4"/><circle cx="43.1" cy="42.35" r="33" fill="none" stroke="#4FD1FF" stroke-opacity=".38" stroke-width="4"/>`;
  const w = 2.6;
  const brush = `<path class="ring" fill="#0b0d12" fill-rule="evenodd" d="M${42 - 33 - w} 42a${33 + w} ${33 + w} 0 1 0 ${66 + 2 * w} 0a${33 + w} ${33 + w} 0 1 0 ${-66 - 2 * w} 0ZM${42 - 31.2 - 0.9} ${42 - 1.1}a31.2 31.2 0 1 0 62.4 0a31.2 31.2 0 1 0 -62.4 0Z"/>`;
  const grain = `<rect x="9" y="9" width="66" height="66" clip-path="url(#fc)" filter="url(#gr)" opacity=".55" style="mix-blend-mode:multiply"/>`;
  const icons = `<path class="pl ic" d="M35 28 L58 42 L35 56 Z" fill="#F3F4F6" stroke="#0b0d12" stroke-width="4" stroke-linejoin="round"/>
<g class="ex" stroke="#0b0d12" stroke-width="4" stroke-linejoin="round"><path class="ic" fill="#F3F4F6" d="M27 43 L42 30 L57 43 V57 H27 Z"/><path d="M38 57 V48 H46 V57" fill="#0b0d12"/></g>`;
  const glint = `<path d="M27 26c3-3 6-4.5 10-5.5" stroke="#F3F4F6" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="23.5" cy="31" r="1.7" fill="#F3F4F6"/>`;
  const body = `<circle class="sh" cx="44.5" cy="44.5" r="33" fill="#0b0d12"/><circle class="face" cx="42" cy="42" r="33"/>${grad("ht1", 0.7, 0.7, 1.9)}${grad("ht2", -0.7, -0.7, 1.9)}${grain}${mis}${brush}${glint}`;
  return `<svg viewBox="0 0 84 84" aria-hidden="true">${defs}${body}${icons}</svg>`;
}
const PLAY_SVG = printButtonSVG();

