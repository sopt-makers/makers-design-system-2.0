# color-import

v1 `import { colors } from "@sopt-makers/colors"`의 참조(`colors.gray10`)를 판정하고, 바꿀 수 있는 것은 v2 `colors` 값(`colors.fg.neutral.bold`)으로 바꿉니다.

| 위치 | 용도 | 상태 |
|---|---|---|
| 태그 템플릿 `css```, `styled.x``` | `${}` 앞 CSS 속성 | 감싸는 셀렉터(`&:hover {`) |
| 객체 스타일 값 (emotion `css({})`, stitches `styled()`, `style={{}}`) | 키 | 바깥 객체 키(`"&:hover"`) |
| 객체 값 안의 템플릿 문자열 `` `1px solid ${colors.x}` `` | 키 | 바깥 객체 키 |

다음은 바꾸지 않고 manual로 남깁니다: 삼항·논리식, 함수 보간과 함수 인자, 변수에 담은 값, `colors[key]`, JSX prop, `box-shadow` 같은 용도 미정 속성.

fixture: `emotion-template`, `emotion-object`, `stitches-object`
