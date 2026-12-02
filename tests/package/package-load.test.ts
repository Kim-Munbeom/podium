import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "puppeteer";
import { launchBrowser, makeTempDir, removeTempDir, repoRoot } from "../e2e/helpers/index.ts";
import type { ExtensionSession } from "../e2e/helpers/index.ts";

const TEST_TIMEOUT_MS = 120_000;
const WAIT_TIMEOUT_MS = 10_000;
const DECK_PATH = path.join(repoRoot, "tests", "fixtures", "decks", "minimal.html");
const FIRST_SLIDE_ID = "m1";

const { version } = JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const zipPath = path.join(repoRoot, "release", `podium-${version}.zip`);

const startFromPopup = async (session: ExtensionSession, deck: Page) => {
  const manifest = JSON.parse(readFileSync(path.join(session.extension.path, "manifest.json"), "utf8"));
  const popupUrl = `chrome-extension://${session.extensionId}/${manifest.action.default_popup}`;
  await deck.bringToFront();
  await deck.triggerExtensionAction(session.extension);
  const target = await session.browser.waitForTarget((candidate) => candidate.url() === popupUrl, { timeout: WAIT_TIMEOUT_MS });
  const popup = await target.asPage();
  await popup.waitForSelector("#present", { timeout: WAIT_TIMEOUT_MS });
  await popup.click("#present");
  await deck.waitForFunction(() => document.documentElement.hasAttribute("data-podium-active"), { timeout: WAIT_TIMEOUT_MS });
};

test("ZIP을 푼 폴더를 설치하면 오류 없이 뜨고 팝업으로 발표를 시작한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  assert.ok(existsSync(zipPath), `${zipPath}가 없다. npm run package를 먼저 실행한다`);
  const extensionDir = await makeTempDir();
  let session: ExtensionSession | undefined;
  try {
    execFileSync("unzip", ["-q", zipPath, "-d", extensionDir]);
    session = await launchBrowser({ extensionPath: extensionDir });
    assert.equal(realpathSync(session.extension.path), realpathSync(extensionDir), "ZIP을 푼 폴더가 아닌 확장이 설치되었다");
    assert.equal(session.extension.version, version);

    const deck = await session.browser.newPage();
    const pageErrors: string[] = [];
    deck.on("pageerror", (error) => pageErrors.push(String(error)));
    await deck.goto(pathToFileURL(DECK_PATH).href, { waitUntil: "load" });
    await startFromPopup(session, deck);
    assert.equal(await deck.evaluate(() => document.querySelector("[data-podium-current]")?.id), FIRST_SLIDE_ID);

    await deck.keyboard.press("Escape");
    await deck.waitForFunction(() => !document.documentElement.hasAttribute("data-podium-active"), { timeout: WAIT_TIMEOUT_MS });
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(session.workerErrors, [], "서비스 워커 오류가 없어야 한다");
  } finally {
    await session?.browser.close();
    await removeTempDir(extensionDir);
  }
});
