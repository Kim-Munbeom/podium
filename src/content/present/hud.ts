import { STRINGS } from "./strings.ts";

export interface Hud {
  setCounter: (current: number, total: number) => void;
  showToast: (message: string) => void;
  wake: () => void;
  remove: () => void;
}

interface HudActions {
  onPrevious: () => void;
  onNext: () => void;
  onPresenter: () => void;
}

const IDLE_MS = 2000;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const CHEVRON_LEFT = "M15 5l-7 7 7 7";
const CHEVRON_RIGHT = "M9 5l7 7-7 7";
const PRESENTER_SCREEN = "M3 4h18v12H3z M7 8h10 M7 12h6 M12 16v4 M8 20h8";

const HUD_CSS = `
.panel {
  position: fixed; left: 50%; bottom: 24px; translate: -50% 0;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  pointer-events: auto; font: 14px/1.4 system-ui, sans-serif; color: #fff; transition: opacity 200ms;
}
.panel[data-idle] { opacity: 0; }
.bar { display: flex; align-items: center; gap: 12px; padding: 6px 14px; border-radius: 999px; background: rgb(17 24 39 / 0.8); }
button {
  all: unset; display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 50%; cursor: pointer;
}
button:hover { background: rgb(255 255 255 / 0.16); }
svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
[data-role="counter"] { min-width: 4.5em; text-align: center; font-variant-numeric: tabular-nums; }
[data-role="hint"] { color: rgb(255 255 255 / 0.7); font-size: 12px; }
[data-role="toast"] { max-width: 60vw; padding: 8px 14px; border-radius: 8px; background: rgb(180 83 9 / 0.92); }
[data-role="toast"]:empty { display: none; }
@media (prefers-reduced-motion: reduce) { .panel { transition: none; } }
`;

const element = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, role: string, text = "") => {
  const created = document.createElement(tag);
  created.setAttribute("data-role", role);
  created.textContent = text;
  return created;
};

const icon = (pathData: string) => {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NAMESPACE, "path");
  path.setAttribute("d", pathData);
  svg.append(path);
  return svg;
};

// Buttons never take focus, so Space and Enter keep driving the presentation instead of re-clicking a button.
const button = (role: string, label: string, pathData: string, onPress: () => void) => {
  const created = element("button", role);
  created.type = "button";
  created.tabIndex = -1;
  created.setAttribute("aria-label", label);
  created.append(icon(pathData));
  created.addEventListener("pointerdown", (event) => event.preventDefault());
  created.addEventListener("click", onPress);
  return created;
};

export const createHud = ({ onPrevious, onNext, onPresenter }: HudActions): Hud => {
  const host = document.createElement("div");
  host.setAttribute("data-podium-hud", "");
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = HUD_CSS;
  const panel = element("div", "panel");
  panel.className = "panel";
  panel.setAttribute("aria-label", STRINGS.hudLabel);
  const toast = element("div", "toast");
  toast.setAttribute("role", "status");
  const counter = element("span", "counter");
  const bar = element("div", "bar");
  bar.className = "bar";
  bar.append(
    button("prev", STRINGS.previous, CHEVRON_LEFT, onPrevious),
    counter,
    button("next", STRINGS.next, CHEVRON_RIGHT, onNext),
    button("presenter", STRINGS.presenter, PRESENTER_SCREEN, onPresenter),
    element("span", "hint", STRINGS.hint),
  );
  panel.append(toast, bar);
  shadow.append(style, panel);
  document.documentElement.append(host);

  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const sleep = () => {
    panel.setAttribute("data-idle", "");
    toast.textContent = "";
  };
  const wake = () => {
    panel.removeAttribute("data-idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(sleep, IDLE_MS);
  };
  panel.addEventListener("pointermove", wake);

  return {
    setCounter: (current, total) => {
      counter.textContent = STRINGS.counter(current, total);
    },
    showToast: (message) => {
      toast.textContent = message;
      wake();
    },
    wake,
    remove: () => {
      clearTimeout(idleTimer);
      host.remove();
    },
  };
};
