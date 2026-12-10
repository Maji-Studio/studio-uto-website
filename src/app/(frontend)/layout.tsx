import type { ReactNode } from "react";

import PageTransition from "@/components/site/PageTransition";
import TransitionReel from "@/components/site/TransitionReel";
import "@/styles/global.css";

/*
 * Cross-document (MPA) View Transitions. Each navigation stays a real page
 * load — so the logo's fit/contrast script runs fresh every time — while the
 * browser animates between the outgoing and incoming snapshots. Chromium-only
 * today; other browsers fall back to an instant navigation with no breakage.
 *
 * The opt-in must be inline and first: when the new page was revealed before
 * an external stylesheet applied, Chrome aborted the transition ("ViewTransition
 * opt-in disabled") on roughly half of all navigations. The choreography itself
 * stays in global.css.
 */
const viewTransitionOptIn = `
      @view-transition {
        navigation: auto;
      }
    `;

/*
 * View-transition logo restore. A cross-document transition snapshots the
 * incoming logo at its first rendering opportunity — which is BEFORE the
 * logo script fits it — so the wordmark would morph from the previous page's
 * fitted state to this page's unfitted default and then snap. The `pagereveal`
 * event fires after the new DOM is parsed but before that snapshot, so we
 * re-apply the last fitted appearance there. The listener must be registered
 * from a classic, parser-blocking head script to be in place before
 * `pagereveal` fires. Logo.script.ts persists the values; here we only paint
 * them in time.
 */
const logoRestore = `
      window.addEventListener("pagereveal", () => {
        try {
          var saved = JSON.parse(
            sessionStorage.getItem("uto-logo-fit") || "null",
          );
          if (!saved) return;
          var logo = document.querySelector(".logo");
          if (!logo) return;
          var glyphs = logo.querySelectorAll(":scope > span");
          if (!saved.glyphs || saved.glyphs.length !== glyphs.length) return;
          logo.style.columnGap = saved.gap;
          saved.glyphs.forEach(function (s, i) {
            glyphs[i].style.fontVariationSettings = s.fvs;
            glyphs[i].style.transform = s.transform;
            glyphs[i].style.marginRight = s.margin;
          });
          logo.dataset.fit = "1";
        } catch (e) {}
      });
    `;

/*
 * The opening gate. The opening (Logo.script.ts, opening.ts, global.css) plays
 * once per visit, on the first page a tab loads. This decides before first
 * paint, so the covers are already up and nothing flashes: the first page of
 * the tab sets the session flag and gets html.opening, unless the visitor
 * prefers reduced motion, comes from another page of this site (a link opened
 * in a new tab), follows an anchor link or opens /studio-3d/ (whose stage and
 * haze palette sit behind the page). Every later page, reloads and
 * back/forward included, finds the flag and plays nothing, so those keep the
 * view-transition reel. The first key press calls it off, so nobody tabs
 * through a covered page; so does the first scroll, wheel or touch drag (the
 * scroll is never locked); and so does leaving the page, so the back/forward
 * cache never keeps a covered one. The flag is set whether or not the opening plays: a
 * reduced-motion visitor does not get it later in the session either. If
 * sessionStorage is unavailable, nothing plays.
 */
const openingGate = `
      (function () {
        try {
          var seen = sessionStorage.getItem("uto-opening");
          sessionStorage.setItem("uto-opening", "1");
          if (seen) return;
          var nav = performance.getEntriesByType("navigation")[0];
          if (nav && nav.type !== "navigate") return;
          if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          if (location.pathname.indexOf("/studio-3d") === 0) return;
          if (location.hash) return;
          if (
            document.referrer &&
            document.referrer.indexOf(location.origin + "/") === 0
          )
            return;
          var root = document.documentElement;
          root.classList.add("opening");
          var off = function () {
            root.classList.remove("opening", "opening-live");
          };
          addEventListener("keydown", off, { once: true, capture: true });
          ["scroll", "wheel", "touchmove"].forEach(function (type) {
            addEventListener(type, off, { once: true, passive: true });
          });
          addEventListener("pagehide", off, { once: true });
        } catch (e) {}
      })();
    `;

/*
 * A page without the wordmark (a 404, say) has nothing to open with, so it
 * drops the class as soon as its markup is parsed instead of waiting under the
 * covers for the fail-safe.
 */
const openingNeedsLogo = `
      if (!document.querySelector(".logo"))
        document.documentElement.classList.remove("opening");
    `;

export default function FrontendLayout({ children }: { children: ReactNode }) {
  // The pagereveal handlers in <head> add classes and custom properties to
  // <html> (vt-page, vt-reel-on, --vt-*) before React hydrates it.
  return (
    <html lang="de-CH" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/UTOVariableVF.ttf"
          as="font"
          type="font/ttf"
          crossOrigin=""
        />
        <style dangerouslySetInnerHTML={{ __html: viewTransitionOptIn }} />
        <script dangerouslySetInnerHTML={{ __html: openingGate }} />
        <script dangerouslySetInnerHTML={{ __html: logoRestore }} />
        <PageTransition />
      </head>
      <body>
        <a className="skip-link" href="#content">
          Zum Inhalt springen
        </a>
        {children}
        <script dangerouslySetInnerHTML={{ __html: openingNeedsLogo }} />
        <TransitionReel />
      </body>
    </html>
  );
}
