# @sopt-mds/codemod

v1 토큰(색, 글자, 아이콘)과 컴포넌트를 v2로 바꾸는 마이그레이션 도구

제품 레포에서 실행해요. Node 22.12 이상이 필요해요.

```shell
npx @sopt-mds/codemod@latest --list
```

```shell
npx @sopt-mds/codemod@latest <명령> <경로> <옵션>
```

| 명령 | 바꾸는 것 |
|---|---|
| `token` | v1 색과 글자 토큰(`@sopt-makers/colors`, `@sopt-makers/fonts`) → v2 `@sopt-mds/design-tokens`<br>v1 아이콘(`@sopt-makers/icons`) → v2 `@sopt-mds/icons` |
| `component` | v1 컴포넌트(`@sopt-makers/ui`) → v2 `@sopt-mds/ui` |

`<경로>`는 파일이나 폴더 하나예요.

## 사용 순서

1. v2 패키지를 설치해요. 도구는 import만 추가하고 설치하지 않아요.

   ```shell
   pnpm add @sopt-mds/design-tokens @sopt-mds/icons   # token
   pnpm add @sopt-mds/ui              # component
   ```

   `component`와 `token`을 모두 쓴다면 `component`를 먼저 실행해요. v1 컴포넌트의 prop으로 넘긴 아이콘(`<Button RightIcon={IconX}>`)은 컴포넌트가 v2로 바뀐 뒤에 바꿀 수 있어요.
   `component`를 쓰면 앱 진입점에서 `@sopt-mds/ui/index.css`도 import해 주세요.

2. `--dry`로 먼저 결과를 확인해요.

   ```shell
   npx @sopt-mds/codemod@latest token src --dry --report ~/mds-report/token.json
   ```

3. `--dry`를 빼고 실행해요. 파일을 바로 고치므로 커밋하지 않은 변경이 없는 상태에서 실행해 주세요.

   ```shell
   npx @sopt-mds/codemod@latest token src
   ```

4. 남은 항목과 값이 바뀐 화면을 확인해요.

## 옵션

- `--list`
  - 사용 가능한 규칙 목록을 보여줘요.
- `--dry`
  - 소스 파일을 쓰지 않아요. `--report` 파일은 써요.
- `--report <파일>`
  - 항목별 판정 결과를 JSON으로 저장해요. 대상 레포 밖 경로를 권해요.
  - 형식은 [contracts.md](./docs/contracts.md)에 있어요.
- `-h`, `--help`
  - 도움말을 보여줘요.

파서는 `tsx`로 고정이고 `js,jsx,ts,tsx` 파일을 검사해요. `d.ts`와 `node_modules`는 제외돼요.

## 규칙

명령은 자기 규칙을 모두 실행해요.

| 명령 | 규칙 | 바꾸는 것 |
|---|---|---|
| `token` | [`color-import`](./src/transforms/color-import/README.md) | v1 `colors` import 참조 (`colors.gray10`) |
| `token` | [`color-stitches-token`](./src/transforms/color-stitches-token/README.md) | stitches 테마 토큰 문자열 (`"$gray10"`) |
| `token` | [`typography-import`](./src/transforms/typography-import/README.md) | v1 글자 스타일 (`fontsObject.BODY_2_16_R`, `fonts.BODY_16_R`) |
| `token` | [`icon-import`](./src/transforms/icon-import/README.md) | v1 아이콘 (`IconTrash`) |
| `component` | [`component-jsx`](./src/transforms/component-jsx/README.md) | v1 컴포넌트 JSX 요소 (`<Button size="lg">`) |

`token`은 `var(--colors-*)`, hex 값, 테마 정의(`stitches.config.ts`)를 바꾸지 않아요.
`component`는 훅(`useToast`), Provider, 하위 컴포넌트(`Dialog.Title`)를 바꾸지 않고 직접 고칠 곳으로 알려 줘요. `styled(Button)`으로 감싼 래퍼는 그 래퍼를 쓰는 요소가 모두 바뀔 수 있을 때만 바꿔요. v2에 대응이 없는 컴포넌트(Skeleton 등)는 v1 그대로 둬요.

## 결과 읽기

| status | 뜻 | 할 일 |
|---|---|---|
| `auto` | 값이 같은 v2 토큰이나 1:1로 대응하는 v2 컴포넌트로 바꿨어요 | 없어요 |
| `decided` | 디자이너 결정대로 바꿨어요 | 값이 바뀐 항목은 화면을 확인해요 |
| `undecided` | 결정이 없어서 바꾸지 않았어요 | 디자이너 결정이 필요해요 |
| `manual` | 코드를 읽지 못했거나 구조가 바뀌어서 바꾸지 않았어요 | 직접 고쳐요 |

## 더 보기

- [설계 결정 기록(ADR)](./docs/adr/README.md)
