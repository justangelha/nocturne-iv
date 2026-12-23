import a from './cases-a.mjs';
import b from './cases-b.mjs';
import c from './cases-c.mjs';
import d from './cases-d.mjs';
import e from './cases-e.mjs';
import {reference, topics} from './reference.mjs';

/** @type {[string, number][]} */
export const categories = [
  ['Начальные',15], ['Средние',30], ['Дифференциальные',25],
  ['Сопутствующие',10], ['Соматические',5], ['Без расстройства',5], ['Закрытые досье',10]
];

export const patients = [a,b,c,d,e].flatMap(part => part.trim().split('\n')).map((line, index) => {
  const values = line.split('|');
  const [name,age,job,trait,bio,opening,time,pattern,impact,context,contrast,consent,document,code,analysis,followup=''] = values;
  if (values.length < 15 || values.length > 16 || values.slice(0,15).some(value => !value)) throw new Error('Поля досье: '+name);
  const [clinical, warning=''] = code.split('!');
  const [hypotheses, action] = clinical.split('^');
  const [correct, ...alternatives] = hypotheses.split('/');
  const expected = correct.split('+');
  const options = [...expected, ...alternatives];
  const tactic = action || (expected.includes('none') || expected.includes('hold') ? 'observe' : 'plan');
  if (options.some(key => !Object.hasOwn(reference,key)) || new Set(options).size !== options.length) throw new Error('Гипотезы: '+name);
  const id = index + 1;
  let boundary = 0;
  const category = categories.find(([,count]) => (boundary += count) >= id)?.[0];
  const facts = [opening,time,pattern,impact,context,contrast,consent];
  const echoes = [context,contrast,time,pattern,impact,context,contrast];
  const guarded = [
    'Мне пока проще объяснить, что я сказал в начале.',
    'Точную дату не обещал. Здесь важно не исказить порядок.',
    'Мне нужна пауза. Ощущение трудно описывать под давлением.',
    'Подождите. То, что не получается, не расскажет всё обо мне.',
    'Одного виноватого я сейчас не назову.',
    'Боюсь отвечать списком. Я не всё могу вспомнить сразу.',
    'Так я не даю согласия на запрос.'
  ];
  const dialogue = topics.map(([, ...questions], topic) => ({
    questions,
    replies: [
      facts[topic],
      echoes[topic]+' '+facts[topic],
      guarded[topic]+' '+(topic === 6 ? contrast : consent)
    ]
  }));
  const rotation = id % options.length;
  return {id,name,age:Number(age),job,trait,bio,opening,category,dialogue,facts,document,options:options.slice(rotation).concat(options.slice(0,rotation)),expected,tactic,warning,analysis,followup};
});
export const patientById = id => patients[id-1];
export const portraitPath = (id, expression = 'neutral') => './assets/portraits/'+id+'-'+expression+'.svg';
