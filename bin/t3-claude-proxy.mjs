#!/usr/bin/env node
import { runClaudeWrapper } from '../src/claude.mjs';
import { loadConfig, resolveConfigFile } from '../src/config.mjs';
import { runConfigurator } from '../src/configure.mjs';

const counts = new Set();
function report(code) {
  if (!counts.has(code)) { counts.add(code); process.stderr.write(`t3-claude-proxy: ${code}\n`); }
}
try {
  const provider = 'claude';
  const configFile = resolveConfigFile({ provider, packageConfigFile: new URL('../config.claude.local.json', import.meta.url) });
  if (process.argv[2] === 'configure') process.exitCode = await runConfigurator({ provider, configFile });
  else process.exitCode = await runClaudeWrapper({ ...await loadConfig({ provider, configFile }), args: process.argv.slice(2), report });
} catch (error) {
  report('startup_or_protocol_failed');
  if (error?.message === 'absolute_real_claude_required') {
    process.stderr.write('t3-claude-proxy: configuration required; run `t3-claude-proxy configure` first.\n');
  }
  process.exitCode = 1;
}
