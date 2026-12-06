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
  await page.getByRole("link", { name: "Start challenge: Navigate City" }).click();
  const { city, canvas, pose, face, visit, reset } =
    await require("./street-driver.cjs")(page);
  report.graphics = await checkRenderer(canvas);
  const start = await pose();
  await page.screenshot({ path: path.join(dir, "street.png") });
  async function turnPast(yaw) {
    await page.waitForFunction(
      (y) => JSON.parse(document.querySelector("canvas").dataset.pose).yaw < y,
      yaw,
    );
  }
  await page.keyboard.down("ArrowRight");
  await turnPast(start.yaw - 0.14);
  const mid = await pose();
  await turnPast(mid.yaw - 0.16);
  await page.keyboard.up("ArrowRight");
  const stopped = await pose();
  await page.waitForTimeout(220);
  assert.equal((await pose()).yaw, stopped.yaw);
  for (const key of ["w", "s"]) {
    const p = await pose();
    await page.keyboard.down(key);
    await page.waitForFunction((p) => {
      const q = JSON.parse(document.querySelector("canvas").dataset.pose);
      return Math.hypot(q.x - p.x, q.z - p.z) > 0.8;
    }, p);
    await page.keyboard.up(key);
    const q = await pose();
    assert(
      ((p.x - q.x) * Math.sin(stopped.yaw) +
        (p.z - q.z) * Math.cos(stopped.yaw)) *
        (key === "w" ? 1 : -1) >
        0.79,
    );
  }
  report.turn = { mid, stopped };
  await face(city.spawn.yaw, -24);
  assert((await pose()).pitch > start.pitch);
  const bakery = city.buildings.find((b) => b.shop === "bakery");
  await visit(bakery, city.spawn.street);
  await page.getByText("Goed gedaan!").waitFor();
  await face(bakery.yaw);
  await page.keyboard.down("w");
  await page.waitForFunction((b) => {
    const p = JSON.parse(document.querySelector("canvas").dataset.pose);
    const distance = (p.x - b.x) * Math.sin(b.yaw) +
      (p.z - b.z) * Math.cos(b.yaw);
    return distance < b.depth / 2 + 0.7;
  }, bakery);
  await page.waitForTimeout(550);
  const wall = await pose();
  await page.waitForTimeout(550);
  await page.keyboard.up("w");
  const q = await pose();
  assert(Math.hypot(q.x - wall.x, q.z - wall.z) < 0.1);
  const wallDistance =
    (q.x - bakery.x) * Math.sin(bakery.yaw) +
    (q.z - bakery.z) * Math.cos(bakery.yaw);
  assert(wallDistance > bakery.depth / 2);
  report.wall = wall;
  await page.getByRole("button", { name: "Walk again" }).click();
  await reset();
  const forwardButton = await page
    .getByRole("button", { name: "forward", exact: true })
    .boundingBox();
  await page.mouse.move(
    forwardButton.x + forwardButton.width / 2,
    forwardButton.y + forwardButton.height / 2,
  );
  await page.mouse.down();
  await page.waitForFunction((s) => {
    const q = JSON.parse(document.querySelector("canvas").dataset.pose);
    return Math.hypot(q.x - s.x, q.z - s.z) > 0.3;
  }, city.spawn);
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
