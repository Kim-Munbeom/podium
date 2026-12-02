import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const svgPath = path.join(repoRoot, "store", "icon.svg");
const iconDir = path.join(repoRoot, "src", "icons");

// The store icon must keep 16px of transparent padding around a 96x96 drawing; toolbar sizes use the whole canvas to stay legible.
const PADDING_BY_SIZE = { 16: 0, 32: 0, 48: 0, 128: 16 };

const pageFor = (svgDataUrl, size, padding) => `<!doctype html>
<html><body style="margin:0">
<img src="${svgDataUrl}" style="position:absolute;left:${padding}px;top:${padding}px;width:${size - 2 * padding}px;height:${size - 2 * padding}px">
</body></html>`;

const renderIcon = async (page, svgDataUrl, size) => {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(pageFor(svgDataUrl, size, PADDING_BY_SIZE[size]));
  await page.$eval("img", (image) => image.decode());
  return page.screenshot({ type: "png", omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
};

const svgDataUrl = `data:image/svg+xml;base64,${(await readFile(svgPath)).toString("base64")}`;
const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const size of Object.keys(PADDING_BY_SIZE).map(Number)) {
    const target = path.join(iconDir, `icon-${size}.png`);
    await writeFile(target, await renderIcon(page, svgDataUrl, size));
    console.log(`icon: ${path.relative(repoRoot, target)} (${size}x${size})`);
  }
} finally {
  await browser.close();
}
