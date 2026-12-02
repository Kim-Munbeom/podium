import { STRINGS } from "./strings.ts";
import type { StringKey } from "./strings.ts";

const byId = <T extends HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`onboarding.html에 #${id}가 없다`);
  return element as T;
};

const fileAccessStatus = byId("file-access-status");
const openSettingsButton = byId<HTMLButtonElement>("open-settings");

const applyStrings = () => {
  document.title = STRINGS.documentTitle;
  for (const element of document.querySelectorAll<HTMLElement>("[data-string]")) {
    element.textContent = STRINGS[element.dataset.string as StringKey];
  }
};

// Changing the toggle reloads the extension and closes this tab, so the status read on load never goes stale.
const showFileAccess = async () => {
  const allowed = await chrome.extension.isAllowedFileSchemeAccess();
  fileAccessStatus.textContent = allowed ? STRINGS.fileAccessOn : STRINGS.fileAccessOff;
};

applyStrings();
void showFileAccess();
openSettingsButton.addEventListener("click", () => {
  void chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
});
