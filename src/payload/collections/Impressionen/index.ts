import type { CollectionConfig } from "payload";
import { anyone } from "../../access/anyone";
import { authenticated } from "../../access/authenticated";
import {
  revalidateAfterChange,
  revalidateAfterDelete,
} from "../../utilities/revalidate";
import { parseFocalPoint } from "../../fields/FocalPoint/focalPoint";
import { rowLabel } from "../../fields/RowLabel/config";

export const Impressionen: CollectionConfig = {
  slug: "impressionen",
  labels: { singular: "Impression", plural: "Impressionen" },
  admin: { useAsTitle: "name" },
  orderable: true,
  versions: false,
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "client", label: "Für (Kunde)", type: "text" },
    {
      name: "images",
      label: "Bilder",
      labels: { singular: "Bild", plural: "Bilder" },
      type: "array",
      admin: { components: { RowLabel: rowLabel("image") } },
      fields: [
        {
          name: "image",
          label: "Bild",
          type: "upload",
          relationTo: "media",
          required: true,
        },
        {
          name: "objectPosition",
          label: "Bildausschnitt",
          type: "text",
          validate: (value: string | null | undefined) =>
            !value?.trim() ||
            parseFocalPoint(value) !== null ||
            "Als Prozentwerte angeben, z. B. 50% 15%.",
          admin: {
            components: {
              Field:
                "/payload/fields/FocalPoint/FocalPointField#FocalPointField",
            },
          },
        },
      ],
    },
  ],
};
