import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
let app=await readFile(new URL('public/app.js',root),'utf8');
for(const [url,file]of [['/vendor/alpine.esm.js','vendor/alpine.esm.js'],['/vendor/mermaid.min.js','vendor/mermaid.min.js'],['./serology.js','serology.js']]){const hash=createHash('sha256').update(await readFile(new URL('public/'+file,root))).digest('hex').slice(0,12);const escaped=url.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');app=app.replace(new RegExp('(["\\\'])'+escaped+'(?:\\?v=[^"\\\']*)?(["\\\'])','g'),(_,a,b)=>a+url+'?v='+hash+b);}await writeFile(new URL('public/app.js',root),app);
const assets=['app.js','serology.js','styles.css','r2.css','visual.css','vendor/daisyui.min.css','vendor/tailwind.min.css','vendor/lucide.min.js','vendor/chart.umd.min.js','vendor/alpine.esm.js'];
for(const page of ['public/index.html']){let content=await readFile(new URL(page,root),'utf8');for(const file of assets){const bytes=await readFile(new URL('public/'+file,root));const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);const escaped=file.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');content=content.replace(new RegExp('(["\\\'])/'+escaped+'(?:\\?v=[^"\\\']*)?(["\\\'])','g'),(_,a,b)=>a+'/'+file+'?v='+hash+b);}await writeFile(new URL(page,root),content);}
const manifest=JSON.parse(await readFile(new URL('public/vendor/manifest.json',root),'utf8'));
const bytes=await readFile(new URL('public/vendor/tailwind.min.css',root));const existing=manifest.filter(x=>x.file!=='tailwind.min.css');existing.push({file:'tailwind.min.css',version:'3.4.17',license:'MIT',source:'Compiled from package-lock.json, tailwind.config.cjs and public sources',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});await writeFile(new URL('public/vendor/manifest.json',root),JSON.stringify(existing,null,2)+'\n');
console.log('Content fingerprints applied to workbench assets');
