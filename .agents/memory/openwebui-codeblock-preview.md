---
name: Open WebUI HTML/SVG code preview
description: Where the real HTML/SVG code-block preview lives, and how to overlay it on the chat section.
---

- The real HTML/SVG preview for code blocks is INLINE in `src/lib/components/chat/Messages/CodeBlock.svelte` (a `preview` prop + a `showPreview` toggle rendering an iframe / `SvgPanZoom`). `preview` is enabled via `ResponseMessage.svelte` as `preview={!readOnly}`.
- `src/lib/components/chat/Artifacts.svelte` is DEAD CODE: it is imported in `ChatControls.svelte` but no `<Artifacts>` tag is ever rendered. Don't edit it expecting to change the visible preview.

**Why:** A request to change "the HTML preview / canvas" naturally points at Artifacts.svelte, but that path is inert; the live behavior is all in CodeBlock.svelte.

**How to apply:** For any code-block preview/canvas/fullscreen work, edit CodeBlock.svelte. To make an overlay cover only the chat content area (right of the sidebar, sidebar stays visible), target `#chat-container` (defined in `Chat.svelte`). It is NOT `position: relative`, so an absolutely-positioned child won't size to it — instead use `position: fixed` with top/left/width/height read from `document.getElementById('chat-container').getBoundingClientRect()`, and keep it aligned with a `ResizeObserver` on that element plus a `window` resize listener (the sidebar is collapsible). Portal the overlay to `document.body` so it escapes overflow/stacking contexts.
