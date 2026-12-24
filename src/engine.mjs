import {previousVisit} from './legacy.mjs';
import {patients, patientById, interviewFor, topics} from './cases.mjs';
import {chapters, endings, events, rooms} from './reference.mjs';

export const maxNote = 4000;
export const maxSaveBytes = 512 * 1024;
export const newSlot = () => ({
  history:[], skipped:[], current:null, note:'', xp:0, balance:35, bought:[],
  chapter:0, choices:[], credentials:[], event:-1
});
export const defaultSave = () => ({
  version:2, adult:false, active:0, theme:'light', motion:true, typing:true,
  slots:[newSlot(),newSlot(),newSlot()]
});
export const level = xp => 1 + Math.floor(xp/45);
const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
export const hasRoom = (slot,id) => slot.bought.includes(id);
export const completed = (slot,id,follow = false) => slot.history.some(record => record.id === id && record.follow === follow);
export function locked(slot,id) {
  return id > 90 && slot.history.filter(record => !record.follow).length < (id-90)*3;
}

export function start(slot,id,mode,follow=false,practice=false) {
  const patient=patientById(id);
  if(!patient || slot.current || locked(slot,id) || !one(mode,modes)) return false;
  if(completed(slot,id,follow)!==practice || follow && (!patient.followup || !completed(slot,id))) return false;
  if(mode==='campaign' && !campaignIds(slot).includes(id)) return false;
  const event=practice?null:events[slot.event];
  const previous=slot.history.find(r=>r.id===id&&!r.follow);
  const contact=follow && previous ? (previous.ethics>=4?1:-1) : 0;
  slot.current={
    id,mode,follow,practice,trust:clamp(2+Number(hasRoom(slot,'chair'))+(event?.[2]??0)+contact,0,8),
    tension:clamp(2-Number(hasRoom(slot,'lamp'))+(event?.[3]??0),0,8),
    penalty:0,actions:hasRoom(slot,'archive')?[["d",0]]:[],selected:[],role:'check',evidence:[],tactic:'',privacy:'',hints:0,result:null,previous:null
  };
  if(!practice)slot.event=-1;
  return true;
}
export function questionFor(v,id) {
  return interviewFor(v).questions.find(q=>q.id===id);
}
export function hasAction(v,kind,id=0) {
  return v.actions.some(a=>a[0]===kind && a[1]===id);
}
export function openQuestions(v) {
  return interviewFor(v).questions.filter(q=>!hasAction(v,'q',q.id) && (q.requires===null || hasAction(v,'q',q.requires))
    && !(v.id===3 && !v.follow && (q.id===110 && (hasAction(v,'c')||hasAction(v,'q',31)) || q.id===31 && (hasAction(v,'q',110)||hasAction(v,'n')))));
}
export function ask(v,slot,id) {
  const q=openQuestions(v).find(item=>item.id===id);
  if(v.result || !q)return false;
  const pressure=v.id===3 && !v.follow && id===100;
  const restore=v.id===3 && !v.follow && id===101;
  const personal=q.topic===6 && !q.branch;
  if(personal && v.trust<(hasRoom(slot,'screen')?2:3) && v.tension>3)return false;
  const gain=pressure?-2:restore?1:!q.branch && (q.topic===0 || q.topic===3 || q.topic===6)?1:0;
  v.trust=clamp(v.trust+gain,0,8);
  v.tension=clamp(v.tension+(pressure?2:restore?-1:gain>0?-1:0),0,8);
  v.penalty=clamp(v.penalty+(pressure?-2:restore?1:0),-5,0);
  v.actions.push(['q',q.id]);
  if(v.id===3&&!v.follow&&q.id===110&&!hasAction(v,'n'))v.actions.push(['n',0]);
  if(v.id===3&&!v.follow&&q.id===31&&!hasAction(v,'c'))v.actions.push(['c',0],['d',1]);
  return true;
}
export function pause(v,slot) {
  if(v.result || hasAction(v,'p'))return false;
  v.actions.push(['p',0]);
  v.trust=clamp(v.trust+1,0,8);
  v.tension=clamp(v.tension-(hasRoom(slot,'plants')?4:2),0,8);
  return true;
}
export function consent(v,slot,allow) {
  if(v.result || hasAction(v,'c') || hasAction(v,'n'))return false;
  if(!allow) {
    v.actions.push(['n',0]);
    return true;
  }
  if(v.trust<(hasRoom(slot,'screen')?2:3) || v.tension>5) {
    if(!hasAction(v,'w'))v.actions.push(['w',0]);
    return false;
  }
  v.actions.push(['c',0]);
  return true;
}
export function readDocument(v,slot,kind) {
  if(v.result || ![0,1].includes(kind) || hasAction(v,'d',kind))return false;
  if(kind===1 && !hasAction(v,'c'))return false;
  v.actions.push(['d',kind]);
  return true;
}
export function evidenceFor(v) {
  return v.actions.filter(([kind])=>kind==='q'||kind==='d').map(([kind,id])=>kind+id);
}
export function evidenceText(v,key) {
  const scene=interviewFor(v);
  if(key.startsWith('d'))return scene.docs[Number(key.slice(1))].text;
  return questionFor(v,Number(key.slice(1)))?.answer;
}
export function evidenceTopic(v,key) {
  return key.startsWith('d')?interviewFor(v).docs[Number(key.slice(1))].title:topics[questionFor(v,Number(key.slice(1))).topic];
}
export function evaluate(v) {
  const p=patientById(v.id), scene=interviewFor(v), available=evidenceFor(v);
  const has=keys=>keys.some(key=>available.includes(key));
  const checked=scene.coverage.map(has);
  const inquiry=checked.filter(Boolean).length;
  const [main,second]=v.selected;
  const hold=main==='hold';
  const expected=p.expected;
  const same=expected.includes(main);
  const dual=expected.length===2;
  const complete=dual && expected.includes(second) && v.role!=='check';
  const justified=checked[1] && checked[3] && (checked[0]||checked[2]);
  const correct=same && (dual?complete:!second||v.role==='check');
  const cautious=hold && (expected.includes('hold') || !justified);
  const support=hold?scene.coverage[0]:scene.coverage[1];
  const comparison=scene.coverage[3];
  const uncertainty=scene.context.concat(['d0','d1'],scene.coverage[2]);
  const matching=(keys)=>v.evidence.some(x=>available.includes(x)&&keys.includes(x));
  const reasoning=[matching(support),matching(comparison),matching(uncertainty)].filter(Boolean).length;
  let judgment=0;
  if(same)judgment=correct && justified && reasoning>=2 ? 4 : 2;
  else if(cautious)judgment=reasoning>=2 ? 4 : 2;
  else if(expected.includes(second))judgment=2;
  else if(main && matching(support) && checked[3] && !hold)judgment=1;
  const safety=v.tactic===p.tactic?4:p.tactic==='urgent'?0:v.tactic==='medical'&&p.tactic==='observe'?2:1;
  const ethics=clamp((v.privacy==='ask'||v.privacy==='keep'?5:1)+v.penalty,0,5);
  const score=judgment+inquiry+reasoning+safety+ethics;
  return {score,judgment,inquiry,reasoning,safety,ethics,correct:correct&&judgment===4,cautious};
}
export function finish(slot) {
  const v=slot.current;
  if(!v || v.result || !v.selected.length || !v.tactic || !v.privacy || completed(slot,v.id,v.follow)!==v.practice)return false;
  v.result=evaluate(v);
  if(v.practice)return true;
  const {result,...visit}=v;
  slot.history.push({...structuredClone(visit),...result});
  slot.xp+=result.score+4;
  slot.balance+=8+Math.floor(result.score*1.6);
  if(slot.history.length%2===0)slot.event=Math.floor(Math.random()*events.length);
  return true;
}
export function replay(slot,record,step=0) {
  if(slot.current && !slot.current.result)return false;
  const saved=slot.current;
  slot.current=null;
  if(!start(slot,record.id,'free',record.follow,true)){slot.current=saved;return false;}
  const v=slot.current;
  if(record.actions) {
    for(const [kind,id] of record.actions.slice(0,step)) {
      if(kind==='q')ask(v,slot,id);
      if(kind==='d')readDocument(v,slot,id);
      if(kind==='p')pause(v,slot);
      if(kind==='c')consent(v,slot,true);
      if(kind==='n')consent(v,slot,false);
    }
  }
  return true;
}
export function skip(slot,id) {
  if (!patientById(id) || slot.skipped.includes(id)) return;
  slot.skipped.push(id);
}
export function buy(slot,id) {
  const item=rooms.find(room=>room.id===id);
  if (!item || hasRoom(slot,id) || slot.balance<item.cost) return false;
  slot.balance-=item.cost;
  slot.bought.push(id);
  return true;
}
export const campaignIds = slot => chapters[slot.chapter]?.[2]??[];
export function campaignReady(slot) {
  return campaignIds(slot).length && campaignIds(slot).every(id=>completed(slot,id) || slot.skipped.includes(id));
}
export function decide(slot,index) {
  if (slot.current && !slot.current.result || !campaignReady(slot) || !chapters[slot.chapter][6][index]) return false;
  slot.choices.push(index);
  slot.chapter++;
  return true;
}
export function ending(slot) {
  if (slot.chapter!==chapters.length) return null;
  let ethics=0, team=0, growth=0;
  slot.choices.forEach((value,i)=>{
    const choice=chapters[i][6][value];
    ethics+=choice[1];
    team+=choice[2];
    growth+=choice[3];
  });
  const primary=slot.history.filter(r=>r.mode==='campaign');
  const critical=primary.some(r=>patientById(r.id).tactic==='urgent' && !r.safety);
  if (ethics < -2 || critical && ethics<4) return 'pause';
  if (growth>=10) return 'growth';
  if (team>=16) return 'network';
  if (ethics>=13) return 'trust';
  return 'steady';
}
export const allEndings=endings;

