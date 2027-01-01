// The little person. avatar(look) returns SVG markup; pose(el, p) moves its limbs.
// Origin is the ground between the feet; y goes up as negative numbers.
const INK='#6d1c30',PAPER='#fffdf9';
const SKIN=['#f8e3d3','#efcfb4','#deb18d','#c69168','#a87350','#8a5a40','#704532','#5c3629'];
// Order matters: saved avatars store the position in these lists.
const HAIR=['#2f2629','#4a3229','#6f4a35','#9a7149','#cdb07a','#9c5236','#9a9492','#ebe4d8','#a8606a','#5f7387','#5d7263','#75647f'];
const CLOTH=['#8a2338','#b9825a','#d9bd84','#6f8069','#a9b8ab','#5f748a','#7d6b86','#d3a6a1','#f3eadb','#3f3a42'];
const OPTIONS={
 hair:[['short','Short'],['spiky','Spiky'],['curls','Curls'],['afro','Afro'],['bob','Bob'],['long','Long'],['wavy','Wavy'],['pony','Ponytail'],['buns','Two buns'],['topknot','Top bun'],['braids','Braids'],['locs','Locs'],['scarf','Headscarf'],['none','No hair']],
 eyes:[['dots','Dots'],['big','Open'],['happy','Smiling'],['wink','Wink'],['lash','Lashes'],['sleepy','Sleepy']],
 mouth:[['smile','Smile'],['grin','Grin'],['small','Small'],['tongue','Smirk']],
 beard:[['none','None'],['stubble','Stubble'],['tache','Moustache'],['full','Beard']],
 glasses:[['none','None'],['round','Round'],['square','Square'],['shades','Shades']],
 top:[['tee','T-shirt'],['stripe','Stripes'],['hoodie','Hoodie'],['dungarees','Dungarees'],['dress','Dress']],
 bottom:[['trousers','Trousers'],['shorts','Shorts'],['skirt','Skirt']],
 extra:[['none','None'],['flower','Flower'],['headband','Headband'],['beanie','Beanie'],['cap','Cap'],['bow','Bow'],['aid','Hearing aid'],['star','Star clip']]
};
const LOOK={skin:2,hair:'short',hairC:1,eyes:'dots',mouth:'smile',beard:'none',freckles:false,glasses:'none',top:'tee',topC:0,bottom:'trousers',bottomC:9,extra:'none',name:''};
const pick=a=>a[Math.random()*a.length|0];
function randomLook(name){const l={name:name||''};for(const k in OPTIONS)l[k]=pick(OPTIONS[k])[0];
 if(Math.random()<.7)l.beard='none';if(Math.random()<.5)l.glasses='none';
 l.skin=Math.random()*SKIN.length|0;l.hairC=Math.random()*HAIR.length|0;l.topC=Math.random()*CLOTH.length|0;
 do l.bottomC=Math.random()*CLOTH.length|0;while(l.bottomC===l.topC);l.freckles=Math.random()<.3;return l}
function cleanLook(o){const l={...LOOK};if(!o||typeof o!=='object')return l;
 for(const k in OPTIONS)if(OPTIONS[k].some(x=>x[0]===o[k]))l[k]=o[k];
 const n=(v,a,d)=>Number.isInteger(v)&&v>=0&&v<a.length?v:d;
 l.skin=n(o.skin,SKIN,l.skin);l.hairC=n(o.hairC,HAIR,l.hairC);l.topC=n(o.topC,CLOTH,l.topC);l.bottomC=n(o.bottomC,CLOTH,l.bottomC);
 l.freckles=!!o.freckles;l.name=typeof o.name==='string'?o.name.slice(0,24):'';return l}

