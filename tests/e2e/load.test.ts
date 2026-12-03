import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { activate, launchBrowser, makeTempDir, openPage, removeTempDir } from "./helpers/index.ts";
import type { ExtensionSession } from "./helpers/index.ts";

const FIXTURE_TITLE = "podium load fixture";

const injectTitleProbe = (session: ExtensionSession, tabId: number) =>
  session.worker.evaluate(async (targetTabId: number) => {
    try {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: targetTabId },
        func: () => document.title,
      });
      return { ok: true, title: injection?.result };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }, tabId);

test("출력을 설치하면 서비스 워커가 뜨고, activeTab으로 file:// 페이지에 주입할 수 있다", { timeout: 120_000 }, async () => {
  const tempDir = await makeTempDir();
  let session: ExtensionSession | undefined;
  try {
    session = await launchBrowser();
    assert.equal(session.extension.name, "Podium: HTML 슬라이드 발표 · PDF 뷰어");
    assert.match(session.worker.url(), /\/background\/service-worker\.js$/);

    const pagePath = path.join(tempDir, "page.html");
    await writeFile(pagePath, `<!doctype html><html><head><title>${FIXTURE_TITLE}</title></head><body><h1>load</h1></body></html>`);
    const page = await openPage(session.browser, pathToFileURL(pagePath).href);
    const pageTabId = await session.worker.evaluate(
      async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id,
    );
    assert.equal(typeof pageTabId, "number");

    const beforeActivation = await injectTitleProbe(session, pageTabId);
    assert.equal(beforeActivation.ok, false, "액션 클릭 전에는 주입이 거부되어야 한다");

    const tabId = await activate(page, session.extension);
    assert.equal(tabId, pageTabId);
    const afterActivation = await injectTitleProbe(session, tabId);
    assert.deepEqual(afterActivation, { ok: true, title: FIXTURE_TITLE });

    assert.deepEqual(session.workerErrors, []);
  } finally {
    await session?.browser.close();
    await removeTempDir(tempDir);
  }
});
