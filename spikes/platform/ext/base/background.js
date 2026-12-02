// Spike fixture. onClicked only fires when the manifest has no default_popup.
globalThis.clickResult = null;

chrome.action.onClicked.addListener(async (tab) => {
  const result = { tabId: tab.id, fileAccess: null, inject: null, fullscreen: null };
  try {
    result.fileAccess = await chrome.extension.isAllowedFileSchemeAccess();
  } catch (error) {
    result.fileAccess = `error: ${error.message}`;
  }
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: async () => {
        const marker = document.title;
        let fullscreen;
        try {
          await document.documentElement.requestFullscreen();
          fullscreen = { ok: true, element: document.fullscreenElement?.tagName ?? null };
        } catch (error) {
          fullscreen = { ok: false, error: String(error) };
        }
        return { marker, url: location.href, fullscreen };
      },
    });
    result.inject = { ok: true, marker: injection.result.marker, url: injection.result.url };
    result.fullscreen = injection.result.fullscreen;
  } catch (error) {
    result.inject = { ok: false, error: String(error.message ?? error) };
  }
  globalThis.clickResult = result;
});
