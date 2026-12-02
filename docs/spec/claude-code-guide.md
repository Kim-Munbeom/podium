# Podium 슬라이드 작성 안내 (Claude Code용)

HTML 슬라이드를 만들 때는 Podium 슬라이드 규약 v1을 따른다. 그러면 Chrome 확장 프로그램 Podium으로 바로 발표하고 PDF로 내보낼 수 있다. 이 문서는 혼자 읽어도 되도록 썼으므로 `CLAUDE.md`나 스킬에 그대로 붙여 넣어 쓴다.

## 요약 (7줄)

1. 슬라이드는 `<section class="slide">`로 쓴다. 이것만으로 충분하다.
2. 스타일은 1080px 높이 기준으로 쓰고 아래 "권장 CSS"의 스니펫을 `<head>`에 넣는다.
3. 노트는 `<aside class="notes">`나 `data-notes`에 평문으로 쓴다.
4. 한 슬라이드씩 나타낼 요소에는 `data-step`을 붙인다.
5. 비율은 `<body data-aspect="4:3">`, 전환은 `<body data-transition="fade">`. 슬라이드마다 `data-transition`으로 덮어쓸 수 있다.
6. 제외할 슬라이드에는 `data-skip`을 붙인다.
7. 슬라이드를 `display:none`으로 숨기지 말고, 조상에 `transform`을 걸지 않는다. 자체 키 처리 JS는 필요 없다.

## 권장 CSS

`<head>`에 그대로 넣는다. 덱 고유 스타일은 이 뒤에 덧붙인다.

```html
<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide {
    box-sizing: border-box;
    width: 1920px;          /* data-aspect에 맞춘 너비: 16:9=1920, 4:3=1440, 16:10=1728, 1:1=1080 */
    height: 1080px;
    overflow: hidden;
    position: relative;
    margin: 0 auto 24px;    /* 일반 열람 때의 간격. 발표와 인쇄에서는 Podium이 0으로 둔다 */
    padding: 80px;
    background: #fff;
    font: 40px/1.5 system-ui, sans-serif;
  }
  section.slide aside.notes { display: none; }
</style>
```

- 캔버스 높이는 언제나 1080px이다. 너비는 `round(1080 × W / H)`다. 16:9는 1920, 4:3은 1440, 16:10은 1728, 1:1은 1080, 21:9는 2520이다. `data-aspect`를 바꾸면 스니펫의 `width`도 같이 바꾼다.
- 글자 크기와 여백은 이 캔버스 px로 쓴다. 본문은 40px 안팎, 제목은 72~140px가 읽기 좋다. 발표할 때 Podium이 화면에 맞춰 비율을 유지한 채 확대·축소한다.
- 내용이 1080px 높이를 넘으면 잘린다(`overflow:hidden`). 한 슬라이드에 너무 많이 넣지 않는다.

## 속성 정리

| 어디에 | 무엇을 | 값 | 없으면 |
|---|---|---|---|
| `<body>` | `data-aspect` | `W:H`(정수 1~9999, 비율 1:4~4:1). 예: `16:9`, `4:3`, `16:10`, `1:1` | `16:9` |
| `<body>` | `data-transition` | `none`, `fade`, `slide` | `none` |
| `section.slide` | `data-title` | 발표자 창에 보일 제목(텍스트) | 슬라이드 안 첫 `h1`~`h3`의 텍스트, 그것도 없으면 "슬라이드 N" |
| `section.slide` | `data-notes` | 짧은 발표자 노트(평문) | 노트 없음 |
| `section.slide` 안 | `<aside class="notes">` | 긴 발표자 노트(평문, 여러 개 가능) | 노트 없음 |
| `section.slide` | `data-transition` | 이 슬라이드로 들어올 때의 전환 | 덱 기본값 |
| `section.slide` | `data-skip` | 값 없이 붙인다. 발표와 PDF에서 뺀다 | 포함 |
| 슬라이드 안 요소 | `data-step` | 값 없음, 또는 1~9999의 정수(나타나는 순서) | 처음부터 보임 |

- `data-notes`와 `aside.notes`를 함께 쓰면 `data-notes`가 먼저, 그다음 `aside.notes`가 문서 순서대로 줄바꿈으로 이어진다. HTML 태그는 해석되지 않고 글자 그대로 보이므로 노트에는 평문만 쓴다.
- `data-step`에 값이 없으면 바로 앞 단계 요소의 번호 + 1이다(첫 요소는 1). 같은 번호를 준 요소는 함께 나타난다. 번호 사이가 비어도(`2`, `5`) 단계는 연속으로 진행된다.
- `data-skip`을 해제하려면 속성을 지운다. `data-skip="false"`도 포함으로 보지만 굳이 쓰지 않는다.

## 최소 예시

```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>최소 덱</title>
<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide {
    box-sizing: border-box;
    width: 1920px;
    height: 1080px;
    overflow: hidden;
    position: relative;
    margin: 0 auto 24px;
    padding: 80px;
    background: #fff;
    font: 40px/1.5 system-ui, sans-serif;
  }
  section.slide aside.notes { display: none; }
</style>
</head>
<body>
  <section class="slide">
    <h1>첫 장</h1>
    <p>section.slide만 있으면 발표할 수 있습니다.</p>
  </section>
  <section class="slide">
    <h1>둘째 장</h1>
  </section>
</body>
</html>
```

