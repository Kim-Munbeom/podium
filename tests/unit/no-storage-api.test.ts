import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const outDir = path.resolve(repoRoot, process.env.PODIUM_OUT_DIR ?? "dist");

const TEXT_EXTENSIONS = new Set([".js", ".mjs", ".html"]);

// The privacy policy promises that nothing is stored. localStorage, sessionStorage, IndexedDB, cookies and the Cache API
// work without the "storage" permission, so manifest-policy.test.ts cannot catch them; only a scan of the shipped code can.
const STORAGE_API_RULES: Record<string, RegExp> = {
  "extension-storage": /\b(?:chrome|browser)\s*\.\s*storage\b/,
  "local-storage": /\blocalStorage\b/,
  "session-storage": /\bsessionStorage\b/,
  "indexed-db": /\bindexedDB\b/,
  cookie: /\bdocument\s*\.\s*cookie\b|\bcookieStore\b/,
  "cache-api": /\bcaches\s*\.\s*(?:open|match|keys|delete|has)\b/,
};

const findStorageApis = (text: string) => Object.entries(STORAGE_API_RULES).filter(([, rule]) => rule.test(text)).map(([name]) => name);

const shippedTextFiles = () =>
  readdirSync(outDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && TEXT_EXTENSIONS.has(path.extname(entry.name)))
    .map((entry) => path.join(entry.parentPath, entry.name));

test("the detector recognises every storage API it is meant to forbid", () => {
  const samples: Record<string, string> = {
    "extension-storage": "chrome.storage.local.set({})",
    "local-storage": "window.localStorage.setItem('k', 'v')",
    "session-storage": "sessionStorage.getItem('k')",
    "indexed-db": "const request = indexedDB.open('db')",
    cookie: "document.cookie = 'a=b'",
    "cache-api": "await caches.open('v1')",
  };
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(STORAGE_API_RULES).sort());
  for (const [name, sample] of Object.entries(samples)) assert.deepEqual(findStorageApis(sample), [name]);
});

test("the detector leaves unrelated code alone", () => {
  assert.deepEqual(findStorageApis("const storageLabel = 'storage'; element.cookies = [];"), []);
});

test("the shipped extension, including bundled PDF.js, uses no storage API", () => {
  const files = shippedTextFiles();
  assert.ok(files.length > 0, `no shipped text files under ${outDir}; run npm run build first`);
  const offenders = files.flatMap((file) => findStorageApis(readFileSync(file, "utf8")).map((rule) => `${path.relative(outDir, file)}: ${rule}`));
  assert.deepEqual(offenders, []);
});
