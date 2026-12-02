import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer";
import type { PDFOptions } from "puppeteer";
import { makeTempDir, removeTempDir } from "./paths.ts";

// Uses its own headless browser so PDF fixtures can be made without an extension session.
export const makePdf = async (html: string, options: PDFOptions = {}): Promise<Uint8Array> => {
  const tempDir = await makeTempDir();
  const browser = await puppeteer.launch({ headless: true });
  try {
    const htmlPath = path.join(tempDir, "page.html");
    await writeFile(htmlPath, html);
    const page = await browser.newPage();
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    return await page.pdf({ preferCSSPageSize: true, printBackground: true, ...options });
  } finally {
    await browser.close();
    await removeTempDir(tempDir);
  }
};
