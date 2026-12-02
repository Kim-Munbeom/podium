import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const sourceDir = path.join(repoRoot, "src");

const readJson = (filePath: string) => JSON.parse(readFileSync(filePath, "utf8"));

// Read inside each test so a missing manifest fails the tests instead of aborting the file.
const readManifest = () => readJson(path.join(sourceDir, "manifest.json"));

const ALLOWED_PERMISSIONS = new Set(["activeTab", "scripting"]);
const ALLOWED_COMMANDS = new Set(["start-presentation", "export-pdf"]);
const FORBIDDEN_KEYS = [
  "host_permissions",
  "optional_host_permissions",
  "optional_permissions",
  "content_scripts",
  "web_accessible_resources",
  "content_security_policy",
  "externally_connectable",
  "declarative_net_request",
  "side_panel",
  "default_locale",
];

/*
 * minimum_chrome_version 도출 근거 (pdfjs-dist@6.5.438, 2026-12-02 확인)
 *
 * 방법: node_modules/pdfjs-dist/legacy/build/{pdf.mjs,pdf.worker.mjs}가 넣는 core-js 폴리필
 * 모듈 37개를 모두 모으고, 현대 빌드(build/pdf.min.mjs, build/pdf.worker.min.mjs)가 해당 API를
 * 폴리필 없이 호출하는지 확인한 뒤, 각 API의 Chrome 최소 버전을 MDN browser-compat-data 8.1.11
 * (__meta.timestamp 2026-11-26)에서 읽었다. 값은 호출되는 API의 최댓값이다.
 *
 * | API (core-js 모듈)                          | 현대 빌드 호출   | BCD Chrome |
 * | Math.sumPrecise (es.math.sum-precise)       | 메인 1, 워커 17 | 147        |
 * | Map/WeakMap.getOrInsertComputed, getOrInsert | 메인 22, 워커 19 | 145        |
 * | Uint8Array.fromBase64, toBase64, toHex      | 메인, 워커       | 140        |
 * | Promise.try                                 | 메인 4, 워커 4   | 128        |
 * | URL.parse (web.url.parse)                   | 메인 8, 워커 2   | 126        |
 * | Iterator helpers (constructor, filter, find, some, take, toArray) | 메인, 워커 | 122 |
 * | Set.prototype.intersection 등 (es.set.*.v2) | 워커 1           | 122        |
 * | JSON.parse 원문 접근 (es.json.parse)         | 메인 1           | 114        |
 * | TypedArray.prototype.with                   | 0                | 110        |
 * | 나머지(es.array.push, es.array.includes, es.json.stringify, web.self, web.dom-exception.stack)
 * |   는 기존 API의 명세 준수 보정이며 API 자체는 Chrome 1~72부터 있다.
 *
 * 폴리필 목록 밖에서 확인한 것: Response.prototype.bytes()(132, 워커 fetch 경로),
 * Promise.withResolvers(119), structuredClone(98). Float16Array와 ImageDecoder는 기능 검사 뒤에만 쓴다.
 *
 * 결정 API는 Math.sumPrecise다. 워커의 TrueType 글리프 크기 계산(Glyph.getSize)과 글꼴 재구성
 * (DataBuilder exactLength)에서 조건 없이 호출하므로, 내장 글꼴이 있는 대부분의 PDF가 이 경로를 탄다.
 * 따라서 설계의 잠정값 "145"가 아니라 "147"이다. pdfjs-dist를 올리면 이 표를 다시 도출한다.
 */
const MINIMUM_CHROME_VERSION = "147";

test("permissions는 {activeTab, scripting}의 부분집합이다", () => {
  const permissions: string[] = readManifest().permissions ?? [];
  const extra = permissions.filter((permission) => !ALLOWED_PERMISSIONS.has(permission));
  assert.deepEqual(extra, []);
});

test("허용하지 않은 매니페스트 키가 없다", () => {
  const manifest = readManifest();
  const present = FORBIDDEN_KEYS.filter((key) => key in manifest);
  assert.deepEqual(present, []);
});

test(`minimum_chrome_version은 "${MINIMUM_CHROME_VERSION}"이다`, () => {
  assert.equal(readManifest().minimum_chrome_version, MINIMUM_CHROME_VERSION);
});

test("version은 package.json과 같다", () => {
  const packageJson = readJson(path.join(repoRoot, "package.json"));
  assert.equal(readManifest().version, packageJson.version);
});

test("commands가 있다면 {start-presentation, export-pdf}의 부분집합이다", () => {
  const commands = Object.keys(readManifest().commands ?? {});
  const extra = commands.filter((command) => !ALLOWED_COMMANDS.has(command));
  assert.deepEqual(extra, []);
});

test("매니페스트가 가리키는 아이콘이 src/icons에 모두 있다", () => {
  const manifest = readManifest();
  const iconPaths = [
    ...Object.values<string>(manifest.icons ?? {}),
    ...Object.values<string>(manifest.action?.default_icon ?? {}),
  ];
  assert.ok(iconPaths.length > 0, "아이콘 선언이 없다");
  for (const iconPath of iconPaths) {
    assert.ok(iconPath.startsWith("icons/"), `${iconPath}는 icons/ 아래가 아니다`);
    assert.ok(existsSync(path.join(sourceDir, iconPath)), `${iconPath} 파일이 없다`);
  }
});
