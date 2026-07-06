---
name: Open WebUI admin panel as modal
description: How the admin panel was converted from routed pages to an in-app modal, and the pattern to reuse for similar route-to-modal conversions.
---

The admin panel (`/admin/*`) originally derived its active sub-tab from `$page.url.pathname` and used `<a href>` links for sub-tab navigation. To embed it as a modal (opened from a store flag, like Settings) instead of a real route:

- Add an `export let embedded = false` prop to the tab-container components (`admin/Settings.svelte`, `admin/Users.svelte`). Guard the `$page.url.pathname`-derived tab logic with `if (!embedded)`, and keep a plain local `selectedTab` default otherwise.
- Convert the sub-tab `<a href={route}>` elements to still render as `<a>` (for standalone route styling/behavior) but make `href` conditional (`embedded ? undefined : route`) and add `on:click` that calls `e.preventDefault()` + sets `selectedTab` locally when `embedded`.
- The routed pages (`/admin/*`) keep working unmodified since `embedded` defaults to `false`.
- The new modal component follows the same `Modal.svelte` + local `selectedTab` + sidebar-tabs pattern as `SettingsModal.svelte`; trigger it via a dedicated `writable(false)` store (mirroring `showSettings`) rather than `goto('/admin')`.

**Why:** Open WebUI's admin sub-pages assume real routing for tab state; naively embedding them in a modal without this prop causes tab state to break or navigate away from the modal.

**How to apply:** Reuse this `embedded` prop pattern for any other routed admin/settings sub-page that needs to be shown inside a modal instead of navigated to.
