import {patients, categories, patientById, portraitPath} from './cases.mjs';
import {chapters, endings, events, rooms, reference, sources} from './reference.mjs';
import {badges, buy, campaignIds, campaignReady, completed, decide, defaultSave, ending, level, locked, maxNote, maxSaveBytes, parseSave, skip, start, replay} from './engine.mjs';
import {loadSave, persist, erase} from './storage.mjs';
import {el, icon, button, tag, pic, paragraph, title, empty, card, field, bar, external, ageText} from './ui.mjs';
import {renderVisit, resultView} from './visit.mjs';

const loaded=loadSave();
let state=loaded.data;
const root=document.querySelector('#app');
const notice=document.querySelector('#notice');
const routes={
  home:['Смена','home'], campaign:['Кампания','layers'], patients:['Пациенты','users'], library:['Энциклопедия','book'],
  clinic:['Клиника','clinic'], career:['Карьера','career'], badges:['Достижения','award'], note:['Блокнот','note'],
  archive:['Архив','archive'], settings:['Настройки','settings'], about:['Об игре','info'], visit:['Приём','heart'],
  record:['Медицинская карта','archive']
};
const navigation=['home','campaign','patients','library','clinic','career','badges','note','archive','settings'];
let route=Object.hasOwn(routes,location.hash.slice(1)) ? location.hash.slice(1) : 'home';
let navOpen=false, toastTimer, pending=null, filterName='', category='', libraryTerm='', archiveId=null;
let swUpdate=null;
const view={topic:0,tab:'talk',typingAction:-1};

