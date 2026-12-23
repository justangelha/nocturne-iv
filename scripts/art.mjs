import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {patients} from '../src/cases.mjs';

const palettes=[
  ['#acb8a5','#dde2d1','#586a61'],['#bcb9aa','#dedbd1','#70665b'],
  ['#b2bab9','#d6e0df','#596975'],['#c8baaf','#e3d6c9','#815f58'],
  ['#a7b3b0','#d3dbd1','#586d62'],['#b8b2bc','#dcd5df','#625b72']
];
const skin=['#efc5ab','#dba583','#c88e6f','#9d684e','#80513e','#e7ba95','#b47b62','#f1cbb3'];
const hair=['#382d29','#645042','#24292b','#81664e','#554147','#a17d55','#40312a','#85847a'];
const shapes=[
  'M65 122Q53 73 70 48Q103 15 142 30Q178 36 178 79L173 126Q167 96 149 73Q101 96 79 72Z',
  'M66 141Q43 101 56 60Q77 9 127 21Q188 15 187 107L194 202Q171 219 153 197L157 72Q111 46 79 86L92 200Q71 215 51 203Z',
  'M68 100Q49 59 69 44Q65 22 102 29Q113 9 138 28Q162 14 178 40Q195 41 182 74L174 120Q168 76 139 68Q97 92 70 81Z',
  'M66 119Q61 85 60 66Q62 38 87 30Q103 14 133 25Q163 23 177 55Q187 72 176 115L164 74Q134 70 114 60Q94 78 76 86Z',
  'M62 131Q48 90 55 60Q70 29 111 25Q160 13 182 56L183 145L170 169L161 81Q144 62 126 55Q93 78 77 94L80 159L58 151Z',
  'M67 106Q59 45 93 37Q125 18 153 43Q175 47 179 82L174 104Q156 62 120 62Q83 61 67 106Z',
  'M64 109Q50 73 68 51Q89 33 120 34Q155 35 175 66L178 104Q164 76 153 75Q132 87 109 73Q87 98 77 87Z',
  'M68 129Q53 94 62 59Q76 26 111 30Q137 16 161 36Q183 55 178 94L167 127L158 73Q124 45 108 70Q90 90 76 90Z'
];
function portrait(p,expression) {
  const i=p.id-1;
  const [base,light,cloth]=palettes[(i*7+Math.floor(i/6))%palettes.length];
  const s=skin[(i*5+Math.floor(i/8))%skin.length];
  const h=hair[(i*3+Math.floor(i/4))%hair.length];
  const face=43+(i*7)%14;
  const chin=178+(i*13)%18;
  const eyes=116+(i*11)%12;
  const spread=19+(i*5)%9;
  const lip=147+(i*3)%14;
  const worried=expression==='tense', open=expression==='open';
  const brow=worried?-6:open?3:0;
  const side=i%4;
  const head=129+((i*3)%11)-5;
  const tilt=(i%7)-3;
  const frames=i%5===1 ? '<g fill="none" stroke="#42413e" stroke-width="2.4"><rect x="83" y="'+(eyes-9)+'" width="31" height="22" rx="'+(4+i%8)+'"/><rect x="132" y="'+(eyes-9)+'" width="32" height="22" rx="'+(4+i%8)+'"/><path d="M114 '+(eyes-2)+'H132"/></g>' : '';
  const texture=Array.from({length:8},(_,n)=>'<path d="M'+(12+n*34)+' 246L'+(5+n*35)+' 286" />').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 248 286"><defs><pattern id="dots" width="9" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".55" fill="#192521" opacity=".22"/><circle cx="6" cy="10" r=".45" fill="#fff" opacity=".4"/></pattern></defs>'+
    '<rect width="248" height="286" fill="'+base+'"/><path d="M'+(9+i%20)+' 286V'+(120-i%15)+'a94 95 0 0 1 198 0v180" fill="'+light+'" opacity=".65"/><path d="M0 221H248M208 0v286" stroke="#fff" opacity=".28"/>'+
    '<g transform="rotate('+tilt+' 124 142) translate('+(head-124)+' 0)">'+
    '<path d="M2 287Q15 226 91 206L151 204Q218 220 246 287Z" fill="'+cloth+'"/><path d="M99 181v34q25 29 50 0v-34" fill="'+s+'"/><path d="M92 207l31 33-37-11-8-16m70-9-24 36 36-16 7-14" fill="#fbf5e6" opacity=".55"/>'+
    '<path d="M'+(124-face)+' 116Q'+(124-face-14)+' 48 124 42Q'+(124+face+14)+' 43 '+(124+face)+' 115L'+(124+face-5)+' 146Q157 '+(chin-4)+' 123 '+chin+'Q96 '+(chin-3)+' '+(124-face+2)+' 145Z" fill="'+s+'"/>'+
    '<path d="M126 81Q156 70 '+(124+face)+' 114L'+(124+face-4)+' 145Q156 '+(chin-6)+' 124 '+chin+'Q151 164 152 134Z" fill="#784c3c" opacity=".15"/>'+
    '<path d="'+shapes[(i+Math.floor(i/8))%shapes.length]+'" fill="'+h+'"/><path d="M74 66Q95 37 130 40q22 0 35 17" stroke="#fff" opacity=".15" stroke-width="2" fill="none"/>'+
    '<g stroke="'+h+'" stroke-linecap="round" fill="none" stroke-width="2.3"><path d="M'+(124-spread-10)+' '+(eyes-13)+'q10 '+(-5+brow)+' 20 0M'+(124+spread-10)+' '+(eyes-13)+'q10 '+(-5+brow)+' 20 0"/></g>'+
    '<g fill="#292927"><ellipse cx="'+(124-spread)+'" cy="'+eyes+'" rx="'+(3+i%3)+'" ry="'+(worried?3.5:2.6)+'"/><ellipse cx="'+(124+spread)+'" cy="'+eyes+'" rx="'+(3+i%3)+'" ry="'+(worried?3.5:2.6)+'"/></g>'+
    '<path d="M'+(125+side)+' '+(eyes+2)+'q-4 9 -5 16l8 1" stroke="#66473c" opacity=".57" fill="none" stroke-width="1.5"/>'+
    '<path d="M'+(114-side)+' '+lip+'q'+(10+side)+' '+(worried?-6:open?10:1)+' '+(19+side*2)+' 0" fill="none" stroke="#743e40" stroke-width="2.1" stroke-linecap="round"/>'+
    (p.age>=48?'<g stroke="#795047" opacity=".49" stroke-width="1"><path d="M81 135l10 3m68 0 8-4m-29 28 3 6M111 160l-3 6" fill="none"/></g>':'')+frames+
    (i%6===0?'<circle cx="78" cy="149" r="4" fill="none" stroke="#ead6a1" stroke-width="2"/>':'')+
    (i%12===5?'<path d="M91 151q30 29 62 0l-3 21q-29 28-54 0Z" fill="'+h+'" opacity=".55"/>':'')+
    '</g><g stroke="#fff" opacity=".13">'+texture+'</g><rect width="248" height="286" fill="url(#dots)"/></svg>';
}

