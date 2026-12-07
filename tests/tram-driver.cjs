const assert = require("node:assert/strict");

module.exports = async ({ page, report }) => {
  await page.route("https://www.youtube-nocookie.com/embed/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Test video fixture</title>" }));
  await page.addInitScript(() => {
    class Recognition {
      start() {
        window.recognition = this;
      }
      stop() { this.onend?.(); }
      abort() { this.onend?.(); }
    }
    window.SpeechRecognition = Recognition;
  });
  await page.reload();
  await page.getByRole("link", { name: "Start challenge: Tram Driver" }).click();

  const { checkpoints, checkAnnouncement, videoId } = await import("../src/tram-driver/route.ts");
  const board = page.getByRole("region", { name: "Uitzicht en bestuurdersbord" });
  const start = page.getByRole("button", { name: "Start microfoon" });
  const stop = page.getByRole("button", { name: "Stop opname" });
  const check = page.getByRole("button", { name: "Controleer omroep" });
  const exercise = page.getByRole("region", { name: "Neem de omroep over" });

  const first = checkpoints[0];
  const missing = checkAnnouncement(first, "Lijn 18 richting Dorpskade, volgende halte Frederik Hendriklaan, links.");
  assert.deepEqual(missing.map(({ correct }) => correct), [false, true, true, false]);

  for (const [index, checkpoint] of checkpoints.entries()) {
    await board.getByText(checkpoint.stop, { exact: true }).waitFor();
    assert.equal(await board.locator(".door-active").getAttribute("aria-label"), `Deuren gaan open: ${checkpoint.side}`);
    const url = new URL(await board.locator("iframe").getAttribute("src"));
    assert.equal(url.pathname, `/embed/${videoId}`);
    assert.equal(url.searchParams.get("start"), String(checkpoint.start));
    assert.equal(url.searchParams.get("end"), String(checkpoint.end));
    assert.equal(url.searchParams.get("autoplay"), "1");

    if (index === 0) {
      await page.getByText("Hulpvragen", { exact: true }).click();
      await exercise.getByText("Wat is de volgende halte?", { exact: true }).waitFor();
    }
    await start.click();
    await page.getByText("Microfoon luistert…").waitFor();
    assert.equal(await page.evaluate(() => window.recognition.lang), "nl-NL");
    const phrase = checkpoint.phase === "arrival" ? "We zijn aangekomen bij" : "De volgende halte is";
    const text = `Lijn zeventien richting Dorpskade. ${phrase} ${checkpoint.stop}. De deuren openen ${checkpoint.side}.`;
    await page.evaluate((result) => window.recognition.onresult({ results: [[{ transcript: result }]] }), text);
    await stop.click();
    await check.click();
    await page.getByText("Alle vier de gegevens kloppen.").waitFor();
    await page.getByRole("button", { name: index === checkpoints.length - 1 ? "Opnieuw oefenen" : "Volgend fragment" }).click();
  }
  await board.getByText(first.stop, { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  await start.click();
  await page.evaluate(() => {
    window.recognition.onerror({ error: "not-allowed" });
    window.recognition.onend();
  });
  await page.getByText(/Spraakherkenning is niet beschikbaar/).waitFor();
  await page.getByLabel("Jouw omroep").fill("Lijn 18 richting Dorpskade, links");
  await check.click();
  await page.getByText("Lijn nog even controleren.").waitFor();
  await page.getByText("Deurkant nog even controleren.").waitFor();
  report.checkpoints = checkpoints.map(({ stop }) => stop);
  report.video = "Embedded clip parameters checked with a local iframe fixture";
  report.microphone = "Browser recognition events simulated, including permission denial";
};
