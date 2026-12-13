/**
 * The intro's background: the home "Blend grid" starfield with print touches.
 * Plain Canvas 2D, smooth (only the settings preview is posed on twos).
 *
 * - Resting stars are halftone dots on a 26px grid, bigger toward the edges.
 * - Around the focus the dots swell slightly (a halftone bloom instead of a
 *   soft glow), stars glide out of line, and the lit ones join in a
 *   constellation (minimum spanning tree plus a few fixed extra links).
 * - Lit stars and links carry the print offset (cyan, then red, one way).
 * - The focus follows the cursor; with no cursor (phones) or when it rests,
 *   it drifts slowly on its own. A click on empty space sends a dotted ring.
 * - Reduced motion draws one still frame.
 */

type Star = { hx: number; hy: number; ox: number; oy: number; x: number; y: number; w: number; i: number; id: number };
type Pulse = { a: Star; b: Star; u: number };

const GAP = 26;
// easing rates were tuned per 1/12 s; ease() keeps them the same at any frame rate
const ease = (k: number, dt: number) => 1 - Math.pow(1 - k, dt * 12);
const CREAM = "#eef1f5";
const CYAN = "rgba(79,209,255,";
const RED = "rgba(255,90,90,";

export function startIntroStars(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  let W = 0, H = 0, s = 1;
  let stars: Star[] = [];
  let pulses: Pulse[] = [];
  let ripples: { x: number; y: number; t: number }[] = [];
  let t = 0, raf = 0, last = 0, nextPulse = 0, dt = 1 / 12;
  const P = { x: 0, y: 0, moved: -1e9 }; // pointer
  const F = { x: 0, y: 0 }; // focus, eased

  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    s = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * s); canvas.height = Math.round(H * s);
    stars = [];
    const j = () => (Math.random() - 0.5) * GAP * 1.2;
    for (let y = GAP / 2; y < H + GAP; y += GAP)
      for (let x = GAP / 2; x < W + GAP; x += GAP)
        stars.push({ hx: x, hy: y, ox: j(), oy: j(), x, y, w: 0, i: 0, id: stars.length });
    const w = wander(t);
    F.x = w.x; F.y = w.y;
  }

  // slow drift when nobody is pointing
  const wander = (tt: number) => ({
    x: W * (0.5 + 0.3 * Math.sin(tt * 0.21) + 0.08 * Math.sin(tt * 0.53 + 2)),
    y: H * (0.45 + 0.26 * Math.sin(tt * 0.29 + 1) + 0.06 * Math.sin(tt * 0.61)),
  });

  const line = (a: Star, b: Star, alpha: number, wdt: number) => {
    // print offset: cyan then red, both shifted right and slightly down
    for (const [c, dx, dy, k] of [[RED, 2.2, 0.8, 0.5], [CYAN, 1.1, 0.4, 0.55]] as const) {
      ctx.strokeStyle = `${c}${alpha * k})`;
      ctx.lineWidth = wdt * s;
      ctx.beginPath(); ctx.moveTo((a.x + dx) * s, (a.y + dy) * s); ctx.lineTo((b.x + dx) * s, (b.y + dy) * s); ctx.stroke();
    }
    ctx.strokeStyle = `rgba(238,241,245,${alpha})`;
    ctx.beginPath(); ctx.moveTo(a.x * s, a.y * s); ctx.lineTo(b.x * s, b.y * s); ctx.stroke();
  };

  const star = (x: number, y: number, r: number, alpha: number) => {
    const shape = (cx: number, cy: number) => {
      ctx.beginPath(); ctx.arc(cx * s, cy * s, r * s, 0, 6.283); ctx.fill();
    };
    ctx.fillStyle = `${RED}${0.5 * alpha})`; shape(x + 2.2, y + 0.8);
    ctx.fillStyle = `${CYAN}${0.55 * alpha})`; shape(x + 1.1, y + 0.4);
    ctx.globalAlpha = alpha; ctx.fillStyle = CREAM; shape(x, y); ctx.globalAlpha = 1;
  };

  function pose() {
    const R = Math.min(78, Math.max(56, W * 0.06)), V = R * 2.1;
    // focus: the pointer while it moves, else the drift
    const live = !coarse && t - P.moved < 3;
    const goal = live ? P : wander(t);
    const k = ease(live ? 0.45 : 0.25, dt);
    F.x += (goal.x - F.x) * k; F.y += (goal.y - F.y) * k;

    ctx.clearRect(0, 0, W * s, H * s);
    ripples = ripples.filter((q) => t - q.t < 2.2);
    const cx = W / 2, cy = H * 0.45, far = Math.hypot(cx, cy);
    const inner: Star[] = [], ring: Star[] = [];
    for (const d of stars) {
      const hd = Math.hypot(d.hx - F.x, d.hy - F.y);
      const w0 = hd < V ? 1 - Math.max(0, (hd - V * 0.6) / (V * 0.4)) : 0;
      d.w += (w0 - d.w) * ease(w0 > d.w ? 0.4 : 0.15, dt);
      d.x = d.hx + d.ox * d.w; d.y = d.hy + d.oy * d.w;
      const dd = Math.hypot(d.x - F.x, d.y - F.y);
      let i = dd < R ? 1 - (0.35 * dd) / R : dd < V ? 0.55 * (1 - (dd - R) / (V - R)) : 0;
      for (const q of ripples) {
        const rr = (t - q.t) * 260, e = Math.hypot(d.x - q.x, d.y - q.y);
        i = Math.max(i, Math.exp(-(((e - rr) / 20) ** 2)) * (1 - (t - q.t) / 2.2) * 0.8);
      }
      d.i = i;
      // halftone dot: bigger toward the edges, swelling near the focus
      const edge = Math.hypot(d.hx - cx, d.hy - cy) / far;
      const bloom = Math.max(0, 1 - dd / (V * 1.5));
      const r = 0.6 + edge * 1.1 + bloom * 1.3;
      ctx.fillStyle = `rgba(124,147,184,${0.16 + edge * 0.1 + bloom * 0.3})`;
      ctx.beginPath(); ctx.arc(d.x * s, d.y * s, r * s, 0, 6.283); ctx.fill();
      if (dd < R || (i > 0.45 && dd >= V)) inner.push(d);
      else if (i > 0.05) ring.push(d);
    }

    // constellation: minimum spanning tree over the lit stars (Prim's)
    const links: [Star, Star][] = [];
    const L = GAP * 2.3, n = inner.length;
    const done = new Array<boolean>(n).fill(false), best = new Array<number>(n).fill(Infinity), from = new Array<number>(n).fill(-1);
    for (let added = 0; added < n; added++) {
      let u = -1;
      for (let v = 0; v < n; v++) if (!done[v] && (u < 0 || best[v] < best[u])) u = v;
      done[u] = true;
      if (from[u] >= 0 && best[u] < L) links.push([inner[from[u]], inner[u]]);
      for (let v = 0; v < n; v++) {
        if (done[v]) continue;
        const e = Math.hypot(inner[u].x - inner[v].x, inner[u].y - inner[v].y);
        if (e < best[v]) { best[v] = e; from[v] = u; }
      }
    }
    // a few fixed extra links close small loops
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++) {
        const p = inner[a], q = inner[b];
        if ((((p.id * 73856093) ^ (q.id * 19349663)) >>> 0) % 100 >= 7) continue;
        if (Math.hypot(p.x - q.x, p.y - q.y) < L * 0.8) links.push([p, q]);
      }
    for (const [p, q] of links) line(p, q, Math.min(0.85, Math.min(p.i, q.i)), 1);
    // halo: a few stars reach faintly to their nearest neighbour
    for (const p of ring) {
      if (p.id % 5 > 1) continue;
      let bq: Star | null = null, bd = GAP * 1.7;
      for (const q of ring) {
        if (q === p) continue;
        const e = Math.hypot(p.x - q.x, p.y - q.y);
        if (e < bd) { bd = e; bq = q; }
      }
      if (bq) line(p, bq, Math.min(p.i, bq.i) * 0.6, 0.8);
    }

    // light dashes travelling along links
    nextPulse -= dt;
    if (nextPulse < 0 && links.length) {
      nextPulse = 0.25;
      const [a, b] = links[(Math.random() * links.length) | 0];
      pulses.push(Math.random() < 0.5 ? { a, b, u: 0 } : { a: b, b: a, u: 0 });
    }
    pulses = pulses.filter((q) => (q.u += dt * 1.6) < 1);
    ctx.lineCap = "round";
    for (const q of pulses) {
      const u0 = Math.max(0, q.u - 0.3);
      ctx.strokeStyle = CREAM; ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo((q.a.x + (q.b.x - q.a.x) * u0) * s, (q.a.y + (q.b.y - q.a.y) * u0) * s);
      ctx.lineTo((q.a.x + (q.b.x - q.a.x) * q.u) * s, (q.a.y + (q.b.y - q.a.y) * q.u) * s);
      ctx.stroke();
    }
    ctx.lineCap = "butt";

    // lit stars on top, with the print offset; small dots further out
    for (const d of inner) star(d.x, d.y, 1.3 + d.i * 1.6, Math.min(1, d.i * 1.2));
    for (const d of ring) {
      ctx.fillStyle = `rgba(238,241,245,${d.i})`;
      ctx.beginPath(); ctx.arc(d.x * s, d.y * s, 1.6 * s, 0, 6.283); ctx.fill();
    }
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    dt = Math.min(0.1, (now - last) / 1000); last = now;
    t += dt;
    pose();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    P.x = e.clientX; P.y = e.clientY; P.moved = t;
  };
  const onDown = (e: PointerEvent) => {
    if ((e.target as Element | null)?.closest?.("button, a, input, label, summary, .i-card")) return;
    ripples.push({ x: e.clientX, y: e.clientY, t });
  };
  const onVis = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !reduce) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  let rt = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(() => { size(); if (reduce) pose(); }, 120);
  });

  size();
  if (reduce) {
    for (let k = 0; k < 6; k++) pose();
  } else {
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    onVis();
  }
  ro.observe(canvas);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerdown", onDown);
    document.removeEventListener("visibilitychange", onVis);
  };
}
