import type { Meta, StoryObj } from "@storybook/react";
import { TopNavigation } from "./TopNavigation";

const COMPONENT_DESCRIPTION = `
  \`TopNavigation\`은 화면 최상단에서 현재 위치를 알려주고, 주요 액션을 제공해요.\n
  - **반응형**: 화면 폭에 따라 높이와 구성이 자동으로 바뀌어요. (sm: 320–767 / md: 768~) sm은 높이 56px, md는 64px이에요.\n
  - **구성**: sm은 항상 center 구성(좌측 메뉴 버튼 + 중앙 로고 + 우측 아바타)이에요. md에서는 로고 옆 요소(\`children\`)를 넘기면 left 구성(좌측 로고 + 메뉴 탭 + 우측 아바타와 이름)으로, 넘기지 않으면 center 구성으로 보여요.\n
  - **Profile**: 로그인 상태에서는 \`profile\`에 프로필 정보(\`src\`, \`name\`, \`onClick\`)를 넘겨 아바타를 보여줘요. 프로필 이미지가 없으면 \`src\`를 빼고 넘겨요. 기본 아바타가 보여요. 비로그인 상태에서는 \`profile\`을 넘기지 않아요.\n
  sm 구성은 툴바의 Viewport에서 화면 폭을 줄여 확인해요.\n
  <br/>
  ### 사용법\n
  **1. 메뉴 버튼이 있는 center 구성에서는 클릭을 \`onMenuClick\`으로 받아요. 메뉴 버튼은 sm 전체와 md center 구성에서 보여요.**\n
  \`\`\`tsx
  <TopNavigation
      onMenuClick={openDrawer}
      profile={
          user && { src: user.imageUrl, name: user.name, onClick: openMyPage }
      }
  />
  \`\`\`
  **2. md에서 로고 옆에 메뉴 탭을 두려면 \`TopNavigation.Menu\`를 \`children\`으로 넘겨요. 현재 페이지 메뉴에는 \`active\`를 주고, Next.js \`Link\`는 \`asChild\`로 감싸요.**\n
  \`\`\`tsx
  <TopNavigation
      onMenuClick={openDrawer}
      profile={
          user && { src: user.imageUrl, name: user.name, onClick: openMyPage }
      }
  >
      <TopNavigation.Menu>
          <TopNavigation.MenuItem asChild active>
              <Link href="/members">멤버</Link>
          </TopNavigation.MenuItem>
          <TopNavigation.MenuItem asChild>
              <Link href="/community">커뮤니티</Link>
          </TopNavigation.MenuItem>
          <TopNavigation.MenuDivider />
          <TopNavigation.MenuItem asChild>
              <Link href="/review">활동후기 업로드</Link>
          </TopNavigation.MenuItem>
      </TopNavigation.Menu>
  </TopNavigation>
  \`\`\`
  sm에서는 메뉴 탭이 숨겨지고 메뉴 버튼이 보여서, 메뉴 탭을 넘기는 지면에서도 \`onMenuClick\`을 함께 넘겨요. 메뉴 탭이 아닌 다른 UI가 필요한 지면이라면 \`children\`에 직접 넣어요. 이때 모양과 내부 간격은 사용처에서 정해요.\n
  **3. 메뉴 버튼으로 내비게이션을 연다면 열림 상태를 함께 넘겨요. 스크린 리더가 열림과 닫힘을 읽어줘요.**\n
  \`\`\`tsx
  <TopNavigation onMenuClick={toggleDrawer} menuExpanded={isDrawerOpen} />
  \`\`\`
`;

const menuTab = (
  <TopNavigation.Menu>
    <TopNavigation.MenuItem href="#" active>
      멤버
    </TopNavigation.MenuItem>
    <TopNavigation.MenuItem href="#">커뮤니티</TopNavigation.MenuItem>
    <TopNavigation.MenuItem href="#">모임</TopNavigation.MenuItem>
    <TopNavigation.MenuItem href="#">프로젝트</TopNavigation.MenuItem>
    <TopNavigation.MenuItem href="#">커피솝</TopNavigation.MenuItem>
    <TopNavigation.MenuDivider />
    <TopNavigation.MenuItem href="#">활동후기 업로드</TopNavigation.MenuItem>
  </TopNavigation.Menu>
);

const meta: Meta<typeof TopNavigation> = {
  title: "TopNavigation",
  component: TopNavigation,
  tags: ["autodocs"],
  args: {
    profile: { name: "세글자", onClick: () => {} },
  },
  argTypes: {
    children: {
      control: { type: "radio", labels: { none: "없음", menuTab: "메뉴 탭" } },
      options: ["none", "menuTab"],
      mapping: { none: undefined, menuTab: menuTab },
    },
    // 함수 prop은 컨트롤로 편집할 수 없어 설명만 표에 남긴다.
    onMenuClick: { control: false },
  },
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: COMPONENT_DESCRIPTION,
      },
    },
  },
};

export default meta;

type Story = StoryObj<typeof TopNavigation>;

export const TopNavigationDefault: Story = {
  name: "TopNavigation",
};
