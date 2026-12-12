"use client";

import { useEffect } from "react";

type Theme = "light" | "dark";
const KEY = "theme";

/**
 * Sets the theme before first paint: the saved choice if there is one,
 * otherwise the system setting. Goes in <head>.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){}})()`;

const apply = (t: Theme) => {
  document.documentElement.dataset.theme = t;
};

/**
 * Small sun/moon button. Shows the current theme: a moon in dark mode, a sun
 * in light mode, and morphs between them. The icon is driven by CSS from
 * <html data-theme>, so server and client render the same markup.
 */
export function ThemeToggle() {
  // Follow the system setting until the visitor picks one.
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const sync = () => {
      if (!localStorage.getItem(KEY)) apply(mq.matches ? "light" : "dark");
    };
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const toggle = () => {
    const next: Theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    apply(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark mode"
      title="Light or dark"
      data-no-ripple
      className="theme-toggle -mr-1.5 grid size-8 place-items-center rounded-full text-muted transition-colors duration-300 hover:text-text"
    >
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden>
        <mask id="theme-toggle-bite">
          <rect width="24" height="24" fill="white" />
          <circle className="tt-bite" cx="18.5" cy="6.5" r="6" fill="black" />
        </mask>
        <circle className="tt-core" cx="12" cy="12" r="5" fill="currentColor" mask="url(#theme-toggle-bite)" />
        <g className="tt-rays" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            const p = (r: number) => [12 + Math.cos(a) * r, 12 + Math.sin(a) * r].map((n) => n.toFixed(2));
            const [x1, y1] = p(8);
            const [x2, y2] = p(10.2);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
          })}
        </g>
      </svg>
    </button>
  );
}