const CAP='M-48 4C-54-34-31-55 0-55S54-34 48 4C45-9 39-17 31-23C12-12-16-13-31-23C-39-17-45-9-48 4Z';
const dots=(a)=>a.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
const ring=(from,to,n,R,r,cy=0)=>dots(Array.from({length:n},(_,i)=>{const t=(from+(to-from)*i/(n-1))*Math.PI/180;return[Math.cos(t)*R,cy+Math.sin(t)*R,r]}));
function hairParts(s){
 const cap=`<path d="${CAP}"/>`;
 switch(s){
 case'short':return['','<path d="M-48 4C-56-34-34-58-4-58C32-60 54-36 48 4C46-8 42-16 36-24C18-18-6-20-20-30C-26-22-42-16-48 4Z"/>'];
 case'spiky':return['','<path d="M-48 4L-57-22L-45-28L-47-48L-29-46L-22-66L-5-53L8-70L18-52L37-57L36-41L54-34L46-20L48 4C44-10 38-18 30-22L18-12L8-22L-4-12L-16-23L-30-17C-38-16-44-8-48 4Z"/>'];
 case'curls':return[ring(160,380,11,45,15,-4),ring(190,350,8,42,15,-2)+dots([[-18,-34,14],[0,-38,15],[18,-34,14]])];
 case'afro':return['<circle cx="0" cy="-16" r="68"/>',cap];
 case'bob':return['<path d="M-56-6C-58-44-32-60 0-60S58-44 56-6V28Q56 42 42 42H-42Q-56 42-56 28Z"/>',cap];
 case'long':return['<path d="M-54-6C-56-44-32-60 0-60S56-44 54-6L62 74Q62 88 46 86L-46 86Q-62 88-62 74Z"/>',cap];
 case'wavy':return['<path d="M-54-10C-54-46-30-60 0-60S54-46 54-10C66 2 50 16 62 30C72 46 54 54 60 70C48 84 26 72 0 72S-48 84-60 70C-54 54-72 46-62 30C-50 16-66 2-54-10Z"/>',cap];
 case'pony':return['<path d="M26-50C66-66 88-30 78 10C74 34 64 46 54 50C60 26 56 0 36-22Z"/>',cap];
 case'buns':return[dots([[-40,-48,21],[40,-48,21]]),cap];
 case'topknot':return['<circle cx="0" cy="-68" r="22"/>',cap];
 case'braids':return['',cap+dots([[-50,8,11],[-53,25,11],[-55,42,11],[-55,58,10],[50,8,11],[53,25,11],[55,42,11],[55,58,10]])];
 case'locs':return['<g fill="none" stroke="var(--hair)" stroke-width="13" stroke-linecap="round"><path d="M-44-20Q-60 20-54 54M-34-30Q-44 30-38 66M44-20Q60 20 54 54M34-30Q44 30 38 66M-14-30V60M14-30V60"/></g>',cap+'<g fill="none" stroke="#6d1c3066" stroke-width="2.5"><path d="M-20-50Q-30-34-30-24M0-54V-18M20-50Q30-34 30-24"/></g>'];
 case'scarf':return['<path d="M-50 20C-64 54-50 74 0 74S64 54 50 20Z"/>','<path fill-rule="evenodd" d="M0-60C-38-60-58-34-57 0C-56 38-32 58 0 58S56 38 57 0C58-34 38-60 0-60ZM0-36C24-36 38-20 38 4C38 28 22 42 0 42S-38 28-38 4C-38-20-24-36 0-36Z"/><path d="M-40 34C-20 62 24 62 46 28" fill="none" stroke="#6d1c3066" stroke-width="3" stroke-linecap="round"/>'];
 }return['','']}
