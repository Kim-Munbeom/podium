import type * as PdfjsModule from "pdfjs-dist";
import type { DocumentInitParameters } from "pdfjs-dist/types/src/display/api";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { STRINGS } from "./strings.ts";
import type { StringKey } from "./strings.ts";
import { HEADER_SCAN_BYTES, checkPdfHead, classifyLoadError, fitScale, resolveKey, targetPage } from "./viewer-logic.ts";
import type { LoadProblem } from "./viewer-logic.ts";

type Pdfjs = typeof PdfjsModule;
type ViewName = "picker" | "loading" | "error" | "stage";

const RESIZE_DEBOUNCE_MS = 150;
const PDFJS_BASE_URL = new URL("../pdfjs/", import.meta.url).href;

const LOAD_PROBLEM_MESSAGES: Record<LoadProblem, string> = {
  password: STRINGS.errorPassword,
  invalid: STRINGS.errorInvalid,
  unknown: STRINGS.errorUnknown,
};

const byId = <T extends HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`viewer.html에 #${id}가 없다`);
  return element as T;
};

const fileInput = byId<HTMLInputElement>("file-input");
const stage = byId("stage");
const pageContainer = byId("page-container");
const pageIndicator = byId("page-indicator");
const errorMessage = byId("error-message");
const views: Record<ViewName, HTMLElement> = {
  picker: byId("picker"),
  loading: byId("loading"),
  error: byId("error"),
  stage,
};

interface PageRender {
  pageNumber: number;
  sizeKey: string;
  canvas: HTMLCanvasElement;
  cancelled: boolean;
  task?: RenderTask;
  done: Promise<void>;
}

interface OpenDocument {
  pdf: PDFDocumentProxy;
  total: number;
  pageNumber: number;
}

let pdfjsPromise: Promise<Pdfjs> | undefined;
let loadingTask: PDFDocumentLoadingTask | undefined;
let openDocument: OpenDocument | undefined;
let loadGeneration = 0;
let shown: PageRender | undefined;
let pending: PageRender | undefined;
let ahead: PageRender | undefined;
let renderCount = 0;

// The module URL is a variable so esbuild leaves pdf.js unbundled and its bytes match node_modules (D7).
const loadPdfjs = () => {
  pdfjsPromise ??= (async () => {
    const moduleUrl = `${PDFJS_BASE_URL}pdf.min.mjs`;
    const pdfjs: Pdfjs = await import(moduleUrl);
    pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("pdfjs/pdf.worker.min.mjs");
    return pdfjs;
  })();
  return pdfjsPromise;
};

// isEvalSupported and enableScripting are not read by pdf.js 6.5.438; they stay so an upgrade cannot silently enable either.
const documentOptions = (data: Uint8Array): DocumentInitParameters & { isEvalSupported: false; enableScripting: false } => ({
  data,
  useWasm: false,
  wasmUrl: `${PDFJS_BASE_URL}wasm/`,
  cMapUrl: `${PDFJS_BASE_URL}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${PDFJS_BASE_URL}standard_fonts/`,
  iccUrl: `${PDFJS_BASE_URL}iccs/`,
  isEvalSupported: false,
  enableScripting: false,
});

const showView = (name: ViewName) => {
  for (const [viewName, element] of Object.entries(views)) element.hidden = viewName !== name;
};

const showError = (message: string) => {
  errorMessage.textContent = message;
  showView("error");
  byId("error-choose").focus();
};

const currentSizeKey = () => `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`;

const cancelRender = (render: PageRender | undefined) => {
  if (!render) return;
  render.cancelled = true;
  render.task?.cancel();
};

const drawPage = async (pdf: PDFDocumentProxy, render: PageRender) => {
  const page = await pdf.getPage(render.pageNumber);
  if (render.cancelled) return;
  const pixelRatio = window.devicePixelRatio || 1;
  const natural = page.getViewport({ scale: 1 });
  const scale = fitScale(window.innerWidth, window.innerHeight, natural.width, natural.height);
  const viewport = page.getViewport({ scale: scale * pixelRatio });
  render.canvas.width = Math.floor(viewport.width);
  render.canvas.height = Math.floor(viewport.height);
  render.canvas.style.width = `${Math.floor(viewport.width / pixelRatio)}px`;
  render.canvas.style.height = `${Math.floor(viewport.height / pixelRatio)}px`;
  render.task = page.render({ canvas: render.canvas, viewport });
  renderCount += 1;
  stage.dataset.renderCount = String(renderCount);
  await render.task.promise;
};

const startRender = (pdf: PDFDocumentProxy, pageNumber: number): PageRender => {
  const render: PageRender = {
    pageNumber,
    sizeKey: currentSizeKey(),
    canvas: document.createElement("canvas"),
    cancelled: false,
    done: Promise.resolve(),
  };
  render.done = drawPage(pdf, render);
  // Prefetched pages may never be awaited; their failures resurface when they are shown.
  render.done.catch(() => undefined);
  return render;
};

const matches = (render: PageRender | undefined, pageNumber: number, sizeKey: string): render is PageRender =>
  render?.pageNumber === pageNumber && render.sizeKey === sizeKey;

// Only the next page is prepared ahead, so a 300-page file never holds more than two rendered canvases.
const prefetch = (pageNumber: number) => {
  if (!openDocument || pageNumber > openDocument.total) {
    cancelRender(ahead);
    ahead = undefined;
    return;
  }
  if (matches(ahead, pageNumber, currentSizeKey())) return;
  cancelRender(ahead);
  ahead = startRender(openDocument.pdf, pageNumber);
};

