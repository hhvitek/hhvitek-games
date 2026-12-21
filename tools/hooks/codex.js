#!/usr/bin/env node
// The hooks of Codex (.codex/hooks.json): tools/check.js after a patch, and the stop checks of before-stop.js for the files
// changed in this turn. UserPromptSubmit records how the uncommitted files look, Stop compares them with that.
'use strict';
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { relativeFile, checkAfterEdit, readHookInput } = require('./after-edit.js');
const { changedPaths, checkBeforeStop } = require('./before-stop.js');

const ROOT = path.join(__dirname, '..', '..');
const digest = value => createHash('sha256').update(value).digest('hex');
// Outside the project: .playwright-mcp/ is deleted after a commit, and .git/ may be read-only for Codex.
const STATE_DIR = path.join(os.tmpdir(), `codex-hooks-${digest(ROOT).slice(0, 16)}`);

function fingerprint(rel) {
  const file = path.join(ROOT, rel);
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink()) return `link:${digest(fs.readlinkSync(file))}`;
  if (stat?.isFile()) return `${stat.mode}:${digest(fs.readFileSync(file))}`;
  return stat ? `${stat.mode}:${stat.mtimeMs}` : null;
}

function fingerprints() {
  const paths = changedPaths();
  if (!paths) throw new Error('could not read Git status');
  return Object.fromEntries(paths.map(rel => [rel, fingerprint(rel)]));
}

function readBaseline(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function run(data) {
  if (data.permission_mode === 'plan') return;
  if (data.hook_event_name === 'PostToolUse' && data.tool_name === 'apply_patch') {
    const patch = data.tool_input?.command;
    if (typeof patch !== 'string') return;
    const paths = [...patch.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)]
      .map(match => relativeFile(match[1].trim(), data.cwd)).filter(Boolean);
    checkAfterEdit([...new Set(paths)]);
    return;
  }

  if (!data.session_id || !data.turn_id || data.stop_hook_active) return;
  // Keep one snapshot per session. A steered turn can receive more than one prompt.
  const stateFile = path.join(STATE_DIR, `${digest(data.session_id)}.json`);
  const baseline = readBaseline(stateFile);
  if (data.hook_event_name === 'UserPromptSubmit' && baseline?.turn !== data.turn_id) {
    const state = { turn: data.turn_id, files: fingerprints() };
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify(state));
  }
  if (data.hook_event_name === 'Stop') {
    const current = fingerprints(), uncommitted = Object.keys(current);
    if (baseline?.turn !== data.turn_id) {   // the record is gone: too much is better than nothing
      if (uncommitted.length) checkBeforeStop(uncommitted);
      if (process.exitCode === 2) console.error('(The record of the start of this turn is missing, so every uncommitted change was checked.)');
      return;
    }
    fs.rmSync(stateFile, { force: true });
    // a file that is no longer uncommitted: committed as it was (no edit), or restored
    const now = file => (Object.hasOwn(current, file) ? current[file] : fingerprint(file));
    const changed = [...new Set([...Object.keys(baseline.files), ...uncommitted])]
      .filter(file => !Object.hasOwn(baseline.files, file) || baseline.files[file] !== now(file));
    if (changed.length) checkBeforeStop(changed, uncommitted);
  }
}

readHookInput().then(run).catch(error => {
  console.error(`Codex project hook could not run: ${error.message}`);
  process.exitCode = 1;
});
