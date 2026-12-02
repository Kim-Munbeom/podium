export const STRINGS = {
  documentTitle: (deckTitle: string) => (deckTitle === "" ? "Podium 발표자 화면" : `발표자 화면 · ${deckTitle}`),
  connecting: "발표 탭에 연결하는 중입니다…",
  problemHeading: "발표자 화면을 열 수 없습니다",
  problemNoTab: "어느 탭의 발표인지 알 수 없습니다. 발표 중인 탭에서 P 키나 HUD의 발표자 창 버튼으로 여세요.",
  problemNotPresenting: "이 탭은 발표 중이 아닙니다. 발표를 시작한 뒤 P 키나 HUD의 발표자 창 버튼으로 다시 여세요.",
  positionLabel: "현재 슬라이드",
  position: (current: number, total: number) => `${current} / ${total}`,
  steps: (step: number, total: number) => `단계 ${step} / ${total}`,
  noSteps: "단계 없음",
  elapsedLabel: "경과 시간",
  notesHeading: "노트",
  notesEmpty: "이 슬라이드에는 노트가 없습니다.",
  nextHeading: "다음 슬라이드",
  lastSlide: "마지막 슬라이드입니다",
  previous: "이전",
  next: "다음",
  keysHint: "다음 → ↓ Space PageDown · 이전 ← ↑ PageUp Shift+Space · 처음 Home · 끝 End",
  ended: "발표가 끝났습니다. 이 창을 닫아도 됩니다.",
} as const;

export type StringKey = { [Key in keyof typeof STRINGS]: (typeof STRINGS)[Key] extends string ? Key : never }[keyof typeof STRINGS];
