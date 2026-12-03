# 스토어 제출 전 승인 기록 (`release-signoff`)

`docs/store/open-items.md`의 항목 가운데 사용자가 정한 것과 아직 남은 것을 적는다. 승인은 사용자가 대화에서 직접 한 것만 기록한다. 남은 값은 사용자가 직접 정하며 다른 사람의 이름이나 주소를 지어 넣지 않는다.

## 사용자가 정한 것 (2026-12-02, 대화에서 직접 선택)

| 항목 | 결정 | 이후에 할 일 |
|---|---|---|
| 데이터 사용 공개의 체크 방법 | "수집하는 데이터 없음"으로 체크(선택지 A) | 처리방침에는 로컬 처리 사실이 이미 명시되어 있다. 심사에서 거절되면 선택지 B(웹 페이지 내용을 사용함)로 바꿔 다시 제출한다. |
| 처리방침 공개 위치 | GitHub 저장소와 GitHub Pages | 저장소 `https://github.com/Kim-Munbeom/podium`을 만들었고, 처리방침 주소는 `https://kim-munbeom.github.io/podium/store/privacy-policy.html`이다(Pages 게시 확인은 아래 "게시 확인"). |
| Podium 라이선스 | MIT | `README.md`와 `LICENSE`에 반영했다(저작권자 김문범, 2026). |
| Liberation 글꼴 | 수정 없이 ZIP에 넣어 배포하는 것을 받아들임 | 바꿀 것 없음. 라이선스 원문은 `THIRD_PARTY_NOTICES.md`에 있다. Pretendard로 바꾸는 안은 한글 표시에 영향이 없고 뷰어 재확인이 필요해 채택하지 않았다. |
| 게시 언어 | 한국어만 | 영어 초안(`docs/store/listing.md`)은 문서로만 남긴다. |

## 값이 정해진 것 (2026-12-02, 사용자가 대화에서 알려 줌)

| 항목 | 값 | 반영한 곳 |
|---|---|---|
| 제공자 이름 | 김문범 | `docs/store/privacy-policy.md`, `LICENSE` |
| 시행일 | 2026-12-02(작성 당일) | `docs/store/privacy-policy.md` |
| 문의 창구 | GitHub Issues (`https://github.com/Kim-Munbeom/podium/issues`) | `docs/store/privacy-policy.md` |
| 연락처 이메일 | 사용자가 알려 주었으나 공개 문서에는 쓰지 않았다. 개발자 대시보드에 입력하며, 대시보드는 이 주소가 항목과 연결되어 공개적으로 표시된다고 안내한다(아래 "대시보드에서 확인된 사실"). | 없음 |

## 아직 정해야 하는 것

- 카테고리: 사용자가 "크롬 확장 프로그램"이라고 답했으나 이는 카테고리 값이 아니다. 제출 화면의 목록에서 하나를 고른다.

## 게시 확인 (2026-12-02, 오케스트레이터가 직접 확인)

- 저장소 `https://github.com/Kim-Munbeom/podium`은 공개(PUBLIC)이고 기본 브랜치는 `master`이다. 첫 커밋의 작성자 이메일은 GitHub noreply 주소라서 실제 이메일이 이력에 남지 않는다.
- `.npmrc`: 처음에는 내용을 열람할 수 없어 토큰 포함 여부를 확인하지 못해 커밋에서 제외했다. 2026-12-03에 사용자가 편집기 화면을 보여 주었고 내용은 `save-exact=true` 한 줄이어서 토큰이 없음을 확인한 뒤 커밋했다. 로컬 경로의 사용자 이름은 현재 `docs`, `README.md`, `store`, `tests`, `src`에서 검색되지 않는다.
- 처리방침 `https://kim-munbeom.github.io/podium/store/privacy-policy.html`이 HTTP 200, UTF-8로 응답한다. 한국어와 영어 섹션이 모두 있고, 내부 근거 표, "초안" 문구, 이메일, 로컬 경로는 페이지에 없다.
- Pages는 `master` 브랜치의 `/docs`에서 게시한다(`docs/_config.yml`). 처리방침 근거는 `docs/store/privacy-policy-evidence.md`로 분리했다.

