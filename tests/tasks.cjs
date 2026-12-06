const assert = require("node:assert/strict");
const streetDriver = require("./street-driver.cjs");
module.exports = async ({ page, report, checkRenderer }) => {
  await page.setViewportSize({ width: 560, height: 400 });
  await page.getByRole("link", { name: "Start challenge: Navigate City" }).click();
  const { city, pose, canvas, walk, visit, node, itinerary, reset } =
    await streetDriver(page);
  report.graphics = await checkRenderer(canvas);
  report.seed = city.seed;
  report.completed = [];
  const picker = page.getByRole("combobox", { name: "Task" });
  const junction = node(city.route.junction),
    spawn = city.spawn;
  const bakery = city.buildings.find((b) => b.shop === "bakery");
  const book = city.buildings.find((b) => b.id === city.route.bookshop);
  const dx = -Math.sin(spawn.yaw),
    dz = -Math.cos(spawn.yaw);
  const right = { x: -dz, z: dx };
  assert(
    Math.abs(
      (bakery.streetPoint.x - spawn.x) * right.x +
        (bakery.streetPoint.z - spawn.z) * right.z,
    ) < 0.01,
  );
  assert(
    (book.streetPoint.x - junction.x) * right.x +
      (book.streetPoint.z - junction.z) * right.z <
      0,
  );
  assert.equal(await picker.locator("option").count(), 7);
  async function corner(side) {
    const at = (t) => ({
      x: junction.x + side * 4.7 * right.x + t * dx,
      z: junction.z + side * 4.7 * right.z + t * dz,
    });
    await walk(at(-7.1));
    await page.getByText("Step 1 of 2").waitFor();
    await walk(at(-5));
    await page.getByText("Step 2 of 2").waitFor();
  }
  async function hint(text) {
    await page.getByRole("button", { name: "Show English hint" }).click();
    await page.getByText(text, { exact: true }).waitFor();
  }
  await picker.selectOption("2");
  await corner(1);
  await picker.selectOption("0");
  for (const [i, shops] of [
    ["bakery"],
    ["florist"],
    [],
    ["bakery"],
    ["bikes"],
    ["cafe"],
    ["bookshop", "florist"],
  ].entries()) {
    await reset();
    assert.equal(await picker.inputValue(), String(i));
    let fromStreet = spawn.street;
    if (i === 2) {
      await hint("Walk straight to the intersection just past the bakery.");
      await corner(-1);
      await hint("Turn left and walk to the bookshop on the side street.");
      await walk(junction);
      await walk(book.streetPoint);
      await walk(book.entrance);
    }
    if (i === 3) {
      await hint("Where can you buy bread?");
      const wrong = city.buildings.find(
        (b) => b.street === spawn.street && !b.shop && b.kind !== "end",
      );
      if (wrong) {
        await visit(wrong, fromStreet);
        assert.equal(await page.getByText("Goed gedaan!").count(), 0);
      }
    }
    for (const shop of shops) {
      const p = await pose();
      const options = city.buildings
        .filter((b) => b.shop === shop)
        .sort(
          (a, b) =>
            itinerary(p, fromStreet, a).length -
            itinerary(p, fromStreet, b).length,
        );
      await visit(options[0], fromStreet);
      fromStreet = options[0].street;
      if (i === 6 && shop === "bookshop")
        await page.getByText("Step 2 of 2").waitFor();
    }
    await page.getByText("Goed gedaan!").waitFor();
    await page.getByText(i + 1 + " of 7 tasks complete").waitFor();
    report.completed.push(await picker.locator("option:checked").innerText());
    if (i < 6) await page.getByRole("button", { name: "Next task" }).click();
  }
  await page.getByRole("button", { name: "Walk again" }).click();
  await reset();
  assert.deepEqual(JSON.parse(await canvas.getAttribute("data-city")), city);
  const seeded = new URL(page.url()).searchParams.has("seed");
  await page.reload();
  const nextVisit = await streetDriver(page);
  if (seeded) assert.deepEqual(nextVisit.city, city);
  else assert.notEqual(nextVisit.city.seed, city.seed);
};
