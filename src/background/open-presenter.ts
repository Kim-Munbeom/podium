import { isOpenPresenterMessage } from "../shared/messages.ts";
import type { OpenPresenterResponse } from "../shared/messages.ts";

const PRESENTER_PAGE = "presenter/presenter.html";
const WINDOW_WIDTH = 960;
const WINDOW_HEIGHT = 720;

const presenterUrl = (tabId: number) => chrome.runtime.getURL(`${PRESENTER_PAGE}?tab=${tabId}`);

// Holds no state: the window learns its tab from the URL, so an idle worker restart loses nothing (design D4).
export const onOpenPresenterMessage = (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response: OpenPresenterResponse) => void,
) => {
  if (!isOpenPresenterMessage(message)) return false;
  const tabId = sender.tab?.id;
  if (typeof tabId !== "number" || tabId < 0) {
    sendResponse({ ok: false, reason: "no-tab" });
    return false;
  }
  chrome.windows.create({ url: presenterUrl(tabId), type: "popup", width: WINDOW_WIDTH, height: WINDOW_HEIGHT, focused: true }).then(
    () => sendResponse({ ok: true }),
    () => sendResponse({ ok: false, reason: "create-failed" }),
  );
  return true;
};
