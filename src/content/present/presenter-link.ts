import { isPresenterNavMessage } from "../../shared/messages.ts";
import type { PresenterContentMessage, PresenterNavMessage } from "../../shared/messages.ts";

export interface PresenterLink {
  accept: (port: chrome.runtime.Port, init: PresenterContentMessage) => void;
  broadcast: (message: PresenterContentMessage) => void;
  isConnected: () => boolean;
  close: () => void;
}

export const createPresenterLink = (onNav: (message: PresenterNavMessage) => void): PresenterLink => {
  const ports = new Set<chrome.runtime.Port>();

  // A window closing races our post; the port is gone either way, so it is simply forgotten.
  const post = (port: chrome.runtime.Port, message: PresenterContentMessage) => {
    try {
      port.postMessage(message);
    } catch {
      ports.delete(port);
    }
  };

  const onMessage = (message: unknown) => {
    if (isPresenterNavMessage(message)) onNav(message);
  };

  return {
    accept: (port, init) => {
      ports.add(port);
      port.onMessage.addListener(onMessage);
      port.onDisconnect.addListener(() => {
        // Reading lastError keeps Chrome from logging an unchecked runtime.lastError when the window closes.
        void chrome.runtime.lastError;
        ports.delete(port);
      });
      post(port, init);
    },
    broadcast: (message) => {
      for (const port of ports) post(port, message);
    },
    isConnected: () => ports.size > 0,
    close: () => {
      for (const port of ports) {
        post(port, { type: "ended" });
        port.disconnect();
      }
      ports.clear();
    },
  };
};
