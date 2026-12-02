// Print stylesheet (design D8). Pure string building so Node can test it without a DOM.
import type { Aspect } from "../../shared/convention.ts";

export const SLIDE_ATTRIBUTE = "data-podium-slide";
export const SKIP_ATTRIBUTE = "data-podium-skip";
export const CHAIN_ATTRIBUTE = "data-podium-chain";
export const STYLE_ATTRIBUTE = "data-podium-print";

export type Canvas = Pick<Aspect, "canvasWidth" | "canvasHeight">;

const SLIDE = `[${SLIDE_ATTRIBUTE}]`;
const SKIP = `[${SKIP_ATTRIBUTE}]`;
const CHAIN = `[${CHAIN_ATTRIBUTE}]`;
const FIRST_SLIDE_NUMBER = 1;

const slideNumbered = (number: number) => `[${SLIDE_ATTRIBUTE}="${number}"]`;

const rule = (selectors: string[], declarations: string[]) =>
  `${selectors.join(", ")} { ${declarations.map((declaration) => `${declaration} !important`).join("; ")} }`;

// Shared with presentation mode (design 4.3): keeps ancestors from creating containing blocks or stacking contexts.
const CHAIN_NEUTRALIZE = [
  "transform: none",
  "filter: none",
  "backdrop-filter: none",
  "perspective: none",
  "contain: none",
  "will-change: auto",
  "clip-path: none",
  "mask: none",
  "opacity: 1",
  "container-type: normal",
];

const CHAIN_PRINT_FLOW = [
  "display: block",
  "position: static",
  "width: auto",
  "height: auto",
  "min-height: 0",
  "max-height: none",
  "overflow: visible",
  "margin: 0",
  "padding: 0",
  "border: 0",
];

const slideBox = ({ canvasWidth, canvasHeight }: Canvas) => [
  `width: ${canvasWidth}px`,
  `height: ${canvasHeight}px`,
  "min-width: 0",
  "max-width: none",
  "min-height: 0",
  "max-height: none",
  "position: relative",
  "inset: auto",
  "float: none",
  "margin: 0",
  "transform: none",
  "overflow: hidden",
  "box-sizing: border-box",
  "print-color-adjust: exact",
  // Author break-after on the last slide or a named page would add a blank page or change the size (I5, I7).
  "break-after: auto",
  "page: auto",
];

export const buildPrintCss = (canvas: Canvas, forcedBlockSlides: readonly number[] = []) =>
  [
    `@page { size: ${canvas.canvasWidth}px ${canvas.canvasHeight}px !important; margin: 0 !important }`,
    rule([CHAIN], [...CHAIN_NEUTRALIZE, ...CHAIN_PRINT_FLOW]),
    rule([`${CHAIN}::before`, `${CHAIN}::after`], ["content: none"]),
    rule([`body *:not(${SLIDE}):not(${CHAIN}):not(${SLIDE} *)`, SKIP, `${SLIDE} aside.notes`], ["display: none"]),
    rule([SLIDE], slideBox(canvas)),
    rule([`${SLIDE}:not(${slideNumbered(FIRST_SLIDE_NUMBER)})`], ["break-before: page"]),
    rule([SLIDE, `${SLIDE} *`], ["animation: none", "transition: none"]),
    ...forcedBlockSlides.map((number) => rule([slideNumbered(number)], ["display: block"])),
  ].join("\n");