// The head is drawn on a 47-unit circle and scaled down, which keeps the figure's proportions adult.
const HEAD=.5;
function avatar(l){
 const skin=SKIN[l.skin],hc=HAIR[l.hairC],tc=CLOTH[l.topC],bc=CLOTH[l.bottomC],ft=l.skin>4?'#1d0c0c':'#43202a';
 const[hb,hf]=hairParts(l.hair),dress=l.top==='dress',overall=l.top==='dungarees',ln=`stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
 const eye={dots:'<circle cx="-14" cy="3" r="3.4"/><circle cx="14" cy="3" r="3.4"/>',
  big:`<g fill="#fffdf9" stroke="${ft}" stroke-width="2.4"><ellipse cx="-14" cy="3" rx="7.5" ry="6"/><ellipse cx="14" cy="3" rx="7.5" ry="6"/></g><circle cx="-13.500" cy="3" r="3.4"/><circle cx="14.500" cy="3" r="3.4"/>`,
  happy:'<path class="ln" d="M-20 5Q-14-2-8 5M8 5Q14-2 20 5"/>',wink:'<path class="ln" d="M-20 4Q-14-1-8 4"/><circle cx="14" cy="3" r="3.4"/>',
  lash:'<circle cx="-14" cy="3" r="3.4"/><circle cx="14" cy="3" r="3.4"/><path class="ln" d="M-8 0Q-15-5-22 0L-25-3M8 0Q15-5 22 0L25-3"/>',
  sleepy:'<path class="ln" d="M-20 3Q-14 7-8 3M8 3Q14 7 20 3"/>'}[l.eyes];
 const mouth={smile:'<path class="ln" d="M-8 24Q0 30 8 24"/>',grin:`<path fill="#fffdf9" stroke="${ft}" stroke-width="2.4" stroke-linejoin="round" d="M-10 22H10Q7 32 0 32T-10 22Z"/>`,
  small:'<path class="ln" d="M-4 26H4"/>',tongue:'<path class="ln" d="M-8 26Q3 28 9 21"/>'}[l.mouth];
 const brow=l.glasses==='shades'?'':'<path class="ln" d="M-20-9Q-14-13-8-10M8-10Q14-13 20-9"/>';
 const bcol=l.hair==='scarf'||l.hair==='none'?HAIR[1]:hc;
 const beard={none:'',stubble:`<path fill="${bcol}" opacity=".22" d="M-38 10C-35 36-18 47 0 47S35 36 38 10C28 17 14 15 0 16S-28 17-38 10Z"/>`,
  tache:`<path fill="${bcol}" d="M0 16C-6 13-14 15-17 21C-11 21-5 22 0 20C5 22 11 21 17 21C14 15 6 13 0 16Z"/>`,
  full:`<path fill="${bcol}" stroke="${INK}" stroke-width="3" fill-rule="evenodd" d="M-39 2C-38 40-20 56 0 56S38 40 39 2C34 16 20 14 0 15S-34 16-39 2ZM-11 21H11Q8 33 0 33T-11 21Z"/>`}[l.beard];
 const gs=`fill="#fffdf955" stroke="${ft}" stroke-width="2.800"`;
 const gl={none:'',round:`<g ${gs}><circle cx="-15" cy="3" r="11.500"/><circle cx="15" cy="3" r="11.500"/><path fill="none" d="M-3.500 2Q0 0 3.500 2M-26 1L-38-2M26 1L38-2"/></g>`,
  square:`<g ${gs}><rect x="-27" y="-6" width="23" height="18" rx="4"/><rect x="4" y="-6" width="23" height="18" rx="4"/><path fill="none" d="M-4 1H4M-27 0L-38-2M27 0L38-2"/></g>`,
  shades:`<g fill="${ft}"><path d="M-28-6H-3V3Q-5 13-16 13T-28 3ZM3-6H28V3Q26 13 15 13T3 3Z"/><path d="M-38-6H38V-3H-38Z"/></g>`}[l.glasses];
 const es=`stroke="${INK}" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round"`;
 const ex={none:'',flower:`<g transform="translate(33 -30)" fill="#fffdf9" ${es}>`+dots([[0,-9,6.5],[9,-3,6.5],[6,8,6.5],[-6,8,6.5],[-9,-3,6.5]])+`<circle r="4.500" fill="${INK}"/></g>`,
  headband:`<path d="M-41-22Q0-48 41-22" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M-41-22Q0-48 41-22" fill="none" stroke="#e8cfc4" stroke-width="7" stroke-linecap="round"/>`,
  beanie:`<g ${es}><path fill="#d9c9b8" d="M-43-20C-43-52-24-66 0-66S43-52 43-20Z"/><rect x="-46" y="-30" width="92" height="17" rx="6" fill="#f3eadb"/></g>`,
  cap:`<g ${es}><path fill="#8a2338" d="M-43-20C-43-50-24-62 0-62S43-50 43-20Z"/><path fill="#8a2338" d="M4-26H54Q66-24 62-16H4Z"/></g>`,
  bow:`<g transform="translate(26 -44) rotate(18)" fill="#8a2338" ${es}><path d="M0 0L-18-10Q-22 0-18 10ZM0 0L18-10Q22 0 18 10Z"/></g>`,
  aid:`<path d="M42-6Q54-5 51 7T44 19" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="43" cy="19" r="4" fill="${INK}"/>`,
  star:`<path transform="translate(-30 -28) scale(.8)" fill="#fffdf9" ${es} d="M0-16L5-5L17-4L8 4L11 15L0 9L-11 15L-8 4L-17-4L-5-5Z"/>`}[l.extra];
 const torso='M-8-153Q-20-151-20-143L-16-112L-17-84H17L16-112L20-143Q20-151 8-153Q0-147-8-153Z';
 const neck=`<path d="M-6-164V-151Q0-144 6-151V-164Z" fill="${skin}" ${ln}/>`;
 const body=neck+(dress?`<path fill="${tc}" ${ln} d="M-8-153Q-20-151-20-143L-15-114L-29-46Q0-40 29-46L15-114L20-143Q20-151 8-153Q0-147-8-153Z"/><path d="M-15-114Q0-110 15-114M-9-100L-14-58M8-100L12-58" ${ln} fill="none" opacity=".7"/>`
  :(l.bottom==='skirt'&&!overall?`<path fill="${bc}" ${ln} d="M-16-94H16L27-44Q0-38-27-44Z"/><path d="M-6-82L-10-52M7-82L11-52" ${ln} fill="none" opacity=".6"/>`:`<path fill="${overall?tc:bc}" ${ln} d="M-16-98H16L17-78Q0-70-17-78Z"/>`)
  +`<path fill="${overall?'#fffdf9':tc}" ${ln} d="${torso}"/>`
  +(l.top==='stripe'?`<path d="M-18-136Q0-132 18-136M-17-125Q0-121 17-125M-16-114Q0-110 16-114M-16-103Q0-99 16-103M-17-93Q0-89 17-93" stroke="#fffdf9" stroke-width="3.500" fill="none"/>`:'')
  +(l.top==='hoodie'?`<path d="M-10-152Q0-136 10-152M-4-142V-130M4-142V-132M-10-106H10L13-92H-13Z" fill="none" ${ln} opacity=".8"/>`:'')
  +(overall?`<path fill="${tc}" ${ln} d="M-10-132H10L12-114L17-110V-80H-17V-110L-12-114Z"/><path d="M-9-132L-13-151M9-132L13-151" stroke="${INK}" stroke-width="6.500"/><path d="M-9-132L-13-151M9-132L13-151" stroke="${tc}" stroke-width="3"/><path d="M-6-124H6V-114H-6Z" fill="none" ${ln}/>`:''));
 const slv=overall?'#fffdf9':tc,legC=overall?tc:bc,legT=dress?0:overall?.95:{trousers:.95,shorts:.46,skirt:0}[l.bottom];
 const two=(k,c,w)=>`<path class="${k}" stroke="${INK}" stroke-width="${w+4}"/><path class="${k}" stroke="${c}" stroke-width="${w}"/>`;
 const limb=c=>`<g class="${c}"><circle r="6.500" fill="${skin}" stroke="${INK}" stroke-width="2"/>${two('sk',skin,8)}${two('sl',slv,11)}</g>`;
 const leg=c=>`<g class="${c}">${two('sk',skin,9)}${legT?two('sl',legC,13):''}<path class="shoe" fill="#43202a" stroke="${INK}" stroke-width="2" stroke-linejoin="round" d="M-6-9H4Q6-5 13-4Q16-3 16 0H-6Z"/></g>`;
 return `<g class="av" data-sleeve="${{hoodie:.93,stripe:.9}[l.top]||.42}" data-leg="${legT}" style="--hair:${hc}">
 <g class="hd"><g fill="${hc}" stroke="${INK}" stroke-width="4" paint-order="stroke" stroke-linejoin="round" transform="scale(.86 1)">${hb}</g></g>${leg('ll')}${leg('rl')}<g class="bd">${body}</g>
 <g class="hd"><g fill="${skin}" stroke="${INK}" stroke-width="4"><ellipse cx="-39" cy="6" rx="6" ry="8"/><ellipse cx="39" cy="6" rx="6" ry="8"/><path d="M-39-6C-39-34-24-48 0-48S39-34 39-6C39 26 22 47 0 47S-39 26-39-6Z"/></g>
 <g class="fc" fill="${ft}" style="--ft:${ft}">${l.freckles?`<g opacity=".55">${dots([[-25,12,1.5],[-20,15,1.5],[-28,16,1.5],[25,12,1.5],[20,15,1.5],[28,16,1.5]])}</g>`:''}
 ${beard}<g class="ey">${eye}</g>${brow}<path class="ln" d="M1 7Q5 14 0 15" opacity=".75"/>${mouth}</g><g fill="${hc}" stroke="${INK}" stroke-width="3.600" stroke-linejoin="round" paint-order="stroke" transform="scale(.86 1)">${hf}</g><g class="gl">${gl}</g>${ex}</g>${limb('la')}${limb('ra')}</g>`}

