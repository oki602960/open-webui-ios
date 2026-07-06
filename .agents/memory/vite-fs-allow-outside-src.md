---
name: Vite dev server blocks modules outside src
description: Importing a TS/JS module from a project-root folder outside src (e.g. a shared backend/ config) 403/404s in Vite dev unless allowed.
---

Vite's dev server only serves files under a default allow-list (src, node_modules, .svelte-kit, etc). Importing a module from a sibling top-level folder (like `backend/`) works at build/type-check time but fails at runtime in `vite dev` with a 403 "outside of Vite serving allow list" error, which SvelteKit surfaces as a confusing 500/404 in the browser.

**Why:** Vite restricts filesystem access for security; it doesn't infer allow-list entries from import statements.

**How to apply:** When a project intentionally keeps shared config (e.g. a central backend-URL file) outside `src/`, add `server.fs.allow` (e.g. `['.']` or the specific folder) in `vite.config.ts`. Verify by restarting the dev server and loading the app after adding any new outside-src import.