export function room(variant='evening') {
  const modes={
    evening:['#b9bda8','#cdd0bc','#7e8d80','#bbc4ac','#314740','#a8a796','#9d8a73','#594c3e'],
    morning:['#c9ccb5','#eeeed4','#94a592','#dae0bf','#536c55','#c0b79d','#c2a789','#695745'],
    clinic:['#bac4ba','#e3e7d9','#9ea997','#d4ddc4','#62796b','#b9b3a5','#ad957a','#655849'],
    story:['#a4a89e','#c3c8b6','#829083','#c5c6ae','#465d52','#9d9e8d','#978773','#574b41']
  };
  const [wall,glow,corner,glass,trees,floor,seat,wood]=modes[variant];
  const branches=Array.from({length:13},(_,i)=>{
    const x=355+(i*43)%389, y=85+(i*22)%114, tip=x+(i%2===0?36:-42);
    return '<path d="M'+x+' 384Q'+(x+17)+' 215 '+(x-12)+' '+y+'m23 144Q'+(x+8)+' 167 '+tip+' '+(y+19)+'m-14 112 '+(x-23)+' -'+(y+23)+'"/>';
  }).join('');
  const books=Array.from({length:15},(_,i)=>'<path d="M'+(202+(i%8)*13)+' '+(317+Math.floor(i/8)*48)+'v-'+(20+i%5*4)+'h'+(7+i%3)+'v'+(20+i%5*4)+'" fill="'+['#675c4b','#ac8d72','#566b63','#a2987b','#8b8b75'][i%5]+'"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 565" preserveAspectRatio="xMidYMid slice"><defs>'+
    '<linearGradient id="wall" x1="0" x2="1" y1="0" y2=".6"><stop stop-color="'+wall+'"/><stop offset="1" stop-color="'+glow+'"/></linearGradient>'+
    '<linearGradient id="window" x2="0" y2="1"><stop stop-color="'+glass+'"/><stop offset="1" stop-color="'+trees+'"/></linearGradient>'+
    '<linearGradient id="floor" x2="0" y2="1"><stop stop-color="'+floor+'"/><stop offset="1" stop-color="'+wood+'"/></linearGradient>'+
    '<pattern id="grain" width="13" height="11" patternUnits="userSpaceOnUse"><path d="M1 4h1m6 5h1m4-8h1" stroke="#22241e" opacity=".18"/><path d="M5 2h1m0 4h1m4 0h1m-9 5h1" stroke="white" opacity=".21"/></pattern>'+
    '<clipPath id="frame"><path d="M386 60L775 42v327l-389-8Z"/></clipPath></defs>'+
    '<rect width="850" height="565" fill="url(#wall)"/><path d="M0 0L212 78l-8 325L0 506Z" fill="'+corner+'" opacity=".58"/>'+
    '<path d="M0 452l210-67 640-7v187H0Z" fill="url(#floor)"/><path d="M0 453l212-68 638-9v16l-638 4-212 81Z" fill="'+wood+'" opacity=".45"/>'+
    '<g stroke="'+wood+'" opacity=".23" fill="none"><path d="M260 398L153 565m160-165 1 165m50-165 130 165m-74-165 263 165m-193-165 356 139M0 507q391-30 850-26M0 530q412-30 850-23"/></g>'+
    '<path d="M373 53l415-24v349l-415-8Z" fill="'+wood+'"/><g clip-path="url(#frame)"><rect x="378" y="35" width="414" height="340" fill="url(#window)"/><circle cx="666" cy="117" r="44" fill="#f3edc8" opacity=".5"/>'+
    '<path d="M371 257l72-88 54 38 75-62 54 51 46-42 117 89v151H371Z" fill="'+trees+'" opacity=".26"/><g fill="none" stroke="'+trees+'" stroke-width="2.2" opacity=".54">'+branches+'</g>'+
    '<path d="M384 307q108-50 234 9t170-22v75H383Z" fill="'+trees+'" opacity=".55"/></g>'+
    '<path d="M510 53v316m133-324v325M377 198l405-12" stroke="'+wood+'" stroke-width="10"/><path d="M370 372l423 8 15 14-453-11Z" fill="#b5ac93"/>'+
    '<path d="M0 489l0-88 384-41-55 65z" fill="#ebe5c0" opacity=".28"/>'+
    '<g><path d="M175 275h151v104H175Z" fill="#5c5547"/><path d="M183 280h136v90H183Z" fill="#82745c"/>'+books+'<path d="M178 319h147m-147 47h147" stroke="#4d473c" stroke-width="6"/><path d="M169 270h161v9H169Z" fill="#aa9677"/>'+
    '<path d="M193 181l93 4-2 77-92-2z" fill="#6c6655"/><path d="M199 187l81 4-1 65-80-2z" fill="#d2c7af"/><path d="M206 234l18-24 19 15 14-19 17 21v19h-68Z" fill="#8b9b8a"/>'+
    '<path d="M296 271l8-21-9-16h22l-5 16 7 21z" fill="#aea084"/></g>'+
    '<ellipse cx="474" cy="503" rx="283" ry="48" fill="#534d41" opacity=".22"/><path d="M165 486q265-83 581-21l45 60q-286 47-637 2Z" fill="#b5a68e"/><path d="M175 492q259-68 566-19l37 45q-277 40-607 2z" fill="'+floor+'"/>'+
    '<g><path d="M95 374q3-45 38-54l89 8q28 4 25 36l-9 96-132-3Z" fill="#68796c"/><path d="M94 394q-23-8-22 20l5 37q12 18 58 17l108-2 16-36q2-18-15-23l-17 26-119 3Z" fill="#879789"/><path d="M83 446q47 2 146-4l-3 23-131 6Z" fill="#607367"/><path d="M103 468l-8 35m123-38 8 31" stroke="#524838" stroke-width="7"/><path d="M116 354l57-3 17 54-63 7Z" fill="#b7a99a"/></g>'+
    '<g><path d="M614 362q-4-39 26-44l103-14q36 8 40 49l-3 109-174 3Z" fill="'+seat+'"/><path d="M609 392q-29-6-27 21l8 46q24 21 178 11l28-28q8-30-14-36l-24 28-135 5Z" fill="#b0a090"/><path d="M606 449q57 6 172-5l-6 28-157 4Z" fill="'+seat+'"/><path d="M622 474l-6 37m140-37 12 33" stroke="#584938" stroke-width="8"/><path d="M690 349l49-13 18 63-53 15Z" fill="#d0c6a9"/></g>'+
    '<g><ellipse cx="435" cy="450" rx="119" ry="32" fill="#544739" opacity=".32"/><path d="M342 438l-14 67m203-76 21 64m-101-33-2 63" stroke="#634e39" stroke-width="9"/><ellipse cx="438" cy="434" rx="116" ry="30" fill="#765e45"/><ellipse cx="438" cy="428" rx="116" ry="25" fill="#aa906d"/><path d="M372 416l69-8 20 19-69 11Z" fill="#d4cbac"/><path d="M379 419l66-9m-59 13 64-9" stroke="#8e816b" opacity=".5"/><ellipse cx="487" cy="426" rx="17" ry="6" fill="#796650"/><path d="M475 412h21l-4 15h-14Z" fill="#d5d9c9"/><path d="M493 416q15-4 6 6l-7 2" fill="none" stroke="#e0e1ce" stroke-width="2"/></g>'+
    '<path d="M823 422V235q0-19-19-19h-38" fill="none" stroke="#6b644f" stroke-width="4"/><path d="M781 196h-28l-13 30h53Z" fill="'+glow+'"/><ellipse cx="824" cy="428" rx="22" ry="5" fill="#6c614e"/>'+
    '<rect width="850" height="565" fill="url(#grain)"/></svg>';
}

function crc32(data) {
  let crc=0xffffffff;
  for (const byte of data) {
    crc^=byte;
    for(let i=0;i<8;i++) crc=crc&1 ? (crc>>>1)^0xedb88320 : crc>>>1;
  }
  return (crc^0xffffffff)>>>0;
}
function pngChunk(type,data) {
  const payload=Buffer.concat([Buffer.from(type),data]);
  const header=Buffer.alloc(4), footer=Buffer.alloc(4);
  header.writeUInt32BE(data.length); footer.writeUInt32BE(crc32(payload));
  return Buffer.concat([header,payload,footer]);
}
function icon(size) {
  const pixels=Buffer.alloc(size*(size*3+1));
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=x/size,v=y/size;
    const arch=u>.24&&u<.76&&v>.25&&v<.78&&(v>.49||((u-.5)/.26)**2+((v-.49)/.24)**2<1);
    const moon=(u-.594)**2+(v-.392)**2<.065**2;
    const seat=v>.683+Math.abs(u-.5)*.11;
    const line=(u>.478&&u<.508&&v>.25)||(v>.482&&v<.51);
    const rgb=arch&&!line ? moon?[237,227,187]:seat?[148,155,122]:[99,123,108]:[35,57,49];
    const offset=y*(size*3+1)+1+x*3;
    pixels.set(rgb,offset);
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(pixels)),pngChunk('IEND',Buffer.alloc(0))]);
}
export async function makeArt(directory) {
  const folder=join(directory,'assets'), faces=join(folder,'portraits');
  await mkdir(faces,{recursive:true});
  await Promise.all([
    ...patients.flatMap(p=>['neutral','open','tense'].map(e=>writeFile(join(faces,p.id+'-'+e+'.svg'),portrait(p,e)))),
    ...['evening','morning','clinic','story'].map(key=>writeFile(join(folder,key+'.svg'),room(key))),
    ...[192,512].map(size=>writeFile(join(folder,'icon-'+size+'.png'),icon(size)))
  ]);
}