---
name: iOS keyboard scroll pinning
description: Why interactive-widget meta does nothing on iOS and how the keyboard reveal-scroll (header pushed off-screen) is actually fixed
---

# iOS keyboard: reveal-scroll and how to defeat it

**Rule:** Do not try to fix iOS keyboard layout problems with the `interactive-widget` viewport meta — all iOS browsers (WebKit) **ignore it completely**; it is Chrome/Android-only. On iOS the layout viewport never resizes for the keyboard; instead, on focusing a text field Safari **asynchronously scrolls every scrollable ancestor** of it — including `overflow:hidden` containers (programmatically scrollable!) and the window — throughout the keyboard animation (~1s), to "reveal" the input. A single `scrollTo(0,0)` at one event is insufficient; Safari re-scrolls after it.

**Why:** Fixed chat input is already visible above the keyboard (lifted via `--chat-keyboard-inset` from visualViewport), so these reveal-scrolls only push the app header off-screen and create a white gap. Two earlier attempts failed: a one-shot `window.scrollTo(0,0)` in the inset handler (Safari scrolls again later, and also scrolls *inner* containers, not just the window) and switching to `interactive-widget=overlays-content` (no-op on iOS).

**How to apply:** The working fix lives in the app-shell layout (`(app)/+layout.svelte`), gated on `html.ios`: pin all never-legitimately-scrolled containers (window, `document.scrollingElement`, html, body, the `.app` shell, its overflow-y-auto inner wrapper) back to 0 via
- a capture-phase document `scroll` listener (sees inner-container scrolls) that resets pinned targets, and
- a ~900 ms `requestAnimationFrame` loop started on `focusin`/`focusout` of text fields and on `visualViewport.resize` (some Safari reveal-scrolls fire no scroll events).

Safety gates (from code review): only true text-entry controls activate pinning (textarea/contenteditable/text-like input types — not checkbox/range/file); `lastBlurAt` starts at `-Infinity` so pinning is inactive at startup; and `keyboardEngaged()` requires a real viewport disturbance (`offsetTop > 0` or height deficit) with `visualViewport.scale ≈ 1`, so hardware-keyboard iPads and accessibility pinch-zoom panning are never fought. The chat messages list scrolls deeper in the tree and is never touched.
