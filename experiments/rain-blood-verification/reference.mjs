import fs from 'node:fs';
import { createHash } from 'node:crypto';
// Must run in an isolated scratch copy. Reject any source other than the pinned reference.
const pinned = new URL('./verification.ts', import.meta.url);
const source = fs.readFileSync(pinned);
if(createHash('sha256').update(source).digest('hex') !== 'a8604b515e80ab2cb93b88eea3f43fc2547ec018bf30b1430fa3d825710bf642') {
 throw Error('Pinned verification.ts digest mismatch; no fixture generated');
}
const { review, syntheticPlan, checks } = await import(pinned.href);
// Order is part of the fixture: direction, valid plan, matched, limitations, metric, four base-4 observations.
const counts={blocked:0,incomplete:0,'reported-ready-for-human-review':0};
const codes={blocked:'B',incomplete:'I','reported-ready-for-human-review':'R'};
let sequence='';
for(let dir=0;dir<2;dir++)for(let planValid=0;planValid<2;planValid++)for(let matched=0;matched<2;matched++)for(let limitations=0;limitations<2;limitations++)for(let metric=0;metric<6;metric++)for(let bits=0;bits<256;bits++){
 const conv=x=>dir?20-x:x;
 const plan={...syntheticPlan,direction:dir?'higher':'lower',target:String(conv(metric===2?8:9))};
 if(!planValid) plan.candidate=plan.baseline;
 const afters=metric===3?[8,9,12]:metric===4?[8,11,14]:[8,9,10];
 const pairs=[10,11,12].map((x,i)=>({before:String(conv(x)),after:String(conv(afters[i]))}));
 if(metric===0)pairs[0].after='';
 if(metric===5)pairs[0].after='NaN';
 const obs=Object.fromEntries(checks.map(({id},i)=>{
  const state=(bits>>(2*i))&3;
  return [id,state===0?{status:'not-run',evidence:''}:state===1?{status:'fail',evidence:'invented failure'}:state===2?{status:'pass',evidence:'invented evidence'}:{status:'pass',evidence:''}];
 }));
 const out=review(plan,pairs,Boolean(matched),obs,limitations?'Synthetic fixture only':'',true);
 if(out.grantsAuthority||out.scientificEvidence)throw Error('authority escape');
 counts[out.disposition]++;sequence+=codes[out.disposition];
}
fs.writeFileSync('bench/reference.blood',`namespace bench\n\npub const EXPECTED: [u8; ${sequence.length}] = b"${sequence}"\n`);
fs.writeFileSync('expected-results.json',JSON.stringify({cases:sequence.length,counts},null,2)+'\n');
console.log(JSON.stringify({cases:sequence.length,counts}));
