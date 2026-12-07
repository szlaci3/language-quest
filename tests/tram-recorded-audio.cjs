const assert = require("node:assert/strict");

module.exports = async ({ page, report }) => {
  const pilotUrl = new URL(page.url());
  pilotUrl.searchParams.set("tramTask", "rijksmuseum");
  pilotUrl.hash = "";

  async function measure(browserPage, blockFirstPlay = false) {
    await browserPage.addInitScript((block) => {
      const play = HTMLMediaElement.prototype.play;
      window.tramAudio = { starts: [], calls: 0 };
      document.addEventListener("click", (event) => {
        if (event.target.closest('a[href="#tram-shelter"]')) {
          window.tramAudio.clicked = performance.now();
        }
      }, true);

      HTMLMediaElement.prototype.play = function () {
        if (!this.src.endsWith("/tram/audio/rijksmuseum-leda.mp3")) return play.call(this);
        window.tramAudio.element = this;
        window.tramAudio.calls += 1;
        if (block && window.tramAudio.calls === 1) {
          return Promise.reject(new DOMException("Test autoplay policy", "NotAllowedError"));
        }
        this.addEventListener("playing", () => {
          window.tramAudio.starts.push(performance.now() - window.tramAudio.clicked);
        }, { once: true });
        return play.call(this);
      };
    }, blockFirstPlay);

    let liveRequests = 0;
    await browserPage.route("**/api/voice-session", (route) => {
      liveRequests += 1;
      return route.fulfill({ json: {} });
    });
    await browserPage.goto(pilotUrl.href);
    const start = browserPage.getByRole("link", { name: "Start challenge: Tram Stop" });
    await start.click();
    await browserPage.getByRole("heading", { name: /Ik moet uitstappen bij halte Rijksmuseum/ }).waitFor();
    const replay = browserPage.getByRole("button", { name: "Luister opnieuw" });

    if (blockFirstPlay) {
      await browserPage.getByText("Klik op Luister opnieuw om de vraag te horen.").waitFor();
      await replay.click();
    }
    await browserPage.waitForFunction(() => window.tramAudio.element?.currentTime > 0.1);
    const coldStart = await browserPage.evaluate(() => window.tramAudio.starts[0]);

    await replay.click();
    await browserPage.waitForFunction(() => window.tramAudio.starts.length === 2);
    await browserPage.getByRole("link", { name: "Reisdagboek" }).click();
    await browserPage.waitForFunction(() => window.tramAudio.element.paused);
    assert.equal(liveRequests, 0);

    if (blockFirstPlay) return { replayAfterAutoplayBlock: true };

    await start.click();
    await browserPage.waitForFunction(() => window.tramAudio.starts.length === 3);
    const warmStart = await browserPage.evaluate(() => window.tramAudio.starts[2]);
    assert(coldStart >= 0 && warmStart >= 0);
    return { coldStartMs: Math.round(coldStart), warmStartMs: Math.round(warmStart) };
  }

  report.desktop = await measure(page);
  const mobile = await page.context().browser().newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    report.mobileEmulation = await measure(await mobile.newPage());
  } finally {
    await mobile.close();
  }
  const autoplay = await page.context().browser().newContext();
  try {
    report.blockedPlayback = await measure(await autoplay.newPage(), true);
  } finally {
    await autoplay.close();
  }

  const { tramTasks } = await import("../src/tram/tasks.ts");
  const unpinnedUrl = new URL(pilotUrl);
  unpinnedUrl.searchParams.delete("tramTask");
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    window.recordedQuestions = [];
    HTMLMediaElement.prototype.play = function () {
      const start = play.call(this);
      if (this.src.includes("/tram/audio/")) {
        const path = new URL(this.src).pathname;
        void start.then(() => window.recordedQuestions.push(path), () => {});
      }
      return start;
    };
  });
  let liveRequests = 0;
  await page.route("**/api/voice-session", (route) => {
    liveRequests += 1;
    return route.fulfill({ json: {} });
  });
  await page.goto(unpinnedUrl.href);
  await page.getByRole("link", { name: "Open Tram Stop", exact: true }).click();
  const question = page.locator("#tram-question h2");
  const played = [];
  for (let index = 0; index < tramTasks.length; index += 1) {
    const text = await question.innerText();
    const task = tramTasks.find((candidate) => candidate.question === text);
    assert(task && !played.includes(task.id), text);
    await page.waitForFunction(({ index, path }) => window.recordedQuestions[index] === path, {
      index, path: `/tram/audio/${task.id}-leda.mp3`,
    });
    played.push(task.id);
    const answer = task.legs.map(({ line, stops, destination }) =>
      `Tram ${line}: ${stops} ${stops === 1 ? "halte" : "haltes"} naar ${destination}.`).join(" ");
    await page.getByLabel("Antwoord in het Nederlands").fill(answer);
    await page.getByRole("button", { name: "Controleer antwoord" }).click();
    await page.locator(".tram-success").waitFor();
    const last = index === tramTasks.length - 1;
    await page.getByRole("button", { name: last ? "Opnieuw spelen" : "Volgende vraag" }).click();
    await page.waitForFunction((previous) =>
      document.querySelector("#tram-question h2")?.textContent !== previous, text);
  }
  assert.equal(liveRequests, 0);
  report.shuffledRecordings = played;
};
