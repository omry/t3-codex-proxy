# Claude adapter

`t3-claude-proxy` is a separate executable in the same package as
`t3-codex-proxy`. Both use the shared guidance policy, MCP proxy, diagnostics,
and process forwarding. Claude and Codex keep their own protocol adapters.
Antigravity has a separate [ACP adapter candidate](antigravity.md).

The project and npm package are named `t3-agent-proxy`. The executable names
remain `t3-claude-proxy` and `t3-codex-proxy`, with separate provider configuration.
The renamed package has not been published. A live Claude check has passed;
see [verification evidence](verification.md) for its scope and qualifications.

## Local setup

Requires Node.js 24+ and a native Claude Code executable. From this checkout:

```sh
node bin/t3-claude-proxy.mjs configure
```

Open the printed setup URL. Select the original Claude executable, not either
proxy. The separate Claude configuration lives at
`$XDG_CONFIG_HOME/t3-claude-proxy/config.json`, or
`~/.config/t3-claude-proxy/config.json`. Use `T3_CLAUDE_PROXY_CONFIG` for another
absolute path. For local development, `config.claude.local.json` in the checkout
is also recognized; it is excluded from version control and the npm package.
`T3_CLAUDE_PROXY_REAL_CLAUDE` can supply the original executable for an isolated
launch. The configuration shape is:

```json
{
  "realClaude": "/absolute/path/to/claude",
  "overrides": {
    "reviewWorkflow": true,
    "prWaiting": true,
    "browserRouting": true,
    "environmentRouting": true,
    "prToolRouting": true,
    "deviceRouting": true,
    "sudoAuthentication": true
  }
}
```

After coordinating any interruption, set the Claude provider's Binary path in
T3 to the absolute path of this checkout's `bin/t3-claude-proxy.mjs`. Let T3
start its next Claude SDK process through the wrapper. If the running provider
still uses its previous executable, coordinate a restart before testing. Do
not restart the shared backend during another active task without coordination.

In a Claude session running through the candidate, request `proxy-check`.
Claude may need ToolSearch to discover the read-only `proxy-check` MCP tool.
Inspect the actual system guidance and tool descriptions as its checklist
requires. The complete checklist and exact override mappings are also included
in the structured result because native clients may omit text-only content. Counts and source fixtures do not prove what reached the model.
Retained old instructions can still conflict; a context containing them cannot
be reported clean merely because corrected instructions also arrived.

Claude configuration is read when its wrapper process starts. Changes apply
to the next process; they do not replace an already-running system prompt.
Codex's existing configuration and hot reload behavior remain separate.

## Protocol and compatibility boundaries

The captured T3 nightly `0.1.14-nightly.20261202.5611` uses Claude Agent SDK
`0.3.321`. The SDK launches the CLI with stream-json input/output. It sends its
system-prompt append in an `initialize` control request and HTTP MCP endpoints
through `--mcp-config`. The wrapper also handles `mcp_set_servers` reconnections
and correlated `SubagentStart` device guidance returned by T3's hook callback.
Normal CLI invocations, version probes, user messages, custom system prompts,
and user launch-argument append text pass through. Unknown T3 wording stays
visible and produces fixed warnings without logging its contents.

The SDK does not supply T3's version on this boundary. Claude diagnostics report
the version as unknown and compatibility as guarded by captured guidance.
They do not claim a matching nightly range or exact-version/live support.
Known substitutions still require their text guards. The model must inspect
its actual context before declaring any compatibility check passed.

Codex-specific writable-root policy does not apply to Claude. The Claude
configuration rejects nonempty `additionalWritableRoots`; use Claude/T3's own
permission settings for its workspace. Windows `.cmd`/`.bat` launchers with SDK
JSON arguments are not supported; use the native executable. Claude support
has only been checked locally on Linux so far.

## Isolated checks

Run the full tests and syntax/package checks from the checkout:

```sh
npm run check
npm test
npm run pack:check
```

To test the real SDK's launch and initialize behavior with a fake CLI and MCP
server, supply the absolute path of its installed module:

```sh
node scripts/smoke-claude.mjs /absolute/path/to/claude-agent-sdk/sdk.mjs
```

CI installs the captured SDK version into a temporary directory for this test.
It requires no Claude account and sends no model request. A separate native
handshake check uses an empty temporary home, disables hooks, and sends no user
prompt or model request:

```sh
node scripts/handshake-claude.mjs /absolute/path/to/claude
```

These are isolated transport checks. Neither replaces a live T3 `proxy-check`.
