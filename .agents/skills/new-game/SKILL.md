---
name: new-game
description: Add a new game to Vítkovy hry or substantially rebuild a game's layout, rules, or controls. Use the template, run the headless screenshot pass, and get an independent game review.
---

# Add or rebuild a game

Read `.claude/skills/new-game/SKILL.md` for the template, registration order, examples, browser scenarios, and completion steps. Read the referenced project rules and decisions in `CLAUDE.md`.

- Orchestrate the analysis and implementation with Codex subagents. Brief them on the goal, applicable rules, and files they own. Assign one writer to the game HTML at a time and give only one agent at a time the Playwright MCP and its screenshot configuration.
- Run the structural and saved-game checks in the shared procedure. If player text changed, use `$translate` before the final screenshot pass.
- Run `tools/shots.js` through the project Playwright MCP as described in `AGENTS.md`. Open the sheets with the available image viewer, including the pseudo-language sheet and the short portrait viewport, and check themes and game states yourself.
- Start a fresh `game_review` subagent with the game folder, independent of the implementation discussion. Verify findings in the code, delegate confirmed fixes, and repeat the relevant checks and visual review. Run the independent review again after substantial fixes.
- Record the user's decisions and the Czech changelog entry as described in the shared procedure. Link the screenshot sheet in your report and say which checks ran.
