import { describe, expect, it } from "vitest";

import {
  OPENING_MS,
  type OpeningMetrics,
  glyphMask,
  openingFrame,
  startShare,
} from "./opening";

const desktop: OpeningMetrics = {
  glyphs: 3,
  target: 1400,
  viewportHeight: 900,
  home: 11,
  ink: 89,
  start: 0.5,
};

const frames = (m: OpeningMetrics) =>
  Array.from({ length: OPENING_MS / 10 + 1 }, (_, i) =>
    openingFrame(i * 10, m),
  );

describe("openingFrame", () => {
  it("starts on an empty screen: letters masked, everything covered", () => {
    const f = openingFrame(0, desktop);
    expect(f.mask).toEqual([0, 0, 0]);
    expect(f.coverTop).toBe(450);
    expect(f.coverBottom).toBe(450);
    expect(f.done).toBe(false);
  });

  it("stands in the middle of the screen at the start width, centred", () => {
    const f = openingFrame(0, desktop);
    expect(desktop.home + f.ty + desktop.ink / 2).toBeCloseTo(450);
    expect(f.share).toBe(0.5);
    expect(f.tx).toBeCloseTo(350);
  });

  it("lets the bottom cover leave through the strip below the viewport", () => {
    const phone = { ...desktop, viewportHeight: 714, foot: 160 };
    const start = openingFrame(0, phone);
    expect(start.coverTop).toBe(357);
    expect(start.coverBottom).toBe(357);
    const end = openingFrame(OPENING_MS, phone);
    expect(end.coverTop).toBe(0);
    expect(end.coverBottom).toBe(874);
  });

  it("brings the letters in one after the other", () => {
    const f = openingFrame(100, desktop);
    expect(f.mask[0]).toBeGreaterThan(f.mask[1]);
    expect(f.mask[1]).toBeGreaterThan(f.mask[2]);
  });

  it("collapses the letters one after the other, then they are all gone", () => {
    const f = openingFrame(1250, desktop);
    expect(f.height[0]).toBeLessThan(f.height[1]);
    expect(f.height[1]).toBeLessThan(f.height[2]);
    const gone = frames(desktop).find((x) => x.ty === 0)!;
    expect(gone.height).toEqual([0, 0, 0]);
  });

  it("never shows the wordmark while it changes place", () => {
    for (const f of frames(desktop)) {
      const visible = f.height.some((h, g) => h > 0 && f.mask[g] > 0);
      const centred = f.ty !== 0;
      if (centred) expect(f.share).toBe(0.5);
      else expect(f.share).toBe(1);
      if (!centred && visible) expect(f.tx).toBe(0);
    }
    // It reappears in its place from nothing.
    const first = frames(desktop).find((f) => f.ty === 0)!;
    expect(first.height).toEqual([0, 0, 0]);
  });

  it("grows the letters in place one after the other", () => {
    const f = openingFrame(1800, desktop);
    expect(f.ty).toBe(0);
    expect(f.height[0]).toBeGreaterThan(f.height[1]);
    expect(f.height[1]).toBeGreaterThan(f.height[2]);
  });

  it("opens the page from the middle, both ways, and never closes it", () => {
    let top = 450;
    let bottom = 450;
    for (const f of frames(desktop)) {
      expect(f.coverTop).toBeLessThanOrEqual(top);
      expect(f.coverBottom).toBeGreaterThanOrEqual(bottom);
      expect(450 - f.coverTop).toBeCloseTo(f.coverBottom - 450);
      top = f.coverTop;
      bottom = f.coverBottom;
    }
  });

  it("keeps the page shut until the wordmark is back in its place", () => {
    for (const f of frames(desktop))
      if (f.ty !== 0) expect([f.coverTop, f.coverBottom]).toEqual([450, 450]);
  });

  it("ends as the normal page", () => {
    const f = openingFrame(OPENING_MS, desktop);
    expect(f).toMatchObject({
      mask: [1, 1, 1],
      height: [1, 1, 1],
      share: 1,
      tx: 0,
      ty: 0,
      coverTop: 0,
      coverBottom: 900,
      done: true,
    });
    expect(openingFrame(OPENING_MS - 1, desktop).done).toBe(false);
  });
});

describe("startShare", () => {
  it("is half the width on a wide screen", () => {
    expect(startShare(89, 1400, 500)).toBe(0.5);
  });

  it("stays wide enough on a phone that the letters are not squeezed", () => {
    expect(startShare(39, 374, 180)).toBeCloseTo((7.5 * 39) / 374);
    expect(startShare(39, 374, 320)).toBeCloseTo(320 / 374);
  });

  it("never exceeds the full width", () => {
    expect(startShare(80, 300, 400)).toBe(1);
  });
});

describe("glyphMask", () => {
  it("hides a letter under its baseline and shows it in place", () => {
    const hidden = glyphMask(0, 100);
    expect(hidden.rise).toBeCloseTo(59.3);
    expect(hidden.clip).toBeCloseTo(80);
    const shown = glyphMask(1, 100);
    expect(shown.rise).toBe(0);
    expect(shown.clip).toBeCloseTo(20.7);
  });
});
