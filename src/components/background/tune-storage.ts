import { starfield, type StarfieldConfig } from "./config";

export const TUNE_KEY = "starfield-tune";

/** Committed config, overlaid with any values saved while tuning. */
export function loadTuned(): StarfieldConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(TUNE_KEY) ?? "{}");
    return { ...starfield, ...saved };
  } catch {
    return { ...starfield };
  }
}

export function saveTuned(cfg: StarfieldConfig) {
  try {
    localStorage.setItem(TUNE_KEY, JSON.stringify(cfg));
  } catch {}
}

export function clearTuned() {
  try {
    localStorage.removeItem(TUNE_KEY);
  } catch {}
}
