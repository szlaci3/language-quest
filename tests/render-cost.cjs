module.exports = async ({ page, report }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await page.waitForFunction(
    () => document.querySelector("canvas")?.dataset.pose,
  );
  await page.keyboard.down("ArrowRight");
  report.sample = await page.evaluate(async () => {
    const frames = [];
    let previous = await new Promise(requestAnimationFrame);
    for (let i = 0; i < 32; i++) {
      const t = await new Promise(requestAnimationFrame);
      frames.push(t - previous);
      previous = t;
    }
    frames.sort((a, b) => a - b);
    return {
      medianMs: frames[16],
      p90Ms: frames[28],
      ...JSON.parse(document.querySelector("canvas").dataset.pose),
    };
  });
  await page.keyboard.up("ArrowRight");
};
