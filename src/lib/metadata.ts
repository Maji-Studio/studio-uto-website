import type { Metadata } from "next";

import { getSiteSettings } from "@/lib/content";

/**
 * The public origin, e.g. https://studio-uto.ch. Canonical URLs, Open Graph
 * URLs, the sitemap and robots.txt all build on it, so production must set
 * NEXT_PUBLIC_SERVER_URL to the live domain (no www) before the build.
 */
export function siteUrl(): URL {
  const url = process.env.NEXT_PUBLIC_SERVER_URL;
  if (!url && process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_SERVER_URL is not set: canonical URLs would point to localhost",
    );
  }
  return new URL(url || "http://localhost:3060");
}

/** Absolute URL for a site path ("/kontakt/" → "https://studio-uto.ch/kontakt/"). */
export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl()).toString();
}

/** Share image for every page: the studio panorama, 1200 × 630. */
export const OG_IMAGE = {
  url: "/og.jpg",
  width: 1200,
  height: 630,
  alt: "Studio Uto: die Shooting-Fläche mit Fensterfront und Moltonvorhängen",
};

interface PageMeta {
  title: string;
  description: string;
  /** The page's own path with trailing slash, e.g. "/kontakt/". */
  path: string;
  /** Keep the page out of search results (work-in-progress pages). */
  noindex?: boolean;
  /** Use the title as given, without the " | Studio Uto" suffix. */
  absoluteTitle?: boolean;
}

/** Head metadata for a page: "<title> | Studio Uto" unless absoluteTitle. */
export async function pageMetadata({
  title,
  description,
  path,
  noindex = false,
  absoluteTitle = false,
}: PageMeta): Promise<Metadata> {
  const site = await getSiteSettings();
  const fullTitle = absoluteTitle ? title : `${title} | ${site.name}`;
  return {
    metadataBase: siteUrl(),
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: "website",
      locale: "de_CH",
      siteName: site.name,
      title: fullTitle,
      description,
      url: path,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [OG_IMAGE.url],
    },
    icons: {
      icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}
