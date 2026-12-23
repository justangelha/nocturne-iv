import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {patients,categories} from '../src/cases.mjs';
import {chapters,tactics} from '../src/reference.mjs';

assert.equal(patients.length,100);
assert.equal(patients.filter(p=>p.followup).length,30);
assert.equal(new Set(patients.map(p=>p.name)).size,100);
assert.equal(new Set(patients.map(p=>p.bio)).size,100);
assert.equal(new Set(patients.map(p=>p.document)).size,100);
assert.deepEqual(categories.map(([name])=>patients.filter(p=>p.category===name).length),categories.map(([,n])=>n));
assert.equal(patients.filter(p=>p.category==='Сопутствующие'&&p.expected.length===2).length,10);
assert.equal(patients.filter(p=>p.category==='Соматические'&&p.expected.includes('med')).length,5);
assert.equal(patients.filter(p=>p.category==='Без расстройства'&&p.expected.includes('none')).length,5);
const replies=patients.flatMap(p=>p.dialogue.flatMap(t=>t.replies));
assert.equal(replies.length,2100);
assert.equal(new Set(replies).size,2100);
assert.equal(chapters.length,8);
assert.equal(new Set(chapters.flatMap(c=>c[6].map(choice=>choice[4]))).size,24);
const campaign=chapters.flatMap(c=>c[2]);
assert.equal(new Set(campaign).size,16);
assert.ok(campaign.every(id=>id>0&&id<=90));
for(const p of patients) {
  assert.ok(p.age>=18&&p.age<=110);
  assert.ok(p.expected.every(x=>p.options.includes(x)));
  assert.ok(p.tactic in tactics);
  assert.ok(p.dialogue.every(t=>t.replies.length===3&&t.replies.every(x=>x.length>16)));
}
const src=await readdir('src');
for(const name of src) {
  const code=await readFile(join('src',name),'utf8');
  assert.doesNotMatch(code,/\.innerHTML|\.outerHTML|eval\s*\(|document\.write\s*\(|new Function\s*\(/u);
}
const html=await readFile('index.html','utf8');
assert.match(html,/default-src 'none'/);
assert.doesNotMatch(html,/<script[^>]*>\s*[^<\s]|\son\w+=/u);
console.log('100 dossiers, 2,100 distinct dialogue responses, 30 follow-up records, 24 campaign choices.');