const takeRender = (opened: OpenDocument, pageNumber: number, sizeKey: string) => {
  if (matches(pending, pageNumber, sizeKey)) return pending;
  if (matches(ahead, pageNumber, sizeKey)) {
    const prepared = ahead;
    ahead = undefined;
    return prepared;
  }
  return startRender(opened.pdf, pageNumber);
};

const showPage = async (pageNumber: number) => {
  const opened = openDocument;
  if (!opened) return;
  opened.pageNumber = pageNumber;
  pageIndicator.textContent = STRINGS.pageIndicator(pageNumber, opened.total);
  const sizeKey = currentSizeKey();
  if (matches(shown, pageNumber, sizeKey)) {
    cancelRender(pending);
    pending = undefined;
    return;
  }
  const render = takeRender(opened, pageNumber, sizeKey);
  if (pending !== render) cancelRender(pending);
  pending = render;
  try {
    await render.done;
  } catch (error) {
    // A newer key press cancelled this render; pdf.js rejects with RenderingCancelledException.
    if (render.cancelled) return;
    throw error;
  }
  if (render !== pending || render.cancelled) return;
  pending = undefined;
  const previous = shown;
  pageContainer.replaceChildren(render.canvas);
  shown = render;
  stage.dataset.renderedPage = String(pageNumber);
  if (previous && matches(previous, pageNumber + 1, sizeKey) && !matches(ahead, pageNumber + 1, sizeKey)) {
    cancelRender(ahead);
    ahead = previous;
  }
  prefetch(pageNumber + 1);
};

const goTo = (pageNumber: number) => {
  showPage(pageNumber).catch(() => showError(STRINGS.errorRender));
};

const closeDocument = async () => {
  cancelRender(pending);
  cancelRender(ahead);
  pending = undefined;
  ahead = undefined;
  shown = undefined;
  openDocument = undefined;
  renderCount = 0;
  pageContainer.replaceChildren();
  delete stage.dataset.renderedPage;
  delete stage.dataset.renderCount;
  const task = loadingTask;
  loadingTask = undefined;
  await task?.destroy();
};

const readHead = async (file: File) => new Uint8Array(await file.slice(0, HEADER_SCAN_BYTES).arrayBuffer());

const openFile = async (file: File) => {
  loadGeneration += 1;
  const generation = loadGeneration;
  await closeDocument();
  showView("loading");
  const problem = checkPdfHead(file.size, await readHead(file));
  if (generation !== loadGeneration) return;
  if (problem) {
    showError(problem === "empty" ? STRINGS.errorEmpty : STRINGS.errorNotPdf);
    return;
  }
  try {
    const pdfjs = await loadPdfjs();
    const data = new Uint8Array(await file.arrayBuffer());
    if (generation !== loadGeneration) return;
    const task = pdfjs.getDocument(documentOptions(data));
    loadingTask = task;
    const pdf = await task.promise;
    if (generation !== loadGeneration) return;
    openDocument = { pdf, total: pdf.numPages, pageNumber: 1 };
    showView("stage");
    await showPage(1);
  } catch (error) {
    if (generation !== loadGeneration) return;
    await closeDocument();
    showError(LOAD_PROBLEM_MESSAGES[classifyLoadError(error)]);
  }
};

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));

const toggleFullscreen = () => {
  const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  // A refused request leaves the viewer usable as is; there is nothing to recover.
  request.catch(() => undefined);
};

const onKeyDown = (event: KeyboardEvent) => {
  if (!openDocument || stage.hidden || isEditableTarget(event.target)) return;
  const action = resolveKey(event, document.fullscreenElement !== null);
  if (!action) return;
  event.preventDefault();
  if (action === "toggle-fullscreen") {
    toggleFullscreen();
    return;
  }
  if (action === "exit-fullscreen") {
    document.exitFullscreen().catch(() => undefined);
    return;
  }
  const nextPage = targetPage(action, openDocument.pageNumber, openDocument.total);
  if (nextPage !== openDocument.pageNumber) goTo(nextPage);
};

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

const onDragOver = (event: DragEvent) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  document.body.dataset.dragging = "";
};

const onDragLeave = (event: DragEvent) => {
  if (event.relatedTarget === null) delete document.body.dataset.dragging;
};

// The drop is always consumed so a stray file never navigates the viewer tab away.
const onDrop = (event: DragEvent) => {
  event.preventDefault();
  delete document.body.dataset.dragging;
  const file = event.dataTransfer?.files[0];
  if (file) void openFile(file);
};

let resizeTimer: ReturnType<typeof setTimeout> | undefined;
const onResize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (openDocument) goTo(openDocument.pageNumber);
  }, RESIZE_DEBOUNCE_MS);
};

const applyStrings = () => {
  document.title = STRINGS.documentTitle;
  for (const element of document.querySelectorAll<HTMLElement>("[data-string]")) {
    element.textContent = STRINGS[element.dataset.string as StringKey];
  }
  pageIndicator.setAttribute("aria-label", STRINGS.pageIndicatorLabel);
};

applyStrings();
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-action='choose-file']")) {
  button.addEventListener("click", () => fileInput.click());
}
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (file) void openFile(file);
});
window.addEventListener("keydown", onKeyDown);
window.addEventListener("resize", onResize);
document.addEventListener("dragover", onDragOver);
document.addEventListener("dragleave", onDragLeave);
document.addEventListener("drop", onDrop);
