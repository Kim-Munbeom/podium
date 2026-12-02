import type { RunFailure, RunFailureReason, RunResponse } from "../shared/messages.ts";
import { STRINGS } from "./strings.ts";

export interface CommandDependencies {
  togglePresentation: (tabId: number) => Promise<RunResponse>;
  exportPdf: (tabId: number) => Promise<RunResponse>;
  showResult: (tabId: number, response: RunResponse) => Promise<void>;
}

const FAILURE_BADGE = "!";

const runnerFor = (command: string, dependencies: CommandDependencies) => {
  if (command === "start-presentation") return dependencies.togglePresentation;
  if (command === "export-pdf") return dependencies.exportPdf;
  return undefined;
};

export const handleCommand = async (command: string, tab: { id?: number } | undefined, dependencies: CommandDependencies) => {
  const tabId = tab?.id;
  if (typeof tabId !== "number" || tabId < 0) return;
  const run = runnerFor(command, dependencies);
  if (!run) return;
  await dependencies.showResult(tabId, await run(tabId));
};

const FAILURE_TITLES: Record<Exclude<RunFailureReason, "denied">, string> = {
  "no-slides": STRINGS.noSlides,
  "all-skipped": STRINGS.allSkipped,
  "context-invalid": STRINGS.contextInvalid,
  unknown: STRINGS.unknown,
};

const failureTitle = ({ reason, fileAccess }: RunFailure) => {
  if (reason !== "denied") return FAILURE_TITLES[reason];
  return fileAccess ? STRINGS.deniedRestricted : STRINGS.deniedFileAccessOff;
};

// A shortcut has no popup to explain a failure, and notifications would need a new permission, so the per-tab badge and
// tooltip carry it until the next shortcut success in that tab.
export const showCommandResult = async (tabId: number, response: RunResponse) => {
  const badge = response.ok ? "" : FAILURE_BADGE;
  const title = response.ok ? STRINGS.actionTitle : failureTitle(response);
  // The tab may have closed meanwhile; there is nothing left to mark.
  await Promise.all([chrome.action.setBadgeText({ tabId, text: badge }), chrome.action.setTitle({ tabId, title })]).catch(() => undefined);
};
