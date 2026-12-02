import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer";
import type { Browser, Extension, Page, WebWorker } from "puppeteer";
import { outDir } from "./paths.ts";

const SERVICE_WORKER_TIMEOUT_MS = 10_000;
const POPUP_TIMEOUT_MS = 5_000;

export interface ExtensionSession {
  browser: Browser;
  extension: Extension;
  extensionId: string;
  worker: WebWorker;
  workerErrors: string[];
}

export const waitForServiceWorker = async (browser: Browser, extensionId: string) => {
  const target = await browser.waitForTarget(
    (candidate) => candidate.type() === "service_worker" && candidate.url().startsWith(`chrome-extension://${extensionId}/`),
    { timeout: SERVICE_WORKER_TIMEOUT_MS },
  );
  const worker = await target.worker();
  if (!worker) throw new Error(`서비스 워커에 연결하지 못했다: ${target.url()}`);
  return worker;
};

export const collectWorkerErrors = (worker: WebWorker) => {
  const errors: string[] = [];
  worker.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  worker.on("exception", (exception) => errors.push(exception.text()));
  return errors;
};

// Puppeteer 25.18.1 does not register extensions passed as enableExtensions: [path] (platform spike, L6).
export const launchBrowser = async ({ extensionPath = outDir() } = {}): Promise<ExtensionSession> => {
  const browser = await puppeteer.launch({ headless: false, enableExtensions: true });
  try {
    const extensionId = await browser.installExtension(extensionPath);
    const worker = await waitForServiceWorker(browser, extensionId);
    const workerErrors = collectWorkerErrors(worker);
    const extension = (await browser.extensions()).get(extensionId);
    if (!extension) throw new Error(`설치한 확장을 찾지 못했다: ${extensionId}`);
    return { browser, extension, extensionId, worker, workerErrors };
  } catch (error) {
    await browser.close();
    throw error;
  }
};

export const openPage = async (browser: Browser, url: string) => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.bringToFront();
  return page;
};

const readPopupPath = async (extension: Extension): Promise<string | undefined> => {
  const manifest = JSON.parse(await readFile(path.join(extension.path, "manifest.json"), "utf8"));
  return manifest.action?.default_popup;
};

const closePopup = async (browser: Browser, extension: Extension, popupPath: string) => {
  const popupUrl = `chrome-extension://${extension.id}/${popupPath}`;
  const target = await browser.waitForTarget((candidate) => candidate.url() === popupUrl, { timeout: POPUP_TIMEOUT_MS });
  const popup = await target.asPage();
  await popup.close();
};

const activeTabIdOf = async (extension: Extension, page: Page): Promise<number> => {
  const [worker] = await extension.workers();
  if (!worker) throw new Error("activeTab 확인용 서비스 워커가 없다");
  // Searching every window keeps an extension window (e.g. the presenter popup) from being mistaken for the target.
  const activeTabs = await worker.evaluate(async () =>
    (await chrome.tabs.query({ active: true })).map((activeTab) => ({ id: activeTab.id, url: activeTab.url })),
  );
  const matches = activeTabs.filter((tab) => typeof tab.id === "number" && tab.url === page.url());
  if (matches.length !== 1) {
    throw new Error(`activeTab이 대상 페이지에 부여되지 않았다: ${JSON.stringify(activeTabs)} != ${page.url()}`);
  }
  return matches[0]!.id!;
};

// Returns the activated tab id. The tab URL is readable only after activeTab is granted, which doubles as the check.
export const activate = async (page: Page, extension: Extension): Promise<number> => {
  await page.bringToFront();
  await page.triggerExtensionAction(extension);
  const popupPath = await readPopupPath(extension);
  if (popupPath) await closePopup(page.browser(), extension, popupPath);
  return activeTabIdOf(extension, page);
};

export const injectAndSend = (worker: WebWorker, tabId: number, files: string[], message: unknown) =>
  worker.evaluate(
    async (targetTabId: number, scriptFiles: string[], payload: unknown) => {
      await chrome.scripting.executeScript({ target: { tabId: targetTabId }, files: scriptFiles });
      return chrome.tabs.sendMessage(targetTabId, payload, { frameId: 0 });
    },
    tabId,
    files,
    message,
  );
