import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));

export const outDir = () => path.resolve(repoRoot, process.env.PODIUM_OUT_DIR ?? "dist");

export const makeTempDir = () => mkdtemp(path.join(os.tmpdir(), "podium-e2e-"));

export const removeTempDir = (directory: string) => rm(directory, { recursive: true, force: true });
