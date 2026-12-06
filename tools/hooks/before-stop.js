#!/usr/bin/env node
// Stop checks shared by Claude Code (the working tree) and Codex (changes made this turn).
'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { checkTargets, targetsOf, readHookInput } = require('./after-edit.js');
const { isPlayerFile } = require('../player-files.js');

const ROOT = path.join(__dirname, '..', '..');
const SHOTS = path.join(ROOT, '.playwright-mcp');

function changedPaths() {
  const result = spawnSync('git', [
    '--no-optional-locks', 'status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames',
  ], { cwd: ROOT, encoding: 'utf8' });
  if (result.status !== 0) return null;
  return result.stdout.split('\0').filter(Boolean).map(entry => entry.slice(3));
}

function lastModified(file) {
  return fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
}

function checkBeforeStop(changed) {
  const reasons = [];
  const forPlayers = changed.filter(isPlayerFile);
  if (forPlayers.length && !changed.includes('CHANGELOG.md')) reasons.push(
    `Players will get changes (${forPlayers.slice(0, 4).join(', ')}${forPlayers.length > 4 ? ', …' : ''}) but CHANGELOG.md has no new line. ` +
    'Add a short Czech entry under "## Nevydáno", or say in your answer why it is unnecessary.');

  const targets = new Set();
  const gameEditTimes = new Map();
  for (const file of changed) {
    for (const id of targetsOf(file) || []) {
      targets.add(id);
      if (!file.startsWith('games/') || !id || id === '_template') continue;
      const game = path.join(ROOT, 'games', id, 'index.html');
      if (!fs.existsSync(game)) continue;
      const latest = Math.max(lastModified(game), lastModified(path.join(ROOT, file)), gameEditTimes.get(id) || 0);
      gameEditTimes.set(id, latest);
    }
  }
  const failures = checkTargets(targets);
  if (failures.length) reasons.push('tools/check.js found problems in the changed files:', ...failures);

  let debt = '';
  if (changed.some(file => /^(games|i18n)\//.test(file))) {
    try {
      const i18n = require('../i18n.js');
      debt = i18n.debtLine();
      const open = Object.entries(i18n.debt().langs).filter(([, result]) => result.ready && (result.missing.length || result.stale.length));
      if (open.length) reasons.push(
        `Translations are unfinished (${open.map(([code, result]) => `${code}: ${result.missing.length} missing, ${result.stale.length} stale`).join(', ')}). ` +
        'Run the translate skill to finish every ready language.');
    } catch (error) {
      reasons.push(`Could not check translation debt: ${error.message}`);
    }
  }

  const stale = [...gameEditTimes].filter(([id, latest]) => lastModified(path.join(SHOTS, `${id}-1start.png`)) < latest)
    .map(([id]) => id);
  if (stale.length) reasons.push(
    `Screenshots are missing or out of date for ${stale.join(', ')}. ` +
    `Set .playwright-mcp/shots.json to ${JSON.stringify({ ids: stale })}, run tools/shots.js through the headless Playwright MCP, ` +
    'and open the resulting sheets. Keep the pictures until the change is committed. Explain any visual check that is unnecessary or unavailable.');

  if (reasons.length) {
    console.error([...reasons, debt].filter(Boolean).join('\n'));
    process.exitCode = 2;
  } else if (debt) {
    console.log(JSON.stringify({ systemMessage: debt }));
  }
}

if (require.main === module) {
  readHookInput().catch(() => null).then(data => {
    if (data?.stop_hook_active) return;
    const changed = changedPaths();
    if (changed) checkBeforeStop(changed);
  });
}

module.exports = { changedPaths, checkBeforeStop };
