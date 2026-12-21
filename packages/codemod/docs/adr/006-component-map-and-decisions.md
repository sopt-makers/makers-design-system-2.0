# 006 컴포넌트 맵과 디자이너 결정 파일 형식

## 맥락

컴포넌트는 토큰처럼 값을 비교해서 맵을 만들 수 없습니다. v1 `@sopt-makers/ui`와 v2 `@sopt-mds/ui`는 이름, prop, 기본값이 다르고, 일부는 구조(compound, 훅)가 바뀌었습니다.
그래도 판정은 토큰과 같이 데이터만 보고 결정적으로 해야 하고, 디자이너가 정한 것과 API가 1:1로 대응하는 것을 구분해야 합니다.

## 결정

`src/maps/v1/ui@2.11.0.json`은 v1 d.ts를 타입 검사기로 읽어 컴포넌트가 직접 선언한 prop과 문자열 리터럴 값을 담습니다. HTML 속성은 빠지고 그대로 통과합니다.
`src/maps/component-map.json`은 개발자가 씁니다. 이름, prop, 값이 1:1로 대응하는 것(auto)과 코드를 직접 고쳐야 하는 것(manual: hook, compound, structure, logic)을 적습니다.
`decisions.json`의 `component`에는 디자이너가 정한 prop·값 대응(decided)을 적습니다.
v2에 대응이 없고 당분간 만들지 않는 컴포넌트(Skeleton, Tooltip 등)는 맵에 `keep`으로 적고 v1을 그대로 씁니다. 디자이너 결정에서도 `to: "keep-v1"`로 "이 요소는 v1으로 둔다"고 답할 수 있습니다.
prop 하나를 바꾸는 것으로 끝나지 않는 결정은 맵의 `when`(다른 prop이 참일 때만 값을 넘김), `add`(prop을 함께 씀), `rest`(적지 않은 값을 undecided 대신 manual로)로 적습니다.
판정 순서는 맵 → 결정 → undecided입니다. 스냅샷에 있는데 둘 다 없으면 디자이너 결정이 필요한 것으로 봅니다. prop을 생략한 요소도 v1 기본값으로 판정하고, 옮긴 값이 v2 기본값과 다르면 prop을 씁니다.

## 검토한 대안

한 파일에 모두 두고 디자이너 항목에만 `source`를 붙이는 방법은 토큰 쪽(맵은 증명, 결정은 약속)과 구조가 달라져서 택하지 않았습니다.
v1 기본값과 v2 기본값을 번들 코드에서 자동으로 읽는 방법은 v1 번들이 압축돼 있어 맵에 직접 적었습니다. 판정 표 스냅샷으로 리뷰합니다.

## 결과

테스트가 맵·결정의 v1 참조가 스냅샷에 있는지, v2 대상(컴포넌트, prop, 값, 기본값)이 `@sopt-mds/ui` 타입을 통과하는지, 결정이 맵과 겹치지 않는지 확인합니다.
v1 prop·값마다 무엇이 되는지는 `test/__snapshots__/component-table.txt`에 남고, 맵이나 결정을 바꾸면 이 표의 diff로 리뷰합니다.
v1 스냅샷은 `pnpm --filter @sopt-mds/codemod v1:snapshot`으로 다시 만듭니다. 기준은 crew가 실제로 설치하는 2.11.0(`^2.10.2`가 lockfile에서 풀린 버전)이고, 2.10.2와 2.8.9(playground)가 그 부분집합인지 확인합니다.
