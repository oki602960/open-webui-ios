---
name: Open WebUI sidebar layout
description: How the collapsible sidebar is structured and the layout contract page content must follow.
---

# Open WebUI sidebar (collapsible rail/panel)

The sidebar (`src/lib/components/layout/Sidebar.svelte`) is ONE continuous element that animates its WIDTH between collapsed (narrow icon rail, ~3.25rem) and expanded (`var(--sidebar-width)`), instead of swapping two separately-positioned DOM blocks. Desktop: in-flow `position: relative`, `shrink-0`, width via inline style + a `transition-width` class. Mobile: `position: fixed` overlay that slides in. Render guard `{#if !$mobile || $showSidebar}`; `--sidebar-width` always means the EXPANDED width.

**Single-column contract (user requirement):** the sidebar must be ONE column, never a narrow left icon-strip beside a wider right panel. Top nav icons sit at the top of that single full-width column; when expanded (`{#if $showSidebar || $mobile}`) the FULL chat list (header + folders + chats) renders directly below the icons in the same column; the user avatar / UserMenu is pinned to the bottom with `mt-auto`. The user explicitly rejected both a two-column split and any "compact" single-letter chat list in the rail.

**Why (single column):** the user wants the expanded sidebar to read as one unified panel with the real chat list under the workspace icon — not two visually distinct columns.

**Layout contract for page content (CRITICAL):** because the sidebar is in-flow on desktop, page content roots must NOT reserve space with `md:max-w-[calc(100%-var(--sidebar-width))]` offsets — those caused an animation gap. Every routed content root instead relies on flex shrink and must have `w-full`/`max-w-full` AND `min-w-0` (flex children default to `min-width:auto` and otherwise overflow horizontally).

**Why (content contract):** the user wanted open/close to be a smooth width animation of a single element with main content reflowing alongside — no visible block-swap and no jump/gap during the transition.

**How to apply:** new top-level routed pages get `w-full max-w-full min-w-0` (no sidebar-width max-w offset). If content overflows horizontally when the sidebar expands, the missing piece is almost always `min-w-0` on a flex ancestor.

**Editing note:** this file mixes TABS (in `<script>`) and SPACES (in the HTML template). For whitespace-sensitive structural moves prefer Python line-surgery over text edits; ALWAYS run the actual write in the same script that computes anchors (don't compute replacements in a detection-only script and forget to apply them in the writing one), then re-grep to confirm class/structure changes actually landed.
