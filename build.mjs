// SPDX-License-Identifier: Apache-2.0
// Only five reviewed guide cards enter the image; every build starts with empty, private temp directories.
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,copyFileSync,rmSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const pkgFile=fileURLToPath(new URL('../bin/knolo-box.mjs',import.meta.resolve('@knolo/box')));
const dir=dirname(fileURLToPath(import.meta.url));
const home=mkdtempSync(join(tmpdir(),'fw-box-'));
const cfg=join(home,'box.config.json'),src=join(home,'cards'),managed=join(home,'empty-managed'),out=join(home,'out');
const data=JSON.parse(readFileSync(join(dir,'rules.json'),'utf8'));
const cli=(...args)=>execFileSync(process.execPath,[pkgFile,...args],{cwd:home,encoding:'utf8',env:{PATH:process.env.PATH,LANG:'en_US.UTF-8',HOME:home,USERPROFILE:home,TMPDIR:home,TEMP:home,TMP:home,SystemRoot:process.env.SystemRoot}});
try{
 mkdirSync(src); mkdirSync(managed);mkdirSync(out);
 for(const id of ['bracket','offset','calibration','timebase','admission']){
   if(typeof data[id]!=='string'||!data[id].startsWith('# '))throw Error('invalid card '+id);
   mkdirSync(join(src,id));writeFileSync(join(src,id,'SKILL.md'),data[id]+'\n');
 }
 cli('init','--config',cfg,'--skills',src,'--managed-skills',managed,'--agent','publisher');
 cli('build','--config',cfg);
 cli('export','--config',cfg,'--out',out,'--license','Apache-2.0');
 const pins=JSON.parse(readFileSync(join(home,'.knolo','box','pins.json'),'utf8'));
 if(Object.keys(pins.scopes).join(',')!=='skills'||pins.skipped.length)throw new Error('unexpected scope');
 const target=resolve(process.argv[2]||'rebuilt');
 mkdirSync(target,{recursive:true});
 copyFileSync(join(out,'skills.v5'),join(target,'finish.v5'));
 copyFileSync(join(home,'.knolo','box','policy.json'),join(target,'policy.json'));
 const {sha256,stateRoot}=pins.scopes.skills;
 writeFileSync(join(target,'pin.json'),JSON.stringify({sha256,stateRoot},null,2)+'\n');
 console.log('Image ready. Only reviewed public cards were exported.');
}finally{rmSync(home,{recursive:true,force:true})}