const mix=(a,b,t)=>a+(b-a)*t;
// split a quadratic curve so the sleeve covers only its first part
const quad=(s,c,e,t)=>{const m=[mix(s[0],c[0],t),mix(s[1],c[1],t)],n=[mix(c[0],e[0],t),mix(c[1],e[1],t)],p=[mix(m[0],n[0],t),mix(m[1],n[1],t)];return`M${s}Q${m} ${p}`};
const REST={la:[-27,-88],ra:[27,-88],ll:[-8,0],rl:[8,0],dy:0,tilt:0,lx:0,ly:0};
function pose(root,p){
 const av=root.querySelector('.av');if(!av)return;p={...REST,...p};
 const sl=+av.dataset.sleeve,lt=+av.dataset.leg,set=(g,k,d)=>g.querySelectorAll(k).forEach(x=>x.setAttribute('d',d));
 for(const[k,s]of[['la',-1],['ra',1]]){const g=av.querySelector('.'+k),a=[s*16,-145+p.dy],h=p[k],up=h[1]<-150,
  c=[mix(a[0],h[0],.5)+s*(up?13:6),mix(a[1],h[1],up?.3:.5)];
  set(g,'.sk',quad(a,c,h,1));set(g,'.sl',quad(a,c,h,sl));const o=g.firstElementChild;o.setAttribute('cx',h[0]);o.setAttribute('cy',h[1])}
 for(const[k,s]of[['ll',-1],['rl',1]]){const g=av.querySelector('.'+k),a=[s*8,-82+p.dy],f=p[k],c=[mix(a[0],f[0],.5)+(f[1]<-8?s*9:0),mix(a[1],f[1],.5)];
  set(g,'.sk',quad(a,c,[f[0],f[1]-6],1));set(g,'.sl',quad(a,c,[f[0],f[1]-6],lt));
  g.querySelector('.shoe').setAttribute('transform',`translate(${f}) scale(${s<0?-1:1} 1)`)}
 av.querySelector('.bd').setAttribute('transform',`translate(0 ${p.dy})`);
 av.querySelectorAll('.hd').forEach(h=>h.setAttribute('transform',`translate(0 ${-181+p.dy}) rotate(${p.tilt}) scale(${HEAD})`));
 for(const k of['.fc','.gl'])av.querySelector(k).setAttribute('transform',`translate(${p.lx} ${p.ly})`)}
