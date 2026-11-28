const assert = require("node:assert/strict");
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
module.exports = async function streetDriver(page) {
  await page.waitForFunction(
    () => document.querySelector("canvas")?.dataset.pose,
  );
  const canvas = page.getByLabel("Amsterdam street");
  const city = await canvas.evaluate((c) => JSON.parse(c.dataset.city));
  const pose = () => canvas.evaluate((c) => JSON.parse(c.dataset.pose));
  const node = (id) => city.junctions.find((n) => n.id === id);
  const street = (id) => city.streets.find((e) => e.id === id);
  async function face(heading, dy = 0) {
    const current = await pose();
    const delta = Math.atan2(
      Math.sin(current.yaw - heading),
      Math.cos(current.yaw - heading),
    );
    const n = Math.max(1, Math.ceil(Math.abs(delta) / 0.55));
    const { width, height } = page.viewportSize();
    const x = width > 760 ? 240 : width - 155,
      y = height - 90;
    for (let i = 0; i < n; i++) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + delta / (n * 0.004), y + dy / n);
      await page.mouse.up();
    }
    await page.waitForFunction(
      ({ heading, pitch }) => {
        const p = JSON.parse(document.querySelector("canvas").dataset.pose);
        return (
          Math.cos(heading - p.yaw) > 0.9999 && Math.abs(p.pitch - pitch) < 0.01
        );
      },
      { heading, pitch: current.pitch - dy * 0.004 },
    );
  }
  async function walk(p) {
    const from = await pose();
    if (distance(p, from) < 0.4) return;
    await face(Math.atan2(from.x - p.x, from.z - p.z));
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        (p) => {
          const q = JSON.parse(document.querySelector("canvas").dataset.pose);
          return Math.hypot(p.x - q.x, p.z - q.z) < 0.45;
        },
        p,
        { timeout: 90000 },
      );
    } catch (error) {
      throw new Error(
        "Walk failed: " + JSON.stringify({ from, p, actual: await pose() }),
        { cause: error },
      );
    } finally {
      await page.keyboard.up("w");
    }
  }
  // Test-only graph search. The app exposes spatial data and never moves the player for us.
  function itinerary(from, fromStreet, to) {
    const a = street(fromStreet),
      b = street(to.street);
    const project = {
      x: a.dx ? from.x : node(a.from).x,
      z: a.dz ? from.z : node(a.from).z,
    };
    const queue = [
      {
        id: a.from,
        path: [project, node(a.from)],
        length: distance(project, node(a.from)),
      },
      {
        id: a.to,
        path: [project, node(a.to)],
        length: distance(project, node(a.to)),
      },
    ];
    const seen = new Set();
    let best =
      fromStreet === to.street
        ? {
            length: distance(project, to.streetPoint),
            path: [project, to.streetPoint],
          }
        : { length: Infinity, path: [] };
    while (queue.length) {
      queue.sort((a, b) => a.length - b.length);
      const item = queue.shift();
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const n = node(item.id);
      if (item.id === b.from || item.id === b.to) {
        const length = item.length + distance(n, to.streetPoint);
        if (length < best.length)
          best = { length, path: [...item.path, to.streetPoint] };
      }
      for (const id of n.streets) {
        const e = street(id),
          next = e.from === n.id ? e.to : e.from;
        if (!seen.has(next))
          queue.push({
            id: next,
            path: [...item.path, node(next)],
            length: item.length + e.length,
          });
      }
    }
    return { ...best, path: [...best.path, to.entrance] };
  }
  async function visit(to, fromStreet) {
    const route = itinerary(await pose(), fromStreet, to);
    assert(Number.isFinite(route.length));
    for (const point of route.path) await walk(point);
  }
  const reset = () =>
    page.waitForFunction((s) => {
      const p = JSON.parse(document.querySelector("canvas").dataset.pose);
      return p.x === s.x && p.z === s.z && p.yaw === s.yaw;
    }, city.spawn);
  return { city, pose, canvas, walk, face, visit, node, itinerary, reset };
};
