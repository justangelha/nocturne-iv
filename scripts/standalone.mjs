import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(project,'../NOCTURNE-IV.html');
const dist=resolve(project,'dist');
const folder=resolve(dist,'assets');
const files=await readdir(folder,{recursive:true});
const images=Object.fromEntries(await Promise.all(files.filter(p=>/\.(?:png|svg)$/u.test(p)).map(async p=>{
  const path=resolve(folder,p);
  const buffer=await readFile(path);
  const type=p.endsWith('.png')?'image/png':'image/svg+xml';
  return ['./'+relative(dist,path).replaceAll('\\','/'),'data:'+type+';base64,'+buffer.toString('base64')];
})));
const bundle=await build({entryPoints:[resolve(project,'src/app.mjs')],bundle:true,format:'iife',target:'es2022',write:false,charset:'utf8'});
const script="globalThis.nocturneIVAssets="+JSON.stringify(images)+';\n'+bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const css=await readFile(resolve(project,'src/style.css'),'utf8');
const digest=text=>"'sha256-"+createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('base64')+"'";
const html=await readFile(resolve(project,'index.html'),'utf8');
const result=html
  .replace("script-src 'self'","script-src "+digest(script))
  .replace("style-src 'self'","style-src "+digest(css))
  .replace(/  <link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\r?\n/g,'')
  .replace(/<link rel="stylesheet"[^>]*>/,'<style>'+css+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,'')
  .replace('</body>','<script>'+script+'</script>\n</body>');
await writeFile(output,result);
console.log('Portable HTML: '+Buffer.byteLength(result)+' bytes.');