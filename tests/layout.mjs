import { maximumBlockGap } from "../src/city/street-packing.ts";
import { adjustableHouse, residences } from "../src/city/new-photographs.ts";
import assert from "node:assert/strict";
import { generateCity, canStand, contains, halfStreet, residentialFrontage } from "../src/city/layout.ts";
import { photographs, storefrontHeight, storefrontScale } from "../src/city/photographs.ts";
import { tasks } from "../src/city/tasks.ts";

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const starts = new Set(),
  bakeryLots = new Set(),
  bookLots = new Set(),
  skins = new Map(),
  shopStreets = new Map();
const network = generateCity("reference");
const cornerStyles = new Set();
const cafe = photographs.cafe;
const cafeScale = storefrontScale(cafe);
let longestFirstTask = 0;
let largestGap = 0;
const croppedWalls = new Set();
const extensionRanges = new Set();
function check(seed) {
  const city = generateCity(seed);
  const { junctions, streets, spawn, buildings, landmarks } = city;
  const node = (id) => junctions.find((n) => n.id === id);
  const shop = (id) => buildings.find((b) => b.id === id);
  assert.equal(new Set(buildings.map((b) => b.id)).size, buildings.length);
  assert.equal(new Set(landmarks.map((l) => l.junction)).size, 3);
  assert.equal(streets, network.streets);
  const start = landmarks.find((l) => l.id === spawn.landmark);
  starts.add(start.id);
  assert(distance(spawn, start) < 18);
  // Flood the actual street graph, checking the centerline against collision geometry.
  const visited = new Set([start.junction]),
    queue = [start.junction];
  for (const id of queue) {
    const n = node(id);
    for (const edgeId of n.streets) {
      const edge = streets.find((e) => e.id === edgeId);
      const next = node(edge.from === id ? edge.to : edge.from);
      if (!visited.has(next.id)) {
        visited.add(next.id);
        queue.push(next.id);
      }
    }
  }
  assert.equal(visited.size, junctions.length);
  assert(streets.length >= junctions.length + 1);
  assert(junctions.filter((n) => n.kind === "crossroads").length >= 2);
  assert(junctions.filter((n) => n.kind === "tee").length >= 2);
  function clearSegment(a, b) {
    const steps = Math.max(1, Math.ceil(distance(a, b)));
    for (let i = 0; i <= steps; i++)
      assert(
        canStand(
          city,
          a.x + ((b.x - a.x) * i) / steps,
          a.z + ((b.z - a.z) * i) / steps,
        ),
      );
  }
  for (const e of streets) {
    const start = node(e.from);
    clearSegment(start, node(e.to));
    let gaps = 0;
    for (const side of [-1, 1]) {
      const row = buildings
        .filter((b) => b.kind === "row" && b.id.startsWith(e.id + "/" + side + "/"))
        .sort((a, b) => (a.x - b.x) * e.dx + (a.z - b.z) * e.dz);
      assert(row.length);
      const inset = halfStreet + residentialFrontage;
      const along = (b) => (b.x - start.x) * e.dx + (b.z - start.z) * e.dz;
      const first = row[0], last = row.at(-1);
      const endGaps = [
        along(first) - first.width / 2 - inset,
        e.length - inset - along(last) - last.width / 2,
      ];
      for (const gap of endGaps) {
        assert(gap >= -1e-8 && gap <= maximumBlockGap + 1e-8);
        largestGap = Math.max(largestGap, gap);
        if (gap > 1e-8) gaps++;
      }
      for (let i = 1; i < row.length; i++) {
        const a = row[i - 1], b = row[i];
        const distance = (b.x - a.x) * e.dx + (b.z - a.z) * e.dz;
        assert(Math.abs(distance - (a.width + b.width) / 2) < 1e-10);
      }
    }
    assert(gaps <= 1, e.id + " has more than one end gap");
  }
  for (const n of junctions) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const connected = n.streets.some((id) => {
        const e = streets.find((street) => street.id === id);
        const other = node(e.from === n.id ? e.to : e.from);
        return (other.x - n.x) * dx + (other.z - n.z) * dz > 0;
      });
      if (connected) continue;
      const yaw = Math.atan2(-dx, -dz);
      const along = (b) => (b.z - n.z) * dx - (b.x - n.x) * dz;
      const terrace = buildings
        .filter((b) => b.id.startsWith(n.id + "/") && !b.corner &&
          Math.cos(b.yaw - yaw) > 0.99)
        .sort((a, b) => along(a) - along(b));
      const first = terrace[0];
      const last = terrace.at(-1);
      const start = along(first) - first.width / 2;
      const end = along(last) + last.width / 2;
      assert(start <= -halfStreet + 1e-8 && end >= halfStreet - 1e-8);
      assert(terrace.some((b) => Math.abs(along(b)) < b.width / 2 - 1e-8));
      for (let i = 1; i < terrace.length; i++) {
        const a = terrace[i - 1], b = terrace[i];
        assert(Math.abs(along(b) - along(a) - (a.width + b.width) / 2) < 1e-8);
      }
      for (const b of buildings) {
        if (b.kind !== "row" || !n.streets.includes(b.street) ||
            Math.cos(b.yaw - yaw) < 0.99) continue;
        const line = (b.x - n.x) * dx + (b.z - n.z) * dz;
        if (Math.abs(line - halfStreet - residentialFrontage / 2) > 1e-8) continue;
        const gap = Math.max(start - along(b) - b.width / 2, along(b) - b.width / 2 - end);
        assert(gap >= -1e-8);
        assert(gap <= 1e-8 || gap > maximumBlockGap);
      }
    }
  }
  const corners = buildings.filter((b) => b.corner);
  assert(corners.length > 0);
  for (const corner of corners) {
    assert.equal(corner.width, 4.9);
    assert.equal(corner.depth, 4.9);
    assert(Math.abs(corner.corner) === 1);
    cornerStyles.add(corner.residence);
    for (const b of buildings) {
      if (b === corner) continue;
      const overlapX = Math.min(b.bounds.maxX, corner.bounds.maxX) -
        Math.max(b.bounds.minX, corner.bounds.minX);
      const overlapZ = Math.min(b.bounds.maxZ, corner.bounds.maxZ) -
        Math.max(b.bounds.minZ, corner.bounds.minZ);
      assert(overlapX < 1e-10 || overlapZ < 1e-10, corner.id + " overlaps " + b.id);
    }
  }
  for (const b of buildings) {
    assert(canStand(city, b.entrance.x, b.entrance.z));
    const photo = photographs[b.shop];
    assert(photo || b.residence, "Missing image façade for " + b.id);
    if (b.corner) {
      assert(b.residence && !b.shop);
      const house = residences[b.residence];
      const authoredOffset = house.doorX / house.width - 0.5;
      const localFrontDoor = (b.entrance.x - b.x) * Math.cos(b.yaw) -
        (b.entrance.z - b.z) * Math.sin(b.yaw);
      const localSideDoor = (b.sideMirrored ? -1 : 1) * authoredOffset;
      assert(localFrontDoor * b.corner < 0);
      assert(localSideDoor * b.corner > 0);
    }
    if (b.kind === "row") assert.equal(b.width, b.facadeWidth);
    if (b.residence === "adjustable") {
      const wall = b.wallExtension;
      const scale = residentialFrontage / adjustableHouse.width;
      const maxWall = (adjustableHouse.imageWidth - adjustableHouse.width) * scale;
      assert(wall > 0 && wall <= maxWall);
      const preferredWidth = maxWall * 0.2;
      if (Math.abs(wall - preferredWidth) < 1e-8) extensionRanges.add("default");
      else if (wall < preferredWidth) {
        assert.equal(b.kind, "row");
        const e = streets.find((street) => street.id === b.street);
        const start = node(e.from);
        const along = (b.x - start.x) * e.dx + (b.z - start.z) * e.dz;
        const inset = halfStreet + residentialFrontage;
        assert(Math.abs(along - b.width / 2 - inset) < 1e-8 ||
          Math.abs(e.length - inset - along - b.width / 2) < 1e-8);
        extensionRanges.add("tight gap");
      } else extensionRanges.add("wide");
      assert(Math.abs(b.facadeWidth - residentialFrontage - wall) < 1e-10);
      assert(Math.abs(b.height - adjustableHouse.height * scale) < 1e-10);
      assert(Math.abs((adjustableHouse.height - adjustableHouse.groundFloorY) * scale - storefrontHeight) < 1e-10);
      const door = (b.entrance.x - b.x) * Math.cos(b.yaw) -
        (b.entrance.z - b.z) * Math.sin(b.yaw);
      const expected = adjustableHouse.doorX * scale - b.facadeWidth / 2;
      assert(Math.abs(door - (b.frontMirrored ? -expected : expected)) < 1e-10);
      if (wall > 0) croppedWalls.add(b.frontMirrored);
    } else if (b.residence) {
      const house = residences[b.residence];
      const aspect = (house.height - house.eaveY) / house.width;
      assert.equal(b.facadeWidth, residentialFrontage);
      const metersPerPixel = b.facadeWidth / house.width;
      for (const axis of ["width", "height"])
        assert(Math.abs(house.doorOpening[axis] * metersPerPixel -
          cafe.doorOpening[axis] * cafeScale) <= metersPerPixel / 2 + 1e-10);
      assert(b.facadeWidth <= b.width + 1e-10);
      assert(Math.abs(b.height / b.facadeWidth - aspect) < 1e-10);
    }
    if (photo) {
      const base = photo.baseY ?? 0;
      const facadeHeight = (b.height - base) * photo.height / (photo.height - photo.eaveY);
      assert(Math.abs(b.facadeWidth / facadeHeight - photo.width / photo.height) < 1e-10);
      assert(Math.abs(facadeHeight * (photo.height - photo.storefrontTopY) / photo.height + base - storefrontHeight) < 1e-10);
      const doorFraction = photo.doorX / photo.width;
      for (const point of [b.entrance, b.streetPoint]) {
        const across =
          (point.x - b.x) * Math.cos(b.yaw) - (point.z - b.z) * Math.sin(b.yaw);
        assert(Math.abs(across / b.facadeWidth + 0.5 - doorFraction) < 0.01);
      }
    }
    if (b.shop) {
      const e = streets.find((e) => e.id === b.street);
      assert(contains(e.bounds, b.streetPoint.x, b.streetPoint.z));
      clearSegment(b.streetPoint, b.entrance);
    }
    if (!skins.has(b.id)) skins.set(b.id, new Set());
    skins.get(b.id).add(b.style);
    if (b.shop) {
      if (!shopStreets.has(b.shop)) shopStreets.set(b.shop, new Set());
      shopStreets.get(b.shop).add(b.street);
    }
  }
  const bakery = shop(city.route.bakery),
    book = shop(city.route.bookshop),
    junction = node(city.route.junction);
  assert.equal(bakery.shop, "bakery");
  assert.equal(book.shop, "bookshop");
  assert.equal(bakery.street, spawn.street);
  // Derive north/east bearing from the rendered camera convention. Independently find
  // the first junction ahead on this ray and measure which side the bookshop lies on.
  const fx = -Math.sin(spawn.yaw),
    fz = -Math.cos(spawn.yaw);
  const forward = (p) => (p.x - spawn.x) * fx + (p.z - spawn.z) * fz;
  const sideways = (p) => -(p.x - spawn.x) * fz + (p.z - spawn.z) * fx;
  const ahead = junctions
    .filter((n) => Math.abs(sideways(n)) < 0.01 && forward(n) > 0)
    .sort((a, b) => forward(a) - forward(b));
  assert.equal(ahead[0].id, junction.id);
  assert.equal(junction.kind, "crossroads");
  assert(
    Math.abs(sideways(bakery.streetPoint)) < 0.01 &&
      forward(bakery.streetPoint) > 0 &&
      forward(bakery.streetPoint) < forward(junction) - 5.9,
  );
  assert(
    Math.abs(forward(book.streetPoint) - forward(junction)) < 0.01 &&
      sideways(book.streetPoint) < -5.9,
  );
  clearSegment(junction, book.streetPoint);
  assert(Math.abs(sideways(book.streetPoint)) < 27);
  longestFirstTask = Math.max(
    longestFirstTask,
    distance(spawn, bakery.streetPoint) +
      distance(bakery.streetPoint, bakery.entrance),
  );
  assert(longestFirstTask < 40);
  bakeryLots.add(bakery.id);
  bookLots.add(book.id);
  for (const task of tasks)
    for (const step of task.steps) {
      if (!["crossroads", "routeBookshop"].includes(step.target))
        assert(buildings.some((b) => b.shop === step.target));
    }
  if (Number(seed) % 100 === 0) assert.deepEqual(city, generateCity(seed));
}
for (let i = 0; i < 1000; i++) check(String(i));
assert.equal(starts.size, 3);
assert.deepEqual(cornerStyles, new Set(["brick", "plaster", "corner"]));
assert.deepEqual(croppedWalls, new Set([true, false]));
assert.deepEqual(extensionRanges, new Set(["default", "tight gap", "wide"]));
assert(bakeryLots.size >= 8 && bookLots.size >= 8);
assert([...skins.values()].every((v) => v.size === 8));
assert.equal(shopStreets.size, 6);
assert([...shopStreets.values()].every((segments) => segments.size >= 3));
console.log({
  seeds: 1000,
  streets: network.streets.length,
  junctions: network.junctions.length,
  buildings: network.buildings.length,
  starts: starts.size,
  bakeryLocations: bakeryLots.size,
  routeBookshops: bookLots.size,
  longestFirstTask,
  largestGap,
  shopStreetCounts: Object.fromEntries([...shopStreets].map(([shop, segments]) => [shop, segments.size])),
});
