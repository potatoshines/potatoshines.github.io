/**
 * The intro's live preview: a flat 2D test rover on a road, run through the
 * same per-pixel look as the game's post pass (ink edges, halftone or hatch,
 * color offset, grain), so the settings card shows what the world will look
 * like. Edges come from an object-id map instead of depth and normals.
 */
import { PALS } from "./settings.js";

export type Look = {
  style: string;
  palette: string;
  outline: number;
  dot: number;
  offset: number;
  grain: number;
  twos: boolean;
};

const MODE: Record<string, number> = { ink: 0, halftone: 1, sketch: 2 };

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (hex: string, k: number) => `rgb(${rgb(hex).map((v) => Math.round(v * k)).join(",")})`;
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Draws the scene: real colors, or (ids) one flat color per object for edges. */
function scene(c: CanvasRenderingContext2D, W: number, look: Look, t: number, ids: boolean) {
  const P = PALS[look.palette as keyof typeof PALS] ?? PALS.slate;
  const u = W / 100;
  const id = (n: number) => `rgb(${n * 20},0,0)`;
  const fill = (color: string, n: number) => (c.fillStyle = ids ? id(n) : color);

  // ground with a painted road, dashes scrolling as the rover drives
  fill(P.ground, 0);
  c.fillRect(0, 0, W, W);
  if (!ids) {
    c.fillStyle = shade(P.ground, 0.9);
    c.fillRect(0, 22 * u, W, 2 * u);
    c.fillStyle = P.road;
    c.fillRect(0, 60 * u, W, 26 * u);
    c.fillStyle = P.light;
    const dash = 18 * u, off = (t * 9 * u) % (dash * 2);
    for (let x = -off; x < W; x += dash * 2) c.fillRect(x, 72 * u, dash, 1.6 * u);
    // the rover's soft shadow on the road
    c.fillStyle = shade(P.road, 0.5);
    c.beginPath();
    c.ellipse(52 * u, 75 * u, 30 * u, 4.5 * u, 0, 0, Math.PI * 2);
    c.fill();
  }

  // a crate off to the side, for a second object
  fill(shade("#E2B47C", 0.92), 10);
  c.fillRect(85 * u, 44 * u, 12 * u, 12 * u);
  fill(shade("#E2B47C", 0.7), 11);
  c.fillRect(85 * u, 56 * u, 12 * u, 4 * u);

  // rover, side view of the game's rover, bobbing a little
  const bob = Math.round(Math.sin(t * 9) * 0.6 * u);
  c.save();
  c.translate(0, bob);
  fill(P.dark, 1); // solar panel
  c.beginPath();
  c.moveTo(18 * u, 42 * u);
  c.lineTo(42 * u, 36 * u);
  c.lineTo(43 * u, 39.5 * u);
  c.lineTo(19 * u, 45.5 * u);
  c.fill();
  fill(P.dark, 2); // mast
  c.fillRect(66 * u, 28 * u, 2 * u, 14 * u);
  fill(P.light, 3); // camera head
  c.fillRect(59 * u, 22 * u, 17 * u, 8 * u);
  fill(P.dark, 4); // lens
  c.fillRect(76 * u, 24 * u, 2.6 * u, 4 * u);
  fill(P.acc, 5); // top plate
  c.fillRect(24 * u, 40 * u, 54 * u, 5 * u);
  fill(P.light, 6); // body
  c.fillRect(22 * u, 45 * u, 58 * u, 15 * u);
  if (!ids) {
    // toon step: the lower half of the body sits in shade
    c.fillStyle = shade(P.light, 0.62);
    c.fillRect(22 * u, 53 * u, 58 * u, 7 * u);
  }
  c.restore();

  // wheels, spinning
  for (const [i, x] of [29, 51, 73].entries()) {
    fill(P.dark, 7 + i);
    c.beginPath();
    c.arc(x * u, 66 * u, 7.5 * u, 0, Math.PI * 2);
    c.fill();
    if (!ids) {
      c.strokeStyle = P.mid;
      c.lineWidth = 1.4 * u;
      const a = -t * 6;
      c.beginPath();
      for (const k of [0, Math.PI / 2]) {
        c.moveTo(x * u + Math.cos(a + k) * 5 * u, 66 * u + Math.sin(a + k) * 5 * u);
        c.lineTo(x * u - Math.cos(a + k) * 5 * u, 66 * u - Math.sin(a + k) * 5 * u);
      }
      c.stroke();
    }
  }
}

