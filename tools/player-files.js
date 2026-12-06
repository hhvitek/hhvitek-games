'use strict';

// Release and changelog checks use the same classification for repository changes.
const DEV_FILES = /^(tools|docs|\.agents|\.claude|\.codex|\.github|\.playwright-mcp|games\/_template)\//;

function isPlayerFile(file) {
  return !DEV_FILES.test(file) && !file.endsWith('.md') && !file.startsWith('.git') && file !== 'LICENSE' && file !== '.mcp.json';
}

module.exports = { isPlayerFile };
