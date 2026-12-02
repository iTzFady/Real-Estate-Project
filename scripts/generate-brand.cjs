// Export native PNG assets from the committed vector mark, using the browser renderer.
const { chromium } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");
async function main() {
  const directory = path.resolve(__dirname, "../apps/mobile/assets/brand");
  const icon = await fs.readFile(path.join(directory, "icon.svg"), "utf8");
  const mark = await fs.readFile(path.join(directory, "mark.svg"), "utf8");
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 1024, height: 1024 },
      deviceScaleFactor: 1,
    });
    for (const [name, svg, size] of [
      ["icon.png", icon, 1024],
      ["foreground.png", mark, 1024],
      ["monochrome.png", mark.replace("#4FA6FF", "#FFFFFF"), 1024],
      ["splash.png", mark.replace("#FFFFFF", "#172D46").replace("#4FA6FF", "#1565D8"), 1024],
      ["favicon.png", icon, 64],
    ]) {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
      );
      await page.screenshot({ path: path.join(directory, name), omitBackground: true });
    }
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
