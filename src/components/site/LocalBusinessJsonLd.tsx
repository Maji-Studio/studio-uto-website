import type { SiteSettings } from "@/lib/content/types";
import { absoluteUrl, OG_IMAGE } from "@/lib/metadata";

/**
 * schema.org LocalBusiness for the home page, built from the CMS site
 * settings so name, address and contact never drift from what the page shows.
 * Hours and prices stay out: they live as free text in the CMS sections.
 */
export default function LocalBusinessJsonLd({
  settings,
}: {
  settings: SiteSettings;
}) {
  const { name, description, contact, address, socials } = settings;
  // "8048 Zürich" → postal code + locality.
  const [, postalCode, locality] = address.city.match(/^(\d{4})\s+(.+)$/) ?? [];
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": absoluteUrl("/#business"),
    name,
    description,
    url: absoluteUrl("/"),
    image: absoluteUrl(OG_IMAGE.url),
    email: contact.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: address.street,
      ...(postalCode
        ? { postalCode, addressLocality: locality }
        : { addressLocality: address.city }),
      addressCountry: "CH",
    },
    sameAs: socials.filter((s) => s.external).map((s) => s.href),
  };
  return (
    <script
      type="application/ld+json"
      // JSON.stringify does not escape "<"; do it so CMS text cannot close the tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
