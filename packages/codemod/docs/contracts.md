# codemod 계약 (초안)

`token`과 `component` 명령이 함께 지킬 약속입니다. 두 명령과 리포트는 구현했고, **미결**로 표시한 항목은 바뀔 수 있습니다.

## 1. 마커 주석 (선택 기능)

기본은 꺼짐이고 아직 구현하지 않았습니다. **미결이고, 필요가 생기면 추가**합니다. 형식 후보는 다음과 같습니다.

```
mds-migrate(<rule>): <사유 코드> [<결정 id>]
```

- 템플릿 CSS 안에서는 `/* */`, JS에서는 `//`를 씁니다.
- JSX 자식 위치의 `{/* */}`와 "같은 마커"의 기준은 추가할 때 정합니다.

## 2. 리포트 JSON v0

`--report <경로>`를 줬을 때만 씁니다. 기본으로는 파일을 만들지 않습니다. 경로는 변환 대상 레포 밖으로 지정해 주세요. 최소 필드만 정합니다.

```json
{
  "tool": "mds-migrate",
  "version": "0.0.0",
  "repo": "owner/name",
  "commit": "<sha>",
  "generatedAt": "<ISO 8601>",
  "dry": true,
  "summary": { "auto": 0, "decided": 0, "undecided": 0, "manual": 0 },
  "items": [
    {
      "file": "src/Box.tsx",
      "line": 1,
      "rule": "<rule>",
      "status": "auto | decided | undecided | manual",
      "reason": "<사유 코드>",
      "v1": "<v1 토큰>",
      "usage": "<fg | bg | stroke, 읽었을 때만>",
      "state": "<default | hover | pressed | disabled | focused, 읽었을 때만>",
      "v2": "<v2 토큰, 있을 때만>",
      "decisionId": "<decided일 때만>",
      "value": "<decided일 때만: same | changed (decisions.json의 값 변화)>",
      "check": "<바꿨지만 사람이 확인할 때만: 확인 코드>"
    }
  ]
}
```

`status`는 한 지점을 어떻게 처리했는지를 나타내고, 각 규칙이 변환 지점마다 하나씩 기록합니다. `auto`와 `decided`만 소스를 바꿉니다. `undecided`와 `manual`은 "다음에 누가 움직이는가"로 나눕니다. 터미널 요약에는 마지막 열의 이름으로 보입니다.

| status | 뜻 | 예 | 다음에 누가 무엇을 하나 |
|---|---|---|---|
| `auto` | 값이 같다고 증명되어 자동으로 바꿨습니다 | 용도와 상태에 맞고 값이 같은 semantic 토큰이 하나뿐인 경우 | 없음 (자동 변환) |
| `decided` | 디자이너가 정한 대로 바꿨습니다. `value`가 `changed`면 화면 값이 달라집니다 | gray400 글자 → `fg.neutral.subtle` (Q3) | 개발자가 `changed` 항목의 화면을 확인 (디자이너 결정대로 변환) |
| `undecided` | 토큰과 용도는 알아냈지만 디자이너 결정이 없어서 바꾸지 않았습니다 | v2에 같은 값이 없는 `orangeAlpha100` 배경 | 디자이너가 결정하고 `decisions.json`에 추가 (디자이너 결정 필요) |
| `manual` | 코드 모양 때문에 도구가 토큰이나 용도를 읽지 못했습니다 | 삼항 안의 토큰, `box-shadow` | 개발자가 코드를 직접 고침 (코드 직접 확인) |

사유 코드(`reason`)

- `auto`: `same-value`, `mapped`(이름이 같은 v2 아이콘)
- `decided`: `decision`(token 결정), `equivalence`(같은 값으로 본 결정)
- `undecided`: `many-candidates`(같은 값 후보 여럿), `no-candidate`(용도·상태에 맞는 같은 값 없음), `no-counterpart`(v2에 같은 값이 전혀 없음), `no-style`(같은 모양의 v2 글자 스타일 없음), `no-icon`(대응하는 v2 아이콘 없음)
- `manual`: `unknown-token`, `unknown-property`, `ambiguous-property`, `mixed-state`, `dynamic`, `indirect`, `conditional`, `unsupported-position`, `v1-component`(v1 컴포넌트의 prop으로 넘긴 아이콘)

확인 코드(`check`): 소스는 바꿨지만 사람이 볼 곳입니다. status와 건수는 그대로입니다.

