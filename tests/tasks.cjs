const assert = require("node:assert/strict");
const streetDriver = require("./street-driver.cjs");
module.exports = async ({ page, report, checkRenderer }) => {
  await page.setViewportSize({ width: 560, height: 400 });
  await page.getByText("across 8 Dutch tasks.").waitFor();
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
  const titles = [
    "1. First stop",
    "2. Read the signs",
    "3. Take a left",
    "4. Breakfast errand",
    "5. A flat tire",
    "6. A warm drink",
    "7. Two presents",
    "8. Coffee after repairs",
  ];
  assert.deepEqual(await picker.locator("option").allTextContents(), titles);
  const selected = picker.locator("option:checked");
  const success = page.getByText("Goed gedaan!");
  const next = page.getByRole("button", { name: "Next task" });
  async function checkErrandStep(step) {
    await page.getByText(`Step ${step} of 2`).waitFor();
    assert.equal(await selected.innerText(), titles[7]);
    assert.equal(await success.count(), 0);
  }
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
  await picker.selectOption("7");
  await reset();
  await checkErrandStep(1);
  await page
    .getByText("Je fietslamp is kapot. Waar kun je die laten repareren?", { exact: true })
    .waitFor();
  await hint("Your bike light is broken. Where can you get it fixed?");
  await picker.selectOption("2");
  await corner(1);
  await picker.selectOption("0");
  const routes = [
    ["bakery"],
    ["florist"],
    [],
    ["bakery"],
    ["bikes"],
    ["cafe"],
    ["bookshop", "florist"],
    ["bikes", "cafe"],
  ];
  for (const [i, shops] of routes.entries()) {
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
    async function visitNearest(shop) {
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
    }
    if (i === 7) {
      await visitNearest("cafe");
      await checkErrandStep(1);
      await hint("Your bike light is broken. Where can you get it fixed?");
    }
    for (const shop of shops) {
      await visitNearest(shop);
      if (i === 6 && shop === "bookshop")
        await page.getByText("Step 2 of 2").waitFor();
      if (i === 7 && shop === "bikes") {
        await checkErrandStep(2);
        await page
          .getByText("Je fiets is weer klaar. Waar kun je nu met een vriend koffie drinken?", { exact: true })
          .waitFor();
        const english = "Your bike is ready again. Where can you have coffee with a friend now?";
        assert.equal(await page.getByText(english).count(), 0);
        await hint(english);
      }
    }
    await success.waitFor();
    await page.getByText(`${i + 1} of ${routes.length} tasks complete`).waitFor();
    const completed = await selected.innerText();
    assert.equal(completed, titles[i] + " ✓");
    report.completed.push(completed);
    if (i + 1 < routes.length) await next.click();
  }
  await page
    .getByText("Eerst de fietsenmaker, dan het koffiehuis. You found both stops in order.", { exact: true })
    .waitFor();
  assert.equal(await next.count(), 0);
  await page.getByRole("button", { name: "Walk again" }).click();
  await reset();
  assert.deepEqual(JSON.parse(await canvas.getAttribute("data-city")), city);
  const seeded = new URL(page.url()).searchParams.has("seed");
  await page.reload();
  const nextVisit = await streetDriver(page);
  if (seeded) assert.deepEqual(nextVisit.city, city);
  else assert.notEqual(nextVisit.city.seed, city.seed);
};
