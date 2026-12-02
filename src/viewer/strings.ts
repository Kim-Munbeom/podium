export const STRINGS = {
  documentTitle: "Podium PDF 보기",
  heading: "PDF를 슬라이드처럼 보기",
  intro: "PDF 파일을 골라 한 쪽씩 화면에 맞춰 봅니다. 파일은 이 컴퓨터 밖으로 나가지 않습니다.",
  chooseFile: "파일 선택",
  dropHint: "또는 PDF 파일을 이 창에 끌어다 놓으세요.",
  keysHint: "다음 → ↓ Space PageDown · 이전 ← ↑ PageUp Shift+Space · 처음 Home · 끝 End · 전체화면 F",
  loading: "PDF를 여는 중입니다…",
  chooseAnother: "다른 파일 선택",
  errorHeading: "파일을 열 수 없습니다",
  errorEmpty: "빈 파일(0바이트)이라 열 수 없습니다.",
  errorNotPdf: "PDF 파일이 아닙니다. 확장자가 .pdf여도 내용이 PDF가 아니면 열 수 없습니다.",
  errorPassword: "암호가 걸린 PDF는 이 버전에서 열 수 없습니다.",
  errorInvalid: "파일이 손상되었거나 구조가 올바르지 않아 열 수 없습니다.",
  errorUnknown: "PDF를 여는 중 문제가 생겼습니다. 다른 파일로 다시 시도하세요.",
  errorRender: "이 쪽을 화면에 그리는 중 문제가 생겼습니다.",
  pageIndicatorLabel: "현재 쪽",
  pageIndicator: (current: number, total: number) => `${current} / ${total}`,
} as const;

export type StringKey = { [Key in keyof typeof STRINGS]: (typeof STRINGS)[Key] extends string ? Key : never }[keyof typeof STRINGS];
