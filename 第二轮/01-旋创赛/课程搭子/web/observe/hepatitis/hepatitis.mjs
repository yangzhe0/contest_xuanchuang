const $ = selector => document.querySelector(selector);
const STORAGE = 'course-buddy:hepatitis-observation:v1';
const markers = {
  antigen: {focus:'surface',category:'病毒成分 / 抗原',question:'检测的是表面抗原。',explanation:'HBsAg 是乙肝病毒表面的蛋白成分。确认的阳性结果通常支持当前感染，但还要结合近期接种等特殊情况；仅凭它不能判断肝损伤有多重。',caution:'HBsAg 与抗-HBs，差了一个“抗”，检测对象就不同。'},
  surface: {focus:'surface',category:'机体应答 / 针对表面的抗体',question:'有表面抗体，来自哪段经历？',explanation:'抗-HBs 针对表面抗原。它既可以在自然感染恢复后出现，也可以在成功接种乙肝疫苗后出现。要区分这两种来源，还要看其他结果和题目条件。',caution:'图上突出的是它所针对的表面抗原；抗体由机体产生，不长在病毒表面。'},
  core: {focus:'core',category:'机体应答 / 针对核心的抗体',question:'核心抗体，补充的是感染经历。',explanation:'总抗-HBc 包括 IgM 与 IgG，通常提示既往或当前的自然感染。仅靠疫苗获得的免疫不会产生它。但它不能单独说明感染发生在什么时候。',caution:'这里测的是针对核心的抗体。抗-HBc 阳性不等于“另一种保护性抗体”，也不能单凭它判断病毒复制水平。'}
};
const cases = {
  pair: {kicker:'甲 vs 乙 / 找到不同的一行',title:'同样有抗-HBs，经历一样吗？',context:'成人教学情境，排除近期被动输入抗体等特殊因素。甲有全程接种记录，题设给定其接种后抗体应答达到保护性水平。',headers:['指标','甲','乙'],rows:[['HBsAg',false,false],['抗-HBs',true,true],['总抗-HBc',false,true]],hint:'两列中只有总抗-HBc不同。先解释这项证据，再决定它意味着什么。',prompt:'结合题设，你更支持哪一种解释？',choices:[['same','都有抗体，所以都支持当前感染'],['different','甲支持接种后免疫，乙支持既往感染后恢复'],['vaccine','都有抗-HBs，所以都只能来自接种']],feedback:'甲的组合结合接种条件，支持接种后免疫；乙的组合支持既往自然感染后恢复。两人都有抗-HBs，单靠这一行不能区分来源；总抗-HBc补充了不同的证据。',follow:'再想一步：如果遮住总抗-HBc这一行，你还敢给出同样明确的解释吗？'},
  isolated: {kicker:'丙 / 认识信息的边界',title:'只有核心抗体阳性，就能确定吗？',context:'成人虚构结果。题目没有给出既往检测、接种、暴露背景或进一步检查，先不要替它补上。',headers:['指标','丙'],rows:[['HBsAg',false],['抗-HBs',false],['总抗-HBc',true]],hint:'表面抗原阴性，不等于“从未感染”；核心抗体阳性，也不提供唯一结论。',prompt:'现有三项结果，可以支持哪种说法？',choices:[['never','肯定从未感染'],['uncertain','存在多种可能，暂时不能唯一确定'],['acute','肯定正在急性感染']],feedback:'这是孤立性核心抗体阳性。可见于既往感染后抗-HBs消退、隐匿感染或假阳性等情况。现有信息不能唯一确定，需结合相关背景、复核或其他检查。',follow:'再想一步：你能说出一种具体可能，以及还缺哪一类信息吗？'},
  current: {kicker:'丁 / 区分三个不同的问题',title:'当前感染，等于慢性且严重吗？',context:'虚构教学结果已确认。题目排除近期接种后一过性阳性等特殊情况，未给时间经过、IgM抗-HBc或肝功能资料。',headers:['指标','丁'],rows:[['HBsAg',true],['抗-HBs',false],['总抗-HBc',true]],hint:'当前是否感染、持续了多久、肝损伤有多重，是三个不同的问题。',prompt:'哪一项结论有现有证据支持？',choices:[['severe','肯定慢性，且肝损伤很重'],['current','支持当前感染，急慢性与严重程度还需其他证据'],['antibody','有核心抗体，所以已经恢复']],feedback:'在题目给定前提下，这组结果支持当前感染。但三项本身不足以区分急慢性，也不能判定肝损伤严重程度。时间经过、IgM抗-HBc与肝功能等分别补充不同信息。',follow:'再想一步：你会怎样用一句话纠正“表面抗原阳性就一定很严重”？'}
};
let storageOK = true;
let state = {marker:'antigen',caseId:'pair',drafts:{},attempts:{},question:'',visited:[]};
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null');
  if (saved?.version === 1 && typeof saved.state === 'object' && saved.state !== null) {
    state.marker = Object.hasOwn(markers,saved.state.marker) ? saved.state.marker : 'antigen';
    state.caseId = Object.hasOwn(cases,saved.state.caseId) ? saved.state.caseId : 'pair';
    for (const key of Object.keys(cases)) {
      const d = saved.state.drafts?.[key];
      if (d && typeof d.answer === 'string' && typeof d.reason === 'string' && cases[key].choices.some(c=>c[0]===d.answer || d.answer==='')) state.drafts[key] = {answer:d.answer,reason:d.reason.slice(0,6000)};
      const a = saved.state.attempts?.[key];
      if (a && typeof a.answer === 'string' && cases[key].choices.some(c=>c[0]===a.answer) && typeof a.reason === 'string' && a.reason.trim() && typeof a.savedAt === 'string') state.attempts[key] = {answer:a.answer,reason:a.reason.slice(0,6000),savedAt:a.savedAt};
    }
    state.question = typeof saved.state.question === 'string' ? saved.state.question.slice(0,6000) : '';
    state.visited = Array.isArray(saved.state.visited) ? saved.state.visited.filter(x=>typeof x==='string').slice(-60) : [];
  }
} catch { storageOK = false; }
function save() {
  try { localStorage.setItem(STORAGE,JSON.stringify({version:1,state}));storageOK=true; }
  catch { storageOK=false; }
  $('#save-status').textContent = storageOK ? '已保存在当前浏览器。下载或复制后，交回搭子继续讨论。' : '浏览器暂存不可用。当前输入仍在页面，请下载或复制保存。';
}
function setMarker(id) {
  state.marker=id;
  document.querySelectorAll('[data-marker]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.marker===id)));
  const m=markers[id]; $('.virus-panel').dataset.focus=m.focus;
  $('#marker-category').textContent=m.category;$('#marker-question').textContent=m.question;
  $('#marker-explanation').textContent=m.explanation;$('#marker-caution').textContent=m.caution;
}
function textCell(tag,text) {const el=document.createElement(tag);el.textContent=text;return el;}
function readDraft() {
  if (state.attempts[state.caseId]) return;
  state.drafts[state.caseId]={answer:$('#case-choices input:checked')?.value??'',reason:$('#reason').value};
}
function showCase(id) {
  state.caseId=id;
  document.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===id)));
  const c=cases[id];
  for (const [selector,text] of [['#case-kicker',c.kicker],['#case-title',c.title],['#case-context',c.context],['#case-observe',c.hint],['#case-prompt',c.prompt]]) $(selector).textContent=text;
  const table=$('#result-table');table.replaceChildren();
  const caption=textCell('caption','虚构教学结果；阳性用加号表示，阴性用减号表示。');caption.style.cssText='font-size:10px;color:var(--muted);text-align:left;caption-side:bottom;padding-top:10px';table.append(caption);
  const head=document.createElement('thead'),headRow=document.createElement('tr');
  for(const h of c.headers){const th=textCell('th',h);th.scope='col';headRow.append(th);}head.append(headRow);table.append(head);
  const body=document.createElement('tbody');
  for(const [label,...values] of c.rows){const tr=document.createElement('tr');if(id==='pair'&&label==='总抗-HBc')tr.className='different';const th=textCell('th',label);th.scope='row';tr.append(th);for(const value of values){const td=document.createElement('td'),symbol=textCell('span',value?'+':'−'),word=textCell('span',value?'阳性':'阴性');symbol.className=value?'plus':'minus';symbol.setAttribute('aria-hidden','true');word.className='result-word';td.append(symbol,word);tr.append(td);}body.append(tr);}table.append(body);
  const attempt=state.attempts[id],draft=attempt??state.drafts[id]??{answer:'',reason:''};
  $('#case-choices').replaceChildren();
  for(const [value,text] of c.choices){const label=document.createElement('label');label.className='choice';const input=document.createElement('input');input.type='radio';input.name='prediction';input.value=value;input.checked=draft.answer===value;input.disabled=Boolean(attempt);label.append(input,textCell('span',text));$('#case-choices').append(label);}
  $('#reason').value=draft.reason;$('#reason').disabled=Boolean(attempt);$('#reveal').disabled=Boolean(attempt);
  $('#reveal').textContent=attempt?'已保留这次判断':'保存判断，看解释 ↗';
  $('#case-explanation').hidden=!attempt;$('#feedback-text').textContent=c.feedback;$('#follow-up').textContent=c.follow;
  $('#form-message').textContent=attempt?'保留的是查看解释前的原始理由；新的想法可以写在下方。':'';
}
function observation() {
  return {kind:'course-buddy-observation',schemaVersion:1,topic:'hbv-serology',contentVersion:'2026-11-01',exportedAt:new Date().toISOString(),fictionalTeachingCases:true,marker:state.marker,caseId:state.caseId,visited:[...state.visited],attempts:structuredClone(state.attempts),drafts:structuredClone(state.drafts),unresolved:state.question,scope:'原始判断、理由与查看过的预写解释；不是正式交卷，不自动判定掌握',sources:['https://aike.smu.edu.cn/course/view.php?id=2696&section=4','https://www.cdc.gov/mmwr/volumes/72/rr/rr7201a1.htm']};
}
document.querySelectorAll('[data-marker]').forEach(b=>b.addEventListener('click',()=>{setMarker(b.dataset.marker);state.visited.push('marker:'+state.marker);state.visited=state.visited.slice(-60);save();}));
document.querySelectorAll('[data-case]').forEach(b=>b.addEventListener('click',()=>{readDraft();showCase(b.dataset.case);state.visited.push('case:'+state.caseId);state.visited=state.visited.slice(-60);save();}));
$('#prediction').addEventListener('input',()=>{readDraft();save();});
$('#prediction').addEventListener('submit',event=>{
  event.preventDefault();if(state.attempts[state.caseId])return;readDraft();const d=state.drafts[state.caseId];
  if(!d.answer||!d.reason.trim()){$('#form-message').textContent='先选一个判断，再写下支持它的证据。';return;}
  state.attempts[state.caseId]={...d,savedAt:new Date().toISOString()};showCase(state.caseId);save();
});
$('#question').value=state.question;
$('#question').addEventListener('input',()=>{state.question=$('#question').value;save();});
$('#download').addEventListener('click',()=>{
  readDraft();const url=URL.createObjectURL(new Blob([JSON.stringify(observation(),null,2)+'\n'],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='乙肝血清学-观察记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  $('#save-status').textContent='已生成观察文件，请确认下载完成后把它交回搭子。';
});
$('#copy').addEventListener('click',async()=>{
  readDraft();const lines=['我在学习乙肝血清学。以下是我在虚构教学情境中的原始判断，请帮我看看理由，不要只给分数。'];
  for(const [id,c] of Object.entries(cases)){const a=state.attempts[id]??state.drafts[id];if(a&&(a.answer||a.reason)){lines.push('\n'+c.title,'我的判断：'+(c.choices.find(x=>x[0]===a.answer)?.[1]??'尚未选择'),'我的理由：'+a.reason,'是否已查看预写解释：'+(state.attempts[id]?'是':'否'));}}
  lines.push('\n还没想明白：'+(state.question||'暂未填写'));
  try{await navigator.clipboard.writeText(lines.join('\n'));$('#save-status').textContent='已复制，切回搭子对话粘贴即可。';}
  catch{$('#save-status').textContent='复制不可用，请下载观察记录后交回搭子。';}
});
setMarker(state.marker);showCase(state.caseId);
if(!storageOK)$('#save-status').textContent='浏览器暂存不可用，请用下载或复制保留本次记录。';
