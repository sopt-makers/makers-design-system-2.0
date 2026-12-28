# color-import

v1 `import { colors } from "@sopt-makers/colors"`의 참조(`colors.gray10`)를 판정하고, 바꿀 수 있는 것은 v2 `colors` 값(`colors.fg.neutral.bold`)으로 바꿉니다.

| 위치 | 용도 | 상태 |
|---|---|---|
| 태그 템플릿 `css```, `styled.x``` | `${}` 앞 CSS 속성 | 감싸는 셀렉터(`&:hover {`) |
| 객체 스타일 값 (emotion `css({})`, stitches `styled()`, `style={{}}`) | 키 | 바깥 객체 키(`"&:hover"`) |
| 객체 값 안의 템플릿 문자열 `` `1px solid ${colors.x}` `` | 키 | 바깥 객체 키 |
| playground 공용 `Text`(`components/common/Text`)의 `color` prop | 글자색 | 기본 |

삼항·논리식(`a ? colors.x : colors.y`, `a && colors.x`, `a ?? colors.x`)의 값 쪽과 템플릿 보간 `${(p) => ...}`는 식이나 함수가 놓인 자리로 판정합니다. 상태는 셀렉터로만 읽으므로 조건(`disabled ? ...`)은 보지 않습니다. 그래서 같은 값·용도의 다른 상태 토큰이 있거나 기본 상태용 결정을 썼으면 바꾸되 `check: "conditional-state"`를 붙여 확인할 곳에 올립니다.

다음은 바꾸지 않고 manual로 남깁니다: 삼항·논리식의 조건 쪽, 함수 인자, 변수에 담은 값, `colors[key]`, 그 밖의 JSX prop, `box-shadow` 같은 용도 미정 속성.

import 처리(`src/core/imports.ts`, color-stitches-token도 같이 씀)

- v2 `import { colors } from "@sopt-mds/design-tokens"`를 추가합니다. 이미 v2 `colors`를 import했으면 그 이름을 쓰고, 기존 design-tokens import 문이 있으면 거기에 합칩니다
- 바꾸지 못한 v1 참조가 남아 `colors` 이름이 겹치면 v2를 `colors as mdsColors`로 가져옵니다
- 바꾸지 못한 v1 참조가 없을 때만 v1 `colors` 지정자를 지우고, 남는 지정자가 없으면 import 문을 지웁니다. 그 import가 파일의 첫 문장이면 위쪽 주석(라이선스, eslint-disable 등)은 다음 문장으로 옮깁니다

fixture: `shared-text`, `emotion-template`, `conditional`, `emotion-object`, `stitches-object`, `imports-partial`, `imports-existing-v2`, `imports-merge`
