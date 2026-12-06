// Pure spatial model. Coordinates are in world units; north is decreasing z.
import { adjustableHouse, residences } from "./new-photographs.ts";
import { photographs, storefrontScale } from "./photographs.ts";
import {
  frontage,
  residentialFrontage,
  standardBlockFrontage,
  longBlockFrontage,
  marketBlockFrontage,
  maximumBlockGap,
  packBlock,
  type BlockRows,
} from "./street-packing.ts";
import type { Shop } from "./tasks";

export { residentialFrontage } from "./street-packing.ts";
export type Point = { x: number; z: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export const halfStreet = 6;
export const entranceSetback = 1.2;
const depth = residentialFrontage;
const blockInset = halfStreet + depth;
const houseStyles = ["brick", "plaster", "corner"] as const;
const adjustableWallWidth =
  residentialFrontage * (adjustableHouse.imageWidth / adjustableHouse.width - 1);
const defaultWallExtension = adjustableWallWidth * 0.2;

export interface Junction extends Point {
  id: string;
  kind: "crossroads" | "tee" | "bend" | "end";
  streets: string[];
  bounds: Bounds;
}
export interface Street {
  id: string;
  name: string;
  from: string;
  to: string;
  length: number;
  dx: number;
  dz: number;
  bounds: Bounds;
}
export interface Building extends Point {
  id: string;
  kind: "row" | "corner" | "end";
  street: string;
  width: number;
  facadeWidth: number;
  depth: number;
  height: number;
  yaw: number;
  style: number;
  roof: number;
  corner: number;
  frontMirrored: boolean;
  sideMirrored: boolean;
  shop: Shop | null;
  residence?: keyof typeof residences;
  wallExtension?: number;
  bounds: Bounds;
  entrance: Point;
  streetPoint: Point;
}
// Each axis interval is shared by the parallel blocks of the existing street grid.
const standardLength = 2 * blockInset + standardBlockFrontage;
const longLength = 2 * blockInset + longBlockFrontage;
const marketLength = 2 * blockInset + marketBlockFrontage;
const columnC = 8;
const columnB = columnC - standardLength;
const columnA = columnB - standardLength;
const columnD = columnC + marketLength;
const rowNorth = -40;
const rowMiddle = rowNorth + standardLength;
const rowSouth = rowMiddle + longLength;
const coordinates: Record<string, [number, number]> = {
  a0: [columnA, rowNorth],
  b0: [columnB, rowNorth],
  c0: [columnC, rowNorth],
  d0: [columnD, rowNorth],
  a1: [columnA, rowMiddle],
  b1: [columnB, rowMiddle],
  c1: [columnC, rowMiddle],
  d1: [columnD, rowMiddle],
  b2: [columnB, rowSouth],
  c2: [columnC, rowSouth],
  d2: [columnD, rowSouth],
  tower: [columnC, rowNorth - standardLength],
};
const streetRows = [
  ["Lindestraat", "a0", "b0", "c0", "d0"],
  ["Marktstraat", "a1", "b1", "c1", "d1"],
  ["Rozenstraat", "b2", "c2", "d2"],
  ["Korte Steeg", "a0", "a1"],
  ["Boekstraat", "b0", "b1", "b2"],
  ["Torenstraat", "tower", "c0", "c1", "c2"],
  ["Molenstraat", "d0", "d1", "d2"],
];
function bounds(a: Point, b: Point, padX: number, padZ: number): Bounds {
  return {
    minX: Math.min(a.x, b.x) - padX,
    maxX: Math.max(a.x, b.x) + padX,
    minZ: Math.min(a.z, b.z) - padZ,
    maxZ: Math.max(a.z, b.z) + padZ,
  };
}
export function contains(b: Bounds, x: number, z: number, pad = 0) {
  return (
    x >= b.minX - pad &&
    x <= b.maxX + pad &&
    z >= b.minZ - pad &&
    z <= b.maxZ + pad
  );
}
const junctions: Junction[] = Object.entries(coordinates).map(
  ([id, [x, z]]) => ({
    id,
    x,
    z,
    kind: "end",
    streets: [],
    bounds: bounds({ x, z }, { x, z }, halfStreet, halfStreet),
  }),
);
const node = (id: string) => junctions.find((n) => n.id === id)!;
const streets: Street[] = [];
for (const [name, ...ids] of streetRows) {
  for (let i = 1; i < ids.length; i++) {
    const a = node(ids[i - 1]),
      b = node(ids[i]),
      id = a.id + "-" + b.id,
      length = Math.hypot(a.x - b.x, a.z - b.z);
    streets.push({
      id,
      name,
      from: a.id,
      to: b.id,
      length,
      dx: (b.x - a.x) / length,
      dz: (b.z - a.z) / length,
      bounds: bounds(
        a,
        b,
        a.x === b.x ? halfStreet : 0,
        a.z === b.z ? halfStreet : 0,
      ),
    });
    a.streets.push(id);
    b.streets.push(id);
  }
}
for (const n of junctions)
  n.kind = (["end", "end", "bend", "tee", "crossroads"] as const)[
    n.streets.length
  ];
const street = (id: string) => streets.find((e) => e.id === id)!;
const starts = [
  { origin: "a1", junction: "b1", landmark: "markthal" },
  { origin: "d1", junction: "c1", landmark: "molen" },
  { origin: "c1", junction: "c0", landmark: "klokkentoren" },
];
function random(seed: string) {
  let value = 2166136261;
  for (const char of seed)
    value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function choose<T>(items: readonly T[], rng: () => number): T {
  if (!items.length) throw new Error("Empty city placement pool");
  return items[Math.floor(rng() * items.length)];
}
const blockCatalog = new Map(
  streets.map((e) => [e.id, packBlock(e.length - 2 * blockInset)]),
);

function shuffle<T>(items: readonly T[], rng: () => number) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function generateCity(seed: string) {
  const art = random(seed + "/architecture"),
    tenants = random(seed + "/businesses"),
    route = random(seed + "/route");
  const buildings: Building[] = [];
  const closedFrontages: {
    junction: Junction;
    nx: number;
    nz: number;
    houses: Building[];
  }[] = [];
  function add(
    id: string,
    e: Street,
    x: number,
    z: number,
    nx: number,
    nz: number,
    width: number,
    kind: Building["kind"] = "row",
    corner = 0,
    access?: Point,
  ) {
    const entrance = {
      x: x + nx * (depth / 2 + entranceSetback),
      z: z + nz * (depth / 2 + entranceSetback),
    };
    const a = node(e.from);
    const streetPoint = access ?? {
      x: e.dx ? entrance.x : a.x,
      z: e.dz ? entrance.z : a.z,
    };
    const position = { x, z };
    buildings.push({
      ...position,
      id,
      kind,
      street: e.id,
      width,
      facadeWidth: width,
      depth,
      height: 8.3 + art() * 5.4,
      yaw: Math.atan2(nx, nz),
      style: Math.floor(art() * 8),
      roof: Math.floor(art() * 4),
      corner,
      frontMirrored: false,
      sideMirrored: false,
      shop: null,
      entrance,
      streetPoint,
      bounds: bounds(
        position,
        position,
        nx ? depth / 2 : width / 2,
        nx ? width / 2 : depth / 2,
      ),
    });
  }
  for (const n of junctions) {
    const cornerStart = buildings.length;
    const arms = n.streets.map((id) => {
      const e = street(id),
        sign = e.from === n.id ? 1 : -1;
      return { e, dx: e.dx * sign, dz: e.dz * sign };
    });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const faces = arms.filter((a) => a.dx === sx || a.dz === sz);
        if (!faces.length) continue;
        const arm = faces[0],
          nx = arm.dz ? -sx : 0,
          nz = arm.dx ? -sz : 0;
        // The second street-facing wall receives windows on a two-frontage corner.
        const side = faces.length === 2 ? (nx ? nx * sz : -nz * sx) : 0;
        add(
          n.id + "/corner/" + sx + "/" + sz,
          arm.e,
          n.x + sx * (halfStreet + depth / 2),
          n.z + sz * (halfStreet + depth / 2),
          nx,
          nz,
          depth,
          "corner",
          side,
        );
      }
    const corners = buildings.slice(cornerStart);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (arms.some((a) => a.dx === dx && a.dz === dz)) continue;
      const capStart = buildings.length;
      for (const side of [-1, 1]) {
        add(
          n.id + "/end/" + dx + "/" + dz + "/" + side,
          arms[0].e,
          n.x + dx * (halfStreet + depth / 2) + side * dz * halfStreet / 2,
          n.z + dz * (halfStreet + depth / 2) - side * dx * halfStreet / 2,
          -dx,
          -dz,
          halfStreet,
          "end",
          0,
          { x: n.x, z: n.z },
        );
      }
      const yaw = Math.atan2(-dx, -dz);
      closedFrontages.push({
        junction: n,
        nx: -dx,
        nz: -dz,
        houses: [
          ...corners.filter((b) => !b.corner && Math.cos(b.yaw - yaw) > 0.99),
          ...buildings.slice(capStart),
        ],
      });
    }
  }
  const start = choose(starts, route),
    origin = node(start.origin),
    junction = node(start.junction);
  const approach = streets.find(
    (e) =>
      [e.from, e.to].includes(origin.id) &&
      [e.from, e.to].includes(junction.id),
  )!;
  const dx = (junction.x - origin.x) / approach.length,
    dz = (junction.z - origin.z) / approach.length;
  const spawn = {
    x: origin.x + dx * 2,
    z: origin.z + dz * 2,
    yaw: Math.atan2(-dx, -dz),
    landmark: start.landmark,
    street: approach.id,
  };
  const left = streets.find((e) => {
    const sign = e.from === junction.id ? 1 : e.to === junction.id ? -1 : 0;
    return sign !== 0 && e.dx * sign === dz && e.dz * sign === -dx;
  })!;
  const reserved = new Map<string, Shop>([
    [approach.id, "bakery"],
    [left.id, "bookshop"],
  ]);
  const nearbyStreets = new Set([...junction.streets, ...origin.streets]);
  function options(e: Street, required?: Shop) {
    return blockCatalog.get(e.id)!.filter((rows) => {
      const fronts = rows.flatMap((row) => row.fronts);
      return (
        (!required || fronts.includes(required)) &&
        fronts.filter((shop) => shop === "bakery").length === Number(required === "bakery") &&
        fronts.filter((shop) => shop === "bookshop").length === Number(required === "bookshop")
      );
    });
  }
  const blocks = new Map<string, BlockRows>();
  const supplied = new Set<Shop | null>();
  function assign(e: Street, rows: BlockRows) {
    blocks.set(e.id, rows);
    for (const row of rows)
      for (const shop of row.fronts) supplied.add(shop);
  }
  for (const [id, required] of reserved) {
    const e = street(id);
    assign(e, choose(options(e, required), tenants));
  }
  for (const kind of ["cafe", "florist", "bikes", "studio"] as const) {
    if (supplied.has(kind)) continue;
    const available = streets.filter((e) => !blocks.has(e.id) && options(e, kind).length);
    const nearby = available.filter((e) => nearbyStreets.has(e.id));
    const e = choose(nearby.length ? nearby : available, tenants);
    assign(e, choose(options(e, kind), tenants));
  }
  for (const e of streets) {
    if (blocks.has(e.id)) continue;
    const possible = options(e);
    const homes = possible.filter((rows) => rows.every((row) => row.fronts.every((shop) => !shop)));
    assign(e, choose(homes.length && tenants() < 0.82 ? homes : possible, tenants));
  }

  let bakery: Building | undefined;
  let bookshop: Building | undefined;
  for (const e of streets) {
    const a = node(e.from);
    const nearStart = e.from === junction.id;
    for (const [index, row] of blocks.get(e.id)!.entries()) {
      const side = index ? 1 : -1;
      const fronts = shuffle(row.fronts, tenants);
      const bookIndex = fronts.indexOf("bookshop");
      if (fronts.length > 2 && bookIndex === (nearStart ? fronts.length - 1 : 0)) {
        const neighbor = nearStart ? bookIndex - 1 : bookIndex + 1;
        [fronts[bookIndex], fronts[neighbor]] = [fronts[neighbor], fronts[bookIndex]];
      }
      // Move one house next to the end gap so its optional wall can close it.
      const endHome = nearStart ? fronts.lastIndexOf(null) : fronts.indexOf(null);
      const extension = endHome !== -1 ? Math.min(row.gap, adjustableWallWidth) : 0;
      const gapAtEnd = nearStart ? fronts.length - 1 : 0;
      if (extension > 0) {
        fronts.splice(endHome, 1);
        fronts.splice(gapAtEnd, 0, null);
      }
      // Keep any remaining end gap away from the challenge junction.
      let along = blockInset + (nearStart ? 0 : row.gap - extension);
      const offset = side * (halfStreet + depth / 2);
      for (const [i, shop] of fronts.entries()) {
        const extra = i === gapAtEnd ? extension : 0;
        const width = frontage(shop) + extra;
        const t = along + width / 2;
        add(
          e.id + "/" + side + "/" + i,
          e,
          a.x + t * e.dx + offset * e.dz,
          a.z + t * e.dz - offset * e.dx,
          -side * e.dz,
          side * e.dx,
          width,
        );
        const building = buildings[buildings.length - 1];
        building.shop = shop;
        // A tight gap may need less than the default. Fully packed rows use fixed-width houses.
        if (extra > 0) {
          building.residence = "adjustable";
          building.wallExtension = extra;
          building.frontMirrored = (nearStart ? 1 : -1) !== side;
        }
        if (shop === "bakery") bakery = building;
        if (shop === "bookshop") bookshop = building;
        along += width;
      }
    }
  }
  const rows = buildings.filter((b) => b.kind === "row");
  for (const { junction: n, nx, nz, houses } of closedFrontages) {
    // At a missing street arm the end cap and the facing houses form one terrace.
    const along = (b: Point) => (b.x - n.x) * nz - (b.z - n.z) * nx;
    houses.sort((a, b) => along(a) - along(b));
    const first = houses[0];
    const last = houses[houses.length - 1];
    const start = along(first) - first.width / 2;
    const end = along(last) + last.width / 2;
    const centerLine = (first.x - n.x) * nx + (first.z - n.z) * nz;
    const neighbors = rows.filter((b) =>
      n.streets.includes(b.street) &&
      Math.cos(b.yaw - first.yaw) > 0.99 &&
      Math.abs((b.x - n.x) * nx + (b.z - n.z) * nz - centerLine) < 1e-8,
    );
    let leftGap = 0;
    let rightGap = 0;
    for (const b of neighbors) {
      const left = start - (along(b) + b.width / 2);
      const right = along(b) - b.width / 2 - end;
      if (left > 1e-8 && left <= maximumBlockGap + 1e-8) leftGap = left;
      if (right > 1e-8 && right <= maximumBlockGap + 1e-8) rightGap = right;
    }
    const remainder = end - start - houses.length * residentialFrontage;
    const extendLeft = first.style % 2 === 0;
    const primary = extendLeft ? first : last;
    const secondary = extendLeft ? last : first;
    const secondaryGap = extendLeft ? rightGap : leftGap;
    // At a continuous frontage, share the spare width if the other end also
    // needs a filler, or if it can host a default-width variant for variety.
    const shareExtension = secondaryGap > 0 || (houses.length > 2 && secondary.style === 0);
    const secondaryExtension = shareExtension
      ? Math.max(defaultWallExtension, secondaryGap)
      : 0;
    const primaryExtension = remainder + leftGap + rightGap - secondaryExtension;
    let cursor = start - leftGap;
    for (const b of houses) {
      const extra = b === secondary ? secondaryExtension
        : b === primary ? primaryExtension : 0;
      b.width = residentialFrontage + extra;
      const center = cursor + b.width / 2;
      cursor += b.width;
      const shift = center - along(b);
      b.x += shift * nz;
      b.z -= shift * nx;
      b.entrance.x += shift * nz;
      b.entrance.z -= shift * nx;
      b.streetPoint = { x: n.x + center * nz, z: n.z - center * nx };
      b.bounds = bounds(
        b, b, nx ? depth / 2 : b.width / 2, nx ? b.width / 2 : depth / 2,
      );
      if (extra > 1e-8) {
        b.residence = "adjustable";
        b.wallExtension = extra;
        b.frontMirrored = b === first;
      }
    }
  }

  const landmarks = starts.map(({ origin, landmark }) => {
    const b = buildings.find((b) => b.id.startsWith(origin + "/corner/"))!;
    return { id: landmark, building: b.id, junction: origin, x: b.x, z: b.z };
  });
  for (const b of buildings) {
    const business = b.shop ? photographs[b.shop] : undefined;
    if (!b.shop && !b.residence)
      b.residence = houseStyles[b.style % houseStyles.length];
    const asset = b.residence ? residences[b.residence] : business;
    if (!asset) throw new Error("Missing image façade for " + b.id);
    b.facadeWidth = business
      ? business.width * storefrontScale(business)
      : residentialFrontage + (b.wallExtension ?? 0);
    const metersPerPixel = business ? storefrontScale(business) : residentialFrontage / asset.width;
    const doorOffset = asset.doorX * metersPerPixel - b.facadeWidth / 2;
    if (b.corner) {
      // The front meets the corner at local X = corner. On the side it
      // meets at local X = -corner, so the two images use opposite orientations.
      b.frontMirrored = doorOffset * b.corner > 0;
      b.sideMirrored = !b.frontMirrored;
    }
    const offset = b.frontMirrored ? -doorOffset : doorOffset;
    const dx = Math.cos(b.yaw) * offset;
    const dz = -Math.sin(b.yaw) * offset;
    b.entrance.x += dx;
    b.entrance.z += dz;
    b.streetPoint.x += dx;
    b.streetPoint.z += dz;
    b.height =
      (asset.height - asset.eaveY) * metersPerPixel + (business?.baseY ?? 0);
  }
  if (!bakery || !bookshop) throw new Error("Missing required route shop");
  return {
    seed,
    streets,
    junctions,
    buildings,
    landmarks,
    spawn,
    route: { junction: junction.id, bakery: bakery.id, bookshop: bookshop.id },
  };
}
export type CityLayout = ReturnType<typeof generateCity>;
export const playerRadius = 0.29;
export function canStand(city: CityLayout, x: number, z: number) {
  return (
    (city.streets.some((e) => contains(e.bounds, x, z)) ||
      city.junctions.some((n) => contains(n.bounds, x, z))) &&
    !city.buildings.some((b) => contains(b.bounds, x, z, playerRadius))
  );
}