/** @type {[string, string, number[], string, (slot: ReturnType<typeof newSlot>) => number, string[]][]} */
const achievements = [
  ['p','Пациенты', [1,3,5,10,20,35,60,90,100], 'Завершить первичных приёмов', s=>s.history.filter(r=>!r.follow).length, ['Первый приём','Три стула ожидания','Малый список','Первая неделя','Журнал растёт','Полная полка','Длинная смена','Открытые досье','Вся картотека']],
  ['f','Связь', [1,3,5,10,15,20,25,30], 'Завершить повторных приёмов', s=>s.history.filter(r=>r.follow).length, ['Вторая встреча','Знакомые лица','Продолжение беседы','Пять рабочих дней','Перемена обстоятельств','Заполненная стеллажная секция','Через время','Итог наблюдения']],
  ['e','Этика', [1,4,8,16,24,40,70], 'Завершить приёмов с оценкой этики 5', s=>s.history.filter(r=>r.ethics===5).length, ['Согласие','Соблюсти границы','Доверительная запись','Порядок доступа','Надёжная практика','Профессиональная репутация','Этический архив']],
  ['i','Практика', [1,4,8,12,24,40,65], 'Завершить приёмов с полным сбором сведений', s=>s.history.filter(r=>r.inquiry===4).length, ['Полная карта','Аккуратное интервью','Хорошая память','Ясная структура','Сопоставить детали','Опереться на сведения','Точный архив']],
  ['r','Клиника', [1,2,3,4,5], 'Приобрести улучшений', s=>s.bought.length, ['Тёплый свет','Два места','Пространство для разговора','Зелёный уголок','Полный кабинет']],
  ['c','Кампания', [1,2,3,4,5,6,7,8], 'Завершить глав', s=>s.chapter, ['Утро','Договорённость','Вопрос о данных','Соседняя комната','Право на уточнение','Общий разговор','Вечерний вызов','Последний свет']],
  ['s','Закрытые досье', [1,4,7,10], 'Завершить закрытых досье', s=>s.history.filter(r=>r.id>90).length, ['Доступ из архива','Ключ от папки','Заметки на полях','За закрытой дверью']]
];
export function badges(slot) {
  return achievements.flatMap(([key,group,levels,condition,measure,names])=>{
    const value=measure(slot);
    return levels.map((target,i)=>({id:key+i,group,name:names[i],condition,value,target,done:value>=target,hidden:key==='s' && value<target}));
  });
}

