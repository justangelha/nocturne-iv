import test from 'node:test';
import assert from 'node:assert/strict';
import {patients,patientById} from '../src/cases.mjs';
import {chapters, rooms, endings} from '../src/reference.mjs';
import {ask,badges,buy,campaignReady,completed,decide,defaultSave,ending,evidenceFor,finish,grade,locked,maxSaveBytes,newSlot,parseSave,pause,readDocument,repair,start,validSave} from '../src/engine.mjs';

function decideVisit(s) {
  const v=s.current, p=patientById(v.id);
  v.selected=[...p.expected];
  v.tactic=p.tactic;
  v.privacy='ask';
  v.evidence=evidenceFor(v).filter(x=>x!=='q0' && x!=='q6').slice(0,3);
  assert.ok(finish(s));
}
test('Every dossier has a reachable full interview and correct decision',()=>{
  for(const p of patients) {
    const s=newSlot();
    for(let i=1;i<=30;i++) {
      assert.ok(start(s,i,'free'));
      decideVisit(s);
      s.current=null;
      if(p.id<=90)break;
    }
    if(p.id===1) {s.history=[];s.xp=0;}
    assert.ok(start(s,p.id,'free'));
    for(let i=0;i<7;i++) assert.ok(ask(s.current,s,i,0));
    assert.ok(readDocument(s.current,s,1));
    decideVisit(s);
    assert.deepEqual(s.current.result,{score:20,judgment:4,inquiry:4,reasoning:3,safety:4,ethics:5,correct:true,cautious:p.expected.includes('hold')},p.name);
    assert.ok(!finish(s));
  }
});
test('Every approach combination can close the visit after guarded responses',()=>{
  for(const p of patients) {
    const s=newSlot();
    for(let i=0;i<30 && locked(s,p.id);i++) s.history.push({id:i+1,follow:false});
    assert.ok(start(s,p.id,'free'));
    const seed=structuredClone(s.current);
    for(let index=0;index<3**7;index++) {
      const v=structuredClone(seed);
      let pattern=index;
      for(let topic=0;topic<7;topic++) {
        assert.ok(ask(v,s,topic,pattern%3));
        pattern=Math.floor(pattern/3);
      }
      assert.equal(v.actions.length,7);
      assert.ok(v.trust>=0&&v.trust<=8&&v.tension>=0&&v.tension<=8);
      v.selected=[...p.expected];v.privacy='ask';v.tactic=p.tactic;
      assert.ok(grade(v).score>=0 && grade(v).score<=20);
      assert.ok(pause(v,s));
    }
  }
});
test('Trust gating, repair, privacy, tactics and hints change results',()=>{
  const s=newSlot();
  assert.ok(start(s,1,'free'));
  const v=s.current;
  assert.ok(ask(v,s,6,1));
  assert.equal(evidenceFor(v).length,0);
  assert.ok(ask(v,s,1,2));
  assert.equal(v.trust,0);
  assert.ok(pause(v,s));
  assert.ok(!repair(v,s));
  assert.ok(ask(v,s,2,0));
  assert.ok(repair(v,s));
  assert.deepEqual(evidenceFor(v),['q2','q6']);
  v.selected=['hold'];v.privacy='ask';v.tactic='observe';v.hints=3;
  const cautious=grade(v);
  assert.ok(cautious.cautious);
  v.privacy='send';
  assert.ok(grade(v).ethics<cautious.ethics);
  v.privacy='ask';v.hints=0;
  assert.equal(grade(v).score,cautious.score+2);
});
test('All 30 follow-up visits require a completed first appointment',()=>{
  for(const p of patients.filter(p=>p.followup)){
    const s=newSlot();
    assert.equal(start(s,p.id,'free',true),false);
    assert.ok(start(s,p.id,'free'));
    decideVisit(s);s.current=null;
    assert.ok(start(s,p.id,'free',true));
    decideVisit(s);s.current=null;
    assert.ok(completed(s,p.id,true));
    assert.ok(!start(s,p.id,'free',true));
  }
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
  ask(s.current,s,2,0);
  decideVisit(s);
  assert.ok(validSave(data));
  assert.deepEqual(parseSave(JSON.stringify(data)),data);
  assert.equal(data.slots[1].note,'');
  assert.throws(()=>parseSave(''.padEnd(maxSaveBytes+1,'x')));
  assert.throws(()=>parseSave('{"slots":[]}'));
  assert.throws(()=>parseSave(JSON.stringify({...data,version:2})));
  assert.throws(()=>parseSave(JSON.stringify({...data,['__proto__']:{}})));
  const corrupt=structuredClone(data);
  corrupt.slots[0].current.result.score=21;
  assert.throws(()=>parseSave(JSON.stringify(corrupt)));
});
