---
name: Safe-area handling (Android only)
description: Safe-area insets are enabled for Android and disabled for iOS via html.ios CSS class.
---

# Safe-area strategy — Android only, iOS zeroed out

**Current decision:** safe-area insets are applied on Android but NOT on iOS. `app.html` stamps `html.ios` via an inline script (`/iphone|ipad|ipod/i.test(navigator.userAgent)`). `app.css` then overrides `--sat/--sar/--sab/--sal` to `0px` for `html.ios`.

All Svelte components and CSS utilities use `var(--sat/--sar/--sab/--sal)` (never bare `env(safe-area-inset-*)`) so the CSS-var override takes effect everywhere.

# Original iOS safe-area strategy (now Android-only)

**Rule:** On iOS the safe areas must be stationary and content must never render
under them (top notch/status bar/Dynamic Island, bottom home indicator, and the
left/right notch bands in landscape).

**Chosen model — single global inset (user's explicit choice):** the whole app is
inset once, at the top-level `.app` wrapper in `(app)/+layout.svelte`, which has
`height: 100svh`, `overflow: hidden`, an app-matching background, and 4-side
`padding: env(safe-area-inset-*)`. Everything below it fills the padded box
(`h-full`/`max-h-full`) instead of the viewport, so all normal in-flow content is
automatically inside the safe zone. In-flow surfaces must NOT add their own
`env(safe-area-inset-*)` padding — that double-insets.

**Why `.app` must be a sized, padded box:** if you pad `.app` but leave children
at `h-screen`/`max-h-[100svh]`, they target the viewport, overflow the padded box,
and get clipped by `overflow:hidden`. So every page-root container inside `(app)`
must be `h-full`, not viewport-height. Grep for stray `h-screen`/`min-h-screen`/
`100svh`/`100dvh` under the `(app)` render tree when things get clipped.

**The critical exception — `position: fixed` escapes ancestor padding.** Fixed
(and portal/overlay) elements ignore `.app`'s padding and reach the real viewport
edges, so each one must self-reserve insets:
- mobile Sidebar (fixed, fullscreen) — insets only on mobile via a `$mobile`
  ternary (on desktop it's in-flow and would double).
- chat MessageInput shell (mobile fixed) — `padding-bottom: env(safe-area-inset-bottom)`.
- shared `common/Modal.svelte` (fixed backdrop) — 4-side safe padding on the
  backdrop so centered/full modals stay in the safe zone.
- shared `common/Drawer.svelte` (fixed bottom sheet) — `padding-bottom:
  env(safe-area-inset-bottom)` on the sheet.
Fixing the shared Modal/Drawer covers all their usages at once.

**When adding any new fixed/portal overlay in `(app)`:** it will sit under the
safe areas unless you add the relevant `env(safe-area-inset-*)` padding yourself.

**Preview caveat:** inside the Replit iOS app the preview is an iframe, so
`env(safe-area-inset-*)` resolves to 0 there — the effect is only visible in an
installed PWA / real device. On desktop insets are 0 too, so the layout is
unchanged (safe test that nothing regressed).

Note: standalone routes outside `(app)` (auth, share `s/[id]`, OnBoarding) are NOT
covered by the global inset; apply the same model there only if they must be iOS-safe.