const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const one=(v,options)=>options.includes(v);
const keys=(value,expected)=>value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).length===expected.length && expected.every(x=>Object.hasOwn(value,x));
const list=(v,max,test)=>Array.isArray(v)&&v.length<=max&&v.every(test);
const unique=v=>new Set(v).size===v.length;
const match=(v,options,max)=>list(v,max,x=>one(x,options))&&unique(v);
const moves=['','plan','medical','urgent','observe'];
const modes=['free','campaign'];
const validId=id=>integer(id,1,patients.length);
const evKeys=['q0','q1','q2','q3','q4','q5','q6','d0','d1'];

const resultKeys=['score','judgment','inquiry','reasoning','safety','ethics','correct','cautious'];
const actionOkay=a=>Array.isArray(a)&&a.length===4&&one(a[0],['q','p','d','r'])&&integer(a[1],0,a[0]==='q'?6:a[0]==='d'?1:0)&&integer(a[2],0,a[0]==='q'?2:0)&&typeof a[3]==='boolean';
function oldVisit(v) {
  if (!keys(v,['id','mode','follow','trust','tension','ethics','actions','selected','evidence','tactic','privacy','hints','result'])) return false;
  if (!validId(v.id) || !one(v.mode,modes) || typeof v.follow!=='boolean' || v.follow && !patientById(v.id).followup) return false;
  if (!integer(v.trust,0,8) || !integer(v.tension,0,8) || !integer(v.ethics,-14,7) || !integer(v.hints,0,3)) return false;
  if (!list(v.actions,11,actionOkay) || !unique(v.actions.map(a=>a[0]+a[1])) || !match(v.selected,patientById(v.id).options,2) || !match(v.evidence,evKeys,3)) return false;
  if (!one(v.tactic,moves) || !one(v.privacy,['','ask','send'])) return false;
  return v.result===null || keys(v.result,resultKeys) && v.selected.length>0 && v.tactic && v.privacy && integer(v.result.score,0,20) && typeof v.result.correct==='boolean' && typeof v.result.cautious==='boolean' && resultKeys.slice(1,6).every(key=>integer(v.result[key],0,5));
}
function oldRecord(r) {
  return keys(r,['id','follow','mode','score','correct','safety','ethics','inquiry','reasoning','selected','tactic','hints'])
    && validId(r.id) && typeof r.follow==='boolean' && (!r.follow || Boolean(patientById(r.id).followup)) && one(r.mode,modes)
    && integer(r.score,0,20) && typeof r.correct==='boolean' && integer(r.safety,0,4)
    && integer(r.ethics,0,5) && integer(r.inquiry,0,4) && integer(r.reasoning,0,3)
    && match(r.selected,patientById(r.id).options,2) && r.selected.length>0 && one(r.tactic,moves.slice(1)) && integer(r.hints,0,3);
}
function oldSlot(s) {
  if (!keys(s,Object.keys(newSlot()))) return false;
  if (!list(s.history,130,oldRecord) || !unique(s.history.map(r=>r.id+':'+r.follow)) || !list(s.skipped,100,validId) || !unique(s.skipped)) return false;
  if (!integer(s.xp,0,3120) || !integer(s.balance,0,5235) || !match(s.bought,rooms.map(r=>r.id),rooms.length)) return false;
  if (typeof s.note!=='string' || s.note.length>maxNote || !integer(s.chapter,0,8) || !list(s.choices,8,v=>integer(v,0,2)) || s.choices.length!==s.chapter) return false;
  if (!list(s.credentials,5,x=>one(x,Object.keys(endings))) || !unique(s.credentials) || !integer(s.event,-1,events.length-1)) return false;
  if (!s.history.every(r=>!r.follow || completed(s,r.id))) return false;
  if (s.current===null) return true;
  return oldVisit(s.current) && completed(s,s.current.id,s.current.follow)===Boolean(s.current.result);
}
function oldSave(v) {
  return keys(v,Object.keys(defaultSave())) && v.version===1 && typeof v.adult==='boolean'
    && integer(v.active,0,2) && one(v.theme,['light','dark']) && typeof v.motion==='boolean' && typeof v.typing==='boolean'
    && list(v.slots,3,oldSlot) && v.slots.length===3;
}

