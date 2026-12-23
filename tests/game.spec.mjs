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
  for(const name of ['Время','Переживания','Повседневность','Обстоятельства']){
    await page.getByRole('button',{name,exact:true}).click();
    await page.getByRole('button',{name:/Открытый вопрос/}).click();
  }
  await page.getByRole('button',{name:'Медицинская карта'}).click();
  await page.getByRole('button',{name:'Изучить направление'}).click();
  await page.getByRole('button',{name:'Запросить результаты'}).click();
  await page.getByRole('button',{name:'К приёму',exact:false}).click();
  await page.getByRole('button',{name:'Решение',exact:true}).click();
  await page.getByRole('button',{name:'Депрессивный эпизод'}).click();
  for(const name of [/^Время Это/,/^Переживания На/,/^Повседневность Перестала/]){
    await page.getByRole('button',{name}).click();
  }
  await page.getByRole('button',{name:/^Согласовать следующий шаг/}).click();
  await page.getByRole('button',{name:/Согласовать участие пациента/}).click();
  await page.getByRole('button',{name:'Завершить приём'}).click();
  await expect(page.getByText('20 / 20',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Закончить разбор'}).click();
  await go(page,'Архив');
  await page.getByRole('button',{name:/Агата Северцева/}).click();
  await expect(page.getByText('20 / 20',{exact:true})).toBeVisible();
  await go(page,'Пациенты');
  await page.getByLabel('Категория').selectOption('repeat');
  await page.getByRole('button',{name:/Агата Северцева/}).click();
  await expect(page.getByText(/Через три недели принесла выкрасы/)).toBeVisible();
  await page.getByRole('button',{name:'Изменить тему'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.reload();
  await expect(page.getByText(/Через три недели принесла выкрасы/)).toBeVisible();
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
