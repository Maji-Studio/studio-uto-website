import {
  formatFocalPoint,
  isStoredFocalPoint,
  moveFocalPoint,
  parseFocalPoint,
} from "./focalPoint";

describe("parseFocalPoint", () => {
  it("reads percentages", () => {
    expect(parseFocalPoint("50% 15%")).toEqual({ x: 50, y: 15 });
    expect(parseFocalPoint(" 12.4%   80% ")).toEqual({ x: 12, y: 80 });
  });

  it("reads keywords in either order", () => {
    expect(parseFocalPoint("center top")).toEqual({ x: 50, y: 0 });
    expect(parseFocalPoint("top right")).toEqual({ x: 100, y: 0 });
    expect(parseFocalPoint("left")).toEqual({ x: 0, y: 50 });
  });

  it("treats a single percentage as x", () => {
    expect(parseFocalPoint("30%")).toEqual({ x: 30, y: 50 });
  });

  it("clamps to the image", () => {
    expect(parseFocalPoint("-10% 140%")).toEqual({ x: 0, y: 100 });
  });

  it("returns null for empty or unreadable values", () => {
    expect(parseFocalPoint("")).toBeNull();
    expect(parseFocalPoint(null)).toBeNull();
    expect(parseFocalPoint("20px 10px")).toBeNull();
    expect(parseFocalPoint("left right")).toBeNull();
    expect(parseFocalPoint("1% 2% 3%")).toBeNull();
  });
});

describe("formatFocalPoint", () => {
  it("writes the value the website reads", () => {
    expect(formatFocalPoint({ x: 50, y: 15 })).toBe("50% 15%");
    expect(formatFocalPoint({ x: 33.6, y: 101 })).toBe("34% 100%");
  });
});

describe("moveFocalPoint", () => {
  it("moves by the step and stops at the edges", () => {
    expect(moveFocalPoint({ x: 50, y: 50 }, "ArrowLeft", 10)).toEqual({
      x: 40,
      y: 50,
    });
    expect(moveFocalPoint({ x: 50, y: 2 }, "ArrowUp", 10)).toEqual({
      x: 50,
      y: 0,
    });
    expect(moveFocalPoint({ x: 10, y: 10 }, "Home", 1)).toEqual({
      x: 50,
      y: 50,
    });
    expect(moveFocalPoint({ x: 10, y: 10 }, "Enter", 1)).toBeNull();
  });
});

describe("isStoredFocalPoint", () => {
  it("accepts the stored format", () => {
    expect(isStoredFocalPoint("50% 15%")).toBe(true);
    expect(isStoredFocalPoint("0% 100%")).toBe(true);
    expect(isStoredFocalPoint("12.5% 7%")).toBe(true);
  });

  it("rejects what the picker would only read", () => {
    for (const value of [
      "center top",
      "30%",
      "-10% 40%",
      "50% 140%",
      "50%  15%",
      "20px 10px",
    ]) {
      expect(isStoredFocalPoint(value)).toBe(false);
    }
  });
});
