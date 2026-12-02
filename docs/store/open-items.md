# 스토어 제출 전에 사용자가 정할 항목

`store-listing` 작업이 정하지 않고 남긴 항목이다. `release-signoff`에서 사용자가 정한다. 자리표시자는 정해진 값으로 바꾸기 전에는 제출하지 않는다. 값은 사용자가 직접 넣으며 다른 사람의 이름이나 주소를 지어 넣지 않는다.

## 정해진 항목 (2026-12-02, 사용자 결정)

이전에 자리표시자로 남겨 둔 값은 모두 정한 값으로 바꾸었다. 정한 내용과 이유는 `docs/store/release-checklist.md`에 있다.

- 제공자 이름, 시행일, 처리방침 주소: `docs/store/privacy-policy.md`에 반영했다.
- 문의 창구: 사용자가 이메일을 공개하고 싶지 않다고 해서 GitHub Issues로 했다. 스토어 게시자 계정에는 연락처 이메일 인증이 필요하다(확인됨). 그 이메일이 스토어에 공개되는지는 읽은 문서에 없으므로 대시보드에서 확인한다.
- 라이선스: MIT. `README.md`와 `LICENSE`에 반영했다.
- 데이터 사용 공개, 처리방침 호스팅, 게시 언어, 글꼴 라이선스: `docs/store/release-checklist.md`의 표.

## 아직 정할 항목

1. **카테고리**: 제출 화면의 목록에서 하나를 고른다. 값 목록은 조사 문서에 없다. 후보와 기준은 `docs/store/listing.md`의 "카테고리 후보" 절.

## 확인할 항목

1. **서드파티 라이선스 문구(계획서 후속 항목 L)**
   - Liberation 글꼴이 Red Hat 사용권(GPL v2와 글꼴 예외)으로 ZIP에 들어가는 것을 받아들일지.
   - `THIRD_PARTY_NOTICES.md`에서 WebAssembly 없는 대체 JS 파일과 라이선스를 이름으로 대응시킨 판단이 맞는지.
2. **스토어 업로드 때의 경고(계획서 후속 항목 M)**: 업로드하지 않아 경고가 나오는지 알 수 없다. 업로드할 때 경고가 있으면 기록한다.
3. **제출 직전 요건 재확인**: `docs/research/webstore-requirements.md`는 2026-12-02 기준 조사다. 제출 직전에 아이콘, 스크린샷, 개인정보 탭, 데이터 공개 요건을 다시 확인한다.
4. **아이콘 디자인**: `store/icon.svg`와 `src/icons/`의 PNG. 의도는 `store/icon-notes.md`. 실제 Chrome 툴바(밝은 테마와 어두운 테마)에서 16px와 32px가 알아볼 만한지 본다.
5. **스크린샷 구도**: `store/screenshots/`의 5장(순서와 내용은 `docs/store/listing.md`의 "이미지" 절). 발표자 창의 경과 시간 숫자는 실행할 때마다 조금 다를 수 있다.
6. **설명 문구의 어조**: `docs/store/listing.md`, `docs/store/permissions.md`, `docs/store/privacy-policy.md`의 한국어와 영어 문구.
7. **사람이 아직 확인하지 않은 동작**(`docs/review/ux-signoff.md`, 계획서 후속 항목 E와 K): 정식판 Chrome에서 '파일 URL에 대한 액세스 허용'이 꺼진 상태의 안내, 실제 Claude Code 덱, 다른 프로그램이 내보낸 PDF의 색과 한글 글꼴. 스토어 설명의 "알려진 한계"가 이 상태를 반영한다.
