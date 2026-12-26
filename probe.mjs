// SPDX-License-Identifier: Apache-2.0
// Use Node stdio. The stock @knolo/mcp executable mounts the pinned guide.
import {spawn,execFileSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve,join} from 'node:path';
import assert from 'node:assert/strict';
export const here=dirname(fileURLToPath(import.meta.url));
export const pin=JSON.parse(readFileSync(join(here,'pin.json'),'utf8'));
const packageRoot=resolve(here,'node_modules/@knolo');
const binary=(pkg,file)=>join(packageRoot,pkg,'bin',file+'.mjs');
export function localEnv(dir){
 return {cwd:dir,encoding:'utf8',timeout:20000,env:{HOME:dir,USERPROFILE:dir,TMPDIR:dir,TEMP:dir,TMP:dir,LANG:'en_US.UTF-8',PATH:process.env.PATH,SystemRoot:process.env.SystemRoot}};
}
export function cli(dir,...args){
 return execFileSync(process.execPath,[binary('cli','knolo'),...args],localEnv(dir)).trim();
}
export function mountFile(dir){
 mkdirSync(dir,{recursive:true});
 const config=join(dir,'mount.json'),img=join(dir,'finish.v5'),policy=join(dir,'policy.json');
 copyFileSync(join(here,'finish.v5'),img);copyFileSync(join(here,'policy.json'),policy);
 const auditDir=join(dir,'audit');mkdirSync(auditDir,{recursive:true});
 writeFileSync(config,JSON.stringify({agentId:'finish-reader',sessionId:'finish-lab-v1',auditDir,mounts:[{id:'crossing',path:img,...pin,policyPath:policy,agents:['finish-reader'],principal:'box:reader'}]},null,2)+'\n');
 return config;
}
export async function runSearch(dir,queries){
 const conf=mountFile(dir);
 const server=spawn(process.execPath,[binary('mcp','knolo-mcp'),'--config',conf],{...localEnv(dir),stdio:['pipe','pipe','pipe']});
 const end=new Promise((ok,fail)=>{server.once('exit',ok);server.once('error',fail)});
 const input=createInterface({input:server.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]();
 let serial=0,err='';
 server.stderr.setEncoding('utf8').on('data',s=>err=(err+s).slice(-800));
 async function rpc(method,params,notify=false){
  const id=++serial;
  server.stdin.write(JSON.stringify({jsonrpc:'2.0',...(!notify?{id}:{}),method,params})+'\n');
  if(notify)return;
  for(;;){
   const line=await input.next();if(line.done)throw Error('MCP exited before reply: '+err);
   const message=JSON.parse(line.value);
   if(message.id!==id)continue;
   if(message.error)throw Error(message.error.message);
   return message.result;
  }
 }
 const call=async(name,args)=>{
   const answer=await rpc('tools/call',{name,arguments:args});
   assert(!answer.isError,answer.content?.[0]?.text);
   return answer.structuredContent||JSON.parse(answer.content[0].text);
 };
 try{
  await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'finish-window',version:'1.0.0'}});
  await rpc('notifications/initialized',{},true);
  const tools=await rpc('tools/list',{});
  assert(tools.tools.some(o=>o.name==='knolo_search'));
  const hits=[];
  for(const query of queries)hits.push(await call('knolo_search',{query,imageIds:['crossing'],limit:1}));
  return hits;
 }finally{server.stdin.end();const t=setTimeout(()=>server.kill(),1200);await end;clearTimeout(t)}
}
