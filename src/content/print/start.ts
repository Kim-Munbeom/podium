import type { PrintResponse } from "../../shared/messages.ts";

export interface StartPrintDependencies {
  prepare: () => Promise<PrintResponse>;
  cleanup: () => unknown;
  print: () => void;
  events: Pick<EventTarget, "addEventListener">;
}

export const startPrint = async ({ prepare, cleanup, print, events }: StartPrintDependencies): Promise<PrintResponse> => {
  const prepared = await prepare();
  if (!prepared.ok) return prepared;
  // Chrome fires afterprint for both saving and cancelling, and may fire it before print() returns, so listen first.
  events.addEventListener("afterprint", () => cleanup(), { once: true });
  print();
  return prepared;
};
