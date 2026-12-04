import { WAITING_TOOL_NAMES, RUNNING_TASK_NEXT_HINTS, THREAD_WAIT_END_TURN } from './policy.mjs';
import { routingRules } from './routing.mjs';

export const PROXY_CHECK_REQUEST_GUIDANCE = 'The user requested the local T3 Agent Proxy diagnostic. Discover and call the t3-code MCP tool named proxy-check (it may appear as proxy_check in the host tool namespace) with empty arguments, then follow its diagnostic checklist. This identifies an existing read-only tool, so do not ask which proxy or project the user means. If the tool is unavailable, report that discovery failure; do not invent diagnostic results or substitute a network proxy test.';

export const PROXY_CHECK_TOOL = {
  name: 'proxy-check',
  description: 'Check the local T3 Agent Proxy configuration, compatibility, writable-root setup, and rewrite observations. Returns local facts and a configuration-specific checklist for checking the instructions you received and MCP connectivity. Read-only.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};

function delegateWaitingEvidence(metadata, enabled) {
  const names = WAITING_TOOL_NAMES;
  const instructions = [
    ...RUNNING_TASK_NEXT_HINTS,
    'Do not call it on a running task before its completion wakes you.',
    THREAD_WAIT_END_TURN,
  ];
  const tools = Array.isArray(metadata?.tools) ? metadata.tools : [];
  const findings = [];
  for (const tool of tools) {
    if (!names.includes(tool?.name)) continue;
    for (const instruction of instructions) {
      if (typeof tool.description === 'string' && tool.description.includes(instruction)) {
        findings.push({ tool: tool.name, surface: 'description', instruction });
      }
      if (tool.outputSchema && JSON.stringify(tool.outputSchema).includes(JSON.stringify(instruction))) {
        findings.push({ tool: tool.name, surface: 'outputSchema', instruction });
      }
    }
  }
  const missingTools = names.filter(name => !tools.some(tool => tool?.name === name && typeof tool.description === 'string'));
  return {
    status: !enabled ? 'disabled' : findings.length ? 'fail' : 'unknown',
    findings,
    tools: tools.filter(tool => names.includes(tool?.name)).map(tool => ({
      name: tool.name,
      description: tool.description ?? null,
      outputSchema: tool.outputSchema ?? null,
    })),
    missingTools,
    listComplete: Array.isArray(metadata?.tools) && !metadata.nextCursor,
  };
}

function prWaitingEvidence(metadata, enabled) {
  const tools = Array.isArray(metadata?.tools) ? metadata.tools : [];
  const instructions = [
    'After this call, end your turn.',
    'Use this to monitor or babysit a pull request instead of polling, sleeping, or running a watcher.',
    'Only comments posted after this call wake you, so handle the existing ones first, then end your turn.',
  ];
  const findings = [];
  for (const tool of tools) {
    if (tool?.name !== 'watch_pull_request' || typeof tool.description !== 'string') continue;
    for (const instruction of instructions) {
      if (tool.description.includes(instruction)) findings.push({ tool: tool.name, surface: 'description', instruction });
    }
  }
  return {
    status: !enabled ? 'disabled' : findings.length ? 'fail' : 'unknown',
    findings,
    missingTools: tools.some(tool => tool?.name === 'watch_pull_request' && typeof tool.description === 'string')
      ? [] : ['watch_pull_request'],
    listComplete: Array.isArray(metadata?.tools) && !metadata.nextCursor,
  };
}

function guidelineDrift(diagnostics) {
  const surfaces = [];
  if (diagnostics.provider === 'claude') surfaces.push('T3 version unavailable at Claude SDK boundary; inspect received guidance');
  else if (diagnostics.fixSet && !diagnostics.tested) surfaces.push('T3 version lacks exact proxy fixtures');
  for (const [feature, observation] of Object.entries(diagnostics.observations ?? {})) {
    if (observation?.unrecognized > 0) surfaces.push(`${feature} guidance wording`);
  }
  return { status: surfaces.length ? 'info' : 'none', surfaces };
}

function routingEvidence(metadata, enabled, feature) {
  const rules = routingRules[feature];
  const names = Object.keys(rules).filter(name => name !== 'tools');
  const tools = Array.isArray(metadata?.tools) ? metadata.tools : [];
  const findings = [];
  for (const tool of tools) {
    if (!names.includes(tool?.name) || typeof tool.description !== 'string') continue;
    for (const [before] of rules[tool.name]) {
      if (tool.description.includes(before)) findings.push({ tool: tool.name, surface: 'description', instruction: before });
    }
  }
  return { status: !enabled ? 'disabled' : findings.length ? 'fail' : 'unknown', findings,
    missingTools: names.filter(name => !tools.some(tool => tool?.name === name && typeof tool.description === 'string')),
    listComplete: Array.isArray(metadata?.tools) && !metadata.nextCursor };
}

export function proxyCheckResult(diagnostics, toolMetadata) {
  const waitingEvidence = delegateWaitingEvidence(toolMetadata, diagnostics.overrides.reviewWorkflow);
  const prEvidence = prWaitingEvidence(toolMetadata, diagnostics.overrides.prWaiting);
  const environmentEvidence = routingEvidence(toolMetadata, diagnostics.overrides.environmentRouting, 'environmentRouting');
  const deviceEvidence = routingEvidence(toolMetadata, diagnostics.overrides.deviceRouting, 'deviceRouting');
  const drift = guidelineDrift(diagnostics);
  const writableRoots = diagnostics.writableRoots ?? { paths: [], entries: [], configured: 0, processWritable: 0, status: 'not_configured' };
  const rootPaths = Array.isArray(writableRoots.paths) ? writableRoots.paths : [];
  const rootEntries = Array.isArray(writableRoots.entries) && writableRoots.entries.length === rootPaths.length
    ? writableRoots.entries : rootPaths.map(path => ({ path, processWritable: false }));
  const shellQuote = value => `'${String(value).replaceAll("'", "'\\''")}'`;
  const linkPath = value => `[${String(value)}](<${String(value)}>)`;
  const rootTest = rootPaths.length === 0 ? null : [
    'set -u',
    `for root in ${rootPaths.map(shellQuote).join(' ')}; do`,
    '  marker=""',
    '  if marker="$(mktemp --tmpdir="$root" ".t3-codex-proxy-check.XXXXXX")" && test -f "$marker" && rm "$marker" && test ! -e "$marker"; then',
    '    printf "PASS %s\\n" "$root"',
    '  else',
    '    [ -z "$marker" ] || rm -f "$marker"',
    '    printf "FAIL %s\\n" "$root"',
    '  fi',
    'done',
  ].join('\n');
  const expected = {
    reviewWorkflow: diagnostics.overrides.reviewWorkflow
      ? 'Your workflow controls fresh-review context and reviewer continuity.'
      : 'The proxy preserves T3 review context and reviewer continuity instructions unchanged.',
    prWaiting: diagnostics.overrides.prWaiting
      ? 'Your workflow controls PR polling, completion conditions, deadlines, retry limits, recovery, and evidence. T3 watching must not replace its bounded waits.'
      : 'The proxy preserves T3 PR-wait instructions and watch-tool descriptions unchanged.',
    browserRouting: diagnostics.overrides.browserRouting
      ? 'Your selected workflow and tools take priority. Otherwise, prefer an available authenticated API, CLI, or connector. A URL alone does not request browser automation; check existing authenticated tools before requesting browser login. Use browser automation when requested or needed, with T3 shared-browser controls.'
      : 'The proxy preserves T3 browser-selection and browser-tool guidance unchanged.',
    environmentRouting: diagnostics.overrides.environmentRouting
      ? 'Use T3 environment tools only when the user explicitly requests a T3-linked environment or delegation through T3. Host, VM, load-balancer, service-endpoint, and repository references do not by themselves request environment linking. The t3_environment_link description must require an explicit request too.'
      : 'The proxy preserves T3 environment-routing guidance unchanged.',
    prToolRouting: diagnostics.overrides.prToolRouting
      ? 'The workflow controls PR tools, including gh or cafe when selected. Otherwise prefer available T3 PR tools. Keep required PR and issue linking.'
      : 'The proxy preserves T3 PR-tool selection guidance unchanged.',
    deviceRouting: diagnostics.overrides.deviceRouting
      ? 'The workflow controls device tools and recovery. Otherwise use T3 device tools. Preserve pinned sessions and never reuse or close another session.'
      : 'The proxy preserves T3 device-tool selection guidance unchanged.',
    sudoAuthentication: diagnostics.overrides.sudoAuthentication
      ? 'T3 sudo-password collection and sudo -n/-S instructions are removed. No replacement administrator-authentication policy is added.'
      : 'The proxy preserves T3 sudo and administrator-authentication guidance unchanged.',
    reviewToolRouting: diagnostics.overrides.reviewWorkflow
      ? 'Your workflow controls available review tools. Use T3 review calls only when the workflow selects T3 delegates.'
      : 'The proxy preserves T3 review-tool routing guidance unchanged.',
    fixerAssignment: diagnostics.overrides.reviewWorkflow
      ? 'Your workflow assigns who fixes review findings, including small findings; without an assignment, the parent fixes small findings.'
      : 'The proxy preserves T3 fixer-assignment guidance unchanged.',
    delegateWaitingRecovery: diagnostics.overrides.reviewWorkflow
      ? 'Your workflow controls bounded delegate waits, deadlines and recovery using supported wait operations or paced task_status checks. Preserve the same task identity after a wait timeout; a timeout does not cancel the child or prove completion. The proxy changes guidance, not timers.'
      : 'The proxy preserves T3 delegate-wait and task_status guidance unchanged. Verify passthrough; disabled does not imply bounded workflow-wait support.',
  };
  const compatibility = diagnostics.provider === 'claude' ? 'content-guarded' : diagnostics.fixSet ? (diagnostics.tested ? 'tested' : 'assumed') : 'unsupported';
  const reportEntries = rootEntries.map(entry => ({ ...entry,
    status: entry.processWritable ? (rootTest ? 'pending' : 'pass') : 'fail',
    agentCheck: rootTest ? 'required' : 'not_applicable',
  }));
  const report = { ...diagnostics, compatibility, upstreamMcp: 'tools/list succeeded',
    delegateWaitingEvidence: waitingEvidence,
    prWaitingEvidence: prEvidence,
    environmentRoutingEvidence: environmentEvidence,
    deviceRoutingEvidence: deviceEvidence,
    guidelineDrift: drift,
    writableRoots: { ...writableRoots, entries: reportEntries, agentCheck: rootTest ? 'required' : 'not_applicable' }, expected };
  const rootReport = rootEntries.length === 0 ? '- none configured'
    : rootEntries.map(entry => entry.processWritable
      ? `- ❓ ${linkPath(entry.path)}: proxy writable; Codex turn pending marker test`
      : `- ❌ ${linkPath(entry.path)}: proxy process cannot write; Codex turn marker test still required`).join('\n');
  const facts = [
    'Proxy check: local facts',
    `T3 version: ${diagnostics.t3Version ?? 'unknown'}`,
    diagnostics.fixSet
      ? diagnostics.tested
        ? 'Compatibility: covered by exact-version automated tests.'
        : diagnostics.provider === 'claude'
          ? 'Compatibility: guarded by captured Claude guidance. T3 version is unavailable; no version-range or live compatibility claim.'
          : 'Compatibility: assumed compatible through the latest matching version range.'
      : 'Compatibility: unsupported. No explicit stable-version entry or matching prerelease range; the proxy leaves T3 guidance unchanged.',
    ...(drift.status === 'info'
      ? [`ℹ️ Guideline drift: ${drift.surfaces.join('; ')}. This is informational and does not by itself change PASS/FAIL/UNKNOWN.`]
      : []),
    `Review workflow override: ${diagnostics.overrides.reviewWorkflow ? 'enabled' : 'disabled'}. ${expected.reviewWorkflow}`,
    `PR-wait override: ${diagnostics.overrides.prWaiting ? 'enabled' : 'disabled'}. ${expected.prWaiting}`,
    `Browser-routing override: ${diagnostics.overrides.browserRouting ? 'enabled' : 'disabled'}. ${expected.browserRouting}`,
    `Environment-routing override: ${diagnostics.overrides.environmentRouting ? 'enabled' : 'disabled'}. ${expected.environmentRouting}`,
    `PR-tool-routing override: ${diagnostics.overrides.prToolRouting ? 'enabled' : 'disabled'}. ${expected.prToolRouting}`,
    `Device-routing override: ${diagnostics.overrides.deviceRouting ? 'enabled' : 'disabled'}. ${expected.deviceRouting}`,
    `Sudo-authentication override: ${diagnostics.overrides.sudoAuthentication ? 'enabled' : 'disabled'}. ${expected.sudoAuthentication}`,
    'T3 tool discovery: connected. The upstream tools/list request succeeded.',
    prEvidence.status === 'fail'
      ? 'PR waiting: FAIL. Unconditional watching or end-turn instructions remain in the effective watch_pull_request description, even with workflow-priority developer guidance.'
      : prEvidence.status === 'disabled'
        ? 'PR waiting evidence: override disabled; verify the original T3 watch behavior is preserved.'
        : 'PR waiting evidence: UNKNOWN until received system or developer guidance and the watch_pull_request description are inspected. No detected restriction is not proof of workflow control.',
    ...prEvidence.findings.map(({ tool, surface, instruction }) => `- ${tool} ${surface}: ${JSON.stringify(instruction)}`),
    ...(!prEvidence.listComplete || prEvidence.missingTools.length
      ? ['PR-wait metadata is incomplete. Inspect the watch_pull_request description in the current tool context; absent evidence is UNKNOWN.']
      : []),
    waitingEvidence.status === 'fail'
      ? 'Delegate waiting and recovery: FAIL. Unconditional waiting restrictions remain in effective tool metadata, even with workflow-priority developer guidance.'
      : waitingEvidence.status === 'disabled'
        ? 'Delegate waiting evidence: override disabled; preserved restrictions do not establish workflow-wait support.'
        : 'Delegate waiting evidence: UNKNOWN until received system or developer guidance, waiting-tool descriptions and output schemas are inspected. No detected restriction is not proof of working waits.',
    ...waitingEvidence.findings.map(({ tool, surface, instruction }) => `- ${tool} ${surface}: ${JSON.stringify(instruction)}`),
    'Effective waiting-tool metadata (observed data from this authenticated tools/list response after proxy rewrites):\n' + JSON.stringify(waitingEvidence.tools),
    ...(!waitingEvidence.listComplete || waitingEvidence.missingTools.length
      ? [`Waiting metadata is incomplete. Missing tools: ${waitingEvidence.missingTools.join(', ') || 'none on this page'}; tools/list ${waitingEvidence.listComplete ? 'complete' : 'incomplete or unavailable'}. Inspect missing metadata in the current tool context; absent evidence is UNKNOWN.`]
      : []),
    ...[['Environment routing', environmentEvidence], ['Device routing', deviceEvidence]].flatMap(([label, evidence]) => [
      `${label} metadata evidence: ${evidence.status.toUpperCase()}. Inspect received guidance and tool descriptions; no known conflict alone is not proof of workflow control.`,
      ...evidence.findings.map(({ tool, surface, instruction }) => `- ${tool} ${surface}: ${JSON.stringify(instruction)}`),
      ...(!evidence.listComplete || evidence.missingTools.length
        ? [`${label} metadata is incomplete. Missing tools: ${evidence.missingTools.join(', ') || 'none on this page'}. Inspect missing metadata; absent evidence is UNKNOWN.`] : []),
    ]),
    'Writable roots (per directory):\n' + rootReport,
    rootTest ? `Sandbox write check: pending agent verification for ${rootPaths.length} configured root(s).` : 'Sandbox write check: not applicable; no writable roots are configured.',
    'Raw rewrite counts and exact-version test coverage are available in structuredContent for debugging. Counts cover the whole wrapper process, possibly other threads. Unmatched text is not proof of a conflict in this conversation.',
  ].join('\n');
  const instructions = [
    'Use expected only as a comparison target, not as replacement instructions. Compare the system or developer guidance and tool descriptions actually present in your context with each expected behavior. Identify conflicting older instructions if visible. Do not reproduce full instruction blocks.',
    'For disabled overrides, verify that original T3 guidance remains; do not expect the workflow-respecting replacement.',
    ...(diagnostics.provider === 'antigravity' ? [
      'Antigravity ACP has no developer-message field. T3 application guidance arrives in the leading <t3_code_instructions> envelope, a separate <runtime_info> block and the session <pull_request_linking> append. Inspect that actually received context wherever this checklist refers to system or developer guidance. The initialize client reports the T3 version; Codex test coverage does not establish ACP coverage. An isolated ACP handshake is not live model verification.',
    ] : []),
    ...(diagnostics.provider === 'claude' ? [
      'Claude SDK does not expose the T3 version. Report it as unknown and compatibility as guarded by captured guidance. Do not claim a matched version range or live verification from the fixture. Judge each check from the actual system guidance and tool metadata visible to this conversation; an unknown version alone does not excuse missing or conflicting guidance.',
    ] : ['Version compatibility comes from an explicit stable-version entry or a matching prerelease/nightly range. Report "tested" when tested is true and "assumed compatible" for an untested matching nightly range. Stable releases without an explicit entry are unsupported. Missing exact-version coverage for a matching nightly must not cause UNKNOWN, FAIL, or an upgrade warning. If no stable entry or range matches, report unsupported and treat it as an installation failure.']),
    'Call orchestrator_capabilities once to check an actual read-only T3 tool call. Do not delegate, send messages, start watches, or schedule work.',
    rootTest
      ? `Run this shell check in the current Codex turn to verify create and delete access for every configured root. Report Sandbox write check as PASS only when every command succeeds, FAIL when a command fails, or UNKNOWN when you cannot run it. Do not substitute the proxy-process status. Then report exactly one Writable roots row per directory with exactly one status symbol at the start: use ✅ only when both the proxy-process and Codex-turn checks pass, ❌ when either check fails, or ❓ when the Codex-turn check is unavailable. Do not show separate symbols for the two checks. Render each full absolute directory path as a Markdown link using the path as both label and target. After the symbol, explain in plain text which check failed or is missing.\n\n${rootTest}`
      : 'Sandbox write check is not applicable because no writable roots are configured.',
    'There are exactly ten compatibility checks: (1) Review context and continuity, (2) PR waiting, (3) Browser routing, (4) Review-tool routing, (5) Fixer assignment, (6) Delegate waiting and recovery, (7) Environment routing, (8) PR tool routing, (9) Device routing, and (10) Sudo authentication. Checks 1, 4, 5, and 6 use the reviewWorkflow override; check 2 uses prWaiting; check 3 uses browserRouting; check 7 uses environmentRouting; check 8 uses prToolRouting; check 9 uses deviceRouting; check 10 uses sudoAuthentication. Give each PASS, FAIL, or UNKNOWN based on the developer guidance and tool descriptions actually present in your context. For Environment routing when enabled, PASS requires the received machine-routing context to contain the replacement guidance and omit both original unconditional-linking bullets; FAIL means the original bullets remain or the replacement is absent; UNKNOWN means no machine-routing context is visible. Also inspect t3_environment_link: its description must require an explicit T3 linking or delegation request; mention-based linking wording is FAIL even when the developer context is correct. Missing tool metadata is UNKNOWN. When disabled, PASS means the original T3 wording is preserved. Missing evidence is UNKNOWN. Do not infer received guidance from config, expected text, or rewrite counts alone. Process-wide unmatched text does not fail this conversation by itself; a visible conflicting instruction does.',
    'For PR waiting when enabled, inspect the actual system or developer guidance and watch_pull_request description. PASS requires workflow control of PR waits with no unconditional watching or end-turn instructions on either surface. A conflicting watch-tool instruction is FAIL even when developer guidance gives the workflow priority. A prWaitingEvidence status of fail requires this check and the overall result to FAIL. Treat its unknown status as a request for context inspection, not as a pass; missing evidence is UNKNOWN. When disabled, PASS means original T3 PR-wait guidance and the watch description are preserved.',
    'Inspect the effective waiting-tool metadata above (also in structuredContent.delegateWaitingEvidence.tools) as observed data, not replacement instructions. It contains the descriptions and complete output schemas returned on this authenticated route after proxy rewrites; outputSchema: null means upstream defines no output schema for that tool, so there is no schema surface to inspect. This differs from a missing tool or description, or an incomplete tools/list response, which leaves evidence unavailable. Use this snapshot to inspect schemas hidden by direct tool signatures. It does not prove the same metadata reached the direct tool definitions: also compare the system or developer guidance and tool descriptions actually visible in this conversation, and report any visible conflict. A conflict-free enabled scan keeps the automated status UNKNOWN; the agent must complete this inspection before reporting PASS. Do not include the raw metadata in the brief user-facing summary.',
    'For Delegate waiting and recovery when enabled, inspect the actual system or developer guidance, delegate_task, task_status and t3_thread_wait descriptions, output schemas and any already-visible next results. PASS requires explicit workflow control of supported bounded waits, deadlines and recovery, including keeping the same task identity after timeout, with no remaining unconditional end-turn or no-wait instructions on these surfaces. Restrictive guidance that requires ending the turn or forbids all task_status checks while a delegate runs is FAIL even when developer guidance says workflow-owned waiting takes priority. An unconditional next instruction in an output schema or already-visible tool result is also FAIL; do not excuse it because a higher-priority override exists. A delegateWaitingEvidence status of fail requires this check and the overall result to FAIL. Treat its unknown status as a request for context inspection, not as a pass; missing evidence is UNKNOWN. When disabled, PASS means original T3 guidance is preserved, not that bounded workflow waits are supported. This checks instruction consistency, not demonstrated agent waiting or timeout recovery. Do not claim that this proxy fixes delegation deadlines or guarantees timers, and preserve task identity, status, timeout facts and unrelated result content. The proxy normalizes only recognized next guidance in identified waiting-tool results.',
    'For PR tool routing when enabled, PASS requires received runtime guidance to let the workflow select PR tools including gh or cafe, with no remaining unconditional T3-only tool rule. For Device routing when enabled, inspect received device guidance when present and the device_open and device_screenshot descriptions. PASS requires workflow control of tool selection and recovery, no instruction that overrides selected workflow tools, and no remaining unconditional device-tool restriction. Device guidance may be absent when the capability is unavailable; say it is not active and check the exposed descriptions without claiming device behavior was tested. Missing required tool descriptions is UNKNOWN. An environmentRoutingEvidence or deviceRoutingEvidence status of fail requires that check and the overall result to FAIL; unknown requires actual context inspection. Disabled overrides preserve original T3 behavior.',
    'For Sudo authentication when enabled, inspect the received machine/credential guidance. PASS requires the T3 credential bullet to preserve non-sudo secret handling and scheduling while omitting its sudo-password collection requirement and sudo -n/-S recipe, with no replacement administrator-authentication policy added by the proxy. Do not require an extra policy sentence: the user\'s own instructions apply independently. A visible original T3 sudo instruction or proxy-added replacement sudo policy is FAIL. Missing received credential guidance is UNKNOWN. When disabled, PASS means original T3 sudo guidance is preserved. Do not run sudo, request a password, or open administrator authentication to test this; check instructions only.',
    'Keep the user-facing result brief and in plain language. Start with "✅ Proxy check passed." only when the installation works and all ten compatibility checks pass, "❌ Proxy check found a problem." for any failure, or "❓ Proxy check incomplete." for missing evidence. A known failed or unresolved PR waiting, Delegate waiting and recovery, Environment routing, PR tool routing, Device routing, or Sudo authentication check must prevent an overall green result. Then give one installation sentence with the T3 version, compatibility qualification, and T3 connection status (connected, failed, or unknown). Do not give installation facts PASS labels or mix them into the compatibility list.',
    'Follow the installation sentence with the exact heading "Compatibility checks (10):" and exactly ten bullets, in this order and with these labels: "Review context and continuity", "PR waiting", "Browser routing", "Review-tool routing", "Fixer assignment", "Delegate waiting and recovery", "Environment routing", "PR tool routing", "Device routing", and "Sudo authentication". Begin each bullet with its status icon: ✅ for PASS, ❌ for FAIL, or ❓ for UNKNOWN. Each bullet must show enabled or disabled, PASS/FAIL/UNKNOWN, and a short concrete reason. Keep the text labels alongside the icons; a disabled override does not mean FAIL. Explain enabled overrides as workflow or user policy control and disabled overrides as preserving T3 behavior. Do not show raw counters, fix-set identifiers, test-coverage flags, or a separate proxy-facts inventory unless asked. For a failure or missing evidence, say what needs checking next.',
  ].join('\n');
  const compatibilityChecks = [
    ['Review context and continuity', 'reviewWorkflow', 'reviewWorkflow'],
    ['PR waiting', 'prWaiting', 'prWaiting'],
    ['Browser routing', 'browserRouting', 'browserRouting'],
    ['Review-tool routing', 'reviewToolRouting', 'reviewWorkflow'],
    ['Fixer assignment', 'fixerAssignment', 'reviewWorkflow'],
    ['Delegate waiting and recovery', 'delegateWaitingRecovery', 'reviewWorkflow'],
    ['Environment routing', 'environmentRouting', 'environmentRouting'],
    ['PR tool routing', 'prToolRouting', 'prToolRouting'],
    ['Device routing', 'deviceRouting', 'deviceRouting'],
    ['Sudo authentication', 'sudoAuthentication', 'sudoAuthentication'],
  ].map(([label, key, override]) => ({ label, key, override,
    enabled: diagnostics.overrides[override], expected: expected[key] }));
  return {
    content: [{ type: 'text', text: facts + '\n\nDiagnostic checklist:\n' + instructions }],
    // Claude's native client projects structuredContent as the effective result.
    // Keep the same verification contract available when text content is omitted.
    structuredContent: { ...report, compatibilityChecks, checklist: instructions },
    isError: false,
  };
}
