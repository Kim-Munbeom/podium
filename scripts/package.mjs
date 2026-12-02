import { execFileSync } from "node:child_process";
import { copyFile, glob, mkdir, mkdtemp, readFile, rm, stat, utimes } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const distDir = path.join(repoRoot, "dist");
const releaseDir = path.join(repoRoot, "release");
const noticesFile = "THIRD_PARTY_NOTICES.md";
const zipBinary = "/usr/bin/zip";

// Fixed entry timestamps make the archive byte-identical for identical inputs.
const ENTRY_TIMESTAMP = new Date("2000-01-01T00:00:00Z");

const toPosix = (relativePath) => relativePath.split(path.sep).join("/");

const isExcludedFromZip = (relativePath) => relativePath.endsWith(".map") || path.basename(relativePath) === ".DS_Store";

const buildDist = () =>
  execFileSync(process.execPath, [path.join(repoRoot, "scripts", "build.mjs")], {
    env: { ...process.env, PODIUM_OUT_DIR: "dist" },
    stdio: "inherit",
  });

const listDistFiles = async () => {
  const files = [];
  for await (const entry of glob("**/*", { cwd: distDir, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const relativePath = toPosix(path.relative(distDir, path.join(entry.parentPath, entry.name)));
    if (!isExcludedFromZip(relativePath)) files.push(relativePath);
  }
  return files.sort();
};

// Staging keeps dist untouched while every entry, including the notices from the repository root, gets the fixed timestamp.
const stageFiles = async (stagingDir, distFiles) => {
  const sources = [...distFiles.map((file) => [file, path.join(distDir, file)]), [noticesFile, path.join(repoRoot, noticesFile)]];
  for (const [entry, source] of sources) {
    const target = path.join(stagingDir, entry);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
    await utimes(target, ENTRY_TIMESTAMP, ENTRY_TIMESTAMP);
  }
  return sources.map(([entry]) => entry);
};

const { version } = JSON.parse(await readFile(path.join(repoRoot, "package.json"), "utf8"));
const zipPath = path.join(releaseDir, `podium-${version}.zip`);

buildDist();
const distFiles = await listDistFiles();
const stagingDir = await mkdtemp(path.join(os.tmpdir(), "podium-package-"));
try {
  const entries = await stageFiles(stagingDir, distFiles);
  await mkdir(releaseDir, { recursive: true });
  // zip updates an existing archive in place and would keep stale entries, so start from nothing.
  await rm(zipPath, { force: true });
  execFileSync(zipBinary, ["-X", "-D", "-q", "-@", zipPath], { cwd: stagingDir, input: `${entries.join("\n")}\n` });
} finally {
  await rm(stagingDir, { recursive: true, force: true });
}
const { size } = await stat(zipPath);
console.log(`package: ${distFiles.length + 1} files -> ${path.relative(repoRoot, zipPath)} (${size} bytes)`);