## 전체 예시

```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>분기 보고</title>
<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide {
    box-sizing: border-box;
    width: 1920px;
    height: 1080px;
    overflow: hidden;
    position: relative;
    margin: 0 auto 24px;
    padding: 80px;
    background: #fff;
    font: 40px/1.5 system-ui, sans-serif;
  }
  section.slide aside.notes { display: none; }
  section.slide h1 { margin: 0 0 40px; font-size: 120px; }
  section.slide h2 { margin: 0 0 40px; font-size: 72px; }
  section.slide.cover { background: #111827; color: #f9fafb; }
</style>
</head>
<body data-aspect="16:9" data-transition="fade">
  <section class="slide cover" data-title="표지">
    <h1>3분기 보고</h1>
    <p>2026년 10월</p>
    <aside class="notes">인사하고 발표 순서를 소개한다.</aside>
  </section>

  <section class="slide" data-title="핵심 지표" data-notes="숫자는 반올림했다." data-transition="slide">
    <h2>매출과 이용자</h2>
    <ul>
      <li data-step>매출 12% 증가</li>
      <li data-step>이용자 8% 증가</li>
      <li data-step>해지율 1.2%p 감소</li>
    </ul>
    <aside class="notes">
      전년 동기 대비 수치다.
      해지율은 마지막에 강조한다.
    </aside>
  </section>

  <section class="slide" data-title="지역별 비교">
    <h2>지역별 비교</h2>
    <p data-step="1">수도권</p>
    <p data-step="1">비수도권</p>
    <p data-step="2">두 지역 모두 성장</p>
  </section>

  <section class="slide" data-skip>
    <h2>예비 자료(발표와 PDF에서 제외)</h2>
  </section>

  <section class="slide" data-transition="none">
    <h2>질문</h2>
  </section>
</body>
</html>
```

## 하지 말아야 할 것

- **슬라이드를 `display:none`으로 숨기지 않는다.** "첫 장만 보이고 나머지는 숨기는" 슬라이더 방식으로 만들지 않는다. 모든 `section.slide`가 일반 열람에서 세로로 늘어서 보이게 둔다. 어떤 장을 보여 줄지는 Podium이 정한다.
- **`section.slide`의 조상에 `transform`, `filter`, `contain`, `perspective`를 걸지 않는다.** 창 크기에 맞춰 덱 전체를 `scale()`하는 래퍼를 만들지 않는다. 확대·축소는 Podium이 한다.
- **키 처리 JS를 넣지 않는다.** `keydown`으로 슬라이드를 넘기거나 해시를 바꾸는 스크립트, 페이지 번호 표시, 전체화면 버튼은 필요 없다. Podium이 `→`, `←`, `Space`, `Home`, `End`, `F`(전체화면), `P`(발표자 창), `Esc`(종료)를 처리한다.
- **슬라이드 밖에 내용을 두지 않는다.** `body` 안이지만 `section.slide` 밖인 머리글, 바닥글, 고정 로고는 발표와 인쇄에서 숨겨진다. 필요한 내용은 각 슬라이드 안에 넣는다.
- **`section.slide`를 다른 `section.slide` 안에 넣지 않는다.** 안쪽 것은 슬라이드로 치지 않는다. 슬라이드는 `<body>`나 `<main>`의 직접 자식으로 나란히 둔다.
- **`iframe` 안에 슬라이드를 두지 않는다.** 최상위 문서의 슬라이드만 읽는다. 슬라이드 안에 `iframe`, `video`, `canvas`를 넣는 것은 괜찮다.
- **`data-podium-*` 속성을 쓰지 않는다.** Podium이 발표 중에 쓰는 예약 이름이다.
- **덱 속성을 `<html>`이나 `<meta>`에 두지 않는다.** `data-aspect`와 `data-transition`은 `<body>`에만 둔다.
- **잘못된 값을 쓰지 않는다.** `16x9`, `16/9`, `1.5:1`(비율), `zoom`(전환), `0`, `1.5`(단계)는 경고와 함께 기본값으로 처리된다.

## 제출 전 확인 목록

- [ ] 모든 슬라이드가 `<section class="slide">`이고 `<body>`나 `<main>`의 직접 자식이다.
- [ ] 위의 권장 CSS 스니펫이 `<head>`에 있고, `width`가 `data-aspect`에 맞다(16:9=1920, 4:3=1440, 16:10=1728, 1:1=1080).
- [ ] `data-aspect`는 `W:H` 형식이고 `data-transition`은 `none`, `fade`, `slide` 중 하나다.
- [ ] 브라우저에서 그냥 열었을 때 모든 슬라이드가 세로로 보인다(숨긴 슬라이드 없음).
- [ ] 어떤 슬라이드의 내용도 1080px 높이를 넘지 않는다.
- [ ] 발표자 노트는 `aside.notes`나 `data-notes`에 평문으로만 썼다.
- [ ] `data-step` 값은 비어 있거나 1~9999의 정수다.
- [ ] 키 처리, 슬라이드 전환, 확대·축소를 위한 JS나 `transform` 래퍼가 없다.
- [ ] 제목이 중요한 슬라이드에는 `h1`~`h3`나 `data-title`이 있다(발표자 창의 "다음 슬라이드" 제목으로 쓰인다).
- [ ] 발표에서 뺄 초안 슬라이드에는 `data-skip`이 붙어 있다.
