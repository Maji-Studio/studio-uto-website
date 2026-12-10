import { expect, it } from "vitest";

import { sections } from "../../../../scripts/seed-data";
import { sectionRepeatingItsTitle, validateSections } from "./sameAsTitle";

const section = (title: string, detail: string) => ({
  title,
  blocks: [{ links: [{ detail }] }],
});

it("finds a section whose link reads like its title", () => {
  expect(
    sectionRepeatingItsTitle([
      section("Preise", "Jetzt anfragen"),
      section("Jetzt anfragen", " jetzt Anfragen "),
    ]),
  ).toBe("Jetzt anfragen");
  expect(validateSections([section("Buchung", "Buchung")])).toContain(
    "«Buchung»",
  );
});

it("accepts sections whose links say something else, or that have none", () => {
  expect(
    validateSections([
      section("Buchung", "Jetzt anfragen"),
      { title: "Daten", blocks: [{}] },
      { title: "Leer" },
    ]),
  ).toBe(true);
  expect(validateSections(null)).toBe(true);
  // Malformed input is left to the fields' own validation.
  expect(
    validateSections([{ title: "Buchung", blocks: [{ links: {} }, null] }]),
  ).toBe(true);
});

it("the seed content never repeats a title in the button below it", () => {
  expect(sectionRepeatingItsTitle(sections)).toBeUndefined();
});
