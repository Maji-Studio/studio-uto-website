import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/metadata";

/** Indexable pages. /sketch/ is noindex and stays out. */
const PAGES = [
  { path: "/", priority: 1 },
  { path: "/information/", priority: 0.9 },
  { path: "/kontakt/", priority: 0.8 },
  { path: "/equipment/katalog/", priority: 0.8 },
  { path: "/impressionen/", priority: 0.6 },
  { path: "/studio-3d/", priority: 0.5 },
  { path: "/impressum/", priority: 0.2 },
  { path: "/agb/", priority: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(({ path, priority }) => ({
    url: absoluteUrl(path),
    changeFrequency: "monthly",
    priority,
  }));
}
