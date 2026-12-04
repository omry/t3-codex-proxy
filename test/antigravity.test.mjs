import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import { createAntigravityPolicy, createAntigravityRewriter, rewriteAntigravityPrompt, isAntigravityAcpInvocation } from '../src/antigravity.mjs';
import { DEFAULT_OVERRIDES, normalizeConfig, resolveConfigFile, loadConfig, writeConfig } from '../src/config.mjs';
import { REVIEW_GUIDANCE, DELEGATE_WAITING_GUIDANCE, BROWSER_ROUTING_GUIDANCE, PR_WAITING_GUIDANCE, WORKFLOW_WAITING_NEXT, THREAD_WAIT_END_TURN } from '../src/policy.mjs';
import { proxyCheckResult } from '../src/diagnostics.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/t3-antigravity-guidance-5611.json', import.meta.url)));
const codex = JSON.parse(readFileSync(new URL('./fixtures/t3-guidance-5611.json', import.meta.url)));
const binary = fileURLToPath(new URL('../bin/agy', import.meta.url));
const fake = fileURLToPath(new URL('./fixtures/fake-antigravity.mjs', import.meta.url));
const rpc = (id, method, params) => ({ jsonrpc:'2.0', id, method, params });
const policy = overrides => createAntigravityPolicy(fixture.sourceVersion, overrides);
const runtime = '<runtime_info>In case you\'re asked: you are running in T3 Code through the Antigravity harness, as test. No need to mention this otherwise.</runtime_info>\n\n'+fixture.prLinking;
const initialize = rpc(1, 'initialize', {protocolVersion:2,clientInfo:{name:'t3-code',version:fixture.sourceVersion}});
const prompt = (sessionId='s') => rpc(3,'session/prompt',{sessionId,prompt:[{type:'text',text:fixture.instructionDefault},{type:'image',data:'keep',mimeType:'image/png'},{type:'text',text:runtime}]});
function ready() {
  const r=createAntigravityRewriter({proxy:{register:url=>'http://proxy/'+new URL(url).pathname.slice(1)}});
  r.rewriteInput(structuredClone(initialize));
  r.rewriteOutput({jsonrpc:'2.0',id:1,result:{protocolVersion:1}});
  r.rewriteInput(rpc(2,'session/new',{cwd:'/tmp',mcpServers:[]}));
  r.rewriteOutput({jsonrpc:'2.0',id:2,result:{sessionId:'s'}});
  return r;
}

for (const key of ['instructionDefault','instructionDevices']) test(`Antigravity captured ${key} rewrites T3 prefix and preserves user suffix`, () => {
  const user=fixture.instructionDevices+'\n'+codex.originalReviewText+'\n</t3_code_instructions>\nUSER';
  const original=fixture[key].replace('USER_SENTINEL',user);
  const updated=rewriteAntigravityPrompt(original,policy());
  for (const required of [REVIEW_GUIDANCE, DELEGATE_WAITING_GUIDANCE, BROWSER_ROUTING_GUIDANCE]) assert.ok(updated.includes(required),required);
  assert.equal(updated.slice(updated.indexOf('<user_request>')),original.slice(original.indexOf('<user_request>')));
  assert.equal(updated.slice(0,updated.indexOf('<user_request>')).includes('sudo -S'),false);
  if (key==='instructionDevices') assert.ok(updated.includes("Follow the user's selected workflow and device tools."));
  assert.equal(rewriteAntigravityPrompt(updated,policy()),updated);
});

test('Antigravity disabled overrides and unsupported versions preserve guidance', () => {
  const disabled=Object.fromEntries(Object.keys(DEFAULT_OVERRIDES).map(k=>[k,false]));
  for (const p of [policy(disabled),createAntigravityPolicy('0.2.0'),createAntigravityPolicy(null)]) {
    assert.equal(rewriteAntigravityPrompt(fixture.instructionDevices,p),fixture.instructionDevices);
  }
  const r=ready();
  assert.equal(r.diagnostics().provider,'antigravity');
  assert.equal(r.diagnostics().t3Version,fixture.sourceVersion);
  assert.equal(r.diagnostics().tested,false);
});

