import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const svgPath = path.join(repoRoot, "store", "icon.svg");
const targetPath = path.join(repoRoot, "store", "promo-tile-440x280.png");

const TILE_WIDTH = 440;
const TILE_HEIGHT = 280;

// A fully opaque page keeps the screenshot free of an alpha channel, which the store rejects for promo tiles.
const pageFor = (svgDataUrl) => `<!doctype html>
<html><body style="margin:0;width:${TILE_WIDTH}px;height:${TILE_HEIGHT}px;display:flex;align-items:center;gap:28px;padding:0 40px;box-sizing:border-box;
  background:linear-gradient(135deg,#eef4ff,#f3eeff);font-family:-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif">
<img src="${svgDataUrl}" style="width:120px;height:120px;flex:none;filter:drop-shadow(0 6px 12px rgba(78,147,248,.3))">
<div>
  <div style="font-size:46px;font-weight:700;color:#1e293b;letter-spacing:-1px">Podium</div>
  <div style="margin-top:10px;font-size:18px;line-height:1.5;color:#475569">HTML 슬라이드 발표<br>PDF 뷰어</div>
</div>
</body></html>`;

const svgDataUrl = `data:image/svg+xml;base64,${(await readFile(svgPath)).toString("base64")}`;
const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: TILE_WIDTH, height: TILE_HEIGHT, deviceScaleFactor: 1 });
  await page.setContent(pageFor(svgDataUrl));
  await page.$eval("img", (image) => image.decode());
  await writeFile(targetPath, await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: TILE_WIDTH, height: TILE_HEIGHT } }));
  console.log(`promo tile: ${path.relative(repoRoot, targetPath)} (${TILE_WIDTH}x${TILE_HEIGHT})`);
} finally {
  await browser.close();
}
