# Verification

## Antigravity adapter; local candidate

Local validation on 2026-12-04:

- All 334 tests pass, including the Antigravity ACP integration and all existing
  Codex and Claude tests. `npm run check` passes.
- Native Antigravity 1.5.24 completes ACP v1 initialize through the wrapper with
  an empty temporary HOME/app-data directory. No authentication, session creation,
  or inference ran. Reproduce with `node scripts/handshake-antigravity.mjs /absolute/path/to/agy`.
- `npm run pack:check` includes all three executables and the Antigravity guide.
  It excludes local configuration, tests, fixtures and investigation evidence.
- The installed T3 nightly 5611 fixture records its source SHA-256. Antigravity
  derives compatibility from T3's initialize client version and still reports
  assumed compatibility; Codex fixture coverage does not imply ACP coverage.

Live verification passed on 2026-12-04 in the existing Antigravity test thread,
using T3 nightly 5611, Antigravity 1.5.24 and `gemini-4-neon-high`. The model
called `proxy-check` and `orchestrator_capabilities`, inspected its received T3
guidance and deferred tool descriptions, and reported all ten checks PASS.
Device guidance was not active; only its descriptions were checked. This
verifies instruction consistency and authenticated MCP connectivity, not live
delegation timers, timeout recovery or device control.

The initial test had used the original executable because the provider was
not configured. T3 also requires a custom Antigravity executable to be named
`agy` or `antigravity`, directly or after symlink resolution. The source entry
is now `bin/agy`; npm still installs `t3-antigravity-proxy`. The provider's
`binaryPath` now points to this checkout entry. T3 hot-reloaded the setting,
and a fresh session launched the wrapper without a shared backend restart.
No remote branch or npm release was changed. See [setup and limits](antigravity.md).

## Claude support and t3-agent-proxy rename; local candidate

