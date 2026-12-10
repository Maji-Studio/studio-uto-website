interface SectionLike {
  title?: string | null;
  blocks?: { links?: { detail?: string | null }[] | null }[] | null | undefined;
}

const norm = (s?: string | null) =>
  (typeof s === "string" ? s : "").trim().toLocaleLowerCase("de");

/**
 * The title of the first section that has a link reading exactly like the
 * title above it. A heading and the button under it must not say the same
 * thing twice: the title names the topic, the button names what happens.
 */
export function sectionRepeatingItsTitle(
  sections: SectionLike[] | null | undefined,
): string | undefined {
  // Runs before the fields below are validated, so nothing here may assume
  // their shape.
  const rows = <T>(value: T[] | null | undefined): T[] =>
    Array.isArray(value) ? value.filter(Boolean) : [];
  return rows(sections).find(
    ({ title, blocks }) =>
      norm(title) &&
      rows(blocks).some((block) =>
        rows(block.links).some((link) => norm(link.detail) === norm(title)),
      ),
  )?.title as string | undefined;
}

/** Payload `validate` for the sections array. */
export function validateSections(value: unknown): string | true {
  const title = sectionRepeatingItsTitle(value as SectionLike[] | null);
  return title
    ? `Im Abschnitt «${title.trim()}» heisst ein Link gleich wie der Titel. Bitte Titel oder Link («Ziel») anders benennen.`
    : true;
}