- `conditional-state`: 조건식 값이라 기본 상태로 판정했습니다(token)
- `icon-stroke`: v2 아이콘은 선이 아니라 면으로 그려서 `stroke`를 주면 두꺼워집니다(token)
- `icon-size`: 크기를 안 정한 v1 아이콘은 부모 폭을 채우고 v2는 24px입니다(token)
- `wrapper-state`: `styled()` 래퍼에 직접 쓴 `:hover`, `:active` 스타일이 v2 스타일에 밀릴 수 있습니다(component)
- `search-click`: v2 SearchField는 돋보기를 눌러 검색할 수 없고 Enter로만 검색합니다(component)

component 명령(`component-jsx`)

- 항목은 JSX 요소, 하위 컴포넌트 요소, 훅 호출, JSX 밖 참조 하나씩입니다. 하위 컴포넌트가 같은 컴포넌트 요소 안에 있으면 바깥 요소 한 건으로 셉니다.
- `v1`: 컴포넌트 이름(`Button`, `Dialog.Title`, `useToast()`). 막힌 요소는 막힌 prop을 붙입니다(`Button theme=white`, `Button {...}`, 생략한 prop은 `Button theme=white (생략)`). 래퍼 요소는 래퍼 이름을 붙입니다(`Button (Wide)`).
- `v2`: v2 컴포넌트와 새로 쓰거나 값이 바뀐 prop(`ActionButton size=large variant=secondary`).
- `decisionId`: 쓰인 결정 id를 쉼표로 잇습니다. 하나라도 `changed`면 `value`는 `changed`입니다.
- 사유 코드: `auto`는 `mapped`, `decided`는 `decision`, `undecided`는 `no-mapping`, `manual`은 대응표의 사유(`hook`, `compound`, `structure`, `logic`, `other`)와 `spread`, `dynamic-value`(값별로 바꾸는 prop에 식), `non-jsx`(JSX 밖 참조), `shared-wrapper`(같은 styled 래퍼의 다른 요소가 막힘)입니다.
- v2에 대응이 없어 v1을 그대로 쓰는 요소는 항목을 만들지 않고 파일 기록의 `kept`(컴포넌트 이름 목록)에 남깁니다. `summary`와 `items`에는 들어가지 않습니다.

- **미결**: `repo`는 git remote origin의 `owner/name`을 쓰고, remote가 없으면 폴더 이름을 씁니다. worktree로 돌리면 폴더 이름이 임의라서, 리포트를 합칠 때 레포를 구분할 수 없기 때문입니다.

## 3. CLI

```
mds-migrate token <경로> [--dry] [--report <파일>]
mds-migrate component <경로> [--dry] [--report <파일>]
mds-migrate --list
```

예시

```
mds-migrate token ./src --dry --report ~/mds-report/token.json
```

터미널 요약은 옵션과 관계없이 항상 출력합니다. 규칙별 처리·변경 파일 수, status별 건수와 다음 담당, 값이 바뀌는 decided 건수, undecided/manual 사유별 건수를 보여 줍니다.

Node 22.12 이상이 필요합니다. 빌드된 규칙(`dist/transforms/*/index.js`)이 ES 모듈이고 jscodeshift가 `require`로 읽기 때문입니다(22.11에서는 `require() of ES Module` 오류).

각 명령은 `src/transforms`에서 그 명령의 규칙(모듈의 `command`, 없으면 `token`)을 이름순으로 모두 실행합니다. jscodeshift 기본 옵션은 `--parser=tsx --extensions=js,jsx,ts,tsx`이고, `**/*.d.ts`와 `**/node_modules/**`는 제외합니다.

| 옵션 | 동작 | 상태 |
|---|---|---|
| `--dry` | 소스 파일을 쓰지 않습니다. `--report` 파일은 씁니다 | 구현됨 |
| `--report <파일>` | 리포트 JSON을 저장합니다 | 구현됨 |
| `--list` | 규칙 목록을 출력합니다 | 구현됨 |
| `--print` | 소스 파일을 쓰지 않고 변환 결과를 출력합니다 | 필요할 때 추가 |
| `--only <규칙>` | 지정한 규칙만 실행합니다 | 필요할 때 추가 |

| 종료 코드 | 뜻 |
|---|---|
| 0 | 정상. undecided, manual이 있어도 0입니다 |
| 1 | 규칙 오류(파싱 실패 포함), 처리 파일 수와 기록 수 불일치, 잘못된 명령 |
| 2 | 경로가 없거나 규칙을 불러오지 못함 |
