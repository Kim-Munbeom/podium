# Podium 슬라이드 규약 v1 (Podium Slide Convention v1)

이 문서는 Podium이 읽는 슬라이드 HTML의 규약을 정한다. Podium의 발표, PDF 내보내기, 발표자 창은 모두 이 규약을 따른다. 규약의 실행 가능한 형태는 `src/shared/convention.ts`의 파서다. 이 문서와 파서가 어긋나면 결함으로 본다. 파서를 이 문서에 맞추고 `tests/e2e/parser.test.ts`가 그 일치를 확인한다.

- 상태: v1 확정(2026-12-02). 속성 집합은 동결한다. 이후 버전은 추가만 하고, 알 수 없는 `data-*`는 무시한다.
- 근거: 설계 문서 `docs/research/heavy-design.md`의 D1(이름), D2(캔버스), 2장(확정 스펙).
- Claude Code가 이 규약대로 덱을 만들게 하는 안내는 `docs/spec/claude-code-guide.md`에 있다.

## 1. 최소 형태와 전체 예

최소 요건은 `section.slide` 하나 이상이다. 속성이 하나도 없어도 발표와 내보내기가 동작한다. 이때 비율은 16:9, 전환은 없음, 노트는 없음, 단계는 없음이다.

```html
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>발표 제목</title></head>
<body>
  <section class="slide"><h1>첫 장</h1></section>
  <section class="slide"><h1>둘째 장</h1></section>
</body>
</html>
```

모든 속성을 쓴 예는 다음과 같다.

```html
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>발표 제목</title><style>/* 8장의 권장 스니펫 */</style></head>
<body data-aspect="16:9" data-transition="fade">
  <section class="slide" data-title="소개">
    <h1>Podium</h1>
    <ul><li data-step>첫째</li><li data-step>둘째</li></ul>
    <aside class="notes">발표자 노트(평문)</aside>
  </section>
  <section class="slide" data-notes="짧은 노트" data-transition="slide">…</section>
  <section class="slide" data-skip>초안(발표와 PDF에서 제외)</section>
</body>
</html>
```

## 2. 캔버스

- 캔버스 높이는 1080px로 고정한다. 너비는 `round(1080 × W / H)`다.
- 작성자는 이 캔버스 px를 기준으로 스타일을 쓴다.

| 비율 | 캔버스 |
|---|---|
| 16:9 (기본) | 1920×1080 |
| 4:3 | 1440×1080 |
| 16:10 | 1728×1080 |
| 1:1 | 1080×1080 |
| 21:9 | 2520×1080 |
| 4:1 (상한) | 4320×1080 |
| 1:4 (하한) | 270×1080 |

- 발표와 인쇄 중에는 Podium이 슬라이드 상자를 캔버스 크기로 고정한다. `box-sizing:border-box`, `overflow:hidden`도 함께 준다.

## 3. 속성과 요소

| 위치 | 이름 | 값 형식 | 기본값 | 잘못된 값의 처리 |
|---|---|---|---|---|
| 문서 | `section.slide` | 클래스 토큰 `slide`를 가진 `section` 요소 | 없음 | 0장이면 안내만 하고 페이지는 바꾸지 않는다. 다른 `section.slide` 안에 중첩된 것은 슬라이드로 치지 않는다. `nested-slide` 경고를 남기고 바깥 슬라이드의 내용으로 둔다. |
| `<body>` | `data-aspect` | `W:H`. W와 H는 1~9999의 정수, 앞뒤 공백 허용, 비율 1:4~4:1 | `16:9` | 기본값 + `invalid-aspect` 경고. 예: `16x9`, `0:9`, `abc`, `1000:1`, 빈 값 |
| `<body>` | `data-transition` | `none` \| `fade` \| `slide`. 앞뒤 공백과 대소문자 무시 | `none` | 기본값 + `invalid-transition` 경고 |
| `section.slide` | `data-title` | 텍스트. 앞뒤 공백을 자르고 연속 공백은 하나로 | 6.1의 제목 규칙 | 정리한 결과가 빈 문자열이면 기본값 규칙을 따른다. 경고 없음 |
| `section.slide` | `data-notes` | 평문 | 노트 없음 | 해당 없음. 어떤 문자열이든 평문이며 HTML로 해석하지 않는다 |
| `section.slide` 안 | `aside.notes` | 요소. `textContent`만 쓴다 | 노트 없음 | 해당 없음. 여러 개면 문서 순서대로 모두 쓴다 |
| `section.slide` | `data-transition` | 위와 같음. 이 슬라이드로 들어올 때 적용한다 | 덱 기본값 | 덱 기본값 + `invalid-transition` 경고 |
| `section.slide` | `data-skip` | 값 없는 불리언 | 제외하지 않음 | 해당 없음. 6.3 참고 |
| 슬라이드 안 요소 | `data-step` | 값 없음 또는 1~9999의 정수 | 단계 없음(항상 보임) | 값 없음으로 보고 `invalid-step` 경고. 슬라이드 요소 자체의 `data-step`은 무시한다 |

