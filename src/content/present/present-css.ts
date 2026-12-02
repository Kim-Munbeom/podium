import type { Transition } from "../../shared/convention.ts";
import type { Canvas, Fit } from "./layout.ts";

export type Direction = "forward" | "backward";

const ACTIVE = "html[data-podium-active]";
const CURRENT = `${ACTIVE} [data-podium-current]`;
const FADE_MS = 200;
const SLIDE_MS = 250;

// Ancestors are neutralised so position:fixed resolves against the viewport, not a transformed box (design 4.3).
export const BASE_CSS = `
${ACTIVE} { background: #000 !important; overflow: hidden !important; }
${ACTIVE} body *:not([data-podium-slide]):not([data-podium-chain]):not([data-podium-slide] *),
${ACTIVE} [data-podium-slide]:not([data-podium-current]),
${ACTIVE} [data-podium-skip],
${CURRENT} aside.notes { display: none !important; }
${ACTIVE} [data-podium-chain] {
  transform: none !important; filter: none !important; backdrop-filter: none !important; perspective: none !important;
  contain: none !important; will-change: auto !important; clip-path: none !important; mask: none !important;
  opacity: 1 !important; container-type: normal !important;
}
${ACTIVE} body[data-podium-chain], ${ACTIVE} body [data-podium-chain] { visibility: hidden !important; }
${CURRENT} {
  position: fixed !important; left: 0 !important; top: 0 !important; margin: 0 !important;
  box-sizing: border-box !important; overflow: hidden !important; transform-origin: 0 0 !important;
  min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important;
  visibility: visible !important; z-index: 2147483646 !important;
}
${CURRENT}[data-podium-display] { display: block !important; }
${ACTIVE} [data-podium-pending] { visibility: hidden !important; }
${ACTIVE} > [data-podium-hud] {
  all: initial !important; display: block !important; position: fixed !important; inset: 0 !important;
  z-index: 2147483647 !important; pointer-events: none !important;
}
@keyframes podium-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes podium-slide-forward { from { translate: 6% 0; } to { translate: 0 0; } }
@keyframes podium-slide-backward { from { translate: -6% 0; } to { translate: 0 0; } }
`;

const animationFor = (transition: Transition, direction: Direction) => {
  if (transition === "fade") return `podium-fade ${FADE_MS}ms ease-out`;
  if (transition === "slide") return `podium-slide-${direction} ${SLIDE_MS}ms ease-out`;
  return undefined;
};

// The entering slide animates opacity and the individual translate property, never transform, which holds the scale.
const enterCss = (transition: Transition, direction: Direction | undefined) => {
  const animation = direction && animationFor(transition, direction);
  if (!animation) return "";
  return `@media (prefers-reduced-motion: no-preference) { ${CURRENT}[data-podium-dir] { animation: ${animation} !important; } }`;
};

export const sessionCss = (canvas: Canvas, fit: Fit, transition: Transition, direction: Direction | undefined) => `${BASE_CSS}
${CURRENT} {
  width: ${canvas.width}px !important; height: ${canvas.height}px !important;
  transform: translate(${fit.left}px, ${fit.top}px) scale(${fit.scale}) !important;
}
${enterCss(transition, direction)}
`;
