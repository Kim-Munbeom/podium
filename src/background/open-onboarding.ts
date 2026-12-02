const ONBOARDING_PAGE = "onboarding/onboarding.html";

export const onInstalled = ({ reason }: chrome.runtime.InstalledDetails) => {
  if (reason !== "install") return;
  void chrome.tabs.create({ url: chrome.runtime.getURL(ONBOARDING_PAGE) });
};
