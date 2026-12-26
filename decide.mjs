import {readFileSync} from 'node:fs';
import {judge} from './judge.mjs';
const name=process.argv[2];
const input=JSON.parse(readFileSync(name && name!=='-' ? name : 0,'utf8'));
const answer=judge(input);
console.log(JSON.stringify(answer,null,2));
if(answer.result==='INVALID')process.exitCode=2;
