# 004 토큰 맵과 디자이너 결정 파일 형식

## 맥락

판정 순서는 (1) 값, 용도, 상태가 맞는 같은 값 후보가 1개면 auto, (2) 없으면 조건(v1 이름, 용도, 문맥)이 맞는 디자이너 결정(decision), (3) 둘 다 없으면 남김(blocked 또는 unresolved)입니다. 상태 판정은 다음 PR에서 구현합니다.
결정은 auto가 없는 곳을 채우는 역할입니다. 값은 같지만 의미가 틀린 후보(예: gray700 fg → `fg.neutral.ghostDisabled`)는 상태 판정에서 auto가 되지 않으므로 결정으로 넘어갑니다.
classify와 scan이 이 순서를 데이터만 보고 따를 수 있어야 하고, 매핑은 사람이 아니라 값이 정해야 합니다.

## 결정

`src/maps/token-map.json`은 v1 스냅샷(`src/maps/v1/*.json`)과 `@sopt-mds/design-tokens` semantic 토큰을 값으로 비교해 생성합니다. v1 토큰마다 다음 넷 중 하나로 분류합니다.

- `same-one`: 같은 값 후보가 1개
- `same-many`: 같은 값 후보가 여러 개
- `no-same-value`: semantic에는 같은 값이 없고 base에는 있음
- `no-counterpart`: base에도 같은 값이 없음

`src/maps/decisions.json`은 디자이너가 내린 결정이고 zod 스키마로 검증합니다. 색 결정의 키는 `(v1 이름, 용도, 문맥)`이고, 글자 결정은 속성 하나를 바꾸는 규칙입니다. 규칙을 적용한 뒤 네 속성이 모두 같은 스타일만 매칭합니다.

화면을 그대로 두는 것이 기본이고, 의미가 맞는 토큰 중 같은 값이 없으면 디자이너가 의미 쪽으로 정합니다(Q2, Q3, Q6이 값이 바뀌는 결정).

## 검토한 대안

v1 패키지를 devDependency로 두는 방법은 fonts 두 버전을 alias로 설치해야 하고 테스트할 때마다 서드파티 코드를 실행해서 택하지 않았습니다.
생성기를 Node 타입 스트리핑으로 실행하는 방법은 design-tokens 소스가 확장자 없이 import해서 쓸 수 없었습니다.

## 결과

맵은 커밋하고, `pnpm --filter @sopt-mds/codemod maps:update`로 갱신합니다. 다시 생성한 결과가 커밋된 파일과 다르면 테스트가 실패합니다.
결정을 추가할 때는 `decisions.json`에 항목을 넣고 출처 질문 번호와 값 변화 여부(`same`/`changed`)를 적습니다. 테스트가 v2 토큰이 실제로 있는지와 값 변화 표시가 맞는지를 확인합니다.
