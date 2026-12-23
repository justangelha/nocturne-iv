import {defaultSave, parseSave} from './engine.mjs';
const main='nocturne-iv:v1';
const backup='nocturne-iv:backup';
let last=null;
let writable=true;

export function loadSave() {
  let message='';
  try {
    last=localStorage.getItem(main);
    if (last!==null) {
      try { return {data:parseSave(last),message}; }
      catch { message='Основное сохранение повреждено. Проверена резервная копия.'; }
    }
    const previous=localStorage.getItem(backup);
    if (previous!==null) {
      try { return {data:parseSave(previous),message:'Загружена последняя исправная резервная копия.'}; }
      catch { message='Обе локальные копии повреждены. Начата новая игра.'; }
    }
  } catch {
    writable=false;
    message='Локальное хранилище недоступно. Экспортируйте прогресс перед закрытием игры.';
  }
  return {data:defaultSave(),message};
}

export function persist(data) {
  if (!writable) return 'Локальное сохранение недоступно. Экспортируйте прогресс.';
  try {
    const current=localStorage.getItem(main);
    if (current!==last) return 'Сохранение обновлено в другом окне. Экспортируйте эту смену или обновите страницу.';
    const next=JSON.stringify(data);
    if (next===current) return '';
    if (current!==null) {
      try { parseSave(current); localStorage.setItem(backup,current); }
      catch { /* Сохраняем существующую исправную копию. */ }
    }
    localStorage.setItem(main,next);
    last=next;
    return '';
  } catch {
    return 'Браузер не записал сохранение. Экспортируйте прогресс.';
  }
}
export function erase() {
  if (!writable) return false;
  try {
    localStorage.removeItem(backup);
    localStorage.removeItem(main);
    last=null;
    return true;
  } catch { return false; }
}