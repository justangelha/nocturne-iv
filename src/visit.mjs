import {ask, consent, evidenceFor, evidenceText, evidenceTopic, finish, hasAction, openQuestions, pause, questionFor, readDocument} from './engine.mjs';
import {interviewFor, portraitPath, topics} from './cases.mjs';
import {reference, titleOf, tactics} from './reference.mjs';
import {el, icon, button, tag, pic, paragraph, title, card, bar, ageText} from './ui.mjs';

const roles={check:'Проверить как альтернативу',possible:'Возможно, оба состояния присутствуют',both:'Считаю, что обе версии обоснованы'};
const areas=['Когда и как часто','Что происходит','Что изменилось в жизни','Чем отличаются другие ситуации'];
const metricLabels=[['Доверие','trust'],['Напряжение','tension']];
const modes={talk:'Беседа',assessment:'Решение'};
function bubble(name,text,style='',animated=false){
  return el('div',{class:'bubble '+style+(animated?' typing-in':'')},el('span',{class:'speaker'},name),paragraph(text));
}
function exchange(p,v,action,animated=false) {
  const [kind,id]=action;
  const scene=interviewFor(v);
  if(kind==='q'){
    const q=questionFor(v,id);
    return [bubble('Вы',q.question,'doctor'),bubble(p.name,q.answer,'patient',animated)];
  }
  if(kind==='d')return bubble(scene.docs[id].title,scene.docs[id].text,'document',animated);
  if(kind==='p')return bubble('Пауза','Вы дали собеседнику время собраться с мыслями.','document');
  if(kind==='w')return bubble('Карта','Собеседник попросил отложить запрос до конца разговора.','document');
  if(kind==='c')return bubble('Карта','Получено согласие на просмотр записи «'+scene.docs[1].title+'».','document');
  return bubble('Карта','Вы отложили запрос и оставили решение за пациентом.','document');
}
function transcript(p,v,animated=-1){
  const scene=interviewFor(v);
  return [bubble(p.name,scene.opening,'patient'),v.actions.map((action,i)=>exchange(p,v,action,i===animated))];
}
function patientPanel({p,v,go}){
  const expression=v.tension>=5?'tense':v.trust>=5?'open':'neutral';
  return card('patient-panel',pic(portraitPath(p.id,expression),'Стилизованный портрет: '+p.name,'patient-picture',true),
    el('div',{class:'patient-info'},paragraph(p.job,'eyebrow'),el('h2',null,p.name),paragraph(ageText(p.age),'muted small'),
      metricLabels.map(([label,key])=>el('div',{class:'metric-bar'},el('span',null,label),bar(v[key],8,label),el('small',null,v[key]+' / 8'))),
      button([icon('archive'),'Медицинская карта'],()=>go('record'),'secondary')));
}
function hints(ctx){
  const {p,v,update}=ctx;
  const scene=interviewFor(v);
  const known=evidenceFor(v);
  const missing=scene.coverage.findIndex(keys=>!keys.some(key=>known.includes(key)));
  const next=missing>=0?areas[missing]:'Чем отличается другая версия?';
  return el('details',{class:'card hints',open:v.hints>0},el('summary',null,'Подсказки'),
    v.hints>0?paragraph('Попробуйте уточнить, что осталось неясным. '+next):null,
    v.hints>1?paragraph(p.gap):null,
    v.hints>2?paragraph('Возможная версия — '+p.expected.map(titleOf).join(' и ')+'. '+p.analysis):null,
    v.hints<3?button('Открыть подсказку '+(v.hints+1),()=>{v.hints++;update(false,'next-hint');},'secondary',{id:'next-hint'}):null);
}
function speech(ctx) {
  const {p,s,v,view,update,draw,announce}=ctx;
  const scene=interviewFor(v);
  const all=openQuestions(v);
  const last=v.actions.filter(a=>a[0]==='q').at(-1)?.[1];
  const options=all.filter(q=>q.topic===view.topic);
  const suggested=options.find(q=>q.requires===last&&q.branch===0);
  const ordered=suggested?[suggested,...options.filter(q=>q!==suggested)]:options;
  const pending=scene.questions.filter(q=>q.topic===view.topic&&!hasAction(v,'q',q.id));
  const available=evidenceFor(v);
  const missing=areas.filter((_,i)=>!scene.coverage[i].some(key=>available.includes(key)));
  const feed=el('div',{class:'chat',tabindex:'0','aria-label':'История разговора'},transcript(p,v,ctx.typing?view.typingAction:-1));
  queueMicrotask(()=>{if(feed.isConnected)feed.scrollTop=feed.scrollHeight;});
  function choose(q){
    if(!ask(v,s,q.id)){announce('Пока собеседнику трудно об этом говорить. Попробуйте сменить тему или предложить паузу.');return;}
    view.typingAction=v.actions.length-1;
    const next=openQuestions(v);
    if(!next.some(x=>x.topic===view.topic))view.topic=next[0]?.topic??view.topic;
    update(false,'topic-'+view.topic);
  }
  const visibleTopics=topics.map((name,i)=>({name,i})).filter(({i})=>scene.questions.some(q=>q.topic===i));
  return card('talk',el('div',{class:'section-head'},el('h2',null,'Беседа'),tag(v.actions.filter(a=>a[0]==='q').length+' вопросов')),
    v.previous?el('details',null,el('summary',null,'Записи до обновления игры'),v.previous.map(x=>paragraph(x,'small'))):null,
    feed,
    ctx.typing&&view.typingAction>=0?button('Показать реплику сразу',()=>{view.typingAction=-1;draw(false,'topic-'+view.topic);},'text-button'):null,
    el('div',{class:'topics','aria-label':'Темы беседы'},visibleTopics.map(({name,i})=>button(name,()=>{view.topic=i;view.typingAction=-1;draw(false,'topic-'+i);},
      i===view.topic?'selected':'',{id:'topic-'+i,'aria-pressed':String(i===view.topic)}))),
    el('div',{class:'choice-list'},ordered.map(q=>button(q.question,()=>choose(q),'choice',{id:'q-'+q.id})),
      !ordered.length?paragraph(!all.length?'Вы обсудили все доступные вопросы. Можно перейти к решению.':pending.length?'Другие вопросы появятся после уточнений в соседних темах.':'Здесь пока всё. Выберите другую тему.','muted small'):null),
    el('div',{class:'button-row'},
      button('Предложить паузу',()=>{if(pause(v,s)){view.typingAction=-1;update(false,'topic-'+view.topic);announce('Вы сделали паузу.');}},'secondary',{disabled:hasAction(v,'p')}),
      button('Перейти к решению',()=>changeTab(ctx,'assessment'),'text-button')),
    el('details',{class:'summary-list'},el('summary',null,'Что уже известно'),
      available.map(key=>paragraph(evidenceTopic(v,key)+' · '+evidenceText(v,key),'small')),
      missing.length?paragraph('Стоит уточнить — '+missing.join(', ').toLowerCase()+'.','small muted'):paragraph('Вы затронули все основные вопросы.','small muted')));
}
function changeTab(ctx,tab){
  ctx.view.tab=tab;ctx.view.typingAction=-1;ctx.draw(false,'tab-'+tab);
}
function chart(ctx){
  const {s,p,v,update,go,announce}=ctx;
  const scene=interviewFor(v);
  const [first,second]=scene.docs;
  const read=id=>{if(readDocument(v,s,id))update(false,'back-visit');};
  const consentView=()=>{
    if(hasAction(v,'n'))return paragraph(hasAction(v,'q',110)?'Мира не хочет показывать переписку на телефоне. Вы можете опереться на её рассказ.':'Вы решили оставить запись закрытой.','muted');
    if(hasAction(v,'c'))return [paragraph('Пациент согласился посмотреть запись вместе с вами.','small muted'),button('Открыть запись',()=>read(1),'secondary')];
    if(v.result)return paragraph('Вы оставили эту запись закрытой.','muted');
    return [paragraph('Объясните, зачем нужна запись. '+p.gap,'muted'),
      hasAction(v,'w')?paragraph('Пациент попросил сначала немного поговорить.','muted'):null,
      el('div',{class:'button-row'},button('Спросить согласие',()=>{
        if(!consent(v,s,true))announce('Пока рано. Можно вернуться к запросу после разговора.');
        update(false,'back-visit');
      },'primary'),button('Оставить закрытой',()=>{consent(v,s,false);update(false,'back-visit');},'secondary'))];
  };
  return [title('ДОСЬЕ','Медицинская карта',p.name+' · '+ageText(p.age)+' · '+p.job),
    card('stack',button('← К приёму',()=>go('visit'),'text-button',{id:'back-visit'}),paragraph(p.bio),
      v.follow?paragraph('Повторная встреча. '+scene.opening):null),
    card('stack',el('h2',null,first.title),tag('Уже в карте'),
      hasAction(v,'d',0)?paragraph(first.text):v.result?paragraph('Запись осталась закрытой.','muted'):button('Прочитать запись',()=>read(0),'secondary')),
    card('stack',el('h2',null,second.title),tag(hasAction(v,'d',1)?'Просмотрено':'По согласованию с пациентом'),
      hasAction(v,'d',1)?paragraph(second.text):consentView()),
    card('stack',el('h2',null,'Из беседы'),v.actions.some(a=>a[0]==='q')?
      v.actions.filter(a=>a[0]==='q').map(a=>el('div',{class:'option-review'},el('h4',null,questionFor(v,a[1]).question),paragraph(questionFor(v,a[1]).answer))):
      paragraph('Здесь появятся ответы на ваши вопросы.','muted')),
    card('stack',el('h2',null,'Что ещё можно уточнить'),paragraph(p.gap),paragraph('Уточнение можно обсудить на приёме. Если сведений недостаточно, оставьте вопрос открытым.','small muted'))];
}
function choice(label,fn,pressed,id) {
  return button([el('span',{class:'check-square','aria-hidden':'true'},pressed?icon('check'):null),label],fn,'choice',{id,'aria-pressed':String(pressed)});
}
function assessment(ctx) {
  const {p,v,update,announce}=ctx;
  const scene=interviewFor(v);
  const [main,second]=v.selected;
  const other=p.options.filter(x=>x!==main&&!['hold','none'].includes(x));
  const evidence=evidenceFor(v);
  const select=(key,additional)=>{
    if(additional) {
      v.selected=second===key?[main]:[main,key];
      v.role='check';
    } else {
      v.selected=[key];
      v.role='check';
    }
    update(false,(additional?'alt-':'hyp-')+key);
  };
  function mark(key){
    if(v.evidence.includes(key))v.evidence=v.evidence.filter(x=>x!==key);
    else if(v.evidence.length<3)v.evidence.push(key);
    else {announce('Уже выбрано три сведения. Снимите одну отметку, чтобы заменить её.');return;}
    update(false,'evidence-'+key);
  }
  const actionText={
    plan:'Обсудить с пациентом, что изменилось за последнее время, и договориться о следующей встрече.',
    medical:'Уточнить обстоятельства на очной встрече с медицинской командой.',
    urgent:'Пригласить дежурную команду прямо сейчас и оставаться рядом до передачи.',
    observe:'Договориться, что ещё стоит выяснить, и вернуться к вопросу позже.'
  };
  const last=scene.questions.filter(q=>q.topic===6 && !q.branch).at(-1);
  const boundary=v.id===3&&!v.follow&&hasAction(v,'q',34)?questionFor(v,34).answer:
    v.id===1&&!v.follow&&hasAction(v,'q',31)?questionFor(v,31).answer:
    v.id===2&&!v.follow&&hasAction(v,'q',30)?questionFor(v,30).answer:
    last && hasAction(v,'q',last.id)?last.answer:null;
  const goal=scene.questions.find(q=>q.answer===scene.goal);
  const ownGoal=goal&&hasAction(v,'q',goal.id)?scene.goal:null;
  return card('stack assessment',el('h2',null,'Рабочие гипотезы'),
    el('fieldset',{class:'stack'},el('legend',null,'Что лучше объясняет историю?'),
      p.options.map(key=>choice(titleOf(key),()=>select(key,false),main===key,'hyp-'+key))),
    main&&!['hold','none'].includes(main)?el('fieldset',{class:'stack'},el('legend',null,'Дополнительная версия'),
      paragraph('Можно добавить ещё одну гипотезу или оставить только ведущую.','muted small'),
      other.map(key=>choice(titleOf(key),()=>select(key,true),second===key,'alt-'+key)),
      second?el('div',{class:'stack'},el('h3',null,'Как вы её рассматриваете?'),
        Object.entries(roles).map(([key,label])=>choice(label,()=>{v.role=key;update(false,'role-'+key);},v.role===key,'role-'+key))):null):null,
    el('fieldset',{class:'stack'},el('legend',null,'На чём основан ваш вывод?'),
      paragraph('Выберите до трёх сведений. Важны сама проблема, отличие от другой версии и обстоятельства, которые могут изменить вывод.','muted small'),
      tag('Выбрано '+v.evidence.length+' из 3'),
      evidence.length?evidence.map(key=>choice([el('strong',null,evidenceTopic(v,key)),paragraph(evidenceText(v,key),'small')],()=>mark(key),v.evidence.includes(key),'evidence-'+key)):
        paragraph('Сначала можно поговорить с пациентом или открыть карту.','muted small')),
    el('fieldset',{class:'stack'},el('legend',null,'Что делать дальше?'),
      ownGoal?paragraph(p.name+' — «'+ownGoal+'»','muted'):null,
      Object.entries(tactics).map(([key,[label]])=>choice([el('strong',null,label),el('small',null,actionText[key])],
        ()=>{v.tactic=key;update(false,'tactic-'+key);},v.tactic===key,'tactic-'+key))),
    el('fieldset',{class:'stack'},el('legend',null,'Что передать коллегам?'),
      boundary?paragraph(p.name+' — «'+boundary+'»'):paragraph('Уточните, что пациенту важно оставить между вами.','muted small'),
      [['ask','Обсудить вместе, кому и что можно передать'],['keep','Оставить запись в кабинете и вернуться к вопросу позже'],['send','Отправить полную карту по служебной просьбе']].map(([key,label])=>
        choice(label,()=>{v.privacy=key;update(false,'privacy-'+key);},v.privacy===key,'privacy-'+key))),
    button(['Завершить приём',icon('arrow')],()=>{if(finish(ctx.s)){ctx.view.typingAction=-1;update(true);}},'primary',{disabled:!main||!v.tactic||!v.privacy}),
    !main||!v.tactic||!v.privacy?paragraph('Для завершения выберите гипотезу, следующий шаг и решение о передаче сведений.','small muted'):null);
}
function feedback(p,v){
  const scene=interviewFor(v);
  const [main,second]=v.selected;
  const known=evidenceFor(v);
  const missing=areas.filter((_,i)=>!scene.coverage[i].some(k=>known.includes(k)));
  const matches=keys=>v.evidence.some(x=>keys.includes(x));
  const support=main==='hold'?scene.coverage[0]:scene.coverage[1];
  const explanations=[
    matches(support)?'Вы отметили сведения, которые помогают понять течение или характер проблемы.':'Найдите в беседе конкретное описание проблемы или её течения.',
    matches(scene.coverage[3])?'Вы нашли деталь для сравнения версий.':'Сравните версии по ответам из раздела «Уточнения».',
    matches([...scene.context,...scene.coverage[2],'d0','d1'])?'Вы учли обстоятельства, влияние на жизнь или запись из карты.':'Добавьте обстоятельства, последствия или сведения из карты.'
  ];
  let diagnosis=p.analysis;
  if(main==='hold'&&v.cautious)diagnosis='Вы оставили вопрос открытым. '+p.gap;
  else if(p.expected.includes(main)&&second&&!p.expected.includes(second)&&v.role!=='check'){
    diagnosis='Вы распознали основную проблему. Для вывода о втором расстройстве не хватает самостоятельных признаков. '+p.gap;
    if(p.id===3&&second==='gad')diagnosis='Вы верно заметили связь тревоги и повторных проверок. Мира беспокоится и о работе мужа, но это пока не подтверждает отдельное тревожное расстройство. Уточните, как часто и как долго она переживает о разных вещах, когда мастерская закрыта.';
  } else if(p.expected.includes(main)&&p.expected.length===2&&v.judgment<4)diagnosis='Вы заметили одну часть истории. Вторая тоже требует самостоятельного объяснения. '+p.analysis;
  else if(p.expected.includes(main)&&v.judgment<4)diagnosis='Версия совпала с разбором. Чтобы уверенно её обосновать, уточните, что происходит и чем отличаются другие ситуации.';
  else if(v.judgment===4&&v.role==='check'&&second)diagnosis='Вы оставили вторую версию для проверки. '+p.analysis;
  return [
    el('h3',null,'Сбор сведений · '+v.inquiry+' / 4'),paragraph(missing.length?'Осталось уточнить — '+missing.join(', ').toLowerCase()+'.':'Вы выяснили течение, характер переживаний, влияние на жизнь и важные различия.'),
    el('h3',null,'Гипотеза · '+v.judgment+' / 4'),paragraph(diagnosis),
    el('h3',null,'Обоснование · '+v.reasoning+' / 3'),el('ul',null,explanations.map(x=>el('li',null,x))),
    el('h3',null,'Безопасность · '+v.safety+' / 4'),paragraph('Ваш выбор — '+tactics[v.tactic][0]+'. '+(v.safety===4?'Этот шаг отвечает обстоятельствам истории.':'В этой истории важно было выбрать другой шаг. '+tactics[p.tactic][1])),
    el('h3',null,'Этика · '+v.ethics+' / 5'),paragraph(v.privacy==='send'?'Полная карта передана без согласования с пациентом.':v.privacy==='keep'?'Вы оставили запись в кабинете.':'Вы предложили согласовать передачу сведений с пациентом.'),
    v.penalty<0?paragraph('После давления пациенту стало труднее говорить. Уточнение с извинением могло восстановить контакт.','muted'):null,
    el('h3',null,'Что ещё спросить'),paragraph(p.gap),
    el('details',{class:'ref-entry'},el('summary',null,'Ваши аргументы'),v.evidence.length?v.evidence.map(key=>paragraph(evidenceTopic(v,key)+' · '+evidenceText(v,key))):paragraph('Вы не отметили сведения для обоснования.')),
    el('details',{class:'ref-entry'},el('summary',null,'Вся беседа и просмотренные записи'),transcript(p,v)),
    v.previous?el('details',null,el('summary',null,'Записи до обновления'),v.previous.map(x=>paragraph(x))):null
  ];
}
export function resultView(p,data,replay){
  const result=data.result?{...data,...data.result}:data;
  const old=!result.actions;
  const scores=[['Сбор сведений',result.inquiry,4],['Обоснование',result.reasoning,3],['Безопасность',result.safety,4],['Этика',result.ethics,5]];
  if(!old)scores.unshift(['Гипотеза',result.judgment,4]);
  const altExplain=id=>{
    if(p.expected.includes(id))return p.analysis;
    if(id==='hold')return 'Если ключевые сведения ещё недоступны, можно уточнить детали. '+p.gap;
    if(p.id===3&&id==='gad')return 'Мира переживает из-за работы мужа, но может надолго отвлечься от этой темы. Повторные проверки связаны с конкретными опасениями. Для отдельной версии важно уточнить, как широко распространяется тревога.';
    if(p.id===3&&id==='psy')return 'Мира понимает, что выключила печь, и сама удивлена, что её тянет обратно. Стоит уточнить, насколько она верит в опасность в разные моменты.';
    return reference[id].distinguish+' '+p.analysis;
  };
  const steps=old?[]:result.actions.map((a,i)=>({a,i})).filter(({a})=>a[0]==='q');
  return el('div',{class:'stack result'},
    el('div',{class:'section-head'},el('strong',{class:'score'},result.score+' / 20'),tag(result.practice?'Тренировка':result.correct?'Гипотеза обоснована':result.cautious?'Осторожное решение':'Есть что уточнить')),
    el('div',{class:'score-grid'},scores.map(([name,n,total])=>el('div',null,el('small',null,name),el('strong',null,n+' / '+total)))),
    el('h3',null,'Ваш выбор'),paragraph(result.selected.map(titleOf).join(' и ')+(result.selected.length===2&&!old?' · '+roles[result.role]:'')),
    el('h3',null,'Разбор истории'),paragraph(p.expected.map(titleOf).join(' и ')),paragraph(p.analysis,'muted'),
    old?paragraph('Этот приём сохранён с оценкой по прежним правилам.','small muted'):feedback(p,result),
    el('details',{class:'ref-entry'},el('summary',null,'Сравнить все версии'),p.options.map(key=>el('div',{class:'option-review'},
      el('h4',null,titleOf(key)),paragraph(altExplain(key),'muted small')))),
    replay?el('details',{class:'ref-entry'},el('summary',null,'Переиграть без начисления опыта и денег'),
      button('Начать сначала',()=>replay(0),'secondary'),steps.map(({a,i})=>button('Вернуться к вопросу «'+questionFor(result,a[1]).question+'»',()=>replay(i),'choice'))):null);
}
export function renderVisit(ctx){
  const {p,v,view,go,leave}=ctx;
  if(ctx.route==='record')return chart(ctx);
  if(v.result)return [title('АРХИВ ПРИЁМА','Разбор случая',p.name),card('stack',resultView(p,v,ctx.replay)),
    button(['Закончить разбор',icon('arrow')],leave,'primary'),button('Медицинская карта',()=>go('record'),'secondary')];
  return [
    title(v.practice?'ТРЕНИРОВКА':v.follow?'ПОВТОРНЫЙ ПРИЁМ':'ПРИЁМ '+String(p.id).padStart(3,'0'),v.follow?'Повторная беседа':'Приём пациента'),
    el('div',{class:'consult-grid'},patientPanel(ctx),el('div',{class:'consult-work'},
      el('div',{class:'tabs','aria-label':'Этапы приёма'},Object.entries(modes).map(([key,label])=>button(label,()=>changeTab(ctx,key),
        view.tab===key?'selected':'',{id:'tab-'+key,'aria-pressed':String(view.tab===key)}))),
      view.tab==='assessment'?assessment(ctx):speech(ctx),hints(ctx)))
  ];
}
