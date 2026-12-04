# Antigravity adapter candidate

`t3-antigravity-proxy` wraps Antigravity's `agy acp` executable. It shares the
Codex and Claude adapters' guidance rules, MCP proxy, setup page, diagnostics,
and process forwarding. This local candidate passed a live T3 `proxy-check`
on 2026-12-04 with Antigravity 1.5.24 and T3 nightly 5611.

## Configure

From this checkout, run:

```sh
node bin/agy configure
```

Open the printed loopback URL and select the original `agy` or `antigravity`
executable. The default configuration is
`~/.config/t3-antigravity-proxy/config.json` (under `XDG_CONFIG_HOME` when set).
A minimal configuration is:

```json
{
  "realAntigravity": "/absolute/path/to/agy"
}
```

`T3_ANTIGRAVITY_PROXY_CONFIG` selects an absolute configuration path.
`T3_ANTIGRAVITY_PROXY_REAL_ANTIGRAVITY` overrides the executable path.
The same seven guidance switches apply as for the other providers. Additional
Codex writable roots are not supported. T3 and Antigravity retain control of
permission modes and authentication.

In T3, open Settings → Providers → Antigravity. Scroll below Antigravity setup
to Runtime, then set Binary path to:

```text
/home/omry/dev/t3-codex-proxy/bin/agy
```

Use a new Antigravity session after changing the path. An existing ACP process
keeps its original executable. Coordinate any shared backend restart first.
Send `proxy-check` and inspect the received instructions and tool metadata.
The local diagnostic is declared directly by the MCP proxy. Deferred tools
continue to use T3's `tool_search` and `tool_call`.

T3 nightly 5611 requires a custom executable to have the filename `agy` or
`antigravity`, either directly or after resolving its symlink. The source
entry file is therefore `bin/agy`; npm still installs the command
`t3-antigravity-proxy`.

## Protocol boundary

The captured T3 nightly is `0.1.14-nightly.20261202.5611`. Native Antigravity
`1.5.24` negotiates ACP v1 and supports the Antigravity system-prompt append.
The wrapper recognizes `acp` invocations; other commands, including help and
version probes, pass through. It does not change the negotiated protocol.

T3 supplies its version in the ACP initialize request. The shared version
rules select guidance rewrites. Antigravity reports assumed compatibility,
even when that T3 version has Codex fixture coverage. Unsupported versions
retain their original guidance.

ACP does not provide a developer-message field. T3 sends its instruction
block before `<user_request>` inside a text block. The adapter rewrites the
recognized leading envelope in successful T3 sessions. It preserves the user
request, attachments, app context, and unrelated protocol traffic. Unknown
boundaries and changed instruction text remain visible for diagnosis. It also
rewrites the session PR-linking append and T3's separate final runtime block.

Antigravity 1.5.24 does not advertise HTTP MCP. T3 therefore launches its stdio
`acp-mcp-bridge`; the wrapper routes that bridge's endpoint through the shared
HTTP proxy while preserving its command, authentication and exposure settings.
Named T3 HTTP configurations are also handled. The inherited terminal fallback
endpoint uses the same proxy. Other MCP servers remain unchanged.

Deferred tool-search results receive the shared tool-description rewrites.
Identified waiting replies through `tool_call` receive the same guarded `next`
normalization as direct calls. The diagnostic makes an authenticated
`tools/list` request without the deferred-list filter to inspect complete tool
metadata. Normal tool exposure stays deferred. This does not change which
tools the caller may execute or grant permissions.

## Verification

Automated coverage checks captured default and plan/device envelopes, user
request preservation, session/resume correlation, session PR guidance, provider
configuration, setup, HTTP and stdio routing, authentication, deferred tool
search and calls, and diagnostic metadata. The full repository suite also
checks existing Codex and Claude behavior.

Native Antigravity 1.5.24 initialize passed through the wrapper with an empty
temporary profile on 2026-12-04. Reproduce it with
`node scripts/handshake-antigravity.mjs /absolute/path/to/agy`.
This is separate from a live model check. Initialize does not authenticate,
create a session, run inference, or prove that the model received rewritten
guidance.

The live `proxy-check` passed all ten instruction compatibility checks on
T3 nightly 5611, Antigravity 1.5.24, and `gemini-4-neon-high` on 2026-12-04.
The session called the diagnostic and `orchestrator_capabilities` successfully
and inspected the received guidance and deferred tool descriptions. Device
guidance was not active; only its exposed descriptions were checked. This
does not demonstrate delegate timers, timeout recovery, or live device control.
A release still requires the review, CI and approval steps in RELEASE.md.
