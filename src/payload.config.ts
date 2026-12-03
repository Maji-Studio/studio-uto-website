import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { mcpPlugin } from "@payloadcms/plugin-mcp";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { sharpTransformer } from "@payloadcms/transformer-sharp";
import { mkdirSync } from "fs";
import { de } from "payload/i18n/de";
import { en } from "payload/i18n/en";
import path from "path";
import { buildConfig } from "payload";
import { fileURLToPath, pathToFileURL } from "url";

import { Media, mediaVariants } from "./payload/collections/Media/Media";
import { Users } from "./payload/collections/Users";
import { Impressionen } from "./payload/collections/Impressionen";
import { SiteSettings } from "./payload/globals/SiteSettings";
import { Information } from "./payload/globals/Information";
import { createEmailAdapter } from "./payload/email";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const databaseUri = process.env.DATABASE_URI || "file:./data/payload.db";
// libSQL does not create the folder for a local database file.
if (databaseUri.startsWith("file:")) {
  const databaseFile = fileURLToPath(
    new URL(databaseUri, pathToFileURL(`${process.cwd()}/`)),
  );
  mkdirSync(path.dirname(databaseFile), { recursive: true });
}

export default buildConfig({
  email: createEmailAdapter(),
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
  },
  i18n: { supportedLanguages: { de, en }, fallbackLanguage: "de" },
  collections: [Users, Media, Impressionen],
  globals: [SiteSettings, Information],
  plugins: [
    mcpPlugin({
      collections: {
        users: {
          tools: {
            count: false,
            countVersions: false,
            create: false,
            delete: false,
            duplicate: false,
            find: false,
            findDistinct: false,
            findVersionByID: false,
            findVersions: false,
            getCollectionSchema: false,
            getUploadInstructions: false,
            restoreVersion: false,
            update: false,
          },
        },
        media: {
          description:
            "Image uploads and alt text used in the website's project impressions and Information page images and galleries.",
        },
        impressionen: {
          description:
            "Ordered projects with names, optional clients, and images with crop positions for the Impressionen page.",
        },
      },
      globals: {
        "site-settings": {
          description:
            "The website's name, search description, contact details, address, navigation, and credits shown on the Kontakt page.",
        },
        information: {
          description:
            "Studio information in anchored sections with text, facts, lists, links, and images for the Information page and homepage.",
        },
      },
    }),
  ],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  db: sqliteAdapter({
    client: { url: databaseUri },
    wal: true,
    // The stdio MCP server sets this: the dev server owns schema pushes, and
    // the push spinner would corrupt the MCP stream on stdout.
    push: process.env.PAYLOAD_DB_PUSH !== "false",
    migrationDir: path.resolve(dirname, "migrations"),
  }),
  upload: {
    transformers: [
      sharpTransformer({
        dynamic: false,
        collections: {
          media: {
            resizeOptions: {
              width: 2560,
              fit: "inside",
              withoutEnlargement: true,
            },
            formatOptions: { format: "webp", options: { quality: 82 } },
            variants: mediaVariants,
          },
        },
      }),
    ],
  },
});
