# 컴포넌트 마이그레이션 도구 인수인계

`mds-migrate component`(v1 `@sopt-makers/ui` → v2 `@sopt-mds/ui` 컴포넌트 변환 도구)를 만든 과정과 현재 상태, 남은 일을 정리한 문서입니다.
맥락 없이 이 문서만 읽고 이어서 작업할 수 있게 썼습니다. 새 세션의 Claude에게는 "packages/codemod/docs/handoff.md를 읽고 이어서 작업해 줘"라고 시작하면 됩니다.

> Claude에게: 작업을 시작하기 전에 [9장의 규칙](#규칙-원래-작업자의-요청-커스터마이징-가능)을 작업자에게 보여 주고, 그대로 따를지 바꿀지 먼저 물어봐 주세요.

기준 시점: 2026-12-22, 브랜치 `feat/codemod-component-cli`

## 1. 먼저 읽을 것

| 순서 | 문서 | 내용 |
|---|---|---|
| 1 | 이 문서 | 전체 흐름, 결정, 남은 일 |
| 2 | [README.md](../README.md) | 사용법, 명령, 결과 읽기 |
| 3 | [docs/contracts.md](./contracts.md) | 리포트 JSON 형식, status와 사유 코드 |
| 4 | [ADR 006](./adr/006-component-map-and-decisions.md) | 컴포넌트 대응표와 디자이너 결정 파일 형식 |
| 5 | [ADR 007](./adr/007-component-element-unit.md) | 요소 단위 판정, 래퍼, 문자열 편집 출력 |
| 6 | [component-jsx README](../src/transforms/component-jsx/README.md) | 변환 규칙이 무엇을 바꾸고 무엇을 남기는지 |
| 7 | [ADR 001~005](./adr/README.md) | 토큰 도구 때 정한 CLI, 테스트, 리포트 구조. 컴포넌트 도구도 그대로 씁니다 |

## 2. 링크

| 무엇 | 링크 |
|---|---|
| 토큰 도구 PR (같은 흐름의 선례) | [#111 뼈대](https://github.com/sopt-makers/makers-design-system-2.0/pull/111), [#114 맵과 디자이너 결정](https://github.com/sopt-makers/makers-design-system-2.0/pull/114), [#117 판정 함수와 CLI](https://github.com/sopt-makers/makers-design-system-2.0/pull/117) |
| 컴포넌트 PR1 (머지됨) | [#119 v1 → v2 컴포넌트 대응표와 검증 추가](https://github.com/sopt-makers/makers-design-system-2.0/pull/119). squash 머지 커밋 `33e9ddd` |
| v2 Select | [#109 Select 컴포넌트 추가](https://github.com/sopt-makers/makers-design-system-2.0/pull/109) (머지됨) |
| 패키지 이름과 배포 의견 | [이슈 #110](https://github.com/sopt-makers/makers-design-system-2.0/issues/110) |
| 디자이너 결정 (Q13~Q28) | [노션: MDS v2 컴포넌트 마이그레이션 디자이너 결정 요청](https://app.notion.com/p/sopt-makers/MDS-v2-43676042aac2806fb354d86131cd7b26) (팀 워크스페이스, 댓글에 답과 이미지가 있음) |
| 원칙 문서 | [구글 문서: 컴포넌트 codemod 핵심 가이드](https://docs.google.com/document/d/1t-AdF4mROGAUmYboHeI1aJbf6cFqGU0YganegVcEe5I/edit?usp=sharing) |
| 사용처 (변환 대상) | [sopt-makers-frontend](https://github.com/sopt-makers/sopt-makers-frontend) `develop` 브랜치, `apps/crew`와 `apps/playground` |

PR1 작업 브랜치 `feat/codemod-component-map`은 머지 뒤 지웠습니다. 그 내용은 #119의 Commits와 Files 탭, 그리고 main의 `33e9ddd`에서 볼 수 있습니다.

## 3. 무엇을 만들었나

목표는 sopt-makers-frontend(crew, playground)에서 아래 명령을 돌리면 토큰 도구와 같은 형식의 요약이 나오고, 확실한 것만 v2로 바뀌는 것이었습니다.

```shell
node packages/codemod/dist/cli.js component <sopt-makers-frontend>/apps/<crew|playground> --dry --report <레포 밖 경로>.json
```

- **바꾸는 것**: 컴포넌트 이름, prop 이름과 값, 아이콘 prop을 요소로 감싸기(`LeftIcon={IconX}` → `leftAddon={<IconX />}`), 생략한 v1 기본값 옮기기, 디자이너 결정, `styled(Button)` 래퍼, import 정리
- **바꾸지 않고 알려 주는 것**: 훅(`useToast`), Provider, 하위 컴포넌트(`Dialog.Title`, `SelectV2.Root`), `{...props}`, 값별로 바꾸는 prop에 넘긴 식(`theme={x}`), JSX 밖 참조
- **v1 유지**: v2에 대응이 없는 컴포넌트(Skeleton, Tooltip, BottomSheet 등)는 그대로 두고, 비율에 넣지 않고 한 줄로만 보여 줍니다

status는 토큰과 같습니다. `auto`(1:1 대응), `decided`(디자이너 결정대로), `undecided`(결정 필요), `manual`(직접 수정)입니다.

### PR 구성

토큰 도구(#111 → #114 → #117)와 같은 순서로 나눴습니다.

| | 내용 | 상태 |
|---|---|---|
| PR1 | v1 스냅샷, 대응표(`component-map.json`), 디자이너 결정(`decisions.json`의 `component`), 검증 테스트, 판정 표, ADR 006 | #119 머지됨 |
| PR2 | 판정 함수, `component-jsx` 규칙, import 정리, CLI(`mds-migrate component`), fixture, ADR 007 | `feat/codemod-component-cli`에 커밋, push 전 |
| PR3 | `styled(X)` 래퍼, Q17과 Q18(`when`, `add`), `maxHeight` 직접 쓴 값(`rest`) | PR2와 같은 브랜치에 커밋, push 전 |

PR2와 PR3는 하나의 PR로 올리기로 했습니다. 래퍼, `when`, `add` 처리가 같은 파일에 섞여 있어서 나누면 중간 커밋의 테스트가 깨지기 때문입니다.

### `feat/codemod-component-cli`의 커밋 (main `33e9ddd` 위)

| 커밋 | 메시지 | 테스트 |
|---|---|---|
| `125e6c8` | feat(codemod): 대응표에 when, add, rest를 추가해 TextArea 결정(Q17~Q19)을 반영 | 151 통과 |
| `ecfc466` | refactor(codemod): 명령별로 규칙을 실행하도록 CLI와 import 도우미 일반화 | 151 통과 |
| `ad80df4` | feat(codemod): 컴포넌트 판정 함수와 component-jsx 규칙 추가 | 174 통과 |
| `979821e` | docs(codemod): component 명령 사용법과 ADR 007 추가 | 174 통과 |

커밋마다 그 커밋에 들어간 것만 남기고 build, test, typecheck를 돌렸습니다.

## 4. 파일 지도

```
packages/codemod/
├─ src/cli.ts                         명령 표(COMMANDS: token, component)와 인자 처리
├─ src/run.ts                         runCommand: 그 명령의 규칙을 jscodeshift로 돌리고 요약, 리포트, 종료 코드. 명령별 문구는 TEXT
├─ src/transforms/collect.ts          규칙 폴더 수집. 규칙 모듈의 command(없으면 token)를 읽음
├─ src/transforms/component-jsx/      컴포넌트 변환 규칙 (index.ts, README, __testfixtures__, __tests__)
├─ src/core/component.ts              judgeElement: JSX 요소 하나 → Verdict와 바꿀 내용
├─ src/core/imports.ts                ensureImport, removeImport, print (토큰 규칙과 같이 씀)
├─ src/core/site.ts                   status, 사유 코드, REASON_LABEL
├─ src/core/report.ts                 파일별 기록(MDS_LOG). kept = v1 유지 컴포넌트
├─ src/maps/component-map.json        개발자가 쓰는 대응표 (auto, manual, keep, when, add, rest)
├─ src/maps/component-map.schema.ts   대응표 스키마 (zod)
├─ src/maps/component.ts              lookupComponent, lookupProp, v1Defaults, isV2Default
├─ src/maps/decisions.json            디자이너 결정. component 배열
├─ src/maps/decisions.schema.ts       결정 스키마와 중복 검사
├─ src/maps/v1/ui@2.11.0.json         v1 컴포넌트 prop과 값 스냅샷 (scripts/snapshot-v1.ts로 생성)
├─ test/component-map.test.ts         대응표 검증, v2 타입 검사, 판정 표
├─ test/__snapshots__/component-table.txt  v1 prop과 값마다 무엇이 되는지 (리뷰는 이 표의 diff로)
└─ test/cli.test.ts                   CLI 스모크 (src와 dist 결과 비교 포함)
```

## 5. 주요 결정과 이유

### 데이터 (PR1, ADR 006)

- **대응표와 결정 파일을 나눴습니다.** 1:1로 대응하는 API 사실은 개발자가 `component-map.json`에, 디자이너가 정한 것은 `decisions.json`의 `component`에 적습니다. 토큰의 "맵은 증명, 결정은 약속" 구조와 같습니다.
- **판정 순서**는 맵 → 결정 → undecided입니다. 맵에 `rest`를 적은 prop은 undecided 대신 manual이 됩니다.
- **v1 스냅샷 기준은 2.11.0**입니다. crew의 `^2.10.2`가 lockfile에서 2.11.0으로 풀립니다. 2.10.2와 playground가 쓰는 2.8.9가 2.11.0의 부분집합인지 스크립트가 확인합니다.
- **생략한 prop도 v1 기본값으로 판정합니다.** 이름만 바꾸면 생략한 곳의 모양이 조용히 바뀌기 때문입니다. 옮긴 값이 v2 기본값과 같으면 prop을 쓰지 않습니다(`isV2Default`).
- **v2에 대응이 없는 컴포넌트는 `keep`(v1 유지)입니다.** 디자이너가 "더 이상 컴포넌트를 추가로 만들지 않는다"고 해서, "만들 계획이 있냐"는 질문은 빼고 v1을 계속 쓰기로 했습니다.
- **테스트가 대응표를 지킵니다.**
  - 맵과 결정의 v1 참조가 스냅샷에 있는지 확인합니다.
  - v2 대상(컴포넌트, prop, 값, `add` prop)이 `@sopt-mds/ui` 타입을 통과하는지 `ts.createProgram`으로 검사합니다.
  - 결정이 맵과 겹치면 실패합니다.

### 변환 (PR2, PR3, ADR 007)

- **요소 하나가 리포트 한 항목입니다.** prop 하나라도 막히면 요소 전체를 v1으로 둡니다. 일부만 바꾸면 v1과 v2 prop이 섞여 타입 오류가 나기 때문입니다.
- **import는 출처로 구분합니다.** `@sopt-makers/ui`에서 import한 바인딩만 봅니다. 다른 라이브러리의 `Button`은 건드리지 않습니다.
- **별칭**: 한 파일에서 일부 요소만 바뀌어 같은 이름의 v1이 남으면 v2를 `Tag as MdsTag`로 가져옵니다. v1 지정자는 그 컴포넌트의 v1 참조가 하나도 안 남을 때만 지웁니다.
- **v2 import는 v1 `@sopt-makers/ui` import 바로 뒤에 둡니다.** v1 import가 사라지면 그 자리에 들어가서 빈 줄이 흐트러지지 않습니다.
- **JSX는 원본 문자열에서 바뀌는 위치만 고칩니다.** recast로 다시 출력하면 `return ( <JSX> )` 안의 형제 요소 사이 빈 줄이 사라졌습니다. 지금은 태그 이름, prop 이름과 값, 추가와 삭제만 문자열로 바꾸고, import만 AST로 고칩니다.
- **compound는 바깥 요소 한 건으로 셉니다.** `SelectV2.Root` 안의 하위 요소를 다 세면 Select 하나가 5건이 되기 때문입니다.
- **`styled(X)` 래퍼**: `const Wide = styled(Button)`이면 `<Wide>` 요소가 모두 바뀔 수 있을 때만 `styled(ActionButton)`과 요소 prop을 함께 바꿉니다.
  - 하나라도 막히면 나머지는 `shared-wrapper`로 남깁니다.
  - export한 래퍼는 다른 파일을 볼 수 없어서 바꾸지 않습니다.
  - emotion(`` styled(X)`...` ``, `styled(X)({})`)과 stitches(`styled(X, {})`)를 모두 처리합니다.
- **명령 구분**: 규칙 모듈의 `export const command`로 나눕니다. `token`은 토큰 규칙만, `component`는 컴포넌트 규칙만 실행합니다.
- **changeset은 만들지 않습니다.** 패키지가 `private: true`이고, ADR 003에 "배포 승인 전에는 changeset을 만들지 않는다"고 적혀 있습니다. CI는 안내 댓글만 달고 막지 않습니다.

## 6. 디자이너 결정 (노션 Q13~Q28)

질문 번호는 토큰 질문 Q1~Q12에 이어집니다. 모두 답을 받았습니다.

| 질문 | 결정 | 반영 위치 |
|---|---|---|
| Q13 Button `theme` | white와 blue는 `variant="primary"`, black은 `secondary`, red는 `danger` | `decisions.json` `button-theme-*` |
| Q14 Button `rounded` | 지움 | `button-rounded` |
| Q15 Button `variant`(fill, outlined) | 지움 | `button-variant` |
| Q16 Tag `type="line"` | `type="subtle"` | `tag-type-line` |
| Q17 TextArea `errorMessage` | `error`와 `helperText`로 보여 줌. v1은 `isError`일 때만 보이므로 `helperText={isError ? errorMessage : undefined}` | 맵 `when`. `isError`가 없으면 manual |
| Q18 TextArea `maxLength` | 입력을 막고 글자 수를 보여 줌. `maxLength`를 두고 `showCount`를 붙임 | 맵 `add` |
| Q19 TextArea 높이 | v1 기본(130px까지 늘어남)은 v2 기본 동작으로. `fixedHeight`는 같은 높이를 유지 | `textarea-maxheight-default`, 맵 `fixedHeight` manual과 `maxHeight` `rest` |
| Q20 Tag `size="lg"` | `size="medium"` | `tag-size-lg` |
| Q21 Callout `type="warning"` | `variant="danger"` | `callout-type-warning` |
| Q22 CheckBox와 Radio `color`, Chip `iconColor` | 지움 | `checkbox-color`, `radio-color`, `chip-iconcolor` |
| Q23 TextField `topAddon`, `bottomAddon`, `rightAddon` | 지움 | `textfield-*addon` |
| Q24 Select 스크롤 | 지금 보이는 옵션 수를 유지. 새 메뉴는 디자이너가 정함 | 안내만 (SelectV2는 manual) |
| Q25 여러 줄 토스트 | v2 SnackBar 그대로 씀(두 줄 말줄임) | 안내만 (useToast는 manual) |
| Q26 커스텀 아이콘 토스트 | 가장 가까운 variant(`success`)로 | 안내만 |
| Q27 Dialog 정렬 | v2 기본 정렬 | 안내만 (Dialog는 manual) |
| Q28 Tab | 사용처 0곳이라 무시 | 없음 |

"확인만" 표의 항목(이름과 값이 1:1인 것)은 모두 문제없다는 답을 받았고, 맵에 auto로 들어 있습니다.

Q19 참고: v2 TextArea는 기본 최대 높이가 170px(CSS 변수 `--mds-textarea-max-height`)이고 `autoSize`를 주면 제한 없이 늘어납니다. crew와 playground의 `fixedHeight` 값 중 172, 176, 184, 189는 170을 넘어서 변수도 함께 바꿔야 합니다.

## 7. sopt-makers-frontend에 돌린 결과

sopt-makers-frontend `develop` `67df71d` 기준입니다.

### 버전

- `@sopt-makers/ui`: crew `^2.10.2`(2.11.0으로 풀림), playground `2.8.9`
- `@sopt-mds/ui`: 두 앱 모두 `^1.10.0`(설치된 버전 1.10.0, npm 최신 1.11.0)
- yarn 4.1.1, Node 22.12 이상, TypeScript 4.9.5

### `--dry` 결과

| | 전체 | 변환(auto + decided) | 직접 수정 | 원래 안 바꾸는 것을 뺀 비율 |
|---|---|---|---|---|
| crew | 62건 | 12건 = 7 + 5 (19%) | 50건 | 12/25 = 48% |
| playground | 183건 | 88건 = 25 + 63 (48%) | 95건 | 88/127 = 69% |

- undecided(디자이너 결정 필요)는 두 앱 모두 0건입니다.
- "원래 안 바꾸는 것"은 훅과 Provider(hook), 하위 컴포넌트(compound), 컴포넌트가 아닌 export(other)입니다. 도구가 처음부터 직접 수정으로 정한 것이라 분모에서 뺐습니다. playground에서 other까지 빼지 않으면 88/129 = 68%입니다.

- crew 직접 수정 50건: hook 25, compound 12, structure 11(대부분 Chip `active`), dynamic-value 2
- playground 직접 수정 95건: hook 36, compound 18, structure 13, spread 11, dynamic-value 8, non-jsx 5, other 2, shared-wrapper 1, logic 1
- playground에는 v1 유지 11곳(Skeleton 등)이 따로 있습니다

### 사용처 (래퍼 포함, crew와 playground 합계)

| v1 | 사용처 | 그중 `styled()`로 감싼 것 |
|---|---|---|
| Button | 72 | 21 |
| useToast | 36 | |
| SelectV2 | 29 | |
| Chip | 23 | 4 |
| Tag | 19 | 5 |
| useDialog | 18 | |
| TextArea | 13 | 11 |
| TextField | 7 | 6 |

노션과 #119 본문의 숫자(Button 51곳 등, develop `0d1f8a5` 기준)는 래퍼가 빠진 예전 숫자입니다.

### 타입 검증

로컬 sopt-makers-frontend에 `--dry` 없이 적용하고 각 앱에서 `tsc --noEmit -p .`를 돌렸습니다.
- 결과: crew 10개, playground 51개 파일이 바뀌었고, 오류는 변환 전 0건 → 변환 후 0건입니다.
- 바뀐 파일에 `variant='bogus'`를 넣으면 `tsc`가 잡는 것까지 확인했습니다.
- 확인 뒤 `git checkout .`으로 되돌렸습니다.

## 8. 남은 일

| 우선 | 할 일 | 메모 |
|---|---|---|
| 1 | `feat/codemod-component-cli` push와 PR 올리기 | base는 main. 본문은 #117 형식(개요, before/after, 사용법, 리뷰 포인트, 설계 판단, crew와 playground 실행 결과)을 참고하되 그대로 복사하지 않습니다. 7장의 숫자와 타입 검증 결과를 넣습니다 |
| 2 | 노션 사용처 숫자 고치기 | 7장의 래퍼 포함 숫자와 `67df71d` 기준으로 |
| 3 | Q24~Q28 안내 | Select, SnackBar(useToast), Dialog, Tab을 직접 옮길 때 따를 기준을 어디에 적을지 정합니다(README, 노션 등). 리포트에서 해당 manual 항목이 이 안내를 가리키게 할 수도 있습니다 |
| 4 | 화면 확인 | `decided`이면서 `changed`인 항목(playground 63건 등)은 모양이 바뀝니다. 앱을 띄워 눈으로 봅니다 |
| 5 | sopt-makers-frontend의 lint와 빌드 | 변환 뒤 sopt-makers-frontend의 eslint, prettier, `next build`는 아직 돌리지 않았습니다 |
| 선택 | Chip `active` → `Chip.Toggle` 자동 변환 | crew 직접 수정의 대부분입니다 |
| 선택 | `useToast().open({ icon, content })` → `useSnackBar().show({ variant, message })` 일부 자동 변환 | 커스텀 아이콘(ReactNode)은 v2에 없어서 manual로 남깁니다 |
| 나중 | 배포 | 별도 승인 뒤 `private: true`를 풀고 그때부터 changeset을 만듭니다 (ADR 003) |

## 9. 작업 방법

### 자주 쓰는 명령 (`packages/codemod`에서)

```shell
pnpm test          # vitest. cli.test.ts는 dist와 src를 비교하므로 build 뒤에 돌립니다
pnpm build         # dist/cli.js, dist/transforms/*
pnpm typecheck
pnpm v1:snapshot   # v1 스냅샷 다시 만들기
pnpm exec vitest run test/component-map.test.ts -u   # 판정 표 갱신 (diff로 리뷰)
```

루트에서는 `pnpm lint`(CI와 같은 `biome lint .`)를 돌립니다.

### 대응표나 결정을 바꿀 때

1. 1:1로 대응하는 것은 `component-map.json`, 디자이너가 정한 것은 `decisions.json` `component`에 적습니다. `source`에는 노션 질문 번호(Qn)를 적습니다.
2. `pnpm exec vitest run test/component-map.test.ts -u`로 판정 표를 갱신하고, `component-table.txt`의 diff를 확인합니다.
3. fixture 판정 스냅샷(`component-jsx/__tests__/__snapshots__`)도 바뀌었는지 봅니다.

### sopt-makers-frontend에서 확인하는 순서

1. `node dist/cli.js component <sopt-makers-frontend>/apps/<앱> --dry --report <레포 밖>/r.json`으로 요약과 리포트를 봅니다.
2. 타입까지 보려면 `--dry` 없이 적용하고, 그 앱 폴더에서 `node ../../node_modules/typescript/bin/tsc --noEmit -p .`를 돌립니다.
3. 끝나면 sopt-makers-frontend에서 `git checkout .`으로 되돌립니다. 그 레포에 변경을 남기지 않습니다.

### 규칙 (원래 작업자의 요청, 커스터마이징 가능)

아래는 원래 작업자가 정한 작업 방식입니다. **Claude는 작업을 시작하기 전에 작업자에게 이 규칙을 보여 주고, 그대로 따를지 바꿀지 먼저 물어봅니다.** 바꾸겠다고 하면 바꾼 규칙을 따릅니다.

- 커밋 메시지는 한 줄로 간결하게 씁니다.
- push와 PR 게시는 작업자가 직접 합니다. Claude는 커밋까지만 하거나, 요청받았을 때만 합니다.
- 새 브랜치를 만들기 전에 먼저 물어봅니다.
- PR 본문은 GitHub 편집 화면에 넣어 두기만 하고, 저장(게시)은 작업자가 합니다.
- 요청하지 않은 md 파일은 만들지 않습니다.

## 10. 주의할 점

- **recast 출력**: JSX를 AST로 바꿔서 다시 출력하면 괄호로 감싼 JSX의 빈 줄이 사라집니다. JSX는 문자열 편집(`editsOf`, `applyEdits`)을 유지합니다.
- **ast-types**: `JSXIdentifier`도 `Identifier`로 찾힙니다. `root.find(j.Identifier)`에서 JSX 태그를 빼야 합니다.
- **결과 순서**: jscodeshift 워커가 파일 결과를 쓰는 순서는 매번 다릅니다. 테스트에서 비교할 때는 파일과 줄 순으로 정렬합니다.
- **dist가 오래되면** `cli.test.ts`의 dist 스모크가 실패합니다. `pnpm build` 뒤 다시 돌립니다.
- **biome**: `biome check --write`를 `src` 전체에 돌리면 #117의 fixture와 테스트까지 바꿉니다(기존 포맷 경고가 있음). 바꾼 파일에만 돌립니다. CI는 `biome lint .`만 봅니다.
- **fixture**: sopt-makers-frontend 코드를 흉내 낸 예시라 설치되지 않은 패키지를 import합니다. 첫 줄에 `// @ts-nocheck`가 있어야 편집기 오류가 안 뜹니다. tsconfig는 `__testfixtures__`를 제외합니다.
- **`/tmp`에 받은 클론**: macOS가 오래된 파일을 지워서 망가질 수 있습니다. 비교용 클론은 새로 받거나 로컬 sopt-makers-frontend를 씁니다.
- **Button의 decided**: 생략한 `theme`(white → primary)도 디자이너 결정이라, 대부분의 Button이 `decided changed`로 셉니다.
- **노션 접근**: 노션 MCP가 개인 워크스페이스만 보는 경우가 있습니다. 팀 페이지는 브라우저(Claude in Chrome)로 읽었습니다.
- **GitHub**: `gh` CLI가 없던 환경이라 PR 상태는 GitHub REST API(curl)로 봤습니다. PR 본문은 Chrome 편집 화면에 붙여 넣었습니다(JS로 값을 넣으면 반영되지 않아 클립보드로 붙여 넣음).
- **Chromatic UI Tests**: main을 머지하면 이 PR과 상관없는 스토리 변경(Select, TopNavigation 등)으로 pending이 뜰 수 있습니다. Chromatic에서 baseline을 승인하면 됩니다.
