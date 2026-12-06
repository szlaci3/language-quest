// Explicitly opt in by running this scenario. Uses the real token broker and Gemini service.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
module.exports = async ({ page, report, checkRenderer }) => {
  await page.setViewportSize({ width: 620, height: 460 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = new AudioContext({ sampleRate: 16000 });
      await c.resume();
      const mic = c.createMediaStreamDestination();
      window.speakClip = async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const buffer = await c.decodeAudioData(bytes.buffer);
        const pcm = buffer.getChannelData(0);
        let end = pcm.length;
        while (end > 0 && Math.abs(pcm[end - 1]) < 0.005) end--;
        const s = c.createBufferSource();
        s.buffer = buffer;
        s.connect(mic);
        const start = performance.now();
        await new Promise((resolve) => {
          s.onended = resolve;
          s.start(0, 0, end / buffer.sampleRate);
        });
        return { start, end: performance.now() };
      };
      return mic.stream;
    };
    window.voicePackets = { audioOut: 0, tools: [], results: [] };
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      send(data) {
        const message = JSON.parse(data);
        for (const response of message.toolResponse?.functionResponses ?? []) {
          if (response.response.result)
            window.voicePackets.results.push(response.response.result);
        }
        super.send(data);
      }
      constructor(...args) {
        super(...args);
        this.addEventListener("message", (e) => {
          const m = JSON.parse(
            typeof e.data === "string"
              ? e.data
              : new TextDecoder().decode(e.data),
          );
          for (const p of m.serverContent?.modelTurn?.parts ?? [])
            if (p.inlineData) window.voicePackets.audioOut++;
          for (const f of m.toolCall?.functionCalls ?? [])
            window.voicePackets.tools.push({
              name: f.name,
              at: performance.now(),
              args: f.args,
            });
        });
      }
    };
  });
  await page.reload();
  await page.getByRole("link", { name: "Start challenge: Navigate by voice" }).click();
  const canvas = page.getByLabel("Amsterdam street");
  await page.waitForFunction(
    () => document.querySelector("canvas")?.dataset.pose,
  );
  report.graphics = await checkRenderer(canvas);
  const pose = () => canvas.evaluate((c) => JSON.parse(c.dataset.pose));
  const first = await pose();
  await page.keyboard.down("w");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(200);
  await page.keyboard.up("w");
  await page.keyboard.up("ArrowRight");
  await page.mouse.move(450, 340);
  await page.mouse.down();
  await page.mouse.move(495, 360);
  await page.mouse.up();
  assert.deepEqual(await pose(), first);
  await page.getByRole("button", { name: "Start microphone" }).click();
  async function wait(predicate, arg, timeout = 20000) {
    try {
      await page.waitForFunction(predicate, arg, { timeout });
    } catch {
      throw new Error(
        "Live check timed out. " +
          (await page.locator(".mission").innerText()) +
          " " +
          JSON.stringify(await page.evaluate(() => window.voicePackets)),
      );
    }
  }
  await wait(() =>
    document
      .querySelector(".voice-status")
      ?.textContent.includes("· Listening"),
  );
  report.latency = [];
  async function speak(clip, tool) {
    await page.waitForTimeout(600);
    const count = await page.evaluate(() => window.voicePackets.tools.length);
    const data = fs
      .readFileSync(path.join(__dirname, "voice-audio", clip + ".ogg"))
      .toString("base64");
    const speech = await page.evaluate((b) => window.speakClip(b), data);
    await wait(
      ([n, name]) =>
        window.voicePackets.tools.slice(n).some((t) => t.name === name),
      [count, tool],
    );
    const result = await page.evaluate(
      ([n, name]) => ({
        tool: window.voicePackets.tools.slice(n).find((t) => t.name === name),
        dispatch: performance.getEntriesByName("voice-dispatch-" + name).at(-1)
          ?.duration,
      }),
      [count, tool],
    );
    report.latency.push({
      clip,
      speechEndToToolMs: Math.round(result.tool.at - speech.end),
      toolToExecutionMs: result.dispatch,
    });
  }
  await speak("walk", "walk");
  await wait((s) => {
    const p = JSON.parse(document.querySelector("canvas").dataset.pose);
    return Math.hypot(p.x - s.x, p.z - s.z) > 0.25;
  }, first);
  await speak("stop", "stop");
  await page.waitForTimeout(180);
  const stopped = await pose();
  await page.waitForTimeout(300);
  assert.deepEqual(await pose(), stopped);
  await speak("turn", "turn");
  await wait(
    (y) =>
      Math.abs(
        JSON.parse(document.querySelector("canvas").dataset.pose).yaw - y,
      ) > 0.05,
    first.yaw,
  );

  await speak("stop", "stop");
  await wait(() =>
    window.voicePackets.results.some(
      (r) =>
        r.command.type === "turn" &&
        r.status === "interrupted" &&
        r.reason === "stopped",
    ),
  );
  const final = await pose();
  await page.waitForTimeout(300);
  assert.deepEqual(await pose(), final);
  assert(Math.abs(final.yaw - first.yaw) < Math.PI * 2 - 0.01);
  const question = fs
    .readFileSync(path.join(__dirname, "voice-audio", "question.ogg"))
    .toString("base64");
  const previousAudio = await page.evaluate(() => window.voicePackets.audioOut);
  await page.waitForTimeout(600);
  await page.evaluate((b) => window.speakClip(b), question);
  await wait((n) => window.voicePackets.audioOut > n, previousAudio);
  report.stoppedYaw = final.yaw;
  report.audio = await page.evaluate(() => window.voicePackets.audioOut);
  await page.getByRole("button", { name: "End session" }).click();
  await page.getByRole("link", { name: "Field journal" }).click();
  await page.getByRole("link", { name: "Start challenge: Navigate by voice" }).click();
  await page.getByRole("button", { name: "Start microphone" }).click();
  await wait(() =>
    document
      .querySelector(".voice-status")
      ?.textContent.includes("· Listening"),
  );
  await speak("bakery", "destination");
  await page
    .getByRole("button", { name: "Next voice task" })
    .waitFor({ timeout: 90000 });
  const displayed = page
    .locator(".mission p[lang=nl]")
    .filter({ has: page.getByText("You", { exact: true }) });
  report.destinationTranscript = await displayed.innerText();
  assert.match(report.destinationTranscript, /stop bij de bakkerij/i);
  report.guidedTask = "bakery";
};
