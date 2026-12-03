import { rowLabel } from "./labels";

describe("rowLabel", () => {
  it("names sections by their title", () => {
    expect(rowLabel("section", { title: " Daten " }, 1)).toBe("Daten");
    expect(rowLabel("section", { title: "" }, 1)).toBe("Abschnitt 02");
  });

  it("numbers images", () => {
    expect(rowLabel("image", {}, 0)).toBe("Bild 01");
  });

  it("names blocks by their heading, else by their content", () => {
    expect(rowLabel("block", { label: "Boden", text: "Beton" })).toBe("Boden");
    expect(rowLabel("block", { text: "Erste Zeile\nZweite" })).toBe(
      "Erste Zeile",
    );
    expect(rowLabel("block", { text: "x".repeat(60) })).toHaveLength(48);
    expect(rowLabel("block", { pairs: [{}, {}, {}] })).toBe("Wertepaare (3)");
    expect(rowLabel("block", { lines: "Mo – Fr\nSa" })).toBe("Mo – Fr");
    expect(rowLabel("block", { links: [{}] })).toBe("Links (1)");
    expect(rowLabel("block", { galleryImages: [1, 2] })).toBe("Galerie (2)");
    expect(rowLabel("block", { figure: 4 })).toBe("Bild");
    expect(rowLabel("block", {}, 3)).toBe("Block 04");
  });
});
