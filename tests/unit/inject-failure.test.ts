import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyInjectionFailure } from "../../src/background/inject-failure.ts";

// Measured in the platform spike (S1): executeScript before activeTab is granted.
const S1_DENIED = "Cannot access contents of the page. Extension manifest must request permission to access the respective host.";

test("S1 오류 문자열은 denied이고 fileAccess를 그대로 싣는다", () => {
  assert.deepEqual(classifyInjectionFailure({ message: S1_DENIED, fileAccess: false }), { ok: false, reason: "denied", fileAccess: false });
  assert.deepEqual(classifyInjectionFailure({ message: S1_DENIED, fileAccess: true }), { ok: false, reason: "denied", fileAccess: true });
});

test("URL이 들어간 접근 거부, chrome:// 페이지, 웹 스토어 페이지도 denied다", () => {
  const messages = [
    'Cannot access contents of url "file:///Users/me/deck.html". Extension manifest must request permission to access this host.',
    "Cannot access a chrome:// URL",
    "Cannot access a chrome-extension:// URL of different extension",
    "The extensions gallery cannot be scripted.",
  ];
  for (const message of messages) {
    for (const fileAccess of [false, true]) {
      assert.deepEqual(classifyInjectionFailure({ message, fileAccess }), { ok: false, reason: "denied", fileAccess }, message);
    }
  }
});

test("확장 컨텍스트 무효는 context-invalid다", () => {
  for (const fileAccess of [false, true]) {
    assert.deepEqual(classifyInjectionFailure({ message: "Extension context invalidated.", fileAccess }), {
      ok: false,
      reason: "context-invalid",
      fileAccess,
    });
  }
  assert.equal(classifyInjectionFailure({ message: "Error: extension context invalidated", fileAccess: true }).reason, "context-invalid");
});

test("그 밖의 문자열은 unknown이다", () => {
  const messages = [
    "No tab with id: 42.",
    "Could not establish connection. Receiving end does not exist.",
    "Frame with ID 0 is showing error page",
    "Cannot access",
  ];
  for (const message of messages) {
    assert.deepEqual(classifyInjectionFailure({ message, fileAccess: false }), { ok: false, reason: "unknown", fileAccess: false }, message);
  }
});

test("빈 문자열은 unknown이다", () => {
  assert.deepEqual(classifyInjectionFailure({ message: "", fileAccess: true }), { ok: false, reason: "unknown", fileAccess: true });
});
