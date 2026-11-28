const assert = require("node:assert/strict");

module.exports = async ({ page, report, checkRenderer }) => {
  await page.getByRole("link", { name: "Start challenge" }).click();
  const canvas = page.getByLabel("Amsterdam street");
  await page.waitForFunction(
    () => document.querySelector("canvas")?.dataset.pose,
  );
  report.graphics = await checkRenderer(canvas);
  await page.setViewportSize({ width: 640, height: 480 });
  const picker = page.getByRole("combobox", { name: "Task" });
  assert.equal(await picker.locator("option").count(), 7);
  const pose = () => canvas.evaluate((el) => JSON.parse(el.dataset.pose));
  async function walkTo(x, z) {
    const start = await pose();
    const heading = Math.atan2(start.x - x, start.z - z);
    const delta = Math.atan2(
      Math.sin(start.yaw - heading),
      Math.cos(start.yaw - heading),
    );
    const drags = Math.ceil(Math.abs(delta) / 0.8);
    for (let i = 0; i < drags; i++) {
      await page.mouse.move(320, 390);
      await page.mouse.down();
      await page.mouse.move(320 + delta / (drags * 0.004), 390);
      await page.mouse.up();
    }
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        ([x, z]) => {
          const p = JSON.parse(document.querySelector("canvas").dataset.pose);
          return Math.hypot(x - p.x, z - p.z) < 0.55;
        },
        [x, z],
        { timeout: 45000 },
      );
    } catch (e) {
      throw new Error(
        "Walk from " +
          JSON.stringify(start) +
          " to " +
          [x, z] +
          " stopped at " +
          JSON.stringify(await pose()),
        { cause: e },
      );
    } finally {
      await page.keyboard.up("w");
    }
  }
  async function hint(english) {
    await page.getByRole("button", { name: "Show English hint" }).click();
    await page.getByText(english, { exact: true }).waitFor();
  }
  // Cut the western corner on the sidewalk, well clear of the junction center.
  await picker.selectOption("2");
  await walkTo(-6, -5.5);
  await page.getByText("Step 1 of 2").waitFor();
  await walkTo(-6, -7.4);
  await page.getByText("Step 2 of 2").waitFor();
  const routes = [
    [[5.8, -3]],
    [[-5.8, 11]],
    [
      [5.9, -7.4],
      [-17, -12],
      [-17, -8.2],
    ],
    [[5.8, -3]],
    [[5.8, 18]],
    [[5.8, 11]],
    [
      [5.8, 4],
      [-5.8, 11],
    ],
  ];
  report.completed = [];
  for (let i = 0; i < routes.length; i++) {
    if (i === 0) await picker.selectOption("0");
    assert.equal(await picker.inputValue(), String(i));
    await page.waitForFunction(() => {
      const p = JSON.parse(document.querySelector("canvas").dataset.pose);
      return p.x === 0 && p.z === 16 && p.yaw === 0;
    });
    if (i === 2) {
      await hint("Walk straight to the intersection just past the bakery.");
      // A bookshop before the instructed turn must not advance the route.
      await walkTo(5.8, 4);
      await walkTo(5.9, -5.6);
      await page.getByText("Step 1 of 2").waitFor();
    }
    if (i === 3) {
      await page.getByText("Waar kun je brood kopen?").waitFor();
      await hint("Where can you buy bread?");
      await walkTo(-5.8, 11);
      assert.equal(await page.getByText("Goed gedaan!").count(), 0);
    }
    for (const [j, [x, z]] of routes[i].entries()) {
      await walkTo(x, z);
      if ((i === 2 || i === 6) && j === 0) {
        await page.getByText("Step 2 of 2").waitFor();
        await hint(
          i === 2
            ? "Turn left and walk to the bookshop on the side street."
            : "You’d also like to bring a bunch of tulips. Where do you go next?",
        );
      }
    }
    await page.getByText("Goed gedaan!").waitFor();
    await page.getByText(i + 1 + " of 7 tasks complete").waitFor();
    report.completed.push(await picker.locator("option:checked").innerText());
    if (i < 6) await page.getByRole("button", { name: "Next task" }).click();
  }
  assert.equal(
    await page.getByRole("button", { name: "Next task" }).count(),
    0,
  );
  await page.getByRole("button", { name: "Walk again" }).click();
  await page.getByText("Step 1 of 2").waitFor();
};