- 덱 속성(`data-aspect`, `data-transition`)은 `<body>`에만 둔다. `<html>`이나 `<meta>`의 같은 이름은 읽지 않는다.
- 속성이 **없으면** 기본값을 쓰고 경고를 남기지 않는다. 속성이 **있는데** 값이 잘못되었으면(빈 값 포함) 기본값을 쓰고 경고를 남긴다. 예외는 `data-title`(빈 값이면 경고 없이 기본값)과 `data-step`(빈 값은 "값 없음"이라는 올바른 값)이다.

## 4. 공통 규칙

1. 슬라이드는 `section.slide`를 문서 순서대로 모은다. 발표 순번은 `data-skip` 슬라이드를 뺀 뒤 1부터 센다. URL 해시 `#3`은 3번째 발표 슬라이드다.
2. 해시는 `^#\d+$`만 읽는다. 범위 밖(`#0`, `#999`)이나 숫자가 아닌 해시는 무시하고 1번에서 시작한다. 발표 중에는 이동할 때마다 `history.replaceState`로 `#N`을 갱신한다. 종료하면 시작 전 URL로 되돌린다.
3. 알 수 없는 `data-*` 속성은 무시한다. `data-podium-*`는 런타임이 쓰는 상태 표시용으로 예약되어 있다. 작성자는 쓰지 않고, 파서는 읽지 않는다.
4. 값이 잘못되면 기본값을 쓰고 `warnings[]`에 `{code, message}`로 기록한다. 코드는 9장의 네 가지다. 발표와 내보내기는 계속된다.
5. 슬라이드를 하나도 찾지 못하면 "규약에 맞는 슬라이드(section.slide)를 찾지 못했습니다"를 띄운다. 모든 슬라이드가 `data-skip`이면 "발표할 슬라이드가 없습니다(모든 슬라이드가 data-skip)"를 띄운다. 어느 쪽이든 페이지는 바꾸지 않는다.
6. 렌더링 계약: 작성자는 캔버스 px 기준(높이 1080)으로 스타일을 쓴다. 발표 중에는 Podium이 현재 슬라이드를 캔버스 크기로 고정하고 비율을 유지해 확대·축소한다. 남는 영역은 검은 여백이다. 인쇄에서는 슬라이드 하나가 한 쪽이다.
7. 슬라이드를 기본 상태에서 `display:none`으로 숨기지 않는다. 숨기면 Podium이 `block`으로 강제하고 경고를 남긴다. `section.slide`의 조상에는 `transform`, `filter`, `contain`, `perspective`를 쓰지 않는 것이 좋다. Podium이 중화하지만 권장하지 않는다.
8. 슬라이드 밖에 있는 `body` 안 텍스트나 요소는 발표와 인쇄에서 숨겨진다. `section.slide`는 `<body>`나 `<main>`의 직접 자식으로 두는 것을 권장한다.
9. 슬라이드는 최상위 프레임에만 있어야 한다. `iframe` 안의 슬라이드는 대상이 아니다. 슬라이드 안에 `iframe`, `video`, `canvas`를 넣는 것은 괜찮다.
10. 파서는 문서를 바꾸지 않는 순수 읽기다(불변 조건 I3).

