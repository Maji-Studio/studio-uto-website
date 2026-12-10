import {
  INK,
  OPENING_MS,
  type OpeningFrame,
  glyphMask,
  openingFrame,
  startShare,
} from "./opening";

// How long after navigation start the opening may still begin: on a slow
// load the visitor gets the page, not a late intro on top of the wait. The CSS
// fail-safe in global.css lifts the covers at 2 s on its own; this guard drops
// the class a little earlier so the two never fight.
const OPENING_GUARD_MS = 1500;

// iOS Safari draws the page on below the viewport, behind its floating
// toolbar, down to the foot of the screen. This is how far, so the bottom
// cover can leave through that strip too. Only a phone's browser reports the
// whole screen as its outer height; on a desktop the difference is the
// browser's own frame, which shows no page.
const screenFoot = () =>
  window.matchMedia("(hover: none) and (pointer: coarse)").matches
    ? Math.max(0, window.outerHeight - window.innerHeight)
    : 0;

export function initLogo(): () => void {
  const ac = new AbortController();
  const { signal } = ac;
  const cleanups: Array<() => void> = [];

  // Fit the wordmark edge-to-edge at a FIXED height, one glyph at a time.
  // Each glyph gets its own value on the font's width axis (wdth, 0–100); when a
  // glyph needs to be wider or narrower than the axis allows, it tops out and
  // makes up the remainder with its own horizontal scale.
  //
  // Hover focus: the wordmark's width is split into thirds. Pointer over the
  // left third swells the U, the middle the T, the right the O. The total width
  // never changes (the other two glyphs give up what the focused one takes), and
  // positions between the thirds blend smoothly.
  const GAP = 4; // px gap between letters
  const SAMPLES = 21; // width-axis samples measured per glyph (0, 5, …, 100)
  const FOCUS = 1.6; // how strongly the focused glyph swells
  const SPREAD = 0.16; // softness of the blend between thirds (share of the width)
  const EASE_MS = 90; // easing time constant towards the pointer

  const logo = document.querySelector<HTMLElement>(".logo");
  const home =
    logo?.closest<HTMLElement>(".home") ?? logo?.parentElement ?? null;
  const glyphs = logo
    ? Array.from(logo.querySelectorAll<HTMLElement>(":scope > span"))
    : [];

  if (logo && home && glyphs.length) {
    const n = glyphs.length;

    // Contrast (CONT axis, 0–100) follows the cursor anywhere in the window:
    // left = even strokes, right = dramatic contrast.
    let cont = 50; // sensible mid default until the pointer moves
    const vars = (wdth: number) => `"wght" 100, "wdth" ${wdth}, "CONT" ${cont}`;

    // Hover focus state. `t` = pointer position across the wordmark (0–1),
    // `amount` = how much focus is applied (0 = neutral, 1 = full). Both ease
    // towards their targets.
    let t = 0.5;
    let tTarget = 0.5;
    let amount = 0;
    let amountTarget = 0;

    // Measured metrics, refreshed by fit().
    let widths: number[][] = []; // widths[g][s] = glyph g's width at sample s
    let target = 0; // width the glyphs share (edge-to-edge, minus gaps)
    let neutral: number[] = []; // each glyph's width with no focus
    let left = 0; // wordmark's left edge in the viewport
    let span = 1; // wordmark's full width

    // The opening (opening.ts) plays on the first page of a visit: the head
    // script in the layout puts the class on <html> before first paint, and the
    // first fit() starts it. `share` is how much of the full width the glyphs
    // use (1 outside the opening). While it runs, pointer input is ignored and
    // nothing is persisted, so the stored fit is always the neutral one.
    const root = document.documentElement;
    let share = 1;
    let opening = false;
    let openingRaf = 0;
    let deadline = 0;
    let seenWidth = 0;
    let seenHeight = 0;
    let fontsReady = !document.fonts?.ready; // measured widths need the real font

    const STEP = 100 / (SAMPLES - 1);

    // Glyph g's width at axis value wdth (piecewise-linear over the samples).
    const widthAt = (g: number, wdth: number) => {
      const f = wdth / STEP;
      const s = Math.min(SAMPLES - 2, Math.floor(f));
      const row = widths[g];
      return row[s] + (row[s + 1] - row[s]) * (f - s);
    };

    // Axis value at which glyph g is w wide, clamped to the axis range.
    const axisFor = (g: number, w: number) => {
      const row = widths[g];
      if (w <= row[0]) return 0;
      if (w >= row[SAMPLES - 1]) return 100;
      let s = 0;
      while (row[s + 1] < w) s++;
      const d = row[s + 1] - row[s];
      return (s + (d > 0 ? (w - row[s]) / d : 0)) * STEP;
    };

    const totalAt = (wdth: number) =>
      glyphs.reduce((sum, _, g) => sum + widthAt(g, wdth), 0);

    // Stamp the current state onto the glyphs. Pure writes, no layout reads.
    const render = () => {
      if (!widths.length) return;

      // Gaussian bumps centred on each third, normalised into shares.
      const bumps = glyphs.map((_, g) =>
        Math.exp(-(((t - (g + 0.5) / n) / SPREAD) ** 2) / 2),
      );
      const bumpSum = bumps.reduce((a, b) => a + b, 0) || 1;
      const grown = neutral.map(
        (w, g) => w * (1 + FOCUS * amount * (bumps[g] / bumpSum - 1 / n)),
      );
      const norm = (target * share) / grown.reduce((a, b) => a + b, 0);

      glyphs.forEach((el, g) => {
        const w = grown[g] * norm;
        const wdth = axisFor(g, w);
        const natural = widthAt(g, wdth);
        const scale = w / natural;
        const flat = Math.abs(scale - 1) < 1e-4;
        el.style.fontVariationSettings = vars(wdth);
        el.style.transform = flat ? "none" : `scaleX(${scale})`;
        // Transforms don't affect layout, so pad the box to the scaled width.
        el.style.marginRight = flat ? "0px" : `${natural * (scale - 1)}px`;
      });
    };

    // Cross-document view transitions snapshot the incoming logo at first paint —
    // before fit() (which waits on document.fonts.ready) has run. Without help the
    // transition would morph from the previous page's fitted wordmark to this
    // page's unfitted default, then snap once fit() lands. So we persist the last
    // fitted appearance and re-apply it synchronously here, before first paint
    // (BaseLayout does the same on `pagereveal`). Viewport is unchanged across a
    // navigation, so the restored values are exact.
    const STORE_KEY = "uto-logo-fit";
    const persist = () => {
      if (opening) return; // never store a mid-opening state
      try {
        sessionStorage.setItem(
          STORE_KEY,
          JSON.stringify({
            cont,
            gap: logo.style.columnGap,
            glyphs: glyphs.map((el) => ({
              fvs: el.style.fontVariationSettings,
              transform: el.style.transform,
              margin: el.style.marginRight,
            })),
          }),
        );
      } catch {}
    };
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null");
      if (saved?.glyphs?.length === n) {
        cont = saved.cont ?? cont;
        logo.style.columnGap = saved.gap;
        glyphs.forEach((el, g) => {
          el.style.fontVariationSettings = saved.glyphs[g].fvs;
          el.style.transform = saved.glyphs[g].transform;
          el.style.marginRight = saved.glyphs[g].margin;
        });
        logo.dataset.fit = "1";
      }
    } catch {}

    // Fail-safe: if the first fit never comes (script error, font stuck), drop
    // the class so the page is not left under its covers.
    const release = () => root.classList.remove("opening", "opening-live");
    const guard = root.classList.contains("opening")
      ? window.setTimeout(
          release,
          Math.max(0, OPENING_GUARD_MS - performance.now()),
        )
      : 0;

    // Back to the normal page: clear every inline style the opening added and
    // stamp the neutral fit, which is also what view transitions restore.
    const finishOpening = () => {
      cancelAnimationFrame(openingRaf);
      window.clearTimeout(guard);
      const ran = opening;
      opening = false;
      share = 1;
      window.clearTimeout(deadline);
      glyphs.forEach((el) => {
        el.style.translate = "";
        el.style.clipPath = "";
        el.style.scale = "";
        el.style.transformOrigin = "";
      });
      if (logo) {
        logo.style.translate = "";
        delete logo.dataset.opening;
      }
      root.style.removeProperty("--opening-top");
      root.style.removeProperty("--opening-bottom");
      release();
      // Stamp the neutral fit again before the next paint.
      if (ran) fit();
    };

    const startOpening = () => {
      if (opening || !fontsReady || !root.classList.contains("opening")) return;
      window.clearTimeout(guard);
      // Too late (the CSS fail-safe has shown the page by now), or an anchor
      // link or restored scroll has put the wordmark off screen.
      if (performance.now() > OPENING_GUARD_MS || window.scrollY !== 0) {
        release();
        return;
      }
      const size = parseFloat(getComputedStyle(logo).fontSize);
      const ink = size * INK;
      const metrics = {
        glyphs: glyphs.length,
        target,
        viewportHeight: window.innerHeight,
        foot: screenFoot(),
        home: logo.getBoundingClientRect().top,
        ink,
        start: startShare(ink, target, totalAt(0)),
      };
      const apply = (f: OpeningFrame) => {
        share = f.share;
        render();
        glyphs.forEach((el, g) => {
          // Letters collapse to, and grow from, their top edge.
          el.style.transformOrigin = "left top";
          el.style.scale = f.height[g] >= 1 ? "" : `1 ${f.height[g]}`;
          if (f.mask[g] >= 1) {
            el.style.translate = "";
            el.style.clipPath = "";
          } else {
            // Each letter rides up from behind its own baseline.
            const { rise, clip } = glyphMask(f.mask[g], size);
            el.style.translate = `0 ${rise}px`;
            el.style.clipPath = `inset(0 0 ${clip}px 0)`;
          }
        });
        // CSS `translate` composes with the glyphs' scaleX transform.
        logo.style.translate = `${f.tx}px ${f.ty}px`;
        root.style.setProperty("--opening-top", `${f.coverTop}px`);
        root.style.setProperty("--opening-bottom", `${f.coverBottom}px`);
      };

      opening = true;
      seenWidth = home.clientWidth;
      seenHeight = window.innerHeight;
      // Whatever happens to the frames (a throw, a tab in the background),
      // the page is uncovered shortly after the opening should have ended.
      deadline = window.setTimeout(finishOpening, OPENING_MS + 600);
      root.classList.add("opening-live"); // calls off the CSS fail-safe
      try {
        apply(openingFrame(0, metrics));
      } catch {
        finishOpening();
        return;
      }
      logo.dataset.opening = "1"; // the wordmark may show now
      const t0 = performance.now();
      const step = (now: number) => {
        const f = openingFrame(now - t0, metrics);
        // Done, or called off from outside: the head script drops the class
        // on the first key press, so keyboard users are not left tabbing
        // through a covered page, and on the first scroll. Nothing locks the
        // scroll; a lock would move the page sideways where scrollbars take
        // up room.
        if (f.done || !root.classList.contains("opening")) {
          finishOpening();
          return;
        }
        try {
          apply(f);
        } catch {
          finishOpening();
          return;
        }
        openingRaf = requestAnimationFrame(step);
      };
      openingRaf = requestAnimationFrame(step);
    };

    const fit = () => {
      const cs = getComputedStyle(home);
      const box = home.getBoundingClientRect();
      const padL = parseFloat(cs.paddingLeft);
      const avail = home.clientWidth - padL - parseFloat(cs.paddingRight);
      left = box.left + padL;
      span = Math.max(1, avail);
      target = avail - (n - 1) * GAP;

      // Measure every glyph across the width axis, unscaled.
      widths = glyphs.map(() => []);
      glyphs.forEach((el) => {
        el.style.transform = "none";
        el.style.marginRight = "0px";
      });
      for (let s = 0; s < SAMPLES; s++) {
        glyphs.forEach(
          (el) => (el.style.fontVariationSettings = vars(s * STEP)),
        );
        glyphs.forEach((el, g) =>
          widths[g].push(el.getBoundingClientRect().width),
        );
      }

      // Neutral fit: one shared axis value (plus a shared scale when the axis
      // alone can't reach), so without focus all three glyphs match.
      let wdth = 100;
      let scale = 1;
      if (target <= totalAt(0)) {
        wdth = 0;
        scale = target / totalAt(0);
      } else if (target >= totalAt(100)) {
        scale = target / totalAt(100);
      } else {
        let lo = 0;
        let hi = 100;
        for (let i = 0; i < 20; i++) {
          const mid = (lo + hi) / 2;
          if (totalAt(mid) < target) lo = mid;
          else hi = mid;
        }
        wdth = (lo + hi) / 2;
      }
      neutral = glyphs.map((_, g) => widthAt(g, wdth) * scale);

      logo.style.columnGap = `${GAP}px`;
      render();
      logo.dataset.fit = "1";
      persist(); // so the next page can restore this exact fit before first paint
      startOpening();
    };

    let fitRaf = 0;
    const scheduleFit = () => {
      if (opening) {
        // The observer's first callback and mobile bar changes report the same
        // size; only a real resize ends the opening, by jumping to its end.
        if (home.clientWidth === seenWidth && window.innerHeight === seenHeight)
          return;
        finishOpening(); // refits by itself
        return;
      }
      cancelAnimationFrame(fitRaf);
      fitRaf = requestAnimationFrame(fit);
    };

    if (document.fonts?.ready)
      document.fonts.ready.then(() => {
        if (signal.aborted) return;
        fontsReady = true;
        fit();
      });
    else fit();
    const resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(home);
    cleanups.push(() => {
      resizeObserver.disconnect();
      cancelAnimationFrame(fitRaf);
    });
    window.addEventListener("resize", scheduleFit, { signal });

    // One rAF loop eases focus towards the pointer and re-renders; it stops
    // once everything has settled.
    let raf = 0;
    let last = 0;
    cleanups.push(() => cancelAnimationFrame(raf));
    cleanups.push(() => {
      window.clearTimeout(guard);
      if (opening) finishOpening(); // leaves nothing covered behind
    });
    // A page switch mid-opening: the reel must capture the normal page, and
    // the back/forward cache must not keep a covered one.
    const leave = () => {
      if (opening) finishOpening();
      else release(); // still waiting for the font: never start on this page
    };
    window.addEventListener("pageswap", leave, { signal });
    window.addEventListener("pagehide", leave, { signal });
    const tick = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      const k = 1 - Math.exp(-dt / EASE_MS);
      t += (tTarget - t) * k;
      amount += (amountTarget - amount) * k;
      const settled =
        Math.abs(tTarget - t) < 1e-3 && Math.abs(amountTarget - amount) < 1e-3;
      if (settled) {
        t = tTarget;
        amount = amountTarget;
      }
      render();
      if (settled) {
        raf = 0;
        last = 0;
        persist(); // keep the stored appearance in sync for the next navigation
      } else {
        raf = requestAnimationFrame(tick);
      }
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch" || opening) return; // keep touch devices steady
        const next = Math.round(
          Math.min(1, Math.max(0, e.clientX / window.innerWidth)) * 100,
        );
        if (next !== cont) {
          cont = next;
          kick();
        }
      },
      { passive: true, signal },
    );

    logo.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch" || reduceMotion.matches || opening)
          return;
        tTarget = Math.min(1, Math.max(0, (e.clientX - left) / span));
        // Entering from rest: start the focus where the pointer is, not where
        // it last left, so it grows in place instead of sweeping across.
        if (amount < 0.02) t = tTarget;
        amountTarget = 1;
        kick();
      },
      { signal },
    );
    logo.addEventListener(
      "pointerleave",
      () => {
        if (opening) return;
        amountTarget = 0;
        kick();
      },
      { signal },
    );
  }

  return () => {
    ac.abort();
    cleanups.forEach((fn) => fn());
  };
}
