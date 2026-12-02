import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const outDir = path.resolve(repoRoot, process.env.PODIUM_OUT_DIR ?? "dist");
const fixtureDir = path.join(repoRoot, "tests", "fixtures", "remote-code");

// pdfjs/ is not scanned here: it holds documentation https:// strings (false positives), and build-output.test.ts
// already proves every file under it is a byte-identical node_modules/pdfjs-dist copy without .wasm, sandbox, or quickjs.
const PDFJS_DIR = "pdfjs/";
const TEXT_EXTENSIONS = new Set([".js", ".mjs", ".html", ".css", ".json"]);
const BINARY_EXTENSIONS = new Set([".png"]);

const REMOTE_SCHEME = String.raw`(?:https?|wss?):\/\/`;
const QUOTE = "[\"'`]";
const callWithRemoteUrl = (callee: string) => new RegExp(String.raw`${callee}\s*\(\s*${QUOTE}${REMOTE_SCHEME}`, "gi");

/*
 * Exact quoted literals that look like URLs but are identifiers, never fetched.
 * - SVG namespace: hud.ts passes it to document.createElementNS for the HUD icons (plan Evidence follow-up D).
 * Only the remote-url catch-all ignores these; every request rule still sees them, so fetch("<namespace>") is caught.
 */
const ALLOWED_URL_LITERALS = ["http://www.w3.org/2000/svg"];

const allowedLiteralPattern = new RegExp(
  ALLOWED_URL_LITERALS.map((url) => `(["'\`])${url.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\1`).join("|"),
  "g",
);

const RULES: { id: string; pattern: RegExp }[] = [
  { id: "fetch-remote", pattern: callWithRemoteUrl(String.raw`\bfetch`) },
  { id: "xhr-remote", pattern: new RegExp(String.raw`\.open\s*\(\s*${QUOTE}[A-Za-z]+${QUOTE}\s*,\s*${QUOTE}${REMOTE_SCHEME}`, "gi") },
  { id: "websocket-remote", pattern: callWithRemoteUrl(String.raw`\bnew\s+WebSocket`) },
  { id: "send-beacon-remote", pattern: callWithRemoteUrl(String.raw`\bsendBeacon`) },
  { id: "event-source-remote", pattern: callWithRemoteUrl(String.raw`\bnew\s+EventSource`) },
  { id: "remote-dynamic-import", pattern: callWithRemoteUrl(String.raw`\bimport`) },
  { id: "remote-worker", pattern: callWithRemoteUrl(String.raw`\bnew\s+(?:Shared)?Worker`) },
  { id: "import-scripts", pattern: /\bimportScripts\s*\(/g },
  { id: "eval", pattern: /\beval\s*\(/g },
  // Covers both `new Function(...)` and a bare `Function(...)` call, which evaluate strings the same way.
  { id: "function-constructor", pattern: /\bFunction\s*\(/g },
  { id: "remote-script-tag", pattern: /<script\b[^>]*\bsrc\s*=\s*["']?\s*https?:\/\//gi },
  { id: "remote-link-tag", pattern: /<link\b[^>]*\bhref\s*=\s*["']?\s*https?:\/\//gi },
  { id: "remote-css-import", pattern: /@import\s+(?:url\(\s*)?["']?\s*https?:\/\//gi },
];

// esbuild hoists string literals into variables (the SVG namespace ends up as `z="http://..."`), so a URL is rarely
// inside the call it feeds. Any remote URL left after removing allowed literals is therefore a finding.
const REMOTE_URL_RULE = { id: "remote-url", pattern: new RegExp(REMOTE_SCHEME, "gi") };

interface Finding {
  rule: string;
  match: string;
}

const findAll = (text: string, { id, pattern }: { id: string; pattern: RegExp }): Finding[] =>
  Array.from(text.matchAll(pattern), (found) => ({ rule: id, match: found[0] }));

export const detectRemoteCode = (text: string): Finding[] => [
  ...RULES.flatMap((rule) => findAll(text, rule)),
  ...findAll(text.replace(allowedLiteralPattern, '""'), REMOTE_URL_RULE),
];

const EXPECTED_FIXTURE_RULES: Record<string, string> = {
  "fetch.js": "fetch-remote",
  "xhr.js": "xhr-remote",
  "websocket.js": "websocket-remote",
  "send-beacon.js": "send-beacon-remote",
  "event-source.js": "event-source-remote",
  "remote-import.js": "remote-dynamic-import",
  "import-scripts.js": "import-scripts",
  "eval.js": "eval",
  "new-function.js": "function-constructor",
  "remote-worker.js": "remote-worker",
  "remote-script.html": "remote-script-tag",
  "remote-link.html": "remote-link-tag",
  "remote-css-import.css": "remote-css-import",
  "indirect-url.js": "remote-url",
  "allowlist-fetch.js": "fetch-remote",
  "allowlist-prefix.js": "remote-url",
};

const readText = (filePath: string) => readFileSync(filePath, "utf8");

const listFiles = (directory: string): string[] =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));

const ownFiles = () => listFiles(outDir).filter((relativePath) => !relativePath.startsWith(PDFJS_DIR));

const undetectedFixtures = () =>
  Object.entries(EXPECTED_FIXTURE_RULES)
    .filter(([name, rule]) => !detectRemoteCode(readText(path.join(fixtureDir, name))).some((finding) => finding.rule === rule))
    .map(([name, rule]) => `${name} (${rule})`);

test("모든 음성 fixture에 기대 규칙이 정해져 있다", () => {
  assert.deepEqual(readdirSync(fixtureDir).sort(), Object.keys(EXPECTED_FIXTURE_RULES).sort());
});

for (const [name, rule] of Object.entries(EXPECTED_FIXTURE_RULES)) {
  test(`음성 fixture ${name}를 ${rule} 규칙으로 잡는다`, () => {
    const rules = detectRemoteCode(readText(path.join(fixtureDir, name))).map((finding) => finding.rule);
    assert.ok(rules.includes(rule), `${name}: ${JSON.stringify(rules)}`);
  });
}

test("허용 목록의 SVG 네임스페이스 식별자만 있는 코드는 잡지 않는다", () => {
  const minifiedHud = 'var z="http://www.w3.org/2000/svg";let t=document.createElementNS(z,"svg");';
  assert.deepEqual(detectRemoteCode(minifiedHud), []);
});

test("dist의 우리 코드는 모두 검사 가능한 형식이다", () => {
  const files = ownFiles();
  assert.ok(files.includes("manifest.json"), `${outDir}에 빌드 출력이 없다`);
  const unknown = files.filter((file) => !TEXT_EXTENSIONS.has(path.extname(file)) && !BINARY_EXTENSIONS.has(path.extname(file)));
  assert.deepEqual(unknown, [], "검사 대상 형식을 정하지 않은 파일이 있다");
});

test("dist의 우리 코드(pdfjs/ 제외)에 원격 코드와 외부 통신이 없다", () => {
  assert.deepEqual(undetectedFixtures(), [], "탐지기가 음성 fixture를 놓치므로 dist 검사 결과를 믿을 수 없다");
  const scanned = ownFiles().filter((file) => TEXT_EXTENSIONS.has(path.extname(file)));
  assert.ok(scanned.some((file) => file.endsWith(".js")), "검사할 JS 파일이 없다");
  const findings = scanned.flatMap((file) =>
    detectRemoteCode(readText(path.join(outDir, file))).map((finding) => ({ file, ...finding })),
  );
  assert.deepEqual(findings, []);
});
