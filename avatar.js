// The little person. avatar(look) returns SVG markup; pose(el, p) moves its limbs.
// Origin is the ground between the feet; y goes up as negative numbers.
const SKIN=['#ffe0cc','#f9c9a4','#eeb083','#d99463','#b9733f','#935429','#6d3b1e','#4b2817'];
const HAIR=['#2b2024','#5a3420','#8f5428','#c8843c','#f2cf6b','#d4552f','#a9a6ad','#f4efe6','#f7737b','#4f8fe8','#3da27a','#8a68c9'];
const CLOTH=['#f7626b','#ff9a3d','#ffce47','#3fa66d','#8fd3c4','#3f86dd','#8a68c9','#f6a8c0','#fff3dc','#2c3a5c'];
const OPTIONS={
 hair:[['short','Short'],['spiky','Spiky'],['curls','Curls'],['afro','Afro'],['bob','Bob'],['long','Long'],['wavy','Wavy'],['pony','Ponytail'],['buns','Two buns'],['topknot','Top bun'],['braids','Braids'],['locs','Locs'],['scarf','Headscarf'],['none','No hair']],
 eyes:[['dots','Dots'],['big','Big'],['happy','Smiling'],['wink','Wink'],['lash','Lashes'],['sleepy','Sleepy']],
 mouth:[['smile','Smile'],['grin','Grin'],['small','Small'],['tongue','Cheeky']],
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
 case'short':return['',cap+'<path d="M-6-54C4-66 20-64 22-58C14-60 10-56 8-50Z"/>'];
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
 case'locs':return['<g fill="none" stroke="var(--hair)" stroke-width="13" stroke-linecap="round"><path d="M-44-20Q-60 20-54 54M-34-30Q-44 30-38 66M44-20Q60 20 54 54M34-30Q44 30 38 66M-14-30V60M14-30V60"/></g>',cap+'<g fill="none" stroke="#0002" stroke-width="2.5"><path d="M-20-50Q-30-34-30-24M0-54V-18M20-50Q30-34 30-24"/></g>'];
 case'scarf':return['<path d="M-50 20C-64 54-50 74 0 74S64 54 50 20Z"/>','<path fill-rule="evenodd" d="M0-60C-38-60-58-34-57 0C-56 38-32 58 0 58S56 38 57 0C58-34 38-60 0-60ZM0-36C24-36 38-20 38 4C38 28 22 42 0 42S-38 28-38 4C-38-20-24-36 0-36Z"/><path d="M-40 34C-20 62 24 62 46 28" fill="none" stroke="#0002" stroke-width="3" stroke-linecap="round"/>'];
 }return['','']}
