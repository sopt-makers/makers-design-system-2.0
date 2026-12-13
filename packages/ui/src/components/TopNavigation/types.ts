import type * as React from "react";

/** 로그인 사용자의 프로필 정보입니다. */
export interface TopNavigationProfile {
  /** 프로필 이미지 URL입니다. 없으면 기본 아바타(fallback 아이콘)를 보여줍니다. */
  src?: string;
  /** 프로필 이름입니다. 768px 이상 left 구성에서는 아바타 옆에 표시되고, 그 외에는 접근 가능한 이름으로 쓰입니다. */
  name: string;
  /** 프로필 클릭 핸들러입니다. */
  onClick: React.MouseEventHandler<HTMLButtonElement>;
}
