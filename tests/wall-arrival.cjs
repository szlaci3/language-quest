// Run with ?check&seed=1. Approach the bakery off-centre, outside the door trigger.
const assert = require("node:assert/strict");
const streetDriver = require("./street-driver.cjs");

module.exports = async ({ page, report }) => {
  await page.setViewportSize({ width: 560, height: 400 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      await context.resume();
      return context.createMediaStreamDestination().stream;
    };
  });
  await page.route("**/api/voice-session", (route) =>
    route.fulfill({
      json: { token: "test-ticket", setup: {}, asynchronous: true },
    }),
  );
  let peer;
  await page.routeWebSocket(
    "wss://generativelanguage.googleapis.com/**",
    (socket) => {
      peer = socket;
      socket.onMessage((data) => {
        if (JSON.parse(data).setup)
          socket.send(JSON.stringify({ setupComplete: {} }));
      });
    },
  );
  await page.reload();
  assert(
    await page
      .locator(".voice-thumbnail")
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  );
  for (const voice of [false, true]) {
    await page
      .getByRole("link", {
        name: voice ? "Start challenge: Navigate by voice" : "Start challenge: Navigate City",
        exact: true,
      })
      .click();
    const { city, pose, face } = await streetDriver(page);
    const shop = city.buildings.find((b) => b.shop === "bakery");
    const p = city.spawn;
    const street = city.streets.find((e) => e.id === shop.street);
    // Aim at the near half of the façade, two units from the entrance centre.
    const nx = Math.sin(shop.yaw),
      nz = Math.cos(shop.yaw);
    const sign = Math.sign(
      (p.x - shop.x) * street.dx + (p.z - shop.z) * street.dz,
    );
    const x = shop.x + nx * (shop.depth / 2 + 0.29) + sign * street.dx * 2;
    const z = shop.z + nz * (shop.depth / 2 + 0.29) + sign * street.dz * 2;
    const yaw = Math.atan2(p.x - x, p.z - z);
    if (voice) {
      await page.getByRole("button", { name: "Start microphone" }).click();
      await page
        .getByRole("status")
        .filter({ hasText: "· Listening" })
        .waitFor();
      const delta = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
      const call = (name, args) =>
        peer.send(
          JSON.stringify({
            toolCall: { functionCalls: [{ id: name, name, args }] },
          }),
        );
      call("turn", {
        direction: delta > 0 ? "left" : "right",
        degrees: (Math.abs(delta) * 180) / Math.PI,
      });
      await page.waitForFunction(
        (y) =>
          Math.abs(
            JSON.parse(document.querySelector("canvas").dataset.pose).yaw - y,
          ) < 1e-6,
        yaw,
      );
      call("walk", {});
    } else {
      await face(yaw);
      await page.keyboard.down("w");
    }
    await page
      .getByRole("heading", { name: /Goed gedaan/ })
      .waitFor({ timeout: 90000 });
    const hit = await pose();
    assert(Math.hypot(hit.x - x, hit.z - z) < 0.35);
    await page.waitForTimeout(300);
    assert.deepEqual(await pose(), hit);
    if (!voice) await page.keyboard.up("w");
    await page.getByRole("link", { name: "Field journal" }).click();
  }
  report.completed = [
    "keyboard wall arrival",
    "voice wall arrival without a stop command",
  ];
};
