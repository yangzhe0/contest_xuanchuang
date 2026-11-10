import {writeFile} from 'node:fs/promises';
const origin=process.argv[2]||'https://study3.zheoi.com';
const results=[];
const targets=[
  process.env.BUDDY_API_BASE&&process.env.BUDDY_API_KEY?{label:'primary-models',base:process.env.BUDDY_API_BASE,key:process.env.BUDDY_API_KEY}:null,
  process.env.BUDDY_API_FALLBACK&&(process.env.BUDDY_API_FALLBACK_KEY||process.env.BUDDY_API_KEY)?{label:'fallback-models',base:process.env.BUDDY_API_FALLBACK,key:process.env.BUDDY_API_FALLBACK_KEY||process.env.BUDDY_API_KEY}:null
].filter(Boolean);
for(const t of targets){const start=Date.now();
 try{const r=await fetch(t.base.replace(/\/+$/,'')+'/models',{headers:{Authorization:'Bearer '+t.key},signal:AbortSignal.timeout(10000)});await r.arrayBuffer();results.push({check:t.label,status:r.status,ms:Date.now()-start});}
 catch{results.push({check:t.label,status:'unreachable',ms:Date.now()-start});}
}
const checks=[['/api/sandbox-explain',{state:{s:false,a:false,e:false,b:false,c:true,ig:'IgM',dna:'unknown'},topicId:'window',question:'为什么窗口期两个表面指标阴性仍不能排除感染？'}],['/api/generate-quiz',{topicId:'window'}],['/api/diagnose-error',{quizId:'q1',selected:1}],['/api/diagnose-error',{quizId:'q1',selected:1,variant:true}]];
for(const [route,payload]of checks){const start=Date.now();try{const r=await fetch(origin+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(95000)});const d=await r.json();const result={check:route+(payload.variant?'?variant=true':''),status:r.status,mode:d.mode,gateway:d.gateway,ms:Date.now()-start,steps:d.steps?.length,options:d.quiz?.options?.length,diagnosisTag:d.diagnosis?.tag};results.push(result);console.log(JSON.stringify(result));}catch{const result={check:route,status:'failed',ms:Date.now()-start};results.push(result);console.log(JSON.stringify(result));}}
await writeFile('.server/live-smoke.json',JSON.stringify({checkedAt:new Date().toISOString(),origin,results},null,2));
console.log(JSON.stringify({models:results.slice(0,2)}));
if(results.some(x=>x.check.startsWith('/api')&&(x.status!==200||x.mode!=='live')))process.exitCode=1;