## 5. 값 형식

### 5.1 `data-aspect`

- 값 전체의 앞뒤 공백을 자른 뒤 `W:H` 형식이어야 한다. W와 H는 숫자로만 이루어진 1~9999의 정수다.
- 콜론 양옆의 공백(`16 : 9`), 부호(`-16:9`, `+16:9`), 소수(`1.5:1`), 다른 구분자(`16x9`, `16/9`)는 잘못된 값이다.
- 비율은 1:4 이상 4:1 이하여야 한다. 즉 `W ≤ 4H`이고 `H ≤ 4W`다. `4:1`과 `1:4`는 허용하고 `17:4`, `1000:1`은 잘못된 값이다.
- 약분하지 않는다. `32:18`은 `w=32, h=18`, 캔버스 1920×1080이다.

### 5.2 `data-transition`

- 앞뒤 공백을 자르고 소문자로 바꾼 값이 `none`, `fade`, `slide` 중 하나여야 한다. ` Fade `, `SLIDE`는 올바른 값이다.
- 덱 값이 잘못되면 덱 기본값은 `none`이다. 슬라이드 값이 잘못되면 그 슬라이드는 덱 기본값(덱 값이 올바르면 그 값, 아니면 `none`)을 쓴다.

### 5.3 `data-step`의 값

- 속성값이 빈 문자열이면(`data-step`, `data-step=""`) "값 없음"이다.
- 그 밖에는 숫자로만 이루어진 1~9999의 정수여야 한다. 공백을 자르지 않는다. `0`, `10000`, `abc`, `1.5`, `-1`, `+1`, `1e3`, `" 2 "`는 잘못된 값이며 `invalid-step` 경고를 남기고 "값 없음"으로 본다.

## 6. 슬라이드별 규칙

### 6.1 제목

다음 순서로 처음 나오는 비어 있지 않은 값을 쓴다. "정리"는 앞뒤 공백을 자르고 연속 공백(줄바꿈 포함)을 공백 하나로 바꾸는 것이다.

1. 정리한 `data-title`.
2. 슬라이드 안의 `h1`, `h2`, `h3` 요소를 문서 순서대로 보고, 정리한 `textContent`가 비어 있지 않은 첫 요소의 텍스트. 수준의 높낮이는 따지지 않는다(앞에 있는 `h2`가 뒤에 있는 `h1`보다 먼저다). `h4` 이하는 후보가 아니다.
3. `슬라이드 N`. N은 발표 순번이다.

### 6.2 노트 병합

1. 후보는 `data-notes` 값, 그다음 슬라이드 안의 각 `aside.notes`(문서 순서)의 `textContent`다.
2. 각 후보의 앞뒤 공백을 자르고, 비어 있지 않은 것만 줄바꿈(`\n`)으로 잇는다. 후보 안의 줄바꿈은 그대로 둔다.
3. 결과는 평문이다. `data-notes="<b>굵게</b>"`는 `<b>굵게</b>`라는 글자 그대로이고, `<aside class="notes"><b>굵게</b></aside>`는 `굵게`다. 발표자 창은 이 문자열을 `white-space: pre-wrap`으로 보여 준다.
4. 길이 제한은 없다(1만 자 노트도 그대로 쓴다).

### 6.3 `data-skip`

- 속성이 없으면 포함한다.
- 속성값을 소문자로 바꾼 것이 정확히 `false`이면 포함한다(`false`, `FALSE`).
- 그 밖에는 모두 제외한다. 값 없음, 빈 값, `true`, `0`, `no`, 앞뒤에 공백이 붙은 `" false "`가 모두 제외다.
- 제외한 슬라이드는 발표와 PDF에서 빠지고 발표 순번을 받지 않는다. 일반 열람에서는 그대로 보인다.

### 6.4 `data-step` 번호 규칙

