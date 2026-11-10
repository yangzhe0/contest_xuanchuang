const {default:Alpine}=await import('/vendor/alpine.esm.js?v=5b70c5654226').catch(()=>import('https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/module.esm.js'));
import {interpret,makeSteps,makeTopicSteps} from './serology.js?v=aeb51e8d46d1';
let radar=null,iconTimer=null,toastTimer=null,pulseTimer=null,flashTimer=null;
let taskTimer=null,mermaidPromise=null,treeRevision=0;
const STORAGE='serology-course-progress-v1';
function icons(){clearTimeout(iconTimer);iconTimer=setTimeout(()=>window.lucide?.createIcons(),30);}
function readProgress(){try{const p=JSON.parse(localStorage.getItem(STORAGE)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{};}catch{return {};}}
const emptyTopic={id:'window',title:'核心窗口期与隐匿性感染机制',eyebrow:'03 / WINDOW PERIOD',columns:[],rows:[],sourceIds:[]};
if(!window.mermaid)window.mermaid={initialize(){},async render(id,graph){const active=(/style\s+(\w+)\s+fill:/.exec(graph)||[])[1]||'window';const nodes=[['root','病毒性肝炎',130,8,0],['types','病原与传播',8,64,1],['markers','五项动态',130,64,1],['failure','肝衰竭分期',252,64,1],['window','窗口与隐匿',130,120,1],['nursing','脑病与护理',252,120,1]];return {svg:`<svg id="${id}" viewBox="0 0 360 156" xmlns="http://www.w3.org/2000/svg" style="max-width:100%;height:auto;font-family:'Microsoft YaHei',sans-serif"><defs><marker id="${id}-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker></defs><g fill="none" stroke="#64748b" stroke-width="1.4" marker-end="url(#${id}-a)"><path d="M180,36 C180,50 58,50 58,62"/><path d="M180,36 L180,62"/><path d="M180,36 C180,50 302,50 302,62"/><path d="M180,92 L180,118"/><path d="M302,92 L302,118"/></g>${nodes.map(([k,label,x,y,click])=>{const cur=k===active;return `<g${click?` style="cursor:pointer" onclick="window.selectCourseNode&&window.selectCourseNode('${k}')"`:''}><title>${click?'查看考点':label}</title><rect x="${x}" y="${y}" width="100" height="28" rx="6" fill="${cur?'#d9eee4':'#f0fdfa'}" stroke="#0d9488" stroke-width="${cur?2:1.2}"/><text x="${x+50}" y="${y+18}" text-anchor="middle" fill="#134e4a" font-size="12.5" font-weight="${cur?'700':'600'}">${label}</text></g>`;}).join('')}</svg>`};}};
Alpine.data('workbench',()=>({
  kb:{topics:[],combinations:[],quizzes:[],markers:[],sources:[],textbooks:[],misconceptions:[],precomputedExplain:{},variants:[]},
  selectedTopic:'window',sourceTopic:'window',contextRevision:0,flashTopic:'',mapOpen:true,sourcesOpen:false,serviceLabel:'课程资料载入中',fatal:'',toast:'',
  state:{s:false,a:false,e:false,b:false,c:true,ig:'IgM',dna:'unknown'},activePreset:'window',sandboxPulse:false,
  pbl:{title:'留住窗口期的时间线索',steps:[]},pblVersion:0,pblTopic:'window',revealed:0,openStep:0,reasonChoice:null,pblMode:'local',pblNotice:'',question:'',
  busy:{explain:false,quiz:false,diagnosis:false,variant:false},progress:readProgress(),chartUnavailable:false,
  quiz:{options:[],stem:'',id:'',type:'A2'},seedIndex:0,selectedAnswer:null,answered:false,quizNotice:'',diagnosisNotice:'',diagnosis:{tag:'',thinking:'',explanation:'',anchorTopicId:'window'},quizRevision:0,diagnosisJob:0,
  pendingTasks:{},taskSequence:0,now:Date.now(),demoOpen:false,demoStep:0,correctionsOpen:false,
  demoSteps:['考点锚定','沙盘拨动窗口期','三步启发推演','病例自测与错因回溯','变式巩固闭环'],
  feedbackOpen:false,feedbackSending:false,feedbackReceipt:'',feedbackError:'',
  feedbackForm:{major:'',grade:'',alias:'',modules:[],rating:5,comments:'',suggestions:'',consent:false},
  feedbackModules:['考点与双锚点','血清学沙盘','三步推演','病例自测','错因与变式','路演导览'],
  async init(){
    try{
      if(window.__KB__){this.kb=window.__KB__;}else{const r=await fetch('/api/knowledge');if(!r.ok)throw Error();this.kb=await r.json();}
      this.progress=Object.fromEntries(this.kb.topics.map(t=>{const p=this.progress[t.id];return [t.id,{attempts:Number.isInteger(p?.attempts)&&p.attempts>=0?p.attempts:0,correct:Number.isInteger(p?.correct)&&p.correct>=0&&p.correct<=p.attempts?p.correct:0}];}));
      this.pbl=this.kb.precomputedExplain.window;this.pblMode='preset';this.quiz=this.kb.quizzes[0];
      taskTimer=setInterval(()=>{this.now=Date.now();},1000);
      await this.$nextTick();icons();this.drawRadar();document.getElementById('boot-status')?.remove();if(this.mapOpen)this.drawTree();
      this.serviceLabel='课程资料已就绪';
      fetch('/api/health').then(r=>r.json()).then(h=>{this.serviceLabel=h.modelConfigured?'在线带教可用':'本地课程模式';}).catch(()=>{});
      this.$watch('revealed',()=>icons());this.$watch('sourcesOpen',()=>icons());
    }catch{this.fatal='课程资料暂未加载成功，请刷新页面重试。';document.getElementById('boot-status').textContent=this.fatal;}
  },
  get topic(){return this.kb.topics.find(t=>t.id===this.sourceTopic)||emptyTopic;},
  get courseTopic(){return this.kb.topics.find(t=>t.id===this.selectedTopic)||emptyTopic;},
  get serologyVisible(){return ['markers','window'].includes(this.selectedTopic);},
  get practiceTopicName(){return this.kb.topics.find(t=>t.id===this.quiz.topicId)?.short||this.courseTopic.short;},
  get quizPosition(){const pool=this.kb.quizzes.filter(q=>q.topicId===this.quiz.topicId),index=pool.findIndex(q=>q.id===this.quiz.id);return index>=0?String(index+1).padStart(2,'0')+' / '+String(pool.length).padStart(2,'0'):this.quiz.parentQuizId?'同考点变式':'在线新题';},
  get topicSources(){return this.kb.sources.filter(s=>this.topic.sourceIds.includes(s.id));},
  get result(){return this.kb.combinations.length?interpret(this.kb,this.state):{label:'窗口期',conclusion:'',risk:'medium',riskText:'待判读',topicId:'window'};},
  get isolatedCore(){return !this.state.s&&!this.state.a&&!this.state.e&&!this.state.b&&this.state.c;},
  get waiting(){return Object.values(this.pendingTasks).sort((a,b)=>a.started-b.started)[0]||null;},
  get waitSeconds(){return this.waiting?Math.max(0,Math.floor((this.now-this.waiting.started)/1000)):0;},
  get waitStage(){if(this.waitSeconds<5)return '正在整理课程章节锚点与题干线索…';if(this.waitSeconds<12)return '等待指南范围内的结构化讲解与交叉核对…';if(this.waitSeconds<24)return '等待鉴别推理、干扰项或错因解析…';if(this.waitSeconds<40)return '内容仍在处理，可继续操作本地沙盘与标准题…';return '请求仍在处理；超过主通道时限将自动尝试备用通道。';},
  get waitProgress(){return Math.min(90,12+this.waitSeconds*2);},
  get totalAnswers(){return Object.values(this.progress).reduce((n,p)=>n+(p.attempts||0),0);},
  get totalCorrect(){return Object.values(this.progress).reduce((n,p)=>n+(p.correct||0),0);},
  score(id){const p=this.progress[id];return p?.attempts?Math.round(p.correct/p.attempts*100):0;},
  mastery(id){const p=this.progress[id];if(!p?.attempts)return{label:'未学',class:''};return p.attempts>=2&&this.score(id)>=80?{label:'已掌握',class:'teal'}:{label:'易混',class:'amber'};},
  save(){try{localStorage.setItem(STORAGE,JSON.stringify(this.progress));}catch{this.notify('浏览器未允许保存记录，本次仍可正常练习。');}this.drawRadar();},
  selectTopic(id){
    const topic=this.kb.topics.find(t=>t.id===id);if(!topic)return;
    if(this.selectedTopic===id&&this.pblTopic===id&&this.quiz.topicId===id){this.sourceTopic=id;return;}
    this.selectedTopic=this.sourceTopic=id;this.contextRevision++;
    if(this.serologyVisible){const c=this.kb.combinations.slice(0,6).find(c=>c.topicId===id);this.setReport(c);this.applyPBL(this.kb.precomputedExplain[c.id],id);}
    else this.applyPBL(makeTopicSteps(topic),id);
    this.setQuiz(this.kb.quizzes.find(q=>q.topicId===id));icons();if(this.mapOpen)this.drawTree();
  },
  locate(id){if(!this.kb.topics.some(t=>t.id===id))return;this.sourceTopic=id;this.flashTopic='';this.$nextTick(()=>{this.flashTopic=id;const card=document.getElementById('source-card');const details=card?.querySelector('.source-details');if(details)details.open=true;card?.scrollIntoView({behavior:'smooth',block:'start'});clearTimeout(flashTimer);flashTimer=setTimeout(()=>this.flashTopic='',3200);this.notify('已定位教材切片：'+this.topic.short);});},
  setReport(c){if(!c)return;['s','a','e','b','c'].forEach((k,i)=>this.state[k]=c.bits[i]==='1');this.state.ig=c.ig;this.state.dna=c.dna||'unknown';this.activePreset=c.id;this.pulseSandbox();},
  loadPreset(id){const c=this.kb.combinations.find(c=>c.id===id);if(!c)return;this.contextRevision++;this.selectedTopic=this.sourceTopic=c.topicId;this.setReport(c);this.applyPBL(this.kb.precomputedExplain[id]||{...makeSteps(this.courseTopic,this.result,this.state),mode:'course'},c.topicId);if(this.quiz.topicId!==c.topicId)this.setQuiz(this.kb.quizzes.find(q=>q.topicId===c.topicId));icons();if(this.mapOpen)this.drawTree();},
  pulseSandbox(){this.sandboxPulse=true;clearTimeout(pulseTimer);pulseTimer=setTimeout(()=>this.sandboxPulse=false,400);},
  touchSandbox(){this.contextRevision++;const r=this.result;this.selectedTopic=this.sourceTopic=r.topicId;const c=this.kb.combinations.slice(0,6).find(c=>c.bits===r.bits&&(!this.state.c||c.ig===this.state.ig)&&(c.dna||'unknown')===this.state.dna);this.activePreset=c?.id||'';this.applyPBL(c?this.kb.precomputedExplain[c.id]:{...makeSteps(this.courseTopic,r,this.state),mode:'course'},r.topicId);if(this.quiz.topicId!==r.topicId)this.setQuiz(this.kb.quizzes.find(q=>q.topicId===r.topicId));this.pulseSandbox();if(this.mapOpen)this.drawTree();},
  async post(route,payload){const id=String(++this.taskSequence);if(route!=='/api/feedback')this.pendingTasks={...this.pendingTasks,[id]:{started:Date.now(),route}};this.now=Date.now();try{let r;try{r=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(95000)});}catch{throw Error('网络请求尚未完成，请稍后重试；本地课程仍可使用。');}let data;try{data=await r.json();}catch{throw Error('服务暂忙，请稍后重试。');}if(!r.ok)throw Error(data.error||'服务暂忙，请稍后重试。');return data;}finally{const rest={...this.pendingTasks};delete rest[id];this.pendingTasks=rest;}},
  applyPBL(d,topicId){this.pbl=JSON.parse(JSON.stringify(d));this.pblMode=d.mode||'preset';this.pblTopic=topicId;this.pblNotice=d.notice||'';this.revealed=0;this.openStep=0;this.reasonChoice=null;this.pblVersion++;icons();},
  async explain(text='',forceLive=false){
    if(typeof text!=='string')text='';
    if(!text&&!forceLive){if(!this.serologyVisible){this.applyPBL(makeTopicSteps(this.courseTopic),this.selectedTopic);this.$nextTick(()=>document.getElementById('reasoning')?.scrollIntoView({behavior:'smooth',block:'start'}));return;}const c=this.kb.combinations.slice(0,6).find(c=>c.bits===this.result.bits&&(!this.state.c||c.ig===this.state.ig)&&(c.dna||'unknown')===this.state.dna);if(c){this.applyPBL(this.kb.precomputedExplain[c.id],c.topicId);this.$nextTick(()=>document.getElementById('reasoning')?.scrollIntoView({behavior:'smooth',block:'start'}));return;}}
    if(this.busy.explain)return;this.busy.explain=true;this.pblNotice='';
    let topicId=(text||!this.serologyVisible)?this.selectedTopic:this.result.topicId;
    if(text&&/窗口|隐匿|双阴|IgM|IgG/i.test(text))topicId='window';
    if(topicId!==this.selectedTopic)this.selectTopic(topicId);
    const state=JSON.parse(JSON.stringify(this.state)),revision=this.contextRevision,version=this.pblVersion,q=text;
    try{const d=await this.post('/api/sandbox-explain',{state,topicId,realtime:forceLive,...(q?{question:q}:{})});if(revision!==this.contextRevision||version!==this.pblVersion){this.notify('你已切换学习内容，本次推演未覆盖当前课程。');return;}this.applyPBL(d,topicId);if(this.question===q)this.question='';await this.$nextTick();icons();document.getElementById('reasoning')?.scrollIntoView({behavior:'smooth',block:'start'});}
    catch(e){if(revision===this.contextRevision&&version===this.pblVersion)this.pblNotice=e.message;this.notify(e.message);}finally{this.busy.explain=false;}
  },
  chooseReason(j){this.reasonChoice=j;icons();},
  setQuiz(q,notice=''){if(!q)return;this.quizRevision++;this.diagnosisJob++;this.busy.diagnosis=false;this.quiz=q;const i=this.kb.quizzes.findIndex(s=>s.id===q.id);if(i>=0)this.seedIndex=i;this.answered=false;this.selectedAnswer=null;this.diagnosis={tag:'',thinking:'',explanation:'',anchorTopicId:q.topicId};this.diagnosisNotice='';this.quizNotice=notice;icons();},
  nextSeed(topicId=this.selectedTopic){const pool=this.kb.quizzes.filter(q=>q.topicId===topicId);if(!pool.length)return;const index=pool.findIndex(q=>q.id===this.quiz.id);this.setQuiz(pool[(index+1)%pool.length]);},
  startPractice(id=this.pblTopic){if(this.selectedTopic!==id)this.selectTopic(id);if(this.quiz.topicId!==id)this.nextSeed(id);this.$nextTick(()=>document.querySelector('.quiz-panel')?.scrollIntoView({behavior:'smooth',block:'start'}));},
  async answer(i){
    if(this.answered||!Number.isInteger(i)||i<0||i>=this.quiz.options.length)return;this.selectedAnswer=i;this.answered=true;
    const q=JSON.parse(JSON.stringify(this.quiz)),revision=this.quizRevision;
    const p=this.progress[q.topicId]||{attempts:0,correct:0};this.progress[q.topicId]={attempts:p.attempts+1,correct:p.correct+(i===q.answer?1:0)};this.save();icons();
    if(i===q.answer){this.$nextTick(()=>document.querySelector('.answer-success')?.scrollIntoView({behavior:'smooth',block:'nearest'}));return;}
    this.diagnosis={tag:q.errorTag,thinking:q.wrongReasons[i],explanation:q.analysis,anchorTopicId:q.topicId};
    this.$nextTick(()=>document.getElementById('diagnosis')?.scrollIntoView({behavior:'smooth',block:'nearest'}));
    if(!q.id.startsWith('g-')){this.diagnosisNotice='标准逐选项复盘已即时展开；可选择在线补充诊断。';return;}
    const job=++this.diagnosisJob;this.busy.diagnosis=true;
    try{const d=await this.post('/api/diagnose-error',{quizId:q.id,quiz:q,selected:i});if(revision===this.quizRevision){this.diagnosis=d.diagnosis;this.diagnosisNotice=d.notice||'';}}
    catch(e){if(revision===this.quizRevision)this.diagnosisNotice='已显示本题逐选项复盘。'+e.message;}
    finally{if(job===this.diagnosisJob)this.busy.diagnosis=false;icons();}
  },
  async generateQuiz(){if(this.busy.quiz)return;this.busy.quiz=true;const revision=this.quizRevision,topicId=this.selectedTopic;try{const d=await this.post('/api/generate-quiz',{topicId,excludeIds:[this.quiz.id]});if(revision===this.quizRevision)this.setQuiz(d.quiz,d.notice||'在线原创题 · 请结合出处核对解析。');else this.notify('你已切换练习，本次命题结果未覆盖当前题目。');}catch(e){if(revision===this.quizRevision)this.quizNotice=e.message;}finally{this.busy.quiz=false;icons();}},
  async deepenDiagnosis(){if(this.busy.diagnosis||!this.answered||this.selectedAnswer===this.quiz.answer)return;this.busy.diagnosis=true;const revision=this.quizRevision,job=++this.diagnosisJob;try{const d=await this.post('/api/diagnose-error',{quizId:this.quiz.id,quiz:this.quiz,selected:this.selectedAnswer});if(revision===this.quizRevision){this.diagnosis=d.diagnosis;this.diagnosisNotice=d.notice||'在线错因补充已更新。';}}catch(e){if(revision===this.quizRevision)this.diagnosisNotice=e.message;}finally{if(job===this.diagnosisJob)this.busy.diagnosis=false;icons();}},
  async generateVariant(forceLive=false){if(!this.answered||this.selectedAnswer===this.quiz.answer)return;if(!forceLive){const prepared=this.kb.variants.find(v=>v.parentQuizId===this.quiz.id);if(prepared){this.setQuiz(prepared,'预置同考点独立新病例 · 即时展开，不等待在线生成。');this.startPractice(this.quiz.topicId);return;}const next=this.kb.quizzes.find(q=>q.topicId===this.quiz.topicId&&q.id!==this.quiz.id&&q.id!==this.quiz.parentQuizId);if(next){this.setQuiz(next,'同考点标准题巩固 · 即时展开。需要新病例可选择实时命题。');this.startPractice(this.quiz.topicId);return;}}if(this.busy.variant)return;this.busy.variant=true;const q=JSON.parse(JSON.stringify(this.quiz)),revision=this.quizRevision;try{const d=await this.post('/api/diagnose-error',{quizId:q.id,quiz:q,selected:this.selectedAnswer,variant:true});if(revision===this.quizRevision){this.setQuiz(d.quiz,d.notice||'同考点新病例 · 用刚刚修正的逻辑再判断一次。');this.startPractice(this.quiz.topicId);}}catch(e){if(revision===this.quizRevision)this.diagnosisNotice=e.message;}finally{this.busy.variant=false;icons();}},
  goDemo(i){this.demoStep=i;this.demoOpen=true;const scroll=id=>this.$nextTick(()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'center'}));if(i===0){this.locate('window');scroll('source-card');}if(i===1){this.loadPreset('window');scroll('sandbox');}if(i===2){this.loadPreset('window');scroll('reasoning');}if(i===3){this.setQuiz(this.kb.quizzes[0],'导览建议：先自行判断；选B可体验错因回溯。');scroll('practice');}if(i===4){if(this.quiz.id!=='q1'||!this.answered||this.selectedAnswer===this.quiz.answer){this.notify('请先完成窗口期题，再从错因复盘进入变式。');scroll('practice');}else{this.generateVariant();scroll('practice');}}},
  async submitFeedback(){if(this.feedbackSending)return;this.feedbackSending=true;this.feedbackError='';try{const d=await this.post('/api/feedback',JSON.parse(JSON.stringify(this.feedbackForm)));this.feedbackReceipt=d.receipt;this.notify(d.message);}catch(e){this.feedbackError=e.message;}finally{this.feedbackSending=false;}},
  drawRadar(){
    if(!window.Chart){this.chartUnavailable=true;return;}this.chartUnavailable=false;
    const values=this.kb.topics.map(t=>this.score(t.id));
    if(radar){radar.data.datasets[0].data=values;radar.update();return;}
    const ctx=document.getElementById('mastery-radar');if(!ctx)return;
    radar=new window.Chart(ctx,{type:'radar',data:{labels:this.kb.topics.map(t=>t.short),datasets:[{data:values,fill:true,backgroundColor:'rgba(13,148,136,.20)',borderColor:'#0f766e',borderWidth:2,pointBackgroundColor:'#0f766e',pointBorderWidth:2,pointBorderColor:'#fff',pointRadius:4}]},options:{responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>c.raw+'%'}}},scales:{r:{min:0,max:100,ticks:{stepSize:25,display:false},angleLines:{color:'#cbd5e1'},grid:{color:'#dce4ed'},pointLabels:{color:'#334155',font:{size:11,weight:'bold',family:'Microsoft YaHei'}}}}}});
  },
  async drawTree(){
    const revision=++treeRevision;await this.$nextTick();const host=document.getElementById('knowledge-tree');if(!host||revision!==treeRevision)return;
    if(!window.mermaid){host.textContent='正在载入本地关系图组件…';if(!mermaidPromise)mermaidPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/vendor/mermaid.min.js?v=a43bc1afd446';script.onload=resolve;script.onerror=()=>{script.src='https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js';script.onerror=reject;};document.head.append(script);});try{await mermaidPromise;}catch{host.textContent='关系图暂未加载，考点列表仍可使用。';return;}}
    if(revision!==treeRevision)return;window.selectCourseNode=id=>this.selectTopic(id);
    const graph='flowchart TD\n root[病毒性肝炎] --> types[病原与传播]\n root --> markers[五项动态]\n markers --> window[窗口与隐匿]\n root --> failure[肝衰竭分期]\n failure --> nursing[脑病与护理]\n'+this.kb.topics.map(t=>`click ${t.id} selectCourseNode "查看考点"`).join('\n')+'\nstyle '+this.selectedTopic+' fill:#d9eee4,stroke:#0d9488,stroke-width:2px';
    try{window.mermaid.initialize({startOnLoad:false,securityLevel:'loose',theme:'base',themeVariables:{primaryColor:'#f0fdfa',primaryTextColor:'#134e4a',primaryBorderColor:'#0d9488',lineColor:'#64748b',fontSize:'13px'}});const rendered=await window.mermaid.render('course-map-'+revision,graph);if(revision!==treeRevision)return;host.innerHTML=rendered.svg;rendered.bindFunctions?.(host);}catch{if(revision===treeRevision)host.textContent='关系图暂不可用，请使用上方考点列表。';}
  },
  notify(s){this.toast=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>this.toast='',3500);},
  exportProgress(){const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),scope:'本机练习记录；非能力认证',topics:this.kb.topics.map(t=>({id:t.id,title:t.title,...this.progress[t.id]}))},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='血清学练习记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);},
  resetProgress(){if(!window.confirm('清空当前浏览器的全部练习记录？此操作无法撤销。'))return;this.progress=Object.fromEntries(this.kb.topics.map(t=>[t.id,{attempts:0,correct:0}]));this.save();this.notify('本机练习记录已清空。');}
}));
window.Alpine=Alpine;Alpine.start();
