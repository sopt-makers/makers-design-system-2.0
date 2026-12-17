# 005 v2 출력 형태와 규칙 단위

## 맥락

crew는 emotion 없이 stitches만 씁니다. v1은 `'$gray10'` 테마 토큰 문자열(약 135개 파일)과 `colors.gray10` import 참조(10개 파일)로 쓰입니다. 그리고 이미 37개 파일이 v2 `colors.fg.neutral.bold`를 stitches 값으로 씁니다.
stitches.config가 v1 colors를 `theme.colors`에 펼치고, `globals.css`가 그 CSS 변수(`--colors-*`)를 36번 씁니다.

## 결정

v1 참조는 모두 v2 TS 값 참조(`colors.fg.neutral.bold`)로 바꿉니다. `'1px solid $gray600'`은 `` `1px solid ${colors.stroke.neutral.default}` ``가 됩니다.
규칙은 라이브러리가 아니라 참조 종류로 나눕니다. `color-import`는 v1 colors import 참조(emotion 템플릿·객체, stitches 객체, style 객체)를, `color-stitches-token`은 `'$v1'` 문자열을 다룹니다. 판정, import, 리포트는 `src/core`를 같이 씁니다.

## 검토한 대안

테마 토큰 문자열(`'$fg-neutral-bold'`)은 diff가 작고 SEED와 같지만, 제품의 stitches.config를 바꿔야 합니다. CSS 변수는 crew가 design-tokens CSS를 로드하는지 확인하지 못했고, base 색 TS/CSS가 2건 어긋납니다.
`color-emotion`/`color-stitches`로 나누면, emotion 규칙이 stitches 파일의 `colors.X`도 바꾸게 되어 이름과 동작이 어긋납니다.

## 결과

제품 설정과 v1 테마는 건드리지 않습니다. 테마와 `globals.css`의 v1 변수는 v1 참조가 모두 사라진 뒤 따로 정리합니다.
새 스타일 방식(예: panda)은 `src/transforms/<이름>/`에 사용처를 찾는 어댑터와 fixture만 추가하면 빌드, `--list`, `token`에 자동으로 들어갑니다.