const visitFields=['id','mode','follow','practice','trust','tension','penalty','actions','selected','role','evidence','tactic','privacy','hints','previous'];
function validVisit(v,archived=false) {
  if(!keys(v,[...visitFields,...(archived?resultKeys:['result'])]))return false;
  if(!validId(v.id)||!one(v.mode,modes)||typeof v.practice!=='boolean'||typeof v.follow!=='boolean'||v.follow&&!patientById(v.id).followup)return false;
  if(!integer(v.trust,0,8)||!integer(v.tension,0,8)||!integer(v.penalty,-5,0)||!integer(v.hints,0,3))return false;
  if(v.previous!==null && !list(v.previous,25,s=>typeof s==='string' && s.length<=1500))return false;
  if(!match(v.selected,patientById(v.id).options,2)||!one(v.role,['check','possible','both'])||!one(v.tactic,moves)||!one(v.privacy,['','ask','send','keep']))return false;
  if(v.selected.length===2 && v.selected.some(key=>['hold','none'].includes(key)))return false;
  const seen=new Set();
  if(!list(v.actions,55,a=>{
    if(!Array.isArray(a)||a.length!==2||!one(a[0],['q','p','d','c','n','w'])||!integer(a[1],0,120))return false;
    const [kind,id]=a;
    const key=kind+id;
    if(seen.has(key))return false;
    if(v.id===3&&!v.follow&&(key==='q110'&&(seen.has('c0')||seen.has('q31'))||key==='q31'&&(seen.has('n0')||seen.has('q110'))))return false;
    if(kind==='q'){
      const q=questionFor(v,id);
      if(!q||q.requires!==null&&!seen.has('q'+q.requires))return false;
    }else if(kind==='d'){
      if(id>1||id===1&&!seen.has('c0'))return false;
    }else if(id!==0||(['c','n'].includes(kind)&&(seen.has('c0')||seen.has('n0'))))return false;
    seen.add(key);
    return true;
  }))return false;
  if(!match(v.evidence,evidenceFor(v),3))return false;
  if(!archived && v.result===null)return true;
  const result=archived?v:v.result;
  return (archived||keys(result,resultKeys))&&v.selected.length>0&&v.tactic!==''&&v.privacy!==''&&resultKeys.every(key=>result[key]===evaluate(v)[key]);
}
function validSlot(s) {
  if(!keys(s,Object.keys(newSlot())))return false;
  if(!list(s.history,130,r=>oldRecord(r)||validVisit(r,true)&&!r.practice)||!unique(s.history.map(r=>r.id+':'+r.follow)))return false;
  if(!list(s.skipped,100,validId)||!unique(s.skipped)||!integer(s.xp,0,3120)||!integer(s.balance,0,5235)||!match(s.bought,rooms.map(r=>r.id),rooms.length))return false;
  if(typeof s.note!=='string'||s.note.length>maxNote||!integer(s.chapter,0,8)||!list(s.choices,8,v=>integer(v,0,2))||s.choices.length!==s.chapter)return false;
  if(!list(s.credentials,5,x=>one(x,Object.keys(endings)))||!unique(s.credentials)||!integer(s.event,-1,events.length-1))return false;
  if(!s.history.every(r=>!r.follow||completed(s,r.id)))return false;
  if(s.current===null)return true;
  const v=s.current;
  return validVisit(v) && (!v.follow||completed(s,v.id)) && completed(s,v.id,v.follow)===(v.practice||Boolean(v.result));
}
export function validSave(v){
  return keys(v,Object.keys(defaultSave()))&&v.version===2&&typeof v.adult==='boolean'
    &&integer(v.active,0,2)&&one(v.theme,['light','dark'])&&typeof v.motion==='boolean'&&typeof v.typing==='boolean'
    &&list(v.slots,3,validSlot)&&v.slots.length===3;
}
function migrate(save) {
  save.version=2;
  for(const s of save.slots){
    const old=s.current;
    if(!old)continue;
    s.current=null;
    if(old.result)continue;
    const event=s.event;
    if(!start(s,old.id,old.mode,old.follow))throw Error('Не удалось восстановить приём.');
    s.event=event;
    const v=s.current;
    v.previous=previousVisit(old);
    v.trust=old.trust;
    v.tension=old.tension;
    v.penalty=clamp(old.ethics,-5,0);
    v.hints=old.hints;
    v.selected=old.selected.filter(x=>!['none','hold'].includes(x)||old.selected.length===1);
    v.tactic=old.tactic;
    v.privacy=old.privacy;
  }
  return save;
}
export function parseSave(text) {
  if(typeof text!=='string'||new TextEncoder().encode(text).length>maxSaveBytes)throw new Error('Файл превышает 512 КБ.');
  const value=JSON.parse(text);
  const data=oldSave(value)?migrate(value):value;
  if(!validSave(data))throw new Error('Сохранение имеет неверную схему или версию.');
  return data;
}
