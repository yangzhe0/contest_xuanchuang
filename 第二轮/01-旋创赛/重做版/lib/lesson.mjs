export const lesson={
 id:'hbv-serology',version:'2026-11-01-fresh',course:'传染病学',title:'读懂乙肝血清学的三项基础指标',subtitle:'从检测对象，到组合证据，再到结论边界',
 sections:[
  {id:'objects',title:'先看清检测的是什么',text:'HBsAg是表面抗原，指病毒表面的蛋白成分。抗-HBs与总抗-HBc是机体产生的抗体，各自针对表面抗原和核心抗原；不要把抗体当作病毒组成。抗-HBs可以在成功接种后或自然感染恢复后出现。总抗-HBc包括IgM和IgG，通常提示既往或当前自然感染，往往长期存在；只有疫苗获得的免疫不产生抗-HBc。',source:'CDC 2023 · Interpretation of Screening Tests'},
  {id:'combination',title:'同样有表面抗体，组合可以不同',text:'在题设条件明确的成人常规情境中，HBsAg阴性、抗-HBs阳性、总抗-HBc阴性的组合，结合全程接种记录及接种后应答条件，支持接种后免疫。HBsAg阴性、抗-HBs阳性、总抗-HBc阳性的组合支持既往自然感染后恢复。区分两者需要总抗-HBc；单独看到抗-HBs，不能直接断定一定曾感染。',source:'CDC 2023 · Table 1及脚注'},
  {id:'limits',title:'结果能支持多远的结论',text:'定性阳性不等于题目已经给出具体浓度。HBsAg转阴不能改说成所有病毒成分彻底清除。孤立性总抗-HBc阳性可以有多种解释，包括既往感染后抗-HBs消退、隐匿感染或假阳性等。确认的HBsAg阳性可支持当前感染，但这里三项本身不足以区分急性、慢性，也不足以判断肝损伤严重程度。',source:'CDC 2023 · Interpretation of Screening Tests、Table 1；CDC Clinical Testing and Diagnosis'}
 ],
 teachingRules:['纠错只说明疫苗本身不提供核心抗原；不要据单项阴性补写某人的完整感染史或断言一生从未接触。','总抗-HBc通常支持既往或当前自然感染，孤立阳性还有假阳性等情况；不要简化成一律证明曾经感染。','本单元不展开中和机制。解释抗体时保持检测对象与组合证据，不补充正文未提供的机制。','甲的保护性应答由题目给定，乙没有浓度资料。定性结果不能补成达到某浓度；不要把缺少背景的变式直接问成必须二选一的个人保护力判断。','根据原始理由指出错误后，回到材料中已解释的关系，用新情境检查；不要用一次选择或一句回答给掌握结论。'],
 sources:[{title:'真实课程：南方医科大学《传染病学》· 病毒性肝炎',url:'https://aike.smu.edu.cn/course/view.php?id=2696&section=4',note:'课程切入点；未转载学校课件与原图。'},{title:'CDC MMWR 2023 · Interpretation of Screening Tests、Table 1及脚注',url:'https://www.cdc.gov/mmwr/volumes/72/rr/rr7201a1.htm',note:'指标含义与组合依据，核对于2026-11-01。'},{title:'CDC · Clinical Testing and Diagnosis for Hepatitis B',url:'https://www.cdc.gov/hepatitis-b/hcp/diagnosis-testing/index.html',note:'用于核对解释边界。'}],
 boundary:'本节为独立编写的教学材料，不构成医疗建议，不代表原学校或CDC审核认可。概念图不表示完整结构、真实比例或分子数量。独立专业复核尚未完成。',
 markers:{antigen:{name:'HBsAg',label:'表面抗原',target:'检测病毒表面的蛋白成分',explain:'它是抗原。名字里没有“抗”字；不要把它与抗-HBs混在一起。'},surface:{name:'抗-HBs',label:'表面抗体',target:'检测机体针对表面抗原产生的抗体',explain:'突出的是抗体针对的位置。抗体由机体产生；它可来自成功接种或自然感染恢复。'},core:{name:'总抗-HBc',label:'核心抗体',target:'检测机体针对核心抗原产生的抗体',explain:'仅由疫苗获得免疫不产生它。总抗-HBc不是另一种保护性抗体，也不单独说明当前复制水平。'}},
 questions:[
 {id:'pair',title:'同样有抗体，经历也一样吗？',context:'以下均为成年人虚构教学结果，无近期被动输入抗体等特殊情况。甲有全程接种记录，且题目给定接种后应答达到保护性水平；乙未给出抗体定量浓度。',rows:[['HBsAg','阴性','阴性'],['抗-HBs','阳性','阳性'],['总抗-HBc','阴性','阳性']],columns:['指标','甲','乙'],prompt:'哪一种解释得到这组证据与题设的支持？',choices:['甲支持接种后免疫，乙支持既往自然感染后恢复','两人都有抗体，所以两人现在都感染了','两人都只能解释为接种后产生抗体','我不确定，想先讨论证据'],rubric:'第一项符合题设。关键区分为总抗-HBc；抗-HBs有两种来源。甲的保护性应答由题目给定，不能给乙补造浓度。若选对却说疫苗杀死核心病毒、核心抗体代表保护或两人都必然感染，要针对理由补讲。'},
 {id:'isolated',title:'只有核心抗体阳性，能直接下结论吗？',context:'成年人虚构教学结果；缺少既往感染史、复核和其他检查资料。',columns:['指标','结果'],rows:[['HBsAg','阴性'],['抗-HBs','阴性'],['总抗-HBc','阳性']],prompt:'目前最合理的判断是什么？',choices:['肯定从未感染过','肯定处于急性感染期','存在多种解释，目前信息不足'],rubric:'第三项。孤立性核心抗体阳性可有既往感染后表面抗体消退、隐匿感染、假阳性等不同解释。要求学生解释一种可能及缺少什么，不能仅依据选择给掌握结论。'},
 {id:'current',title:'当前感染，能直接推成慢性且严重吗？',context:'虚构教学结果，已确认检测并排除近期接种后一过性阳性等情况。未给时间经过、IgM抗-HBc或肝损伤检查。',columns:['指标','结果'],rows:[['HBsAg','阳性'],['抗-HBs','阴性'],['总抗-HBc','阳性']],prompt:'这三项能支持哪一步？',choices:['支持当前感染；急慢性和严重程度仍缺依据','已经证明是慢性，而且肝损伤很重','因为有抗体，所以可以排除当前感染'],rubric:'第一项。区分当前感染、时间经过、肝损伤。三项不含判断急慢性与严重度所需全部信息。IgM在慢性发作也可能阳性，不把它作为脱离背景的绝对判断。'}
 ]
};
export function publicLesson(){return {...lesson,questions:lesson.questions.map(({rubric,...q})=>q)};}
