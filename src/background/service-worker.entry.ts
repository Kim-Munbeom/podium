import { handleCommand, showCommandResult } from "./handle-command.ts";
import type { CommandDependencies } from "./handle-command.ts";
import { onInstalled } from "./open-onboarding.ts";
import { onOpenPresenterMessage } from "./open-presenter.ts";
import { onRunMessage, runPresentation, runPrint } from "./run-mode.ts";

const commandDependencies: CommandDependencies = {
  togglePresentation: (tabId) => runPresentation(tabId, "toggle"),
  exportPdf: runPrint,
  showResult: showCommandResult,
};

chrome.runtime.onInstalled.addListener(onInstalled);
chrome.runtime.onMessage.addListener(onOpenPresenterMessage);
chrome.runtime.onMessage.addListener(onRunMessage);
chrome.commands.onCommand.addListener((command, tab) => void handleCommand(command, tab, commandDependencies));
