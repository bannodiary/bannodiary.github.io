// node tools/keep_same.mjs   (from wrapped2026/, after build_wrapped.py and before git add)
// Puts back sealed files whose contents did not change: each sealing makes different bytes for the same contents, and git would keep all of them.
import {createDecipheriv} from 'node:crypto';import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import {execFileSync} from 'node:child_process';
const open=(b,k)=>{const d=createDecipheriv('aes-256-gcm',Buffer.from(k,'base64url'),b.subarray(0,12));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(12,-16)),d.final()])};
const L=readdirSync('films').filter(f=>f.endsWith('.bin'));const inp=L.map(f=>'HEAD:wrapped2026/films/'+f).join('\n')+'\n';
const out=execFileSync('git',['cat-file','--batch'],{input:inp,maxBuffer:2**30});let p=0,back=0,ch=[],neu=0;
for(const f of L){const e=out.indexOf(10,p),h=out.subarray(p,e).toString();p=e+1;if(h.endsWith('missing')){neu++;continue}const n=+h.split(' ').at(-1),old=out.subarray(p,p+n);p+=n+1;
const k=JSON.parse(readFileSync('films/'+f.replace('.bin','.json'),'utf8')).k;let same=false;try{same=open(old,k).equals(open(readFileSync('films/'+f),k))}catch{}if(same){writeFileSync('films/'+f,old);back++}else ch.push(f)}
console.log({unchanged:back,changed:ch.length,new:neu});
