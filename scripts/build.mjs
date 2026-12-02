import { copyFile, cp, glob, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const sourceDir = path.join(repoRoot, "src");
const outDir = path.resolve(repoRoot, process.env.PODIUM_OUT_DIR ?? "dist");
const pdfjsSourceDir = path.join(repoRoot, "node_modules", "pdfjs-dist");
const pdfjsOutDir = path.join(outDir, "pdfjs");

const IIFE_ROOTS = ["background/", "content/"];
const STATIC_PATTERNS = ["**/*.html", "**/*.png", "**/*.css", "manifest.json"];
const PDFJS_BUNDLES = ["build/pdf.min.mjs", "build/pdf.worker.min.mjs"];
const PDFJS_ASSET_DIRS = ["cmaps", "standard_fonts", "iccs"];

const toPosix = (relativePath) => relativePath.split(path.sep).join("/");

const isExcludedFromPdfjs = (name) =>
  name.endsWith(".wasm") || name.endsWith(".map") || name.startsWith("pdf.sandbox") || /quickjs/i.test(name);

const isInside = (child, parent) => {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
};

// The output directory is wiped before every build, so refuse anything that could hold non-build files.
const assertSafeOutDir = async () => {
  const refuse = (reason) => {
    throw new Error(`PODIUM_OUT_DIR(${outDir}) ${reason}`);
  };
  if (isInside(repoRoot, outDir)) refuse("는 저장소 루트이거나 그 상위다.");
  if (isInside(outDir, repoRoot)) {
    if (!/^dist[^/\\]*$/.test(path.relative(repoRoot, outDir))) refuse("는 저장소 최상위의 dist* 디렉터리여야 한다.");
    return;
  }
  const existing = await readdir(outDir).catch(() => []);
  if (existing.length > 0 && !existing.includes("manifest.json")) refuse("는 비어 있지 않고 이전 빌드 출력도 아니다.");
};

const listSource = async (patterns) => {
  const files = [];
  for await (const file of glob(patterns, { cwd: sourceDir })) files.push(toPosix(file));
  return files.sort();
};

const bundleEntries = async () => {
  const entries = await listSource(["**/*.entry.ts"]);
  const toEntryPoint = (entry) => ({ in: path.join(sourceDir, entry), out: entry.replace(/\.entry\.ts$/, "") });
  const isIife = (entry) => IIFE_ROOTS.some((root) => entry.startsWith(root));
  const groups = [
    { format: "iife", entries: entries.filter(isIife) },
    { format: "esm", entries: entries.filter((entry) => !isIife(entry)) },
  ];
  for (const { format, entries: groupEntries } of groups) {
    if (groupEntries.length === 0) continue;
    await build({
      entryPoints: groupEntries.map(toEntryPoint),
      outdir: outDir,
      bundle: true,
      format,
      platform: "browser",
      minify: true,
      sourcemap: false,
      legalComments: "eof",
      loader: { ".css": "text" },
      logLevel: "warning",
    });
  }
  return entries.length;
};

const copyStaticFiles = async () => {
  const isContentCss = (file) => file.startsWith("content/") && file.endsWith(".css");
  const files = (await listSource(STATIC_PATTERNS)).filter((file) => !isContentCss(file));
  for (const file of files) {
    const target = path.join(outDir, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(sourceDir, file), target);
  }
  return files.length;
};

// pdfjs files are copied byte for byte, never bundled, so their hashes match node_modules (design D7).
const copyPdfjs = async () => {
  await mkdir(path.join(pdfjsOutDir, "wasm"), { recursive: true });
  for (const bundle of PDFJS_BUNDLES) {
    await copyFile(path.join(pdfjsSourceDir, bundle), path.join(pdfjsOutDir, path.basename(bundle)));
  }
  await copyFile(path.join(pdfjsSourceDir, "LICENSE"), path.join(pdfjsOutDir, "LICENSE"));
  const wasmFiles = (await readdir(path.join(pdfjsSourceDir, "wasm"))).filter(
    (name) => (name.endsWith("_nowasm_fallback.js") || name.startsWith("LICENSE_")) && !isExcludedFromPdfjs(name),
  );
  for (const name of wasmFiles) {
    await copyFile(path.join(pdfjsSourceDir, "wasm", name), path.join(pdfjsOutDir, "wasm", name));
  }
  for (const directory of PDFJS_ASSET_DIRS) {
    await cp(path.join(pdfjsSourceDir, directory), path.join(pdfjsOutDir, directory), {
      recursive: true,
      filter: (source) => !isExcludedFromPdfjs(path.basename(source)),
    });
  }
};

await assertSafeOutDir();
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const entryCount = await bundleEntries();
const staticCount = await copyStaticFiles();
await copyPdfjs();
console.log(`build: ${entryCount} entries, ${staticCount} static files, pdfjs assets -> ${path.relative(repoRoot, outDir) || outDir}`);
