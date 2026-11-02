import {readFile,writeFile,mkdir,rename,unlink,open,realpath} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';

export const VERSION='2.0.0';
export const skillRoot=fileURLToPath(new URL('../',import.meta.url));
export const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const id=()=>randomUUID();
export const hash=x=>createHash('sha256').update(x).digest('hex');
export function requireText(x,name,max=20000){if(typeof x!=='string'||!x.trim()||x.length>max)throw Error(name+'需要非空文本，长度不超过'+max);return x;}
export function safeId(x,name='id'){if(typeof x!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(x))throw Error(name+'只能使用字母、数字、短横线和下划线');return x;}
export function args(argv){const [command,...rest]=argv;const options={};for(let i=0;i<rest.length;i+=2){if(!rest[i].startsWith('--')||rest[i+1]===undefined||rest[i+1].startsWith('--'))throw Error('参数采用--name value格式');options[rest[i].slice(2)]=rest[i+1];}return {command,options};}
export async function json(file){return JSON.parse(await readFile(file,'utf8'));}
export async function atomic(file,data){await mkdir(dirname(file),{recursive:true});const temp=file+'.'+id()+'.tmp';try{await writeFile(temp,JSON.stringify(data,null,2)+'\n',{flag:'wx'});await rename(temp,file);}finally{await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e;});}}
export async function workspace(path){
 if(!path)throw Error('需要--workspace <独立学习目录>');
 const target=resolve(path);await mkdir(target,{recursive:true});const actual=await realpath(target);
 const canonical=p=>process.platform==='win32'?resolve(p).toLowerCase():resolve(p);
 const forbidden=await Promise.all([skillRoot,resolve(skillRoot,'../../public'),resolve(skillRoot,'../../dist'),resolve(skillRoot,'../../web'),resolve(skillRoot,'../../build')].map(async p=>{try{return await realpath(p);}catch{return resolve(p);}}));
 if(forbidden.some(p=>canonical(actual)===canonical(p)||canonical(actual).startsWith(canonical(p)+sep)))throw Error('资料与学习记录必须保存在Skill和公开网站之外');
 return actual;
}
export async function readState(dir){const state=await json(resolve(dir,'state.json')),course=await json(resolve(dir,'course.json'));if(state.schemaVersion!==2||state.courseId!==course.id||!plain(state.topics)||!Array.isArray(state.turns)||!Array.isArray(state.attempts)||!Array.isArray(state.activities))throw Error('学习记录格式或课程不兼容；未改写原记录');return state;}
export async function change(dir,expected,operation){
 const lock=resolve(dir,'.write.lock');let handle;
 try{handle=await open(lock,'wx');const state=await readState(dir);if(!Number.isSafeInteger(expected)||expected!==state.revision)throw Error('记录已变化，请先读取status，再使用实际revision');const next=await operation(structuredClone(state));next.revision=state.revision+1;next.updatedAt=new Date().toISOString();await atomic(resolve(dir,'state.json'),next);return next;}
 catch(e){if(e.code==='EEXIST')throw Error('记录正在写入，请稍后重读状态');throw e;}
 finally{if(handle){await handle.close();await unlink(lock);}}
}
export async function validateRanges(dir,ranges){
 if(!Array.isArray(ranges)||!ranges.length)throw Error('需要实际资料定位sourceRanges');
 const course=await json(resolve(dir,'course.json'));
 for(const r of ranges){safeId(r.sourceId,'sourceId');if(!course.sources.some(s=>s.id===r.sourceId))throw Error('未知来源'+r.sourceId);const source=await json(resolve(dir,'sources',r.sourceId+'.json'));if(!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<1||r.end<r.start||r.end>source.segments.length)throw Error('资料定位超出已导入范围');}
 return ranges.map(r=>({sourceId:r.sourceId,start:r.start,end:r.end}));
}
export function status(state,course){
 const topic=state.focusId?state.topics[state.focusId]:null;
 return {schemaVersion:state.schemaVersion,course:{id:course.id,title:course.title,scope:course.scope},revision:state.revision,focus:topic?{...topic,id:state.focusId}:null,
 topics:Object.entries(state.topics).map(([id,t])=>({id,title:t.title,run:t.run,next:t.next,unresolved:t.unresolved})),sources:course.sources,
 recentTurns:state.turns.filter(t=>t.topicId===state.focusId&&t.run===topic?.run).slice(-3),
 pendingActivities:state.activities.filter(a=>a.topicId===state.focusId&&a.run===topic?.run&&!state.turns.some(t=>t.activityId===a.id&&t.run===a.run)),
 attempts:state.attempts.filter(a=>a.topicId===state.focusId&&a.run===topic?.run).map(a=>({id:a.id,submittedAt:a.submittedAt,discussed:state.turns.some(t=>t.activityId===a.id&&t.run===a.run)}))};
}
