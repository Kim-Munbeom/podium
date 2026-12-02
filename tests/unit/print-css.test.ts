import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { parseAspect } from "../../src/shared/convention.ts";
import type { Aspect } from "../../src/shared/convention.ts";
import { buildPrintCss } from "../../src/content/print/print-css.ts";
import { startPrint } from "../../src/content/print/start.ts";
import { isPrintMessage } from "../../src/content/print/types.ts";
import type { PrintResponse } from "../../src/content/print/types.ts";

const SLIDE = "[data-podium-slide]";
const HIDE_OUTSIDE = "body *:not([data-podium-slide]):not([data-podium-chain]):not([data-podium-slide] *)";

const aspectOf = (value: string): Aspect => {
  const aspect = parseAspect(value);
  assert.ok(aspect, `테스트용 비율이 올바르지 않다: ${value}`);
  return aspect;
};

interface CssRule {
  selectors: string[];
  declarations: Map<string, string>;
}

// The generated CSS has no nested blocks, so a flat "selectors { declarations }" scan is enough.
const parseRules = (css: string): CssRule[] =>
  Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selectorText = "", body = ""]) => ({
    selectors: selectorText.split(",").map((selector) => selector.trim()),
    declarations: new Map(
      body
        .split(";")
        .map((declaration) => declaration.trim())
        .filter((declaration) => declaration !== "")
        .map((declaration) => {
          const separator = declaration.indexOf(":");
          return [declaration.slice(0, separator).trim(), declaration.slice(separator + 1).trim()] as const;
        }),
    ),
  }));

const declarationsFor = (css: string, selector: string) => {
  const merged = new Map<string, string>();
  for (const rule of parseRules(css)) {
    if (rule.selectors.includes(selector)) for (const [property, value] of rule.declarations) merged.set(property, value);
  }
  assert.ok(merged.size > 0, `선택자 ${selector}의 규칙이 없다`);
  return merged;
};

const assertDeclarations = (css: string, selector: string, expected: Record<string, string>) => {
  const declarations = declarationsFor(css, selector);
  for (const [property, value] of Object.entries(expected)) {
    assert.equal(declarations.get(property), value, `${selector}의 ${property}`);
  }
};

describe("buildPrintCss: @page 크기", () => {
  const cases = [
    { value: "16:9", size: "1920px 1080px" },
    { value: "4:3", size: "1440px 1080px" },
    { value: "1:1", size: "1080px 1080px" },
    { value: "21:9", size: "2520px 1080px" },
  ];
  for (const { value, size } of cases) {
    test(`${value}는 @page ${size}, 여백 0이다`, () => {
      const css = buildPrintCss(aspectOf(value));
      assertDeclarations(css, "@page", { size: `${size} !important`, margin: "0 !important" });
    });
  }

  test("슬라이드 상자는 캔버스 크기로 고정된다", () => {
    const css = buildPrintCss(aspectOf("4:3"));
    assertDeclarations(css, SLIDE, { width: "1440px !important", height: "1080px !important" });
  });
});

describe("buildPrintCss: 쪽 나눔", () => {
  const css = buildPrintCss(aspectOf("16:9"));

  test("첫 번째가 아닌 슬라이드에만 break-before: page를 준다", () => {
    assertDeclarations(css, '[data-podium-slide]:not([data-podium-slide="1"])', { "break-before": "page !important" });
    assert.notEqual(declarationsFor(css, SLIDE).get("break-before"), "page !important", "첫 슬라이드 앞에서 쪽을 나누면 빈 첫 쪽이 생긴다");
  });

  test("break-after: page는 쓰지 않고 작성자의 break-after도 끈다", () => {
    assert.doesNotMatch(css, /break-after\s*:\s*page/);
    assertDeclarations(css, SLIDE, { "break-after": "auto !important" });
  });
});

describe("buildPrintCss: 슬라이드 상자 고정", () => {
  test("position, margin, transform, overflow, box-sizing, print-color-adjust", () => {
    assertDeclarations(buildPrintCss(aspectOf("16:9")), SLIDE, {
      position: "relative !important",
      margin: "0 !important",
      transform: "none !important",
      overflow: "hidden !important",
      "box-sizing": "border-box !important",
      "print-color-adjust": "exact !important",
    });
  });
});

describe("buildPrintCss: 숨김 규칙", () => {
  const css = buildPrintCss(aspectOf("16:9"));

  for (const selector of [HIDE_OUTSIDE, "[data-podium-skip]", "[data-podium-slide] aside.notes"]) {
    test(`${selector}는 display:none이다`, () => {
      assertDeclarations(css, selector, { display: "none !important" });
    });
  }

  test("단계 요소를 숨기는 data-podium-pending 규칙이 없다", () => {
    assert.doesNotMatch(css, /data-podium-pending/);
  });

  test("슬라이드와 후손의 animation과 transition은 none이다", () => {
    for (const selector of [SLIDE, "[data-podium-slide] *"]) {
      assertDeclarations(css, selector, { animation: "none !important", transition: "none !important" });
    }
  });
});

