export const STRINGS = {
  documentTitle: "Podium",
  heading: "Podium",
  present: "발표 시작",
  print: "PDF로 내보내기",
  printHint: "인쇄 창에서 대상은 'PDF로 저장', 배율은 기본값(100%)으로 두세요. 여백과 머리글·바닥글은 자동으로 꺼집니다.",
  viewer: "PDF 보기",
  deniedFileAccessOff:
    "로컬 HTML 파일(file://)이면 '파일 URL에 대한 액세스 허용'을 켜세요. chrome:// 페이지와 웹 스토어 페이지에서는 쓸 수 없습니다.",
  deniedRestricted: "chrome:// 페이지와 웹 스토어 페이지에서는 쓸 수 없습니다.",
  noSlides: "규약에 맞는 슬라이드(section.slide)를 찾지 못했습니다. PDF 파일이면 'PDF 보기'에서 파일을 선택하세요.",
  allSkipped: "발표할 슬라이드가 없습니다(모든 슬라이드가 data-skip)",
  contextInvalid: "확장 프로그램이 다시 로드되었습니다. 페이지를 새로고침한 뒤 다시 실행하세요.",
  unknown: "실행하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도하세요.",
  openSettings: "확장 프로그램 설정 열기",
  settingsNote: "토글을 바꾸면 확장 프로그램이 다시 로드되어 열려 있던 Podium 탭이 닫힙니다. 페이지를 새로고침한 뒤 다시 실행하세요.",
  warningsHeading: "실행했습니다. 확인할 점이 있습니다.",
} as const;

export type StringKey = { [Key in keyof typeof STRINGS]: (typeof STRINGS)[Key] extends string ? Key : never }[keyof typeof STRINGS];
