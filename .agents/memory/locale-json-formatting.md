---
name: i18n locale JSON formatting
description: How to edit src/lib/i18n/locales/*/translation.json without blowing up the diff.
---

- The `translation.json` locale files are TAB-indented and keep a specific key order. Editing them with Python `json.load` + `json.dump` reformats the ENTIRE file (indentation + escaping), producing a multi-thousand-line diff for a one-key change.

**Why:** A massive reformat diff buries the real change, makes review risky, and can cause noisy merge conflicts.

**How to apply:** Add/edit keys with a minimal TEXTUAL insertion (e.g. read lines, insert `\t"Key": "Value",\n` after an anchor line, write back) — do NOT round-trip through `json.dump`. Many keys may already exist (e.g. `"Open in full screen"` was already translated in pl-PL), so grep the file before adding. Validate with `json.load` afterward, but write via text, not dump.
