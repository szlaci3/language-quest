const assert = require("node:assert/strict");
module.exports = async ({ page, report, checkRenderer }) => {
  await page.setViewportSize({ width: 560, height: 420 });
  await page.getByRole("link", { name: "Start challenge: Navigate City" }).click();
  await page.waitForFunction(
    () =>
      window.cityNavigation && document.querySelector("canvas")?.dataset.pose,
  );
  const canvas = page.getByLabel("Amsterdam street");
  report.graphics = await checkRenderer(canvas);
  const city = await canvas.evaluate((c) => JSON.parse(c.dataset.city));
  const state = () => page.evaluate(() => window.cityNavigation.getState());
  const send = (c) =>
    page.evaluate((c) => window.cityNavigation.execute(c).done, c);
  const issue = (c) =>
    page.evaluate((c) => {
      const h = window.cityNavigation.execute(c);
      window.pendingCommand = h.done;
      return h.id;
    }, c);
  const waitForPose = async (test, arg) =>
    page.waitForFunction(test, arg, { timeout: 90000 });
  const spawn = city.spawn,
    fx = -Math.sin(spawn.yaw),
    fz = -Math.cos(spawn.yaw);
  const along = (p) => (p.x - spawn.x) * fx + (p.z - spawn.z) * fz;
  const reset = async () => {
    const picker = page.getByRole("combobox", { name: "Task", exact: true });
    await picker.selectOption("1");
    await picker.selectOption("0");
    await waitForPose((s) => {
      const p = window.cityNavigation.getState().pose;
      return p.x === s.x && p.z === s.z && p.yaw === s.yaw;
    }, spawn);
  };
  assert((await state()).nearbyLandmarks.some((l) => l.id === spawn.landmark));
  await page.getByRole("button", { name: "Execute", exact: true }).click();
  await waitForPose(
    (s) =>
      Math.hypot(
        window.cityNavigation.getState().pose.x - s.x,
        window.cityNavigation.getState().pose.z - s.z,
      ) > 0.3,
    spawn,
  );
  await issue({ type: "turn", direction: "right", degrees: 90 });
  await waitForPose(
    (y) => window.cityNavigation.getState().pose.yaw < y - 0.08,
    spawn.yaw,
  );
  await page.getByRole("button", { name: "Stop now" }).click();
  const stopped = await state(),
    interrupted = await page.evaluate(() => window.pendingCommand);
  assert.equal(interrupted.status, "interrupted");
  assert(
    stopped.pose.yaw < spawn.yaw && stopped.pose.yaw > spawn.yaw - Math.PI / 2,
  );
  await page.waitForTimeout(250);
  assert.deepEqual((await state()).pose, stopped.pose);
  await issue({ type: "walk" });
  const turn = await send({ type: "turn", direction: "left", degrees: 20 });
  assert.equal(turn.reason, "turned");
  assert(
    Math.abs(turn.pose.yaw - stopped.pose.yaw - (20 * Math.PI) / 180) < 1e-6,
  );
  await waitForPose((p) => {
    const s = window.cityNavigation.getState();
    return (
      s.activity === "walking" &&
      Math.hypot(s.pose.x - p.x, s.pose.z - p.z) > 0.25
    );
  }, turn.pose);
  await send({ type: "stop" });
  await reset();
  const bakery = city.buildings.find((b) => b.id === city.route.bakery);
  const absent = await send({
    type: "destination",
    buildingId: city.route.bookshop,
  });
  assert.equal(absent.status, "unavailable");
  assert(Math.abs(along(absent.pose)) < 1e-9);
  const arrived = await send({ type: "destination", shop: "bakery" });
  assert.equal(arrived.destination, bakery.id);
  assert.equal(arrived.reason, "destination");
  assert(Math.abs(along(arrived.pose) - along(bakery.entrance)) < 1e-6);
  assert(
    Math.hypot(
      arrived.pose.x - bakery.entrance.x,
      arrived.pose.z - bakery.entrance.z,
    ) > 2,
  );
  const again = await send({ type: "destination", buildingId: bakery.id });
  assert.deepEqual(again.pose, arrived.pose);
  await reset();
  await send({ type: "turn", direction: "right", degrees: 13 });
  const nth = await send({ type: "intersection", count: 2 });
  const expected = city.junctions
    .filter(
      (n) =>
        ["crossroads", "tee"].includes(n.kind) &&
        along(n) > 6 &&
        Math.abs((n.x - spawn.x) * fz - (n.z - spawn.z) * fx) < 0.01,
    )
    .sort((a, b) => along(a) - along(b))
    .slice(0, 2);
  assert.deepEqual(
    nth.intersections,
    expected.map((n) => n.id),
  );
  assert.equal(
    nth.reason,
    expected.length === 2 ? "intersection" : "street-ended",
  );
  assert(Math.abs(Math.sin(nth.pose.yaw - spawn.yaw)) < 1e-6);
  report.seed = city.seed;
  report.bakery = arrived;
  report.nth = nth;
  report.interrupted = interrupted;
};
