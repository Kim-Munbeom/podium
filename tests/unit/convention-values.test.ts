import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizeTitle, parseAspect, parseStepKey, parseTransition } from "../../src/shared/convention.ts";

describe("parseAspect", () => {
  test("16:9는 1920×1080 캔버스다", () => {
    assert.deepEqual(parseAspect("16:9"), { w: 16, h: 9, canvasWidth: 1920, canvasHeight: 1080 });
  });

  test("4:3은 1440×1080 캔버스다", () => {
    assert.deepEqual(parseAspect("4:3"), { w: 4, h: 3, canvasWidth: 1440, canvasHeight: 1080 });
  });

  test("앞뒤 공백은 허용한다", () => {
    assert.deepEqual(parseAspect("  4:3 "), { w: 4, h: 3, canvasWidth: 1440, canvasHeight: 1080 });
    assert.deepEqual(parseAspect("\t16:9\n"), { w: 16, h: 9, canvasWidth: 1920, canvasHeight: 1080 });
  });

  test("16:10, 1:1, 21:9의 캔버스 너비", () => {
    assert.equal(parseAspect("16:10")?.canvasWidth, 1728);
    assert.equal(parseAspect("1:1")?.canvasWidth, 1080);
    assert.deepEqual(parseAspect("21:9"), { w: 21, h: 9, canvasWidth: 2520, canvasHeight: 1080 });
  });

  test("비율 경계 1:4와 4:1은 허용한다", () => {
    assert.deepEqual(parseAspect("1:4"), { w: 1, h: 4, canvasWidth: 270, canvasHeight: 1080 });
    assert.deepEqual(parseAspect("4:1"), { w: 4, h: 1, canvasWidth: 4320, canvasHeight: 1080 });
    assert.equal(parseAspect("16:4")?.canvasWidth, 4320);
  });

  test("비율 범위(1:4~4:1) 밖은 잘못된 값이다", () => {
    for (const value of ["1000:1", "1:1000", "17:4", "4:17", "5:1", "1:5"]) {
      assert.equal(parseAspect(value), null, value);
    }
  });

  test("정수 범위 1~9999의 경계", () => {
    assert.equal(parseAspect("9999:9999")?.canvasWidth, 1080);
    assert.equal(parseAspect("0:9"), null);
    assert.equal(parseAspect("9:0"), null);
    assert.equal(parseAspect("10000:9999"), null);
  });

  test("W:H 형식이 아니면 잘못된 값이다", () => {
    for (const value of ["16x9", "16/9", "abc", "", "   ", "16:9:1", "1.5:1", "-16:9", "16 : 9", "16:", ":9"]) {
      assert.equal(parseAspect(value), null, JSON.stringify(value));
    }
  });
});

describe("parseTransition", () => {
  test("none, fade, slide", () => {
    assert.equal(parseTransition("none"), "none");
    assert.equal(parseTransition("fade"), "fade");
    assert.equal(parseTransition("slide"), "slide");
  });

  test("대소문자와 앞뒤 공백을 무시한다", () => {
    assert.equal(parseTransition(" Fade "), "fade");
    assert.equal(parseTransition("SLIDE"), "slide");
    assert.equal(parseTransition("\tNone\n"), "none");
  });

  test("모르는 값과 빈 값은 잘못된 값이다", () => {
    for (const value of ["zoom", "", "  ", "fade-in", "fa de", "slides"]) {
      assert.equal(parseTransition(value), null, JSON.stringify(value));
    }
  });
});

describe("parseStepKey", () => {
  test("값이 없으면 자동 번호(key null)이고 올바른 값이다", () => {
    assert.deepEqual(parseStepKey(""), { key: null, valid: true });
  });

  test("1과 9999는 그대로 키다", () => {
    assert.deepEqual(parseStepKey("1"), { key: 1, valid: true });
    assert.deepEqual(parseStepKey("9999"), { key: 9999, valid: true });
    assert.deepEqual(parseStepKey("3"), { key: 3, valid: true });
  });

  test("범위 밖과 정수가 아닌 값은 잘못된 값이며 값 없음으로 본다", () => {
    for (const value of ["0", "10000", "abc", "1.5", "-1", "+1", "1e3", "0x10", " 2 "]) {
      assert.deepEqual(parseStepKey(value), { key: null, valid: false }, JSON.stringify(value));
    }
  });
});

describe("normalizeTitle", () => {
  test("앞뒤 공백을 자르고 연속 공백을 하나로 만든다", () => {
    assert.equal(normalizeTitle("  Podium   소개  "), "Podium 소개");
    assert.equal(normalizeTitle("첫 줄\n\t둘째 줄"), "첫 줄 둘째 줄");
  });

  test("공백뿐이면 빈 문자열이다", () => {
    assert.equal(normalizeTitle(""), "");
    assert.equal(normalizeTitle(" \n\t "), "");
  });
});
