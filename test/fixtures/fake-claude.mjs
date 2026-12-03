#!/usr/bin/env node
import readline from 'node:readline';
if (process.argv.includes('--version')) { process.stdout.write('Claude Code fake\n'); process.exit(0); }
let initialized;
const emit = value => process.stdout.write(JSON.stringify(value) + '\n');
for await (const line of readline.createInterface({ input: process.stdin })) {
  let message;
  try { message = JSON.parse(line); } catch { process.stdout.write(line + '\n'); continue; }
  if (message.type === 'control_request' && message.request?.subtype === 'initialize') {
    initialized = message.request;
    emit({ type: 'control_response', response: { subtype: 'success', request_id: message.request_id,
      response: { commands: [], models: [], received: message.request, args: process.argv.slice(2) } } });
  } else if (message.type === 'user') {
    const args = process.argv.slice(2);
    const i = args.indexOf('--mcp-config');
    const config = JSON.parse(args[i + 1]);
    const server = config.mcpServers['t3-code'];
    const response = await fetch(server.url, { method: 'POST', headers: {
      'content-type': 'application/json', ...server.headers,
    }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
    const tools = await response.json();
    emit({ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify({ message, tools, initialize: initialized, args: process.argv.slice(2) }),
      session_id: '00000000-0000-4000-8000-000000000001', duration_ms: 1, duration_api_ms: 0,
      num_turns: 1, total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 }, modelUsage: {}, permission_denials: [] });
  } else emit({ received: message });
}
