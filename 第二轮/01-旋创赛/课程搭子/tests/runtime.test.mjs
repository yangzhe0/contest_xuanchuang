import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {workspace,json,readState} from '../skills/course-buddy/scripts/store.mjs';
import {initialize,importSource,readSource,focus,recordTurn,restart,listCourses} from '../skills/course-buddy/scripts/course.mjs';
import {createActivity,saveResponse,collect,launch} from '../skills/course-buddy/scripts/activity.mjs';
import {publicDefinition} from '../skills/course-buddy/scripts/activity-schema.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
async function fixture(t,name='screening'){
 const dir=await mkdtemp(resolve(tmpdir(),'course-buddy-check-'));
 t.after(async()=>{const target=resolve(dir);assert.ok(target.startsWith(resolve(tmpdir())+sep+'course-buddy-check-'));await rm(target,{recursive:true,force:true});});
 const folder=resolve(root,'examples',name),course=await json(resolve(folder,'course.json'));await initialize(dir,course);
 const source=await importSource(dir,{file:resolve(folder,'material.md'),title:course.title});
 const ranges=[{sourceId:source.sourceId,start:1,end:source.segments}];await focus(dir,{...course.topic,sourceRanges:ranges},0);
 return{dir,course,source,ranges,definition:{...await json(resolve(folder,'activity.json')),sourceRanges:ranges}};
}
test('材料定位保持原文行，换资料无需课程分支代码',async t=>{
 for(const name of ['hepatitis','screening','communication']){const f=await fixture(t,name),selected=await readSource(f.dir,{source:f.source.sourceId,start:2,end:3});assert.equal(selected.segments.length,2);assert.ok(selected.segments[0].locator.startsWith('原文行'));assert.equal(selected.id,f.source.sourceId);assert.equal((await readState(f.dir)).courseId,f.course.id);await assert.rejects(()=>readSource(f.dir,{source:f.source.sourceId,start:1,end:f.source.segments+1}),/超出/);}
 await assert.rejects(()=>workspace(resolve(root,'web')),/公开网站之外/);
});
test('目录可重新定位课程，重复导入与初始化不会覆盖已有记录',async t=>{
 const f=await fixture(t);await assert.rejects(()=>initialize(f.dir,f.course),/已有课程或记录/);
 const duplicate=await importSource(f.dir,{file:resolve(root,'examples/screening/material.md'),title:'重复导入'});assert.equal(duplicate.sourceId,f.source.sourceId);assert.equal(duplicate.alreadyImported,true);
 const state=await readState(f.dir);assert.equal(state.revision,1);
 const nested=await workspace(resolve(f.dir,'another-course'));await initialize(nested,{...f.course,id:'independent-course'});const list=await listCourses(f.dir);assert.ok(list.courses.some(c=>c.workspace===nested&&c.title===f.course.title));
});
test('草稿、原始交卷、重复提交和重复读取保持真实作答',async t=>{
 const f=await fixture(t),a=await createActivity(f.dir,f.definition,1);
 const publicData=publicDefinition(a);assert.equal(publicData.rubric,undefined);assert.ok(publicData.questions.every(q=>!q.reference));assert.equal(publicData.token,undefined);
 assert.equal((await collect(f.dir,a.id,2)).status,'draft');
 const payload={expectedRevision:0,responses:{denominator:{answer:'positive',reason:'本地合成检查：我选对了，但仍觉得这是灵敏度。'},ppv:{answer:50,reason:'本地合成检查：90除以180。'},transfer:{answer:'本地合成检查：还不确定。',reason:''}},observations:{selectedCells:[{row:0,column:1,value:90},{row:0,column:2,value:90}]}};
 const draft=await saveResponse(f.dir,a.id,payload);assert.equal(draft.status,'draft');
 const submitted=await saveResponse(f.dir,a.id,{...payload,expectedRevision:draft.revision},true);assert.equal(submitted.status,'submitted');
 assert.equal((await saveResponse(f.dir,a.id,payload,true)).replayed,true);
 await assert.rejects(()=>saveResponse(f.dir,a.id,{...payload,responses:{...payload.responses,ppv:{answer:90,reason:'试图覆盖原答案'}}},true),/不能覆盖/);
 const read=await collect(f.dir,a.id,2);assert.equal(read.originalResponse.responses.denominator.reason,payload.responses.denominator.reason);assert.equal(read.objectiveCheck.find(q=>q.questionId==='denominator').correct,true);
 const again=await collect(f.dir,a.id,read.revision);assert.equal(again.revision,read.revision);assert.equal((await readState(f.dir)).attempts.length,1);
});
test('重学隔离旧结果与旧讨论，其他主题可继续',async t=>{
 const f=await fixture(t),a=await createActivity(f.dir,f.definition,1);
 await focus(f.dir,{id:'another-topic',title:'同课另一节',goal:'继续另一问题',sourceRanges:f.ranges},2);
 await recordTurn(f.dir,{topicId:'another-topic',learnerQuestion:'检查用问题',learnerAnswer:'检查用回答',feedback:'本地合成检查反馈',next:'保留的另一节起点',unresolved:['另一节疑问'],sourceRanges:f.ranges},3);
 await restart(f.dir,f.course.topic.id,4);
 const payload={expectedRevision:0,responses:{denominator:{answer:'positive',reason:'检查用旧轮次理由'},ppv:{answer:50,reason:'检查用计算'},transfer:{answer:'检查用迁移回答'}},observations:{}};
 await saveResponse(f.dir,a.id,payload,true);const old=await collect(f.dir,a.id,5);assert.equal(old.currentRun,false);
 const recorded=await recordTurn(f.dir,{topicId:f.course.topic.id,learnerQuestion:'旧活动反馈',learnerAnswer:'原始旧回答',feedback:'合成检查：只归旧轮次',next:'不应覆盖当前起点',unresolved:['旧疑问'],activityId:a.id,sourceRanges:f.ranges},old.revision);
 assert.equal(recorded.topics[f.course.topic.id].next,'');assert.equal(recorded.topics['another-topic'].next,'保留的另一节起点');assert.equal(recorded.turns.at(-1).run,1);assert.equal(recorded.topics[f.course.topic.id].run,2);
 await assert.rejects(()=>restart(f.dir,f.course.topic.id,0),/记录已变化/);
});
test('相同运行工具也能收集文字课程的开放回答，不按词自动打分',async t=>{
 const f=await fixture(t,'communication'),a=await createActivity(f.dir,f.definition,1),response={expectedRevision:0,responses:{gap:{answer:'action',reason:'合成检查：我只认出了选项'},rewrite:{answer:'请一年级同学周三18:00前在课程页面提交一个学习问题。',reason:'合成检查：包含对象、行动、时间与入口。'},check:{answer:'合成检查：请读者说出下一步怎么做。'}},observations:{}};
 await saveResponse(f.dir,a.id,response,true);const result=await collect(f.dir,a.id,2);assert.deepEqual(result.objectiveCheck.map(x=>x.questionId),['gap']);assert.equal(result.originalResponse.responses.rewrite.answer,response.responses.rewrite.answer);assert.ok(result.rubric.criteria.length);
});
test('本机服务拒绝外部来源，真实HTTP交卷后仍可读取',async t=>{
 const f=await fixture(t),a=await createActivity(f.dir,f.definition,1),service=await launch(f.dir,a.id),base=service.base,token=new URL(service.url).searchParams.get('token');
 t.after(async()=>{await fetch(base+'/api/stop?token='+token,{method:'POST',headers:{Origin:base}}).catch(()=>{});});
 const exposed=await fetch(base+'/api/activity?token='+token).then(r=>r.json());assert.equal(exposed.activity.id,a.id);assert.ok(exposed.activity.questions.every(q=>!q.reference));
 assert.equal((await fetch(base+'/api/activity?token=wrong')).status,403);
 const payload={expectedRevision:0,responses:{denominator:{answer:'positive',reason:'HTTP合成检查'},ppv:{answer:50,reason:'HTTP合成检查'},transfer:{answer:'HTTP合成检查'}},observations:{}};
 assert.equal((await fetch(base+'/api/submit?token='+token,{method:'POST',headers:{Origin:'https://unrelated.invalid','Content-Type':'application/json'},body:JSON.stringify(payload)})).status,403);
 const submitted=await fetch(base+'/api/submit?token='+token,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(payload)});assert.equal(submitted.status,200);assert.equal((await submitted.json()).status,'submitted');assert.equal((await collect(f.dir,a.id,2)).originalResponse.responses.ppv.answer,50);
});
