import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {interpret,makeSteps,makeTopicSteps} from '../public/serology.js';

// Exercise the actual Alpine state object, without a DOM renderer or gateway calls.
const kb=JSON.parse(await readFile(new URL('../data/knowledge_base.json',import.meta.url),'utf8'));
const source=(await readFile(new URL('../public/app.js',import.meta.url),'utf8'))
  .replace(/^const \{default:Alpine\}=.*\r?\n/,'').replace(/^import .*;\r?\n/m,'');
const elements=new Map(),storage=new Map();let factory;
const node=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',open:false,scrollIntoView(){},querySelector(){return node('source-details');}});return elements.get(id);};
const environment={
  interpret,makeSteps,makeTopicSteps,console,Blob,URL,
  Alpine:{data(name,f){assert.equal(name,'workbench');factory=f;},start(){}},
  window:{confirm:()=>true},document:{getElementById:node,querySelector:node},
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
  setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
  fetch:()=>{throw Error('Unexpected gateway call during local course navigation');}
};
vm.runInNewContext(source,environment,{filename:'public/app.js'});
function bench(){const b=factory();b.kb=structuredClone(kb);b.progress=Object.fromEntries(kb.topics.map(t=>[t.id,{attempts:0,correct:0}]));b.mapOpen=false;b.$nextTick=fn=>Promise.resolve().then(fn);b.applyPBL(kb.precomputedExplain.window,'window');b.setQuiz(kb.quizzes[0]);return b;}
const flush=()=>Promise.resolve().then(()=>Promise.resolve());
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

const b=bench();
for(const topic of [...kb.topics,...kb.topics].reverse()){
  b.selectTopic(topic.id);
  assert.equal(b.selectedTopic,topic.id);assert.equal(b.topic.id,topic.id);
  assert.equal(b.pblTopic,topic.id);assert.equal(b.quiz.topicId,topic.id);
  assert.equal(b.serologyVisible,['markers','window'].includes(topic.id));
  assert.equal(b.pbl.steps.length,3);assert.equal(b.pbl.steps[0].options.length,2);
  const first=b.quiz.id;b.nextSeed();assert.notEqual(b.quiz.id,first);assert.equal(b.quiz.topicId,topic.id);
  b.nextSeed();assert.equal(b.quiz.id,first);assert.equal(b.quizPosition,'01 / 02');
}
// A source lookup must not reset an answer, the active course, or the current lesson.
b.selectTopic('nursing');await b.answer((b.quiz.answer+1)%5);
const answeredId=b.quiz.id,lesson=b.pbl.title,attempts=b.totalAnswers;
b.locate('failure');await flush();
assert.equal(b.topic.id,'failure');assert.equal(b.selectedTopic,'nursing');assert.equal(b.quiz.id,answeredId);
assert.equal(b.answered,true);assert.equal(b.pbl.title,lesson);assert.equal(b.totalAnswers,attempts);assert.equal(node('source-details').open,true);
b.selectTopic('nursing');assert.equal(b.topic.id,'nursing');assert.equal(b.answered,true);
await b.answer(0);assert.equal(b.totalAnswers,attempts,'a question is scored only once');
// A standard variant and the following consolidation path both stay local.
await b.generateVariant();assert.equal(b.quiz.parentQuizId,answeredId);assert.equal(b.quizPosition,'同考点变式');
await b.answer((b.quiz.answer+1)%5);await b.generateVariant();
assert.equal(b.quiz.topicId,'nursing');assert.notEqual(b.quiz.id,answeredId);assert(!b.quiz.parentQuizId);

// Manual report edits and presets drive the same curriculum context as the topic list.
b.selectTopic('markers');Object.assign(b.state,{s:false,a:false,e:false,b:false,c:true,ig:'IgM',dna:'unknown'});b.touchSandbox();
assert.equal(b.selectedTopic,'window');assert.equal(b.pblTopic,'window');assert.equal(b.quiz.topicId,'window');assert.equal(b.activePreset,'window');
for(const c of kb.combinations.slice(0,6)){b.loadPreset(c.id);assert.equal(b.selectedTopic,c.topicId);assert.equal(b.topic.id,c.topicId);assert.equal(b.pblTopic,c.topicId);assert.equal(b.quiz.topicId,c.topicId);assert.equal(b.activePreset,c.id);}

// Late online results must not replace a newly selected course or edited report.
const c=bench(),pblGate=defer();c.post=()=>pblGate.promise;c.question='自定义课程疑问';
const pending=c.explain(c.question,true);c.selectTopic('failure');
pblGate.resolve({...kb.precomputedExplain.window,title:'stale lesson'});await pending;
assert.equal(c.pblTopic,'failure');assert.notEqual(c.pbl.title,'stale lesson');assert.equal(c.question,'自定义课程疑问');
const quizGate=defer();c.post=()=>quizGate.promise;const pendingQuiz=c.generateQuiz();c.selectTopic('types');quizGate.reject(Error('old request failed'));await pendingQuiz;
assert.equal(c.quiz.topicId,'types');assert.equal(c.quizNotice,'');
const d=bench(),reportGate=defer();d.post=()=>reportGate.promise;const reportRequest=d.explain('课程追问',true);d.state.dna='positive';d.touchSandbox();
reportGate.resolve({...kb.precomputedExplain.window,title:'old report'});await reportRequest;assert.notEqual(d.pbl.title,'old report');assert.equal(d.result.id,'occult');

// A late diagnosis must not clear the loading state or overwrite a newer question's diagnosis.
const e=bench(),jobs=[];e.post=()=>{const gate=defer();jobs.push(gate);return gate.promise;};
e.setQuiz({...kb.quizzes[0],id:'g-old'});const oldAnswer=e.answer((e.quiz.answer+1)%5);
e.selectTopic('types');e.setQuiz({...e.quiz,id:'g-new'});const newAnswer=e.answer((e.quiz.answer+1)%5);
jobs[0].resolve({diagnosis:{thinking:'old diagnosis'}});await oldAnswer;assert.equal(e.busy.diagnosis,true);assert.notEqual(e.diagnosis.thinking,'old diagnosis');
jobs[1].resolve({diagnosis:{thinking:'current diagnosis'}});await newAnswer;assert.equal(e.busy.diagnosis,false);assert.equal(e.diagnosis.thinking,'current diagnosis');

// Diagram renders may finish out of order; only the latest selection may be displayed.
const diagram=bench(),renders=[];
environment.window.mermaid={initialize(){},render(id,graph){const gate=defer();renders.push({id,graph,gate});return gate.promise;}};
diagram.selectedTopic='markers';const firstTree=diagram.drawTree();await flush();
diagram.selectedTopic='types';const lastTree=diagram.drawTree();await flush();
assert.equal(renders.length,2);assert.notEqual(renders[0].id,renders[1].id);
renders[1].gate.resolve({svg:'latest types diagram'});await lastTree;
renders[0].gate.resolve({svg:'outdated markers diagram'});await firstTree;
assert.equal(node('knowledge-tree').innerHTML,'latest types diagram');
environment.window.selectCourseNode('nursing');assert.equal(diagram.pblTopic,'nursing');assert.equal(diagram.quiz.topicId,'nursing');

environment.window.confirm=()=>false;const before=b.totalAnswers;b.resetProgress();assert.equal(b.totalAnswers,before);
console.log('PASS: five-topic navigation, targeted quiz cycling, source lookup without losing answers, local variants, report sync, late-response isolation, diagram races, reset cancellation');
