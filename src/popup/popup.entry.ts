import { MESSAGE_TYPE, RUN_MODES, isRunResponse } from "../shared/messages.ts";
import type { RunFailure, RunFailureReason, RunMode, RunResponse, RuntimeWarning } from "../shared/messages.ts";
import { STRINGS } from "./strings.ts";
import type { StringKey } from "./strings.ts";

const byId = <T extends HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`popup.html에 #${id}가 없다`);
  return element as T;
};

const modeButtons = RUN_MODES.map((mode) => byId<HTMLButtonElement>(mode));
const notice = byId("notice");
const noticeMessage = byId("notice-message");
const openSettingsButton = byId<HTMLButtonElement>("open-settings");
const settingsNote = byId("settings-note");
const warnings = byId("warnings");
const warningList = byId("warning-list");

const FAILURE_MESSAGES: Record<Exclude<RunFailureReason, "denied">, StringKey> = {
  "no-slides": "noSlides",
  "all-skipped": "allSkipped",
  "context-invalid": "contextInvalid",
  unknown: "unknown",
};

const failureMessage = ({ reason, fileAccess }: RunFailure) => {
  if (reason !== "denied") return STRINGS[FAILURE_MESSAGES[reason]];
  return fileAccess ? STRINGS.deniedRestricted : STRINGS.deniedFileAccessOff;
};

const showFailure = (failure: RunFailure) => {
  // Only a file:// page with the toggle off can be fixed in the settings; restricted pages never can.
  const settingsHelp = failure.reason === "denied" && !failure.fileAccess;
  noticeMessage.textContent = failureMessage(failure);
  openSettingsButton.hidden = !settingsHelp;
  settingsNote.hidden = !settingsHelp;
  notice.hidden = false;
};

const showWarnings = (list: RuntimeWarning[]) => {
  warningList.replaceChildren(
    ...list.map(({ message }) => {
      const item = document.createElement("li");
      item.textContent = message;
      return item;
    }),
  );
  warnings.hidden = false;
};

const unknownFailure = async (): Promise<RunFailure> => ({
  ok: false,
  reason: "unknown",
  fileAccess: await chrome.extension.isAllowedFileSchemeAccess(),
});

const requestRun = async (mode: RunMode): Promise<RunResponse> => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return unknownFailure();
  try {
    const response: unknown = await chrome.runtime.sendMessage({ type: MESSAGE_TYPE.run, mode, tabId: tab.id });
    return isRunResponse(response) ? response : unknownFailure();
  } catch {
    return unknownFailure();
  }
};

const setBusy = (busy: boolean) => {
  for (const button of modeButtons) button.disabled = busy;
};

const run = async (mode: RunMode) => {
  setBusy(true);
  notice.hidden = true;
  warnings.hidden = true;
  const response = await requestRun(mode);
  setBusy(false);
  if (!response.ok) {
    showFailure(response);
    return;
  }
  // Warnings do not stop the run, but closing would hide them, so the popup stays until the user dismisses it.
  if (response.warnings.length > 0) {
    showWarnings(response.warnings);
    return;
  }
  window.close();
};

const openExtensionSettings = () => {
  void chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
};

const applyStrings = () => {
  document.title = STRINGS.documentTitle;
  for (const element of document.querySelectorAll<HTMLElement>("[data-string]")) {
    element.textContent = STRINGS[element.dataset.string as StringKey];
  }
};

applyStrings();
for (const button of modeButtons) {
  const mode = RUN_MODES.find((candidate) => candidate === button.dataset.mode);
  if (mode) button.addEventListener("click", () => void run(mode));
}
openSettingsButton.addEventListener("click", openExtensionSettings);