The candidate provides `t3-claude-proxy` beside `t3-codex-proxy`, sharing the
text rules, MCP rewriting, diagnostics, configuration/setup helpers and process
forwarding. No Antigravity adapter was included in that candidate. The GitHub repository is now
[omry/t3-agent-proxy](https://github.com/omry/t3-agent-proxy), local npm metadata
uses `t3-agent-proxy`, and the local Sapling remote points to the renamed repo.
No source changes, release tags or npm packages have been pushed or published.
The checkout directory and both provider command/configuration names remain
unchanged so existing provider paths keep working.

Local validation on 2026-12-04:

- All 323 tests pass, including captured Claude prompt boundaries, preservation
  of user appends/input, disabled overrides, MCP reconnects, correlated device
  hooks, authenticated metadata, stateless diagnostic requests, structured-only
  diagnostic clients and both setup forms. Form round-trip coverage also found
  and repaired newline escaping.
- Syntax/package checks pass. The renamed tarball contains both entry points
  and shared modules, matches the checkout byte-for-byte and excludes tests,
  local configuration and research evidence. A temporary-prefix installation
  exposes both commands; their native version probes succeed.
- T3 nightly 5611's bundled Claude Agent SDK `0.3.321` launches the wrapper with
  a fake CLI/MCP server. Shared prompt rewrites, preserved user append/input and
  authenticated metadata pass without a model request.
- Native Claude `2.1.335` accepted initialize with an empty temporary home and
  no user prompt or model request. The executable updated to `2.1.336` during
  validation; its first isolated 10-second handshake timed out, and a repeat
  passed. No native startup-performance claim is made.
- The existing isolated real-Codex `0.173.0` smoke passes with the captured
  nightly 5611 guidance and enabled overrides after the shared-process,
  diagnostic and route changes. Model/MCP responses are local fixtures.

After user authorization, the Claude provider's Binary path changed from
`claude` to this checkout's `bin/t3-claude-proxy.mjs`. All other T3 settings were
preserved. No shared backend was restarted. A private settings backup and local
verification records are retained under `.local/claude-support/`.

One user-authorized [temporary Claude verification thread](t3-thread://v2/714d9612-7992-4d9f-aeae-6d77c2f5f81e/mcp:launch:537fed2110acad4b5f9d846550beb2b8351fbf723d56b19539980a560b0c817f)
was reused with fresh contexts. The first diagnostic failed with `Required
request metadata is missing`. T3's stateless MCP validation requires `_meta`
and routing headers. The proxy now preserves `_meta`, updates `Mcp-Method`
for its tools/list authorization request and removes the obsolete `Mcp-Name`.
A regression reproduces that failure and validates the repair.

The second live report found all ten checks passing, with device guidance
inactive. A check after the rename reported device routing UNKNOWN because
Claude's native client projected only structured diagnostic data, omitting the
text checklist and its inactive-device qualification. Captured tool output
confirmed that the full checklist was absent. The proxy now includes the same
unchanged checklist plus exact labels and override mappings in structuredContent.
This repairs checklist delivery without weakening the evidence requirements.
The intermediate UNKNOWN report is retained as evidence.

The fourth, final live report starts `✅ Proxy check passed.` and reports all
ten checks enabled and PASS. It follows the full checklist, inspects actual
received system guidance, tool descriptions and waiting schemas, and succeeds
with both live `proxy-check` and read-only `orchestrator_capabilities`. It quotes
this received environment restriction:

> Use T3 environment tools only when the user explicitly asks you to use a T3-linked environment… A host, VM, load balancer, service endpoint, or repository named as a debugging target does not by itself request environment linking.

It quotes this complete remaining credential bullet:

> A login, token, PIN or pairing code only the user can give: call `request_secret`, not a chat ask or a handoff. Not for access you have. Asked only to schedule: `schedule_task` without running its prompt.

No T3 sudo-password requirement, sudo recipe or proxy-added replacement policy
is visible. Device guidance is inactive; only its exposed descriptions were
checked live. Device operations, delegate waits, timers and timeout recovery
were not exercised. Claude still reports T3 version unknown and content-guarded
compatibility, not a version-range match. The source capture and its limits
remain in `test/fixtures/t3-claude-guidance-5611.json`.

This is a truth fix for live instruction and diagnostic delivery. The temporary
verification thread is archived after saving the final evidence. The initial T3
project-title update was denied because the calling thread lacked full-access
mode. After the user granted temporary full access on 2026-12-04, the title was
changed to `t3-agent-proxy` and read back successfully. Independent release
review, external CI, release qualification
and explicit publication approval remain pending. The older Codex release
evidence below is historical.

## Release 0.1.10: remove T3 sudo instructions without replacement

The user simplified the sudo requirement before merge or publication: remove
T3's sudo-specific instructions without adding a proxy policy. The revised
matcher removes sudo passwords from the original credential list and deletes
the known sudo command recipe. The remaining credential and scheduling text is
unchanged. No administrator-authentication sentence is injected. The diagnostic
checks for that absence; it no longer requires a proxy policy sentence.

The older candidate and live report below are retained as historical evidence.
They do not verify this revised removal behavior. The revised candidate passes
all 307 tests, syntax/package checks, and enabled/disabled real-Codex 0.173.0
smoke checks. The independent reviewer approved its source and documentation.
After initially leaving the revision local, the user explicitly requested the
wrapper restart and testing. The guarded `kill -TERM 2464901` interrupted its
own provider turn as expected. The continuation confirmed PID 2464901 is gone;
replacement checkout wrappers 2861279 and 2862594 run the updated source.
No additional signal was sent.

The existing temporary verification thread was reused with a fresh provider
context. Its [second live report](t3-thread://v2/714d9612-7992-4d9f-aeae-6d77c2f5f81e/mcp:launch:03bb82bd104b868f0e4b76c854e91345d5c5180732350fcc6d9d7265e6a45155)
passed **all ten compatibility checks** on T3
`0.1.14-nightly.20261202.5611`, assumed compatible through its nightly range.
The report explicitly confirmed no sudo-password requirement, no `sudo -n` /
`sudo -S` recipe, and no proxy-added administrator-authentication policy in its
received T3 developer guidance. It quoted this complete remaining bullet:

> A login, token, PIN or pairing code only the user can give: call `request_secret`, not a chat ask or a handoff. Not for access you have. Asked only to schedule: `schedule_task` without running its prompt.

The user's own AGENTS.md graphical-sudo instructions remained present. Its live
`proxy-check` and read-only `orchestrator_capabilities` calls connected, and both
proxy-process access and the current-turn create/delete marker check passed for
`/home/omry/.local/state/awd`. Device developer guidance remained inactive; only
its exposed descriptions were checked live. No device operation, sudo command,
administrator-password request, actual delegate wait, or timeout recovery was
exercised. The changed device paragraph remains covered by isolated tests.

After recording the second result, the coordinator archived the temporary
thread again and confirmed its archived state. No new thread was created.

This is a truth fix: the running proxy now removes the intrusive sudo
instructions without adding policy. The original conversation still retains
older developer instructions, so its historical conflicts are not used as a
clean-check result. Release PR #18 still contains the earlier candidate; the
removal-only revision has not been pushed. The PR is not merged and nothing is
published. Release qualification remains on hold pending explicit resume.

## Earlier nightly 5611 candidate; replacement-policy live check

The 2026-12-03 live diagnostic on T3 `0.1.14-nightly.20261202.5611`
connected but failed environment routing. The received linked-machine bullet
now appends a same-thread `t3_thread_handoff` instruction. The old paired-line
guard therefore preserved both original routing bullets. A read-only audit of
the installed AppImage also found a device-section mismatch: T3 now uses
`deviceId` in its discovery and delegation instructions. Device developer
guidance is inactive in this conversation, so the live diagnostic could not
expose that mismatch.

`test/fixtures/t3-guidance-5611.json` captures the exact orchestration sections,
browser and device guidance, PR block, and nine selected tool descriptions
from the installed AppImage. Its SHA-256 is
`09a0f790043ba3b8fb6f63de880f4048343601b0a47379c776502deb2b5c0fe0`.
The review and PR blocks, browser instructions, and most selected tool
descriptions match the previous 5305 capture. The shorter thread-wait tool
description still matches the existing substitution. Tool schemas and waiting
results were not recaptured; 5611 remains assumed compatible.

The local candidate adds a guarded environment variant that preserves the
handoff sentence and a whole-device-section variant that preserves `deviceId`.
It also adds the independent, default-enabled `sudoAuthentication` override.
That override replaces the known combined credential/sudo bullet with guidance
to follow the user's administrator-authentication instructions, including
`AGENTS.md`. It removes the sudo-password collection requirement and the
`sudo -n` / `sudo -S` recipe while preserving other secret and scheduling
instructions. The configurator and diagnostic expose the new switch; the
diagnostic now requires ten instruction checks. It never runs sudo to test
this policy.

The captured-source regression reproduced the environment failure before the
repair. All 306 tests, syntax checks, and the package dry run pass. Enabled and
all-disabled isolated real-Codex 0.173.0 smoke checks pass with the 5611 capture.
They verify initial developer context, tagged reinjection, direct/regular tool
metadata, waiting-result transport, and the ten-check diagnostic at fake local
model and MCP endpoints. The repaired machine and sudo instructions reach
inference, while the disabled path preserves T3 wording. No live T3 action was
performed by those smoke checks. CI now includes both 5611 smoke modes.

After the user explicitly approved the coordinated restart, the guarded
`kill -TERM 2358449` command interrupted its own provider turn. The queued
continuation resumed successfully. A process check confirmed PID 2358449 is
gone and replacement wrapper PID 2464901 runs this checkout's app-server.
No second restart was attempted.

The replacement's live `proxy-check` connects on nightly 5611 and exposes
`sudoAuthentication: true` and the ten-check checklist. The newly received
`t3_code_orchestration_02` developer block contains the explicit-request
restriction for environment linking, preserves same-thread handoff, and defers
administrator authentication to the user's instructions including AGENTS.md.
It omits T3's original sudo-password collection and `sudo -n` / `sudo -S`
recipe. This verifies live delivery of both changed orchestration rules, not
just a source or test representation change.

The full retained transcript still includes the pre-restart developer block
with original environment and sudo instructions. Under the diagnostic's rule
that a visible older conflict remains a failure even after corrected guidance
arrives, the resumed conversation therefore reports FAIL for environment
routing and sudo authentication. The other eight instruction checks passed after
inspection of received guidance, effective waiting-tool schemas, and exposed
tool descriptions. A fresh-context live check was needed for a clean all-ten
result; the diagnostic was not weakened to hide retained conflicts.

The read-only `orchestrator_capabilities` call succeeds. Both proxy-process
access and the current-turn create/delete marker check pass for
`/home/omry/.local/state/awd`. Device developer guidance remains inactive here;
only its tool descriptions were checked live. Delivery of the repaired device
paragraph remains covered by the isolated real-Codex smoke, not a live device
session. No device access was enabled, no administrator command or password
prompt was used, and no system sudo setting or published release was changed.

The user then explicitly authorized one temporary verification thread. The
fresh [live verification report](t3-thread://v2/714d9612-7992-4d9f-aeae-6d77c2f5f81e/mcp:launch:03bb82bd104b868f0e4b76c854e91345d5c5180732350fcc6d9d7265e6a45155)
completed with **all ten compatibility checks PASS** on nightly 5611. It made
its own live `proxy-check` and `orchestrator_capabilities` calls, inspected
received developer guidance and exposed tool descriptions, checked the returned
waiting-tool schemas, and passed its current-turn root marker test. It reported
no conflicting original environment or sudo instruction in its active context.

The fresh thread quoted this received environment restriction:

> Use T3 environment tools only when the user explicitly asks you to use a T3-linked environment or delegate work to another machine through T3.

It quoted this received administrator-authentication policy:

> For sudo and other administrator authentication, follow the user's instructions, including AGENTS.md. T3 does not select the authentication method or require collecting an administrator password through `request_secret`.

It also confirmed receipt of the user's graphical-authentication rule from
AGENTS.md. Device guidance was inactive in that thread too; only the exposed
device descriptions were checked live. No device operation, sudo command,
administrator prompt, actual delegate wait, or timeout recovery was exercised.

After recording the result, the coordinator archived the temporary thread and
confirmed its archived state through T3. No temporary thread remains active.

For the earlier replacement-policy design, the source and live instruction
changes were truth fixes. That clean diagnostic confirmed its installed
guidance without weakening the checks or removing older history from the
original conversation. It does not qualify the revised removal-only design.
The original conversation retains that historical conflict; new sessions
received that candidate's policy. Nothing was
published, and T3 5611 remains assumed compatible through its nightly range.

## Earlier replacement-policy candidate: independent-review correction

The independent release reviewer found that the first sudo implementation could
partly rewrite unknown text when one block contained both an exact recognized
line and a copy with appended policy. The correction applies the substitution
to exact individual lines, preserves LF/CRLF delimiters, and reports separate
unknown sudo lines even when another line was recognized. A mixed-line
regression covers initial context, reinjection, and idempotence. This changes
handling of mixed/unknown input. At that earlier checkpoint, the replacement
policy quoted in the live verification above was unchanged. The user later
removed that policy from the release design, as recorded at the top of this file.

The reviewer approved the correction after 47 focused checks and an independent
mixed-line reproduction. That earlier replacement-policy candidate passed 307
tests, syntax/package checks, and enabled/disabled real-Codex 0.173.0 smoke
checks. Its review and validation do not qualify the revised removal-only
candidate.

## Post-upgrade nightly 5372 check

Verified locally on 2026-11-28 after the user updated and restarted T3 to
`0.1.14-nightly.20261128.5372`. The installed AppImage SHA-256 is
`ffdf7ae8a13ce6725e33e1861c12b88761932d4f77061d94768dff201cec1f37`,
matching the official release asset. The staged 5359 activation script was not
run. The user reported a passing live `proxy-check` after the update.

Inspection of the installed 5372 bundle found the same orchestration sections,
browser guidance, device section, PR block, and eight selected tool descriptions
as the 5305 capture. Enabled and disabled real-Codex smoke checks passed with
that byte-identical guidance advertised as 5372. No further matcher repair was
needed. The version remains assumed compatible because complete exact-version
tool schemas and waiting results were not captured.

The current live diagnostic connects successfully. Received review, waiting,
browser, environment, and PR guidance and exposed tool descriptions remain
consistent with the workflow-controlled policy. The effective waiting-tool
schemas contain no conflicting instruction. Both the proxy-process check and
the current-turn create/delete check pass for `/home/omry/.local/state/awd`.

Agent device access was initially off. With the user's approval, a temporary
project-only override was enabled and a new turn was queued in this conversation.
The device developer paragraph was still absent from the received context on
that turn. The prior project setting was then restored, with the global setting
unchanged. This first attempt did not establish live paragraph delivery.

The user then approved one fresh temporary T3 verification thread. With the same
project-only access override enabled, that fresh thread received the corrected
device paragraph. It quoted the complete received section and confirmed workflow
control of tool choice and recovery, with no unconditional T3-only restriction.
The `device_open` and `device_screenshot` descriptions agreed. Its live diagnostic
connected on nightly 5372. The project access setting was restored to its exact
prior state and the temporary thread was archived after completion. This verifies
live delivery of the repaired guidance. No device was operated or device behavior
tested, and nothing was published.

## Nightly 5305 matcher audit; device fix activated

Verified locally on 2026-11-28 with T3 `0.1.13-nightly.20261126.5305` and
Codex 0.172.0. The new fixture captures the exact orchestration sections,
browser and device guidance, PR block, and selected tool descriptions from the
installed AppImage, with its SHA-256 recorded. Tool schemas and waiting results
were not recaptured in this fixture, so the version remains assumed compatible.

The source comparison found one unmatched surface: T3 changed the device
section's explicit-user exceptions and delegated-recipe restriction. The proxy
still matched only the 5245 section, so it preserved the new conflicting device
guidance. Review context, reviewer continuity, fixer assignment, delegate waits,
browser routing, environment routing, PR waiting, PR-tool routing, and the
selected tool descriptions still matched. The installed waiting-result hint
also matches an existing normalization rule.

The repair adds an exact whole-section match for the observed 5305 device text
and reuses the existing workflow-controlled replacement. The 5245 variant remains
supported. Unknown wording stays unchanged with a content-free warning. This is
a local guidance truth fix: it changes the conflicting instructions rather than
relaxing the diagnostic's claims.

The captured-source regression failed on the device section before the repair
and passed afterward. All 293 tests, syntax checks, and the package dry run pass.
Real-Codex smoke checks with enabled and disabled overrides pass using this
fixture. They verify initial context, tagged reinjection, tool descriptions,
and diagnostic delivery at isolated fake model/MCP endpoints. The changed device
guidance reaches inference when enabled and stays unchanged when disabled.
No live device was operated.

The subsequent live `proxy-check` remained connected on nightly 5305. The
current received developer context contains all three review rules previously
reported UNKNOWN. Inspection of the received guidance, effective waiting
schemas, and exposed tool descriptions supports all nine current compatibility
checks. Both proxy-process access and the current-turn create/delete check pass
for `/home/omry/.local/state/awd`.

After the user approved activation on 2026-11-28, the T3-managed shared Codex
wrapper PID 2125135 received SIGTERM and exited. T3 started replacement wrappers
4091968 and 4093994 from this checkout after the matcher file changed. The
post-restart live diagnostic reconnected and passed all nine current instruction
checks after inspection of received guidance and tool metadata. The writable-root
create/delete check passed again. The one-time continuation task was disabled
after it ran. AWD run `run_67kp2jmh9qn8s4sr53j7n4tnty` records this activation.

Device developer guidance is inactive in this live conversation. The live check
therefore covers its exposed tool descriptions, not the new device-section
substitution. The repair is loaded, but delivery of the changed device section
was verified only through the isolated real-Codex smoke. No live device was
operated, and the inactive capability was not enabled for this check. No
publication occurred. The earlier review-context omission was not reproduced as
a matcher failure; the device repair addresses a separate confirmed mismatch.

## Waiting-tool diagnostic evidence; verified locally

Verified locally on 2026-11-27. The running diagnostic on T3
`0.1.13-nightly.20261126.5305` had a complete waiting-tool list and no known
conflicts, but did not return the schemas needed for agent inspection. The
direct tool definitions exposed to the agent did not show those schemas.

The diagnostic now returns the effective descriptions and complete output
schemas for the three waiting tools in its text and in
`delegateWaitingEvidence.tools`. These are observations from the authenticated
tool list after proxy rewrites. `outputSchema: null` records that upstream
defines no schema; missing tools, missing descriptions, and partial lists remain
distinct. Known conflicts still fail, and conflict-free metadata still requires
agent inspection of the evidence and received guidance before PASS.

Both new regressions failed before implementation. All 290 tests, syntax checks,
and the package dry run passed afterward. Real-Codex 0.172.0 smoke checks with
enabled and disabled overrides verified that schema evidence reaches the next
inference through the diagnostic. They used isolated fake model and MCP servers,
the composite nightly 5245 fixture, and advertised nightly 5305; they did not
exercise live delegation. Review covered metadata preservation, unfamiliar and
nested schema instructions, disabled passthrough, missing evidence, and direct
tool delivery limits.

This is a diagnostic truth fix: it exposes previously unavailable evidence
without relaxing the pass criteria. At the original checkpoint, a subsequent
live diagnostic still lacked the new `tools` field and verification remained
pending a coordinated reload. The 2026-11-28 activation above subsequently
confirmed the effective descriptions and complete schemas in the live
diagnostic. No publication was performed.

## PR tool choice, device tool choice, and environment-link descriptions

Verified locally on 2026-11-26 against partial source captures from installed
T3 `0.1.13-nightly.20261125.5245`, commit `1c3f0ee88fc7`. This capture does not
add the release to the complete exact-version coverage list.

The new independent `prToolRouting` and `deviceRouting` switches default to
true. PR tool selection follows the user's workflow, including `gh` or `cafe`
when selected, while retaining PR and issue linking. Device instructions and
the `device_open` and `device_screenshot` descriptions let the workflow choose
tools and recovery, keeping T3 as the default and retaining session ownership.
The existing `environmentRouting` switch now also requires an explicit request
in the `t3_environment_link` description. Config validation, setup controls,
examples, and the nine-check diagnostic include these changes.

These are local guidance truth fixes: the changed output removes the conflicting
instructions instead of merely hiding the claims in the diagnostic. Live instruction delivery was subsequently checked after the proxy reloaded this
checkout, as recorded below.
The diagnostic now detects preserved conflicting environment and device tool
descriptions; a clean metadata scan still needs actual received-context inspection.

The focused new routing tests failed before implementation. After implementation,
all 288 tests and syntax checks passed. The full suite requires execution outside
the sandbox for temporary loopback listeners and child processes; the initial
sandbox attempt failed with EPERM. The package dry run passed with a temporary
npm cache because the default cache is read-only in the sandbox.

Isolated real-Codex 0.172.0 smoke checks passed with all overrides enabled and
with all disabled, advertised as nightly 5245. Temporary fake model and MCP
servers verified initial and reinjected developer context, regular tool-description
discovery reaching inference, direct waiting descriptions and replies, and the
nine-check diagnostic. No live device, delegate, or linked machine was exercised.
The subsequent live `proxy-check` on nightly 5245 passed all nine instruction
checks. The current developer runtime lets the workflow choose PR tools,
including `gh` and `cafe`. Current discovery exposes environment linking only
on an explicit request and device-tool descriptions that defer tool choice to
the workflow. Device developer guidance is not active in this conversation;
its complete rewrite was verified by the isolated real-Codex smoke, while the
live check covers the exposed descriptions. The waiting metadata scan was
complete, with no known conflicts; installed output schemas use a plain-string
`next`. Both proxy-process access and this turn's create/delete marker check
passed for `/home/omry/.local/state/awd`. The earlier read-only
`orchestrator_capabilities` call in this thread succeeded; the live diagnostic
also authenticated a fresh upstream `tools/list` request.

This is instruction-delivery verification, not a demonstration of a live device,
delegate timeout, or environment-link operation. At the time of that live check, publication, a version bump,
and remote push had not occurred.


## Nightly 5191 PR watching; verified live

Verified on 2026-11-25 with T3 `0.1.12-nightly.20261124.5191`.
The nightly changed the `watch_pull_request` description, so the old guarded
rewrite missed it and left "After this call, end your turn." in the live tool.
The initial all-green agent report missed that conflict.

The description-only fixture records the exact live catalog wording, checked
against the installed AppImage server bundle. It does not claim complete
version or schema coverage. The diagnostic regressions failed before detection
was added. The watch-description and endpoint regressions then failed before
the new guarded rewrite was added. They pass afterward. Unknown surrounding
wording containing the known restriction still produces `PR waiting: FAIL`;
disabled overrides preserve T3 behavior. Conflict-free or missing metadata
still requires inspection of received developer and tool guidance.

The rewrite changes only the unconditional end-turn sentence. It preserves
merge/close notifications, watch persistence, schemas and unrelated metadata.
All 265 tests and syntax checks pass. Enabled and all-disabled isolated smoke
checks pass with real Codex 0.172.0 and local fake model/MCP servers. Their
composite fixture uses the 5191 watch description, 4928 PR context, 4774
environment section and remaining 4580 inputs, rather than a complete capture
of 5191 guidance.

The requested updated live diagnostic failure was not demonstrated before the
rewrite fix. The pre-restart MCP call returned the old diagnostic payload,
without `prWaitingEvidence`. Inspection showed the conflicting live description,
but reporting that as the promised updated diagnostic checkpoint overstated
the evidence. The user chose one restart to verify the completed fix; the
missing live pre-fix diagnostic checkpoint remains an explicit process gap.

After that restart, the live `proxy-check` returned the new PR-wait evidence
field, with no detected restrictions. The actual model-visible watch description
now says "End your turn when T3 owns the wait; preserve any workflow-owned wait,
deadlines, and recovery." The merge/close wording and optional `until` values
`checks` and `merged` remain visible. Inspection of current developer guidance,
regular tools and direct waiting tools supports all seven compatibility checks.
The configured writable root passed both the proxy-process check and this
Codex turn's create/delete check. T3 remained connected and assumed compatible
through the matching nightly range.

This is a truth fix verified in the running session for instruction delivery
and consistency. It does not demonstrate behavior on an actual live PR wait or
guarantee model compliance. At live verification, source changes remained local
and publication had not occurred. The user then authorized the release.

## Waiting guidance normalization; verified live

Verified locally on 2026-11-21 after diagnostic checkpoint `cff76ab010f7`.
Before normalization, the updated live `proxy-check` on T3
`0.1.12-nightly.20261121.5024` reported FAIL for the remaining
`t3_thread_wait` timeout instruction. T3 connectivity and the configured
writable-root checks also passed. This preserves the requested live failing
state before underlying remediation.

The source now replaces that known timeout instruction and the two observed
`next` hints in identified waiting-tool results, including JSON-text and
structured content. Direct matching output-schema literals agree with the
normalized results. This is a narrow exception to the earlier blanket
result/schema preservation rule; task identity, status, timeout facts,
summaries, input schemas and unrelated result fields remain unchanged.
Unknown hints, unsupported schema shapes, errors, unrelated tools, disabled
overrides and unsupported versions retain their previous behavior. The
diagnostic still fails when a known conflict remains outside a supported
rewrite shape; its pass criteria have not been relaxed.

The metadata and reply regressions failed before the source change. All 243
tests and syntax checks pass afterward, including JSON, SSE, GET replay,
session separation, request-ID reuse and preserved result facts. Isolated
real-Codex 0.171.0 smoke checks pass with enabled defaults and all overrides
disabled. Fake model and MCP servers verify delivery of the normalized or
original waiting hint to the next inference without calling live T3 tools.
The smoke includes a starting task with a null child thread, matching the
nullable `childThreadId` exposed by the current live T3 signature.

After a coordinated restart, the regular diagnostic scan no longer found the
known restriction, and the new developer and `task_status` guidance were
visible. This did not prove that the direct tools were rewritten. The user
reported the conflicting direct `t3_thread_wait` description still present.
Inspection of the installed nightly 5024 server's `codexThreadRuntimeParams`
found a second MCP server, `t3-code-direct`, with `delegate_task` and
`t3_thread_wait` excluded from deferred/code-mode discovery. The wrapper had
redirected only `t3-code`, leaving this model-visible route untouched.

The source now redirects both exact server names through the existing proxy,
preserving enabled/disabled tool lists, direct-exposure settings, headers and
timeouts. Both the routing regression and real-Codex direct-description check
failed before this change. The updated smoke uses the installed two-server
layout, verifies the actual direct tool definition in the model request, and
calls a fake direct waiting tool to check its normalized timeout reply at the
next inference. Enabled and disabled checks pass. The underlying guidance
fixture is from nightly 4580; the server layout is from installed nightly 5024.

Checking the live signature also exposed a startup case the source fixture
missed: `childThreadId` can be null. Its regression failed against the first
normalization, then passed after a one-line guard correction. The final tests
and smoke checks include both corrections.

After the final reload, T3 explicitly refreshed the model-visible direct
`t3_thread_wait` declaration with the workflow-controlled timeout guidance.
The live `proxy-check` on nightly 5024 then passed all seven compatibility
checks after inspection of the actual current developer instructions and tool
descriptions. Its complete metadata scan had no known waiting conflicts, and
both writable-root checks passed. This verifies instruction delivery and
consistency in the running session, including the direct path that previously
bypassed the proxy. No actual live delegated timeout or model compliance has
been demonstrated. At the time of this verification, publication had not yet
occurred.

## Waiting diagnostic coverage; underlying issue remains

Verified locally on 2026-11-21. The diagnostic now inspects effective waiting
tool descriptions and output schemas from its authenticated `tools/list`
response. Known unconditional `next` and `t3_thread_wait` instructions fail
the enabled waiting check even when developer guidance gives the workflow
priority. Missing metadata and no detected conflict do not imply a pass.

An endpoint regression failed before the diagnostic change because the result
had no failure evidence. After the change, the unchanged T3 source fixture
reports FAIL for the `next` output-schema literal and `t3_thread_wait`
description. Tests verify that these instructions and ordinary tool results
remain unchanged, and that a disabled override still checks passthrough.
All 226 tests and syntax checks pass.

Local evaluation of the current session's exposed tool descriptions also
reports FAIL for `t3_thread_wait`. This is a diagnostic truth fix: it detects
the remaining conflict. The underlying waiting fix is deferred at the user's
request. No shared backend restart or live `proxy-check` with the new
diagnostic has occurred; the running proxy still needs to reload this source.

## Workflow coverage before PR watching

Verified locally on 2026-11-20. The PR-wait guidance now requires checking the
selected workflow and applicable skills before choosing T3 watching. A
standalone prerequisite PR does not automatically leave the workflow. The
guidance preserves applicable request, polling, evidence, retry, recovery,
and completion gates, and separates later owner-merge notifications from
CI/review qualification.

The new guidance assertions failed before the source change and passed after
it. All 222 tests and syntax checks pass, including disabled passthrough,
reinjection, idempotence, and context byte limits. The full suite needed
execution outside the sandbox for local loopback listeners and child processes.
An isolated real-Codex 0.171.0 smoke check passed with enabled defaults and
advertised nightly 4928, combining its captured PR block with the 4774
environment section and earlier 4580 inputs for other surfaces. Fake local
model and MCP servers verified delivery in initial and reinjected context.

After the user restarted T3, live `proxy-check` passed all seven compatibility
checks on `0.1.12-nightly.20261120.4994`. The received PR runtime block included
the new workflow-coverage, prerequisite-PR, and owner-merge guidance. T3 tool
discovery was connected, and the configured writable root passed both checks.
The nightly retains assumed compatibility through its matching range.

This fixes instruction delivery in the running session. It does not replay the
reported Hydra incident or prove model compliance on an actual PR. After
reviewing the live result, the user authorized the PR cycle, merge, and
publication. The later 0.1.5 release completed that publication process.

## Nightly 4928 PR waiting

The live proxy check on 2026-11-19 found a PR-wait conflict on T3
`0.1.11-nightly.20261119.4928`. The runtime block now appends PR-tool routing
and issue-linking instructions. The older complete-block guard did not match,
so unconditional watching and end-of-turn rules remained in received context.
The other six compatibility checks passed. A read-only T3 capability call and
the configured writable root's Codex-turn create/delete check also passed.

The new exact variant preserves the added tool-routing and issue-linking text
while restoring workflow control over PR waits. The PR-only fixture records
the observed block and its provenance. Unknown surrounding instructions remain
unchanged with a content-free warning. The regression failed before the fix
and passed afterward. Tests cover enabled and disabled behavior, tagged
reinjection, idempotence, unrelated context and user-input preservation, all
override combinations, unsupported stable releases, and the context byte limit.

All 222 tests and syntax checks pass. Enabled and all-disabled isolated checks
pass with Codex 0.170.0, using local fake model and MCP servers. Their composite
input combines the captured 4928 PR block and 4774 environment section with the
earlier 4580 fixture for other surfaces. These checks verify delivery before
initial and reinjected inference; they do not exercise a live PR wait. The
full suite and smoke checks ran outside the sandbox for loopback sockets and
child processes. Package dry-run validation also passes.

After restarting T3 on 2026-11-19, live `proxy-check` passed all seven
compatibility checks on nightly 4928. The newly received PR runtime block
contained the workflow-owned waiting guidance and preserved the added PR-tool
and issue-linking instructions. The configured writable root passed both the
proxy-process and Codex-turn create/delete checks. This verifies the behavior
fix in the running session; it does not guarantee model compliance on every
task. This nightly retains assumed compatibility through its matching range;
the partial capture does not add it to the complete tested-version list.

After the user reviewed that live result and approved publication, npm login
and publication used browser approval with the user's YubiKey. Version 0.1.3
became available as `latest` after npm processing. The downloaded registry
tarball matched the approved package's SHA-1 checksum:
`0305682360f114f99917664732b2ec3f9f27093a`.

## Nightly 4774 environment routing

The live check on T3 `0.1.10-nightly.20261116.4774` still received the original
machine-routing instructions. T3 had shortened both bullets, so neither matched
the proxy's older exact pair. The guarded rewrite left the section unchanged.

The source now accepts the captured 4774 pair as a second known variant. Both
complete original lines must match before either changes. The replacement
requires an explicit T3 environment request, preserves `environmentId` and
`threadId` targeting, and retains the pairing-code and missing-link-tools
instructions. Unknown or incomplete pairs remain unchanged with a content-free
warning. Stable-version selection and nightly range selection are unchanged.

The environment-only fixture records the exact received section and its source.
It does not claim a complete capture of 4774 guidance. The reproduction failed
before the fix and passed afterward. The initial 205-test suite and syntax
checks passed. Review then found and corrected CRLF line-ending handling,
with added regression coverage for old and new bullet pairs.
Tests cover initial context, tagged reinjection, idempotence, unrelated text,
disabled passthrough, all override combinations, unsupported stable releases,
the context byte limit, and rejection of missing or changed bullets.

Enabled and all-disabled isolated real-Codex checks passed with Codex 0.169.0.
Those checks combined the captured 4774 environment section with the existing
4580 fixture for other surfaces. They verified delivery and removal of the
original machine-routing bullets before initial and reinjected inference.
Fake local MCP and model servers were used; no live environment action ran.
The full suite required execution outside the sandbox for loopback sockets
and child processes, with temporary files in the workspace.

After restarting T3 on 2026-11-16, live `proxy-check` passed on nightly 4774.
The received machine-routing context contained the explicit-request replacement
and omitted both original unconditional-linking bullets. All seven compatibility
checks passed, a read-only T3 capability call succeeded, and the configured
writable root passed the Codex-turn create/delete check. This verifies delivery
of the source behavior fix; it does not guarantee model compliance on every task.

## Explicit stable-version support

Stable T3 releases require an explicit version-to-fix-set entry. Stable `0.1.3`
selects `current`; unlisted stable releases receive no compatibility rewrites,
emit `unsupported_t3_version`, and report unsupported in `proxy-check`.
Prerelease and nightly versions retain range selection. Build metadata does not
change the stable version selected. Regression checks require each supported
stable entry to reference an existing fix set, tested version, and guidance
fixture. Separate checks verify that unlisted stable versions preserve developer
guidance and tool descriptions and produce an unsupported diagnostic.

Validation: syntax checks and 120 focused policy tests pass. The full suite
passed 200 of 201 tests; the remaining test hit a `/tmp` quota error while
copying a fixture. It passed when rerun with a temporary directory in the
workspace. The running shared proxy has not loaded this change.

## Workflow-owned delegate waits

The source now replaces the two observed delegate no-poll sentences and the
known `task_status` restriction under the existing `reviewWorkflow` switch.
It preserves cancellation, schemas and tool results. The workflow retains
control of supported bounded waits and timeout recovery; a timeout keeps the
same child identity and does not imply cancellation or completion. The sixth
diagnostic check reports this switch's enabled/disabled state and checks
actual received guidance, rather than reporting an independent unimplemented
override. It still requires evidence before PASS.

All 200 tests and syntax checks pass. Enabled and all-disabled isolated
real-Codex smoke checks verify context, reinjection and `task_status`
descriptions at inference. The fixture matrix covers the earlier no-poll
wording; a separate fixture records the live 4580 wording and status-tool text.
Regression checks retain cancellation rules, output schemas, task identity,
timeout fields and the original `next` value. Smoke responses use a fake model;
no live delegated task or timeout-recovery behavior was exercised.

The local full suite and isolated smoke checks verify the replacement in both
developer instructions and the `task_status` description. The diagnostic now
specifies seven checks. A live shared-proxy check has not been run for this
change, and the shared proxy was not restarted. Earlier live checks below used
the preceding source and still found the delegate-wait conflict.

## Environment routing

The proxy now treats machine routing as a separate compatibility surface. Its
default `environmentRouting` rewrite preserves the `environmentId` and
`threadId` targeting details for explicit T3 environment or cross-machine
delegation requests, while guiding the model away from environment linking when
host, VM, load-balancer, service-endpoint, or repository names appear during
ordinary debugging. This changes developer guidance; it cannot enforce model
behavior or guarantee tool availability. The setup page and configuration file
expose the switch, and `proxy-check` reports it as the seventh check.

The rewrite is guarded by machine-routing markers and applies to both initial
developer context and tagged compaction reinjection. Setting
`environmentRouting` to `false` preserves the original T3 wording. No live
environment tool call is made or used as proof of model compliance by these
checks.

## Diagnostic request discovery

A fresh T3 conversation on 2026-11-12 asked which proxy `proxy-check` referred
to and made no tool calls. Advertising the diagnostic in MCP discovery alone
did not reliably map that short request to the tool.

The wrapper now adds a tool-discovery hint for exact `proxy-check` and
`proxy_check` requests with T3 application runtime context. All 126 tests and
syntax checks pass. Enabled and all-disabled real-Codex smoke checks verify
that the hint reaches inference before the bare diagnostic request, and that
the tool result reaches the next inference. Those smoke checks use a fake
model; they verify delivery, not a live model's decision to call the tool.
The hint was subsequently observed in the resumed development conversation,
where `proxy-check` invoked the diagnostic. Recognition in a fresh conversation
remains unverified.

## Review tools and fixer assignment (earlier checkpoint)

Verified on 2026-11-12 with Node.js 24.14.0 and Codex CLI 0.166.0:

- The review replacement now follows the workflow's choice of available native
  or T3 review tools. T3 task and follow-up calls apply only to T3 delegates.
- The known small-finding instruction now follows the workflow's assigned
  fixer. The parent fixes small findings when no workflow assigns a fixer.
- All 124 tests and syntax checks pass. The fixture matrix checks enabled and
  disabled fixer guidance, and existing tests cover reinjection, idempotence,
  schemas, unrelated instructions, and the 4,000-byte context-entry limit.
- Isolated real-Codex checks pass for 4580 with all overrides enabled and all
  disabled. Both initial inference and tagged reinjection receive the expected
  fixer guidance. These checks use fake local MCP and inference servers.
- The current source diagnostic expands the checklist to six compatibility
  checks, including an independent delegate-waiting check. This source change
  is not live-verified yet; the running proxy still serves the prior checklist.

After reloading the shared app-server, live `proxy_check` passed on 4580.
The latest received developer context lets the workflow choose native or T3
review tools and assign the fixer for small findings. The earlier tool-routing
conflict no longer blocks the native review path.

Delegate waiting remains unresolved. The proxy continues to preserve tool-call
results and does not implement delegate deadlines or timeout recovery.

## Nightly 4580 linking wording

Verified on 2026-11-12 with Node.js 24.14.0 and Codex CLI 0.166.0:

- Live `proxy_check` reported T3 `0.1.10-nightly.20261112.4580`. The received
  PR block changed two linking sentences, preventing the complete-block match.
  Review and browser overrides were present; conflicting PR-wait rules remained.
- The new fixture records that observed PR block. Its other inputs come from
  the 4119 fixture, with provenance recorded in `sourceNote`. The regression
  failed before the fix and passed afterward.
- Added an exact guarded variant that preserves the new linking text and
  restores workflow control over PR waits. Unknown surrounding rules still
  pass through with a content-free warning.
- All 123 tests and syntax checks pass. The new fixture covers all eight
  override combinations, disabled passthrough, idempotence, tagged reinjection,
  linking-text preservation and the 4,000-byte context-entry limit.
- Isolated real-Codex smoke checks pass with enabled defaults and all overrides
  disabled. Local fake MCP and inference servers verify initial context,
  reinjection, tool descriptions and diagnostic delivery. The complete suite
  and smoke checks required permission to bind localhost outside the sandbox.

After reloading the shared app-server, live `proxy_check` passed on 4580 and
confirmed that workflow-owned PR waits are preserved in the received guidance.

## Nightly 4119 batch PR linking

Verified on 2026-11-03 with Node.js 24.14.0 and Codex CLI 0.166.0:

- Live `proxy-check` reported T3 `0.1.7-nightly.20261103.4119`. The received
  PR block offered `link_pull_requests` for several PRs. That changed linking
  sentence prevented the complete-block match, leaving the PR-wait policy
  unchanged. Review and browser overrides were present.
- The new fixture captures the observed PR block and native-delegation bullet.
  Its other inputs come from the 3991 fixture; their provenance is recorded
  in `sourceNote`. The regression failed before the fix and passed afterward.
- Added a guarded match for the observed block. Its replacement preserves the
  batch-linking choice and restores workflow control over PR waits. Unknown
  surrounding PR rules still pass through with a content-free warning.
- All 114 tests and syntax checks pass. Coverage includes all eight override
  combinations for 4119, disabled passthrough, idempotence, tagged reinjection,
  batch-linking preservation, and the 4,000-byte context-entry limit.
- Isolated real-Codex smoke checks pass for 4119 with enabled defaults and
  all overrides disabled. They use fake local MCP and inference servers and
  verify initial context, reinjection, tool descriptions, and diagnostic delivery.
  The sandbox blocked localhost listeners; the checks passed when run with
  permission to bind localhost outside the sandbox.
- The diagnostic now requests ✅, ❌, or ❓ beside the overall result and
  each override check, retaining the text status and enabled/disabled state.
  All 13 diagnostic tests and syntax checks pass after the format change.

After reloading T3's shared app-server, the live installation check passed on
4119. The tool reported exact-version test coverage and working MCP discovery.
The received developer context included all three overrides, including
workflow-owned PR waits, and the diagnostic supplied the new icon format.

## Nightly wording regression

Verified on 2026-11-01 with Node.js 24.14.0 and Codex CLI 0.166.0:

- Live `proxy-check` and `orchestrator_capabilities` calls succeeded on T3
  `0.1.7-nightly.20261031.3991`. The received review guidance was rewritten,
  but the PR runtime block and browser-selection sentence were not. Both had
  changed wording that no longer matched the guarded substitutions.
- Added exact matches for those two inputs. The new fixture records the
  observed PR block and visual section; it retains known review and browser-tool
  inputs whose rewritten forms were observed unchanged in live context.
- All eight override combinations pass for the new fixture, including disabled
  passthrough, idempotence, tagged reinjection, preservation of unrelated
  guidance, and the 4,000-byte context-entry limit. All 105 tests and syntax
  checks pass; changed surrounding PR rules and unknown browser sentences
  remain untouched with content-free warnings.
- The isolated real-Codex smoke passes with the new fixture. All three fixes
  reach fake inference before and after reinjection, and the diagnostic reaches
  the next inference. The smoke now selects its fake provider at app-server
  startup as well as on the thread, as required by Codex 0.166.0. Additional
  smoke runs pass with every override disabled on the nightly and with enabled
  defaults on stable `0.1.3`.

The running shared app-server still needs a T3 restart to load the source
changes. A post-restart live installation check has not been performed.

## Configurable overrides and diagnostic check

Verified on 2026-10-28 with Node.js 24.14.0 and Codex CLI 0.164.0:

- All 95 tests pass, including all eight combinations of `reviewWorkflow`,
  `prWaiting`, and `browserRouting`, enabled defaults, config rejection,
  initial context, and tagged developer reinjection.
- Exact released PR instructions and watch descriptions from the existing
  three source fixtures, including both versions of the PR-wait guidance.
  The fixtures also capture browser-tool guidance from each release. Browser
  routing replaces the page/tab condition in newer orchestration sections
  and adds API/CLI/connector guidance to the older browser-tool block.
  Tests preserve shared-browser controls, unrelated visual/device guidance,
  user input, and tool results; verify repeated application and disabled
  passthrough; and check the Codex 4,000-byte context-entry limit. Unknown
  browser wording stays unchanged with a content-free warning.
- Local `proxy-check` discovery, explicit config expectations, process-wide
  observations, upstream authentication, empty-argument validation, pagination,
  GET/SSE replay, request-ID reuse, opaque ordinary results, and name collisions.
- Plain-language diagnostic facts and reporting checklist separate installation
  facts from the three override checks. New nightly
  `0.1.4-nightly.20261027.3783` selects the latest open-ended range and reports
  assumed compatibility, without an exact-version test-coverage warning. The regression
  and an additional real-Codex smoke run use existing fixture wording with
  that advertised version. This verifies range selection and diagnostic delivery,
  not nightly-specific source coverage. Missing and unmatched versions remain unsupported.
- The public binary loading the configured switches in an isolated installation.
- Real Codex with local fake MCP and inference servers: all three instruction fixes
  reach inference before and after reinjection; an inference-issued code-mode
  tool call invokes `proxy-check`, whose report and checklist reach the next
  inference request. No live T3 tool or paid model endpoint is called.

The real-Codex matrix uses each listed test release with enabled defaults and
all eight explicit combinations on stable `0.1.3`. To select explicit flags:

```sh
npm run smoke:codex -- /absolute/path/to/real/codex test/fixtures/t3-guidance-0.1.3.json 0.1.3 '{"reviewWorkflow":false,"prWaiting":true,"browserRouting":true}'
```

The fake model proves instruction and tool-result delivery, not semantic
compliance by a real model. The private-advisory incident was not replayed
against a live service, and no model-behavior evaluation was run. Live T3
startup and model interpretation of the new guidance and checklist still
require the installation check in the README after restarting the backend.

## Earlier installation verification

Verified on 2026-10-27 using WSL, Node.js 24.14.0 and Codex CLI 0.164.0.
The [tested-version list](usage.md#versions) records exact-release coverage
separately from the open-ended support ranges used to select fixes.

## Automated checks

Run `npm run check` and `npm test`. Tests use local fake peers and installed
fake Codex layouts; they do not update the real Codex installation or call a
paid model endpoint.

The GitHub Actions workflow also runs the isolated real-Codex smoke test on
`ubuntu-latest`, `macos-latest`, and `windows-latest`. It installs the pinned
Codex CLI release, points it at the local fake model and MCP services, and
does not require an OpenAI subscription or API key. The Windows job resolves
the npm `codex.cmd` launcher and exercises the wrapper's command-shell path.

Coverage includes:

- Exact scoped developer-guidance rewrites, user/untrusted context preservation,
  idempotence, and tagged developer-message reinjection.
- Both original tool descriptions, unchanged schemas, and unrelated descriptions.
- MCP endpoint overrides on start/resume/fork, nested config, authentication and
  timeout preservation, and config-less resume behavior.
- NDJSON and SSE framing, split UTF-8, mixed line endings, comments, event IDs,
  progress events, malformed data, frame limits, complete CR-only EOF events,
  incomplete lines, split CRLF, live CR/mixed-interleaved delivery before upstream close,
  semantic complete-event decoding, interleaved data fields, stream-leading BOM handling,
  and opaque results.
- HTTP initialize/list/call/delete, session and protocol headers, pagination
  arguments, opaque tool results, authentication errors, and sanitized failures.
- Concurrent requests across credentials/sessions, list replies on GET streams,
  streamed tool output, response-header correction, and active-stream shutdown.
- Stateless clients reusing the same request ID and credential on concurrent
  POSTs: each list response is matched to its own originating request.
- Replayed GET list responses, request-ID reuse, and session deletion.
- Complete and fragmented oversized SSE events, plus multiple small events.
- Executable passthrough, interleaved approval messages, exit codes, signals,
  EOF escalation, listener cleanup, and npm-style launcher descendants.
- Legacy unknown config properties, executable override, direct launch through
  an installed fake global layout, read-only prefixes, candidate-layout spawn
  failures, fixed diagnostics, and output privacy.
- Inclusive/open version ranges, nightly semantic ordering, tested-support
  classification independent of matching, missing/mismatched versions, and
  concurrent wrappers selecting different fix sets.

The guidance fixture and original matcher strings were derived from the
T3 release's orchestration instructions and orchestrator tool descriptions.
See [third-party notices](../THIRD_PARTY_NOTICES.md).

## Isolated real-Codex check

```sh
npm run smoke:codex -- /absolute/path/to/real/codex
```

This starts the actual Codex CLI through the wrapper using a temporary Codex
home, workspace, and an isolated config. Fake local servers supply MCP metadata
and model responses. Optional arguments after the Codex path select a fixture
and advertised T3 version, for example:

```sh
npm run smoke:codex -- /absolute/path/to/real/codex test/fixtures/t3-guidance-0.1.3.json 0.1.3
```

The same check passed for all four tested versions. Fixtures retain the exact
released instruction sections and tool descriptions. Stable `0.1.3` and nightly
`20261027.3754` share upstream commit `d2c440312e5f39d59827ed466838a623516454d6`.
The published Linux `0.1.3` artifact was SHA-256 verified; its bundled
`buildCodexInitializeParams` sends `clientInfo.version` from the stamped
`0.1.3` value. Release workflows stamp package versions before building.

Verified:

- A new Codex thread starts and authenticates with the fake MCP server through
  the local proxy.
- `mcpServerStatus/list` returns the rewritten older descriptions or the
  unchanged neutral newer descriptions, with unchanged input schemas.
- Model-bound requests contain the rewritten developer paragraph and exclude
  the original conflicting paragraph.
- A later model-bound request includes the rewritten tagged developer message
  supplied through `thread/inject_items`, with a unique reinjection marker.

The generated schemas from the installed Codex CLI were used to check exact
request shapes. The official
[Codex app-server documentation](https://learn.chatgpt.com/docs/app-server)
describes the underlying stdio JSON-RPC and thread lifecycle.

## Live T3 check

The first attempt bypassed the wrapper because T3 kept its pre-change shared
app-server running after the binary-path setting was saved. Restarting the
desktop-owned backend activated the wrapper. A new conversation alone was
insufficient before that restart.

After restart, direct process inspection confirmed the running wrapper. The
resumed development conversation received rewritten developer guidance, and
its two live tool descriptions matched the expected substitutions exactly.
Their remaining text and embedded declarations stayed unchanged. A live
`orchestrator_capabilities` call succeeded.

The user then supplied the successful result from a fresh T3 conversation:
both tool descriptions quoted the replacement policy, developer review
guidance was reported consistent with it, and one capabilities call succeeded.
No agents were created or persistent state changed by that test.

This verifies core instruction delivery and a working MCP call. Existing
threads can use the wrapper when resumed after a backend restart; stored
conversation history is not scrubbed.

## Limits

The four-version automated matrix uses actual released payloads with real
Codex, rather than four running T3 desktop installations. The user's live
installation check after upgrading is still required. Actual delegated-review
and follow-up execution on the new release, real automatic compaction, live
fork recovery, and compatibility across other upgrades have not been qualified.
The reinjection test exercises the RPC used after compaction, without forcing
automatic compaction. Delivery does not guarantee that a model follows the
policy in every case. Complete removal of all developer messages is untested.

Codex package updates are manual: stop T3 Code, use the installation's normal
package manager, and reopen T3. T3's own Update action remains unavailable
with a custom wrapper binary path.

The live capability response omitted the Codex provider's `runtimeModes` field.
That limits validation of explicitly requested child runtime modes. It is a
separate upstream metadata gap; the proxy preserves capability results.

During publication checks, the real-Codex smoke exposed a request-ID collision
between two stateless MCP connections. A regression test reproduced the missing
rewrite before the fix. POST replies are now matched to their own request,
while GET-stream replies use a retained request-ID lookup for reconnect replay. This fixes the
underlying response filtering rather than relaxing the smoke assertion.
