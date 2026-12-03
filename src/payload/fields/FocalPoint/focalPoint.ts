export type FocalPoint = { x: number; y: number };

export const CENTER: FocalPoint = { x: 50, y: 50 };

const KEYWORDS: Record<string, { axis?: "x" | "y"; value: number }> = {
  left: { axis: "x", value: 0 },
  right: { axis: "x", value: 100 },
  top: { axis: "y", value: 0 },
  bottom: { axis: "y", value: 100 },
  center: { value: 50 },
};

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/**
 * Reads a CSS object-position value ("50% 15%", "center top", "30%") into
 * percentages. Returns null for an empty value or one it cannot read.
 */
export function parseFocalPoint(
  value: string | null | undefined,
): FocalPoint | null {
  const parts = value?.trim().toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0 || parts.length > 2) return null;
  const point: Partial<FocalPoint> = {};
  const loose: number[] = [];
  for (const part of parts) {
    const keyword = KEYWORDS[part];
    if (keyword?.axis) {
      if (point[keyword.axis] !== undefined) return null;
      point[keyword.axis] = keyword.value;
    } else if (keyword) {
      loose.push(keyword.value);
    } else if (/^-?\d+(\.\d+)?%$/.test(part)) {
      loose.push(parseFloat(part));
    } else {
      return null;
    }
  }
  // Unassigned values fill x first, then y, as in CSS.
  for (const value of loose) {
    if (point.x === undefined) point.x = value;
    else if (point.y === undefined) point.y = value;
    else return null;
  }
  return { x: clamp(point.x ?? 50), y: clamp(point.y ?? 50) };
}

export function formatFocalPoint({ x, y }: FocalPoint): string {
  return `${clamp(x)}% ${clamp(y)}%`;
}

export function moveFocalPoint(
  point: FocalPoint,
  key: string,
  step: number,
): FocalPoint | null {
  switch (key) {
    case "ArrowLeft":
      return { ...point, x: clamp(point.x - step) };
    case "ArrowRight":
      return { ...point, x: clamp(point.x + step) };
    case "ArrowUp":
      return { ...point, y: clamp(point.y - step) };
    case "ArrowDown":
      return { ...point, y: clamp(point.y + step) };
    case "Home":
      return CENTER;
    default:
      return null;
  }
}

const STORED = /^(\d{1,3}(?:\.\d+)?)% (\d{1,3}(?:\.\d+)?)%$/;

/** What the website stores and reads: two percentages from 0 to 100, "X% Y%". */
export function isStoredFocalPoint(value: string): boolean {
  const match = STORED.exec(value);
  return Boolean(match) && match!.slice(1).every((part) => Number(part) <= 100);
}
