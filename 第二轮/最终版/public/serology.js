export function interpret(kb, state) {
  const bits = ['s','a','e','b','c'].map(k=>state[k]?'1':'0').join('');
  const base = {bits, topicId:'markers', sourceIds:['cdc','hbv']};
  if (!state.s && state.dna==='positive') return {...base,...kb.combinations.find(c=>c.id==='occult'),bits};
  const entry=kb.combinations.find(c=>c.bits===bits && (!state.c || c.ig===state.ig) && !c.dna);
  let result=entry?{...base,...entry}:{...base,id:'unusual',label:'非典型组合',conclusion:'非典型或过渡性血清学模式。可能涉及动态变化、检测干扰或特殊临床背景，需结合复测与HBV DNA；不能强行套入大三阳 / 小三阳。',risk:'medium',riskText:'信息不足 · 不作安全分级',point:'先检查抗原与抗体是否并存，再查病史和检测可靠性。'};
  if(state.s&&state.dna==='negative') result={...result,risk:'medium',riskText:'本次DNA未检出 · 仍需结合检测限',conclusion:result.conclusion+' 本次DNA未检出不等于病毒已被根除。'};
  if(state.s&&state.dna==='positive') result={...result,risk:'high',riskText:'DNA阳性 · 复制量需定量'};
  return result;
}

export function makeSteps(topic, result, state) {
  if(topic.id==='window') return {title:'双阴之间，留住时间线索',steps:[
    {title:'病案线索锚定 & 反问',body:'HBsAg与Anti-HBs都阴性，真的能排除感染吗？先看核心抗体的类别，再看DNA。',question:'若核心IgM高滴度阳性，哪条推断更严谨？',options:['表面两项阴性，可以排除感染','考虑窗口期线索，结合病史与复测'],correctIndex:1},
    {title:'免疫 / 病理机制拆解',body:'抗原被清除与表面抗体达到可检测水平存在时间差。核心IgM可能填补这段线索空白；IgG单阳则还要鉴别远期感染、假阳性与隐匿性感染。',timeline:[{label:'抗原期',text:'HBsAg可检出'},{label:'窗口',text:'HBsAg− / Anti-HBs−，关注IgM'},{label:'恢复',text:'Anti-HBs可能出现，IgG持续'}]},
    {title:'执业医 / 护考避坑口诀',body:'双阴别急着排除；近期抓IgM，隐匿查DNA。IgM也可见慢性急性发作，单项不定病程。'}]};
  return {title:topic.title+' · 三步推演',steps:[
    {title:'病案线索锚定 & 反问',body:result?.conclusion||topic.summary,question:'面对这个考点，哪种思路更可靠？',options:['用一个指标或一句口诀下结论','核对病史、关键指标与限定条件'],correctIndex:1},
    {title:'免疫 / 病理机制拆解',body:topic.summary,timeline:topic.rows.slice(0,3).map(r=>({label:r[0],text:r[1]}))},
    {title:'执业医 / 护考避坑口诀',body:topic.hook}]};
}

// Reuse the reviewed course content for non-serology lessons.
export function makeTopicSteps(topic) {
  const prompts={
    types:{body:'把五型肝炎的传播途径、核酸类型与慢性化条件分开看。遇到丁型肝炎，先检查它依赖什么。',question:'丁型病毒完成感染过程，哪条判断保留了关键条件？',options:['与甲型病毒一样，可以独立完成感染过程','需有HBV提供表面抗原这一依赖条件']},
    failure:{body:'黄疸加深，ALT却下降；同时凝血异常、意识变差。别只盯着一条酶学曲线。',question:'面对这些趋势，哪条判断更严谨？',options:['ALT下降已足以证明肝功能好转','联合凝血、意识与器官功能，不能仅凭ALT判断好转']},
    nursing:{body:'便秘后出现意识改变，护理选择要同时考虑诱因、氨负荷、气道与观察安全。',question:'哪种处理思路符合本节的机制与安全边界？',options:['用碱性肥皂水处理便秘，并自行加镇静药','排查诱因、观察气道与意识，避免碱液及盲目镇静']}
  };
  const prompt=prompts[topic.id];
  if(!prompt)return {...makeSteps(topic,null,{}),mode:'course'};
  return {mode:'course',title:topic.short+' · 从线索到判断',steps:[
    {title:'抓住关键线索',...prompt,correctIndex:1},
    {title:'对照机制与限定条件',body:topic.summary,timeline:topic.rows.map(row=>({label:row[0],text:row.slice(1).join('；')}))},
    {title:'考场结论与避坑',body:topic.hook+' '+topic.keypoints.join(' ')}
  ]};
}
