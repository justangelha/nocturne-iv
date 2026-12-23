const svg='http://www.w3.org/2000/svg';
const icons={
  moon:'M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10Z',home:'m3 10 9-7 9 7v10H3z M9 20v-6h6v6',users:'M15 20H3v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4z M17 14a4 4 0 0 1 4 4v2h-3 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M16 4a3 3 0 0 1 0 6',book:'M12 5a7 7 0 0 0-9-1v15a7 7 0 0 1 9 1 7 7 0 0 1 9-1V4a7 7 0 0 0-9 1Zm0 0v15',clinic:'M4 20V5h12v15 M16 11h4v9H4 M8 8h4m-2-2v4 M8 20v-5h4v5',career:'M4 20h17 M7 17v-4h3v4m3 0V9h3v8m3 0V5h3v12',award:'M17 9a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM8 13l-2 7 6-2 6 2-2-7',note:'M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm1 4H3m4 5H3m4 5H3m8-9h5m-5 4h5',archive:'M4 8h16v13H4z M3 3h18v5H3zm6 9h6',settings:'M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-4 2v4',arrow:'M3 12h17m-7-7 7 7-7 7',chevron:'m9 6 6 6-6 6',plus:'M12 5v14M5 12h14',sun:'M12 4v2m0 12v2M4 12h2m12 0h2M6.3 6.3 8 8m8 8 1.7 1.7m0-11.4L16 8m-8 8-1.7 1.7 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',calendar:'M4 5h16v16H4zm0 5h16M8 3v4m8-4v4',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',menu:'M4 6h16M4 12h16M4 18h16',lock:'M6 11h12v9H6zm2 0V8a4 4 0 0 1 8 0v3',check:'m5 12 4 4 10-10',download:'M12 3v11m-5-5 5 5 5-5M4 16v4h16v-4',heart:'M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z',info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-1v5m0-9v1',layers:'m3 8 9-5 9 5-9 5Zm0 4 9 5 9-5m-18 4 9 5 9-5'
};

export function el(tag, attrs, ...children) {
  const node=document.createElement(tag);
  if (attrs) for (const [key,value] of Object.entries(attrs)) {
    if (value==null || value===false) continue;
    if (key==='on') for (const [event,listener] of Object.entries(value)) node.addEventListener(event,listener);
    else if (key==='value') node.value=value;
    else if (value===true) node.setAttribute(key,'');
    else node.setAttribute(key,String(value));
  }
  for(const item of children.flat(Infinity)) {
    if (item==null || item===false) continue;
    node.append(item instanceof Node ? item : document.createTextNode(String(item)));
  }
  return node;
}
export function icon(name,cls='') {
  const root=document.createElementNS(svg,'svg');
  root.setAttribute('viewBox','0 0 24 24');
  root.setAttribute('aria-hidden','true');
  root.setAttribute('class','icon '+cls);
  const path=document.createElementNS(svg,'path');
  path.setAttribute('d',icons[name]);
  root.append(path);
  return root;
}
export const button=(label,fn,cls='',attrs={})=>el('button',{type:'button',class:cls,on:{click:fn},...attrs},label);
export const tag=(text,cls='')=>el('span',{class:'tag '+cls},text);
export const pic=(path,alt,cls='',eager=false)=>el('img',{src:globalThis.nocturneIVAssets?.[path]??path,alt,class:cls,loading:eager?'eager':'lazy',decoding:'async'});
const ageRules=new Intl.PluralRules('ru');
export const ageText=age=>age+' '+({one:'год',few:'года'}[ageRules.select(age)]??'лет');
export const paragraph=(text,cls='')=>el('p',{class:cls},text);
export const title=(kicker,heading,description)=>el('header',{class:'page-title'},paragraph(kicker,'eyebrow'),el('h1',null,heading),description?paragraph(description,'muted'):null);
export const empty=(text,action)=>el('div',{class:'empty'},paragraph(text),action);
export const card=(cls,...content)=>el('section',{class:'card '+cls},content);
export const field=(label,control)=>el('label',{class:'field'},el('span',null,label),control);
export const bar=(value,max,label)=>el('progress',{value,max,'aria-label':label});
export function external(text,href) {
  return el('a',{href,target:'_blank',rel:'noopener noreferrer'},text);
}
