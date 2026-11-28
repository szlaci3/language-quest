const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async ({ page, dir, checkRenderer, report }) => {
  await page.getByRole("button", { name: "Field guide" }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Learning language, Dutch" }).click();
  await page.getByRole("button", { name: "Dutch", exact: true }).click();
  await page.locator(".cover img").evaluate((img) => img.decode());
  await page.screenshot({ path: path.join(dir, "journal.png") });
  await page.getByRole("link", { name: "Start challenge" }).click();
  const canvas = page.getByLabel("Amsterdam street");
  await page.waitForFunction(
    () => document.querySelector("canvas")?.dataset.pose,
  );
  const pose = () => canvas.evaluate((el) => JSON.parse(el.dataset.pose));
  async function until(predicate, arg) {
    await page.waitForFunction(predicate, arg, { timeout: 30000 });
  }
  async function move(key, predicate, arg) {
    await page.keyboard.down(key);
    try {
      await until(predicate, arg);
    } finally {
      await page.keyboard.up(key);
    }
  }
  report.graphics = await checkRenderer(canvas);
  await page.screenshot({ path: path.join(dir, "street.png") });
  await page.keyboard.down("ArrowRight");
  await until(
    () => JSON.parse(document.querySelector("canvas").dataset.pose).yaw < -0.14,
  );
  const mid = await pose();
  await until(
    (y) =>
      JSON.parse(document.querySelector("canvas").dataset.pose).yaw < y - 0.16,
    mid.yaw,
  );
  await page.keyboard.up("ArrowRight");
  const stopped = await pose();
  assert(stopped.yaw < mid.yaw && stopped.yaw > -1.5);
  await page.waitForTimeout(220);
  assert.equal((await pose()).yaw, stopped.yaw);
  await move(
    "w",
    () => JSON.parse(document.querySelector("canvas").dataset.pose).z < 15,
  );
  const angled = await pose();
  assert(angled.x > 0.1);
  await move(
    "s",
    (z) =>
      JSON.parse(document.querySelector("canvas").dataset.pose).z > z + 0.45,
    angled.z,
  );
  assert((await pose()).x < angled.x);
  report.turn = { mid, stopped, angled };
  // Use the same drag as a player to restore a north-facing view.
  async function lookAt(yaw, dy = 0) {
    const current = await pose();
    const x = 260,
      y = 340;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + (current.yaw - yaw) / 0.004, y + dy);
    await page.mouse.up();
  }
  await lookAt(0, -25);
  await until(
    () =>
      JSON.parse(document.querySelector("canvas").dataset.pose).pitch > 0.07,
  );
  await lookAt(0, 25);
  await page.getByRole("button", { name: "Show English hint" }).click();
  await page.getByText("Go to the bakery.", { exact: true }).waitFor();
  await move(
    "w",
    () => JSON.parse(document.querySelector("canvas").dataset.pose).z <= -2.9,
  );
  await lookAt(-Math.PI / 2);
  await page.keyboard.down("w");
  await page.getByText("Goed gedaan!").waitFor();
  await until(
    () => JSON.parse(document.querySelector("canvas").dataset.pose).x > 6.4,
  );
  await page.waitForTimeout(550);
  const wall = await pose();
  await page.waitForTimeout(550);
  await page.keyboard.up("w");
  assert(wall.x < 6.72 && Math.abs((await pose()).x - wall.x) < 0.02);
  report.wall = wall;
  await page.getByRole("button", { name: "Walk again" }).click();
  await until(
    () => JSON.parse(document.querySelector("canvas").dataset.pose).z === 16,
  );
  const forwardButton = await page
    .getByRole("button", { name: "forward", exact: true })
    .boundingBox();
  await page.mouse.move(
    forwardButton.x + forwardButton.width / 2,
    forwardButton.y + forwardButton.height / 2,
  );
  await page.mouse.down();
  await until(
    () => JSON.parse(document.querySelector("canvas").dataset.pose).z < 15.7,
  );
  await page.mouse.up();
  await page.getByRole("link", { name: "Field journal" }).click();
  await page.getByRole("heading", { name: "Where to next?" }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: path.join(dir, "journal-mobile.png"),
    fullPage: true,
  });
};
