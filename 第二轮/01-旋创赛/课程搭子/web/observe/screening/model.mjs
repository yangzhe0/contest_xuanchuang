export function screeningCounts(prevalence){
  if(!Number.isInteger(prevalence)||prevalence<1||prevalence>30)throw Error('请填写1到30之间的整数百分比。');
  const total=1000,condition=prevalence*10,absent=total-condition;
  const tp=condition*9/10,fn=condition-tp,tn=absent*9/10,fp=absent-tn,positive=tp+fp;
  return {total,prevalence,condition,absent,tp,fn,tn,fp,positive,sensitivity:90,specificity:90,ppv:tp/positive*100};
}
export const baseline=screeningCounts(10);
