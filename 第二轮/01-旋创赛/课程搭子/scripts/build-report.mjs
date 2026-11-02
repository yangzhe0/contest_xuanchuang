import {mkdir,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'.checks/latex');
await mkdir(out,{recursive:true});
const binary=process.argv[2]??'xelatex';
for(let pass=0;pass<2;pass++){const result=spawnSync(binary,['-interaction=nonstopmode','-halt-on-error','-jobname=manual','-output-directory='+out,'作品说明书.tex'],{cwd:resolve(root,'docs'),windowsHide:true,encoding:'utf8'});if(result.error)throw result.error;if(result.status!==0){console.error(result.stdout.slice(-4500));process.exit(1);}}
await copyFile(resolve(out,'manual.pdf'),resolve(root,'docs/作品说明书.pdf'));console.log('Built docs/作品说明书.pdf');
