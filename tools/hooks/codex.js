#!/usr/bin/env node
'use strict';
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { relativeFile, checkAfterEdit, readHookInput } = require('./after-edit.js');
const { changedPaths, checkBeforeStop } = require('./before-stop.js');

const ROOT = path.join(__dirname, '..', '..');
const STATE_DIR = path.join(ROOT, '.playwright-mcp', 'codex-hooks');
const digest = value => createHash('sha256').update(value).digest('hex');

function fingerprints() {
  const paths = changedPaths();
  if (!paths) throw new Error('could not read Git status');
  return Object.fromEntries(paths.map(rel => {
    const file = path.join(ROOT, rel);
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    let signature = null;
    if (stat?.isSymbolicLink()) signature = `link:${digest(fs.readlinkSync(file))}`;
    else if (stat?.isFile()) signature = `${stat.mode}:${digest(fs.readFileSync(file))}`;
    else if (stat) signature = `${stat.mode}:${stat.mtimeMs}`;
    return [rel, signature];
  }));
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
  if (data.hook_event_name === 'Stop' && baseline?.turn === data.turn_id) {
    fs.rmSync(stateFile, { force: true });
    const current = fingerprints();
    const changed = [...new Set([...Object.keys(baseline.files), ...Object.keys(current)])]
      .filter(file => !Object.hasOwn(baseline.files, file) || !Object.hasOwn(current, file) ||
        baseline.files[file] !== current[file]);
    if (changed.length) checkBeforeStop(changed);
  }
}

readHookInput().then(run).catch(error => {
  console.error(`Codex project hook could not run: ${error.message}`);
  process.exitCode = 1;
});
