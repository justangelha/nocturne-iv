import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {patients,categories} from '../src/cases.mjs';
import {chapters,tactics} from '../src/reference.mjs';

assert.equal(patients.length,100);
assert.equal(patients.filter(p=>p.followup).length,30);
assert.equal(new Set(patients.map(p=>p.name)).size,100);
assert.equal(new Set(patients.map(p=>p.bio)).size,100);
assert.equal(new Set(patients.map(p=>p.primary.docs[0].text)).size,100);
assert.deepEqual(categories.map(([name])=>patients.filter(p=>p.category===name).length),categories.map(([,n])=>n));
assert.equal(patients.filter(p=>p.category==='Сопутствующие'&&p.expected.length===2).length,10);
assert.equal(patients.filter(p=>p.category==='Соматические'&&p.expected.includes('med')).length,5);
assert.equal(patients.filter(p=>p.category==='Без расстройства'&&p.expected.includes('none')).length,5);
const phrases=new Map();
let replyCount=0;
for(const p of patients) {
  assert.ok(p.primary.questions.length>=23,p.name);
  if(p.followup)assert.ok(p.followup.questions.length>=7);
  for(const scene of [p.primary,p.followup].filter(Boolean)){
    const ids=new Set(scene.questions.map(q=>q.id));
    assert.equal(ids.size,scene.questions.length,p.name);
    assert.ok(scene.docs.length===2 && scene.docs.every(d=>d.title&&d.text));
    assert.ok(scene.coverage.every(keys=>keys.length>0&&keys.every(key=>ids.has(Number(key.slice(1))))));
    for(const q of scene.questions){
      assert.ok(q.question.trim()&&q.answer.trim(),p.name);
      const visited=new Set([q.id]);
      let next=q.requires;
      while(next!==null){
        assert.ok(ids.has(next)&&!visited.has(next),'Недоступный вопрос '+p.id+' '+q.id);
        visited.add(next);
        next=scene.questions.find(x=>x.id===next).requires;
      }
    }
    for(const reply of [scene.opening,...scene.questions.map(q=>q.answer)]){
      replyCount++;
      const words=reply.toLowerCase().match(/[а-яё]+/gu)??[];
      for(let i=0;i<words.length-4;i++){
        const key=words.slice(i,i+5).join(' ');
        assert.ok(!phrases.has(key),'Повтор у '+p.id+' и '+phrases.get(key)+' — '+key);
        phrases.set(key,p.id);
      }
    }
  }
}
assert.equal(chapters.length,8);
assert.equal(new Set(chapters.flatMap(c=>c[6].map(choice=>choice[4]))).size,24);
const campaign=chapters.flatMap(c=>c[2]);
assert.equal(new Set(campaign).size,16);
assert.ok(campaign.every(id=>id>0&&id<=90));
for(const p of patients) {
  assert.ok(p.age>=18&&p.age<=110);
  assert.ok(p.expected.every(x=>p.options.includes(x)));
  assert.ok(p.tactic in tactics);
  assert.ok(p.gap && p.analysis);
}
const src=await readdir('src');
for(const name of src) {
  const code=await readFile(join('src',name),'utf8');
  assert.doesNotMatch(code,/\.innerHTML|\.outerHTML|eval\s*\(|document\.write\s*\(|new Function\s*\(/u);
}
const html=await readFile('index.html','utf8');
assert.match(html,/default-src 'none'/);
assert.doesNotMatch(html,/<script[^>]*>\s*[^<\s]|\son\w+=/u);
console.log('100 dossiers, '+replyCount+' patient lines, 30 follow-up records, 24 campaign choices.');
