// Pure spatial model. Coordinates are in world units; north is decreasing z.
import { residences } from "./new-photographs.ts";
import { photographs, storefrontScale } from "./photographs.ts";
import type { Shop } from "./tasks";
export type Point = { x: number; z: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export const halfStreet = 6;
export const entranceSetback = 1.2;
const depth = 4.9;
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
  depth: number;
  height: number;
  yaw: number;
  style: number;
  roof: number;
  corner: number;
  shop: Shop | null;
  residence?: keyof typeof residences;
  bounds: Bounds;
  entrance: Point;
  streetPoint: Point;
}
const coordinates: Record<string, [number, number]> = {
  a0: [-65, -40],
  b0: [-29, -40],
  c0: [8, -40],
  d0: [49, -40],
  a1: [-65, -5],
  b1: [-29, -5],
  c1: [8, -5],
  d1: [49, -5],
  b2: [-29, 33],
  c2: [8, 33],
  d2: [49, 33],
  tower: [8, -72],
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
function photographedWidth(shop: Shop | null) {
  const photo = shop && photographs[shop];
  return photo ? photo.width * storefrontScale(photo) : undefined;
}

export function generateCity(seed: string) {
  const art = random(seed + "/architecture"),
    tenants = random(seed + "/businesses"),
    route = random(seed + "/route");
  const buildings: Building[] = [];
  const rows: {
    street: Street;
    start: number;
    width: number;
    buildings: Building[];
  }[] = [];
  const rowByBuilding = new Map<Building, (typeof rows)[number]>();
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
      depth,
      height: 8.3 + art() * 5.4,
      yaw: Math.atan2(nx, nz),
      style: Math.floor(art() * 8),
      roof: Math.floor(art() * 4),
      corner,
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
  for (const e of streets) {
    const a = node(e.from),
      inset = halfStreet + depth,
      available = e.length - 2 * inset;
    const count = Math.max(2, Math.round(available / 6.4));
    for (const side of [-1, 1]) {
      const first = buildings.length;
      const weights = Array.from({ length: count }, () => 0.8 + 0.4 * art()),
        sum = weights.reduce((a, b) => a + b, 0);
      let along = inset;
      for (const [i, weight] of weights.entries()) {
        const w = (available * weight) / sum,
          t = along + w / 2,
          s = side * (halfStreet + depth / 2);
        add(
          e.id + "/" + side + "/" + i,
          e,
          a.x + t * e.dx + s * e.dz,
          a.z + t * e.dz - s * e.dx,
          -side * e.dz,
          side * e.dx,
          w,
        );
        along += w;
      }
      const row = {
        street: e,
        start: inset,
        width: available,
        buildings: buildings.slice(first),
      };
      rows.push(row);
      for (const building of row.buildings) rowByBuilding.set(building, row);
    }
  }
  for (const n of junctions) {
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
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (arms.some((a) => a.dx === dx && a.dz === dz)) continue;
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
    }
  }
  const landmarks = starts.map(({ origin, landmark }) => {
    const b = buildings.find((b) => b.id.startsWith(origin + "/corner/"))!;
    return { id: landmark, building: b.id, junction: origin, x: b.x, z: b.z };
  });
  const available = buildings.filter(
    (b) => b.kind !== "end" && !landmarks.some((l) => l.building === b.id),
  );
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
  const distance = (b: Building, p: Point) =>
    Math.hypot(b.streetPoint.x - p.x, b.streetPoint.z - p.z);
  // Photo fronts reserve their measured width before the rest of the row is fitted.
  const minimumFrontage = 3.5;
  const maximumEndClearance = 0.1;
  function fixedWidth(b: Building) {
    return b.residence ? residences[b.residence].width / 100 : photographedWidth(b.shop);
  }
  function fits(building: Building, width: number | undefined) {
    if (width === undefined) return true;
    const row = rowByBuilding.get(building);
    if (!row) return false;
    const widths = row.buildings.map((lot) =>
      lot === building ? width : fixedWidth(lot),
    );
    return fitsWidths(row.width, widths);
  }
  function fitsWidths(availableWidth: number, widths: (number | undefined)[]) {
    const used = widths.reduce<number>(
      (sum, lotWidth) => sum + (lotWidth ?? minimumFrontage),
      0,
    );
    return (
      used <= availableWidth &&
      (widths.includes(undefined) || availableWidth - used <= 2 * maximumEndClearance)
    );
  }
  const bakery = choose(
    available.filter(
      (b) =>
        b.street === approach.id &&
        distance(b, junction) < approach.length * 0.58 &&
        fits(b, photographedWidth("bakery")),
    ),
    tenants,
  );
  const bookshop = choose(
    available.filter(
      (b) =>
        b.street === left.id &&
        distance(b, junction) < left.length * 0.62 &&
        fits(b, photographedWidth("bookshop")),
    ),
    tenants,
  );
  bakery.shop = "bakery";
  bookshop.shop = "bookshop";
  const nearbyStreets = new Set([...junction.streets, ...origin.streets]);
  for (const kind of ["florist", "bikes", "cafe", "studio"] as const) {
    const eligible = available.filter(
      (b) => !b.shop && fits(b, photographedWidth(kind)),
    );
    const nearby = eligible.filter((b) => nearbyStreets.has(b.street));
    choose(nearby.length ? nearby : eligible, tenants).shop = kind;
  }
  for (const b of available) {
    if (b.shop || tenants() >= 0.22) continue;
    const kinds = (["florist", "bikes", "cafe", "studio"] as const).filter((kind) =>
      fits(b, photographedWidth(kind)),
    );
    if (kinds.length) b.shop = choose(kinds, tenants);
  }
  function fitPosition(b: Building, width: number, along: number, e: Street) {
    const { dx, dz } = e;
    const origin = node(e.from);
    const shift = along - ((b.x - origin.x) * dx + (b.z - origin.z) * dz);
    b.width = width;
    b.x += shift * dx;
    b.z += shift * dz;
    b.bounds = bounds(
      b,
      b,
      (dx ? width : b.depth) / 2,
      (dz ? width : b.depth) / 2,
    );
    for (const point of [b.entrance, b.streetPoint]) {
      point.x += shift * dx;
      point.z += shift * dz;
    }
  }

  // Widen one two-frontage corner inward, preserving its street-facing side.
  const cornerWidth = residences.corner.width / 100;
  const extension = cornerWidth - depth;
  const corners = available.flatMap((b) => {
    if (!b.corner || b.shop) return [];
    const e = street(b.street);
    const start = Math.hypot(b.x - node(e.from).x, b.z - node(e.from).z) < e.length / 2;
    const row = rows.find((r) => {
      if (r.street !== e) return false;
      const front = r.buildings[0];
      return e.dx ? front.z === b.z : front.x === b.x;
    });
    if (
      !row ||
      !fitsWidths(row.width - extension, row.buildings.map(fixedWidth))
    )
      return [];
    return [{ b, e, row, start }];
  });
  const residentialCorners = corners.filter(({ row }) =>
    row.buildings.every((lot) => !lot.shop),
  );
  const candidates = residentialCorners.length ? residentialCorners : corners;
  const nearbyCorners = candidates.filter(({ e }) => nearbyStreets.has(e.id));
  const corner = (nearbyCorners.length ? nearbyCorners : candidates)[0];
  if (corner) {
    const { b, e, row, start } = corner;
    b.residence = "corner";
    const inset = halfStreet + cornerWidth / 2;
    fitPosition(b, cornerWidth, start ? inset : e.length - inset, e);
    if (start) row.start += extension;
    row.width -= extension;
  }

  for (const row of rows) {
    let previous: Building["residence"];
    for (const b of row.buildings) {
      // Prefer the authored residential width wherever it fits the row.
      if (!b.shop && fits(b, residences.brick.width / 100)) {
        b.residence =
          previous === "brick" || (previous !== "plaster" && b.style % 2 === 0)
            ? "plaster"
            : "brick";
      }
      previous = b.residence;
    }
  }
  for (const row of rows) {
    const fixed = row.buildings.map(fixedWidth);
    const flexible = row.buildings.filter((_, i) => fixed[i] === undefined);
    const availableWidth =
      row.width - fixed.reduce<number>((sum, width) => sum + (width ?? 0), 0);
    const extraWidth = availableWidth - flexible.length * minimumFrontage;
    const flexibleWeight = flexible.reduce((sum, b) => sum + b.width, 0);
    // All-photo rows may leave a narrow joint at each end.
    let along = row.start + (flexible.length ? 0 : availableWidth / 2);
    for (const [i, b] of row.buildings.entries()) {
      const width = fixed[i] ?? minimumFrontage + (extraWidth * b.width) / flexibleWeight;
      fitPosition(b, width, along + width / 2, row.street);
      along += width;
    }
  }
  // The remaining non-shop lots reuse residential photos at their fitted widths.
  for (const row of rows) {
    for (const [i, b] of row.buildings.entries()) {
      if (b.shop || b.residence) continue;
      const before = row.buildings[i - 1]?.residence;
      const after = row.buildings[i + 1]?.residence;
      b.residence = before === "brick" || (before !== "plaster" && after === "brick")
        ? "plaster"
        : "brick";
    }
  }
  for (const b of buildings) {
    const business = b.shop ? photographs[b.shop] : undefined;
    if (!b.shop && !b.residence)
      b.residence = b.corner ? "corner" : b.style % 2 ? "brick" : "plaster";
    const asset = b.residence ? residences[b.residence] : business;
    if (!asset) throw new Error("Missing image façade for " + b.id);
    const offset = b.width * (asset.doorX / asset.width - 0.5);
    const dx = Math.cos(b.yaw) * offset;
    const dz = -Math.sin(b.yaw) * offset;
    b.entrance.x += dx;
    b.entrance.z += dz;
    b.streetPoint.x += dx;
    b.streetPoint.z += dz;
    const metersPerPixel = business ? storefrontScale(business) : b.width / asset.width;
    b.height =
      (asset.height - asset.eaveY) * metersPerPixel + (business?.baseY ?? 0);
  }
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
