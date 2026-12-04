import { spawn } from 'node:child_process';
import { realpath } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { constants as osConstants } from 'node:os';
import { JsonLines } from './framing.mjs';

const WINDOWS_SHELL_META = /["&|<>()^%!;]/;
export function usesWindowsCommandShell(executable, platform = process.platform) {
  return platform === 'win32' && /\.(?:cmd|bat)$/i.test(executable);
}
export function windowsShellInputIsSafe(value) {
  return typeof value === 'string' && !WINDOWS_SHELL_META.test(value) &&
    ![0, 10, 13].some(code => value.includes(String.fromCharCode(code)));
}

export async function runProcess({ executable, args, input = process.stdin, output = process.stdout,
  stderr = process.stderr, report = () => {}, prepare, wrapperPaths = [] }) {
  let child, prepared, killTimer, eofTimer, signalled;
  let finished = false, failed = false;
  const workers = [];
  const ownGroup = Boolean(prepare) && process.platform !== 'win32';
  const sendSignal = signal => {
    if (!child?.pid) return;
    if (ownGroup) { try { process.kill(-child.pid, signal); } catch { /* Already exited. */ } }
    else child.kill(signal);
  };
  const terminate = signal => {
    sendSignal(signal);
    if (child) {
      killTimer ??= setTimeout(() => sendSignal('SIGKILL'), 2000);
      killTimer.unref();
    }
  };
  const stop = signal => { signalled ??= signal; terminate(signal); };
  const onTerm = () => stop('SIGTERM');
  const onInt = () => stop('SIGINT');
  process.on('SIGTERM', onTerm);
  process.on('SIGINT', onInt);
  const pump = (promise, fromInput = false) => workers.push(promise.catch(error => {
    if (finished || (fromInput && ['EPIPE', 'ERR_STREAM_PREMATURE_CLOSE'].includes(error.code))) return;
    if (!signalled) { failed = true; report('stdio_forward_failed'); }
    stop('SIGTERM');
  }));
  try {
    let actual;
    try { actual = await realpath(executable); } catch { /* Spawn reports missing files. */ }
    for (const wrapper of wrapperPaths) {
      let resolved;
      try { resolved = await realpath(wrapper); } catch { continue; }
      if (actual === resolved) throw new Error('recursive_wrapper');
    }
    prepared = await prepare?.();
    if (signalled) return 128 + (osConstants.signals[signalled] ?? 1);
    const launchArgs = prepared?.args ?? args;
    if (usesWindowsCommandShell(executable) &&
        [executable, ...launchArgs].some(value => !windowsShellInputIsSafe(value))) {
      throw new Error('unsafe_windows_command_shell_argument');
    }
    child = spawn(executable, launchArgs, { detached: ownGroup, shell: usesWindowsCommandShell(executable),
      stdio: ['pipe', 'pipe', 'pipe'], env: prepared?.env ?? process.env });
    child.once('exit', () => { if (ownGroup) terminate('SIGTERM'); });
    const exited = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, signal) => resolve({ code, signal }));
    });
    pump(prepared?.rewriteInput
      ? pipeline(input, new JsonLines(prepared.rewriteInput), child.stdin)
      : pipeline(input, child.stdin), true);
    child.stdin.once('finish', () => {
      if (!prepare) return;
      eofTimer ??= setTimeout(() => stop('SIGTERM'), 2000);
      eofTimer.unref();
    });
    pump(prepared?.rewriteOutput
      ? pipeline(child.stdout, new JsonLines(prepared.rewriteOutput), output, { end: false })
      : pipeline(child.stdout, output, { end: false }));
    pump(pipeline(child.stderr, stderr, { end: false }));
    const { code, signal } = await exited;
    finished = true;
    input.unpipe();
    input.destroy();
    await Promise.allSettled(workers);
    return failed ? 1 : code ?? 128 + (osConstants.signals[signal] ?? 1);
  } finally {
    input.destroy();
    clearTimeout(eofTimer);
    clearTimeout(killTimer);
    process.off('SIGTERM', onTerm);
    process.off('SIGINT', onInt);
    if (ownGroup || (child?.exitCode === null && child?.signalCode === null)) sendSignal('SIGKILL');
    await prepared?.close?.();
  }
}
