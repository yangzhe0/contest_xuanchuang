import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import path from 'node:path';

export async function createFeedbackStore(root){
  const file=process.env.FEEDBACK_FILE||path.join(root,'data/user_feedback.json');
  const keyFile=process.env.FEEDBACK_EXPORT_KEY_FILE||path.join(root,'.server/feedback-export.key');
  await mkdir(path.dirname(file),{recursive:true});await mkdir(path.dirname(keyFile),{recursive:true});
  try{await writeFile(file,'[]\n',{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
  let exportKey=process.env.FEEDBACK_EXPORT_KEY;
  if(!exportKey){try{exportKey=(await readFile(keyFile,'utf8')).trim();}catch(e){if(e.code!=='ENOENT')throw e;exportKey=randomBytes(24).toString('hex');await writeFile(keyFile,exportKey+'\n',{flag:'wx',mode:0o600});}}
  let queue=Promise.resolve();
  const read=async()=>{const rows=JSON.parse(await readFile(file,'utf8'));if(!Array.isArray(rows))throw Error('Feedback store format');return rows;};
  const error=message=>{const e=new Error(message);e.status=400;throw e;};
  const clean=(value,max,label)=>{if(typeof value!=='string'||!value.trim()||value.trim().length>max)error(label+'长度不符合要求');return value.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');};
  return {
    authorized(req){if(['127.0.0.1:24188','localhost:24188'].includes(req.headers.host)&&!req.headers.origin)return true;const supplied=String(req.headers['x-feedback-export-key']||'');const a=Buffer.from(supplied),b=Buffer.from(exportKey);return a.length===b.length&&timingSafeEqual(a,b);},
    async snapshot(){await queue;return read();},
    async submit(b){
      if(b.consent!==true)error('请确认匿名反馈使用说明');
      const alias=clean(b.alias,24,'匿名昵称');if(/\d{5,}|@/.test(alias))error('请使用昵称或S01等短代号，不填写完整学号');
      const allowed=['考点与双锚点','血清学沙盘','三步推演','病例自测','错因与变式','路演导览'];
      if(!Array.isArray(b.modules)||!b.modules.length||b.modules.length>6||b.modules.some(m=>!allowed.includes(m)))error('请选择体验模块');
      if(!Number.isInteger(b.rating)||b.rating<1||b.rating>5)error('评分须为1至5星');
      const entry={id:randomUUID(),createdAt:new Date().toISOString(),major:clean(b.major,40,'专业'),grade:clean(b.grade,20,'年级'),alias,modules:[...new Set(b.modules)],rating:b.rating,comments:clean(b.comments,1200,'使用感受'),suggestions:typeof b.suggestions==='string'?b.suggestions.trim().slice(0,800):'',consent:true};
      if(/\b1[3-9]\d{9}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{17}[\dXx]\b/.test([entry.major,entry.grade,entry.comments,entry.suggestions].join(' ')))error('反馈中请移除联系方式、证件号等个人资料');
      const job=queue.then(async()=>{const rows=await read();if(rows.length>=5000){const e=new Error('反馈容量已满');e.status=503;throw e;}rows.push(entry);const tmp=file+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(rows,null,2)+'\n',{mode:0o600});await rename(tmp,file);return {ok:true,receipt:entry.id,message:'评价已保存。感谢你的真实试用。'};});queue=job.catch(()=>{});return job;
    },
    async exportMarkdown(){await queue;const rows=await read();const cell=x=>String(x??'').replace(/\|/g,'\\|').replace(/[\r\n]+/g,' / ').replace(/</g,'&lt;').replace(/>/g,'&gt;');const unique=new Set(rows.map(r=>r.alias+'|'+r.major+'|'+r.grade));let md='# 真实用户试用反馈\n\n导出时间：'+new Date().toISOString()+'\n\n已收集 '+rows.length+' 条；匿名身份组合 '+unique.size+' 组。匿名信息不能证明独立真实身份，提交前由团队核对至少3名真实试用者。\n\n| 序号 | 日期 | 专业 / 年级 | 匿名代号 | 体验模块 | 帮助评分 | 使用感受 | 改进建议 |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n';md+=rows.map((r,i)=>'| '+[i+1,r.createdAt.slice(0,10),r.major+' / '+r.grade,r.alias,r.modules.join('、'),r.rating+'/5',r.comments,r.suggestions].map(cell).join(' | ')+' |').join('\n');if(!rows.length)md+='\n目前尚无真实反馈记录；请完成试用后自愿提交。\n';return md+'\n';}
  };
}