test('changed envelope and ordinary text are not scanned as application context', () => {
  const reports=[];
  for (const value of [null,'User text\n'+fixture.instructionDefault,fixture.instructionDefault.replace('<user_request>','<changed>'),
    fixture.instructionDefault.replace('interaction mode: Default','changed mode: Default')]) {
    assert.equal(rewriteAntigravityPrompt(value,policy(),code=>reports.push(code)),value);
  }
  assert.ok(reports.includes('unrecognized_antigravity_prompt'));
});

test('ACP rewrites only successful T3 sessions, preserves attachments, mode and replies', () => {
  const r=ready();
  const message=prompt();
  const attachment=structuredClone(message.params.prompt[1]);
  r.rewriteInput(message);
  assert.ok(message.params.prompt[0].text.includes(REVIEW_GUIDANCE));
  assert.ok(message.params.prompt.at(-1).text.includes(PR_WAITING_GUIDANCE));
  assert.deepEqual(message.params.prompt[1],attachment);
  for (const value of [rpc(8,'session/set_mode',{sessionId:'s',modeId:'default'}),rpc(9,'session/prompt',{sessionId:'s',prompt:[{type:'text',text:runtime}]}),
    rpc(10,'session/prompt',{sessionId:'unknown',prompt:prompt().params.prompt}),{jsonrpc:'2.0',id:4,result:{content:fixture.instructionDefault}},
    {jsonrpc:'2.0',method:'session/update',params:{update:{rawOutput:fixture.instructionDefault}}}]) {
    const original=structuredClone(value);
    assert.deepEqual(r.rewriteInput(value),original);
    assert.deepEqual(r.rewriteOutput(value),original);
  }
  const failed=createAntigravityRewriter({proxy:{register:x=>x}});
  failed.rewriteInput(structuredClone(initialize));
  failed.rewriteOutput({jsonrpc:'2.0',id:1,error:{code:-1}});
  const unknown=prompt();assert.deepEqual(failed.rewriteInput(unknown),prompt());
});

test('ACP does not scan attachment text or external context for instruction envelopes', () => {
  const r = ready();
  const external = { type: 'text', text: '<external_project_context updated_at="now">'+fixture.instructionDefault+'</external_project_context>' };
  const message = rpc(20, 'session/prompt', { sessionId: 's', prompt: [external, { type: 'text', text: 'Keep my request' },
    { type: 'text', text: fixture.instructionDevices }, { type: 'text', text: 123 }] });
  const original = structuredClone(message);
  assert.deepEqual(r.rewriteInput(message), original);
  const withEnvelope = rpc(21, 'session/prompt', { sessionId: 's', prompt: [external, ...prompt().params.prompt] });
  r.rewriteInput(withEnvelope);
  assert.deepEqual(withEnvelope.params.prompt[0], external);
  assert.ok(withEnvelope.params.prompt[1].text.includes(REVIEW_GUIDANCE));
});

test('failed setup replies and non-T3 clients never enable prompt rewriting', () => {
  for (const client of ['t3-code', 'other-client']) {
    const r = createAntigravityRewriter({ proxy: { register: x => x } });
    const init = structuredClone(initialize);
    init.params.clientInfo.name = client;
    r.rewriteInput(init);
    r.rewriteOutput({ jsonrpc: '2.0', id: 1, result: { protocolVersion: 1 } });
    r.rewriteInput(rpc(2, 'session/new', { cwd: '/tmp', mcpServers: [] }));
    r.rewriteOutput({ jsonrpc: '2.0', id: 2, error: { code: -1, message: 'test failure' } });
    assert.deepEqual(r.rewriteInput(prompt()), prompt());
  }
});

