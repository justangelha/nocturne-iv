import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {defaultSave} from '../src/engine.mjs';

test.skip(({browserName,isMobile})=>browserName!=='chromium'||isMobile,'The release smoke runs in desktop Chromium.');

test('Updates a registered worker, keeps progress and starts again offline',async({page,context})=>{
  const scope='/test-release/';
  const dist=resolve('dist');
  const original=await readFile(resolve(dist,'sw.js'),'utf8');
  let iteration=1;
  const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
  const server=createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://127.0.0.1');
      const path=resolve(dist,url.pathname.slice(scope.length)||'index.html');
      if(!url.pathname.startsWith(scope)||!path.startsWith(dist+sep))throw Error('Out of scope');
      res.setHeader('content-type',mime[extname(path)]||'application/octet-stream');
      res.setHeader('cache-control','no-store');
      if(path.endsWith(sep+'sw.js')) {
        const updated=iteration===1?original:original.replace(/const CACHE=PREFIX\+'[^']+'/u,"const CACHE=PREFIX+'test-new-version'");
        res.end(updated);
      } else res.end(await readFile(path));
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    await page.goto('http://127.0.0.1:'+server.address().port+scope);
    await page.getByRole('button',{name:'Мне есть 18 лет — войти'}).click();
    await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.getByRole('button',{name:'Блокнот',exact:true}).click();
    await page.getByLabel('Заметки текущего слота').fill('До обновления');
    iteration=2;
    await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update();});
    await page.getByRole('button',{name:'Настройки',exact:true}).click();
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button',{name:'Применить обновление игры'}).click()
    ]);
    await expect.poll(()=>page.evaluate(async()=> (await caches.keys()).some(key=>key.endsWith('test-new-version')))).toBe(true);
    await expect.poll(()=>page.evaluate(async()=> (await caches.keys()).filter(key=>key.startsWith('nocturne-iv:')).length)).toBe(1);
    await page.getByRole('button',{name:'Блокнот',exact:true}).click();
    await expect(page.getByLabel('Заметки текущего слота')).toHaveValue('До обновления');
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByLabel('Заметки текущего слота')).toHaveValue('До обновления');
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
});
test('Exports and imports a validated slot, recovers a broken snapshot and deletes both copies',async({page})=>{
  await page.goto('./');
  await page.getByRole('button',{name:'Мне есть 18 лет — войти'}).click();
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  const next=defaultSave();
  next.slots[2].note='Проверенная запись';
  next.active=2;
  await page.getByLabel('Импортировать сохранение').setInputFiles({
    name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(next))
  });
  await page.getByRole('button',{name:'Заменить слоты'}).click();
  await expect(page.getByRole('button',{name:/Слот 3/})).toHaveAttribute('aria-pressed','true');
  const downloading=page.waitForEvent('download');
  await page.getByRole('button',{name:'Экспортировать сохранение'}).click();
  expect((await downloading).suggestedFilename()).toBe('nocturne-iv-save.json');
  await page.getByRole('button',{name:'Блокнот',exact:true}).click();
  await expect(page.getByLabel('Заметки текущего слота')).toHaveValue('Проверенная запись');
  await page.getByLabel('Заметки текущего слота').fill('Вторая версия');
  await page.evaluate(()=>localStorage.setItem('nocturne-iv:v1','broken-data'));
  await page.reload();
  await expect(page.getByLabel('Заметки текущего слота')).toHaveValue('Проверенная запись');
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  await page.getByRole('button',{name:'Удалить все игровые данные'}).click();
  await page.getByRole('button',{name:'Удалить',exact:true}).click();
  expect(await page.evaluate(()=>[localStorage.getItem('nocturne-iv:v1'),localStorage.getItem('nocturne-iv:backup')])).toEqual([null,null]);
});
