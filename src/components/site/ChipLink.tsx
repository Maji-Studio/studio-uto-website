import type { ComponentPropsWithoutRef, ReactNode } from "react";

/**
 * The arrow a call-to-action chip carries after its label: → to a page of
 * this site, ↗ when the link leaves it (another site, the mail app), ↓ for a
 * download. The text selector (U+FE0E) keeps ↗ from turning into an emoji.
 */
export function linkArrow(href: string, download = false): string {
  if (download) return "↓";
  // "//host/…" is another site, not a path.
  return /^(\/(?!\/)|#)/.test(href) ? "→" : "↗︎";
}

interface Props extends Omit<
  ComponentPropsWithoutRef<"a">,
  "children" | "download" | "href"
> {
  href: string;
  label: string;
  /** Opens in a new tab. */
  external?: boolean;
  download?: boolean;
  /** After the label, e.g. a hover peek. */
  children?: ReactNode;
}

/**
 * A chip that is a call to action: a link set as a button, with its arrow.
 * Navigation (header, phone menu, footer, section nav) stays a plain chip,
 * and chips that end something carry the close mark (CloseIcon.tsx) instead.
 *
 * The arrow is decorative, so it is hidden from the accessible name. The
 * rising hover fill repeats label and arrow from data-label (global.css).
 */
export default function ChipLink({
  href,
  label,
  external,
  download,
  className,
  children,
  ...rest
}: Props) {
  const arrow = linkArrow(href, download);
  return (
    <a
      {...rest}
      className={className ? `chip ${className}` : "chip"}
      href={href}
      data-label={`${label} ${arrow}`}
      download={download}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      <span>
        {label} <span aria-hidden="true">{arrow}</span>
      </span>
      {children}
    </a>
  );
}
