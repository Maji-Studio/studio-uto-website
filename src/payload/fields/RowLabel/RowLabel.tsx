"use client";

import { useRowLabel } from "@payloadcms/ui";

import { rowLabel, type RowLabelKind } from "./labels";

export function RowLabel({ kind }: { kind: RowLabelKind }) {
  const { data, rowNumber } = useRowLabel<Parameters<typeof rowLabel>[1]>();
  return <span>{rowLabel(kind, data, rowNumber)}</span>;
}
