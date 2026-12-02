export const STRINGS = {
  hudLabel: "Podium 발표 도구",
  previous: "이전",
  next: "다음",
  presenter: "발표자 창",
  counter: (current: number, total: number) => `${current} / ${total}`,
  hint: "→ 다음 · ← 이전 · P 발표자 창 · F 전체화면 · Esc 종료",
  positionWarning: "슬라이드 위치가 어긋날 수 있습니다",
  displayWarning: "display:none으로 숨긴 슬라이드를 block으로 바꿔 보여 줍니다",
  presenterOpenFailed: "발표자 창을 열지 못했습니다",
  reloadNotice: "확장 프로그램이 다시 로드되어 발표를 끝냅니다. 페이지를 새로고침한 뒤 다시 시작하세요",
} as const;
