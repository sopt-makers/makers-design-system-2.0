# icon-import

v1 `@sopt-makers/icons`의 아이콘을 v2 `@sopt-mds/icons`로 바꿉니다. 이름만 바뀌므로 놓인 자리와 관계없이 모든 참조를 바꿉니다.

이름은 이름 결정(`IconMessageSquare` → `IconMessageOutlined`), 같은 이름(`IconCheck`), `Outlined`를 붙인 이름(`IconTrash` → `IconTrashOutlined`) 순서로 찾습니다.

바꾸지 않는 것

- v1 컴포넌트의 prop으로 넘긴 아이콘(`<Button RightIcon={IconX}>`): v2 아이콘이 v1 prop 타입에 맞지 않습니다. `component`를 먼저 실행하면 남은 아이콘을 바꿀 수 있습니다
- 다시 export한 아이콘(`export { IconX }`): 다른 파일이 씁니다

바꾸고 확인할 곳으로 표시하는 것

- `icon-size`: v1은 크기가 없어 부모 폭을 채우고, v2는 24px입니다. 부모 CSS(`svg { width }`)로 크기를 정했으면 괜찮습니다
- `icon-stroke`: v2는 면으로 그려서 `stroke`를 주면 두꺼워집니다. 다른 파일의 CSS가 주는 `stroke`는 찾지 못합니다

fixture: `basic`, `path-stroke`
