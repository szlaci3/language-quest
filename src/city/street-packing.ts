import { photographs, storefrontScale } from "./photographs.ts";
import type { Shop } from "./tasks";

export const residentialFrontage = 4.9;
export const maximumBlockGap = 1;
const tolerance = 1e-8;

export function frontage(shop: Shop | null) {
  const photo = shop ? photographs[shop] : undefined;
  return photo ? photo.width * storefrontScale(photo) : residentialFrontage;
}

export const standardBlockFrontage = 3 * residentialFrontage;
export const longBlockFrontage = 4 * residentialFrontage;
export const marketBlockFrontage =
  residentialFrontage + frontage("cafe") + frontage("florist");

interface Row {
  fronts: readonly (Shop | null)[];
  gap: number;
}

export type BlockRows = readonly [Row, Row];

export function packBlock(width: number): BlockRows[] {
  const rows: Row[] = [];
  const choices = [null, ...(Object.keys(photographs) as Shop[])];
  function collect(fronts: readonly (Shop | null)[], used: number, start: number) {
    const gap = width - used;
    if (gap < -tolerance) return;
    if (gap <= maximumBlockGap + tolerance)
      rows.push({ fronts, gap: gap <= tolerance ? 0 : gap });
    for (let i = start; i < choices.length; i++) {
      const shop = choices[i];
      collect([...fronts, shop], used + frontage(shop), shop ? i + 1 : i);
    }
  }
  collect([], 0, 0);
  // One side closes the block. The other may use the single permitted end gap.
  return rows.flatMap((first) =>
    rows
      .filter((second) => first.gap === 0 || second.gap === 0)
      .map((second): BlockRows => [first, second]),
  );
}
