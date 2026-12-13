/**
 * Play mode look and sound settings, shared by the game and the intro's
 * settings card. Saved in localStorage `play-settings`.
 */
import { DEFAULT_MUSIC, DEFAULT_PHASE } from "./audio.js";

export const PRESETS = {
  ink: { mode: 0, outline: 1.6, dot: 7, offset: 0, grain: 0.05 },
  halftone: { mode: 1, outline: 0.6, dot: 7, offset: 3.5, grain: 0.06 },
  sketch: { mode: 2, outline: 2, dot: 5, offset: 0, grain: 0.16 },
};
export const PALS = {
  slate: { bg: "#1a1f29", water: "#2b3a52", ground: "#6f7d92", road: "#4a5466", pad: "#8892a5", ink: "#0b0d12", acc: "#7C93B8", light: "#E6E9EE", dark: "#2c3442", mid: "#9aa6b8" },
  moonlit: { bg: "#0d1b2e", water: "#163457", ground: "#3f5f86", road: "#28405f", pad: "#5576a0", ink: "#03070d", acc: "#9fc4ff", light: "#eef4ff", dark: "#1a2c45", mid: "#6f8fb8" },
  paper: { bg: "#e6e9ee", water: "#9fb3cc", ground: "#c9d0da", road: "#a7b1c0", pad: "#dde2e9", ink: "#111418", acc: "#4a72b0", light: "#ffffff", dark: "#55606f", mid: "#dfe4ea" },
};
export const DEF = { style: "halftone", palette: "slate", twos: true, mode: 1, outline: 0.6, dot: 7, offset: 3.5, grain: 0.06, music: DEFAULT_MUSIC, phaseSound: DEFAULT_PHASE, musicVol: 0.7, sfxVol: 0.7 };
export const SKEY = "play-settings";

/** Saved settings over the defaults (defaults on the server). */
export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SKEY) || "null");
    if (s) return { ...DEF, ...s };
  } catch {}
  return { ...DEF };
}
export function saveSettings(s) {
  try {
    localStorage.setItem(SKEY, JSON.stringify(s));
  } catch {}
}
