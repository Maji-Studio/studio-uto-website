import type { GlobalConfig } from "payload";
import { anyone } from "../../access/anyone";
import { authenticated } from "../../access/authenticated";
import { navFields } from "../../fields/links";
import { rowLabel } from "../../fields/RowLabel/config";
import { revalidateGlobal } from "../../utilities/revalidate";
import { validateSections } from "./sameAsTitle";

export const Information: GlobalConfig = {
  slug: "information",
  label: "Information",
  access: { read: anyone, update: authenticated },
  hooks: { afterChange: [revalidateGlobal] },
  fields: [
    {
      name: "sections",
      label: "Abschnitte",
      labels: { singular: "Abschnitt", plural: "Abschnitte" },
      type: "array",
      validate: validateSections,
      admin: {
        initCollapsed: true,
        components: { RowLabel: rowLabel("section") },
      },
      fields: [
        { name: "title", label: "Titel", type: "text", required: true },
        {
          type: "tabs",
          tabs: [
            {
              label: "Inhalt",
              fields: [
                {
                  name: "blocks",
                  label: "Blöcke",
                  labels: { singular: "Block", plural: "Blöcke" },
                  type: "array",
                  admin: {
                    initCollapsed: true,
                    components: { RowLabel: rowLabel("block") },
                  },
                  fields: [
                    {
                      type: "tabs",
                      tabs: [
                        {
                          label: "Text",
                          fields: [
                            {
                              name: "label",
                              label: "Überschrift",
                              type: "text",
                            },
                            {
                              name: "text",
                              label: "Text",
                              type: "textarea",
                              admin: {
                                description:
                                  "Absätze durch eine Leerzeile trennen.",
                              },
                            },
                            { name: "note", label: "Hinweis", type: "text" },
                          ],
                        },
                        {
                          label: "Wertepaare",
                          fields: [
                            {
                              name: "pairs",
                              label: "Wertepaare",
                              labels: {
                                singular: "Wertepaar",
                                plural: "Wertepaare",
                              },
                              type: "array",
                              fields: [
                                {
                                  name: "term",
                                  label: "Begriff",
                                  type: "text",
                                  required: true,
                                },
                                {
                                  name: "detail",
                                  label: "Wert",
                                  type: "text",
                                  required: true,
                                },
                              ],
                            },
                          ],
                        },
                        {
                          label: "Liste",
                          fields: [
                            {
                              name: "lines",
                              label: "Liste",
                              type: "textarea",
                              admin: { description: "Ein Eintrag pro Zeile." },
                            },
                          ],
                        },
                        {
                          label: "Links",
                          fields: [
                            {
                              name: "links",
                              label: "Links",
                              labels: { singular: "Link", plural: "Links" },
                              type: "array",
                              fields: [
                                ...navFields,
                                {
                                  name: "detail",
                                  label: "Ziel (rechts)",
                                  type: "text",
                                  required: true,
                                },
                              ],
                            },
                          ],
                        },
                        {
                          label: "Bilder",
                          fields: [
                            {
                              name: "figure",
                              label: "Bild",
                              type: "upload",
                              relationTo: "media",
                            },
                            {
                              name: "galleryName",
                              label: "Galerie-Name",
                              type: "text",
                            },
                            {
                              name: "galleryImages",
                              label: "Galerie-Bilder",
                              type: "upload",
                              relationTo: "media",
                              hasMany: true,
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              label: "Navigation",
              fields: [
                {
                  name: "navLabel",
                  label: "Kurztitel Navigation",
                  type: "text",
                },
                {
                  name: "anchor",
                  label: "Anker (URL #…)",
                  type: "text",
                  required: true,
                  validate: (value: string | null | undefined) =>
                    /^[a-z0-9-]+$/.test(value ?? "") ||
                    "Nur a–z, 0–9 und Bindestriche verwenden.",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
