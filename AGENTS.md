# Vítkovy hry

This is a static, offline-capable PWA for portrait phones. Run `node tools/serve.js` from the repository root for a local preview. The launcher (`index.html`), `games/registry.js`, and `sw.js` connect the games and handle installation and offline updates. Each game lives in `games/<id>/`, with shared patterns in `games/_template/` and Czech-first messages in `i18n/` and each game's `texts.js`.

## Before editing

Use [CLAUDE.md](CLAUDE.md) as the source for project rules and the user's decisions. Read the sections relevant to the task before editing.

- For game behavior or UI, read **Contract between a game and the launcher**, **Rules for every game**, **Patterns every game follows**, and the entry for that game under **Decisions for single games**. Read **Visible height** for layout work.
- For the launcher, saves, offline behavior, or shared code, read **Contract between a game and the launcher** and **Decisions for the whole project**.
- For player-facing text, read **Texts and languages** and [the glossary](i18n/glossary.md). Write Czech source messages first, then use `$translate` to finish every ready language.
- For a new game or major rebuild, use `$new-game` and read **Adding a game**.
- For releases, read **Deployment**. Commit or release only when the user asks. `tools/release.js` owns `version.js`.

Use English for code and Czech when reporting project work to the user. `README.md` is for players. For player-facing changes, add a short Czech entry under `## Nevydáno` in `CHANGELOG.md`.

## Verify the change

- Run `node tools/check.js <id>` for a game, `node tools/check.js launcher` for the launcher, and `node tools/check.js` for shared changes. Run the relevant game or save tests for behavior and persistence changes.
- For changed player text, run `node tools/i18n.js --strict` after the translation pass.
- Follow **Playwright** and **Testing** in `CLAUDE.md` using Codex's project `playwright` MCP. Open the game early, run `tools/shots.js` through `browser_run_code_unsafe` using its `filename` parameter, and inspect the resulting `.playwright-mcp/sheet-<id>.png`. Keep the screenshots until the change is committed. If the headless MCP is unavailable, report which browser checks are pending. Keep browser testing headless.

## Codex setup

Start a fresh session from the repository root in a trusted project. In the CLI, use `/hooks` to review and trust the repository hooks. The project MCP uses Node, `npx`, and installed Google Chrome. Run the verification commands explicitly even if hooks are unavailable.

Use the Codex skills and `game_review` agent for the shared workflows. Claude-specific tool names, UI actions, and the quota watcher apply to Claude Code. In Codex, use client-provided quota readings at task or subagent boundaries when available, keep the thresholds in `CLAUDE.md`, and continue with the documented unavailable-reading behavior when needed.
