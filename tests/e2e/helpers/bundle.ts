import path from "node:path";
import { build } from "esbuild";
import { repoRoot } from "./paths.ts";

// Bundles a source module to a string for page.addScriptTag({ content }); its exports appear on globalThis[globalName].
export const bundleForPage = async (entry: string, { globalName = "Podium" } = {}) => {
  const result = await build({
    entryPoints: [path.resolve(repoRoot, entry)],
    bundle: true,
    write: false,
    format: "iife",
    globalName,
    platform: "browser",
    loader: { ".css": "text" },
    logLevel: "silent",
  });
  const [output] = result.outputFiles;
  if (!output) throw new Error(`번들 결과가 없다: ${entry}`);
  return output.text;
};
