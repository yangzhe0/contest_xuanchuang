import {writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
const run=promisify(execFile);
const packages=[['daisyui','4.12.10',['LICENSE']],['alpinejs','3.14.8',['https://cdn.jsdelivr.net/gh/alpinejs/alpine@v3.14.8/LICENSE.md']],['chart.js','4.4.7',['LICENSE.md','LICENSE']],['mermaid','11.4.1',['LICENSE']],['lucide','0.468.0',['LICENSE']],['tailwindcss','3.4.17',['LICENSE']]];
const all=await Promise.allSettled(packages.map(async([name,version,paths])=>{const output=new URL('../public/vendor/'+name.replace('.','-')+'.LICENSE.txt',import.meta.url);for(const p of paths){const url=p.startsWith('https:')?p:`https://cdn.jsdelivr.net/npm/${name}@${version}/${p}`;try{const r=await fetch(url,{signal:AbortSignal.timeout(10000)});if(r.ok){await writeFile(output,await r.text());return name;}}catch{}try{const fallback=name==='alpinejs'?'https://raw.githubusercontent.com/alpinejs/alpine/v3.14.8/LICENSE.md':url;await run(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--max-time','25',fallback,'-o',fileURLToPath(output)]);return name;}catch{}}throw Error('License unavailable: '+name);}));
for(const result of all){if(result.status==='rejected')throw result.reason;console.log(result.value+' license retained');}
