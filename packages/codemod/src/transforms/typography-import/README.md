# typography-import

v1 `fontsObject.BODY_2_16_R`(fonts 2.x)과 `fonts.BODY_16_R`(fonts 1.x)을 v2 `typography.body1`로 바꿉니다.

굵기, 크기, 행간, 자간이 모두 같은 v2 스타일이 있으면 `auto`, `decisions.json`의 `typography`에 짝지은 v2 스타일(`style`)이 있거나 속성 결정(`attribute`)을 적용한 뒤 모두 같으면 `decided`, 그래도 없으면 `undecided`(`no-style`)입니다.

v1 `fonts`는 CSS 문자열이고 v2는 객체라서, 결과가 같은 두 자리에서만 바꿉니다.

- 객체 펼치기: `{ ...fontsObject.X }`
- emotion `` css`` ``, `` styled.x`` `` 안에서 한 줄을 통째로 차지하는 보간: `${fonts.X};`

`font: ${fonts.X}`(v1에서도 잘못된 CSS), JSX prop, 일반 템플릿 문자열은 `manual`로 남깁니다. `fontBase`는 v1 그대로 둡니다.
`typography`라는 이름이 이미 있으면 `mdsTypography`로 가져옵니다.

fixture: `emotion-template`, `object-spread`, `manual`
