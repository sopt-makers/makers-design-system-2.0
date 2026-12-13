---
"@sopt-mds/ui": minor
---

add the `TopNavigation` component for web. height and layout follow the viewport (`sm` below 768px, `md` from 768px): `sm` always renders the center layout, and `md` switches to the left layout when `children` are passed. put menu tabs next to the logo with `TopNavigation.Menu`, `TopNavigation.MenuItem` (`asChild` for router links, `active` sets `aria-current="page"`) and `TopNavigation.MenuDivider`, or pass any other UI as `children`. pass `profile` (`src`, `name`, `onClick`) for signed-in users and omit it for signed-out users; the name shows next to the avatar in the `md` left layout. `menuExpanded` exposes the menu button's open state as `aria-expanded`.