/** Starts the preview on a square canvas. Returns a stop function. */
export function startPreview(cv: HTMLCanvasElement, get: () => Look) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(cv.clientWidth * dpr) || 400;
  cv.width = cv.height = W;
  const ctx = cv.getContext("2d")!;
  const mk = () => {
    const e = document.createElement("canvas");
    e.width = e.height = W;
    return e.getContext("2d", { willReadFrequently: true })!;
  };
  const base = mk(), idc = mk();
  idc.imageSmoothingEnabled = false;
  const out = ctx.createImageData(W, W);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const frame = (t: number) => {
    const look = get();
    const P = PALS[look.palette as keyof typeof PALS] ?? PALS.slate;
    const mode = MODE[look.style] ?? 1;
    scene(base, W, look, t, false);
    scene(idc, W, look, t, true);
    const col = base.getImageData(0, 0, W, W).data, ids = idc.getImageData(0, 0, W, W).data, o = out.data;
    const ink = rgb(P.ink).map((v) => v / 255);
    // device pixels, as in the game's shader
    const off = Math.round(look.offset), ow = look.outline < 0.05 ? 0 : Math.max(1, Math.round(look.outline));
    const dot = look.dot;
    const at = (x: number, y: number) => ((Math.min(W - 1, Math.max(0, y)) * W) + Math.min(W - 1, Math.max(0, x))) * 4;
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        // color offset: red and blue pulled from opposite diagonal neighbours (as the shader)
        let r = col[at(x + off, y - off)] / 255, g = col[i + 1] / 255, b = col[at(x - off, y + off) + 2] / 255;
        const L = 0.299 * r + 0.587 * g + 0.114 * b;
        if (mode === 1) {
          const qx = (0.7071 * x - 0.7071 * y) / dot, qy = (0.7071 * x + 0.7071 * y) / dot;
          const fx = qx - Math.floor(qx) - 0.5, fy = qy - Math.floor(qy) - 0.5;
          const sh = sstep(0.44, 0.08, L), rad = Math.sqrt(sh) * 0.6;
          const m = sh < 0.02 ? 0 : 1 - sstep(rad - 0.07, rad + 0.07, Math.hypot(fx, fy));
          const k = 1 - 0.58 * m;
          r *= k; g *= k; b *= k;
        } else if (mode === 2) {
          const sh = sstep(0.46, 0.1, L), s = ((x + y) / dot) % 1;
          if (sh > 0.01 && s <= sh * 0.55) { r *= 0.5; g *= 0.5; b *= 0.5; }
          const sh2 = sstep(0.28, 0.03, L), s2 = ((((x - y) / dot) % 1) + 1) % 1;
          if (sh2 > 0.01 && s2 <= sh2 * 0.55) { r *= 0.55; g *= 0.55; b *= 0.55; }
        }
        // ink edges where the object changes
        if (ow) {
          const me = ids[i];
          if (ids[at(x + ow, y)] !== me || ids[at(x - ow, y)] !== me || ids[at(x, y + ow)] !== me || ids[at(x, y - ow)] !== me) {
            r = ink[0]; g = ink[1]; b = ink[2];
          }
        }
        const n = (Math.random() - 0.5) * look.grain;
        o[i] = (r + n) * 255; o[i + 1] = (g + n) * 255; o[i + 2] = (b + n) * 255; o[i + 3] = 255;
      }
    ctx.putImageData(out, 0, 0);
  };

  let raf = 0, last = -1;
  const t0 = performance.now();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const look = get();
    // on twos: 12 poses a second, else every frame
    const t = (now - t0) / 1000, step = look.twos ? Math.floor(t * 12) / 12 : t;
    if (step === last) return;
    last = step;
    frame(step);
  };
  if (reduce) {
    frame(0);
    return { stop: () => {}, redraw: () => frame(0) };
  }
  raf = requestAnimationFrame(loop);
  return { stop: () => cancelAnimationFrame(raf), redraw: () => { last = -1; } };
}
