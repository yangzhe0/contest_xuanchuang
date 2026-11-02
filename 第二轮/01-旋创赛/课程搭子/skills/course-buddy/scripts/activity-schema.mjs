const text=(x,name,max=12000)=>{if(typeof x!=='string'||!x.trim()||x.length>max)throw Error(name+'需要有效文本');return x;};
const safe=x=>typeof x==='string'&&/^[-a-zA-Z0-9_]{1,80}$/.test(x);
export function validateDefinition(a){
 if(a?.schemaVersion!==2||!safe(a.topicId))throw Error('活动需要schemaVersion=2和有效topicId');
 text(a.title,'标题',500);text(a.goal,'目标');text(a.instructions,'操作说明');
 if(!Array.isArray(a.questions)||!a.questions.length||a.questions.length>20)throw Error('活动需要1至20个问题');
 const used=new Set();for(const q of a.questions){if(!safe(q.id)||used.has(q.id))throw Error('问题id无效或重复');used.add(q.id);text(q.prompt,'题干');if(!['single','text','number'].includes(q.type))throw Error('支持single、text、number问题');
  if(q.type==='single'){if(!Array.isArray(q.choices)||q.choices.length<2)throw Error('选择题需要至少两个选项');const ids=new Set();for(const c of q.choices){if(!safe(c.id)||ids.has(c.id))throw Error('选项id无效或重复');ids.add(c.id);text(c.text,'选项');}if(q.reference&&!ids.has(q.reference.answer))throw Error('答案不在选项中');}
  if(q.type==='number'&&q.reference){if(!Number.isFinite(q.reference.answer)||!Number.isFinite(q.reference.tolerance??0)||(q.reference.tolerance??0)<0)throw Error('数值答案与容差无效');}
  if(q.type==='text'&&q.reference)throw Error('开放解释只使用rubric，不设置机器标准答案');
 }
 if(!a.rubric||!Array.isArray(a.rubric.criteria)||!a.rubric.criteria.length)throw Error('需要Agent判读用rubric.criteria');
 for(const criterion of a.rubric.criteria)text(criterion,'判读依据');
 if(a.stimulus){const s=a.stimulus;if(s.text!==undefined)text(s.text,'观察材料');
  if(s.table){const t=s.table;if(!Array.isArray(t.columns)||t.columns.length<2||t.columns.length>8||!Array.isArray(t.rows)||!t.rows.length||t.rows.length>40)throw Error('表格规模无效');for(const c of t.columns)text(c,'表头',200);for(const row of t.rows){if(!Array.isArray(row)||row.length!==t.columns.length||row.some(v=>!['string','number'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v)))throw Error('表格行或数值无效');}}
  if(s.chart){const c=s.chart;if(!['bars','line'].includes(c.kind)||!Array.isArray(c.values)||c.values.length<2||c.values.length>40)throw Error('图表需要bars/line及2至40组数据');text(c.unit,'图表单位',100);for(const v of c.values){text(v.label,'数据标签',100);if(!Number.isFinite(v.value))throw Error('图表数值无效');}}
  if(s.media){if(!Array.isArray(s.media)||s.media.length>8)throw Error('媒体应为数组');for(const m of s.media){for(const key of ['url','sourceUrl']){const u=new URL(m[key]);if(!['https:','http:'].includes(u.protocol))throw Error('媒体与原始出处需HTTP(S)地址');}for(const key of ['alt','caption','credit','license'])text(m[key],key,3000);}}
 }
 return a;
}
export function publicDefinition(a){
 return {schemaVersion:2,id:a.id,title:a.title,goal:a.goal,instructions:a.instructions,stimulus:a.stimulus??null,sources:a.sources??[],questions:a.questions.map(q=>({id:q.id,prompt:q.prompt,type:q.type,choices:q.choices??null,requireReason:q.requireReason===true,unit:q.unit??''}))};
}
export function normalizeResponse(a,payload,complete=false){
 if(!payload||typeof payload.responses!=='object'||Array.isArray(payload.responses))throw Error('作答格式无效');
 const known=new Set(a.questions.map(q=>q.id));if(Object.keys(payload.responses).some(key=>!known.has(key)))throw Error('包含不属于本次活动的作答');
 const responses={};for(const q of a.questions){const r=payload.responses[q.id]??{};let answer=r.answer??'';if(q.type==='number'&&answer!==''){if(typeof answer!=='number'||!Number.isFinite(answer))throw Error('数值题需要有限数值');}else if(typeof answer!=='string'||answer.length>20000)throw Error('回答类型或长度无效');
  if(q.type==='single'&&answer!==''&&!q.choices.some(c=>c.id===answer))throw Error('选项不属于本题');
  if(typeof(r.reason??'')!=='string'||(r.reason??'').length>20000)throw Error('理由长度无效');
  if(complete&&(answer===''||q.requireReason&&!r.reason?.trim()))throw Error('请完成问题并写下理由后交卷');
  responses[q.id]={answer,reason:r.reason??''};
 }
 const observations=payload.observations??{};if(typeof observations!=='object'||Array.isArray(observations)||JSON.stringify(observations).length>50000)throw Error('观察记录格式或长度无效');
 return {responses,observations:structuredClone(observations)};
}
export function objectiveCheck(a,result){return a.questions.filter(q=>q.reference&&q.type!=='text').map(q=>({questionId:q.id,answer:result.responses[q.id].answer,correct:q.type==='number'?Math.abs(result.responses[q.id].answer-q.reference.answer)<=(q.reference.tolerance??0):result.responses[q.id].answer===q.reference.answer,reference:q.reference,scope:'只核对客观答案，理由由Agent判读'}));}
