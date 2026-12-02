import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { first, goto, last, next, prev } from "../../src/shared/navigation.ts";
import type { NavigationState, StepCounts } from "../../src/shared/navigation.ts";

const DECK: StepCounts = [2, 0, 1];

const walk = (start: NavigationState, move: (state: NavigationState) => NavigationState, count: number) => {
  const visited = [start];
  for (let index = 0; index < count; index += 1) visited.push(move(visited.at(-1)!));
  return visited;
};

describe("first와 last", () => {
  test("first는 첫 슬라이드의 단계 0이다", () => {
    assert.deepEqual(first(), { index: 0, step: 0 });
  });

  test("last(End)는 마지막 슬라이드의 마지막 단계다", () => {
    assert.deepEqual(last(DECK), { index: 2, step: 1 });
    assert.deepEqual(last([3]), { index: 0, step: 3 });
    assert.deepEqual(last([1, 0]), { index: 1, step: 0 });
  });
});

describe("next", () => {
  test("남은 단계부터 진행하고, 단계를 다 보이면 다음 슬라이드의 단계 0으로 간다", () => {
    assert.deepEqual(walk(first(), (state) => next(state, DECK), 5), [
      { index: 0, step: 0 },
      { index: 0, step: 1 },
      { index: 0, step: 2 },
      { index: 1, step: 0 },
      { index: 2, step: 0 },
      { index: 2, step: 1 },
    ]);
  });

  test("끝에서 다음은 변화가 없다(I4)", () => {
    const end = last(DECK);
    assert.deepEqual(next(end, DECK), end);
    assert.deepEqual(next({ index: 0, step: 0 }, [0]), { index: 0, step: 0 });
  });
});

describe("prev", () => {
  test("단계부터 되돌리고, 이전 슬라이드로 돌아오면 모든 단계가 보이는 상태다", () => {
    assert.deepEqual(walk(last(DECK), (state) => prev(state, DECK), 5), [
      { index: 2, step: 1 },
      { index: 2, step: 0 },
      { index: 1, step: 0 },
      { index: 0, step: 2 },
      { index: 0, step: 1 },
      { index: 0, step: 0 },
    ]);
  });

  test("처음에서 이전은 변화가 없다(I4)", () => {
    assert.deepEqual(prev(first(), DECK), first());
  });
});

describe("goto", () => {
  test("지정한 슬라이드의 단계 0으로 간다", () => {
    assert.deepEqual(goto({ index: 0, step: 2 }, DECK, 2), { index: 2, step: 0 });
    assert.deepEqual(goto({ index: 2, step: 1 }, DECK, 2), { index: 2, step: 0 });
  });

  test("범위 밖 인덱스는 경계에서 멈춘다(I4)", () => {
    assert.deepEqual(goto(first(), DECK, -5), { index: 0, step: 0 });
    assert.deepEqual(goto(first(), DECK, 99), { index: 2, step: 0 });
  });

  test("정수가 아닌 인덱스는 상태를 바꾸지 않는다", () => {
    const state = { index: 1, step: 0 };
    for (const index of [Number.NaN, 1.5, Number.POSITIVE_INFINITY]) assert.deepEqual(goto(state, DECK, index), state);
  });
});

describe("성질", () => {
  // Deterministic generator so a failing sequence can be replayed from its seed.
  const randomFrom = (seed: number) => () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };

  const isWithinBounds = (state: NavigationState, stepCounts: StepCounts) =>
    Number.isInteger(state.index) &&
    Number.isInteger(state.step) &&
    state.index >= 0 &&
    state.index <= stepCounts.length - 1 &&
    state.step >= 0 &&
    state.step <= stepCounts[state.index]!;

  test("I4: 어떤 이동을 이어 붙여도 인덱스는 0~n-1, 단계는 0~그 슬라이드의 단계 수다", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const random = randomFrom(seed);
      const stepCounts = Array.from({ length: 1 + Math.floor(random() * 6) }, () => Math.floor(random() * 4));
      let state = first();
      for (let move = 0; move < 60; move += 1) {
        const choice = Math.floor(random() * 5);
        if (choice === 0) state = next(state, stepCounts);
        else if (choice === 1) state = prev(state, stepCounts);
        else if (choice === 2) state = first();
        else if (choice === 3) state = last(stepCounts);
        else state = goto(state, stepCounts, Math.floor(random() * 20) - 10);
        assert.ok(isWithinBounds(state, stepCounts), `seed ${seed}, move ${move}: ${JSON.stringify({ state, stepCounts })}`);
      }
    }
  });

  test("처음에서 다음을 (단계 합 + n - 1)번 누르면 끝에 닿고, 같은 횟수의 이전으로 처음에 돌아온다", () => {
    for (const stepCounts of [[0], [3], [2, 0, 1], [0, 0, 0, 0], [1, 4, 0, 2, 0]]) {
      const moves = stepCounts.reduce((sum, count) => sum + count, 0) + stepCounts.length - 1;
      const forward = walk(first(), (state) => next(state, stepCounts), moves);
      assert.deepEqual(forward.at(-1), last(stepCounts), JSON.stringify(stepCounts));
      assert.equal(new Set(forward.map((state) => `${state.index}:${state.step}`)).size, moves + 1, "같은 상태를 두 번 지나지 않는다");
      const backward = walk(last(stepCounts), (state) => prev(state, stepCounts), moves);
      assert.deepEqual(backward.reverse(), forward, "이전은 다음의 역순이다");
    }
  });
});
