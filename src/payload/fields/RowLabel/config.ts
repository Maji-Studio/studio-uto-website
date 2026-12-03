import type { RowLabelKind } from "./labels";

/** Admin component reference for a readable array row label. */
export const rowLabel = (kind: RowLabelKind) => ({
  path: "/payload/fields/RowLabel/RowLabel#RowLabel",
  clientProps: { kind },
});
