import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const outDir = path.resolve(repoRoot, process.env.PODIUM_OUT_DIR ?? "dist");
const pdfjsOutDir = path.join(outDir, "pdfjs");
const pdfjsSourceDir = path.join(repoRoot, "node_modules", "pdfjs-dist");

const readJson = (filePath: string) => JSON.parse(readFileSync(filePath, "utf8"));
const sha256 = (filePath: string) => createHash("sha256").update(readFileSync(filePath)).digest("hex");

const isFlattenedBundle = (relativePath: string) => path.dirname(relativePath) === "." && relativePath.endsWith(".mjs");

const pdfjsSourcePathOf = (relativePath: string) =>
  path.join(pdfjsSourceDir, isFlattenedBundle(relativePath) ? "build" : "", relativePath);

const listFiles =(directory: string): string[] =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)));

test("출력 manifest.json은 src/manifest.json과 같다", () => {
  assert.deepEqual(readJson(path.join(outDir, "manifest.json")), readJson(path.join(repoRoot, "src", "manifest.json")));
});

test("매니페스트가 가리키는 서비스 워커, 팝업, 아이콘이 출력에 있다", () => {
  const manifest = readJson(path.join(outDir, "manifest.json"));
  const referenced = [
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    ...Object.values<string>(manifest.icons ?? {}),
    ...Object.values<string>(manifest.action?.default_icon ?? {}),
  ].filter((value): value is string => typeof value === "string");
  assert.ok(manifest.background?.service_worker, "background.service_worker가 없다");
  const missing = referenced.filter((relativePath) => !existsSync(path.join(outDir, relativePath)));
  assert.deepEqual(missing, []);
});

test("pdfjs/에 .wasm, pdf.sandbox*, quickjs*, .map이 없다", () => {
  const forbidden = listFiles(pdfjsOutDir).filter((relativePath) => {
    const name = path.basename(relativePath);
    return name.endsWith(".wasm") || name.startsWith("pdf.sandbox") || /quickjs/i.test(name) || name.endsWith(".map");
  });
  assert.deepEqual(forbidden, []);
});

test("pdfjs/의 모든 파일은 node_modules/pdfjs-dist 원본과 sha256이 같다", () => {
  const files = listFiles(pdfjsOutDir);
  assert.ok(files.length > 0, "pdfjs/가 비어 있다");
  const mismatched = files.filter((relativePath) => {
    const source = pdfjsSourcePathOf(relativePath);
    return !existsSync(source) || sha256(source) !== sha256(path.join(pdfjsOutDir, relativePath));
  });
  assert.deepEqual(mismatched, []);
});

test("pdfjs/에 필요한 자산이 모두 있다", () => {
  for (const required of [
    "pdf.min.mjs",
    "pdf.worker.min.mjs",
    "LICENSE",
    "wasm/openjpeg_nowasm_fallback.js",
    "wasm/jbig2_nowasm_fallback.js",
  ]) {
    assert.ok(existsSync(path.join(pdfjsOutDir, required)), `${required}가 없다`);
  }
  const wasmLicenses = readdirSync(path.join(pdfjsOutDir, "wasm")).filter((name) => name.startsWith("LICENSE_"));
  assert.ok(wasmLicenses.length > 0, "wasm/LICENSE_*가 없다");
  for (const directory of ["cmaps", "standard_fonts", "iccs"]) {
    assert.deepEqual(
      listFiles(path.join(pdfjsOutDir, directory)).sort(),
      listFiles(path.join(pdfjsSourceDir, directory)).sort(),
      `${directory}/의 파일 목록이 원본과 다르다`,
    );
  }
});
