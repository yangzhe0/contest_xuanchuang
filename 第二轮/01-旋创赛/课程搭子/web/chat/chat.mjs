const $=selector=>document.querySelector(selector);
let ready=false,busy=false;
const names={read_material:'正在读取本节材料与来源定位…',open_learning_tool:'正在选择这一步需要的讲解页…',prepare_practice:'正在准备本次专属练习…',collect_practice:'正在读取实际交卷…',set_next_step:'正在整理接下来要继续的问题…',check_material:'正在核对这段解释与本节依据…'};
function inline(parent,text){
  const regex=/\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;let start=0;
  for(const match of text.matchAll(regex)){
    parent.append(document.createTextNode(text.slice(start,match.index)));
    const el=document.createElement(match[1]?'strong':match[2]?'code':'a');if(match[1])inline(el,match[1]);else el.textContent=match[2]??match[3];
    if(match[4]){el.href=match[4];el.target='_blank';el.rel='noopener';}parent.append(el);start=match.index+match[0].length;
  }
  parent.append(document.createTextNode(text.slice(start)));
}
function richText(parent,text){
  let list;
  for(const line of text.split('\n')){
    if(!line.trim()){list=null;continue;}
    if(/^\s*-{3,}\s*$/.test(line)){list=null;parent.append(document.createElement('hr'));continue;}
    const numbered=/^\s*\d+[.)、]\s+/.test(line),bullet=/^\s*[-*]\s+/.test(line);
    if(numbered||bullet){const tag=numbered?'OL':'UL';if(!list||list.tagName!==tag){list=document.createElement(tag);parent.append(list);}const li=document.createElement('li');inline(li,line.replace(/^\s*(?:\d+[.)、]|[-*])\s+/,''));list.append(li);}
    else{list=null;const heading=/^#{1,4}\s+/.test(line);const p=document.createElement(heading?'h3':'p');inline(p,line.replace(/^#{1,4}\s+/,''));parent.append(p);}
  }
}
function addMessage(role,text,actions=[]){
  const article=document.createElement('article');article.className='message '+role;const speaker=document.createElement('div');speaker.className='speaker';speaker.textContent=role==='user'?'你':'学习搭子';const body=document.createElement('div');body.className='body';
  if(role==='user')body.textContent=text;else richText(body,text);article.append(speaker,body);
  if(actions.length){const group=document.createElement('div');group.className='tool-actions';for(const action of actions){
    let url;try{url=new URL(action.url);if(!['http:','https:'].includes(url.protocol))continue;}catch{continue;}
    const a=document.createElement('a');a.href=url.href;a.target='_blank';a.rel='noopener';a.className='tool-action';const label=document.createElement('div');label.textContent=action.label;const note=document.createElement('span');note.textContent=action.purpose??'';label.append(note);a.append(label);group.append(a);
  }article.append(group);}
  $('#messages').append(article);$('#welcome').hidden=true;return article;
}
function scroll(){requestAnimationFrame(()=>{$('#chat-scroll').scrollTop=$('#chat-scroll').scrollHeight;});}
function lock(value){busy=value;$('#message').disabled=!ready||value;$('#send').disabled=!ready||value;$('#continue').disabled=value;document.querySelectorAll('[data-prompt]').forEach(b=>b.disabled=value);$('#pending').hidden=!value;}
function showError(text){$('#error').textContent=text;$('#error').hidden=false;}
function nextStep(next){$('#next-step').textContent=next??'';$('#carry').hidden=!next;}
async function submit(){
  if(!ready||busy)return;const message=$('#message').value.trim();if(!message)return;
  $('#error').hidden=true;const userNode=addMessage('user',message);$('#message').value='';nextStep('');$('#pending-label').textContent='正在阅读材料、组织回答…';lock(true);scroll();let replied=false;
  try{
    const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
    if(!response.ok)throw Error(response.status===409?'上一条还在处理，请稍候。':'本机服务没有接受这条消息，请检查服务是否仍在运行。');
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
    const event=data=>{
      if(data.type==='tool')$('#pending-label').textContent=names[data.name]??'正在处理本次学习…';
      if(data.type==='error')throw Error(data.message);
      if(data.type==='reply'){addMessage('assistant',data.content,data.actions??[]);replied=true;nextStep(data.next);$('#record-status').textContent=data.saved?'本轮对话与下一步已保存在本机':'本轮未能保存，请保留当前对话';}
    };
    while(true){const {done,value}=await reader.read();buffer+=decoder.decode(value??new Uint8Array(),{stream:!done});let index;while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);if(line.trim())event(JSON.parse(line));}if(done)break;}
    if(buffer.trim())event(JSON.parse(buffer));if(!replied)throw Error('连接结束，但还没有完整回答；你的问题已保留，可重试。');
  }catch(e){showError(e.message);if(!replied){userNode.remove();$('#message').value=message;$('#welcome').hidden=$('#messages').children.length>0;}}
  finally{lock(false);scroll();$('#message').focus();}
}
$('#composer').addEventListener('submit',event=>{event.preventDefault();submit();});
$('#message').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();submit();}});
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('#message').value=b.dataset.prompt;$('#message').focus();}));
$('#continue').addEventListener('click',()=>{$('#message').value='继续，接着刚才还没弄明白的地方讲。';submit();});
try{
  const r=await fetch('/api/status');if(!r.ok)throw Error('本页需要本机模型服务。请在项目目录运行npm run demo:web，再打开终端显示的地址。');const data=await r.json();
  if(!data.connected)throw Error('本机搭子尚未配置。');
  $('#connection').textContent='学习搭子已连接';$('#status-dot').classList.add('ready');
  for(const turn of data.turns??[]){addMessage('user',turn.user);addMessage('assistant',turn.reply,turn.actions??[]);}
  if(data.turns?.length)nextStep(data.next);ready=true;lock(false);if(data.turns?.length)scroll();
}catch(e){$('#connection').textContent='本机搭子未连接';showError(e.message);}
