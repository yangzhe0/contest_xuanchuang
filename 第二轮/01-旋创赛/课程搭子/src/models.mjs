// The same fixed-condition teaching models as the local learning-buddy activities.
export function ventilate(vt,f,vd){
 if(![vt,f,vd].every(Number.isFinite)||vt<vd||vd<0||f<=0)throw new Error('模型要求VT≥VD≥0，f>0');
 return {ve:vt*f,va:(vt-vd)*f,dead:vd*f};
}
export function pressureCycle(percent){
 if(!Number.isFinite(percent)||percent<0||percent>100)throw new Error('周期位置须为0至100');
 const x=percent/100,palv=Math.abs(Math.sin(2*Math.PI*x))<1e-12?0:-Math.sin(2*Math.PI*x);
 const volume=.25*(1-Math.cos(2*Math.PI*x)),trans=5+6*volume;
 return {palv,ppl:palv-trans,trans,volume,flow:palv===0?0:-palv*Math.PI/10};
}
