import {renderStimulus,esc} from './render.mjs';
const $=s=>document.querySelector(s),token=new URLSearchParams(location.search).get('token');
let activity,revision=0,observations={},submitted=false,queue=Promise.resolve(),saveTimer;
const local=Boolean(token)&&['localhost','127.0.0.1'].includes(location.hostname);
function report(message,isError=false){$('#save-status').textContent=message;$('#save-status').style.color=isError?'#8e3428':'';}
function fail(error){$('#error').textContent=error.message??String(error);$('#error').hidden=false;}
function payload(){const responses={};for(const q of activity.questions){const field=$('#q-'+q.id),answer=q.type==='single'?document.querySelector(`input[name="q-${q.id}"]:checked`)?.value??'':q.type==='number'?(field.value===''?'':Number(field.value)):field.value;responses[q.id]={answer,reason:$('#reason-'+q.id)?.value??''};}return {schemaVersion:2,id:activity.id,responses,observations,expectedRevision:revision};}
function restore(result){if(!result)return;revision=result.revision??0;for(const q of activity.questions){const response=result.responses?.[q.id];if(!response)continue;if(q.type==='single'){const field=[...document.querySelectorAll(`input[name="q-${q.id}"]`)].find(x=>x.value===response.answer);if(field)field.checked=true;}else $('#q-'+q.id).value=response.answer??'';if($('#reason-'+q.id))$('#reason-'+q.id).value=response.reason??'';}
 if(result.status==='submitted')complete(local);
}
function downloadResult(){const data=payload(),result={schemaVersion:2,id:activity.id,status:'submitted',responses:data.responses,observations:data.observations,submittedAt:new Date().toISOString()};const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='作答-'+activity.id+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function complete(saved){submitted=true;document.querySelectorAll('#answers input,#answers textarea,#answers button,#stimulus button,#stimulus input').forEach(x=>x.disabled=true);$('#completion').hidden=false;$('#completion h2').textContent=saved?'作答已保存，回去聊聊吧':'还差一步：把作答文件交给搭子';$('#download-result').hidden=saved;$('#submit').textContent=saved?'已交卷':'作答文件已生成';$('#return-instruction').textContent=saved?'切回学习搭子的对话，告诉它“做完了，帮我看看理由”。你的选择和文字都已保存，不用重新抄写。':'把刚下载的作答文件发回学习搭子的对话，再说“做完了，帮我看看理由”。不用打开或编辑文件，搭子收到后才能看到你的回答。';report(saved?'你的回答已保存。':'请确认下载完成；没有找到文件时，可以再次下载。');if(saved&&window.opener)setTimeout(()=>window.close(),250);}
function load(a,result){
 if(a?.schemaVersion!==2||!/^[-a-zA-Z0-9_]{1,80}$/.test(a.id)||!Array.isArray(a.questions)||a.questions.some(q=>!/^[-a-zA-Z0-9_]{1,80}$/.test(q.id)||!['single','number','text'].includes(q.type)))throw Error('这份文件不能作为练习打开，请让搭子重新提供练习文件。');
 if(a.rubric||a.questions.some(q=>q.reference))throw Error('这份文件含教师用答案，请让搭子重新给你一份练习文件。');
 activity=a;$('#error').hidden=true;$('#loader').hidden=true;$('#activity-view').hidden=false;$('#title').textContent=a.title;document.title=a.title+' · 学习搭子';$('#goal').textContent=a.goal;$('#instructions').textContent=a.instructions;
 $('#mode-label').textContent=local?'草稿可在原链接继续':'草稿保留在当前标签页';
 $('#questions').innerHTML=a.questions.map((q,i)=>`<fieldset class="question"><legend>${i+1}. ${esc(q.prompt)}</legend>${q.type==='single'?`<div class="choices">${q.choices.map(c=>`<label class="choice"><input type="radio" name="q-${q.id}" value="${esc(c.id)}"><span>${esc(c.text)}</span></label>`).join('')}</div>`:q.type==='number'?`<input id="q-${q.id}" aria-label="${esc(q.prompt)}" type="number" step="any"><span class="unit">${esc(q.unit??'')}</span>`:`<textarea id="q-${q.id}" aria-label="${esc(q.prompt)}" placeholder="写下你的回答"></textarea>`}${q.requireReason?`<label class="reason" for="reason-${q.id}">你为什么这样判断？</label><textarea id="reason-${q.id}" aria-label="第${i+1}题的理由" placeholder="保留你的想法，暂时不确定也可以说明"></textarea>`:''}</fieldset>`).join('');
 if(!local&&!result){try{result=JSON.parse(sessionStorage.getItem('course-buddy:'+a.id)??'null');}catch{}}
 observations=renderStimulus($('#stimulus'),a.stimulus,()=>schedule(),result?.observations??{});
 $('#sources').replaceChildren();for(const source of a.sources??[]){const p=document.createElement('p');p.textContent=source.label+' · '+source.locator;if(source.url&&/^https?:\/\//.test(source.url)){const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener';link.textContent=' 打开原始来源';p.append(link);}$('#sources').append(p);}
 restore(result);if(!submitted)report(result&&Object.values(result.responses??{}).some(r=>r.answer!==''&&r.answer!==undefined||r.reason)?'已恢复本次草稿。':'填写后会暂存，完成后再交卷。');
}
async function send(submit){
 if(!activity||submitted)return;const data=payload();
 if(submit)for(const q of activity.questions){const r=data.responses[q.id];if(r.answer===''||q.requireReason&&!r.reason.trim())throw Error('请完成问题并写下理由后交卷。');}
 if(local){const response=await fetch('/api/'+(submit?'submit':'draft')+'?token='+token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error??'保存失败；当前输入仍保留在页面');revision=result.revision;if(submit)complete(true);else report('草稿已暂存。');}
 else{sessionStorage.setItem('course-buddy:'+activity.id,JSON.stringify({...data,status:submit?'submitted':'draft'}));if(submit){downloadResult();complete(false);}else report('草稿保留在当前标签页会话中。');}
}
function persist(submit=false){queue=queue.catch(()=>{}).then(()=>send(submit));queue.catch(e=>report(e.message,true));return queue;}
function schedule(){if(submitted||!activity)return;report('正在编辑…');clearTimeout(saveTimer);saveTimer=setTimeout(()=>persist(),700);}
$('#answers').addEventListener('input',schedule);$('#answers').addEventListener('submit',event=>{event.preventDefault();clearTimeout(saveTimer);persist(true);});$('#save').addEventListener('click',()=>{clearTimeout(saveTimer);persist();});$('#close-page').addEventListener('click',()=>{window.close();$('#return-instruction').textContent+=' 如果页面没有关闭，直接切回搭子的对话即可。';});
$('#activity-file').addEventListener('change',async event=>{try{const file=event.target.files[0];if(!file)return;if(file.size>2*1024*1024)throw Error('练习文件太大，请让搭子拆成几次练习。');let a;try{a=JSON.parse(await file.text());}catch{throw Error('这份文件没有读出来。请确认选择的是搭子给你的练习文件，或请它重新提供。');}load(a);}catch(e){fail(e);}});
$('#download-result').addEventListener('click',downloadResult);
try{if(local){const response=await fetch('/api/activity?token='+token);const result=await response.json();if(!response.ok)throw Error(result.error??'无法读取本次活动');load(result.activity,result.response);}else{const example=new URLSearchParams(location.search).get('example');if(example&&/^[-a-zA-Z0-9_]+$/.test(example)){const response=await fetch('/examples/'+example+'.json');if(!response.ok)throw Error('示例尚未提供');load(await response.json());}}}catch(e){fail(e);}
