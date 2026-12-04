# Third-party notices

The original review and PR-wait instruction strings in `src/policy.mjs` and the guidance fixture
in `test/fixtures/t3-guidance.json` are derived from
[T3 Code](https://github.com/pingdotgg/t3code), release
`v0.1.3-nightly.20261025.3655`. Additional guidance fixtures derive from
`v0.1.3-nightly.20261025.3669` and `v0.1.3` (the same source as
`v0.1.3-nightly.20261027.3754`). These versions identify fixture provenance;
fix selection ranges and tested support are recorded separately.

The environment-routing strings in `src/policy.mjs` and
`test/fixtures/t3-environment-guidance-4774.json` also derive from T3 Code
`v0.1.10-nightly.20261116.4774`, captured from live developer guidance.

The device-routing variant in `src/routing.mjs` and
`test/fixtures/t3-guidance-5305.json` derive from T3 Code
`v0.1.13-nightly.20261126.5305`, captured from the installed AppImage.

The handoff, device identifier, and administrator-authentication strings in
`src/policy.mjs`, `src/routing.mjs`, and `test/fixtures/t3-guidance-5611.json`
derive from T3 Code `v0.1.14-nightly.20261202.5611`, captured from the installed
AppImage on 2026-12-03. The fixture records its SHA-256 and partial coverage.

The Claude append boundaries in `src/claude.mjs`, the ToolSearch variant in
`src/routing.mjs`, and `test/fixtures/t3-claude-guidance-5611.json` also derive
from T3 Code nightly 5611. The fixture records its source digest and SDK protocol
provenance. The wrapper's protocol handling is implemented in this project.

The ACP envelope and session PR-linking boundaries in `src/antigravity.mjs`
and `test/fixtures/t3-antigravity-guidance-5611.json` derive from T3 Code
nightly 5611. The fixture records the source digest. ACP protocol forwarding
is implemented in this project; Antigravity is not bundled.

T3 Code's MIT notice is reproduced below. This project does not bundle T3 Code
the Codex CLI, Claude Code, or the Claude Agent SDK.

MIT License

Copyright (c) 2026 T3 Tools Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
