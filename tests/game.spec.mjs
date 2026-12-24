import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function play(page) {
  await page.goto('./');
  await page.getByRole('button',{name:'Мне есть 18 лет — войти'}).click();
  await expect(page.getByRole('heading',{name:/Тихий.*кабинет/i})).toBeVisible();
}
async function go(page,name) {
  const menu=page.getByRole('button',{name:'Разделы',exact:true});
  if(await menu.isVisible())await menu.click();
  await page.getByRole('navigation',{name:'Разделы игры'}).getByRole('button',{name,exact:true}).click();
}
test('A complete appointment links interview, documents, grade, archive, follow-up, and theme',async({page})=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await play(page);
  await page.getByRole('button',{name:'Начать смену'}).click();
  await expect(page.getByRole('heading',{name:'Агата Северцева'})).toBeVisible();
  for(const [name,id] of [['Время',10],['Переживания',13],['Обычный день',5],['Обычный день',6],['Обычный день',7],['Обстоятельства',22],['Обстоятельства',23]]){
    await page.getByRole('button',{name,exact:true}).click();
    await page.locator('#q-'+id).click();
  }
  await page.getByRole('button',{name:'Медицинская карта'}).click();
  await page.getByRole('button',{name:'Прочитать запись'}).click();
  await page.getByRole('button',{name:'Спросить согласие'}).click();
  await page.getByRole('button',{name:'Открыть запись'}).click();
  await page.getByRole('button',{name:'К приёму',exact:false}).click();
  await page.getByRole('button',{name:'Решение',exact:true}).click();
  for(const id of ['hyp-dep','evidence-q13','evidence-q23','evidence-q7','tactic-plan','privacy-ask']){
    await page.locator('#'+id).click();
  }
  await page.getByRole('button',{name:'Завершить приём'}).click();
  await expect(page.getByText('20 / 20',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Закончить разбор'}).click();
  await go(page,'Архив');
  await page.getByRole('button',{name:/Агата Северцева/}).click();
  await expect(page.getByText('20 / 20',{exact:true})).toBeVisible();
  await go(page,'Пациенты');
  await page.getByLabel('Категория').selectOption('repeat');
  await page.getByRole('button',{name:/Агата Северцева/}).click();
  await expect(page.getByText(/Я сегодня сама приехала/)).toBeVisible();
  await page.getByRole('button',{name:'Изменить тему'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.reload();
  await expect(page.getByText(/Я сегодня сама приехала/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('Local slots, responsive screens, inert input, invalid import and PWA offline',async({page,context})=>{
  await play(page);
  const assetCount=await page.locator('img').count();
  expect(assetCount).toBeGreaterThan(0);
  await expect(page.locator('.room-image')).toHaveJSProperty('complete',true);
  expect(await page.locator('.room-image').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await go(page,'Блокнот');
  const message='<div data-test-fake="true">Игровая заметка</div>';
  await page.getByLabel('Заметки текущего слота').fill(message);
  await expect(page.locator('[data-test-fake]')).toHaveCount(0);
  await go(page,'Настройки');
  await page.getByRole('button',{name:/Слот 2/}).click();
  await go(page,'Блокнот');
  await expect(page.getByLabel('Заметки текущего слота')).toHaveValue('');
  await go(page,'Настройки');
  await page.getByRole('button',{name:/Слот 1/}).click();
  await page.getByLabel('Импортировать сохранение').setInputFiles({
    name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"slots":[]}')
  });
  await expect(page.getByRole('status')).toContainText('Импорт отклонён');
  await go(page,'Карьера');
  await expect(page.getByRole('heading',{name:'Карьера'})).toBeVisible();
  await go(page,'Достижения');
  await expect(page.getByText('Открыто 0 из 48.')).toBeVisible();
  await go(page,'Энциклопедия');
  await page.getByLabel('Поиск по статьям').fill('агорафобия');
  await expect(page.getByText('Агорафобия',{exact:true})).toBeVisible();
  await go(page,'Клиника');
  await expect(page.getByText('35 ед.')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Клиника'})).toBeVisible();
  await go(page,'Блокнот');
  await expect(page.getByLabel('Заметки текущего слота')).toHaveValue(message);
  await go(page,'Пациенты');
  await page.getByLabel('Поиск').fill('Седа Крапивина');
  await page.getByRole('button',{name:/Седа Крапивина/}).click();
  await expect(page.getByRole('heading',{name:'Чувствительная история'})).toBeVisible();
  await page.getByRole('button',{name:'Пропустить',exact:true}).click();
  await expect(page.getByText('Пропущен',{exact:true})).toBeVisible();
  await context.setOffline(false);
});

test('Accessibility scan on the shift and core navigation',async({page},info)=>{
  test.skip(info.project.name==='firefox','Repeated audit runs in Chromium and WebKit.');
  await play(page);
  const tags=['wcag2a','wcag2aa','wcag21a','wcag21aa'];
  const check=async()=>{
    const result=await new AxeBuilder({page}).withTags(tags).analyze();
    expect(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
  };
  await check();
  await go(page,'Пациенты');
  await check();
});
test('The second hypothesis can be an alternative or a separate diagnosis',async({page},info)=>{
  test.skip(info.project.name!=='chromium','The decision path runs in desktop Chromium.');
  await play(page);
  await go(page,'Пациенты');
  await page.getByLabel('Поиск').fill('Мира Василькова');
  await page.getByRole('button',{name:/Мира Василькова/}).click();
  for(const [topic,ids] of [['Время',[16]],['Переживания',[19,20,21,22]],['Обычный день',[29]],['Уточнения',[25,26,27]]]){
    await page.getByRole('button',{name:topic,exact:true}).click();
    for(const id of ids) await page.locator('#q-'+id).click();
  }
  await page.getByRole('button',{name:'Решение',exact:true}).click();
  for(const id of ['hyp-ocd','alt-gad','role-both','evidence-q22','evidence-q27','evidence-q29','tactic-plan','privacy-ask']){
    await page.locator('#'+id).click();
  }
  await page.getByRole('button',{name:'Завершить приём'}).click();
  await expect(page.getByText('18 / 20',{exact:true})).toBeVisible();
  await expect(page.getByText(/Мира беспокоится и о работе мужа/)).toBeVisible();
  await page.reload();
  await expect(page.getByText('18 / 20',{exact:true})).toBeVisible();
});
