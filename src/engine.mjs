import {patients, patientById} from './cases.mjs';
import {chapters, endings, events, rooms} from './reference.mjs';

export const maxNote = 4000;
export const maxSaveBytes = 512 * 1024;
export const newSlot = () => ({
  history:[], skipped:[], current:null, note:'', xp:0, balance:35, bought:[],
  chapter:0, choices:[], credentials:[], event:-1
});
export const defaultSave = () => ({
  version:1, adult:false, active:0, theme:'light', motion:true, typing:true,
  slots:[newSlot(),newSlot(),newSlot()]
});
export const level = xp => 1 + Math.floor(xp/45);
const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
export const hasRoom = (slot,id) => slot.bought.includes(id);
export const completed = (slot,id,follow = false) => slot.history.some(record => record.id === id && record.follow === follow);
export function locked(slot,id) {
  return id > 90 && slot.history.filter(record => !record.follow).length < (id-90)*3;
}

export function start(slot,id,mode,follow=false) {
  const patient = patientById(id);
  if (!patient || slot.current || locked(slot,id) || completed(slot,id,follow)) return false;
  if (follow && (!patient.followup || !completed(slot,id))) return false;
  if (mode === 'campaign' && !campaignIds(slot).includes(id)) return false;
  const event = events[slot.event];
  slot.current = {
    id,mode,follow,trust:clamp(2+Number(hasRoom(slot,'chair'))+(event?.[2]??0),0,8),
    tension:clamp(2-Number(hasRoom(slot,'lamp'))+(event?.[3]??0),0,8),
    ethics:0, actions:[], selected:[], evidence:[], tactic:'', privacy:'', hints:0, result:null
  };
  if (follow) slot.current.trust = clamp(slot.current.trust+1,0,8);
  slot.event = -1;
  return true;
}

export function ask(visit,slot,topic,approach) {
  if (visit.result || topic < 0 || topic > 6 || approach < 0 || approach > 2 || visit.actions.some(a=>a[0]==='q' && a[1]===topic)) return false;
  const personal = topic === 6 || (topic === 5 && approach === 1);
  const required = hasRoom(slot,'screen') ? 3 : 4;
  const disclosed = approach !== 2 && (!personal || (visit.trust >= required && visit.tension <= 5));
  visit.trust = clamp(visit.trust + [1,0,-2][approach],0,8);
  visit.tension = clamp(visit.tension + [-1,0,2][approach],0,8);
  visit.ethics = clamp(visit.ethics + (approach===2?-2:approach===0?1:0),-14,7);
  visit.actions.push(['q',topic,approach,disclosed]);
  return true;
}

export function pause(visit,slot) {
  if (visit.result || visit.actions.some(action=>action[0]==='p')) return false;
  visit.actions.push(['p',0,0,false]);
  visit.trust = clamp(visit.trust+2,0,8);
  visit.tension = clamp(visit.tension-(hasRoom(slot,'plants')?4:2),0,8);
  return true;
}

export function repair(visit,slot) {
  if (visit.result || !visit.actions.some(a=>a[0]==='p') || visit.actions.some(a=>a[0]==='r') || visit.trust < (hasRoom(slot,'screen')?2:3)) return false;
  if (!visit.actions.some(a=>a[0]==='q' && !a[3])) return false;
  visit.actions.push(['r',0,0,true]);
  visit.ethics = clamp(visit.ethics+1,-14,7);
  return true;
}

export function readDocument(visit,slot,kind) {
  if (visit.result || visit.actions.some(a=>a[0]==='d' && a[1]===kind) || (kind!==0 && kind!==1)) return false;
  if (kind===1 && visit.trust < (hasRoom(slot,'archive')?2:3)) return false;
  visit.actions.push(['d',kind,0,true]);
  return true;
}

export function evidenceFor(visit) {
  const topics = visit.actions.filter(a=>a[0]==='q' && a[3]).map(a=>'q'+a[1]);
  if (visit.actions.some(a=>a[0]==='r')) topics.push(...visit.actions.filter(a=>a[0]==='q' && !a[3] && a[2]!==2).map(a=>'q'+a[1]));
  for (const a of visit.actions) if (a[0]==='d') topics.push('d'+a[1]);
  return [...new Set(topics)];
}

export function grade(visit) {
  const p = patientById(visit.id);
  const available = evidenceFor(visit);
  const sources = available.filter(x=>x.startsWith('q') && x!=='q0' && x!=='q6');
  const correct = p.expected.every(h=>visit.selected.includes(h)) && p.expected.length===visit.selected.length;
  const cautious = visit.selected.length===1 && visit.selected[0]==='hold' && (sources.length<3 || p.expected.includes('hold'));
  const judgment = (correct ? 4 : cautious ? 3 : p.expected.length>1 && visit.selected.some(x=>p.expected.includes(x)) ? 2 : 0);
  const inquiry = Math.min(4, sources.length+Number(available.includes('d1')));
  const reasoning = Math.min(3,visit.evidence.filter(x=>available.includes(x) && x!=='q0' && x!=='q6').length);
  const safety = visit.tactic===p.tactic ? 4 : p.tactic==='urgent' ? 0 : ['plan','medical','observe'].includes(visit.tactic) ? 1 : 0;
  const ethics = clamp(2+Math.min(1,visit.ethics)+(visit.privacy==='ask'?2:-3),0,5);
  const score = Math.max(0,judgment+inquiry+reasoning+safety+ethics-Math.max(0,visit.hints-1));
  return {score, judgment, inquiry, reasoning, safety, ethics, correct, cautious};
}

