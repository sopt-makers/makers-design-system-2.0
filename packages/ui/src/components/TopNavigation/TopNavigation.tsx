import { Slot } from "@radix-ui/react-slot";
import { IconMenu } from "@sopt-mds/icons";
import clsx from "clsx";
import * as React from "react";
import { Avatar } from "../Avatar";
import LogoPlayground from "./LogoPlayground";
import {
  base,
  leftLayout,
  logo,
  menu,
  menuButton,
  menuDivider,
  menuItem,
  profileButton,
  profileName,
  rightSlot,
  titleSlot,
} from "./TopNavigation.css";
import type { TopNavigationProfile } from "./types";

export interface TopNavigationProps extends React.HTMLAttributes<HTMLElement> {
  /**
   * 로고 오른쪽에 표시할 요소입니다. 넘기면 768px 이상에서 left 구성(좌측 로고 + 이 요소 + 우측 아바타와 이름, 메뉴 버튼 없음)으로 바뀌고, 767px 이하에서는 숨겨집니다.
   * 메뉴 탭은 `TopNavigation.Menu`로 만들고, 다른 UI를 넣으면 모양과 내부 간격은 사용처에서 정합니다.
   */
  children?: React.ReactNode;
  /**
   * 로그인 사용자의 프로필(`src`, `name`, `onClick`)입니다. 넘기면 프로필을 보여주고, 비로그인 상태에서는 넘기지 않습니다.
   * 넘기지 않아도 같은 너비의 빈 영역이 남아 로고 정렬을 유지합니다.
   */
  profile?: TopNavigationProfile;
  /** 좌측 메뉴 아이콘 클릭 핸들러입니다. 메뉴 버튼은 767px 이하와, 768px 이상에서 `children`이 없을 때 보입니다. */
  onMenuClick?: React.MouseEventHandler<HTMLButtonElement>;
  /** 메뉴 버튼이 내비게이션을 열 때 열림 상태를 넘깁니다. `aria-expanded`로 전달되고, 생략하면 속성을 붙이지 않습니다. */
  menuExpanded?: boolean;
}

const TopNavigationRoot = React.forwardRef<HTMLElement, TopNavigationProps>(
  (
    { children, profile, onMenuClick, menuExpanded, className, ...rest },
    ref,
  ) => (
    // 화면 폭에 따른 구성 전환은 CSS가 맡아 SSR 첫 화면부터 맞게 그려짐
    <header
      {...rest}
      ref={ref}
      className={clsx(base, Boolean(children) && leftLayout, className)}
    >
      <button
        type="button"
        aria-label="메뉴"
        aria-expanded={menuExpanded}
        className={menuButton}
        onClick={onMenuClick}
      >
        <IconMenu aria-hidden="true" />
      </button>
      <div className={titleSlot}>
        <span className={logo}>
          <LogoPlayground />
        </span>
        {children}
      </div>
      <div className={rightSlot}>
        {profile && (
          <button
            type="button"
            aria-label={profile.name}
            className={profileButton}
            onClick={profile.onClick}
          >
            <Avatar
              src={profile.src}
              size={32}
              type="ghost"
              strokeColor="neutralGhost"
            />
            <span className={profileName}>{profile.name}</span>
          </button>
        )}
      </div>
    </header>
  ),
);

const TopNavigationMenu = React.forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement>
>(({ className, ...rest }, ref) => (
  <nav {...rest} ref={ref} className={clsx(menu, className)} />
));

export interface TopNavigationMenuItemProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** true면 자식 요소(Next.js `Link` 등)에 스타일과 속성을 입혀 렌더링합니다. */
  asChild?: boolean;
  /** 현재 페이지의 메뉴입니다. 강조 색과 `aria-current="page"`가 붙습니다. */
  active?: boolean;
}

const TopNavigationMenuItem = React.forwardRef<
  HTMLAnchorElement,
  TopNavigationMenuItemProps
>(({ asChild = false, active = false, className, ...rest }, ref) => {
  const Comp = asChild ? Slot : "a";

  return (
    <Comp
      {...rest}
      ref={ref}
      aria-current={active ? "page" : undefined}
      className={clsx(menuItem, className)}
    />
  );
});

const TopNavigationMenuDivider = () => (
  <span aria-hidden="true" className={menuDivider} />
);

TopNavigationRoot.displayName = "TopNavigation";
TopNavigationMenu.displayName = "TopNavigation.Menu";
TopNavigationMenuItem.displayName = "TopNavigation.MenuItem";
TopNavigationMenuDivider.displayName = "TopNavigation.MenuDivider";

export const TopNavigation = Object.assign(TopNavigationRoot, {
  Menu: TopNavigationMenu,
  MenuItem: TopNavigationMenuItem,
  MenuDivider: TopNavigationMenuDivider,
});
