// The opening: the timeline of the first screen of a visit, as pure maths.
// Logo.script.ts drives it with requestAnimationFrame and stamps each frame
// onto the wordmark and the two paper covers; nothing here touches the DOM.
//
//   0–780      U, T, O slide up from behind their baseline, one after the
//              other, in the middle of an empty screen, at a narrow share of
//              the full width
//   950–1570   one after the other they collapse to nothing, upwards
//   1570–2870  the wordmark grows down out of the top edge in its own place,
//              at full width, again letter by letter
//   1570–2870  at the same time the page opens from the middle line of the
//              screen, up and down at once, on the letters' own curve
//   2870       done: the page is exactly the normal page

const IN_STAGGER = 90; // ms between one letter starting and the next
const IN_MS = 600; // one letter's slide
const OUT_AT = 950; // the letters start to collapse
const OUT_STAGGER = 80;
const OUT_MS = 460;
const RISE_AT = OUT_AT + 2 * OUT_STAGGER + OUT_MS; // all gone: move to the header
const RISE_STAGGER = 100;
const RISE_MS = 1100;
const OPEN_MS = 2 * RISE_STAGGER + RISE_MS; // the page opens for as long

export const OPENING_MS = RISE_AT + OPEN_MS;

/** Cap height of the UTO glyphs, in em. */
export const INK = 0.593;
/** The wordmark's line box (line-height), in em. */
export const BOX = 0.8;

const bezier = (x1: number, y1: number, x2: number, y2: number) => {
  return (x: number) => {
    // Exact at the ends, so a finished stretch is exactly finished.
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Solve the curve's parameter for x by bisection, then return y.
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2;
      const cx =
        3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
      if (cx < x) lo = t;
      else hi = t;
    }
    const t = (lo + hi) / 2;
    return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
  };
};

// Two steep curves: the letters and the page shoot out and brake hard; in
// between the letters hang, then snap away.
/** Fast out of the gate, long brake. */
export const snapOut = bezier(0.16, 1, 0.3, 1);
/** Hangs, then snaps. */
export const snapIn = bezier(0.7, 0, 0.84, 0);

/** How far ms is into a stretch that starts at `from` and lasts `length`, 0–1. */
export const part = (ms: number, from: number, length: number) =>
  Math.min(1, Math.max(0, (ms - from) / length));

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/**
 * The share of the full width the wordmark starts at: half, but the letters
 * keep their height, so on a narrow screen it stays wide enough to read as
 * the wordmark (at least 7.5 times as wide as tall) and never goes under the
 * font's own narrowest width (`narrowest`, the glyphs' summed widths at
 * wdth 0), where it would be squeezed.
 */
export const startShare = (ink: number, target: number, narrowest: number) =>
  Math.min(1, Math.max(0.5, (7.5 * ink) / target, narrowest / target));

export type OpeningMetrics = {
  /** How many glyphs the wordmark has. */
  glyphs: number;
  /** The width the glyphs share at the full fit. */
  target: number;
  viewportHeight: number;
  /**
   * How far the screen shows the page below the viewport (iOS Safari, behind
   * its floating toolbar). The bottom cover leaves through it.
   */
  foot?: number;
  /** The wordmark's top in the viewport when it stands in its place. */
  home: number;
  /** Cap height of the glyphs in px. */
  ink: number;
  /** Where the width starts, see startShare. */
  start: number;
};

export type OpeningFrame = {
  /** Each letter's mask, 0 hidden to 1 shown. */
  mask: number[];
  /** Each letter's height as a share of its own, scaled from its top. */
  height: number[];
  /** The wordmark's width as a share of the full fit. */
  share: number;
  /** Offsets of the whole wordmark from its place, in px. */
  tx: number;
  ty: number;
  /** Height of the paper cover that hangs from the top of the screen. */
  coverTop: number;
  /** Where the paper cover that rises from the foot of the screen begins. */
  coverBottom: number;
  done: boolean;
};

/** The frame `ms` after the start, with the wordmark fitted and measured. */
export function openingFrame(ms: number, m: OpeningMetrics): OpeningFrame {
  const t = Math.max(0, ms);
  const each = Array.from({ length: m.glyphs }, (_, g) => g);
  // Once every letter has collapsed, the wordmark stands in its own place.
  const placed = t >= RISE_AT;
  const share = placed ? 1 : m.start;
  // The page opens from the middle line, both ways at once.
  const mid = m.viewportHeight / 2;
  const open = snapOut(part(t, RISE_AT, OPEN_MS));
  return {
    mask: each.map((g) => snapOut(part(t, g * IN_STAGGER, IN_MS))),
    height: each.map((g) =>
      placed
        ? snapOut(part(t, RISE_AT + g * RISE_STAGGER, RISE_MS))
        : 1 - snapIn(part(t, OUT_AT + g * OUT_STAGGER, OUT_MS)),
    ),
    share,
    tx: (m.target * (1 - share)) / 2,
    ty: placed ? 0 : m.viewportHeight / 2 - (m.home + m.ink / 2),
    coverTop: lerp(mid, 0, open),
    coverBottom: lerp(mid, m.viewportHeight + (m.foot ?? 0), open),
    done: t >= OPENING_MS,
  };
}

/**
 * One letter's mask in px for a given type size. The ink is the top 0.593em
 * of the 0.8em line box: `rise` is how far the glyph sits below its place,
 * `clip` the bottom inset that hides everything under the baseline.
 */
export function glyphMask(m: number, size: number) {
  const ink = size * INK;
  const rest = size * BOX - ink;
  const hidden = (1 - m) * ink;
  return { rise: hidden, clip: rest + hidden };
}