1. 단계 요소는 슬라이드 안에서 `data-step` 속성을 가진 모든 후손 요소다(문서 순서). 슬라이드 요소 자신은 포함하지 않는다.
2. 각 요소의 **키**를 정한다. 값이 있으면 그 정수가 키다. 값이 없으면(잘못된 값 포함) 문서 순서상 바로 앞 단계 요소의 키 + 1이다. 앞선 단계 요소가 없으면 1이다. 자동으로 매긴 키는 9999를 넘을 수 있다.
3. 키가 같은 요소는 동시에 나타난다.
4. **실제 단계 번호**는 서로 다른 키를 오름차순으로 늘어놓은 순위(1부터)다. 슬라이드의 단계 수(`stepCount`)는 서로 다른 키의 개수다. 키 사이의 빈 번호는 단계를 만들지 않는다.
5. 단계 `k`에서는 실제 단계 번호가 `k` 이하인 요소가 보인다. 단계 0은 단계 요소가 하나도 보이지 않는 상태다. 인쇄에서는 모두 보인다.

예:

| 문서 순서의 속성 | 키 | 실제 단계 |
|---|---|---|
| `data-step`, `data-step`, `data-step` | 1, 2, 3 | 1, 2, 3 |
| `data-step="3"`, `data-step`, `data-step="1"`, `data-step` | 3, 4, 1, 2 | 3, 4, 1, 2 |
| `data-step="2"`, `data-step="2"`, `data-step="5"`, `data-step` | 2, 2, 5, 6 | 1, 1, 2, 3 |
| `data-step="abc"`(경고), `data-step="2"` | 1, 2 | 1, 2 |

### 6.5 중첩 슬라이드

- 조상 중에 `section.slide`가 있는 `section.slide`는 슬라이드가 아니다. 하나마다 `nested-slide` 경고를 하나 남긴다.
- 중첩된 요소의 속성(`data-title`, `data-notes`, `data-transition`, `data-skip`)은 읽지 않는다.
- 그 안의 내용은 바깥 슬라이드의 내용이다. 안에 있는 제목 요소, `aside.notes`, `data-step` 요소는 바깥 슬라이드의 규칙(6.1, 6.2, 6.4)에 문서 순서대로 들어간다.

## 7. 키 조작

| 동작 | 키 |
|---|---|
| 다음 | `→`, `↓`, `Space`, `PageDown`. 남은 단계가 있으면 단계부터 진행 |
| 이전 | `←`, `↑`, `PageUp`, `Shift+Space`. 단계가 있으면 단계부터 되돌린다. 이전 슬라이드로 돌아오면 모든 단계가 보이는 상태 |
| 처음 / 끝 | `Home` / `End`. `End`는 마지막 슬라이드의 마지막 단계 |
| 전체화면 | `F`. 발표 중 사용자의 키 입력에서만 호출한다 |
| 발표자 창 | `P` |
| 종료 | `Esc`. 전체화면 중에는 브라우저가 먼저 전체화면을 닫으므로 두 번째 `Esc`가 발표를 끝낸다 |

- 처리한 키만 `preventDefault`와 `stopImmediatePropagation`을 한다. 작성자의 키 처리기와 이중으로 이동하는 것을 막기 위해서다.
- `Ctrl`, `Meta`, `Alt` 조합과, `input`, `textarea`, `select`, `contenteditable`에 포커스가 있을 때는 건드리지 않는다.
- 이동은 경계에서 멈춘다. 처음에서 이전, 끝에서 다음은 변화가 없다(불변 조건 I4).
- PDF 뷰어도 같은 키를 쓴다. 단계와 발표자 창은 제외한다.

## 8. 권장 CSS 스니펫

`<head>`에 넣는다. 너비는 `data-aspect`에 맞춘다.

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

## 9. 경고 코드

| 코드 | 언제 | 처리 |
|---|---|---|
| `invalid-aspect` | `<body>`에 `data-aspect`가 있는데 5.1의 형식이나 범위를 벗어남 | 16:9 사용 |
| `invalid-transition` | `<body>` 또는 슬라이드에 `data-transition`이 있는데 5.2의 값이 아님 | 덱은 `none`, 슬라이드는 덱 기본값 |
| `invalid-step` | `data-step` 값이 있는데 5.3의 정수가 아님 | 값 없음으로 보고 6.4 적용 |
| `nested-slide` | `section.slide` 안에 또 `section.slide`가 있음 | 슬라이드로 치지 않고 바깥 슬라이드의 내용으로 둠 |

