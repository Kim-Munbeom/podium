// Slide and step transitions shared by the presentation tab and the presenter window (design D4).
// Pure: no DOM or chrome.* access, so Node can import this module directly.

export interface NavigationState {
  /** 0-based index into the presentable slides. */
  index: number;
  /** Revealed steps on the current slide: 0 shows none, the slide's step count shows all. */
  step: number;
}

/** Step count of each presentable slide in order. Callers never pass an empty deck. */
export type StepCounts = readonly number[];

const lastIndexOf = (stepCounts: StepCounts) => stepCounts.length - 1;

const stepCountAt = (stepCounts: StepCounts, index: number) => stepCounts[index] ?? 0;

export const first = (): NavigationState => ({ index: 0, step: 0 });

export const last = (stepCounts: StepCounts): NavigationState => {
  const index = lastIndexOf(stepCounts);
  return { index, step: stepCountAt(stepCounts, index) };
};

export const next = (state: NavigationState, stepCounts: StepCounts): NavigationState => {
  if (state.step < stepCountAt(stepCounts, state.index)) return { index: state.index, step: state.step + 1 };
  if (state.index < lastIndexOf(stepCounts)) return { index: state.index + 1, step: 0 };
  return state;
};

// Going back onto the previous slide shows it fully revealed, the way the audience last saw it.
export const prev = (state: NavigationState, stepCounts: StepCounts): NavigationState => {
  if (state.step > 0) return { index: state.index, step: state.step - 1 };
  if (state.index > 0) return { index: state.index - 1, step: stepCountAt(stepCounts, state.index - 1) };
  return state;
};

export const goto = (state: NavigationState, stepCounts: StepCounts, index: number): NavigationState => {
  if (!Number.isInteger(index)) return state;
  return { index: Math.min(Math.max(index, 0), lastIndexOf(stepCounts)), step: 0 };
};
