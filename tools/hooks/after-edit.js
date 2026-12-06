#!/usr/bin/env node
// PostToolUse hook (.claude/settings.json): after the agent edits a game file, run tools/check.js for that game.
// Problems go to the agent at once (exit code 2, text on stderr); a clean check says nothing.
// The hook gets the tool call as JSON on stdin: { tool_name, tool_input: { file_path, … }, … }.
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const CHECK = path.join(ROOT, 'tools', 'check.js');

// which check.js targets a changed file belongs to (null = nothing to check)
function targetsOf(rel) {
  const shared = /^games\/(_cards\/cards|_cards\/marias|_opponents\/opponents)\.js$/.exec(rel);
  if (shared) {
    // a shared file (the card look, the computer opponents): every game that loads it
    return fs.readdirSync(path.join(ROOT, 'games')).filter(d => {
      const f = path.join(ROOT, 'games', d, 'index.html');
      return fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(`../${shared[1]}.js`);
    });
  }
  // a game file, its texts.js too (games/<id>/texts.js)
  const m = /^games\/([^/]+)\//.exec(rel);
  if (m) return [fs.existsSync(path.join(ROOT, 'games', m[1], 'index.html')) ? m[1] : ''];
  if (rel === 'games/registry.js' || rel === 'README.md' || rel === 'tools/check.js') return ['']; // '' = everything
  // the shared texts and the texts checker: every game (and the shared texts, checked with the launcher)
  if (/^i18n\/[^/]+\.(js|json)$/.test(rel) || rel === 'tools/i18n.js') return [''];
  if (rel === 'index.html' || rel === 'sw.js') return ['launcher'];
  return null;
}

function relativeFile(file, cwd = process.cwd()) {
  if (process.platform === 'win32') file = file.replace(/^\/([a-z])\//i, '$1:/'); // Git Bash /c/… = C:/…
  const rel = path.relative(ROOT, path.resolve(cwd, file)).split(path.sep).join('/');
  return rel && !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('../') ? rel : null;
}

function checkTargets(targets) {
  const unique = new Set(targets);
  const problems = [];
  for (const t of unique.has('') ? [''] : unique) {
    const r = spawnSync(process.execPath, [CHECK, ...(t ? [t] : [])], { cwd: ROOT, encoding: 'utf8' });
    if (r.status === 0) continue;
    const report = (r.stdout || '').split('\n').filter(l => /^(FAIL|\s+- |no game)/.test(l)).join('\n');
    problems.push(report || r.error?.message || r.stderr?.trim() || `Check exited with ${r.signal || r.status}`);
  }
  return problems;
}

function checkAfterEdit(files) {
  const problems = checkTargets(files.flatMap(file => targetsOf(file) || []));
  if (!problems.length) return;
  console.error(`tools/check.js found problems after editing ${files.join(', ')} (see CLAUDE.md):\n${problems.join('\n')}`);
  process.exitCode = 2;
}

async function readHookInput() {
  process.stdin.setEncoding('utf8');
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  return JSON.parse(input || '{}');
}

if (require.main === module) {
  readHookInput().catch(() => null).then(data => {
    const file = data?.tool_input?.file_path;
    const rel = typeof file === 'string' && relativeFile(file);
    if (rel) checkAfterEdit([rel]);
  });
}

module.exports = { relativeFile, targetsOf, checkTargets, checkAfterEdit, readHookInput };
