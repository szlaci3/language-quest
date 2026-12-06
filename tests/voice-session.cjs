const assert = require("node:assert/strict");

module.exports = async ({ page, report }) => {
  await page.setViewportSize({ width: 560, height: 400 });
  await page.addInitScript(() => {
    let attempts = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      if (++attempts === 1) throw new DOMException("Denied", "NotAllowedError");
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
  let peer,
    frames = 0;
  const responses = [];
  await page.routeWebSocket(
    "wss://generativelanguage.googleapis.com/**",
    (socket) => {
      peer = socket;
      socket.onMessage((data) => {
        const message = JSON.parse(data);
        if (message.setup) socket.send(JSON.stringify({ setupComplete: {} }));
        if (message.realtimeInput?.audio) frames++;
        if (message.toolResponse)
          responses.push(...message.toolResponse.functionResponses);
      });
    },
  );
  const call = (id, name, args = {}) =>
    peer.send(
      JSON.stringify({ toolCall: { functionCalls: [{ id, name, args }] } }),
    );
  await page.reload();
  await page.getByRole("link", { name: "Start challenge: Navigate by voice" }).click();
  const start = page.getByRole("button", { name: "Start microphone" });
  await start.click();
  await page
    .getByRole("alert")
    .filter({ hasText: "permission denied" })
    .waitFor();
  await start.click();
  await page.getByRole("status").filter({ hasText: "· Listening" }).waitFor();
  const pose = () =>
    page.locator("canvas").evaluate((c) => JSON.parse(c.dataset.pose));
  const first = await pose();
  // The bakery is ahead of spawn. Its pavement patch adds one visible mesh.
  const content = (serverContent) =>
    peer.send(JSON.stringify({ serverContent }));
  const speechStart = () =>
    peer.send(JSON.stringify({ voiceActivity: { type: "ACTIVITY_START" } }));
  const waitForCalls = (count) =>
    page.waitForFunction(
      (n) =>
        JSON.parse(document.querySelector("canvas").dataset.pose).calls === n,
      count,
    );
  speechStart();
  content({ inputTranscription: { text: "Controleer." } });
  await waitForCalls(first.calls + 1);
  assert.equal((await pose()).yaw, first.yaw);
  content({ turnComplete: true });
  speechStart();
  await waitForCalls(first.calls);
  content({ inputTranscription: { text: "Ik controleer de straat." } });
  call("one", "walk");
  await page.waitForFunction((p) => {
    const q = JSON.parse(document.querySelector("canvas").dataset.pose);
    return Math.hypot(q.x - p.x, q.z - p.z) > 0.25;
  }, first);
  const heard = (text) =>
    page.getByText("You " + text, { exact: true }).waitFor();
  speechStart();
  content({ interimInputTranscription: { text: "Ik loopt link" } });
  await heard("Ik loopt link");
  content({ interimInputTranscription: { text: "Ik loopt linksaf" } });
  await heard("Ik loopt linksaf");
  content({ inputTranscription: { text: "Ik loopt" } });
  content({ turnComplete: true });
  content({ inputTranscription: { text: " linksaf." } });
  await heard("Ik loopt linksaf.");
  speechStart();
  content({ interimInputTranscription: { text: "boek" } });
  await heard("boek");
  content({ interrupted: true });
  content({ inputTranscription: { text: "Boekhandel." } });
  await heard("Boekhandel.");
  const before = frames;
  peer.send(JSON.stringify({ serverContent: { interrupted: true } }));
  const walking = await pose();
  await page.waitForFunction((p) => {
    const q = JSON.parse(document.querySelector("canvas").dataset.pose);
    return Math.hypot(q.x - p.x, q.z - p.z) > 0.25;
  }, walking);
  assert(frames > before);
  call("two", "turn", { direction: "right", degrees: 120 });
  await page.waitForFunction(
    (y) =>
      Math.abs(
        JSON.parse(document.querySelector("canvas").dataset.pose).yaw - y,
      ) > 0.05,
    first.yaw,
  );
  peer.close({ code: 1011, reason: "Test connection loss" });
  await page
    .getByRole("status")
    .filter({ hasText: "Microphone off" })
    .waitFor();
  await page.waitForTimeout(200);
  const stopped = await pose();
  await page.waitForTimeout(300);
  assert.deepEqual(await pose(), stopped);
  assert(
    responses.some(
      (r) => r.id === "one" && r.response.result?.status === "interrupted",
    ),
  );
  assert(responses.some((r) => r.id === "two" && r.willContinue));
  await start.click();
  await page.getByRole("status").filter({ hasText: "· Listening" }).waitFor();
  call("three", "navigation_state");
  await page.waitForTimeout(200);
  assert(
    responses.some((r) => r.id === "three" && r.response.activity === "idle"),
  );
  await page.getByRole("button", { name: "End session" }).click();
  report.checked = [
    "verbatim partial revisions and late final segments during motion",
    "controleer reveals the pavement and the next speech start hides it",
    "permission denial and retry",
    "streaming during motion",
    "mid-turn disconnect stops movement",
    "reconnect and read state",
  ];
};
