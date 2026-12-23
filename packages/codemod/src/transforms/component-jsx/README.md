# component-jsx

v1 `@sopt-makers/ui`에서 import한 컴포넌트의 참조를 판정하고, 바꿀 수 있는 JSX 요소는 v2 `@sopt-mds/ui` 컴포넌트로 바꿉니다. 판정 기준은 [대응표와 디자이너 결정](../../maps/component-map.json)이고, 판정은 `src/core/component.ts`가 합니다.

| 참조 | 처리 |
|---|---|
| JSX 요소 `<Button size="lg">` | 요소 하나를 판정해 바꿀 수 있으면 태그 이름과 prop을 바꿉니다 |
| 하위 컴포넌트 `<Dialog.Title>` | manual(compound). 같은 컴포넌트 요소 안에 있으면 바깥 요소 한 건으로 셉니다 |
| 훅 호출 `useToast()`, Provider | manual(hook) |
| 래퍼 `const Wide = styled(Button)` | `<Wide>` 요소가 모두 바뀔 수 있을 때만 `styled(ActionButton)`과 요소 prop을 함께 바꿉니다. 하나라도 막히면 나머지는 manual(shared-wrapper). export한 래퍼는 manual(non-jsx) |
| JSX 밖 참조 `typeof Button`, 변수, `styled(Button).withConfig()` | manual(non-jsx) |
| v2에 대응이 없는 컴포넌트 `<Skeleton>` | 바꾸지 않고 v1 유지로 셉니다(비율에 넣지 않음) |

요소는 prop 하나라도 막히면 바꾸지 않습니다. 막히는 경우는 대응이 없는 prop이나 값(undecided), `{...props}`, 값별로 바꾸는 prop에 식을 넘긴 경우(`theme={x}`), 맵에 manual로 적은 prop입니다.
생략한 prop은 v1 기본값으로 판정합니다. 옮긴 값이 v2 기본값과 다르면 prop을 써 줍니다(예: Toggle 생략 → `size="large"`).
대응표의 `when`은 다른 prop이 참일 때만 값을 넘기고(`helperText={isError ? errorMessage : undefined}`, 그 prop이 없으면 manual), `add`는 prop을 함께 씁니다(`maxLength` → `maxLength showCount`).

바꾸지만 결과를 확인해야 하는 곳에는 `check`를 붙입니다. 래퍼에 `:hover`나 `:active` 스타일이 있으면 `wrapper-state`(v2 셀렉터의 우선순위가 더 높아 래퍼 색이 밀릴 수 있음), 대응표에 `check`를 적은 prop은 그 사유(`onSubmit` → `search-click`)입니다.

JSX는 원본 문자열에서 바뀌는 위치만 고칩니다. recast로 다시 찍으면 `return ( <JSX> )` 안의 빈 줄이 사라지기 때문입니다.

import 처리(`src/core/imports.ts`)

- v2 import는 v1 `@sopt-makers/ui` import 바로 뒤에 추가하고, 기존 `@sopt-mds/ui` import가 있으면 거기에 합칩니다
- 같은 이름의 v1 참조가 남으면 v2를 별칭(`Tag as MdsTag`)으로 가져옵니다
- 바꾸지 못한 v1 참조가 없을 때만 v1 지정자를 지웁니다

fixture: `rename-props`, `defaults`, `decided`, `addon`, `alias`, `imports`, `wrapper`, `textarea`, 바뀌면 안 되는 것 `keep`, `manual`
