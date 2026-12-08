import CloseIcon from "@/components/site/CloseIcon";
import { isRouteActive } from "@/lib/routes";
import type { SiteSettings } from "@/lib/content/types";

import OClock from "./OClock";
import ClockScript from "./SiteHeader.client";
import "./SiteHeader.css";

interface Props {
  settings: SiteSettings;
  /** Pathname of the page being rendered, for the active nav chip. */
  path: string;
}

// A nav item is active when its real route matches the current path. Items still
// pointing at placeholder targets ("#") never match.
function isNavActive(path: string, href: string) {
  return href.startsWith("/") && isRouteActive(path, href);
}

// Build-time German date and time; refreshed client-side to stay current.
function formatGermanDate(date: Date): string {
  const weekday = new Intl.DateTimeFormat("de-CH", { weekday: "long" }).format(
    date,
  );
  const month = new Intl.DateTimeFormat("de-CH", { month: "long" }).format(
    date,
  );
  const time = new Intl.DateTimeFormat("de-CH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${weekday} ${date.getDate()}. ${month} ${date.getFullYear()} ${time} Uhr`;
}

export default function SiteHeader({ settings, path }: Props) {
  const now = new Date();
  const today = formatGermanDate(now);

  return (
    <>
      <header className="site-header">
        {/* Phones: one row, the rest is in the menu sheet below. */}
        <div className="site-header__bar">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className="chip"
            href="/"
            data-label="STUDIO UTO"
            aria-label={`${settings.name} — Startseite`}
          >
            STUDIO UTO
          </a>
          <button
            type="button"
            className="chip site-header__menu"
            popoverTarget="site-menu"
          >
            Menü
          </button>
        </div>

        <div className="site-header__group site-header__meta">
          {/* Plain anchor on purpose: navigation stays a full document load for
              the cross-document view transitions. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className="chip"
            href="/"
            data-label="STUDIO UTO"
            aria-label={`${settings.name} — Startseite`}
          >
            STUDIO UTO
          </a>
          <time
            className="chip"
            id="today"
            dateTime={now.toISOString()}
            suppressHydrationWarning
          >
            {today}
          </time>
        </div>

        <nav
          className="site-header__group site-header__nav"
          aria-label="Hauptnavigation"
        >
          {settings.primaryNav.map((item) => {
            const active = isNavActive(path, item.href);
            return (
              <a
                key={item.label}
                className={active ? "chip chip--active" : "chip"}
                href={item.href}
                data-label={item.label}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="site-header__group site-header__socials">
          {settings.socials.map((item) => (
            <a
              key={item.label}
              className="chip"
              href={item.href}
              data-label={item.label}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
            >
              {item.label}
            </a>
          ))}
        </div>
      </header>

      {/* The phone menu: a grey sheet that rises like the chip fill, the
          pages flush left at display size. A native popover, so it opens,
          closes on Escape or outside tap, and needs no script. */}
      <div id="site-menu" popover="auto" className="site-menu">
        <div className="site-menu__top">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            className="chip"
            href="/"
            data-label="STUDIO UTO"
            aria-label={`${settings.name} — Startseite`}
          >
            STUDIO UTO
          </a>
          <button
            type="button"
            className="chip site-menu__close"
            popoverTarget="site-menu"
            popoverTargetAction="hide"
          >
            Schliessen
            <CloseIcon />
          </button>
        </div>
        <time
          className="chip site-menu__date"
          data-today
          dateTime={now.toISOString()}
          suppressHydrationWarning
        >
          {today}
        </time>
        <nav className="site-menu__nav" aria-label="Hauptnavigation">
          {settings.primaryNav.map((item) => {
            const active = isNavActive(path, item.href);
            return (
              <a
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-disabled={item.href === "#" || undefined}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
        <div className="site-menu__socials">
          {settings.socials.map((item) => (
            <a
              key={item.label}
              className="chip"
              href={item.href}
              data-label={item.label}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>

      {/* Clicking the date (or the O) opens the O clock. */}
      <OClock />
      <ClockScript />
    </>
  );
}
