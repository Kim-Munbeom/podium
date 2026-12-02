import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const distDir = path.join(repoRoot, "dist");
const NOTICES_FILE = "THIRD_PARTY_NOTICES.md";

const readJson = (filePath: string) => JSON.parse(readFileSync(filePath, "utf8"));
const { version } = readJson(path.join(repoRoot, "package.json"));
const zipPath = path.join(repoRoot, "release", `podium-${version}.zip`);

const ALLOWED_MANIFEST_KEYS = new Set([
  "manifest_version",
  "name",
  "version",
  "description",
  "minimum_chrome_version",
  "icons",
  "action",
  "background",
  "permissions",
  "commands",
]);
const FORBIDDEN_DIRECTORIES = new Set(["spikes", "tests", "docs", "node_modules", "src", "__MACOSX"]);

const isForbiddenEntry = (entry: string) => {
  const segments = entry.split("/");
  const name = segments.at(-1) ?? "";
  return (
    segments.some((segment) => FORBIDDEN_DIRECTORIES.has(segment)) ||
    name.endsWith(".wasm") ||
    name.endsWith(".map") ||
    name.endsWith(".ts") ||
    name.startsWith("pdf.sandbox") ||
    /quickjs/i.test(name) ||
    name === ".DS_Store"
  );
};

// Read inside each test so a missing ZIP fails the tests instead of aborting the file.
const listEntries = () => execFileSync("unzip", ["-Z1", zipPath], { encoding: "utf8" }).split("\n").filter(Boolean);
const readEntry = (entry: string) => execFileSync("unzip", ["-p", zipPath, entry], { maxBuffer: 16 * 1024 * 1024 });
const readZipManifest = () => JSON.parse(readEntry("manifest.json").toString("utf8"));

const listDistFiles = () =>
  readdirSync(distDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(distDir, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .filter((file) => !file.endsWith(".map") && path.basename(file) !== ".DS_Store");

test(`release/podium-${version}.zip이 있고 크기를 출력한다`, () => {
  assert.ok(existsSync(zipPath), `${zipPath}가 없다. npm run package를 먼저 실행한다`);
  const summary = execFileSync("unzip", ["-Zt", zipPath], { encoding: "utf8" }).trim();
  console.log(`zip: ${path.relative(repoRoot, zipPath)} ${statSync(zipPath).size} bytes on disk; ${summary}`);
});

test("최상위에 manifest.json과 THIRD_PARTY_NOTICES.md가 있다", () => {
  const entries = listEntries();
  assert.ok(entries.includes("manifest.json"), "최상위 manifest.json이 없다");
  assert.ok(entries.includes(NOTICES_FILE), `최상위 ${NOTICES_FILE}가 없다`);
});

test("제외 대상(.wasm, .map, quickjs, pdf.sandbox, 저장소 디렉터리, TS 원본, .DS_Store)이 없다", () => {
  assert.deepEqual(listEntries().filter(isForbiddenEntry), []);
});

test("pdfjs/wasm에 *_nowasm_fallback.js와 LICENSE_*가 있다", () => {
  const wasmEntries = listEntries().filter((entry) => entry.startsWith("pdfjs/wasm/"));
  for (const fallback of ["pdfjs/wasm/openjpeg_nowasm_fallback.js", "pdfjs/wasm/jbig2_nowasm_fallback.js"]) {
    assert.ok(wasmEntries.includes(fallback), `${fallback}가 없다`);
  }
  assert.ok(wasmEntries.some((entry) => path.basename(entry).startsWith("LICENSE_")), "pdfjs/wasm/LICENSE_*가 없다");
});

test("ZIP 항목은 dist 파일 전체와 THIRD_PARTY_NOTICES.md뿐이다", () => {
  assert.deepEqual(listEntries().sort(), [...listDistFiles(), NOTICES_FILE].sort());
});

test("ZIP의 manifest.json은 src/manifest.json과 같고 정책을 지킨다", () => {
  assert.ok(readEntry("manifest.json").equals(readFileSync(path.join(repoRoot, "src", "manifest.json"))), "내용이 다르다");
  const manifest = readZipManifest();
  assert.equal(manifest.version, version);
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting"]);
  assert.deepEqual(Object.keys(manifest).filter((key) => !ALLOWED_MANIFEST_KEYS.has(key)), []);
});

test("매니페스트가 가리키는 서비스 워커, 팝업, 아이콘이 ZIP에 있다", () => {
  const manifest = readZipManifest();
  const referenced = [
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    ...Object.values<string>(manifest.icons ?? {}),
    ...Object.values<string>(manifest.action?.default_icon ?? {}),
  ];
  assert.ok(manifest.background?.service_worker && manifest.action?.default_popup, "서비스 워커나 팝업 선언이 없다");
  const entries = new Set(listEntries());
  assert.deepEqual(referenced.filter((file) => !entries.has(file)), []);
});

test("THIRD_PARTY_NOTICES.md는 저장소의 원본과 같고 ZIP에 든 라이선스 파일 원문을 모두 담는다", () => {
  const notices = readEntry(NOTICES_FILE);
  assert.ok(notices.equals(readFileSync(path.join(repoRoot, NOTICES_FILE))), "저장소 원본과 다르다");
  const licenseEntries = listEntries().filter((entry) => path.basename(entry).startsWith("LICENSE"));
  assert.ok(licenseEntries.length > 0, "ZIP에 라이선스 파일이 없다");
  const noticesText = notices.toString("utf8");
  const missing = licenseEntries.filter((entry) => !noticesText.includes(readEntry(entry).toString("utf8").trimEnd()));
  assert.deepEqual(missing, []);
});
