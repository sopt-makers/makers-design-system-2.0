# color-stitches-token

stitches 스타일 객체 안의 v1 테마 토큰 문자열(`"$gray10"`, `"1px solid $gray600"`)을 판정하고, 바꿀 수 있는 것은 v2 `colors` 값으로 바꿉니다. crew `stitches.config.ts`가 v1 colors를 `theme.colors`에 펼쳐 넣으므로 `$gray10`은 v1 값입니다.

- `"$gray10"` → `colors.fg.neutral.bold`
- `"1px solid $gray600"` → `` `1px solid ${colors.stroke.neutral.default}` ``. 바꾸지 못한 토큰은 `$x` 그대로 둡니다
- 용도는 키, 상태는 바깥 객체 키(`"&:hover"`, `"&&:active"`, `"&:disabled"`)로 읽습니다

v1에 없는 이름(`$black60_trans`, `$4`)은 건드리지 않습니다. 삼항, JSX prop(`color="$gray200"`), 기본 인자, 동적 셀렉터 키, `box-shadow`·`fill`은 manual로 남깁니다. 테마 정의(`stitches.config.ts`)와 `var(--colors-*)`는 바꾸지 않습니다.

fixture: `basic`, `shorthand`, `states`, `manual`
