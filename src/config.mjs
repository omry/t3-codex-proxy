import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { accessSync, constants as fsConstants, existsSync, watch } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

export const DEFAULT_OVERRIDES = Object.freeze({ reviewWorkflow: true, prWaiting: true, browserRouting: true, environmentRouting: true,
  prToolRouting: true, deviceRouting: true, sudoAuthentication: true });
export const DEFAULT_ADDITIONAL_WRITABLE_ROOTS = Object.freeze([]);
export const PROVIDERS = Object.freeze({
  codex: { label: 'Codex', executable: 'codex', key: 'realCodex', local: '../config.local.json' },
  claude: { label: 'Claude', executable: 'claude', key: 'realClaude', local: '../config.claude.local.json' },
  antigravity: { label: 'Antigravity', executable: 'agy', key: 'realAntigravity', local: '../config.antigravity.local.json' },
});

function defaultConfigDirectory(env = process.env) {
  return env.XDG_CONFIG_HOME || path.join(env.HOME || os.homedir(), '.config');
}

export function resolveConfigFile({ env = process.env, packageConfigFile, provider = 'codex' } = {}) {
  const configured = env[`T3_${provider.toUpperCase()}_PROXY_CONFIG`];
  if (configured !== undefined) {
    if (typeof configured !== 'string' || !configured || !path.isAbsolute(configured)) {
      throw new Error('absolute_proxy_config_required');
    }
    return configured;
  }
  if (packageConfigFile) {
    const local = packageConfigFile instanceof URL ? fileURLToPath(packageConfigFile) : packageConfigFile;
    if (existsSync(local)) return local;
  }
  return path.join(defaultConfigDirectory(env), `t3-${provider}-proxy`, 'config.json');
}

export function findCodexExecutable(env = process.env, platform = process.platform) {
  return findExecutable('codex', env, platform);
}

export function findExecutable(name, env = process.env, platform = process.platform) {
  for (const directory of String(env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
    for (const filename of platform === 'win32' ? [`${name}.exe`, `${name}.cmd`, `${name}.bat`, name] : [name]) {
      const candidate = path.join(directory, filename);
      try { accessSync(candidate, fsConstants.X_OK); return candidate; } catch { /* Try the next PATH entry. */ }
    }
  }
  return '';
}

export function resolveOverrides(overrides = {}) {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides) ||
      Object.entries(overrides).some(([key, value]) => !Object.hasOwn(DEFAULT_OVERRIDES, key) || typeof value !== 'boolean')) {
    throw new Error('invalid_proxy_overrides');
  }
  return { ...DEFAULT_OVERRIDES, ...overrides };
}

export function resolveAdditionalWritableRoots(roots = []) {
  if (!Array.isArray(roots) || roots.some(root => typeof root !== 'string' || !root || root.includes('\0') || !path.isAbsolute(root))) {
    throw new Error('invalid_additional_writable_roots');
  }
  return [...new Set(roots.map(root => path.normalize(root)))];
}

export function inspectWritableRoots(roots = []) {
  const configured = Array.isArray(roots) ? roots : [];
  const entries = configured.map(path => {
    let processWritable = false;
    try { accessSync(path, fsConstants.W_OK); processWritable = true; } catch { /* Report the failed root. */ }
    return { path, processWritable };
  });
  const processWritable = entries.filter(entry => entry.processWritable).length;
  const status = configured.length === 0 ? 'not_configured'
    : processWritable === configured.length ? 'ready' : processWritable === 0 ? 'unavailable' : 'partial';
  return { paths: [...configured], entries, configured: configured.length, processWritable, status };
}

export function normalizeConfig(config = {}, provider = 'codex') {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('invalid_proxy_config');
  const key = PROVIDERS[provider]?.key;
  if (!key) throw new Error('unsupported_proxy_provider');
  const executable = config[key];
  if (typeof executable !== 'string' || !path.isAbsolute(executable)) throw new Error(`absolute_real_${provider}_required`);
  if (provider !== 'codex') {
    if (config.additionalWritableRoots?.length) throw new Error(`${provider}_writable_roots_unsupported`);
    return { [key]: executable, overrides: resolveOverrides(config.overrides) };
  }
  const additionalWritableRoots = Object.hasOwn(config, 'additionalWritableRoots')
    ? config.additionalWritableRoots : DEFAULT_ADDITIONAL_WRITABLE_ROOTS;
  return { realCodex: executable, overrides: resolveOverrides(config.overrides),
    additionalWritableRoots: resolveAdditionalWritableRoots(additionalWritableRoots) };
}

export async function loadConfig({ configFile, env = process.env, provider = 'codex' } = {}) {
  const info = PROVIDERS[provider];
  if (!info) throw new Error('unsupported_proxy_provider');
  configFile ??= resolveConfigFile({ env, provider, packageConfigFile: new URL(info.local, import.meta.url) });
  let config = {};
  try {
    config = JSON.parse(await readFile(configFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('invalid_proxy_config');
  }
  const executable = env[`T3_${provider.toUpperCase()}_PROXY_REAL_${provider.toUpperCase()}`];
  if (executable !== undefined && executable !== '') {
    config = { ...config, [info.key]: executable };
  }
  if (provider === 'codex' && env.T3_CODEX_PROXY_ADDITIONAL_WRITABLE_ROOTS !== undefined) {
    try { config = { ...config, additionalWritableRoots: JSON.parse(env.T3_CODEX_PROXY_ADDITIONAL_WRITABLE_ROOTS) }; }
    catch { throw new Error('invalid_additional_writable_roots'); }
  }
  return normalizeConfig(config, provider);
}

export async function writeConfig(configFile, config, { provider = 'codex' } = {}) {
  const normalized = normalizeConfig(config, provider);
  const directory = path.dirname(configFile instanceof URL ? fileURLToPath(configFile) : configFile);
  const target = configFile instanceof URL ? fileURLToPath(configFile) : configFile;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = path.join(directory, `.config.${process.pid}.${randomBytes(8).toString('hex')}.tmp`);
  try {
    await writeFile(temporary, JSON.stringify(normalized, null, 2) + '\n', { mode: 0o600 });
    await rename(temporary, target);
  } catch (error) {
    try { await rm(temporary, { force: true }); } catch { /* Preserve the original error. */ }
    throw error;
  }
  return normalized;
}

export function watchConfig(configFile, { env = process.env, onChange, report = () => {}, provider = 'codex' } = {}) {
  const filePath = configFile instanceof URL ? fileURLToPath(configFile) : configFile;
  const fileName = path.basename(filePath);
  let closed = false;
  let loading = false;
  let queued = false;
  const reload = async () => {
    if (closed) return;
    if (loading) { queued = true; return; }
    loading = true;
    try {
      const config = await loadConfig({ configFile, env, provider });
      onChange?.(config);
      report('config_reloaded');
    } catch {
      report('config_reload_failed');
    } finally {
      loading = false;
      if (queued && !closed) { queued = false; queueMicrotask(reload); }
    }
  };
  let watcher;
  try {
    watcher = watch(path.dirname(filePath), { persistent: false }, (_event, changed) => {
      if (!changed || changed.toString() === fileName) void reload();
    });
  } catch {
    report('config_watch_failed');
    return () => { closed = true; };
  }
  return () => { closed = true; watcher.close(); };
}
