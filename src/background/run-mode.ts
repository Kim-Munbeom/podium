import { MESSAGE_TYPE, isRunMessage } from "../shared/messages.ts";
import type {
  PresentAction,
  PresentResponse,
  PrintFailureReason,
  PrintResponse,
  RunFailureReason,
  RunMode,
  RunResponse,
} from "../shared/messages.ts";
import { classifyInjectionFailure } from "./inject-failure.ts";

const PRESENT_SCRIPT = "content/present/present.js";
const PRINT_SCRIPT = "content/print/print.js";
const VIEWER_PAGE = "viewer/viewer.html";
const TOP_FRAME = { frameId: 0 };

// The worker stops any live presentation before printing, so a page still marked as presenting belongs to a script
// orphaned by an extension reload; only a page reload clears it, which is what context-invalid tells the user.
const PRINT_FAILURE_REASONS: Record<PrintFailureReason, RunFailureReason> = {
  "no-slides": "no-slides",
  "all-skipped": "all-skipped",
  "presentation-active": "context-invalid",
};

const fail = async (reason: RunFailureReason): Promise<RunResponse> => ({
  ok: false,
  reason,
  fileAccess: await chrome.extension.isAllowedFileSchemeAccess(),
});

const failFromError = async (error: unknown): Promise<RunResponse> =>
  classifyInjectionFailure({
    message: error instanceof Error ? error.message : String(error),
    fileAccess: await chrome.extension.isAllowedFileSchemeAccess(),
  });

const injectAndSend = async (tabId: number, file: string, message: unknown): Promise<unknown> => {
  await chrome.scripting.executeScript({ target: { tabId }, files: [file] });
  return chrome.tabs.sendMessage(tabId, message, TOP_FRAME);
};

export const runPresentation = async (tabId: number, action: PresentAction): Promise<RunResponse> => {
  let reply: PresentResponse | undefined;
  try {
    reply = (await injectAndSend(tabId, PRESENT_SCRIPT, { type: MESSAGE_TYPE.present, action })) as PresentResponse | undefined;
  } catch (error) {
    return failFromError(error);
  }
  if (!reply) return fail("unknown");
  if (!reply.ok) return fail(reply.reason);
  return { ok: true, warnings: reply.warnings };
};

// Without an injected presentation script nothing listens, so the refusal is expected and safe to ignore.
const stopPresentation = (tabId: number) =>
  chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPE.present, action: "stop" }, TOP_FRAME).catch(() => undefined);

export const runPrint = async (tabId: number): Promise<RunResponse> => {
  await stopPresentation(tabId);
  let reply: PrintResponse | undefined;
  try {
    reply = (await injectAndSend(tabId, PRINT_SCRIPT, { type: MESSAGE_TYPE.print, action: "start" })) as PrintResponse | undefined;
  } catch (error) {
    return failFromError(error);
  }
  if (!reply) return fail("unknown");
  if (!reply.ok) return fail(PRINT_FAILURE_REASONS[reply.reason]);
  return { ok: true, warnings: reply.warnings };
};

export const openViewer = async (): Promise<RunResponse> => {
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL(VIEWER_PAGE) });
  } catch {
    return fail("unknown");
  }
  return { ok: true, warnings: [] };
};

const RUNNERS: Record<RunMode, (tabId: number) => Promise<RunResponse>> = {
  present: (tabId) => runPresentation(tabId, "start"),
  print: runPrint,
  viewer: () => openViewer(),
};

export const onRunMessage = (message: unknown, _sender: chrome.runtime.MessageSender, sendResponse: (response: RunResponse) => void) => {
  if (!isRunMessage(message)) return false;
  RUNNERS[message.mode](message.tabId).then(sendResponse);
  return true;
};
