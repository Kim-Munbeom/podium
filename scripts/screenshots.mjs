import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { STRINGS as PRESENTER_STRINGS } from "../src/presenter/strings.ts";
import { activate, injectAndSend, launchBrowser, makeTempDir, outDir, removeTempDir, repoRoot } from "../tests/e2e/helpers/index.ts";

const screenshotDir = path.join(repoRoot, "store", "screenshots");
const demoDeckUrl = pathToFileURL(path.join(repoRoot, "examples", "demo-deck.html")).href;

const SCREEN = { width: 1280, height: 800, deviceScaleFactor: 1 };
// Light scheme and reduced motion make every run render the same colors and skip slide transition animations.
const MEDIA_FEATURES = [
  { name: "prefers-color-scheme", value: "light" },
  { name: "prefers-reduced-motion", value: "reduce" },
];
const WAIT_TIMEOUT_MS = 10_000;
const POPUP_SCALE = 2;
const POPUP_BACKGROUND = "#e0e7ff";
const FEATURE_SLIDE = 3;
const FEATURE_STEPS = 3;
const VIEWER_PAGE = 7;

const PAGES = {
  onboarding: "onboarding/onboarding.html",
  popup: "popup/popup.html",
  presenter: "presenter/presenter.html",
  viewer: "viewer/viewer.html",
};

const prepare = async (page) => {
  await page.setViewport(SCREEN);
  await page.emulateMediaFeatures(MEDIA_FEATURES);
};

const save = async (name, bytes) => {
  await writeFile(path.join(screenshotDir, name), bytes);
  console.log(`screenshot: store/screenshots/${name}`);
};

const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => undefined));

const extensionPage = async (session, pagePath) => {
  const prefix = `chrome-extension://${session.extensionId}/${pagePath}`;
  const target = await session.browser.waitForTarget((candidate) => candidate.url().startsWith(prefix), { timeout: WAIT_TIMEOUT_MS });
  return target.asPage();
};

const clearScreenshots = async () => {
  await mkdir(screenshotDir, { recursive: true });
  for (const name of await readdir(screenshotDir)) {
    if (name.endsWith(".png")) await rm(path.join(screenshotDir, name));
  }
};

const captureOnboarding = async (session) => {
  const page = await extensionPage(session, PAGES.onboarding);
  await prepare(page);
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => (document.getElementById("file-access-status")?.textContent ?? "") !== "", { timeout: WAIT_TIMEOUT_MS });
  await settle(page);
  await save("05-onboarding.png", await page.screenshot({ type: "png" }));
  await page.close();
};

// The PDF comes from Podium's own print preparation, the same path the print E2E uses in place of the dialog.
const exportDemoPdf = async (session, tempDir) => {
  const page = await session.browser.newPage();
  await page.goto(demoDeckUrl, { waitUntil: "load" });
  const tabId = await activate(page, session.extension);
  const printFiles = ["content/print/print.js"];
  const prepared = await injectAndSend(session.worker, tabId, printFiles, { type: "podium/print", action: "prepare" });
  if (prepared?.ok !== true) throw new Error(`인쇄 준비가 거절되었다: ${JSON.stringify(prepared)}`);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  await injectAndSend(session.worker, tabId, printFiles, { type: "podium/print", action: "cleanup" });
  await page.close();
  const pdfPath = path.join(tempDir, "demo-deck.pdf");
  await writeFile(pdfPath, pdf);
  return pdfPath;
};

const capturePopup = async (session, deck) => {
  await deck.bringToFront();
  await deck.triggerExtensionAction(session.extension);
  const popup = await extensionPage(session, PAGES.popup);
  await popup.emulateMediaFeatures(MEDIA_FEATURES);
  await popup.waitForFunction(() => document.readyState === "complete", { timeout: WAIT_TIMEOUT_MS });
  await settle(popup);
  const box = await popup.$eval("body", (body) => {
    const { width, height } = body.getBoundingClientRect();
    return { width, height };
  });
  const clip = { x: 0, y: 0, width: box.width, height: box.height, scale: POPUP_SCALE };
  const popupImage = { bytes: Buffer.from(await popup.screenshot({ type: "png", clip })), ...box };
  return { popup, popupImage };
};

// A popup is far smaller than a store screenshot, so its real capture is centered on a plain background.
// The size is set in CSS pixels because the capture also carries the host display's pixel ratio.
const composePopup = async (session, popupImage) => {
  const page = await session.browser.newPage();
  await page.setViewport(SCREEN);
  const width = popupImage.width * POPUP_SCALE;
  const height = popupImage.height * POPUP_SCALE;
  await page.setContent(
    `<body style="margin:0;height:100vh;display:grid;place-items:center;background:${POPUP_BACKGROUND}">` +
      `<img style="width:${width}px;height:${height}px" src="data:image/png;base64,${popupImage.bytes.toString("base64")}"></body>`,
  );
  await page.$eval("img", (image) => image.decode());
  await save("03-popup.png", await page.screenshot({ type: "png" }));
  await page.close();
};

