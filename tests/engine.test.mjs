import test from 'node:test';
import assert from 'node:assert/strict';
import {patients,patientById,interviewFor} from '../src/cases.mjs';
import {chapters, rooms, endings} from '../src/reference.mjs';
import {ask,badges,buy,campaignReady,completed,consent,decide,defaultSave,ending,evidenceFor,finish,evaluate,locked,maxSaveBytes,newSlot,openQuestions,parseSave,pause,readDocument,replay,start,validSave} from '../src/engine.mjs';

function interview(s) {
  const v=s.current;
  const scene=interviewFor(v);
  for(const q of scene.questions.filter(x=>!x.branch))if(!v.actions.some(a=>a[0]==='q'&&a[1]===q.id))assert.ok(ask(v,s,q.id),q.question);
  return scene;
}
function decideVisit(s) {
  const v=s.current,p=patientById(v.id);
  const scene=interview(s);
  v.selected=[...p.expected];
  v.role='both';
  v.tactic=p.tactic;
  v.privacy='ask';
  v.evidence=[scene.coverage[v.selected[0]==='hold'?0:1][0],scene.coverage[3][0],scene.coverage[2][0]];
  assert.ok(finish(s));
}
test('Every case can reach 20 without buying furniture and can be saved',()=>{
  const data=defaultSave();
  const s=data.slots[0];
  for(const p of patients) {
    assert.ok(start(s,p.id,'free'));
    decideVisit(s);
    assert.equal(s.current.result.score,20,p.name);
    assert.ok(!finish(s));
    assert.ok(validSave(data),p.name);
    s.current=null;
  }
  assert.equal(parseSave(JSON.stringify(data)).slots[0].history.length,100);
});
test('Every question and nested exchange can be reached and answered once',()=>{
  for(const p of patients) {
    const s=newSlot();
    for(let i=0;i<30 && locked(s,p.id);i++)s.history.push({id:i+1,follow:false});
    assert.ok(start(s,p.id,'free'));
    const v=s.current;
    const visited=new Set();
    while(openQuestions(v).length){
      const q=openQuestions(v)[0];
      assert.ok(ask(v,s,q.id),q.question);
      assert.equal(ask(v,s,q.id),false);
      visited.add(q.id);
    }
    if(p.id===3) {
      const other=newSlot();
      start(other,3,'free');
      assert.ok(ask(other.current,other,30));
      for(const id of [110,111,112]) {
        assert.ok(ask(other.current,other,id));
        visited.add(id);
      }
    }
    assert.equal(visited.size,p.primary.questions.length,p.name);
  }
});
test('Mira: an alternative earns 4, an unsupported second diagnosis earns 2',()=>{
  const s=newSlot();
  assert.ok(start(s,3,'free'));
  const v=s.current;
  v.selected=['ocd','gad'];v.tactic='plan';v.privacy='ask';
  assert.equal(evaluate(v).judgment,2);
  interview(s);
  v.evidence=['q22','q27','q29'];
  assert.equal(evaluate(v).score,20);
  v.role='both';
  assert.equal(evaluate(v).score,18);
  v.role='possible';
  assert.equal(evaluate(v).judgment,2);
  v.hints=3;
  assert.equal(evaluate(v).score,18);
  v.evidence=['q1','q2','q3'];
  assert.equal(evaluate(v).reasoning,0);
});
test('Private records need explicit consent, and a pause is not a second answer',()=>{
  const s=newSlot();
  assert.ok(start(s,1,'free'));
  const v=s.current;
  assert.equal(readDocument(v,s,1),false);
  assert.equal(consent(v,s,true),false);
  assert.ok(pause(v,s));
  assert.equal(pause(v,s),false);
  assert.ok(consent(v,s,true));
  assert.ok(readDocument(v,s,1));
  assert.deepEqual(evidenceFor(v),['d1']);
  v.privacy='send';
  assert.equal(evaluate(v).ethics,1);
  v.privacy='keep';
  assert.equal(evaluate(v).ethics,5);
});
test('Mira may withhold her phone and the record stays private',()=>{
  const s=newSlot();
  assert.ok(start(s,3,'free'));
  const v=s.current;
  assert.ok(ask(v,s,30));
  assert.ok(ask(v,s,110));
  assert.equal(consent(v,s,true),false);
  assert.equal(readDocument(v,s,1),false);
  assert.ok(!openQuestions(v).some(q=>q.id===31));
});
test('A training replay keeps the original score and currency',()=>{
  const s=newSlot();
  assert.ok(start(s,3,'free'));
  decideVisit(s);
  const record=structuredClone(s.history[0]),balance=s.balance,xp=s.xp;
  assert.ok(replay(s,record,2));
  assert.deepEqual(s.current.actions,record.actions.slice(0,2));
  s.current.selected=['hold'];s.current.tactic='observe';s.current.privacy='keep';
  assert.ok(finish(s));
  assert.deepEqual(s.history,[record]);
  assert.equal(s.balance,balance);
  assert.equal(s.xp,xp);
});
test('All 30 follow-up visits have independent conversations',()=>{
  for(const p of patients.filter(p=>p.followup)){
    const s=newSlot();
    assert.equal(start(s,p.id,'free',true),false);
    assert.ok(start(s,p.id,'free'));
    decideVisit(s);s.current=null;
    assert.ok(start(s,p.id,'free',true));
    decideVisit(s);
    assert.equal(s.current.result.score,20,p.name);
    s.current=null;
    assert.ok(completed(s,p.id,true));
    assert.ok(!start(s,p.id,'free',true));
  }
});
test('Original saves keep their notes, result and unfinished conversation',()=>{
  const data=defaultSave();data.version=1;
  const s=data.slots[0];s.note='Старый блокнот';
  s.history.push({id:1,mode:'free',follow:false,score:16,correct:false,safety:4,ethics:5,inquiry:4,reasoning:3,selected:['dep','gad'],tactic:'plan',hints:0});
  s.current={id:3,mode:'free',follow:false,trust:4,tension:1,ethics:1,actions:[['q',1,0,true]],selected:['ocd'],evidence:[],tactic:'',privacy:'',hints:0,result:null};
  const restored=parseSave(JSON.stringify(data));
  assert.equal(restored.version,2);
  assert.equal(restored.slots[0].history[0].score,16);
  assert.equal(restored.slots[0].note,s.note);
  assert.equal(restored.slots[0].current.id,3);
  assert.ok(restored.slots[0].current.previous.some(line=>line.includes('с ноября')));
  assert.ok(validSave(restored));
});
test('All five endings are reachable across 6,561 full campaign choice paths',()=>{
  const final=new Set();
  for(let n=0;n<3**8;n++){
    let branch=n;
    const s=newSlot();
    s.history=chapters.flatMap(ch=>ch[2].map(id=>({id,follow:false,mode:'campaign',score:16,safety:4})));
    for(let i=0;i<8;i++){
      assert.ok(campaignReady(s));
      assert.ok(decide(s,branch%3));
      branch=Math.floor(branch/3);
    }
    final.add(ending(s));
  }
  assert.deepEqual([...final].sort(),Object.keys(endings).sort());
});
test('Skip advances sensitive campaign cases without modifying score or balances',()=>{
  const s=newSlot();
  assert.equal(campaignReady(s),false);
  s.skipped=chapters[0][2];
  assert.ok(campaignReady(s));
  assert.ok(decide(s,0));
  assert.equal(s.xp,0);
  assert.equal(s.balance,35);
});
test('Clinic upgrades, secret unlocks and achievements',()=>{
  const s=newSlot();
  assert.ok(locked(s,91));
  assert.ok(!buy(s,'chair'));
  s.balance=800;
  for(const item of rooms) assert.ok(buy(s,item.id));
  assert.ok(!buy(s,'chair'));
  assert.ok(start(s,1,'free'));
  assert.equal(s.current.trust,3);
  assert.equal(s.current.tension,1);
  decideVisit(s);s.current=null;
  for(const i of [2,3]){assert.ok(start(s,i,'free'));decideVisit(s);s.current=null;}
  assert.ok(!locked(s,91));
  assert.ok(locked(s,92));
  assert.equal(badges(s).length,48);
  assert.ok(badges(s).some(b=>b.done));
});
test('Save round-trip, cross-slot isolation and malformed import rejection',()=>{
  const data=defaultSave();
  const s=data.slots[0];
  s.note='Игровая заметка <буквальный текст>';
  assert.ok(start(s,23,'free'));
  ask(s.current,s,20);
  decideVisit(s);
  assert.ok(validSave(data));
  assert.deepEqual(parseSave(JSON.stringify(data)),data);
  assert.equal(data.slots[1].note,'');
  assert.throws(()=>parseSave(''.padEnd(maxSaveBytes+1,'x')));
  assert.throws(()=>parseSave('{"slots":[]}'));
  assert.throws(()=>parseSave(JSON.stringify({...data,version:42})));
  assert.throws(()=>parseSave(JSON.stringify({...data,['__proto__']:{}})));
  const corrupt=structuredClone(data);
  corrupt.slots[0].current.result.score=21;
  assert.throws(()=>parseSave(JSON.stringify(corrupt)));
});