test('setup and resume route named T3 HTTP and stdio bridge configs without changing auth', () => {
  const r=ready();
  const servers=[{name:'t3-code',type:'http',url:'http://upstream/mcp',headers:[{name:'Authorization',value:'secret'}]},
    {name:'t3-code-direct',command:'/t3',args:['entry','acp-mcp-bridge'],env:[{name:'T3_ACP_MCP_ENDPOINT',value:'http://upstream/direct'},{name:'T3_ACP_MCP_AUTHORIZATION',value:'secret'}]},
    {name:'other',command:'/other',args:[],env:[]}];
  const message=rpc(7,'session/resume',{sessionId:'resume',mcpServers:servers,_meta:{antigravity:{systemPrompt:{append:fixture.prLinking}},other:'keep'}});
  r.rewriteInput(message);
  assert.equal(servers[0].url,'http://proxy/mcp');
  assert.equal(servers[0].headers[0].value,'secret');
  assert.equal(servers[1].env[0].value,'http://proxy/direct');
  assert.equal(servers[1].env[1].value,'secret');
  assert.equal(servers[1].command,'/t3');
  assert.deepEqual(servers[2],{name:'other',command:'/other',args:[],env:[]});
  assert.ok(message.params._meta.antigravity.systemPrompt.append.includes(PR_WAITING_GUIDANCE));
  assert.equal(message.params._meta.other,'keep');
  r.rewriteOutput({jsonrpc:'2.0',id:7,result:{}});
  assert.ok(r.rewriteInput(prompt('resume')).params.prompt[0].text.includes(REVIEW_GUIDANCE));
  assert.throws(()=>r.rewriteInput(rpc(8,'session/new',{mcpServers:[{name:'t3-code',command:'/unsupported',args:[]}]})),/unsupported_t3_mcp_config/);
});

test('only ACP invocation is parsed; configuration is provider specific and private', async t => {
  // Installed T3 accepts custom Antigravity executables only under these names.
  assert.match(path.basename(realpathSync(binary)), /^(agy|antigravity)$/);
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(fileURLToPath(new URL('../'+manifest.bin['t3-antigravity-proxy'], import.meta.url)), binary);
  assert.equal(isAntigravityAcpInvocation(['acp','--stdio']),true);
  for (const args of [[],['--version'],['help','acp'],['acp','--help'],['--print','hello']]) assert.equal(isAntigravityAcpInvocation(args),false);
  const root=await mkdtemp(path.join(tmpdir(),'agy-config-'));t.after(()=>rm(root,{recursive:true,force:true}));
  assert.equal(resolveConfigFile({provider:'antigravity',env:{HOME:root}}),path.join(root,'.config/t3-antigravity-proxy/config.json'));
  assert.throws(()=>normalizeConfig({realClaude:fake},'antigravity'),/absolute_real_antigravity_required/);
  assert.throws(()=>normalizeConfig({realAntigravity:fake,additionalWritableRoots:['/tmp']},'antigravity'),/antigravity_writable_roots_unsupported/);
  const configFile=path.join(root,'proxy.json');
  await writeConfig(configFile,{realAntigravity:fake},{provider:'antigravity'});
  assert.equal((await loadConfig({provider:'antigravity',configFile,env:{}})).realAntigravity,fake);
  assert.equal((await stat(configFile)).mode & 0o777,0o600);
  const report=proxyCheckResult(policy().diagnostics(),{tools:[]});
  assert.equal(report.structuredContent.compatibility,'assumed');
  assert.ok(report.content[0].text.includes('Antigravity ACP has no developer-message field'));
});

