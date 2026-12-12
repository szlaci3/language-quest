const assert = require("node:assert/strict");

module.exports = async ({ page, report }) => {
  await page.route("https://www.youtube-nocookie.com/embed/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Test video fixture</title>" }));
  await page.route("https://www.youtube.com/iframe_api", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `
      window.rideTime = 0;
      window.YT = { Player: class {
        constructor(frame, { events }) {
          window.rideFrame = frame;
          window.rideEvents = events;
          queueMicrotask(() => {
            events.onReady({ target: this });
            events.onAutoplayBlocked();
          });
        }
        getCurrentTime() { return window.rideTime; }
        destroy() {}
      } };
      window.onYouTubeIframeAPIReady();
    `,
  }));
  await page.addInitScript(() => {
    class Recognition {
      start() { window.recognition = this; }
      stop() { this.onend?.(); }
      abort() { this.onend?.(); }
    }
    window.SpeechRecognition = Recognition;
  });
  await page.reload();
  await page.getByRole("link", { name: "Start challenge: Tram Driver" }).click();

  const { stops, cueAt, checkAnnouncement, videoId } = await import("../src/tram-driver/route.ts");
  assert.equal(stops.length, 33);
  for (const [index, stop] of stops.entries()) {
    assert.equal(cueAt(stop.time).stop, stop.stop);
    assert.equal(cueAt(stop.time).phase, "arrival");
    if (index > 0) {
      assert.equal(cueAt(stop.time - 0.1).phase, "approach");
      assert.equal(cueAt(stop.time - 0.1).stop, stop.stop);
    }
  }

  const board = page.locator(".driver-board");
  const frame = page.locator(".driver-cab iframe");
  const start = page.getByRole("button", { name: "Start microfoon" });
  const stop = page.getByRole("button", { name: "Stop opname" });
  const feedback = page.locator(".driver-feedback");
  await page.getByText(/Druk op Afspelen/).waitFor();
  const url = new URL(await frame.getAttribute("src"));
  assert.equal(url.pathname, `/embed/${videoId}`);
  assert.equal(url.searchParams.get("autoplay"), "1");
  assert.equal(url.searchParams.get("enablejsapi"), "1");
  for (const param of ["start", "end", "mute"]) assert(!url.searchParams.has(param));

  const seek = (seconds) => page.evaluate((time) => { window.rideTime = time; }, seconds);
  await board.getByText("Statenkwartier", { exact: true }).waitFor();
  await page.evaluate(() => window.rideEvents.onStateChange({ data: 1 }));
  await seek(59);
  await board.getByText("Frederik Hendriklaan", { exact: true }).waitFor();
  await board.getByText("Volgende halte", { exact: true }).waitFor();
  assert.equal(await board.locator(".door-active").getAttribute("aria-label"), "Deuren gaan open: rechts");

  await start.click();
  assert.equal(await page.evaluate(() => window.recognition.lang), "nl-NL");
  await seek(61);
  await board.getByText("Aangekomen bij", { exact: true }).waitFor();

  async function speech(words, isFinal) {
    await page.evaluate(({ words, isFinal }) => {
      const result = Object.assign([{ transcript: words }], { isFinal });
      window.recognition.onresult({ results: [result] });
    }, { words, isFinal });
  }

  await speech("Lijn 17 richting Dorpskade", false);
  assert.equal(await feedback.count(), 0);
  await speech("Lijn zeventien richting Dorpskade. De volgende halte is Frederik Hendriklaan. De deuren openen rechts.", true);
  await stop.click();
  await feedback.getByText(/4\/4 goed/).waitFor();

  await seek(352);
  await board.getByText("Obrechtstraat", { exact: true }).waitFor();
  await board.getByText("Deurkant onbekend").waitFor();
  assert.equal(checkAnnouncement(cueAt(352), "").length, 3);
  assert.equal(await feedback.getByText("Frederik Hendriklaan").count(), 1);
  await start.click();
  await speech("Lijn zeventien richting Dorpskade, aangekomen bij Obrechtstraat.", true);
  await page.evaluate(() => window.recognition.onend());
  await feedback.getByText(/3\/3 goed/).waitFor();

  await seek(3400);
  await board.getByText("Dorpskade", { exact: true }).last().waitFor();
  assert(await frame.evaluate((element) => element === window.rideFrame));
  await seek(144);
  await board.getByText("Kunstmuseum", { exact: true }).waitFor();
  assert.equal(await board.locator(".door-active").getAttribute("aria-label"), "Deuren gaan open: links");

  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await start.click();
  await page.evaluate(() => {
    window.recognition.onerror({ error: "not-allowed" });
    window.recognition.onend();
  });
  await page.getByText(/Spraakherkenning is niet beschikbaar/).waitFor();
  await page.getByLabel("Jouw omroep").fill("Lijn 18 richting Dorpskade, rechts");
  await page.getByRole("button", { name: "Controleer omroep" }).click();
  await feedback.getByText("Lijn nog even controleren.").waitFor();
  await feedback.getByText("Deurkant nog even controleren.").waitFor();
  report.stops = stops.length;
  report.video = "One unmuted full-ride iframe with a simulated YouTube playback clock";
  report.microphone = "Simulated interim and final speech, crossing a time cue, and permission denial";
};