const findNode = (node, matches) => {
  if (matches(node)) return node;
  for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) {
    const found = findNode(child, matches);
    if (found) return found;
  }
  return undefined;
};

const hasAttribute = (node, name) => (node.attributes ?? []).some((value, index) => index % 2 === 0 && value === name);

const attributeValue = (node, name) => {
  const attributes = node.attributes ?? [];
  const index = attributes.findIndex((value, position) => position % 2 === 0 && value === name);
  return index === -1 ? undefined : attributes[index + 1];
};

// The HUD lives in a closed shadow root and fades after two idle seconds; CDP pierce reads its idle flag.
const isHudAwake = async (page) => {
  const client = await page.createCDPSession();
  try {
    const { root } = await client.send("DOM.getDocument", { depth: -1, pierce: true });
    const panel = findNode(root, (node) => attributeValue(node, "data-role") === "panel");
    return panel !== undefined && !hasAttribute(panel, "data-idle");
  } finally {
    await client.detach();
  }
};

const capturePresentation = async (deck) => {
  await deck.waitForFunction(() => document.documentElement.hasAttribute("data-podium-active"), { timeout: WAIT_TIMEOUT_MS });
  for (let step = 0; step < FEATURE_STEPS; step += 1) await deck.keyboard.press("ArrowRight");
  await deck.waitForFunction(
    (slideNumber) => {
      const current = document.querySelector("[data-podium-current]");
      return location.hash === `#${slideNumber}` && current !== null && current.querySelector("[data-podium-pending]") === null;
    },
    { timeout: WAIT_TIMEOUT_MS },
    FEATURE_SLIDE,
  );
  await settle(deck);
  if (!(await isHudAwake(deck))) throw new Error("캡처 전에 HUD가 숨겨졌다");
  const image = await deck.screenshot({ type: "png" });
  if (!(await isHudAwake(deck))) throw new Error("캡처 도중 HUD가 숨겨졌다");
  await save("01-present.png", image);
};

const capturePresenter = async (session, deck) => {
  await deck.keyboard.press("KeyP");
  const presenter = await extensionPage(session, PAGES.presenter);
  await prepare(presenter);
  await presenter.waitForFunction(
    (slideNumber, stepsText) =>
      document.getElementById("console")?.checkVisibility() === true &&
      (document.getElementById("position")?.textContent ?? "").startsWith(`${slideNumber} / `) &&
      document.getElementById("step-progress")?.textContent === stepsText,
    { timeout: WAIT_TIMEOUT_MS },
    FEATURE_SLIDE,
    PRESENTER_STRINGS.steps(FEATURE_STEPS, FEATURE_STEPS),
  );
  await settle(presenter);
  await save("02-presenter.png", await presenter.screenshot({ type: "png" }));
  await presenter.close();
};

const captureViewer = async (session, pdfPath) => {
  const page = await session.browser.newPage();
  await prepare(page);
  await page.goto(`chrome-extension://${session.extensionId}/${PAGES.viewer}`, { waitUntil: "load" });
  const input = await page.$("#file-input");
  await input.uploadFile(pdfPath);
  const waitRendered = (pageNumber) =>
    page.waitForFunction(
      (expected) => document.getElementById("stage")?.dataset.renderedPage === String(expected),
      { timeout: WAIT_TIMEOUT_MS },
      pageNumber,
    );
  await waitRendered(1);
  for (let pageNumber = 2; pageNumber <= VIEWER_PAGE; pageNumber += 1) {
    await page.keyboard.press("ArrowRight");
    await waitRendered(pageNumber);
  }
  await settle(page);
  await save("04-viewer.png", await page.screenshot({ type: "png" }));
  await page.close();
};

await clearScreenshots();
const tempDir = await makeTempDir();
const session = await launchBrowser({ extensionPath: outDir() });
try {
  await captureOnboarding(session);
  const pdfPath = await exportDemoPdf(session, tempDir);

  const deck = await session.browser.newPage();
  await prepare(deck);
  await deck.goto(`${demoDeckUrl}#${FEATURE_SLIDE}`, { waitUntil: "load" });
  const { popup, popupImage } = await capturePopup(session, deck);
  await popup.click("#present");
  await capturePresentation(deck);
  await capturePresenter(session, deck);
  await deck.keyboard.press("Escape");
  await deck.close();

  // Composing opens a new tab, which would close the popup, so it waits until the popup has been used.
  await composePopup(session, popupImage);
  await captureViewer(session, pdfPath);
} finally {
  await session.browser.close();
  await removeTempDir(tempDir);
}
