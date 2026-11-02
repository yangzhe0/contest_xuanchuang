import {cp,mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {root,walk,packageSkill} from './package.mjs';
import {publicDefinition,validateDefinition} from '../skills/course-buddy/scripts/activity-schema.mjs';
const out=resolve(root,'build/site'),web=resolve(root,'web'),runner=resolve(root,'skills/course-buddy/assets/runner');
// Build only the new entrypoints. Existing public/src/dist are never read or copied.
const expected=new Set(['downloads/course-buddy.zip','data/site.json','data/hepatitis-notes.md','examples/screening.json','examples/communication.json','examples/hepatitis.json',...(await walk(web)).map(f=>relative(web,f).replaceAll('\\','/')),...(await walk(runner)).map(f=>'activity/'+relative(runner,f).replaceAll('\\','/'))]);
try{for(const file of await walk(out)){const path=relative(out,file).replaceAll('\\','/');if(!expected.has(path))throw Error('输出目录包含未列入新版的文件：'+path+'；请人工核对清理，构建未自动删除');}}catch(e){if(e.code!=='ENOENT')throw e;}
await mkdir(out,{recursive:true});await cp(web,out,{recursive:true});await cp(runner,resolve(out,'activity'),{recursive:true});await packageSkill();
await mkdir(resolve(out,'examples'),{recursive:true});
for(const name of ['screening','communication','hepatitis']){
 const a=JSON.parse(await readFile(resolve(root,'examples',name,'activity.json'),'utf8'));
 validateDefinition(a);a.id='example-'+name;
 a.sources=name==='hepatitis'?JSON.parse(await readFile(resolve(root,'examples/hepatitis/course.json'),'utf8')).sources:name==='screening'?[{label:'FDA诊断试验报告指南',locator:'附录7.1；展示人数为独立合成题设',url:'https://www.fda.gov/regulatory-information/search-fda-guidance-documents/statistical-guidance-reporting-results-studies-evaluating-diagnostic-tests-guidance-industry-and-fda'},{label:'NCI Cancer Screening Overview',locator:'Screening test performance',url:'https://www.cancer.gov/about-cancer/screening/hp-screening-overview-pdq'}]:[{label:'CDC Clear Communication Index User Guide（2019）',locator:'印刷页1、3、5至6；合成通知非CDC原件，使用不表示其认可',url:'https://www.cdc.gov/ccindex/pdf/clear-communication-user-guide.pdf'}];
 await writeFile(resolve(out,'examples',name+'.json'),JSON.stringify(publicDefinition(a),null,2)+'\n');
}
await cp(resolve(root,'examples/hepatitis/material.md'),resolve(out,'data/hepatitis-notes.md'));
await writeFile(resolve(out,'data/site.json'),JSON.stringify({name:'course-learning-buddy',version:'2.0.0',resourceCatalog:'/data/resources.json'})+'\n');
console.log('Built '+out);
