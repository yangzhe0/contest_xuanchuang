#!/usr/bin/env node
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {readFile,open,unlink} from 'node:fs/promises';
import {args,workspace,json,atomic,change,readState,requireText,safeId,id,validateRanges} from './store.mjs';
import {validateDefinition,publicDefinition,normalizeResponse,objectiveCheck} from './activity-schema.mjs';

export const activityPath=(dir,activityId)=>resolve(dir,'activities',safeId(activityId), 'activity.json');
export async function createActivity(dir,definition,revision){
 validateDefinition(definition);const sourceRanges=await validateRanges(dir,definition.sourceRanges);const state=await readState(dir),topic=state.topics[definition.topicId];if(!topic)throw Error('先选择本次活动的课程主题');
 const course=await json(resolve(dir,'course.json'));const activityId=id();
 const sources=[];for(const range of sourceRanges){const source=course.sources.find(s=>s.id===range.sourceId);const full=await json(resolve(dir,'sources',range.sourceId+'.json'));sources.push({label:source.title,url:/^https?:\/\//.test(source.origin)?source.origin:null,locator:full.segments[range.start-1].locator+' 至 '+full.segments[range.end-1].locator,rights:source.rights});}
 const a={...definition,sourceRanges,sources,id:activityId,courseId:course.id,run:topic.run,token:id()+id(),createdAt:new Date().toISOString()};
 await atomic(activityPath(dir,activityId),a);
 await atomic(resolve(dir,'activities',activityId,'response.json'),{schemaVersion:2,id:activityId,revision:0,status:'draft',responses:{},observations:{}});
 try{await change(dir,revision,s=>{if(s.topics[a.topicId].run!==a.run)throw Error('学习轮次已变化，请重新发起');s.activities.push({id:activityId,topicId:a.topicId,run:a.run,title:a.title,createdAt:a.createdAt});return s;});}catch(e){throw Error('活动未登记：'+e.message);}
 return a;
}
export async function saveResponse(dir,activityId,payload,submit=false){
 const a=await json(activityPath(dir,activityId));const input=normalizeResponse(a,payload,submit),file=resolve(dir,'activities',activityId,'response.json'),lock=file+'.lock';let handle;
 try{handle=await open(lock,'wx');const old=await json(file);
  if(old.status==='submitted'){if(submit&&isDeepStrictEqual(input,{responses:old.responses,observations:old.observations}))return {...old,replayed:true};throw Error('已交卷的原始作答不能覆盖');}
  if(!Number.isSafeInteger(payload.expectedRevision)||payload.expectedRevision!==old.revision)throw Error('活动页面版本已变化；保留当前输入，重读状态后再保存');
  const next={schemaVersion:2,id:activityId,revision:old.revision+1,status:submit?'submitted':'draft',...input,updatedAt:new Date().toISOString(),...(submit?{submittedAt:new Date().toISOString()}:{})};await atomic(file,next);return next;
 }finally{if(handle){await handle.close();await unlink(lock);}}
}
export async function collect(dir,activityId,revision){
 const a=await json(activityPath(dir,activityId)),response=await json(resolve(dir,'activities',activityId,'response.json'));
 if(response.status!=='submitted')return {status:'draft',id:activityId,note:'尚未交卷，不能判作已交试卷'};
 let state=await readState(dir);if(!state.attempts.some(x=>x.id===activityId))state=await change(dir,revision,s=>{if(!s.attempts.some(x=>x.id===activityId))s.attempts.push({id:activityId,topicId:a.topicId,run:a.run,submittedAt:response.submittedAt});return s;});
 return {status:'submitted',id:activityId,topicId:a.topicId,run:a.run,currentRun:state.topics[a.topicId]?.run===a.run,revision:state.revision,originalResponse:response,objectiveCheck:objectiveCheck(a,response),rubric:a.rubric,sourceRanges:a.sourceRanges,note:'根据原始回答判读理由；读取不等于讨论，反馈后用course record记录。旧轮次结果仅归入原轮次。'};
}
export async function launch(dir,activityId){
 const a=await json(activityPath(dir,activityId)),readyFile=resolve(dir,'activities',activityId,'service.json');
 const link=service=>({id:activityId,base:'http://localhost:'+service.port,url:'http://localhost:'+service.port+'/?token='+a.token,learnerLink:'[进入本次练习](http://localhost:'+service.port+'/?token='+a.token+')',note:'本机服务已启动；链接尚未由脚本打开。'});
 try{const old=await json(readyFile);const response=await fetch('http://localhost:'+old.port+'/api/activity?token='+a.token,{signal:AbortSignal.timeout(700)});if(response.ok&&(await response.json()).activity.id===activityId)return link(old);}catch{}
 const child=spawn(process.execPath,[fileURLToPath(new URL('./server.mjs',import.meta.url)),'--workspace',dir,'--activity',activityId],{detached:true,windowsHide:true,stdio:'ignore'});child.unref();
 for(let i=0;i<60;i++){await new Promise(done=>setTimeout(done,100));try{const service=await json(readyFile);if(service.pid===child.pid)return link(service);}catch{}}
 throw Error('活动服务未就绪；可用server.mjs --workspace <目录> --activity <id>在可保持的终端启动，结果仍保留');
}
export async function main(argv=process.argv.slice(2)){
 const {command,options:o}=args(argv),dir=await workspace(o.workspace);
 if(command==='create'){if(!o.input)throw Error('需要--input <活动JSON>');if(o.expect===undefined)throw Error('需要--expect <当前revision>');const a=await createActivity(dir,await json(resolve(o.input)),Number(o.expect));return {...await launch(dir,a.id),topicId:a.topicId,run:a.run};}
 if(!o.activity)throw Error('需要--activity <本次id>');const a=await json(activityPath(dir,o.activity));
 if(command==='resume')return launch(dir,o.activity);
 if(command==='result')return json(resolve(dir,'activities',o.activity,'response.json'));
 if(command==='collect')return collect(dir,o.activity,Number(o.expect));
 if(command==='export'){if(!o.output)throw Error('需要--output <学习者活动文件>');const output=publicDefinition(a);await atomic(resolve(o.output),output);return {output:resolve(o.output),note:'仅导出题干和素材，不含答案或学习记录。公开网站导入此文件后只在浏览器操作，结果须下载并交给Agent。'};}
 if(command==='import-result'){if(!o.input)throw Error('需要--input <浏览器下载结果>');const result=await json(resolve(o.input));if(result.id!==a.id)throw Error('导入结果不属于本次活动');const current=await json(resolve(dir,'activities',a.id,'response.json'));if(result.schemaVersion!==2)throw Error('结果格式不兼容');return saveResponse(dir,a.id,{...result,expectedRevision:current.revision},true);}
 if(command==='stop'){const service=await json(resolve(dir,'activities',a.id,'service.json'));const response=await fetch('http://localhost:'+service.port+'/api/stop?token='+a.token,{method:'POST',headers:{Origin:'http://localhost:'+service.port}});if(!response.ok)throw Error('服务未确认停止');return {stopped:true,id:a.id};}
 throw Error('命令：create/resume/result/collect/export/import-result/stop');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
