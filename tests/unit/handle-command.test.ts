import { test } from "node:test";
import assert from "node:assert/strict";
import { handleCommand } from "../../src/background/handle-command.ts";
import type { CommandDependencies } from "../../src/background/handle-command.ts";
import type { RunResponse } from "../../src/shared/messages.ts";

type Call = [name: string, ...args: unknown[]];

const SUCCESS: RunResponse = { ok: true, warnings: [] };
const DENIED: RunResponse = { ok: false, reason: "denied", fileAccess: false };

const recordingDependencies = (response: RunResponse = SUCCESS) => {
  const calls: Call[] = [];
  const dependencies: CommandDependencies = {
    togglePresentation: async (tabId) => {
      calls.push(["togglePresentation", tabId]);
      return response;
    },
    exportPdf: async (tabId) => {
      calls.push(["exportPdf", tabId]);
      return response;
    },
    showResult: async (tabId, result) => {
      calls.push(["showResult", tabId, result]);
    },
  };
  return { calls, dependencies };
};

test("start-presentation은 그 탭의 발표를 토글하고 결과를 알린다", async () => {
  const { calls, dependencies } = recordingDependencies();
  await handleCommand("start-presentation", { id: 7 }, dependencies);
  assert.deepEqual(calls, [
    ["togglePresentation", 7],
    ["showResult", 7, SUCCESS],
  ]);
});

test("export-pdf는 그 탭의 인쇄 흐름을 시작하고 결과를 알린다", async () => {
  const { calls, dependencies } = recordingDependencies();
  await handleCommand("export-pdf", { id: 12 }, dependencies);
  assert.deepEqual(calls, [
    ["exportPdf", 12],
    ["showResult", 12, SUCCESS],
  ]);
});

test("실패 응답은 그대로 알림에 넘긴다", async () => {
  const { calls, dependencies } = recordingDependencies(DENIED);
  await handleCommand("start-presentation", { id: 3 }, dependencies);
  assert.deepEqual(calls, [
    ["togglePresentation", 3],
    ["showResult", 3, DENIED],
  ]);
});

test("모르는 명령은 아무 일도 하지 않는다", async () => {
  const { calls, dependencies } = recordingDependencies();
  for (const command of ["unknown", "", "_execute_action", "Start-Presentation"]) {
    await handleCommand(command, { id: 7 }, dependencies);
  }
  assert.deepEqual(calls, []);
});

test("tab이나 tab.id가 없으면 아무 일도 하지 않는다", async () => {
  const { calls, dependencies } = recordingDependencies();
  for (const command of ["start-presentation", "export-pdf"]) {
    await handleCommand(command, undefined, dependencies);
    await handleCommand(command, {}, dependencies);
    await handleCommand(command, { id: -1 }, dependencies);
  }
  assert.deepEqual(calls, []);
});
