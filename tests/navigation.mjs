import assert from "node:assert/strict";
import { generateCity, canStand, contains } from "../src/city/layout.ts";
import { createNavigation, parseCommand } from "../src/city/navigation.ts";

for (const invalid of [
  null,
  {},
  { type: "turn", direction: "up" },
  { type: "turn", direction: "left", degrees: Infinity },
  { type: "intersection", count: 0 },
  { type: "intersection", count: 1.3 },
  { type: "destination", shop: "foo" },
])
  assert.throws(() => parseCommand(invalid));
function harness(city) {
  const pose = { x: city.spawn.x, z: city.spawn.z, yaw: city.spawn.yaw };
  const control = createNavigation(city, {
    pose: () => ({ ...pose }),
    turnTo: (y) => {
      pose.yaw = y;
    },
    manualActivity: () => "idle",
    takeControl() {},
    wake() {},
    move(distance) {
      const dx = -Math.sin(pose.yaw),
        dz = -Math.cos(pose.yaw),
        start = { ...pose };
      if (canStand(city, pose.x + dx * distance, pose.z))
        pose.x += dx * distance;
      if (canStand(city, pose.x, pose.z + dz * distance))
        pose.z += dz * distance;
      return (pose.x - start.x) * dx + (pose.z - start.z) * dz;
    },
  });
  const { api } = control;
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) control.advance(0.06);
  };
  async function run(command) {
    const handle = api.execute(command);
    for (let i = 0; i < 2000 && api.getState().active?.id === handle.id; i++)
      tick();
    assert.notEqual(api.getState().active?.id, handle.id);
    return await handle.done;
  }
  function reset() {
    api.execute({ type: "stop" });
    Object.assign(pose, city.spawn);
  }
  return { control, pose, api, tick, run, reset };
}
const bearings = new Set();
for (let seed = 0; seed < 60; seed++) {
  const city = generateCity(String(seed)),
    { api, control, pose, tick, run, reset } = harness(city);
  const spawn = city.spawn;
  bearings.add(spawn.yaw);
  const walk = api.execute({ type: "walk" });
  tick(5);
  assert(Math.hypot(pose.x - spawn.x, pose.z - spawn.z) > 0.9);
  assert.throws(() =>
    api.execute({ type: "turn", direction: "left", degrees: NaN }),
  );
  assert.equal(api.getState().active.id, walk.id);
  const turning = api.execute({ type: "turn", direction: "left" });
  assert.equal((await walk.done).status, "interrupted");
  tick(6);
  assert(pose.yaw > spawn.yaw && pose.yaw < spawn.yaw + Math.PI / 2);
  const stop = api.execute({ type: "stop" }),
    atStop = { ...pose };
  assert.equal((await turning.done).status, "interrupted");
  assert.equal((await stop.done).reason, "stopped");
  tick(50);
  assert.deepEqual(pose, atStop);
  reset();
  api.execute({ type: "walk" });
  const full = await run({ type: "turn", direction: "right" });
  assert.equal(full.status, "completed");
  assert.equal(pose.yaw, spawn.yaw - Math.PI / 2);
  assert.equal(api.getState().active.command.type, "walk");
  tick(3);
  assert(Math.hypot(pose.x - full.pose.x, pose.z - full.pose.z) > 0.5);
  reset();
  const bakery = city.buildings.find((b) => b.id === city.route.bakery);
  const reached = await run({ type: "destination", shop: "bakery" });
  assert.equal(reached.destination, bakery.id);
  assert(
    Math.hypot(pose.x - bakery.streetPoint.x, pose.z - bakery.streetPoint.z) <
      1e-5,
  );
  const along = await run({ type: "destination", buildingId: bakery.id });
  assert.deepEqual(along.pose, reached.pose);
  const wrong = await run({
    type: "destination",
    buildingId: city.route.bookshop,
  });
  assert.equal(wrong.status, "unavailable");
  assert.deepEqual(wrong.pose, reached.pose);
  reset();
  const fx = -Math.sin(spawn.yaw),
    fz = -Math.cos(spawn.yaw);
  const ahead = (n) => (n.x - spawn.x) * fx + (n.z - spawn.z) * fz;
  const nodes = city.junctions
    .filter(
      (n) =>
        ["crossroads", "tee"].includes(n.kind) &&
        ahead(n) > 6 &&
        Math.abs((n.x - spawn.x) * fz - (n.z - spawn.z) * fx) < 1e-6,
    )
    .sort((a, b) => ahead(a) - ahead(b));
  for (const count of [1, 2, 9]) {
    reset();
    pose.yaw += 0.31;
    const result = await run({ type: "intersection", count });
    assert.deepEqual(
      result.intersections,
      nodes.slice(0, count).map((n) => n.id),
    );
    assert.equal(
      result.reason,
      nodes.length >= count ? "intersection" : "street-ended",
    );
    if (count <= nodes.length)
      assert(contains(nodes[count - 1].bounds, pose.x, pose.z));
  }
  reset();
  const first = await run({ type: "intersection" });
  const next = await run({ type: "intersection" });
  assert(!next.intersections.includes(first.intersections[0]));
  reset();
  const spin = await run({ type: "turn", direction: "left", degrees: 450 });
  assert.equal(spin.status, "completed");
  assert(Math.abs(spin.pose.yaw - spawn.yaw - 2.5 * Math.PI) < 1e-8);
  reset();
  const blocked = await run({ type: "walk" });
  assert.equal(blocked.status, "blocked");
  assert(canStand(city, pose.x, pose.z));
  const old = api.execute({ type: "walk" });
  control.dispose();
  assert.equal((await old.done).reason, "disposed");
  assert.throws(() => api.execute({ type: "walk" }));
}
assert.equal(bearings.size, 3);
console.log(
  "60 seeded cities passed command lifecycle, motion, route and collision checks.",
);
