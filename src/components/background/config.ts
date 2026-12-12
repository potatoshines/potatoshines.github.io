/**
 * Home background ("Blend grid") settings. Turned up to be more obvious at
 * Shin's request (Dec 11 2026); earlier tuned values in comments.
 *
 * To retune on the real page, open any URL with `?tune` (e.g. localhost:3000/?tune),
 * move the sliders, press "Copy config", and paste the result over this object.
 */
export const starfield = {
  /** Polygon, halo, beams and glow only. */
  intensity: 1, // was 0.47
  /** Twinkle, pulse travel, drift. */
  speed: 0.22, // was 0.17
  /** Inner, ~90% linked circle (px). */
  polygon: 40, // was 50, originally 35
  /** Outer lit ring with a few loose links (px). */
  halo: 100, // was 125, originally 94
  /** Share of extra stars that appear in the halo. */
  haloStars: 0.35, // was 0.15
  /** Brightness of still stars across the page only. */
  resting: 0.36, // was 0.215
  /** React to the cursor. */
  cursor: true,
};

export type StarfieldConfig = typeof starfield;