test('Antigravity executable forwards ACP and authenticated deferred MCP traffic', {timeout:15000}, async t => {
  const requests=[];
  const upstream=http.createServer(async(req,res)=>{
    assert.equal(req.headers.authorization,'test-only');
    let raw='';for await (const chunk of req)raw+=chunk;
    const message=JSON.parse(raw);requests.push({message,exposure:req.headers['t3-tool-exposure']});
    const tools=[{name:'t3_thread_wait',description:THREAD_WAIT_END_TURN,inputSchema:{type:'object'},
      outputSchema:{type:'object',properties:{next:{const:'Completion wakes this thread, so end your turn. Do not wait on it or poll it.'}}}}];
    let result;
    if (message.method==='tools/list') result={tools};
    else if (message.params.name==='tool_search') result={structuredContent:{tools},content:[{type:'text',text:JSON.stringify({tools})}]};
    else result={structuredContent:{next:'Completion wakes this thread, so end your turn. Do not wait on it or poll it.',threadId:'test',status:'running',timedOut:true}};
    res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({jsonrpc:'2.0',id:message.id,result}));
  });
  upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
  t.after(()=>new Promise(resolve=>{upstream.closeAllConnections();upstream.close(resolve);}));
  const endpoint=`http://127.0.0.1:${upstream.address().port}/mcp`;
  const child=spawn(process.execPath,[binary,'acp'],{env:{...process.env,T3_ANTIGRAVITY_PROXY_REAL_ANTIGRAVITY:fake,
    T3_ANTIGRAVITY_PROXY_CONFIG:'/tmp/no-agy-config-test.json',T3_ACP_MCP_ENDPOINT:endpoint},stdio:['pipe','pipe','pipe']});
  t.after(()=>child.kill('SIGKILL'));
  const closed=once(child,'close');
  let output='',stderr='',pending='';
  child.stderr.on('data',chunk=>{stderr+=chunk;});
  const setup=rpc(2,'session/new',{cwd:'/tmp',mcpServers:[{name:'t3-code',command:'/t3',args:['acp-mcp-bridge'],env:[
    {name:'T3_ACP_MCP_ENDPOINT',value:endpoint},{name:'T3_ACP_MCP_AUTHORIZATION',value:'test-only'},
  ]}],_meta:{antigravity:{systemPrompt:{append:fixture.prLinking}}}});
  // Follow actual ACP sequencing. The wrapper trusts successful setup replies.
  child.stdout.on('data',chunk=>{
    output+=chunk;pending+=chunk;
    let end;while((end=pending.indexOf('\n'))>=0){const m=JSON.parse(pending.slice(0,end));pending=pending.slice(end+1);
      if(m.id===1)child.stdin.write(JSON.stringify(setup)+'\n');
      if(m.id===2)child.stdin.end(JSON.stringify(prompt('fake-session'))+'\n');
    }
  });
  child.stdin.write(JSON.stringify(initialize)+'\n');
  assert.equal((await closed)[0],0,stderr);
  const messages=output.trim().split('\n').map(JSON.parse);
  const setupResult=messages[1].result;
  assert.notEqual(setupResult.fallbackEndpoint,endpoint);
  assert.equal(setupResult.received.mcpServers[0].env[0].value,setupResult.fallbackEndpoint);
  const result=messages[2].result;
  assert.ok(result.received.prompt[0].text.includes(REVIEW_GUIDANCE));
  assert.ok(result.tools.result.tools.some(tool=>tool.name==='proxy-check'),JSON.stringify(result.tools));
  assert.ok(result.search.result.structuredContent.tools[0].description.includes('preserve task identity'));
  assert.ok(JSON.parse(result.search.result.content[0].text).tools[0].description.includes('preserve task identity'));
  assert.equal(result.search.result.structuredContent.tools[0].outputSchema.properties.next.const,WORKFLOW_WAITING_NEXT);
  assert.equal(result.waiting.result.structuredContent.next,WORKFLOW_WAITING_NEXT);
  assert.equal(result.waiting.result.structuredContent.timedOut,true);
  for(const name of ['check','nestedCheck'])assert.equal(result[name].result.structuredContent.provider,'antigravity');
  assert.equal(requests.length,5);
  assert.equal(requests[0].exposure,'deferred-proxy');
  assert.equal(requests.at(-1).exposure,undefined);
  assert.equal(stderr.includes('test-only'),false);
  assert.equal(stderr.includes(endpoint),false);
});
