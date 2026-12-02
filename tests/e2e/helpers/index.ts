export { makeTempDir, outDir, removeTempDir, repoRoot } from "./paths.ts";
export { activate, collectWorkerErrors, injectAndSend, launchBrowser, openPage, waitForServiceWorker } from "./extension.ts";
export type { ExtensionSession } from "./extension.ts";
export { bundleForPage } from "./bundle.ts";
export { makePdf } from "./pdf.ts";
