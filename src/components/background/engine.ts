/**
 * "Blend grid" starfield, ported from the approved demo
 * (design/background-demos.html, mode `blendg`). Plain Canvas 2D, no React.
 *
 * - Resting stars sit on an even 22px grid with a slow shared shimmer.
 * - Near the cursor they glide out of line into scattered positions.
 * - Inner polygon: stars grow and link (except a stable ~10% of pairs).
 * - Halo: extra stars fade in; ~40% link faintly to their nearest neighbour.
 * - Light pulses travel along links; three faint smudges trail the cursor.
 * - Click sends a ripple. Reduced motion draws one still frame.
 */
import type { StarfieldConfig } from "./config";
import { createNoise } from "./noise";

type RGB = [number, number, number];
type Star = {
  hx: number; hy: number; ox: number; oy: number; x: number; y: number;
  w: number; i: number; lk: boolean; ex: boolean; q: number; id: number;
};
type Smudge = { x: number; y: number; lag: number; ph: number; sx: number; sy: number };
type Pulse = { a: Star; b: Star; u: number };

const GAP = 22;
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function cssColor(name: string, fallback: RGB): RGB {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#([0-9a-f]{6})/i.exec(v);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class Starfield {
  private ctx: CanvasRenderingContext2D;
  private noise = createNoise();
  private W = 0; private H = 0; private dpr = 1;
  private t = 0; private last = 0; private raf = 0;
  private stars: Star[] = [];
  private smudges: Smudge[] = [];
  private pulses: Pulse[] = [];
  private ripples: { x: number; y: number; t: number }[] = [];
  private nextPulse = 0;
  private M = { x: 0, y: 0, sx: 0, sy: 0, on: false };
  private muted: RGB = [165, 178, 196];
  private accent: RGB = [124, 147, 184];
  private bright: RGB = [214, 226, 245];
  /** False while the hero is scrolled out of view: no frames are drawn. */
  private visible = true;
  private reduce: MediaQueryList;
  private cleanup: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, public cfg: StarfieldConfig) {
    this.ctx = canvas.getContext("2d")!;
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)");
    this.M.x = this.M.sx = canvas.clientWidth * 0.6;
    this.M.y = this.M.sy = canvas.clientHeight * 0.4;
    this.listen();
    this.start();
  }

  /** Apply new settings live (used by the ?tune panel). */
  update(cfg: StarfieldConfig) {
    const rebuild = cfg.haloStars !== this.cfg.haloStars;
    this.cfg = cfg;
    if (rebuild || this.still()) this.start();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
  }

  private still() {
    return this.reduce.matches;
  }

  private on<K extends keyof WindowEventMap>(
    target: Window | Document | MediaQueryList,
    type: K | "change" | "visibilitychange" | "pointerleave",
    fn: (e: never) => void,
  ) {
    const f = fn as EventListener;
    target.addEventListener(type, f, { passive: true });
    this.cleanup.push(() => target.removeEventListener(type, f));
  }

  /** Pointer position relative to the canvas (it only covers the hero). */
  private local(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    return { x, y, inside: x >= 0 && y >= 0 && x <= r.width && y <= r.height };
  }

  private listen() {
    this.on(window, "pointermove", (e: PointerEvent) => {
      const p = this.local(e);
      this.M.x = p.x; this.M.y = p.y; this.M.on = p.inside;
    });
    this.on(document, "pointerleave", () => { this.M.on = false; });
    this.on(window, "pointerdown", (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-no-ripple]")) return;
      const p = this.local(e);
      if (!p.inside) return;
      this.M.x = p.x; this.M.y = p.y; this.M.on = true;
      this.ripples.push({ x: p.x, y: p.y, t: this.t });
    });
    let rt = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(rt);
      rt = window.setTimeout(() => this.start(), 120);
    });
    ro.observe(this.canvas);
    this.cleanup.push(() => ro.disconnect());
    // Only animate while the hero is on screen.
    const io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible) this.start(); else cancelAnimationFrame(this.raf);
    });
    io.observe(this.canvas);
    this.cleanup.push(() => io.disconnect());
    // Pick up new colors when the light/dark theme changes.
    const mo = new MutationObserver(() => { this.colors(); if (this.still()) this.start(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    this.cleanup.push(() => mo.disconnect());
    this.on(document, "visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(this.raf);
      else this.start();
    });
    this.on(this.reduce, "change", () => this.start());
  }

  private colors() {
    this.muted = cssColor("--muted", this.muted);
    this.accent = cssColor("--accent", this.accent);
    this.bright = cssColor("--star-bright", this.bright);
  }

  private start() {
    cancelAnimationFrame(this.raf);
    if (!this.visible || document.hidden) return;
    this.size();
    if (this.still()) {
      this.t = 12;
      for (const s of this.smudges) { s.x = this.M.x; s.y = this.M.y; }
      this.M.sx = this.M.x; this.M.sy = this.M.y;
      this.draw(1 / 60);
      return;
    }
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt * this.cfg.speed;
    const k = Math.min(1, dt * 4);
    this.M.sx += (this.M.x - this.M.sx) * k;
    this.M.sy += (this.M.y - this.M.sy) * k;
    this.draw(dt);
    this.raf = requestAnimationFrame(this.frame);
  };

  private size() {
    this.W = this.canvas.clientWidth; this.H = this.canvas.clientHeight;
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.colors();

    // Base stars on the grid, plus "extra" stars that only appear in the halo.
    this.stars = [];
    const jitter = () => (Math.random() - 0.5) * GAP * 1.15;
    for (let y = GAP / 2; y < this.H + GAP; y += GAP) {
      for (let x = GAP / 2; x < this.W + GAP; x += GAP) {
        for (const ex of [false, true]) {
          this.stars.push({
            hx: x + (ex ? GAP / 2 : 0), hy: y + (ex ? GAP / 2 : 0),
            ox: jitter(), oy: jitter(), x: 0, y: 0, w: 0, i: 0,
            lk: Math.random() < 0.4, ex, q: Math.random(), id: this.stars.length,
          });
        }
      }
    }
    this.smudges = ([[0.6, 0, 1.9, 0.7], [1.1, 2.1, 1.5, 0.9], [1.7, 4.2, 2.2, 0.6]] as const).map(
      ([lag, ph, sx, sy]) => ({ x: this.W * 0.8, y: this.H * 0.25, lag, ph, sx, sy }),
    );
    this.pulses = [];
  }

  private draw(dt: number) {
    const { ctx: x, dpr: s, t, M, cfg } = this;
    const k = cfg.intensity, R = cfg.polygon, V = Math.max(cfg.halo, R + 10);
    const on = cfg.cursor && M.on;
    x.clearRect(0, 0, this.W * s, this.H * s);

    // Glow: three stretched, rotating, faint smudges following at different lags.
    const gr = Math.max(this.W, this.H) * 0.2;
    for (const b of this.smudges) {
      const f = Math.min(1, dt * b.lag);
      if (cfg.cursor) {
        const ox = Math.cos(t * 0.15 + b.ph) * gr * 0.45, oy = Math.sin(t * 0.12 + b.ph) * gr * 0.35;
        b.x += (M.x + ox - b.x) * f;
        b.y += (M.y + oy - b.y) * f;
      }
      x.save();
      x.translate(b.x * s, b.y * s);
      x.rotate(t * 0.05 + b.ph);
      x.scale(b.sx, b.sy);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, gr * s);
      g.addColorStop(0, rgba(this.accent, 0.09 * k));
      g.addColorStop(0.6, rgba(this.accent, 0.035 * k));
      g.addColorStop(1, rgba(this.accent, 0));
      x.fillStyle = g;
      x.fillRect(-gr * s, -gr * s, gr * 2 * s, gr * 2 * s);
      x.restore();
    }

    this.ripples = this.ripples.filter((q) => t - q.t < 3);
    const inner: Star[] = [], ring: Star[] = [], r1 = R * 0.35;
    for (const d of this.stars) {
      if (d.ex && d.q > cfg.haloStars) continue;
      const hd = on ? Math.hypot(d.hx - M.sx, d.hy - M.sy) : 1e9;
      const tw0 = hd < V * 1.15 ? 1 - Math.max(0, (hd - V * 0.7) / (V * 0.45)) : 0;
      d.w += (tw0 - d.w) * Math.min(1, dt * (tw0 > d.w ? 3 : 1.5));
      d.x = d.hx + d.ox * d.w;
      d.y = d.hy + d.oy * d.w;

      let i = 0, dd = 1e9;
      if (on) {
        dd = Math.hypot(d.x - M.sx, d.y - M.sy);
        i = dd < r1 ? 1
          : dd < R ? (d.ex ? 0.5 : 1 - (0.3 * (dd - r1)) / (R - r1))
          : dd < V ? 0.5 * (1 - (dd - R) / (V - R)) : 0;
      }
      for (const q of this.ripples) {
        const rr = (t - q.t) * 220, e = Math.hypot(d.x - q.x, d.y - q.y);
        i = Math.max(i, Math.exp(-(((e - rr) / 18) ** 2)) * (1 - (t - q.t) / 3) * 0.6);
      }
      d.i = i;
      const tw = 0.75 + 0.25 * this.noise(d.x * 0.004, d.y * 0.004, t * 0.08);
      const poly = on && dd < R && !d.ex;
      const a = ((d.ex ? 0 : cfg.resting * tw) + i * 0.85 * k) * 1.3;
      if (a < 0.004) continue;
      x.fillStyle = poly && i > 0.6 ? rgba(this.bright, Math.min(a, 1)) : rgba(this.muted, Math.min(a, 1));
      x.beginPath();
      x.arc(d.x * s, d.y * s, (poly ? 1 + i * 1.8 : 1) * s, 0, 6.283);
      x.fill();
      if (poly) inner.push(d);
      else if (on && dd < V * 0.85) ring.push(d);
    }

    // Inner area: a constellation, not a polygon. Lit stars join their nearest
    // neighbours in a branching chain with no closed shapes (a minimum spanning
    // tree, built with Prim's algorithm). Only stars within reach link, so far
    // groups stay separate. The star order is fixed, so the shape is stable.
    const links: [Star, Star][] = [];
    x.lineWidth = 1 * s;
    const L = 48, n = inner.length;
    const done = new Array<boolean>(n).fill(false);
    const best = new Array<number>(n).fill(Infinity);
    const from = new Array<number>(n).fill(-1);
    for (let added = 0; added < n; added++) {
      let u = -1;
      for (let v = 0; v < n; v++) if (!done[v] && (u < 0 || best[v] < best[u])) u = v;
      done[u] = true;
      if (from[u] >= 0 && best[u] < L) {
        const p = inner[from[u]], q = inner[u], e = best[u];
        links.push([p, q]);
        x.strokeStyle = rgba(this.accent, Math.min(p.i, q.i) * (1 - e / L) * 1.5 * k);
        x.beginPath(); x.moveTo(p.x * s, p.y * s); x.lineTo(q.x * s, q.y * s); x.stroke();
      }
      const a = inner[u];
      for (let v = 0; v < n; v++) {
        if (done[v]) continue;
        const e = Math.hypot(a.x - inner[v].x, a.y - inner[v].y);
        if (e < best[v]) { best[v] = e; from[v] = u; }
      }
    }

    // A few extra links between close neighbours close small loops, so the
    // constellation has the odd triangle or polygon. Which pairs get one is
    // fixed per pair (~6% of close pairs), so they don't flicker.
    const tree = new Set<number>();
    for (let v = 0; v < n; v++) if (from[v] >= 0) tree.add(inner[from[v]].id * 100003 + inner[v].id);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const p = inner[a], q = inner[b];
        if (tree.has(p.id * 100003 + q.id) || tree.has(q.id * 100003 + p.id)) continue;
        if ((((p.id * 73856093) ^ (q.id * 19349663)) >>> 0) % 100 >= 6) continue;
        const e = Math.hypot(p.x - q.x, p.y - q.y);
        if (e >= L * 0.8) continue;
        links.push([p, q]);
        x.strokeStyle = rgba(this.accent, Math.min(p.i, q.i) * (1 - e / L) * 1.5 * k);
        x.beginPath(); x.moveTo(p.x * s, p.y * s); x.lineTo(q.x * s, q.y * s); x.stroke();
      }
    }

    // Halo: some stars reach to their nearest neighbour, faintly.
    const pool = inner.concat(ring), L2 = 36;
    for (const p of ring) {
      if (!p.lk) continue;
      let best: Star | null = null, bd = L2;
      for (const q of pool) {
        if (q === p) continue;
        const e = Math.hypot(p.x - q.x, p.y - q.y);
        if (e < bd) { bd = e; best = q; }
      }
      if (best) {
        if (Math.random() < 0.02) links.push([p, best]);
        x.strokeStyle = rgba(this.accent, Math.min(p.i, best.i) * 1.1 * k);
        x.beginPath(); x.moveTo(p.x * s, p.y * s); x.lineTo(best.x * s, best.y * s); x.stroke();
      }
    }

    // Light pulses along links.
    this.nextPulse -= dt * cfg.speed;
    if (this.nextPulse < 0 && links.length) {
      this.nextPulse = 0.15;
      const [a, b] = links[(Math.random() * links.length) | 0];
      this.pulses.push(Math.random() < 0.5 ? { a, b, u: 0 } : { a: b, b: a, u: 0 });
    }
    this.pulses = this.pulses.filter((q) => (q.u += dt * 2.2 * Math.max(cfg.speed, 0.2)) < 1);
    for (const q of this.pulses) {
      const ux = q.a.x + (q.b.x - q.a.x) * q.u, uy = q.a.y + (q.b.y - q.a.y) * q.u;
      const v = Math.max(0, q.u - 0.35);
      const tx = q.a.x + (q.b.x - q.a.x) * v, ty = q.a.y + (q.b.y - q.a.y) * v;
      if (Math.hypot(ux - tx, uy - ty) < 0.5) continue;
      const lg = x.createLinearGradient(tx * s, ty * s, ux * s, uy * s);
      lg.addColorStop(0, rgba(this.bright, 0));
      lg.addColorStop(1, rgba(this.bright, 0.8 * k * Math.sin(q.u * Math.PI)));
      x.strokeStyle = lg;
      x.lineWidth = 1.6 * s;
      x.beginPath(); x.moveTo(tx * s, ty * s); x.lineTo(ux * s, uy * s); x.stroke();
    }
  }
}
