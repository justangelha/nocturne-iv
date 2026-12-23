import {ask, evidenceFor, finish, pause, readDocument, repair, hasRoom} from './engine.mjs';
import {portraitPath} from './cases.mjs';
import {reference, titleOf, topics, tactics} from './reference.mjs';
import {el, icon, button, tag, pic, paragraph, title, card, bar, ageText} from './ui.mjs';

const phases={talk:'Беседа',assessment:'Решение'};
const metrics=[['Доверие','trust'],['Напряжение','tension']];
const evidenceLabels={q0:'Обращение',q1:'Время',q2:'Переживания',q3:'Повседневность',q4:'Обстоятельства',q5:'Различия',q6:'Границы',d0:'Направление',d1:'Обследование'};
const actionLabels=['Открытый вопрос','Уточнение','Директивный вопрос'];

function evidenceText(p,key) {
  if(key==='d0') return p.opening+' '+p.bio;
  if(key==='d1') return p.document;
  return p.facts[Number(key.slice(1))];
}
function bubble(who,text,style='',animated=false) {
  return el('div',{class:'bubble '+style+(animated?' typing-in':'')},el('span',{class:'speaker'},who),paragraph(text));
}

function actionsFor(ctx) {
  const {p,v,view,typing}=ctx;
  const first=v.follow ? p.followup : p.opening;
  const feed=[bubble(p.name,first,'patient')];
  v.actions.forEach(([kind,index,approach,disclosed],i)=>{
    const animated=typing && view.typingAction===i;
    if(kind==='q') {
      feed.push(bubble('Вы',p.dialogue[index].questions[approach],'doctor'));
      const response=disclosed ? p.dialogue[index].replies[approach] :
        index===6 && approach!==2 ? 'Я пока не готов к этому обсуждению. '+p.facts[6] : p.dialogue[index].replies[2];
      feed.push(bubble(p.name,response,'patient',animated));
    }
    if(kind==='p') {
      feed.push(bubble('Вы','Можно остановиться и вернуться к разговору, когда вам удобно.','doctor'));
      feed.push(bubble(p.name,'Спасибо за паузу. '+p.facts[4],'patient',animated));
    }
    if(kind==='r') {
      feed.push(bubble('Вы','Давайте вернёмся к отложенному вопросу, если вы согласны.','doctor'));
      const prior=v.actions.slice(0,i).filter(a=>a[0]==='q'&&!a[3]&&a[2]!==2);
      feed.push(bubble(p.name,prior.length?prior.map(a=>p.facts[a[1]]).join(' '):'Можем продолжить. '+p.facts[1],'patient',animated));
    }
    if(kind==='d') feed.push(bubble('Медицинская карта',evidenceText(p,'d'+index),'document',animated));
  });
  return feed;
}
function patientPanel({p,v,go}) {
  const expression = v.tension>=5?'tense':v.trust>=5?'open':'neutral';
  return card('patient-panel',pic(portraitPath(p.id,expression),'Стилизованный портрет: '+p.name,'patient-picture',true),
    el('div',{class:'patient-info'},paragraph(p.job,'eyebrow'),el('h2',null,p.name),paragraph(ageText(p.age)+' · '+p.trait,'muted small'),
      metrics.map(([label,key])=>el('div',{class:'metric-bar'},el('span',null,label),bar(v[key],8,label),el('small',null,v[key]+' / 8'))),
      button([icon('archive'),'Медицинская карта'],()=>go('record'),'secondary')));
}
function clues(ctx) {
  const {p,v,update,announce}=ctx;
  return card('stack hints',el('h2',null,'Подсказки'),paragraph('Первая подсказка без штрафа. Каждая следующая снижает оценку на один балл.','muted small'),
    v.hints>0?paragraph('1. Проверьте течение, влияние на обычные дела и альтернативы.'):null,
    v.hints>1?paragraph('2. Сравните эти сведения: '+p.facts[1]+' '+p.facts[5]):null,
    v.hints>2?paragraph('3. Рабочий ориентир: '+p.expected.map(titleOf).join(' и ')+'. '+p.analysis):null,
    v.hints<3?button('Открыть подсказку '+(v.hints+1),()=>{v.hints++;update(false,'next-hint');announce('Подсказка открыта.');},'secondary',{id:'next-hint'}):null);
}
function speech(ctx) {
  const {s,p,v,view,update,draw,announce}=ctx;
  const feed=el('div',{class:'chat',tabindex:'0','aria-label':'История разговора'},actionsFor(ctx));
  const asked=v.actions.filter(a=>a[0]==='q').map(a=>a[1]);
  const active=view.topic;
  const talk=(action,id)=>{
    if(!action())return;
    view.typingAction=v.actions.length-1;
    update(false,id);
    const chat=document.querySelector('.chat');
    if(chat) chat.scrollTop=chat.scrollHeight;
  };
  if(v.actions.length) queueMicrotask(()=>{if(feed.isConnected) feed.scrollTop=feed.scrollHeight;});
  return card('talk',el('div',{class:'section-head'},el('h2',null,'Беседа'),tag(asked.length+' из 7 тем')),
    feed,
    ctx.typing && view.typingAction>=0?button('Показать реплику сразу',()=>{view.typingAction=-1;draw(false,'topic-'+active);},'text-button'):null,
    el('div',{class:'topics','aria-label':'Темы беседы'},topics.map(([name],i)=>button(name,()=>{view.topic=i;view.typingAction=-1;draw(false,'topic-'+i);},
      active===i?'selected':'', {id:'topic-'+i,'aria-pressed':String(active===i)}))),
    el('div',{class:'choice-list'},
      asked.includes(active)?paragraph('Эту тему уже обсудили. Выберите другую или вернитесь к отложенным вопросам после паузы.','muted small'):
        p.dialogue[active].questions.map((q,i)=>button([el('small',null,actionLabels[i]),q],()=>talk(()=>ask(v,s,active,i),'topic-'+active),'choice')),
      el('div',{class:'button-row'},
        button('Предложить паузу',()=>talk(()=>pause(v,s),'topic-'+active),'secondary',{disabled:v.actions.some(a=>a[0]==='p')}),
        v.actions.some(a=>a[0]==='p') && v.actions.some(a=>a[0]==='q'&&!a[3]) ?
          button('Вернуться к отложенному',()=>{
            if(!repair(v,s)) {announce('Для этого уточнения сначала укрепите доверие.');return;}
            view.typingAction=v.actions.length-1;update(false,'topic-'+active);
          },'secondary',{disabled:v.actions.some(a=>a[0]==='r')}):null)));
}
function changeTab(ctx,tab) {
  ctx.view.tab=tab;ctx.view.typingAction=-1;ctx.draw(false,'tab-'+tab);
}
function assessment(ctx) {
  const {p,v,s,update,announce}=ctx;
  const choose=(selection,key,max,target)=>{
    const index=selection.indexOf(key);
    if(index>=0) selection.splice(index,1);
    else if(selection.length<max) selection.push(key);
    else {announce('Можно выбрать до '+max+' вариантов.');return;}
    update(false,target);
  };
  const hasEvidence=evidenceFor(v);
  return card('stack assessment',
    el('h2',null,'Дифференциальная оценка'),
    paragraph('Выберите до двух совместимых гипотез и сведения в их обоснование. При неопределённости можно оставить вопрос открытым.','muted'),
    el('fieldset',{class:'stack'},el('legend',null,'Рабочие гипотезы'),p.options.map(key=>button(
      [el('span',{class:'check-square','aria-hidden':'true'},v.selected.includes(key)?icon('check'):null),titleOf(key)],
      ()=>choose(v.selected,key,2,'hyp-'+key),'choice',{id:'hyp-'+key,'aria-pressed':String(v.selected.includes(key))}))),
    el('fieldset',{class:'stack'},el('legend',null,'Обоснование · до трёх сведений'),
      hasEvidence.length?hasEvidence.map(key=>button([el('strong',null,evidenceLabels[key]),paragraph(evidenceText(p,key),'small')],
        ()=>choose(v.evidence,key,3,'evidence-'+key),'choice',{id:'evidence-'+key,'aria-pressed':String(v.evidence.includes(key))})):
        paragraph('Сведения появятся после беседы и изучения карты.','muted small')),
    el('fieldset',{class:'stack'},el('legend',null,'Дальнейшее действие в истории'),
      Object.entries(tactics).map(([key,[name,text]])=>button([el('strong',null,name),el('small',null,text)],
        ()=>{v.tactic=key;update(false,'tactic-'+key);},'choice',{id:'tactic-'+key,'aria-pressed':String(v.tactic===key)}))),
    el('fieldset',{class:'stack'},el('legend',null,'Сведения для коллег'),
      [['ask','Согласовать участие пациента и передать минимум нужных сведений'],['send','Отправить полную карту по служебной просьбе']].map(([key,name])=>button(name,
        ()=>{v.privacy=key;update(false,'privacy-'+key);},'choice',{id:'privacy-'+key,'aria-pressed':String(v.privacy===key)}))),
    button(['Завершить приём',icon('arrow')],()=>{
      if(finish(s)) {
        ctx.view.typingAction=-1;
        update(true);
      }
    },'primary',{disabled:!v.selected.length || !v.tactic || !v.privacy}));
}
function chart(ctx) {
  const {s,p,v,update,go,announce}=ctx;
  const seen=kind=>v.actions.some(a=>a[0]==='d'&&a[1]===kind);
  const read=kind=>{
    if(readDocument(v,s,kind)) update(false,'back-visit');
    else announce('Согласие на обследование появится, когда доверие станет выше.');
  };
  return [title('ДОСЬЕ','Медицинская карта',p.name+' · '+ageText(p.age)+' · '+p.job),
    card('stack',el('h2',null,'Сведения о пациенте'),paragraph(p.bio),paragraph(p.trait,'muted'),
      button('← К приёму',()=>go('visit'),'text-button',{id:'back-visit'})),
    card('stack',el('h2',null,'Направление'),seen(0)?paragraph(evidenceText(p,'d0')):button('Изучить направление',()=>read(0),'secondary',{disabled:Boolean(v.result)})),
    card('stack',el('h2',null,'Дополнительное обследование'),seen(1)?paragraph(p.document):
      [paragraph('Запрос доступен с согласия героя. Требуемое доверие: '+(hasRoom(s,'archive')?'2':'3')+' из 8.','muted'),
        button('Запросить результаты',()=>read(1),'secondary',{disabled:Boolean(v.result)})]),
    v.follow?card('stack',el('h2',null,'Изменения с первой встречи'),paragraph(p.followup)):null];
}
export function resultView(p,data) {
  const scores=[['Сбор сведений',data.inquiry,4],['Обоснование',data.reasoning,3],['Безопасность',data.safety,4],['Этика',data.ethics,5]];
  if(Object.hasOwn(data,'judgment')) scores.unshift(['Гипотеза',data.judgment,4]);
  const altExplain=id=>{
    if(p.expected.includes(id)) return p.analysis;
    if(id==='hold') return 'При малом числе сведений пауза оправданна. После полного интервью ведущую гипотезу поддерживают следующие признаки: '+p.analysis;
    if(id==='none') return 'Рабочая история требует оценки по следующим обстоятельствам: '+p.analysis;
    return reference[id].distinguish+' В этом досье: '+p.facts[5]+' '+p.analysis;
  };
  return el('div',{class:'stack result'},
    el('div',{class:'section-head'},el('strong',{class:'score'},data.score+' / 20'),
      tag(data.correct?'Гипотезы совпали с разбором':data.cautious?'Осторожное решение':'Есть что уточнить')),
    el('div',{class:'score-grid'},scores.map(([name,n,total])=>el('div',null,el('small',null,name),el('strong',null,n+' / '+total)))),
    el('h3',null,'Ведущая гипотеза в истории'),paragraph(p.expected.map(titleOf).join(' и ')),paragraph(p.analysis,'muted'),
    data.selected?paragraph('Ваш выбор: '+data.selected.map(titleOf).join(' и '),'small'):null,
    el('h3',null,'Дальнейшее действие'),paragraph(tactics[p.tactic][0]+'. '+tactics[p.tactic][1]),
    data.hints>1?paragraph('Подсказки снизили оценку на '+(data.hints-1)+'.','small muted'):null,
    el('details',{class:'ref-entry'},el('summary',null,'Разобрать все варианты'),p.options.map(key=>el('div',{class:'option-review'},
      el('h4',null,titleOf(key)),paragraph(altExplain(key),'muted small')))),
    el('details',{class:'ref-entry'},el('summary',null,'Ключевые сведения из досье'),
      p.facts.slice(1,6).map((text,i)=>paragraph(topics[i+1][0]+'. '+text)),paragraph(p.document,'muted')));
}
export function renderVisit(ctx) {
  const {p,v,view,go,leave}=ctx;
  if(ctx.route==='record') return chart(ctx);
  if(v.result) return [title('АРХИВ ПРИЁМА','Разбор случая',p.name),card('stack',resultView(p,{...v,...v.result}),
    button(['Закончить разбор',icon('arrow')],leave,'primary'),button('Медицинская карта',()=>go('record'),'secondary'))];
  return [
    title(v.follow?'ПОВТОРНЫЙ ПРИЁМ':'ПРИЁМ '+String(p.id).padStart(3,'0'),v.follow?'Повторная беседа':'Приём пациента',p.opening),
    el('div',{class:'consult-grid'},patientPanel(ctx),el('div',{class:'consult-work'},
      el('div',{class:'tabs','aria-label':'Этапы приёма'},Object.entries(phases).map(([key,label])=>button(label,()=>changeTab(ctx,key),
        view.tab===key?'selected':'',{id:'tab-'+key,'aria-pressed':String(view.tab===key)}))),
      view.tab==='assessment'?assessment(ctx):speech(ctx),clues(ctx)))
  ];
}
