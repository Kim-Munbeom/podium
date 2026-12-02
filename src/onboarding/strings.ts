export const STRINGS = {
  documentTitle: "Podium 시작하기",
  heading: "Podium을 설치했습니다",
  intro: "규약에 맞춘 HTML을 슬라이드로 발표하고 PDF로 내보내며, PDF 파일을 슬라이드처럼 한 쪽씩 보여 줍니다.",
  fileAccessHeading: "로컬 HTML 파일(file://)을 쓰려면",
  fileAccessExplain: "file://로 연 HTML 덱을 발표하거나 내보내려면 확장 프로그램 설정에서 '파일 URL에 대한 액세스 허용'을 켜야 합니다.",
  fileAccessOn: "현재 상태: 켜져 있습니다",
  fileAccessOff: "현재 상태: 꺼져 있습니다",
  openSettings: "확장 프로그램 설정 열기",
  reloadNote: "토글을 바꾸면 확장 프로그램이 다시 로드되어 이 탭을 포함한 Podium 탭이 닫힙니다. 덱 페이지를 새로고침한 뒤 다시 실행하세요.",
  viewerNote: "PDF 보기는 이 토글이 필요 없습니다. PDF 파일을 직접 고르거나 끌어다 놓기 때문입니다.",
  usageHeading: "사용법",
  usagePopup: "툴바의 Podium 아이콘을 누르면 '발표 시작', 'PDF로 내보내기', 'PDF 보기' 버튼이 나옵니다.",
  usageShortcut:
    "Alt+Shift+P(Mac은 Option+Shift+P)로 발표를 시작하고 끝냅니다. PDF로 내보내기 단축키는 chrome://extensions/shortcuts에서 지정할 수 있습니다.",
  usageShortcutFailure: "단축키로 실행하지 못하면 툴바 아이콘에 '!'가 붙고, 아이콘에 마우스를 올리면 이유가 보입니다.",
  usageKeys: "발표 중: → ↓ Space PageDown 다음 · ← ↑ PageUp Shift+Space 이전 · Home 처음 · End 끝 · P 발표자 창 · F 전체화면 · Esc 종료",
} as const;

export type StringKey = { [Key in keyof typeof STRINGS]: (typeof STRINGS)[Key] extends string ? Key : never }[keyof typeof STRINGS];