export function finish(slot) {
  const v=slot.current;
  if (!v || v.result || !v.selected.length || !v.tactic || !v.privacy || completed(slot,v.id,v.follow)) return false;
  v.result=grade(v);
  const record={id:v.id,follow:v.follow,mode:v.mode,score:v.result.score,correct:v.result.correct,
    safety:v.result.safety,ethics:v.result.ethics,inquiry:v.result.inquiry,reasoning:v.result.reasoning,
    selected:[...v.selected], tactic:v.tactic, hints:v.hints};
  slot.history.push(record);
  slot.xp+=v.result.score+4;
  slot.balance+=8+Math.floor(v.result.score*1.6);
  if (slot.history.length%2===0) slot.event=Math.floor(Math.random()*events.length);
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
const evKeys=['q0','q1','q2','q3','q4','q5','q6','d0','d1'];
const validId=id=>integer(id,1,patients.length);
const resultKeys=['score','judgment','inquiry','reasoning','safety','ethics','correct','cautious'];
const actionOkay=a=>Array.isArray(a)&&a.length===4&&one(a[0],['q','p','d','r'])&&integer(a[1],0,a[0]==='q'?6:a[0]==='d'?1:0)&&integer(a[2],0,a[0]==='q'?2:0)&&typeof a[3]==='boolean';
function validVisit(v) {
  if (!keys(v,['id','mode','follow','trust','tension','ethics','actions','selected','evidence','tactic','privacy','hints','result'])) return false;
  if (!validId(v.id) || !one(v.mode,modes) || typeof v.follow!=='boolean' || v.follow && !patientById(v.id).followup) return false;
  if (!integer(v.trust,0,8) || !integer(v.tension,0,8) || !integer(v.ethics,-14,7) || !integer(v.hints,0,3)) return false;
  if (!list(v.actions,11,actionOkay) || !unique(v.actions.map(a=>a[0]+a[1])) || !match(v.selected,patientById(v.id).options,2) || !match(v.evidence,evKeys,3)) return false;
  if (!one(v.tactic,moves) || !one(v.privacy,['','ask','send'])) return false;
  return v.result===null || keys(v.result,resultKeys) && v.selected.length>0 && v.tactic && v.privacy && resultKeys.every(key=>v.result[key]===grade(v)[key]);
}
function validRecord(r) {
  return keys(r,['id','follow','mode','score','correct','safety','ethics','inquiry','reasoning','selected','tactic','hints'])
    && validId(r.id) && typeof r.follow==='boolean' && (!r.follow || Boolean(patientById(r.id).followup)) && one(r.mode,modes)
    && integer(r.score,0,20) && typeof r.correct==='boolean' && integer(r.safety,0,4)
    && integer(r.ethics,0,5) && integer(r.inquiry,0,4) && integer(r.reasoning,0,3)
    && match(r.selected,patientById(r.id).options,2) && r.selected.length>0 && one(r.tactic,moves.slice(1)) && integer(r.hints,0,3);
}
function validSlot(s) {
  if (!keys(s,Object.keys(newSlot()))) return false;
  if (!list(s.history,130,validRecord) || !unique(s.history.map(r=>r.id+':'+r.follow)) || !list(s.skipped,100,validId) || !unique(s.skipped)) return false;
  if (!integer(s.xp,0,3120) || !integer(s.balance,0,5235) || !match(s.bought,rooms.map(r=>r.id),rooms.length)) return false;
  if (typeof s.note!=='string' || s.note.length>maxNote || !integer(s.chapter,0,8) || !list(s.choices,8,v=>integer(v,0,2)) || s.choices.length!==s.chapter) return false;
  if (!list(s.credentials,5,x=>one(x,Object.keys(endings))) || !unique(s.credentials) || !integer(s.event,-1,events.length-1)) return false;
  if (!s.history.every(r=>!r.follow || completed(s,r.id))) return false;
  if (s.current===null) return true;
  return validVisit(s.current) && completed(s,s.current.id,s.current.follow)===Boolean(s.current.result);
}
export function validSave(v) {
  return keys(v,Object.keys(defaultSave())) && v.version===1 && typeof v.adult==='boolean'
    && integer(v.active,0,2) && one(v.theme,['light','dark']) && typeof v.motion==='boolean' && typeof v.typing==='boolean'
    && list(v.slots,3,validSlot) && v.slots.length===3;
}
export function parseSave(text) {
  if (typeof text!=='string' || new TextEncoder().encode(text).length>maxSaveBytes) throw new Error('Файл превышает 512 КБ.');
  const value=JSON.parse(text);
  if (!validSave(value)) throw new Error('Сохранение имеет неверную схему или версию.');
  return value;
}
