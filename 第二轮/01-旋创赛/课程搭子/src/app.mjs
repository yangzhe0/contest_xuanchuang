import {pressureCycle,ventilate} from './models.mjs';
const view=document.body.dataset.view;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s), all=s=>document.querySelectorAll(s);
const number=(n,d=2)=>Math.abs(n)<1e-9?(0).toFixed(d):n.toFixed(d);
async function resources(){const response=await fetch('/data/resources.json');if(!response.ok)throw new Error('资料目录暂时不可用');return (await response.json()).resources;}
function credit(r){return `<p>${esc(r.credit)} · <a href="${esc(r.license_url)}" target="_blank" rel="noopener">${esc(r.license)}</a>${r.additional_license_url?` · <a href="${esc(r.additional_license_url)}" target="_blank" rel="noopener">分区层级许可</a>`:''}</p><p><a href="${esc(r.source_url)}" target="_blank" rel="noopener">原始来源 ↗</a>${r.additional_source_url?` · <a href="${esc(r.additional_source_url)}" target="_blank" rel="noopener">分区层级出处 ↗</a>`:''}${r.vector_url?` · <a href="${esc(r.vector_url)}" target="_blank" rel="noopener">打开可放大图件 ↗</a>`:''}</p>`;}
function error(message){const target=$('#resource-grid')??$('#figure-content')??$('#main');const box=document.createElement('div');box.className='error-state';box.innerHTML=`<p>${esc(message)}</p><a href="/">返回资料入口</a>`;if(target.id==='main')target.append(box);else target.replaceChildren(box);}
async function library(){
 const items=(await resources()).filter(r=>r.kind!=='interactive');
 $('#resource-grid').innerHTML=items.map(r=>`<a class="resource-card" href="${r.viewer_url}" data-category="${r.category}"><div class="resource-image"><img loading="lazy" src="${r.poster_url??r.media_url}" alt="${esc(r.alt)}" width="500" height="370"></div><div class="resource-meta">${r.kind==='animation'?'连续运动':'结构图件'}</div><h3>${esc(r.title)}</h3><p>${esc(r.observe)}</p></a>`).join('');
 all('[data-filter]').forEach(button=>button.addEventListener('click',()=>{
  all('[data-filter]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
  all('[data-category]').forEach(card=>{card.hidden=button.dataset.filter!=='all'&&card.dataset.category!==button.dataset.filter;});
 }));
}
async function figure(){
 const id=new URLSearchParams(location.search).get('id');const r=(await resources()).find(r=>r.id===id&&r.kind==='image');
 if(!r){error('没有这幅图件。请从资料入口选择。');return;}
 document.title=r.title+' · 呼吸观察资料';
 $('#figure-content').innerHTML=`<p class="eyebrow">${esc(r.label)}</p><h1>${esc(r.title)}</h1><div class="figure-layout"><div><figure class="full-figure"><a href="${esc(r.media_url)}" target="_blank" rel="noopener" aria-label="打开图件原尺寸"><img src="${esc(r.media_url)}" alt="${esc(r.alt)}"></a></figure><div class="figure-caption">${credit(r)}</div></div><aside class="figure-guide"><h2>从这里观察</h2><p>${esc(r.observe)}</p><p>${esc(r.caption)}</p><div class="quiet-note">${esc(r.limit)}</div>${id==='F03'?'<a class="related-link" href="/observe/diaphragm/">观察连续运动 ↗</a>':''}</aside></div>`;
}
async function sources(){const items=(await resources()).filter(r=>r.kind!=='interactive');$('#source-list').innerHTML=items.map(r=>`<section class="source-entry"><h2>${esc(r.title)}</h2>${credit(r)}<p>${esc(r.changes)}</p><small>${esc(r.limit)}</small></section>`).join('');}
async function motion(){
 const metadata=await fetch('/data/diaphragm-frames.json').then(r=>{if(!r.ok)throw new Error('动画信息载入失败');return r.json();});
 const sprite=new Image();sprite.src=metadata.sprite;
 await new Promise((done,reject)=>{sprite.onload=done;sprite.onerror=()=>reject(new Error('动画画面载入失败'));});
 const canvas=$('#motion-canvas'),context=canvas.getContext('2d'),button=$('#play-motion'),slider=$('#frame-range');
 let frame=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=null,elapsed=0;
 const draw=()=>{context.clearRect(0,0,canvas.width,canvas.height);context.drawImage(sprite,(frame%metadata.columns)*metadata.width,Math.floor(frame/metadata.columns)*metadata.height,metadata.width,metadata.height,0,0,canvas.width,canvas.height);slider.value=frame;$('#frame-label').textContent=(frame+1)+' / '+metadata.durations.length;button.textContent=playing?'暂停':'播放';};
 button.disabled=false;$('#step-motion').disabled=false;slider.max=metadata.durations.length-1;
 button.addEventListener('click',()=>{playing=!playing;elapsed=0;draw();});
 const choose=index=>{frame=index;playing=false;elapsed=0;draw();};
 slider.addEventListener('input',()=>choose(Number(slider.value)));
 $('#step-motion').addEventListener('click',()=>choose((frame+1)%metadata.durations.length));
 all('[data-frame]').forEach(b=>b.addEventListener('click',()=>choose(Number(b.dataset.frame))));
 const tick=time=>{if(last!==null&&playing&&!document.hidden){elapsed+=Math.min(time-last,200);while(elapsed>=metadata.durations[frame]){elapsed-=metadata.durations[frame];frame=(frame+1)%metadata.durations.length;}draw();}last=time;requestAnimationFrame(tick);};
 draw();requestAnimationFrame(tick);
}
function pressure(){
 const slider=$('#phase'),compact=matchMedia('(max-width:640px)');
 const metric=(label,value,unit)=>`<div class="metric"><span>${label}</span><strong>${value}</strong> <small>${unit}</small></div>`;
 function update(){
  const phase=Number(slider.value),p=pressureCycle(phase),phaseName=phase===0||phase===100?'呼气末':phase===50?'吸气末':phase<50?'吸气中':'呼气中';
  $('#phase-name').textContent=phaseName;$('#phase-label').textContent=phase+'%';
  all('[data-phase]').forEach(b=>{const selected=Number(b.dataset.phase)===phase;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
  const start=compact.matches?50:70,end=compact.matches?390:690,width=compact.matches?420:720;
  const x=t=>start+t*(end-start)/100,y=v=>35+(2-v)*18;
  const path=key=>Array.from({length:101},(_,t)=>(t?'L':'M')+x(t).toFixed(1)+','+y(pressureCycle(t)[key]).toFixed(1)).join(' ');
  const grid=[0,-5,-8].map(v=>`<line x1="${start}" y1="${y(v)}" x2="${end}" y2="${y(v)}" stroke="#e1e6e1"/><text x="${start-12}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('');
  const phases=compact.matches?[[0,'呼气末'],[50,'吸气末'],[100,'呼气末']]:[[0,'呼气末'],[25,'吸气中'],[50,'吸气末'],[75,'呼气中'],[100,'呼气末']];
  const ticks=phases.map(([t,label])=>`<text x="${x(t)}" y="278" text-anchor="middle">${label}</text>`).join('');
  $('#pressure-plot').innerHTML=`<svg viewBox="0 0 ${width} 300" role="img" aria-label="一次呼吸周期中肺泡压与胸膜腔压的示意曲线，当前位置${phaseName}${phase}%"><rect x="${start}" y="35" width="${(end-start)/2}" height="216" fill="#f2f5ef"/><text x="${start}" y="20">相对压力（cmH₂O）</text>${grid}<path d="${path('palv')}" fill="none" stroke="#24758a" stroke-width="3"/><path d="${path('ppl')}" fill="none" stroke="#af7340" stroke-width="3"/><line x1="${x(phase)}" y1="35" x2="${x(phase)}" y2="251" stroke="#536f76" stroke-dasharray="4 5"/><circle cx="${x(phase)}" cy="${y(p.palv)}" r="5" fill="#24758a"/><circle cx="${x(phase)}" cy="${y(p.ppl)}" r="5" fill="#af7340"/>${ticks}</svg>`;
  $('#pressure-metrics').innerHTML=metric('肺泡压',number(p.palv),'cmH₂O')+metric('胸膜腔压',number(p.ppl),'cmH₂O')+metric('跨肺压',number(p.trans),'cmH₂O')+metric('肺容积增量',number(p.volume),'L')+metric('吸入方向气流',number(p.flow),'L/s');
 }
 slider.addEventListener('input',update);compact.addEventListener('change',update);all('[data-phase]').forEach(b=>b.addEventListener('click',()=>{slider.value=b.dataset.phase;update();}));update();
}
function ventilation(){
 const vt=$('#vt'),f=$('#frequency'),vd=$('#vd');
 function update(){
  vd.max=Math.min(250,Number(vt.value));if(Number(vd.value)>Number(vd.max))vd.value=vd.max;
  const a=ventilate(500,12,Number(vd.value)),b=ventilate(Number(vt.value),Number(f.value),Number(vd.value)),scale=Math.max(a.ve,b.ve);
  $('#vt-label').textContent=vt.value+' mL';$('#frequency-label').textContent=Number(f.value).toFixed(Number(f.value)%1?2:0)+'次/分';$('#vd-label').textContent=vd.value+' mL';
  const row=(name,conditions,v)=>`<div class="bar-row"><div class="bar-heading"><b>${name}</b><span>${conditions}</span></div><div class="bar-track" role="img" aria-label="${name}总通气${number(v.ve/1000)}升每分，无效腔通气${number(v.dead/1000)}升每分，交换区新鲜气体${number(v.va/1000)}升每分"><div class="bar-dead" style="width:${v.dead/scale*100}%"></div><div class="bar-va" style="width:${v.va/scale*100}%"></div></div><div class="bar-values"><span>无效腔 ${number(v.dead/1000)} L/min</span><span>交换区 ${number(v.va/1000)} L/min</span></div><div class="bar-values"><span>总量 ${number(v.ve/1000)} L/min</span></div></div>`;
  $('#ventilation-bars').innerHTML=row('A','500 mL × 12次/分',a)+row('B',vt.value+' mL × '+Number(f.value).toFixed(Number(f.value)%1?2:0)+'次/分',b);
  $('#ventilation-comparison').textContent=(Math.abs(a.ve-b.ve)<1e-6?'两组每分钟总量相同。':'当前两组每分钟总量不同。')+'VA差（A−B）：'+number((a.va-b.va)/1000)+' L/min。';
 }
 [vt,f,vd].forEach(input=>input.addEventListener('input',update));
 $('#equal-volume').addEventListener('click',()=>{f.value=String(6000/Number(vt.value));update();});
 $('#reset-ventilation').addEventListener('click',()=>{vt.value=300;f.value=20;vd.value=150;update();});update();
}
try{await ({library,figure,sources,diaphragm:motion,pressure,ventilation}[view]?.());}catch(e){error(e.message||'资料暂时未能载入，请重新打开页面。');}
