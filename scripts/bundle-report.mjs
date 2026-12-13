import { readdir, readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
const root='dist';
async function walk(dir){const entries=await readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]))).flat();}
const files=await walk(root);const html=await readFile(join(root,'index.html'),'utf8');const refs=[...html.matchAll(/(?:src|href)="(\/assets\/[^"?]+\.(?:js|css))"/g)].map(m=>join(root,m[1]));
let initial=0,total=0;for(const file of files){const size=(await stat(file)).size;total+=size;if(refs.includes(file)){const gz=gzipSync(await readFile(file)).length;initial+=gz;console.log(`${file}: ${size} bytes, ${gz} gzip`);}}
console.log(`Initial JS+CSS gzip: ${initial} bytes / 1500000; total distribution: ${total} bytes / 6000000`);
if(!refs.length||initial>=1500000||total>=6000000){console.error('Bundle budget failed.');process.exitCode=1;}