function avatar(l){
 const skin=SKIN[l.skin],hc=HAIR[l.hairC],tc=CLOTH[l.topC],bc=CLOTH[l.bottomC],dark=l.skin>4,ink='#2a2233',lip=dark?'#3a1712':'#8b2f3a';
 const[hb,hf]=hairParts(l.hair),dress=l.top==='dress',overall=l.top==='dungarees';
 const eye={dots:'<circle cx="-17" cy="4" r="4.6"/><circle cx="17" cy="4" r="4.6"/>',
  big:'<g fill="#fff"><circle cx="-17" cy="3" r="11"/><circle cx="17" cy="3" r="11"/></g><circle cx="-15" cy="4" r="6.5"/><circle cx="19" cy="4" r="6.5"/><g fill="#fff"><circle cx="-13" cy="1.5" r="2"/><circle cx="21" cy="1.5" r="2"/></g>',
  happy:'<path class="ln" d="M-24 6Q-17-4-10 6M10 6Q17-4 24 6"/>',wink:'<path class="ln" d="M-24 5Q-17-3-10 5"/><circle cx="17" cy="4" r="4.6"/>',
  lash:'<circle cx="-17" cy="4" r="5"/><circle cx="17" cy="4" r="5"/><path class="ln" stroke-width="2.6" d="M-21 1L-27-3M-23 5L-29 4M21 1L27-3M23 5L29 4"/>',
  sleepy:'<path class="ln" d="M-24 4Q-17 10-10 4M10 4Q17 10 24 4"/>'}[l.eyes];
 const mouth={smile:'<path class="ln" d="M-9 20Q0 29 9 20"/>',grin:`<path fill="${lip}" d="M-12 18H12Q10 33 0 33T-12 18Z"/><path fill="#fff" d="M-10 18H10V22H-10Z"/>`,
  small:'<path class="ln" d="M-4 22Q0 25 4 22"/>',tongue:'<path class="ln" d="M-10 20Q0 27 10 20"/><path fill="#f7737b" d="M0 24.500H9Q9 34 4.500 34T0 24.500Z"/>'}[l.mouth];
 const bcol=l.hair==='scarf'||l.hair==='none'?HAIR[0]:hc;
 const beard={none:'',stubble:`<path fill="${bcol}" opacity=".2" d="M-43 12C-38 38-20 46 0 46S38 38 43 12C30 16 20 12 0 13S-30 16-43 12Z"/>`,
  tache:`<path fill="${bcol}" d="M0 13C-6 9-16 11-20 19C-12 19-5 20 0 17C5 20 12 19 20 19C16 11 6 9 0 13Z"/>`,
  full:`<path fill="${bcol}" fill-rule="evenodd" d="M-46 2C-44 42-22 54 0 54S44 42 46 2C40 14 26 10 0 11S-40 14-46 2ZM-13 18H13Q10 34 0 34T-13 18Z"/>`}[l.beard];
 const gl={none:'',round:'<g fill="#fff5" stroke="#2a2233" stroke-width="3"><circle cx="-18" cy="4" r="13"/><circle cx="18" cy="4" r="13"/><path fill="none" d="M-5 3Q0 0 5 3M-31 2L-44-2M31 2L44-2"/></g>',
  square:'<g fill="#fff5" stroke="#2a2233" stroke-width="3"><rect x="-32" y="-7" width="27" height="21" rx="6"/><rect x="5" y="-7" width="27" height="21" rx="6"/><path fill="none" d="M-5 2H5M-32 1L-44-2M32 1L44-2"/></g>',
  shades:'<g fill="#2a2233"><path d="M-34-7H-4V4Q-6 15-19 15T-34 4ZM4-7H34V4Q32 15 19 15T4 4Z"/><path d="M-44-7H44V-3H-44Z"/></g><path d="M-28-2L-22 8M10-2L16 8" stroke="#fff8" stroke-width="3" stroke-linecap="round"/>'}[l.glasses];
 const ex={none:'',flower:'<g transform="translate(36 -36)" fill="#fff6e3">'+dots([[0,-9,7],[9,-3,7],[6,8,7],[-6,8,7],[-9,-3,7]])+'<circle r="5.500" fill="#ffb52e"/></g>',
  headband:'<path d="M-46-24Q0-50 46-24" fill="none" stroke="#ffce47" stroke-width="10" stroke-linecap="round"/>',
  beanie:'<path fill="#3f86dd" d="M-50-20C-50-52-26-68 0-68S50-52 50-20Z"/><rect x="-54" y="-30" width="108" height="17" rx="8.500" fill="#fff3dc"/><circle cy="-70" r="11" fill="#fff3dc"/>',
  cap:'<path fill="#f7626b" d="M-50-20C-50-50-28-64 0-64S50-50 50-20Z"/><path fill="#c9424d" d="M6-28H62Q76-26 70-15H6Z"/><circle cy="-64" r="5" fill="#c9424d"/>',
  bow:'<g transform="translate(28 -46) rotate(18)" fill="#f7626b"><path d="M0 0L-22-13Q-26 0-22 13ZM0 0L22-13Q26 0 22 13Z"/><circle r="6.500" fill="#c9424d"/></g>',
  aid:'<path d="M50-5Q62-4 59 8T51 20" fill="none" stroke="#3f86dd" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="20" r="4" fill="#3f86dd"/>',
  star:'<path transform="translate(-34 -32) scale(.9)" fill="#ffce47" d="M0-16L5-5L17-4L8 4L11 15L0 9L-11 15L-8 4L-17-4L-5-5Z"/>'}[l.extra];
 const torso='M-24-114Q0-122 24-114L29-60Q0-50-29-60Z';
 const body=dress?`<path fill="${tc}" d="M-24-114Q0-122 24-114L42-38Q0-24-42-38Z"/><path d="M-34-62Q0-52 34-62" stroke="#0002" stroke-width="4" fill="none"/>`
  :`<path fill="${overall?'#fff3dc':tc}" d="${torso}"/>`
  +(l.top==='stripe'?'<path d="M-26-98Q0-90 26-98M-27-82Q0-74 27-82M-28-67Q0-59 28-67" stroke="#fffb" stroke-width="6" fill="none"/>':'')
  +(l.top==='hoodie'?'<path d="M-16-76Q0-71 16-76L20-60Q0-54-20-60Z" fill="#0002"/><path d="M-6-112V-94M6-112V-92" stroke="#fff" stroke-width="3" stroke-linecap="round"/>':'')
  +(overall?`<path fill="${tc}" d="M-17-92H17L19-76L29-74V-58Q0-48-29-58V-74L-19-76Z"/><path d="M-15-90L-19-114M15-90L19-114" stroke="${tc}" stroke-width="7"/><circle cx="-14" cy="-87" r="3" fill="#ffce47"/><circle cx="14" cy="-87" r="3" fill="#ffce47"/><rect x="-8" y="-80" width="16" height="12" rx="3" fill="#0002"/>`:'')
  +(!overall&&l.bottom==='skirt'?`<path fill="${bc}" d="M-29-66Q0-58 29-66L40-34Q0-22-40-34Z"/>`:!overall?`<path fill="${bc}" d="M-28.500-66Q0-58 28.500-66L28-50Q0-42-28-50Z"/>`:'');
 const slv=overall?'#fff3dc':tc,legC=overall?tc:bc,legT=dress?0:overall?.95:{trousers:.95,shorts:.5,skirt:0}[l.bottom];
 const limb=(c)=>`<g class="${c}"><path class="sk" stroke="${skin}" stroke-width="13"/><path class="sl" stroke="${slv}" stroke-width="17"/><circle r="8" fill="${skin}"/></g>`;
 const leg=(c)=>`<g class="${c}"><path class="sk" stroke="${skin}" stroke-width="14"/>${legT?`<path class="sl" stroke="${legC}" stroke-width="19"/>`:''}<path class="shoe" fill="#fff6e3" stroke="#2c3a5c" stroke-width="0" d="M-9-9H5Q16-8 16 0H-9Z"/><path class="shoe" fill="#f7626b" d="M-9-3H16V2Q3 3-9 2Z"/></g>`;
 return `<g class="av" data-sleeve="${l.top==='hoodie'?.9:.48}" data-leg="${legT}" style="--hair:${hc}">
 <g class="hd" ><g fill="${hc}">${hb}</g></g>${leg('ll')}${leg('rl')}<g class="bd">${body}</g>
 <g class="hd"><circle cx="-47" cy="6" r="9" fill="${skin}"/><circle cx="47" cy="6" r="9" fill="${skin}"/><circle r="47" fill="${skin}"/><path d="M47 0A47 47 0 0 1-30 36A52 52 0 0 0 47 0" fill="#0000000d"/>
 <g class="fc" fill="${ink}"><g fill="#ff6f6f" opacity="${dark?.45:.5}"><ellipse cx="-29" cy="17" rx="8" ry="5.500"/><ellipse cx="29" cy="17" rx="8" ry="5.500"/></g>
 ${l.freckles?`<g fill="${dark?'#2a120a':'#b5602f'}" opacity=".65">${dots([[-30,11,1.7],[-24,14,1.7],[-34,16,1.7],[30,11,1.7],[24,14,1.7],[34,16,1.7]])}</g>`:''}
 ${beard}<g class="ey">${eye}</g>${mouth}</g><g fill="${hc}">${hf}</g><g class="gl">${gl}</g>${ex}</g>${limb('la')}${limb('ra')}</g>`}

