'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'games-hooks-')), cwd = path.join(base, 'repo'), temp = path.join(base, 'temp');
  fs.mkdirSync(cwd); fs.mkdirSync(temp);
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const write = (file, contents) => {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  };
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  for (const script of ['codex.js', 'after-edit.js', 'before-stop.js', '../player-files.js']) {
    write(path.join('tools/hooks', script), fs.readFileSync(path.join(__dirname, script)));
  }
  write('.gitignore', '.playwright-mcp/\n');
  write('CHANGELOG.md', '## Nevydáno\n');
  write('games/sample/index.html', 'working');
  write('tools/i18n.js', "exports.debtLine = () => 'no debt'; exports.debt = () => ({langs: {}});");
  write('tools/check.js', `
    if (require('node:fs').readFileSync('games/sample/index.html', 'utf8').startsWith('broken')) {
      console.log('FAIL ' + (process.argv[2] || 'all'));
      process.exitCode = 1;
    }
  `);
  git('init', '-q');
  const commit = () => {
    git('add', '.');
    git('-c', 'user.name=Hook Test', '-c', 'user.email=hooks@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'Fixture');
  };
  commit();
  // sets a file's time (in seconds from now)
  const touch = (file, seconds) => { const at = new Date(Date.now() + seconds * 1000); fs.utimesSync(path.join(cwd, file), at, at); };

  const invoke = (script, payload, location = cwd) => spawnSync(process.execPath, [path.join(cwd, 'tools/hooks', script)], {
    cwd: location, encoding: 'utf8', input: JSON.stringify(payload), timeout: 5000,
    env: { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp },
  });
  return {
    cwd, temp, write, invoke, commit, touch,
    codex: (event, payload, location) => invoke('codex.js', {
      session_id: 'session', turn_id: 'turn', hook_event_name: event, cwd: location || cwd, ...payload,
    }, location),
  };
}

test('Stop ignores existing dirty files, detects a shell edit to the same path, and continues only once', t => {
  const { write, codex } = fixture(t);
  write('games/sample/index.html', 'broken before the prompt');
  assert.equal(codex('UserPromptSubmit').status, 0);
  const readOnly = codex('Stop');
  assert.equal(readOnly.status, 0, readOnly.stderr);
  assert.equal(readOnly.stdout, '');

  assert.equal(codex('UserPromptSubmit', { turn_id: 'next' }).status, 0);
  write('games/sample/index.html', 'broken after a shell edit');
  assert.equal(codex('UserPromptSubmit', { turn_id: 'next' }).status, 0); // steering preserves the original baseline
  const stop = codex('Stop', { turn_id: 'next' });
  assert.equal(stop.status, 2);
  assert.match(stop.stderr, /FAIL sample/);
  assert.match(stop.stderr, /CHANGELOG\.md/);
  assert.match(stop.stderr, /Screenshots are missing or out of date for sample/);
  assert.equal(codex('Stop', { turn_id: 'next', stop_hook_active: true }).status, 0);
});

test('a patch path is relative to the Codex working directory and Claude still accepts file_path', t => {
  const { cwd, write, invoke, codex } = fixture(t);
  write('games/sample/index.html', 'broken patch');
  const patch = { tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: index.html\n*** End Patch' } };
  const game = path.join(cwd, 'games', 'sample');
  const after = codex('PostToolUse', patch, game);
  assert.equal(after.status, 2);
  assert.match(after.stderr, /FAIL sample/);
  assert.equal(codex('PostToolUse', { ...patch, permission_mode: 'plan' }, game).status, 0);
  assert.match(invoke('after-edit.js', { tool_input: { file_path: path.join(game, 'index.html') } }).stderr, /FAIL sample/);
  assert.match(invoke('before-stop.js', {}).stderr, /FAIL sample/);
  assert.equal(invoke('before-stop.js', { stop_hook_active: true }).status, 0);
});

test('Stop detects a previously dirty file restored to its committed contents', t => {
  const { write, codex } = fixture(t);
  write('games/sample/index.html', 'dirty before the prompt');
  assert.equal(codex('UserPromptSubmit').status, 0);
  write('games/sample/index.html', 'working');
  const stop = codex('Stop');
  assert.equal(stop.status, 2);
  assert.match(stop.stderr, /CHANGELOG\.md/);
  assert.match(stop.stderr, /Screenshots are missing or out of date for sample/);
});

test('Codex-only edits require no player changelog', t => {
  const { write, codex } = fixture(t);
  assert.equal(codex('UserPromptSubmit').status, 0);
  write('.agents/skills/example/SKILL.md', '# Skill');
  write('.codex/hooks.json', '{}');
  write('.codex/agents/game_review.toml', 'name = "game_review"');
  const result = codex('Stop');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
});

test('a translation written after the screenshots needs no new ones, any other change of the game does', t => {
  const { write, touch, invoke } = fixture(t);
  write('games/sample/index.html', 'changed');
  write('CHANGELOG.md', '## Nevydáno\n- a line\n');
  touch('games/sample/index.html', -60);
  write('.playwright-mcp/sample-1start.png', ''); touch('.playwright-mcp/sample-1start.png', -30);
  write('games/sample/texts.js', 'en');
  const translated = invoke('before-stop.js', {});
  assert.equal(translated.status, 0, translated.stderr);
  write('games/sample/icon.svg', 'new icon');
  assert.match(invoke('before-stop.js', {}).stderr, /out of date for sample/);
});

test('changed texts still need screenshots when there are none', t => {
  const { write, invoke } = fixture(t);
  write('games/sample/texts.js', 'cs');
  assert.match(invoke('before-stop.js', {}).stderr, /out of date for sample/);
});

test('a changelog line from an earlier turn of the same uncommitted work counts', t => {
  const { write, touch, codex } = fixture(t);
  write('CHANGELOG.md', '## Nevydáno\n- a line\n');
  assert.equal(codex('UserPromptSubmit').status, 0);
  write('games/sample/index.html', 'changed in the second turn');
  write('.playwright-mcp/sample-1start.png', ''); touch('.playwright-mcp/sample-1start.png', 30);
  const stop = codex('Stop');
  assert.equal(stop.status, 0, stop.stderr);
});

test('a turn that only commits is not an edit', t => {
  const { write, commit, codex } = fixture(t);
  write('games/sample/index.html', 'finished in an earlier turn');
  assert.equal(codex('UserPromptSubmit').status, 0);
  commit();
  const stop = codex('Stop');
  assert.equal(stop.status, 0, stop.stderr);
  assert.equal(stop.stdout, '');
});

test('deleting the screenshots or the record of the turn never turns the check off', t => {
  const { cwd, temp, write, codex } = fixture(t);
  assert.equal(codex('UserPromptSubmit').status, 0);
  write('games/sample/index.html', 'broken');
  fs.rmSync(path.join(cwd, '.playwright-mcp'), { recursive: true, force: true });
  assert.match(codex('Stop').stderr, /FAIL sample/);

  assert.equal(codex('UserPromptSubmit', { turn_id: 'next' }).status, 0);
  for (const name of fs.readdirSync(temp)) fs.rmSync(path.join(temp, name), { recursive: true, force: true });
  fs.rmSync(path.join(cwd, '.playwright-mcp'), { recursive: true, force: true });
  const stop = codex('Stop', { turn_id: 'next' });
  assert.equal(stop.status, 2);
  assert.match(stop.stderr, /FAIL sample/);
  assert.match(stop.stderr, /every uncommitted change/);
});
