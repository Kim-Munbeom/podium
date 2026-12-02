import { PRESENTER_PORT_NAME, isPresentMessage } from "../../shared/messages.ts";
import type { PresentAction, PresentResponse } from "../../shared/messages.ts";
import { acceptPresenter, start, stop, toggle } from "./session.ts";

const GUARD = Symbol.for("podium.present.v1");

const HANDLERS: Record<PresentAction, () => PresentResponse> = { start, stop, toggle };

// Every injection re-runs this bundle in the same isolated world; only the first one may listen.
const scope = globalThis as unknown as Record<symbol, boolean>;
if (!scope[GUARD]) {
  scope[GUARD] = true;
  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!isPresentMessage(message)) return false;
    sendResponse(HANDLERS[message.action]());
    return false;
  });
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name === PRESENTER_PORT_NAME) acceptPresenter(port);
  });
}