## 대시보드에서 확인된 사실 (2026-12-03, 사용자가 제공한 화면 캡처 기준)

- 개발자 설정의 "게시자 표시 이름" 기본값이 이메일 주소였고, 대시보드는 이 이름이 공개 스토어 등록정보에 표시될 수 있다고 안내한다. 게시 전에 이메일이 아닌 이름으로 바꾼다(사용자 몫).
- 연락처 이메일은 "항목과 연결되어 공개적으로 표시"된다고 안내한다. 공개해도 되는 주소를 쓴다(사용자 몫).
- 주소 입력란은 실제 거주지 주소를 요구하며 등록정보 페이지에 표시될 수 있다고 안내한다. 선언 종류에 따라 공개 범위가 달라지는지는 캡처에 없어 확인하지 못했다.
- EEA 소비자 보호법에 따른 판매자와 비판매자 선언을 요구한다. 사용자가 직접 선택했고, 선택 내용은 이 문서에 기록하지 않는다. 구글은 개별 사례를 판정하지 않고 게시자가 스스로 판단한다. 비판매자에서 판매자로 바꾸는 경로가 구글 개발자 문서에 있으며 수익화 전에 바꿔야 하는 기한은 문서에 없다(`https://developer.chrome.com/docs/webstore/program-policies/trader-verification-faq`를 요약한 것이며 원문은 직접 읽지 않았다).

## 승인 기록 (2026-12-02)

- 승인자: 사용자 본인. 대화에서 "이대로 진행하죠"라고 직접 답했다.
- 승인 대상: 아이콘(`store/icon.svg`, `src/icons/icon-{16,32,48,128}.png`)의 현재 모양과 색, 스크린샷 다섯 장(`store/screenshots/`), 설명, 권한 사유, 처리방침 문구(`docs/store/listing.md`, `docs/store/permissions.md`, `docs/store/privacy-policy.md`)를 현재 상태 그대로 쓰는 것.
- 사용자가 구체적으로 의견을 낸 것은 아이콘뿐이다. 아이콘은 두 번 고쳤다(더 단순하게, 파스텔 톤, 너무 투명해 보여 진하게). 스크린샷과 문구에 대해서는 고칠 점을 알리지 않았고, 승인 직전 질문(스크린샷과 문구도 확인했는지)에 "이대로 진행하죠"라고 답했다. 이 해석이 틀렸다면 사용자가 알려 주고 이 기록을 고친다.
- 최종 아이콘 색: 타일 `#4e93f8`에서 `#9974f8`, 제목 막대 `#f472b6`, 본문 줄 `#bfdbfe`, 카드와 받침 흰색.
- 승인하지 않은 것: 제출 직전의 요건 재확인, 카테고리 선택, 실제 Claude Code 덱과 외부 PDF 확인(아래 "제출 직전에 하는 일").

## 사용자가 제출 직전에 하는 일 (이 목표의 범위 밖)

1. 처리방침 페이지(`https://kim-munbeom.github.io/podium/store/privacy-policy.html`)가 열리는지 다시 확인한다. 저장소와 Pages는 만들어 두었다.
2. 상표를 확인한다(`docs/review/final-review.md` 결함 4). 스토어 이름 중복은 2026-12-03에 설명어를 붙이는 것으로 정했다(`docs/store/listing.md`의 "이름").
3. `docs/research/webstore-requirements.md`의 요건을 다시 확인한다.
4. `release/podium-1.0.0.zip`(`npm run package`)을 스토어 대시보드에 올리고 목록과 개인정보 탭을 채운다. 카테고리는 이때 제출 화면의 목록에서 고른다. 업로드 때 경고가 나오면 기록한다(후속 항목 M).
5. 실제 Claude Code 덱, 외부 프로그램이 내보낸 PDF, 파일 URL 토글 OFF 안내를 확인한다(`docs/review/ux-signoff.md`의 미확인 항목).
