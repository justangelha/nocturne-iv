import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=fileURLToPath(new URL('../',import.meta.url));
const port=Number(process.env.NOCTURNE_PORT||4173);
const base=process.env.NOCTURNE_BASE||'/nocturne-iv/';
const root=resolve(project,process.env.NOCTURNE_DIRECTORY||'dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
createServer(async(req,res)=>{
  try {
    const address=new URL(req.url,'http://localhost');
    if(!['GET','HEAD'].includes(req.method) || !address.pathname.startsWith(base)) {
      res.writeHead(404).end('Not found');return;
    }
    const filename=resolve(root,decodeURIComponent(address.pathname.slice(base.length))||'index.html');
    const local=relative(root,filename);
    if(local.startsWith('..'+sep)||local==='..'||resolve(root,local)!==filename||!types[extname(filename)]) {
      res.writeHead(404).end('Not found');return;
    }
    const file=await stat(filename);
    if(!file.isFile()) {res.writeHead(404).end('Not found');return;}
    res.writeHead(200,{'Content-Type':types[extname(filename)],'Content-Length':file.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();
    else createReadStream(filename).pipe(res);
  } catch {res.writeHead(404).end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log('NOCTURNE IV listening on http://127.0.0.1:'+port+base));