const slot=()=>state.slots[state.active];
const idFormat=id=>String(id).padStart(3,'0');
function announce(text) {
  notice.textContent=text;
  clearTimeout(toastTimer);
  if(text) toastTimer=setTimeout(()=>{notice.textContent='';},7000);
}
function save() {
  const warning=persist(state);
  if(warning) announce(warning);
}
function go(name) {
  navOpen=false;
  pending=null;
  if(route!==name) history.pushState(null,'','#'+name);
  route=name;
  draw(true);
}
function draw(focus=false,returnId='') {
  document.documentElement.dataset.theme=state.theme;
  document.documentElement.dataset.motion=state.motion?'yes':'no';
  const desktopNav=el('nav',{'aria-label':'Разделы игры',id:'navigation',class:'nav '+(navOpen?'expanded':'')},
    navigation.map(name=>button([icon(routes[name][1]),routes[name][0]],()=>go(name),'nav-link '+(route===name?'active':''),{'aria-current':route===name?'page':null})));
  const aside=el('aside',{class:'sidebar'},
    button([el('span',{class:'brand-mark'},icon('moon')),el('span',null,'NOCTURNE IV',el('small',null,'Тихий кабинет'))],()=>go('home'),'brand'),
    desktopNav,
    el('div',{class:'side-foot'},button([icon('info'),'Об игре и источниках'],()=>go('about'),'nav-link'),el('span',{class:'rating'},'18+')));
  const top=el('header',{class:'top'},
    el('div',{class:'breadcrumbs'},button(icon('menu'),()=>{navOpen=!navOpen;draw(false,'menu-toggle');},'icon-button mobile-nav',{id:'menu-toggle','aria-label':'Разделы','aria-controls':'navigation','aria-expanded':String(navOpen)}),
      el('span',{class:'top-label'},'Клиника'),icon('chevron'),el('strong',null,routes[route][0])),
    el('div',{class:'top-actions'},el('span',{class:'slot-label'},'Слот '+(state.active+1)),button(icon(state.theme==='light'?'moon':'sun'),()=>{
      state.theme=state.theme==='light'?'dark':'light';save();draw(false,'theme-toggle');
    },'icon-button',{id:'theme-toggle','aria-label':'Изменить тему'})));
  const main=el('main',{id:'main',tabindex:'-1',class:'surface'},screen());
  const layout=el('div',{class:'layout'+(!state.adult?' behind':'')},aside,el('div',{class:'workspace'},top,main));
  root.replaceChildren(layout);
  if(!state.adult) {
    layout.inert=true;
    const age=el('dialog',{class:'age-dialog','aria-labelledby':'age-title'},
      el('div',{class:'age-panel'},el('span',{class:'rating'},'18+'),el('h1',{id:'age-title'},'Тихий кабинет'),
        paragraph('Художественная игра о вымышленной клинике. В историях встречаются темы психических расстройств, утраты, травматического опыта и употребления алкоголя.'),
        paragraph('Чувствительные истории можно пропускать. Игра предназначена для совершеннолетних.','muted'),
        button('Мне есть 18 лет — войти',()=>{state.adult=true; save(); draw(true);},'primary'),
        el('details',null,el('summary',null,'Предупреждения и конфиденциальность'),paragraph('Игра не принимает реальные сведения о здоровье. Прогресс хранится на этом устройстве. GitHub Pages может сохранять IP-адрес для безопасности.'))));
    age.addEventListener('cancel',e=>e.preventDefault());
    root.append(age);
    age.showModal();
  }
  if(focus && state.adult) { window.scrollTo(0,0); main.focus({preventScroll:true}); }
  if(returnId) document.getElementById(returnId)?.focus({preventScroll:true});
  if(pending) showWarning();
}
function update(scroll=false,focusId='') {save(); draw(scroll,focusId);}
function openCase(id,mode='free',follow=false,ack=false) {
  const p=patientById(id);
  if(slot().current && !slot().current.result) {
    if(slot().current.id===id) {go('visit');return;}
    announce('В этом слоте уже идёт приём. Завершите его или отложите в настройках.');
    return;
  }
  if(p.warning && !ack) {pending={id,mode,follow};showWarning();return;}
  if(slot().current?.result) slot().current=null;
  if(start(slot(),id,mode,follow)) {
    view.topic=0;view.tab='talk';view.typingAction=-1;
    save();go('visit');
  } else announce('Этот приём уже в архиве или пока закрыт.');
}
function showWarning() {
  if(document.querySelector('#warning')) return;
  const {id,mode,follow}=pending;
  const p=patientById(id);
  const close=()=>{pending=null;modal.close();modal.remove();};
  const modal=el('dialog',{id:'warning','aria-labelledby':'warning-title',class:'modal'},
    el('h2',{id:'warning-title'},'Чувствительная история'),
    paragraph('В досье затрагивается тема «'+p.warning+'». Вы можете пропустить этот визит без потери очков или штрафа в кампании.'),
    el('div',{class:'button-row'},
      button('Открыть досье',()=>{close();openCase(id,mode,follow,true);},'primary'),
      button('Пропустить',()=>{close();skip(slot(),id);update(false);announce('История пропущена.');},'secondary'),
      button('Вернуться',close,'ghost')));
  modal.addEventListener('cancel',e=>{e.preventDefault();close();});
  root.append(modal);
  modal.showModal();
}
function currentButton(fallback) {
  const visit=slot().current;
  if(visit) return button([visit.result?'Открыть разбор':'Продолжить приём',icon('arrow')],()=>go('visit'),'primary');
  return fallback;
}
function personRow(p, opts={}) {
  const s=slot(), done=completed(s,p.id,opts.follow), hidden=locked(s,p.id);
  const status=hidden?'Закрыто':done?'В архиве':s.skipped.includes(p.id)?'Пропущен':opts.follow?'Повторная беседа':p.warning?'Чувствительная история':'Первичный приём';
  const onOpen=()=>{
    if(done) {archiveId=s.history.findIndex(r=>r.id===p.id && r.follow===Boolean(opts.follow));go('archive');}
    else if(!hidden) openCase(p.id,opts.mode||'free',Boolean(opts.follow));
  };
  return button([
    el('span',{class:'portrait-thumb'},hidden?icon('lock'):pic(portraitPath(p.id),'','')),
    el('span',{class:'person-name'},el('strong',null,hidden?'Закрытое досье № '+idFormat(p.id):p.name),
      el('small',null,hidden?'Открывается после '+((p.id-90)*3)+' первичных приёмов':p.job+' · '+ageText(p.age))),
    el('span',{class:'person-status'},status),icon(hidden?'lock':'chevron')
  ],onOpen,'person-row',{disabled:hidden});
}
function roomArt(variant,upgraded=false) {
  const s=slot();
  return el('div',{class:'room-art'},pic('./assets/'+variant+'.svg','Иллюстрация кабинета с креслами и большим окном','room-image',true),
    upgraded?el('div',{class:'furniture','aria-hidden':'true'},s.bought.map(item=>el('span',{class:'furniture-'+item}))):null);
}
function home() {
  const s=slot(), chapter=chapters[s.chapter], event=events[s.event];
  const queue=campaignIds(s).filter(id=>!completed(s,id) && !s.skipped.includes(id));
  const suggested=(queue.length?queue:patients.filter(p=>!locked(s,p.id)&&!completed(s,p.id)&&!s.skipped.includes(p.id)).slice(0,2).map(p=>p.id));
  const begin=()=>queue.length?openCase(queue[0],'campaign'):go(s.chapter<8?'campaign':'patients');
  return [
    el('section',{class:'hero'},el('div',{class:'hero-copy'},paragraph('НОЧНАЯ СМЕНА','eyebrow'),el('h1',null,'Тихий ',el('br'),'кабинет'),
      paragraph('Выслушивайте истории, замечайте важные детали и развивайте свою клинику.','hero-description'),
      el('div',{class:'button-row'},currentButton(button([s.history.length?'Продолжить смену':'Начать смену',icon('arrow')],begin,'primary')),
        button('Свободный режим',()=>{category='';go('patients');},'secondary'))),
      roomArt('evening',true)),
    el('div',{class:'dashboard-grid'},
      card('queue',el('div',{class:'section-head'},el('div',null,el('h2',null,'Ближайшие приёмы'),paragraph('Расписание смены','muted small')),
        button(['Все пациенты',icon('chevron')],()=>go('patients'),'text-button')),
        suggested.length?suggested.map(id=>personRow(patientById(id),{mode:queue.includes(id)?'campaign':'free'})):empty('Все открытые записи уже пройдены.')),
      card('chapter-card',el('div',{class:'section-head'},el('div',null,el('h2',null,'Кампания'),paragraph(chapter?'Глава '+(s.chapter+1)+' из 8':'Восемь глав завершены','muted small')),icon('layers')),
        el('h3',null,chapter?chapter[0]:endings[ending(s)][0]),
        paragraph(chapter?chapter[1]:'Историю можно пересмотреть в разделе кампании.','muted'),
        bar(s.chapter,8,'Пройдено глав'),button(['Открыть кампанию',icon('arrow')],()=>go('campaign'),'text-button'))),
    event?card('event',icon('calendar'),el('div',null,el('h2',null,event[0]),paragraph(event[1],'muted'))):null
  ];
}
function campaign() {
  const s=slot(), ch=chapters[s.chapter], finale=ending(s);
  if(finale) return [title('КАМПАНИЯ',endings[finale][0],endings[finale][1]),card('scene',roomArt('story')),card('stack',el('h2',null,'Решения по главам'),
    s.choices.map((choice,i)=>el('p',null,(i+1)+'. '+chapters[i][0]+' — '+chapters[i][6][choice][0])),button('Открыть свободный режим',()=>go('patients'),'primary'))];
  const [name,subject,ids,extra,speaker,text,choices]=ch;
  return [title('ГЛАВА '+(s.chapter+1)+' ИЗ 8',name,subject),
    card('scene',roomArt('story'),el('div',{class:'scene-copy'},paragraph(speaker,'eyebrow'),paragraph(text))),
    el('div',{class:'dashboard-grid'},card('queue',el('h2',null,'Записи на приём'),
      ids.map(id=>personRow(patientById(id),{mode:'campaign'})),
      extra?el('details',null,el('summary',null,'Дополнительный приём'),personRow(patientById(extra))):null),
      card('stack',el('h2',null,'Решение команды'),
        campaignReady(s)?choices.map(([choice],i)=>button(choice,()=>{
          if(decide(s,i)) {
            const consequence=choices[i][4];
            const reached=ending(s);
            if(reached && !s.credentials.includes(reached)) s.credentials.push(reached);
            update(true);announce(consequence);
          }
        },'choice')):paragraph('Завершите или пропустите чувствительные истории из расписания главы.','muted'))),
    eventPanel(s)];
}
function eventPanel(s) {
  const event=events[s.event];
  return event?card('event',icon('calendar'),el('div',null,el('h2',null,event[0]),paragraph(event[1]))):null;
}
function patientsScreen() {
  const s=slot();
  const search=el('input',{id:'patient-search',type:'search',placeholder:'Имя или профессия',value:filterName,on:{input:e=>{filterName=e.target.value;refresh();}}});
  const select=el('select',{id:'patient-filter',on:{change:e=>{category=e.target.value;refresh();}}},
    [['','Все досье'],['repeat','Повторные приёмы'],['open','Ещё не пройдены'],...categories.map(([x])=>[x,x])]
      .map(([value,label])=>el('option',{value,selected:value===category},label)));
  const results=el('div',{class:'queue results'});
  const total=paragraph('','small muted');
  function refresh() {
    const term=filterName.trim().toLocaleLowerCase('ru');
    const matches=patients.filter(p=>{
      if(term && (locked(s,p.id) || !(p.name+' '+p.job).toLocaleLowerCase('ru').includes(term))) return false;
      if(category==='repeat') return p.followup && completed(s,p.id);
      if(category==='open') return !locked(s,p.id) && !completed(s,p.id) && !s.skipped.includes(p.id);
      return !category || p.category===category;
    });
    total.textContent='Найдено: '+matches.length;
    results.replaceChildren(...(matches.length?matches.map(p=>personRow(p,{follow:category==='repeat'})):[empty('По этому запросу ничего не найдено.')]));
  }
  refresh();
  return [title('КАРТОТЕКА','Пациенты','Свободный режим: выберите досье и ведите беседу в своём темпе.'),
    card('stack',el('div',{class:'filters'},field('Поиск',search),field('Категория',select)),total,results)];
}
function library() {
  const search=el('input',{type:'search',placeholder:'Например, паника или сон',value:libraryTerm,on:{input:e=>{libraryTerm=e.target.value;refresh();}}});
  const list=el('div',{class:'reference-list'});
  function refresh(){
    const term=libraryTerm.trim().toLocaleLowerCase('ru');
    const matches=Object.values(reference).filter(x=>Object.values(x).join(' ').toLocaleLowerCase('ru').includes(term));
    list.replaceChildren(...(matches.length?matches.map(x=>el('details',{class:'ref-entry'},el('summary',null,x.title),paragraph(x.about),paragraph(x.distinguish,'muted'))):[empty('Совпадений нет.')]));
  }
  refresh();
  return [title('СПРАВОЧНИК','Энциклопедия','Краткие ориентиры к вымышленным случаям по терминологии МКБ‑11.'),
    card('stack',field('Поиск по статьям',search),list,external('Клиническое руководство МКБ‑11, ВОЗ',sources.who))];
}
function clinic() {
  const s=slot();
  return [title('ИНТЕРЬЕР','Клиника','Улучшения меняют кабинет и условия будущих бесед.'),
    card('clinic-scene',roomArt('morning',true),el('div',{class:'clinic-wallet'},el('span',null,'Бюджет клиники'),el('strong',null,s.balance+' ед.'))),
    el('div',{class:'item-grid'},rooms.map(item=>card('shop-item',
      el('h2',null,item.title),paragraph(item.effect,'muted'),button(s.bought.includes(item.id)?'Установлено':'Купить · '+item.cost,()=>{
        if(buy(s,item.id)) {update(false,'buy-'+item.id);announce('Улучшение установлено.');}
      },'secondary',{id:'buy-'+item.id,disabled:s.bought.includes(item.id)||s.balance<item.cost}))))];
}
function career() {
  const s=slot(), count=s.history.length, rank=level(s.xp), sound=s.history.filter(r=>r.safety===4).length;
  return [title('ПРАКТИКА','Карьера','Статистика текущего слота. Опыт растёт за завершённые приёмы и качественную работу.'),
    el('div',{class:'item-grid'},[['Уровень',rank],['Опыт',s.xp],['Приёмы',count],['Обоснованные гипотезы',s.history.filter(r=>r.correct).length],['Безопасная тактика',sound],['Средняя оценка',count?(s.history.reduce((sum,r)=>sum+r.score,0)/count).toFixed(1)+' / 20':'—']]
      .map(([label,value])=>card('metric',el('h2',null,label),el('strong',null,value)))),
    card('stack',el('h2',null,'До следующего уровня'),bar(s.xp%45,45,'Опыт до следующего уровня'),paragraph((45-s.xp%45)+' очков опыта','muted'))];
}
function badgeScreen(){
  const all=badges(slot());
  return [title('ПРАКТИКА','Достижения','Открыто '+all.filter(x=>x.done).length+' из '+all.length+'.'),
    el('div',{class:'item-grid badges'},all.map(x=>card(x.done?'unlocked':'',
      icon(x.hidden?'lock':x.done?'check':'award'),el('div',null,el('h2',null,x.hidden?'Скрытое достижение':x.name),
        x.hidden?paragraph('Условие пока закрыто.','muted small'):paragraph(x.condition+': '+Math.min(x.value,x.target)+' из '+x.target,'muted small')))))];
}
function note() {
  const s=slot();
  return [title('ЛИЧНОЕ','Блокнот','Для игровых догадок и вопросов. Здесь нельзя указывать реальные персональные или медицинские сведения.'),
    card('stack',field('Заметки текущего слота',el('textarea',{rows:14,maxlength:maxNote,value:s.note,placeholder:'Что стоит уточнить на следующем приёме?',on:{input:e=>{s.note=e.target.value;save();}}})),
      paragraph('Записывается на этом устройстве при вводе.','small muted'))];
}
function practice(record,step){
  if(!replay(slot(),record,step)){announce('Сначала завершите текущую встречу.');return;}
  view.topic=0;view.tab='talk';view.typingAction=-1;
  save();go('visit');
}
function archive(){
  const list=slot().history, selected=list[archiveId];
  return [title('ЖУРНАЛ','Архив приёмов','История решений и разбор завершённых бесед.'),
    selected?card('stack',button('← К списку приёмов',()=>{archiveId=null;draw(true);},'text-button'),
      el('h2',null,patientById(selected.id).name+(selected.follow?' · повторный приём':'')),resultView(patientById(selected.id),selected,step=>practice(selected,step))):null,
    !selected?list.length?card('queue',list.map((r,i)=>{
      const p=patientById(r.id);
      return button([pic(portraitPath(p.id),'','portrait-thumb'),el('span',{class:'person-name'},el('strong',null,p.name),el('small',null,r.follow?'Повторный визит':'Первичный визит')),
        tag(r.score+' / 20'),icon('chevron')],()=>{archiveId=i;draw(true);},'person-row');
    }).reverse()):empty('Здесь появятся завершённые приёмы.',button('К расписанию',()=>go('home'),'primary')):null];
}
function exportSave() {
  const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  const a=el('a',{href:url,download:'nocturne-iv-save.json'});
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  announce('Файл сохранения подготовлен.');
}
function confirmAction(heading,description,label,act){
  const done=()=>{dialog.close();dialog.remove();};
  const dialog=el('dialog',{class:'modal','aria-labelledby':'confirm-label'},
    el('h2',{id:'confirm-label'},heading),paragraph(description),
    el('div',{class:'button-row'},button('Отмена',done,'secondary'),button(label,()=>{done();act();},'primary')));
  dialog.addEventListener('cancel',e=>{e.preventDefault();done();});
  root.append(dialog);dialog.showModal();
}
function settings() {
  const s=slot();
  const input=el('input',{type:'file',accept:'.json,application/json',on:{change:async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try {
      if(file.size>maxSaveBytes) throw new Error('Файл превышает 512 КБ.');
      const incoming=parseSave(await file.text());
      confirmAction('Импорт сохранения','Импорт заменит три локальных слота данными из файла.','Заменить слоты',()=>{
        state={...incoming,adult:state.adult};archiveId=null;update(true);announce('Сохранение загружено.');
      });
    } catch {announce('Импорт отклонён. Выберите сохранение NOCTURNE IV размером до 512 КБ.');}
    e.target.value='';
  }}});
  const toggle=(key,label)=>el('label',{class:'toggle'},el('span',null,label),el('input',{type:'checkbox',checked:state[key],id:'opt-'+key,on:{change:e=>{state[key]=e.target.checked;update(false,'opt-'+key);}}}));
  return [title('ПАРАМЕТРЫ','Настройки'),
    card('stack',el('h2',null,'Слоты сохранения'),el('div',{class:'slot-grid'},state.slots.map((item,i)=>button([
      el('strong',null,'Слот '+(i+1)),el('small',null,item.history.length+' приёмов'),i===state.active?tag('Активен'):null
    ],()=>{state.active=i;archiveId=null;view.topic=0;view.tab='talk';update(false,'slot-'+i);},'slot-card',{id:'slot-'+i,'aria-pressed':String(i===state.active)}))),
      s.current && !s.current.result?button('Отложить текущий приём',()=>confirmAction('Отложить приём?','Вопросы этого приёма будут сброшены. Пациент останется доступен в расписании.','Отложить',()=>{s.current=null;update();}),'secondary'):null),
    card('stack',el('h2',null,'Оформление'),toggle('motion','Плавные переходы'),toggle('typing','Эффект печатания'),
      button(state.theme==='light'?'Включить тёмную тему':'Включить светлую тему',()=>{state.theme=state.theme==='light'?'dark':'light';update(false,'settings-theme');},'secondary',{id:'settings-theme'})),
    card('stack',el('h2',null,'Локальные данные'),paragraph('Экспорт содержит три игровых слота и заметки. Файл остаётся на вашем устройстве.','muted'),
      button([icon('download'),'Экспортировать сохранение'],exportSave,'secondary'),field('Импортировать сохранение',input),
      button('Удалить все игровые данные',()=>confirmAction('Удалить игровые данные?','Три локальных слота, настройки и резервная копия будут удалены из этого браузера.','Удалить',()=>{
        if(!erase()) {announce('Удаление не удалось.');return;}
        state=defaultSave();archiveId=null;go('home');announce('Локальные игровые данные удалены.');
      }),'danger')),
    card('stack',el('h2',null,'Офлайн и установка'),
      paragraph('После первого открытия дождитесь сообщения о готовности игры к работе офлайн. Для установки откройте меню браузера. Safari на iPhone: «Поделиться» → «На экран Домой».','muted'),
      external('Руководство Apple',sources.apple),swUpdate?button('Применить обновление игры',()=>swUpdate.postMessage('activate'),'secondary'):null)];
}
function about() {
  return [title('NOCTURNE IV','Об игре','«Тихий кабинет» — художественная новелла о вымышленной клинике. Все герои и документы придуманы.'),
    card('stack',el('h2',null,'Предупреждения'),paragraph('18+. Истории затрагивают болезни, утрату, травматический опыт и употребление алкоголя. Чувствительные истории отмечены до открытия и доступны для пропуска без штрафа.'),
      paragraph('Игровые действия относятся к персонажам. Здесь нет услуг по оценке здоровья, назначений и дозировок.')),
    card('stack',el('h2',null,'Конфиденциальность'),paragraph('Прогресс, настройки и блокнот записываются локально в браузере. В игре нет аккаунтов, аналитики, формы связи и отправки заметок. Не вводите реальные персональные и медицинские сведения. Экспорт и удаление доступны в настройках.'),
      paragraph('При размещении на GitHub Pages хостинг может регистрировать IP-адрес посетителя в целях безопасности.'),external('Документация GitHub Pages',sources.hosting)),
    card('stack',el('h2',null,'Источники'),paragraph('В справочнике используются обобщённые описания из терминологии МКБ‑11. Служебные гипотезы вроде «Данных пока недостаточно» относятся к механике. Российский рубрикатор использует собственные редакции, поэтому коды из него в игровые выводы не перенесены.'),
      external('ВОЗ — клиническое руководство МКБ‑11',sources.who),
      external('ВОЗ — браузер МКБ',sources.icd),external('Рубрикатор клинических рекомендаций Минздрава России',sources.ministry),
      paragraph('Иллюстрации и текст созданы для игры. Шрифт берётся из системы пользователя. Звуков и музыки в игре нет.','muted'))];
}
function screen(){
  if(route==='visit' || route==='record') {
    const s=slot();
    if(!s.current) return empty('Активного приёма пока нет.',button('К расписанию',()=>go('home'),'primary'));
    return renderVisit({route,s,p:patientById(s.current.id),v:s.current,view,update,draw,go,announce,
      motion:state.motion,typing:state.typing,replay:step=>practice(s.current,step),leave:()=>{s.current=null;save();go('home');}});
  }
  return {home,campaign,patients:patientsScreen,library,clinic,career,badges:badgeScreen,note,archive,settings,about}[route]();
}
window.addEventListener('popstate',()=>{
  route=Object.hasOwn(routes,location.hash.slice(1))?location.hash.slice(1):'home';
  pending=null;draw(true);
});
window.addEventListener('storage',e=>{
  if(e.key==='nocturne-iv:v1') announce('Сохранение изменилось в другом окне. Обновите страницу для синхронизации.');
});
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault();
  document.querySelector('#main')?.focus();
});
draw();
if(loaded.message) announce(loaded.message);

if('serviceWorker' in navigator && location.protocol!=='file:') {
  let first=Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(first) location.reload();
    else {first=true;announce('Игра доступна офлайн.');}
  });
  navigator.serviceWorker.register('./sw.js').then(registration=>{
    function offer(worker){
      if(!worker)return;
      swUpdate=worker;
      announce('Обновление готово. Применить можно в настройках.');
      if(route==='settings') draw();
    }
    if(registration.waiting) offer(registration.waiting);
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{
        if(worker.state==='installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
  }).catch(()=>announce('Офлайн-копия пока недоступна.'));
}
