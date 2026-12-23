import {cp, lstat, mkdir, readdir, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {makeArt} from './art.mjs';

const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const dist=resolve(root,'dist');
if(relative(root,dist)!=='dist') throw new Error('Production target is outside the project.');
let existing;
try {existing=await lstat(dist);} catch(error) {if(error.code!=='ENOENT')throw error;}
if(existing) {
  if(existing.isSymbolicLink() || !existing.isDirectory() || await realpath(dist)!==dist) throw new Error('Unexpected production output path.');
  await rm(dist,{recursive:true});
}
await mkdir(dist);
await Promise.all([
  cp(join(root,'public'),dist,{recursive:true}),
  cp(join(root,'src'),join(dist,'src'),{recursive:true}),
  cp(join(root,'index.html'),join(dist,'index.html')),
  makeArt(dist)
]);
await writeFile(join(dist,'.nojekyll'),'');
async function inventory(dir) {
  const entries=await readdir(dir,{withFileTypes:true});
  return (await Promise.all(entries.map(e=>e.isDirectory()?inventory(join(dir,e.name)):join(dir,e.name)))).flat();
}
const files=(await inventory(dist)).filter(path=>!path.endsWith('.nojekyll')).sort();
const hash=createHash('sha256');
for(const path of files) hash.update(await readFile(path));
if(process.env.NOCTURNE_BUILD_TAG) hash.update(process.env.NOCTURNE_BUILD_TAG);
const version=hash.digest('hex').slice(0,16);
const manifest=['./',...files.map(p=>'./'+relative(dist,p).replaceAll('\\','/'))];
const worker=await readFile(join(root,'scripts/sw.template.js'),'utf8');
await writeFile(join(dist,'sw.js'),worker.replace('__VERSION__',version).replace('__FILES__',JSON.stringify(manifest)));
console.log('Production '+version+': '+files.length+' cached assets.');