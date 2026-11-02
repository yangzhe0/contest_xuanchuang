import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {workspace,json,readState} from '../skills/course-buddy/scripts/store.mjs';
import {initialize,importSource,readSource,focus,main as courseCommand} from '../skills/course-buddy/scripts/course.mjs';
import {createActivity,launch} from '../skills/course-buddy/scripts/activity.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const folder=resolve(root,'examples/hepatitis');
const course=await json(resolve(folder,'course.json'));
const dir=await workspace(resolve(root,'.learning/hepatitis-demo'));
let state;
try { state=await readState(dir); }
catch(error) { if(error.code!=='ENOENT')throw error; }
if(state&&state.courseId!==course.id)throw Error('演示目录已有其他课程，未覆盖其记录。');
if(!state){
  await initialize(dir,course);
  const source=await importSource(dir,{file:resolve(folder,'material.md'),title:course.title+' · 本节学习材料',rights:course.rights});
  await readSource(dir,{source:source.sourceId,start:1,end:source.segments});
  await focus(dir,{...course.topic,sourceRanges:[{sourceId:source.sourceId,start:1,end:source.segments}]},0);
  state=await readState(dir);
}
if(!state.topics[course.topic.id])throw Error('已有目录缺少演示主题，请用course status检查；未重置记录。');
const topic=state.topics[course.topic.id];
let activity=state.activities.findLast(a=>a.topicId===course.topic.id&&a.run===topic.run);
if(!activity)activity=await createActivity(dir,{...await json(resolve(folder,'activity.json')),sourceRanges:topic.sourceRanges},state.revision);
const link=await launch(dir,activity.id);
console.log(JSON.stringify({workspace:dir,skill:resolve(root,'skills/course-buddy/SKILL.md'),material:resolve(folder,'material.md'),teaching:resolve(folder,'teaching.md'),initialQuestion:course.initialQuestion,observationPage:'http://localhost:4182/observe/hepatitis/',activityId:activity.id,...link,state:await courseCommand(['status','--workspace',dir]),notice:'已准备学习资料与练习入口；已有回答和学习位置保持。这里没有生成学生作答、模型回复或学习效果。网站另用npm run dev启动。'},null,2));