- 경고 하나는 `{code, message}`이며 `message`는 사람이 읽는 한국어 문장이다. 문구는 바뀔 수 있으니 프로그램은 `code`로 판단한다.
- 경고 순서: 덱 `data-aspect`, 덱 `data-transition` 다음에 `section.slide`를 문서 순서대로 하나씩 본다. 중첩된 것이면 `nested-slide`를 내고, 발표 대상이면 그 슬라이드의 `data-transition` 경고와 단계 요소(문서 순서)의 경고를 낸다. 그래서 중첩 슬라이드 안 단계 요소의 경고는 바깥 슬라이드 차례에 나온다.
- `data-skip`으로 제외한 슬라이드의 `data-transition`과 `data-step`은 검사하지 않으며 경고도 내지 않는다.
- 슬라이드 0장, 모든 슬라이드가 `data-skip`인 경우는 경고가 아니다. 파서 결과의 `slides`와 `skipped`로 판단한다(10장).

### 9.1 런타임 동작

파서가 아니라 발표와 인쇄 런타임이 하는 일이다. 작성자가 따로 할 것은 없지만 덱이 어떻게 보일지 알 수 있도록 적는다. `data-podium-*` 속성은 모두 런타임이 붙이고 종료하면 지운다(4장 3번).

**숨김 슬라이드 강제 표시 (4장 7번)**

- 발표: 현재 슬라이드의 계산된 `display`가 `none`이면 그 슬라이드에 `data-podium-display="block"`을 붙여 `block`으로 보여 준다. 다른 슬라이드로 넘어가면 지운다. 처음 한 번만 HUD 토스트("display:none으로 숨긴 슬라이드를 block으로 바꿔 보여 줍니다")로 알린다.
- 인쇄: 숨겨진 슬라이드마다 인쇄 스타일에서 `display:block`으로 바꾸고, 응답의 `warnings`에 슬라이드마다 `{code: "hidden-slide", message}`를 하나씩 싣는다. 응답은 인쇄 창이 닫힌 뒤에 오므로, 팝업이 그때까지 열려 있을 때만 경고 목록으로 보인다.
- 두 표현은 형태만 다르고 사용자에게는 같은 뜻이다("숨긴 슬라이드도 보여 준다"). 발표는 HUD가 있어 화면에서 바로 알리고, 인쇄는 HUD가 없어 응답 경고로 돌려준다.
- `hidden-slide`는 런타임 경고 코드다. 파서의 경고 코드(9장 표의 네 가지)에는 들어가지 않으며, 파서 결과의 `warnings`에는 나오지 않는다.

**노트 숨김**

- 발표 중에는 현재 슬라이드 안의 `aside.notes`를 숨긴다(`display:none`). 화면은 청중에게 보이므로 노트는 발표자 창에서만 보여 준다. 인쇄에서도 `aside.notes`는 숨긴다.

**발표자 창 (`P` 키, 7장)**

- 발표 중 `P`를 누르거나 HUD의 발표자 창 버튼을 누르면 발표자 창을 연다. `P`는 처리하는 키이므로 `preventDefault`와 `stopImmediatePropagation`을 하고 작성자의 키 처리기에는 전달되지 않는다.
- 첫 발표자 창은 포커스를 받은 채 열린다. 이미 연결된 발표자 창이 있으면 두 번째 `P`는 새 창을 만들지 않고 기존 창을 앞으로 가져온다.
- HUD 힌트는 "→ 다음 · ← 이전 · P 발표자 창 · F 전체화면 · Esc 종료"다.

**확장 컨텍스트 무효**

