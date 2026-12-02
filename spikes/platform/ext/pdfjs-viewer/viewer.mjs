// Spike fixture. Renders page 1 of a PDF (base64) to a canvas and samples pixels.
import * as pdfjs from "./pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./pdfjs/pdf.worker.min.mjs", import.meta.url).href;

window.cspViolations = [];
document.addEventListener("securitypolicyviolation", (event) => {
  window.cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
});

const sampleCanvas = (context, x, y) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3));

window.renderPdf = async (base64, options = {}) => {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const base = new URL("./pdfjs/", import.meta.url).href;
  const loadingTask = pdfjs.getDocument({
    data: bytes,
    wasmUrl: `${base}wasm/`,
    cMapUrl: `${base}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}standard_fonts/`,
    iccUrl: `${base}iccs/`,
    verbosity: 5,
    ...options,
  });
  try {
    const document_ = await loadingTask.promise;
    const page = await document_.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    await page.render({ canvasContext: context, viewport }).promise;
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonWhite = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index] < 250 || pixels[index + 1] < 250 || pixels[index + 2] < 250) nonWhite += 1;
    }
    return {
      ok: true,
      numPages: document_.numPages,
      width: canvas.width,
      height: canvas.height,
      nonWhite,
      imageLeft: sampleCanvas(context, Math.round(canvas.width * 0.3), Math.round(canvas.height / 2)),
      imageRight: sampleCanvas(context, Math.round(canvas.width * 0.7), Math.round(canvas.height / 2)),
    };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) };
  } finally {
    await loadingTask.destroy();
  }
};
window.viewerReady = true;
