export type RowLabelKind = "section" | "block" | "image";

type RowData = {
  title?: string | null;
  label?: string | null;
  text?: string | null;
  lines?: string | null;
  pairs?: unknown[] | null;
  links?: unknown[] | null;
  figure?: unknown;
  galleryImages?: unknown[] | null;
  note?: string | null;
};

const SNIPPET = 48;

const snippet = (value: string) => {
  const line = value.trim().split(/\n/)[0].trim();
  return line.length > SNIPPET
    ? `${line.slice(0, SNIPPET - 1).trimEnd()}…`
    : line;
};

const count = (list: unknown[] | null | undefined) => list?.length ?? 0;

/** The label an array row shows in the admin, so collapsed rows stay readable. */
export function rowLabel(
  kind: RowLabelKind,
  data: RowData | null | undefined,
  rowNumber = 0,
): string {
  const number = String(rowNumber + 1).padStart(2, "0");
  if (kind === "image") return `Bild ${number}`;
  if (kind === "section") return data?.title?.trim() || `Abschnitt ${number}`;

  if (data?.label?.trim()) return data.label.trim();
  if (data?.text?.trim()) return snippet(data.text);
  if (count(data?.pairs)) return `Wertepaare (${count(data?.pairs)})`;
  if (data?.lines?.trim()) return snippet(data.lines);
  if (count(data?.links)) return `Links (${count(data?.links)})`;
  if (count(data?.galleryImages))
    return `Galerie (${count(data?.galleryImages)})`;
  if (data?.figure) return "Bild";
  if (data?.note?.trim()) return snippet(data.note);
  return `Block ${number}`;
}
