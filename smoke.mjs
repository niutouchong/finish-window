// SPDX-License-Identifier: Apache-2.0
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {runSearch,cli,localEnv,here,pin} from './probe.mjs';
import {judge} from './judge.mjs';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const file=name=>join(here,name);
const cards=[
 ['offset','offset cancellation'],['bracket','one-way crossing'],
 ['calibration','independent bounded errors'],['timebase','presentation timestamps'],
 ['admission','admission before ranking']
];
function check(dir,bundleId){
 const pack=join(dir,'finish.v5');
 const verify=JSON.parse(cli(dir,'receipt','verify',bundleId,'--pack',pack));
 const cite=JSON.parse(cli(dir,'receipt','cite',bundleId,'--pack',pack));
 assert.equal(verify.ok,true);assert.equal(verify.integrity,'record-and-replay');
 assert.equal(verify.decision,'allow');assert.equal(verify.principal,'box:reader');
 assert.equal(verify.stateRoot,pin.stateRoot);assert.equal(verify.byteSha256,pin.sha256);
 assert.equal(cite.pack.byteSha256,pin.sha256);assert.equal(cite.pack.stateRoot,pin.stateRoot);
 assert.equal(cite.version,'knolo-verified-answer-v1');
 return {verify,cite};
}
const home=mkdtempSync(join(tmpdir(),'fwindow-x-'));
const author=join(home,'author'),reader=join(home,'independent-reviewer'),rebuilt=join(home,'rebuilt');
const release=process.argv.includes('--record');
try{
 for(const d of [author,reader])mkdirSync(d);
 execFileSync(process.execPath,[file('build.mjs'),rebuilt],{...localEnv(author),stdio:'pipe'});
 for(const name of ['finish.v5','policy.json','pin.json'])assert.ok(readFileSync(file(name)).equals(readFileSync(join(rebuilt,name))),'Rebuild drift: '+name);
 console.log('1/4  Rebuilt five cards with @knolo/box. Image, pin and policy match byte for byte.');
 const queries=await runSearch(author,cards.map(x=>x[1]));
 const found={};
 for(const [i,[key,q]] of cards.entries()){
   const {hits,receipts}=queries[i];
   assert.equal(hits.length,1);
   assert.equal(hits[0].stateRoot,pin.stateRoot);
   assert.equal(hits[0].excerpt.split('\n')[0],'source: cards/'+key+'/SKILL.md');
   assert.equal(receipts.length,1);
   const path=join(author,key+'.json');
   cli(author,'receipt','export',receipts[0].receiptId,'--config',join(author,'mount.json'),'--out',path);
   const r=read(path).receipt;
   assert.equal(r.query,q);
   assert.equal(r.returned[0].objectId,hits[0].objectId);
   found[key]=r.returned[0].objectId;
   if(release)copyFileSync(path,file(key+'.receipt.json'));
   copyFileSync(path,join(reader,key+'.json'));
 }
 console.log('2/4  Queried one pinned MCP mount over stdio. All five top hits match their intended cards.');
 // The reviewer has two inputs only: the image and exported bundles. No local audit store or publisher config.
 copyFileSync(file('finish.v5'),join(reader,'finish.v5'));
 rmSync(author,{recursive:true,force:true});
 const report={};
 for(const [key,q] of cards){
   const live=check(reader,key+'.json');
   const path=file(key+'.receipt.json'),saved=read(path);
   assert.equal(saved.receipt.query,q);
   assert.equal(saved.receipt.returned[0].objectId,found[key]);
   copyFileSync(path,join(reader,key+'.saved.json'));
   const current=check(reader,key+'.saved.json');
   assert.equal(saved.receipt.receiptId,current.verify.receiptId);
   assert.equal(live.verify.stateRoot,current.verify.stateRoot);
   report[key]={query:q,objectId:found[key],...current};
 }
 if(release) writeFileSync(file('verification.json'),JSON.stringify(report,null,2)+'\n');
 assert.deepEqual(report,read(file('verification.json')));
 console.log('3/4  Export, verify, cite passed for five fresh and five shipped queries after removing the publisher directory.');
 const fixtures=read(file('fixtures.json'));
 for(const f of fixtures)assert.equal(judge(f.input).result,f.want);
 console.log('4/4  Seven independent decision fixtures passed. Same labels, changing only the clock relationship:');
 console.log('    '+fixtures[0].want+' → '+fixtures[1].want);
 console.log('Receipt integrity alone cannot determine which observation model is true.');
} finally {rmSync(home,{recursive:true,force:true})}
