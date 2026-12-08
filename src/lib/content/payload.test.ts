import { describe, expect, it } from "vitest";
import type {
  Impressionen,
  Information,
  Media,
  SiteSetting,
} from "@/payload-types";
import {
  toContentImage,
  toImpressions,
  toSiteSettings,
  toStudioSections,
} from "./payload";

const media: Media = {
  id: 1,
  alt: "Studio",
  url: "/original.jpg",
  width: 2560,
  height: 1707,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

describe("toContentImage", () => {
  it("drops the trailing slash Payload adds to file URLs", () => {
    expect(
      toContentImage({ ...media, url: "/api/media/file/a.jpg/" })?.src,
    ).toBe("/api/media/file/a.jpg");
  });

  it("prefers the main file when a size is missing and preserves the crop", () => {
    expect(
      toContentImage(
        {
          ...media,
          variants: { sm: { url: "/sm.jpg", width: 480, height: 320 } },
        },
        {
          objectPosition: "50% 15%",
        },
      ),
    ).toEqual({
      src: "/original.jpg",
      srcSet: "/sm.jpg 480w, /original.jpg 2560w",
      width: 2560,
      height: 1707,
      alt: "Studio",
      objectPosition: "50% 15%",
    });
  });

  it("falls back to the largest usable variant only when the main URL is absent", () => {
    expect(
      toContentImage({
        ...media,
        url: null,
        variants: {
          sm: { url: "/sm.jpg", width: 480, height: 320 },
          xl: { url: "/xl.jpg", width: 1920, height: 1280 },
          lg: { url: "/broken.jpg" },
        },
      }),
    ).toEqual({
      src: "/xl.jpg",
      srcSet: "/sm.jpg 480w, /xl.jpg 1920w",
      width: 1920,
      height: 1280,
      alt: "Studio",
    });
  });

  it("sorts srcSet by width, excludes the admin thumbnail and strips every URL's trailing slash", () => {
    expect(
      toContentImage({
        ...media,
        url: "https://cdn.example.test/main.webp/",
        variants: {
          xl: { url: "https://cdn.example.test/xl.webp/", width: 1920 },
          thumbnail: { url: "/thumbnail.webp/", width: 400, height: 300 },
          md: { url: "/api/media/file/md.webp/", width: 768 },
          sm: { url: "/api/media/file/sm.webp///", width: 480 },
          lg: { url: "/missing-width.webp/" },
        },
      }),
    ).toEqual({
      src: "https://cdn.example.test/main.webp",
      srcSet:
        "/api/media/file/sm.webp 480w, /api/media/file/md.webp 768w, https://cdn.example.test/xl.webp 1920w, https://cdn.example.test/main.webp 2560w",
      width: 2560,
      height: 1707,
      alt: "Studio",
    });
  });

  it("keeps local Payload file URLs in src and the width-sorted srcSet", () => {
    expect(
      toContentImage({
        ...media,
        url: "/api/media/file/main.webp/",
        variants: {
          md: { url: "/api/media/file/main-md.webp/", width: 768 },
          sm: { url: "/api/media/file/main-sm.webp/", width: 480 },
          thumbnail: {
            url: "/api/media/file/main-thumbnail.webp/",
            width: 400,
          },
        },
      }),
    ).toEqual({
      src: "/api/media/file/main.webp",
      srcSet:
        "/api/media/file/main-sm.webp 480w, /api/media/file/main-md.webp 768w, /api/media/file/main.webp 2560w",
      width: 2560,
      height: 1707,
      alt: "Studio",
    });
  });

  it("deduplicates widths and prefers the main file at its width", () => {
    expect(
      toContentImage({
        ...media,
        width: 768,
        height: 512,
        variants: {
          sm: { url: "/sm.webp", width: 480 },
          md: { url: "/md.webp", width: 768 },
          lg: { url: "/lg.webp", width: 768 },
        },
      })?.srcSet,
    ).toBe("/sm.webp 480w, /original.jpg 768w");
  });

  it("omits srcSet with only one distinct candidate width", () => {
    expect(toContentImage(media)).not.toHaveProperty("srcSet");
    expect(
      toContentImage({
        ...media,
        variants: {
          thumbnail: { url: "/thumbnail.webp", width: 400, height: 300 },
          sm: { url: "/duplicate.webp", width: media.width },
          md: { width: 768 },
        },
      }),
    ).not.toHaveProperty("srcSet");
    expect(
      toContentImage({
        ...media,
        url: null,
        variants: { sm: { url: "/sm.webp/", width: 480, height: 320 } },
      }),
    ).toEqual({ src: "/sm.webp", width: 480, height: 320, alt: "Studio" });
  });

  it("omits unpopulated, missing and dimensionless images", () => {
    expect(toContentImage(1)).toBeUndefined();
    expect(toContentImage(null)).toBeUndefined();
    expect(toContentImage({ ...media, width: null })).toBeUndefined();
    expect(toContentImage({ ...media, url: null })).toBeUndefined();
  });
});

describe("toStudioSections", () => {
  it("splits paragraphs and lines, trims whitespace and drops empty entries", () => {
    const global: Information = {
      id: 1,
      sections: [
        {
          anchor: "studio",
          title: "Studio",
          navLabel: " ",
          blocks: [
            {
              label: " Details ",
              text: "  Eins\r\nweiter.\r\n \r\n Zwei.\n\n\n ",
              lines: " A\r\n\n B \n ",
              note: " Hinweis ",
            },
          ],
        },
      ],
    };
    expect(toStudioSections(global)).toEqual([
      {
        id: "studio",
        title: "Studio",
        blocks: [
          {
            label: "Details",
            text: ["Eins\r\nweiter.", "Zwei."],
            lines: ["A", "B"],
            note: "Hinweis",
          },
        ],
      },
    ]);
  });

  it("omits empty blocks and optional keys, including unpopulated galleries", () => {
    expect(
      toStudioSections({
        id: 1,
        sections: [
          {
            anchor: "daten",
            title: "Daten",
            blocks: [
              {
                label: " ",
                text: "\n\n",
                lines: "\n",
                note: " ",
                pairs: [],
                links: [],
              },
              {
                label: "Empty heading",
                galleryName: "Gallery",
                galleryImages: [999],
              },
              { text: "Content", figure: 999, note: "" },
            ],
          },
        ],
      }),
    ).toEqual([
      { id: "daten", title: "Daten", blocks: [{ text: ["Content"] }] },
    ]);
    expect(toStudioSections({ id: 1 })).toEqual([]);
  });

  it("maps galleries, figures, pairs and links without CMS metadata", () => {
    const global: Information = {
      id: 1,
      sections: [
        {
          anchor: "bilder",
          title: "Bilder",
          blocks: [
            {
              figure: media,
              galleryName: " Studio ",
              galleryImages: [999, media],
              pairs: [{ term: "Tag", detail: "850", id: "pair" }],
              links: [
                {
                  label: "Buchen",
                  detail: "Anfragen",
                  href: "/kontakt/",
                  external: null,
                  id: "link",
                },
              ],
            },
          ],
        },
      ],
    };
    expect(toStudioSections(global)[0].blocks).toEqual([
      {
        figure: toContentImage(media),
        gallery: { name: "Studio", images: [toContentImage(media)] },
        pairs: [{ term: "Tag", detail: "850" }],
        links: [{ label: "Buchen", detail: "Anfragen", href: "/kontakt/" }],
      },
    ]);
  });
});

it("maps impression order, client names and focal positions", () => {
  const docs: Impressionen[] = [
    {
      id: 1,
      name: "Nicolas",
      client: " Manor ",
      images: [{ image: 999 }, { image: media, objectPosition: "50% 15%" }],
      createdAt: "",
      updatedAt: "",
    },
    { id: 2, name: "Matthias", client: " ", createdAt: "", updatedAt: "" },
  ];
  expect(toImpressions(docs)).toEqual([
    {
      name: "Nicolas",
      client: "Manor",
      images: [{ ...toContentImage(media), objectPosition: "50% 15%" }],
    },
    { name: "Matthias", images: [] },
  ]);
});

it("maps settings without leaking document and nested row IDs", () => {
  const global: SiteSetting = {
    id: 1,
    name: "Studio Uto",
    description: "Studio",
    contact: {
      email: "info@example.test",
      instagram: "https://example.test",
      instagramHandle: "@studio",
    },
    address: { name: "Atelier", street: "Flüelastrasse 16", city: "Zürich" },
    primaryNav: [
      { label: "Studio", href: "/", external: false, id: "row" },
      { label: "Equipment", href: "#", id: "equipment" },
    ],
    socials: [
      { label: "Instagram", href: "https://example.test", external: true },
    ],
    beteiligte: [{ name: "Person", url: "https://example.test", id: "person" }],
  };
  expect(toSiteSettings(global)).toEqual({
    name: global.name,
    description: global.description,
    contact: global.contact,
    address: global.address,
    primaryNav: [
      { label: "Studio", href: "/" },
      { label: "Equipment", href: "/equipment/katalog/" },
    ],
    socials: [
      { label: "Instagram", href: "https://example.test", external: true },
    ],
    beteiligte: [{ name: "Person", url: "https://example.test" }],
  });
  expect(
    toSiteSettings({
      ...global,
      primaryNav: [
        { label: "Equipment", href: "/equipment/studio-uto-katalog.html" },
      ],
    }).primaryNav,
  ).toEqual([{ label: "Equipment", href: "/equipment/katalog/" }]);
});
