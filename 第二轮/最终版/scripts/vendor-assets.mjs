import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir=new URL('../public/vendor/',import.meta.url);await mkdir(dir,{recursive:true});
const items=[
 ['daisyui.min.css','https://cdn.jsdelivr.net/npm/daisyui@4.12.10/dist/full.min.css','DaisyUI 4.12.10 / MIT'],
 ['alpine.esm.js','https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/module.esm.js','Alpine.js 3.14.8 / MIT'],
 ['chart.umd.min.js','https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js','Chart.js 4.4.7 / MIT'],
 ['mermaid.min.js','https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js','Mermaid 11.4.1 / MIT'],
 ['lucide.min.js','https://cdn.jsdelivr.net/npm/lucide@0.468.0/dist/umd/lucide.min.js','Lucide 0.468.0 / ISC']
];
const results=await Promise.allSettled(items.map(async([file,url,license])=>{const r=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error(file+': '+r.status);const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length<1000)throw Error('Unexpected asset length');await writeFile(new URL(file,dir),bytes);return {file,url,license,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};}));
for(const r of results)if(r.status==='rejected')throw r.reason;
await writeFile(new URL('manifest.json',dir),JSON.stringify(results.map(r=>r.value),null,2));
await writeFile(new URL('NOTICE.txt',dir),'Third-party distributions, original copyright/license banners retained.\n'+items.map(([f,u,l])=>`${f}: ${l}\nSource: ${u}`).join('\n\n')+'\nTailwind CSS 3.4.17 (MIT) is compiled locally; see package-lock.json.\n');
console.log(results.map(r=>r.value.file+' '+r.value.bytes+' bytes').join('\n'));