const mix=(a,b,t)=>a+(b-a)*t;
// split a quadratic curve so the sleeve covers only its first part
const quad=(s,c,e,t)=>{const m=[mix(s[0],c[0],t),mix(s[1],c[1],t)],n=[mix(c[0],e[0],t),mix(c[1],e[1],t)],p=[mix(m[0],n[0],t),mix(m[1],n[1],t)];return`M${s}Q${m} ${p}`};
const REST={la:[-38,-64],ra:[38,-64],ll:[-13,0],rl:[13,0],dy:0,tilt:0,lx:0,ly:0};
function pose(root,p){
 const av=root.querySelector('.av');if(!av)return;p={...REST,...p};
 const sl=+av.dataset.sleeve,lt=+av.dataset.leg;
 for(const[k,s]of[['la',-1],['ra',1]]){const g=av.querySelector('.'+k),a=[s*23,-106+p.dy],h=p[k],up=h[1]<-120,
  c=[mix(a[0],h[0],.5)+s*(up?24:13),mix(a[1],h[1],up?.35:.5)];
  const q=g.children;q[0].setAttribute('d',quad(a,c,h,1));q[1].setAttribute('d',quad(a,c,h,sl));q[2].setAttribute('cx',h[0]);q[2].setAttribute('cy',h[1])}
 for(const[k,s]of[['ll',-1],['rl',1]]){const g=av.querySelector('.'+k),a=[s*13,-58+p.dy],f=p[k],c=[mix(a[0],f[0],.5)+(f[1]<-8?s*12:0),mix(a[1],f[1],.5)];
  g.querySelector('.sk').setAttribute('d',quad(a,c,[f[0],f[1]-5],1));const t=g.querySelector('.sl');if(t)t.setAttribute('d',quad(a,c,[f[0],f[1]-5],lt));
  g.querySelectorAll('.shoe').forEach(x=>x.setAttribute('transform',`translate(${f}) scale(${s<0?-1:1} 1)`))}
 av.querySelector('.bd').setAttribute('transform',`translate(0 ${p.dy})`);
 av.querySelectorAll('.hd').forEach(h=>h.setAttribute('transform',`translate(0 ${-157+p.dy}) rotate(${p.tilt})`));
 av.querySelector('.fc').setAttribute('transform',`translate(${p.lx} ${p.ly})`);av.querySelector('.gl').setAttribute('transform',`translate(${p.lx} ${p.ly})`)}
