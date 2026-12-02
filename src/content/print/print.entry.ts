import { createPrintSession } from "./session.ts";
import { startPrint } from "./start.ts";
import { isPrintMessage } from "../../shared/messages.ts";
import type { PrintAction, PrintResponse } from "../../shared/messages.ts";

const INSTALLED = Symbol.for("podium.print.v1");

const install = () => {
  const session = createPrintSession();
  const run = (action: PrintAction): Promise<PrintResponse> => {
    if (action === "prepare") return session.prepare();
    if (action === "cleanup") return Promise.resolve(session.cleanup());
    return startPrint({ prepare: session.prepare, cleanup: session.cleanup, print: () => window.print(), events: window });
  };
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isPrintMessage(message)) return false;
    run(message.action).then(sendResponse);
    return true;
  });
};

// The service worker injects before every message, so later injections must reuse the first listener and session.
const scope = globalThis as unknown as Record<symbol, boolean | undefined>;
if (!scope[INSTALLED]) {
  scope[INSTALLED] = true;
  install();
}
