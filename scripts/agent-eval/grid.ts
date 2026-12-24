export type Box = { x: number; y: number; width: number };

/**
 * The most cells sharing a row, counting cell-sized boxes from `top` down. A
 * grid that starts exactly where the search field ends counts.
 */
export function widestRow(boxes: Box[], top: number): number {
  const rows = new Map<number, number>();
  for (const box of boxes)
    if (box.y >= top - 1 && box.width < 70)
      rows.set(Math.round(box.y), (rows.get(Math.round(box.y)) ?? 0) + 1);
  return Math.max(0, ...rows.values());
}
