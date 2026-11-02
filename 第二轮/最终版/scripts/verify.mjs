import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {interpret,makeSteps} from '../public/serology.js';
const kb=JSON.parse(await readFile(new URL('../data/knowledge_base.json',import.meta.url),'utf8'));
assert.equal(kb.topics.length,5);assert.equal(kb.combinations.length,12);assert.equal(kb.quizzes.length,10);
const ids=new Set(kb.topics.map(t=>t.id));
for(const t of kb.topics){assert(t.summary&&t.hook);assert(t.rows.length>=3);assert(t.sourceIds.every(id=>kb.sources.some(s=>s.id===id)));}
assert.equal(kb.variants.length,10);assert.equal(Object.keys(kb.precomputedExplain).length,6);assert.equal(kb.misconceptions.length,5);
for(const q of [...kb.quizzes,...kb.variants]){assert(ids.has(q.topicId));assert.equal(q.options.length,5);assert.equal(q.wrongReasons.length,5);assert(q.answer>=0&&q.answer<5);assert(q.cognitiveLevel&&q.textbookAnchors.length);for(let i=0;i<5;i++)if(i!==q.answer)assert(q.wrongReasons[i].length>10);}
for(const q of kb.quizzes){const v=kb.variants.find(v=>v.parentQuizId===q.id);assert(v&&v.stem!==q.stem&&v.topicId===q.topicId);}
for(const p of Object.values(kb.precomputedExplain)){assert.equal(p.steps.length,3);assert.equal(p.steps[0].options.length,2);assert.equal(p.mode,'preset');}
for(let n=0;n<32;n++)for(const ig of ['IgM','IgG'])for(const dna of ['unknown','positive','negative']){
  const state=Object.fromEntries(['s','a','e','b','c'].map((k,i)=>[k,!!(n&(1<<i))]));Object.assign(state,{ig,dna});
  const r=interpret(kb,state);assert(r.conclusion&&r.riskText&&ids.has(r.topicId));
  assert(['high','medium','low'].includes(r.risk));
  if(!state.c)assert.equal(r.id,interpret(kb,{...state,ig:ig==='IgM'?'IgG':'IgM'}).id);
  if(!state.s&&dna==='positive')assert.equal(r.id,'occult');
  if(r.id==='occult')assert(!state.s&&dna==='positive');
  const steps=makeSteps(kb.topics.find(t=>t.id===r.topicId),r,state);assert.equal(steps.steps.length,3);
}
for(const c of kb.combinations){const st=Object.fromEntries(['s','a','e','b','c'].map((k,i)=>[k,c.bits[i]==='1']));const r=interpret(kb,{...st,ig:c.ig,dna:c.dna||'unknown'});assert.equal(r.id,c.id);}
const api=JSON.parse(await readFile(new URL('../openapi-skill.json',import.meta.url),'utf8'));assert.equal(api.openapi,'3.0.3');assert.equal(api.servers[0].url,'https://study3.zheoi.com');
for(const p of ['/api/health','/api/sandbox-explain','/api/generate-quiz','/api/diagnose-error'])assert(api.paths[p]);
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');assert(!/人工智能|大模型|智能体|赋能|智能助手|多模态|开启智慧学习之旅|\bAI\b|robot/i.test(html));
assert(html.includes('x-text="cell"'));assert(!html.includes('x-html'));
assert(!/manual\.(html|css|js)|项目说明书|参赛说明书|打印报告/.test(html));
assert(!/待核验|待持书核验|暂未核实页码/.test(html+JSON.stringify(kb)));assert(html.includes('/vendor/daisyui.min.css'));assert(!html.includes('src="https://cdn'));
if(!process.argv.includes('--code-only')){const manual=await readFile(new URL('../docs/manual/index.html',import.meta.url),'utf8');assert.equal((manual.match(/class="report-chapter"/g)||[]).length,8);assert(manual.includes('report-feedback-table'));assert(manual.includes('desktop.jpg'));}
console.log('PASS: 5 topics, dual anchors, 12 presets, 20 independent questions, 6 prepared PBL paths, 192 states, OpenAPI, local assets'+(process.argv.includes('--code-only')?' (code package)':', 8-chapter manual'));
