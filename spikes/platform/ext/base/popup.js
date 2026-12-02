// Spike fixture. Tries activeTab injection from a popup opened by the action.
window.popupResult = null;

(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({ marker: document.title, url: location.href }),
    });
    window.popupResult = { ok: true, ...injection.result };
  } catch (error) {
    window.popupResult = { ok: false, error: String(error.message ?? error) };
  }
})();