describe("buildPrintCss: 조상 중화", () => {
  const css = buildPrintCss(aspectOf("16:9"));

  test("발표와 같은 중화 규칙", () => {
    assertDeclarations(css, "[data-podium-chain]", {
      transform: "none !important",
      filter: "none !important",
      "backdrop-filter": "none !important",
      perspective: "none !important",
      contain: "none !important",
      "will-change": "auto !important",
      "clip-path": "none !important",
      mask: "none !important",
      opacity: "1 !important",
      "container-type": "normal !important",
    });
  });

  test("인쇄용 추가 규칙", () => {
    assertDeclarations(css, "[data-podium-chain]", {
      display: "block !important",
      position: "static !important",
      width: "auto !important",
      height: "auto !important",
      "min-height": "0 !important",
      "max-height": "none !important",
      overflow: "visible !important",
      margin: "0 !important",
      padding: "0 !important",
      border: "0 !important",
    });
  });
});

describe("buildPrintCss: 작성자가 숨긴 슬라이드", () => {
  test("지정한 번호의 슬라이드만 display:block으로 강제한다", () => {
    const css = buildPrintCss(aspectOf("16:9"), [2, 5]);
    assertDeclarations(css, '[data-podium-slide="2"]', { display: "block !important" });
    assertDeclarations(css, '[data-podium-slide="5"]', { display: "block !important" });
    assert.doesNotMatch(css, /\[data-podium-slide="1"\]\s*\{/);
  });

  test("숨긴 슬라이드가 없으면 display 강제 규칙이 없다", () => {
    const declarations = declarationsFor(buildPrintCss(aspectOf("16:9")), SLIDE);
    assert.equal(declarations.has("display"), false, "작성자의 display(flex, grid 등)를 덮지 않는다");
  });
});

describe("isPrintMessage", () => {
  test("podium/print의 start, prepare, cleanup만 받는다", () => {
    for (const action of ["start", "prepare", "cleanup"]) {
      assert.equal(isPrintMessage({ type: "podium/print", action }), true, action);
    }
  });

  test("다른 type, 모르는 action, 객체가 아닌 값은 받지 않는다", () => {
    const rejected = [
      { type: "podium/present", action: "start" },
      { type: "podium/printer", action: "start" },
      { type: "podium/print", action: "stop" },
      { type: "podium/print" },
      null,
      undefined,
      "podium/print",
    ];
    for (const message of rejected) assert.equal(isPrintMessage(message), false, JSON.stringify(message));
  });
});

const PREPARED: PrintResponse = { ok: true, pages: 3, warnings: [] };

const makeStartHarness = (prepared: PrintResponse, print: (events: EventTarget) => void) => {
  const calls: string[] = [];
  const events = new EventTarget();
  const dependencies = {
    prepare: async () => {
      calls.push("prepare");
      return prepared;
    },
    cleanup: () => {
      calls.push("cleanup");
      return { ok: true, pages: 0, warnings: [] } satisfies PrintResponse;
    },
    print: () => {
      calls.push("print");
      print(events);
    },
    events,
  };
  return { calls, events, dependencies };
};

describe("startPrint", () => {
  test("prepare, print, afterprint에서 cleanup 순서로 진행하고 prepare 응답을 돌려준다", async () => {
    // Chrome blocks inside window.print() and fires afterprint before it returns.
    const harness = makeStartHarness(PREPARED, (events) => events.dispatchEvent(new Event("afterprint")));
    const response = await startPrint(harness.dependencies);
    assert.deepEqual(harness.calls, ["prepare", "print", "cleanup"]);
    assert.deepEqual(response, PREPARED);
  });

  test("취소 경로: print가 돌아온 뒤 afterprint가 오면 그때 한 번만 cleanup한다", async () => {
    const harness = makeStartHarness(PREPARED, () => {});
    await startPrint(harness.dependencies);
    assert.deepEqual(harness.calls, ["prepare", "print"], "afterprint 전에는 원복하지 않는다");
    harness.events.dispatchEvent(new Event("afterprint"));
    harness.events.dispatchEvent(new Event("afterprint"));
    assert.deepEqual(harness.calls, ["prepare", "print", "cleanup"]);
  });

  test("prepare가 거절하면 print와 cleanup을 부르지 않고 거절 응답을 돌려준다", async () => {
    const refused: PrintResponse = { ok: false, reason: "no-slides", pages: 0, warnings: [] };
    const harness = makeStartHarness(refused, () => {});
    const response = await startPrint(harness.dependencies);
    harness.events.dispatchEvent(new Event("afterprint"));
    assert.deepEqual(harness.calls, ["prepare"]);
    assert.deepEqual(response, refused);
  });
});

describe("모듈 경계", () => {
  test("print.entry.ts를 뺀 인쇄 모듈은 DOM과 chrome 없이 Node에서 import된다", async () => {
    assert.equal(typeof (globalThis as { document?: unknown }).document, "undefined");
    assert.equal(typeof (globalThis as { chrome?: unknown }).chrome, "undefined");
    const session = await import("../../src/content/print/session.ts");
    assert.equal(typeof session.createPrintSession, "function");
    await import("../../src/content/print/strings.ts");
  });
});