- 발표 중에 확장 프로그램이 다시 로드되거나 제거되면(예: '파일 URL에 대한 액세스 허용' 토글 변경) 페이지에 남은 발표 스크립트는 확장과 통신할 수 없다. 이때 `P`처럼 확장을 부르는 동작이 "Extension context invalidated"류로 실패하면 HUD에 새로고침 안내 토스트를 띄우고 2초 뒤 발표를 끝내며 문서를 원래대로 되돌린다.
- 이전 발표의 표시(`data-podium-active`)가 남은 페이지에 다시 실행하면 발표와 인쇄 모두 `context-invalid`로 거절하고 "페이지를 새로고침한 뒤 다시 실행"을 안내한다. 이전 상태를 복원하려 하지 않는다.

## 10. 파서 인터페이스

`src/shared/convention.ts`가 제공한다. 모듈 최상위에서 DOM이나 `chrome.*`에 접근하지 않는다. 값 파서는 DOM 없이 Node에서도 돈다.

### 10.1 값 파서

| 함수 | 반환 | 잘못된 값 |
|---|---|---|
| `parseAspect(value: string)` | `{ w, h, canvasWidth, canvasHeight }` | `null` |
| `parseTransition(value: string)` | `"none" \| "fade" \| "slide"` | `null` |
| `parseStepKey(value: string)` | `{ key: number \| null, valid: boolean }`. `key`가 `null`이면 "값 없음"(자동 번호) | `{ key: null, valid: false }` |
| `normalizeTitle(value: string)` | 앞뒤 공백을 자르고 연속 공백을 하나로 바꾼 문자열 | 해당 없음 |

### 10.2 `parseDeck(root: ParentNode): Deck`

`root`는 보통 `document`다. 요소를 넘기면 그 하위의 `section.slide`만 모으고, 덱 속성은 그 요소가 속한 문서의 `<body>`에서 읽는다.

```ts
interface Deck {
  aspect: { w: number; h: number; canvasWidth: number; canvasHeight: number };
  transition: "none" | "fade" | "slide";       // 덱 기본 전환
  slides: Slide[];                             // 발표 대상 슬라이드(data-skip 제외), 문서 순서
  skipped: Element[];                          // data-skip 슬라이드 요소, 문서 순서
  warnings: { code: WarningCode; message: string }[];
}

interface Slide {
  element: Element;                            // section.slide 요소 참조
  number: number;                              // 발표 순번(1부터)
  title: string;                               // 6.1
  notes: string;                               // 6.2, 노트가 없으면 ""
  transition: "none" | "fade" | "slide";       // 이 슬라이드로 들어올 때의 전환
  steps: { element: Element; key: number; step: number }[]; // 6.4, 문서 순서
  stepCount: number;                           // 실제 단계 수(0이면 단계 없음)
}
```

- `slides`와 `skipped`가 모두 비어 있으면 "슬라이드를 찾지 못함", `slides`만 비어 있으면 "모든 슬라이드가 `data-skip`"이다(4장 5번).
- 중첩된 `section.slide`는 `slides`와 `skipped` 어디에도 들어가지 않는다.
- `skipped`는 런타임이 제외 슬라이드에 `data-podium-skip`를 붙이는 데 쓴다.

## 11. 예시

```html
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>분기 보고</title></head>
<body data-aspect="4:3" data-transition="fade">
  <section class="slide">
    <h1>3분기 보고</h1>
    <aside class="notes">인사</aside>
  </section>
  <section class="slide" data-title="핵심 지표" data-notes="숫자는 반올림" data-transition="slide">
    <h2>매출과 이용자</h2>
    <p data-step>매출 12% 증가</p>
    <p data-step>이용자 8% 증가</p>
    <aside class="notes">전년 동기 대비</aside>
  </section>
  <section class="slide" data-skip><h2>예비 자료</h2></section>
</body>
</html>
```

이 덱을 파싱한 결과는 다음과 같다.

- `aspect`: `{ w: 4, h: 3, canvasWidth: 1440, canvasHeight: 1080 }`, `transition`: `"fade"`, `warnings`: 없음.
- 슬라이드 1: 제목 `3분기 보고`(첫 `h1`), 노트 `인사`, 전환 `fade`, 단계 0.
- 슬라이드 2: 제목 `핵심 지표`, 노트 `숫자는 반올림\n전년 동기 대비`, 전환 `slide`, 단계 2(키 1, 2).
- `skipped`: 세 번째 `section.slide` 하나.
