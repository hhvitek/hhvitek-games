---
name: translate
description: Translate Czech source messages for Vítkovy hry, clear missing or stale translations for ready languages after text changes, or add a new language.
---

# Translate player messages

Read `.claude/skills/translate/SKILL.md` and `i18n/glossary.md` for the workflow, message rules, and language-specific conventions. Use the requested language with the repository's `--todo` and `--mark-translated` commands.

- Delegate translation batches to Codex subagents using the strongest model available in the session. Scope concurrent writes to distinct files. Keep the Czech source, ICU parameters, and markup as specified in the shared procedure.
- Ask a fresh read-only Codex subagent using the strongest available model to review the diff as a native editor. Give it the glossary and the diff, with fresh context independent of the translation discussion. Verify findings and apply the shared procedure's review limit.
- Run the structural check before recording the translations. After marking them, use `node tools/i18n.js --strict` to verify ready languages. Inspect headless screenshot sheets for affected games with substantial new text in the target language.
