// SPDX-License-Identifier: Apache-2.0
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {judge} from './judge.mjs';
const cases=JSON.parse(readFileSync(new URL('fixtures.json',import.meta.url)));
for (const {name,input,want} of cases) test(name,()=>{
  const copy=structuredClone(input);
  assert.equal(judge(input).result,want);
  assert.deepEqual(input, copy);
  const opposite={A_FIRST:'B_FIRST',B_FIRST:'A_FIRST'}[want]||want;
  assert.equal(judge({...input,A:input.B,B:input.A}).result, opposite);
});
test('shared error cancels, independent errors widen the two windows',()=>{
 assert.deepEqual(judge(cases[0].input),{result:'A_FIRST',scale:'common-shift-removed',units:'us',ends:'(]',A:['8000','16000'],B:['16000','24000']});
 assert.deepEqual(judge(cases[1].input),{result:'UNRESOLVED',scale:'bounded-global',units:'us',ends:'(]',A:['5000','19000'],B:['13000','27000']});
});
test('long ticks retain sub-microsecond boundaries',()=>{
 assert.deepEqual(judge(cases[4].input).B,['91/9','209/9']);
 assert.deepEqual(judge(cases[6].input).A,['0','100/9']);
});
test('bad evidence cannot silently turn into a close call',()=>{
 for(const [reason,alter] of [
  ['CLOCKS',x=>delete x.clocks],['MISSING_CLOCK',x=>x.A.clock='other'],
  ['BOUND',x=>delete x.clocks.deck.errorUs],['BOUND',x=>x.clocks.deck.errorUs='-1'],
  ['TIMEBASE',x=>x.clocks.deck.den='0'],['TIMEBASE',x=>x.clocks.deck.num='-1'],
  ['TICK',x=>x.A.frames[0][0]=1.3],['TICK',x=>x.A.frames[0][0]='1e6'],
  ['ORDER',x=>x.B.frames[1][0]='16'],['ORDER',x=>x.B.frames[1][0]='9'],
  ['BRACKET',x=>x.B.frames[0][1]=1],['BRACKET',x=>x.B.frames[1][1]=0],
  ['LABEL',x=>x.B.frames[1][1]=true],['REVERSAL',x=>x.A.frames[3][1]=0],
  ['ANCHOR',x=>delete x.clocks.deck.anchorUs],['CLOCK_ID',x=>x.A.clock=''],
  ['FRAMES',x=>x.B.frames=[]],['SAMPLE',x=>x.A.frames[0].push('extra')]
 ]){
  const x=structuredClone(cases[0].input);alter(x);
  assert.deepEqual(judge(x),{result:'INVALID',reason},reason);
 }
});
test('clock origin and physical tick scale can change with no change of order',()=>{
 for(const c of cases){
  const a=judge(c.input), x=structuredClone(c.input);
  for(const q of Object.values(x.clocks)){q.den=String(BigInt(q.den)*3n);q.origin=String(BigInt(q.origin)*3n-10000000000000000n)}
  for(const t of [x.A,x.B])for(const row of t.frames)row[0]=String(BigInt(row[0])*3n-10000000000000000n);
  assert.deepEqual(judge(x),a);
 }
});
// An independent finite oracle. Time is in half-microseconds. Enumerate every
// possible crossing, then every allowed clock shift, without comparing bounds.
// Integer endpoints make this lattice exact for strict universal order: any
// reversal or equality at an open boundary has a witness on this grid.
test('exhaustive discrete oracle: 7,776 bracket/offset combinations',()=>{
 let n=0;
 const ranges=[];
 for(let i=0;i<8;i++)for(let j=i+1;j<=8;j++)ranges.push([i,j]);
 function pts([lo,hi],err){
  const values=new Set();
  for(let k=lo*2+1;k<=hi*2;k++)for(let dx=-2*err;dx<=2*err;dx++)values.add(k+dx);
  return [...values];
 }
 const clock=e=>({num:'1',den:'1000000',origin:'0',anchorUs:'0',errorUs:String(e)});
 const track=(r,id)=>({clock:id,frames:[[String(r[0]),0],[String(r[1]),1]]});
 for(const a of ranges)for(const b of ranges)for(const [same,ea,eb] of [[true,0,0],[true,2,2],[false,0,0],[false,1,0],[false,1,2],[false,2,1]]){
   const va=pts(a,same?0:ea),vb=pts(b,same?0:eb);
   let onlyA=true, onlyB=true;
   for(const u of va)for(const v of vb){if(u>=v)onlyA=false;if(v>=u)onlyB=false}
   const expected=onlyA?'A_FIRST':onlyB?'B_FIRST':'UNRESOLVED';
   const doc={clocks:{one:clock(ea),two:clock(eb)},A:track(a,'one'),B:track(b,same?'one':'two')};
   assert.equal(judge(doc).result,expected);n++;
 }
 assert.equal(n,7776);
});
test('CLI accepts JSON on stdin and exits 2 on well-formed but inadmissible evidence',()=>{
 for(const [i,status] of [[0,0],[1,0],[5,2]]){
  const p=spawnSync(process.execPath,[fileURLToPath(new URL('decide.mjs',import.meta.url))],{input:JSON.stringify(cases[i].input),encoding:'utf8'});
  assert.equal(p.status,status);assert.equal(JSON.parse(p.stdout).result,cases[i].want);
 }
});
// The standalone viewer must use exactly the same decision function and the
// same saved receipts as the CLI. It does no network lookups.
test('portable HTML mirrors the checker, cases, cards and receipt outputs',()=>{
 const text=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const html=text('index.html');
 assert.equal(html.split('// BEGIN embedded judge\n')[1].split('\n// END embedded judge')[0],
   text('judge.mjs').replace('export function judge','function judge').trimEnd());
 for(const [variable,file] of [['examples','fixtures'],['rules','rules'],['report','verification']]){
   const value=html.split('const '+variable+' = ')[1].split(';\n')[0];
   assert.deepEqual(JSON.parse(value),JSON.parse(text(file+'.json')));
 }
});
