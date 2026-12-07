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
        if (!this.src.endsWith("/tram/audio/rijksmuseum-charon.mp3")) return play.call(this);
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
};
