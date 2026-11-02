#!/usr/bin/env node
import {readFile,writeFile,mkdir,open,unlink,readdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {args,workspace,json,atomic,change,readState,status,requireText,safeId,hash,id,validateRanges,VERSION} from './store.mjs';
const run=promisify(execFile);

export async function initialize(dir,o){
 safeId(o.id,'课程id');requireText(o.title,'课程名',300);requireText(o.scope,'本次资料范围',3000);
 let lock;try{lock=await open(resolve(dir,'.init.lock'),'wx');for(const file of ['course.json','state.json']){try{await readFile(resolve(dir,file));throw Error('该学习目录已有课程或记录；换课请使用另一个workspace');}catch(e){if(e.code!=='ENOENT')throw e;}}
 const course={schemaVersion:2,id:o.id,title:o.title,scope:o.scope,createdAt:new Date().toISOString(),sources:[]};
 const state={schemaVersion:2,courseId:o.id,revision:0,updatedAt:new Date().toISOString(),focusId:null,topics:{},turns:[],activities:[],attempts:[]};
 await atomic(resolve(dir,'state.json'),state);await atomic(resolve(dir,'course.json'),course);return {course,revision:0,workspace:dir};
 }finally{if(lock){await lock.close();await unlink(resolve(dir,'.init.lock'));}}
}
export async function importSource(dir,o){
 requireText(o.title,'资料标题',500);let bytes,origin,kind,documentPath,method='text_lines',segments,extractionWarnings=[];
 if(o.url){const url=new URL(o.url);if(!['https:','http:'].includes(url.protocol))throw Error('只接受HTTP(S)资料地址');const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('资料返回HTTP '+response.status);bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>30*1024*1024)throw Error('资料超过30MB，请缩小范围');origin=response.url;kind=(response.headers.get('content-type')??'').includes('pdf')?'pdf':(response.headers.get('content-type')??'').includes('html')?'html':'text';}
 else{if(!o.file)throw Error('source需要--file或--url');documentPath=resolve(o.file);bytes=await readFile(documentPath);origin=o.origin??documentPath;kind=extname(documentPath).slice(1).toLowerCase();}
 const sourceId='s-'+hash(Buffer.concat([bytes,Buffer.from('|pages:'+(o.pages??''))])).slice(0,16);
 const current=await json(resolve(dir,'course.json'));const known=current.sources.find(s=>s.id===sourceId);if(known)return {sourceId:known.id,title:known.title,segments:known.segments,method:known.method,alreadyImported:true};
 if(o.excerpt==='true'){
  const input=JSON.parse(bytes.toString('utf8'));if(!Array.isArray(input.segments)||!input.segments.length)throw Error('摘录需要segments，每项含locator与text');
  segments=input.segments.map(s=>({locator:requireText(s.locator,'原文页码或小节',1000),text:requireText(s.text,'实际摘录',50000)}));method='host_selected_excerpt';
 }else if(['pdf','docx','html','htm'].includes(kind)){
  if(!documentPath){await mkdir(resolve(dir,'inputs'),{recursive:true});documentPath=resolve(dir,'inputs',sourceId+'.'+kind);await writeFile(documentPath,bytes);}
  let result;try{result=await run(o.python??'python',['-X','utf8',fileURLToPath(new URL('./extract.py',import.meta.url)),documentPath,kind==='htm'?'html':kind,o.pages??''],{windowsHide:true,maxBuffer:20*1024*1024});}catch(e){throw Error(e.stderr?.trim()||'资料提取失败；用--python指定可用Python，或由宿主提供带原文定位的摘录');}
  const lines=result.stdout.trim().split(/\r?\n/),jsonLine=lines.findLast(line=>line.startsWith('{"segments":'));
  if(!jsonLine)throw Error('资料提取没有返回完整文本数据，请检查原件或由宿主提供定位摘录');
  const extracted=JSON.parse(jsonLine);segments=extracted.segments;method=extracted.method;extractionWarnings=[...lines.filter(line=>line!==jsonLine&&line.trim()),...(result.stderr.trim()?[result.stderr.trim()]:[])];
 }else if(['md','txt','text'].includes(kind)){
  segments=bytes.toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/).map((text,i)=>({locator:'原文行'+(i+1),text})).filter(s=>s.text.trim());
 }else throw Error('支持MD、TXT、PDF、DOCX、HTML；其他格式由宿主读取后以带定位摘录导入');
 if(!segments.length)throw Error('未取得正文，不能作为已读资料使用');
 segments=segments.map((s,i)=>({index:i+1,locator:s.locator,text:s.text}));
 const source={id:sourceId,title:o.title,origin,sha256:hash(bytes),importedAt:new Date().toISOString(),method,segments,extractionWarnings,rights:o.rights??'仅用于本地学习；分发许可未核实'};
 await atomic(resolve(dir,'sources',sourceId+'.json'),source);
 let lock;try{lock=await open(resolve(dir,'.source.lock'),'wx');const course=await json(resolve(dir,'course.json'));if(!course.sources.some(s=>s.id===sourceId)){course.sources.push({id:sourceId,title:o.title,origin,segments:segments.length,method,rights:source.rights});await atomic(resolve(dir,'course.json'),course);}}
 finally{if(lock){await lock.close();await unlink(resolve(dir,'.source.lock'));}}
 return {sourceId,title:o.title,segments:segments.length,method,extractionWarnings,note:'导入不等于完成阅读；用read提取当前需要的范围。图表、排版和提取完整性需查看原件。'};
}
export async function readSource(dir,o){
 safeId(o.source,'source');const source=await json(resolve(dir,'sources',o.source+'.json'));const start=Number(o.start??1),end=Number(o.end??Math.min(start+39,source.segments.length));
 await validateRanges(dir,[{sourceId:o.source,start,end}]);if(end-start>199)throw Error('单次最多提取200段，请缩小到当前问题需要的范围');
 return {id:source.id,title:source.title,origin:source.origin,rights:source.rights,totalSegments:source.segments.length,range:{start,end},segments:source.segments.slice(start-1,end),notice:'这是文字提取范围，不能据此声称看过未返回页面或已核对图像。'};
}
export async function focus(dir,input,revision){
 if(!input)throw Error('focus需要--input <主题JSON>');safeId(input.id,'学习主题id');requireText(input.title,'当前主题',500);requireText(input.goal,'本轮目标',3000);const sourceRanges=await validateRanges(dir,input.sourceRanges);
 return change(dir,revision,state=>{if(!state.topics[input.id])state.topics[input.id]={title:input.title,goal:input.goal,run:1,sourceRanges,next:input.next??'',unresolved:[]};else Object.assign(state.topics[input.id],{title:input.title,goal:input.goal,sourceRanges});state.focusId=input.id;return state;});
}
export async function recordTurn(dir,input,revision){
 if(!input)throw Error('record需要--input <本轮JSON>');safeId(input.topicId,'topicId');requireText(input.feedback,'本轮实际教学或反馈');requireText(input.next,'下一步',3000);
 if(typeof input.learnerQuestion!=='string'||typeof input.learnerAnswer!=='string')throw Error('需要保留实际问题和原始回答；没有回答时用空字符串');
 if(!Array.isArray(input.unresolved)||input.unresolved.some(s=>typeof s!=='string'))throw Error('unresolved应为尚未解决问题的文本数组');
 const sourceRanges=await validateRanges(dir,input.sourceRanges);
 return change(dir,revision,state=>{
  const topic=state.topics[input.topicId];if(!topic)throw Error('请先选择有来源定位的学习主题');let run=topic.run;
  if(input.activityId){const attempt=state.attempts.find(a=>a.id===input.activityId);if(!attempt)throw Error('先collect读取真实交卷，再记录活动反馈');if(attempt.topicId!==input.topicId)throw Error('活动与学习主题不匹配');run=attempt.run;}
  const turn={id:id(),topicId:input.topicId,run,learnerQuestion:input.learnerQuestion,learnerAnswer:input.learnerAnswer,feedback:input.feedback,next:input.next,unresolved:input.unresolved,sourceRanges,activityId:input.activityId??null,createdAt:new Date().toISOString()};
  state.turns.push(turn);if(run===topic.run){topic.next=input.next;topic.unresolved=input.unresolved;state.focusId=input.topicId;}return state;
 });
}
export async function restart(dir,topicId,revision){return change(dir,revision,state=>{const topic=state.topics[safeId(topicId)];if(!topic)throw Error('未知学习主题');topic.run++;topic.next='';topic.unresolved=[];state.focusId=topicId;return state;});}
export async function listCourses(root){
 if(!root)throw Error('需要--root <已使用的学习目录根>');const base=resolve(root);let items;try{items=await readdir(base,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return{courses:[],root:base};throw e;}
 const courses=[];for(const item of items){if(!item.isDirectory()||item.isSymbolicLink())continue;const dir=resolve(base,item.name);try{const course=await json(resolve(dir,'course.json')),state=await readState(dir);courses.push({workspace:dir,id:course.id,title:course.title,scope:course.scope,updatedAt:state.updatedAt,focus:state.focusId?state.topics[state.focusId]?.title:null});}catch{}}
 return{root:base,courses:courses.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))};
}
export async function main(argv=process.argv.slice(2)){
 const {command,options:o}=args(argv);if(command==='version')return {version:VERSION};if(command==='list')return listCourses(o.root);const dir=await workspace(o.workspace);
 if(command==='init')return initialize(dir,o);
 if(command==='source')return importSource(dir,o);
 if(command==='read')return readSource(dir,o);
 if(command==='status')return status(await readState(dir),await json(resolve(dir,'course.json')));
 const revision=Number(o.expect);if(o.expect===undefined||!Number.isSafeInteger(revision))throw Error('写入前先status，并传--expect <实际revision>');
 const input=o.input?await json(resolve(o.input)):null;
 let state;if(command==='focus')state=await focus(dir,input,revision);else if(command==='record')state=await recordTurn(dir,input,revision);else if(command==='restart')state=await restart(dir,o.topic,revision);else throw Error('命令：init/source/read/status/focus/record/restart/version');
 return status(state,await json(resolve(dir,'course.json')));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
