#!/usr/bin/env node
import readline from 'node:readline';
if (process.argv[2] !== 'acp') {
  process.stdout.write('fake antigravity '+process.argv.slice(2).join(' ')+'\n');
  process.exit(7);
}
let endpoint, authorization;
const request = async (method, params) => {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json',
    authorization, 't3-tool-exposure': 'deferred-proxy' }, body: JSON.stringify({jsonrpc:'2.0',id:1,method,params}) });
  return response.json();
};
for await (const line of readline.createInterface({input:process.stdin})) {
  const message = JSON.parse(line);
  let result;
  if (message.method === 'initialize') result = { protocolVersion: 1, agentInfo: { name: 'fake', version: '1.5.24' } };
  else if (message.method === 'session/new') {
    const server = message.params.mcpServers[0];
    endpoint = server.env.find(entry => entry.name === 'T3_ACP_MCP_ENDPOINT').value;
    authorization = server.env.find(entry => entry.name === 'T3_ACP_MCP_AUTHORIZATION').value;
    result = { sessionId: 'fake-session', received: message.params,
      fallbackEndpoint: process.env.T3_ACP_MCP_ENDPOINT };
  } else if (message.method === 'session/prompt') result = { received: message.params,
    tools: await request('tools/list', {}),
    search: await request('tools/call', {name:'tool_search',arguments:{query:'t3_thread_wait'}}),
    waiting: await request('tools/call', {name:'tool_call',arguments:{name:'t3_thread_wait',arguments:{threadId:'test'}}}),
    check: await request('tools/call', {name:'proxy-check',arguments:{}}),
    nestedCheck: await request('tools/call', {name:'tool_call',arguments:{name:'proxy-check',arguments:{}}}),
  };
  else result = { received: message };
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:message.id,result})+'\n');
}
