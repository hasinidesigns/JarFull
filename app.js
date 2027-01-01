{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const fmt=(k,o={weekday:'long',day:'numeric',month:'long'})=>day(k).toLocaleDateString(undefined,o);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;return(h>>>0)};
const RIBBON=['#f7626b','#ffb52e','#3f86dd','#3da27a','#8a68c9','#ff8a4c'];
const PER_JAR=30;

// ---------- saving ----------
// A copy lives in this browser for instant loading; the viewer's private database space is the real store.
const DEF={perDay:1,days:[],prompts:true,kinds:Object.keys(KINDS),own:[],climb:'every',sky:'auto',font:'hand',look:null,ph:{},today:null};
const S={uid:null,notes:{},dirty:{},prof:{},pdirty:{},draft:''};
try{const o=JSON.parse(localStorage.getItem('jarful')||'null');if(o)Object.assign(S,o)}catch{}
const P=k=>S.prof[k]??DEF[k];
const keep=()=>{try{localStorage.setItem('jarful',JSON.stringify(S));return true}catch{return false}};
let base=null,ready={notes:false,prof:false},where='load',pushing=false;
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function setP(k,v){S.prof={...S.prof,[k]:v};S.pdirty[k]=(S.pdirty[k]||0)+1;keep();push()}
function saveNote(n){S.notes[n.id]=n;S.dirty[n.id]=(S.dirty[n.id]||0)+1;keep();push()}
function dropNote(id){delete S.notes[id];S.dirty[id]=(S.dirty[id]||0)+1;keep();push()}
async function push(){
 if(pushing||!base)return;pushing=true;
 try{let again=true;while(again){again=false;
  if(ready.notes)for(const id of Object.keys(S.dirty)){const v=S.dirty[id],n=S.notes[id],r=base.notes.doc(id);
   n?await r.set({...n}):await r.delete();if(S.dirty[id]===v)delete S.dirty[id];else again=true;keep()}
  if(ready.prof&&Object.keys(S.pdirty).length){const was={...S.pdirty};await base.prof.set(JSON.parse(JSON.stringify(S.prof))); // a key stays dirty until its save is confirmed
   for(const k in was)if(S.pdirty[k]===was[k])delete S.pdirty[k];
   keep();if(Object.keys(S.pdirty).length)again=true}}
  if(ready.notes&&ready.prof)status('cloud')
 }catch(e){status(e?.code==='invalid_argument'?'local':e?.code==='quota_exceeded'?'full':'retry');if(e?.code==='unavailable'||e?.code==='resource_exhausted')setTimeout(push,15000)}
 pushing=false}
function status(w){where=w;$('saved').textContent={load:'Checking for your saved notes…',slow:'Can’t reach your saved notes yet. Anything you write now is kept in this browser until it can sync.',
 cloud:'Your notes are saved to your account. Nobody else who opens this page can read them.',local:'Your notes are saved in this browser only, so they won’t follow you to another device. Clearing browser data removes them.',
 retry:'Some changes haven’t synced yet. They’re safe in this browser and will try again.',full:'Storage is full, so new notes are only being kept in this browser.'}[w]}
async function connect(){
 status('load');const slow=setTimeout(()=>where==='load'&&status('slow'),10000);
 try{
  if(!window.claude?.use){clearTimeout(slow);return status('local')}
  const[db,user]=await Promise.all([claude.use('db'),claude.use('user')]),id=db&&user?await user.id():null;
  if(!id){clearTimeout(slow);return status('local')}
  if(S.uid&&S.uid!==id){Object.assign(S,{notes:{},dirty:{},prof:{},pdirty:{},draft:''});$('note').value='';refresh()}
  S.uid=id;keep();
  base={notes:db.collection(`data/users/${id}/lists/notes`),prof:db.doc(`data/users/${id}/profile`)};
  const bad=()=>{clearTimeout(slow);status('retry')};
  base.notes.onSnapshot(q=>{if(q.metadata.fromCache)return;clearTimeout(slow);
   const m={};q.docs.forEach(d=>{const n=d.data();if(n&&typeof n.text==='string'&&/^\d{4}-\d\d-\d\d$/.test(n.d))m[d.id]={...n,id:d.id}});
   for(const k in S.dirty)S.notes[k]?m[k]=S.notes[k]:delete m[k];
   const same=JSON.stringify(Object.keys(m).sort().map(k=>m[k].text+m[k].d))===JSON.stringify(Object.keys(S.notes).sort().map(k=>S.notes[k].text+S.notes[k].d));
   S.notes=m;ready.notes=true;keep();if(!same)refresh();push()},bad);
  base.prof.onSnapshot(d=>{if(d.metadata.fromCache)return;
   const r=d.exists?{...d.data()}:{};for(const k in S.pdirty)r[k]=k==='ph'?{...r.ph,...S.prof.ph}:S.prof[k];
   if(!d.exists)for(const k in S.prof)if(!(k in r)){r[k]=S.prof[k]}
   const same=JSON.stringify(r)===JSON.stringify(S.prof);S.prof=r;ready.prof=true;keep();if(!same)refresh();push()},bad);
 }catch{clearTimeout(slow);status('local')}}

const all=()=>Object.values(S.notes).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.t-b.t);
const on=k=>all().filter(n=>n.d===k);
const look=()=>cleanLook(P('look'));

// ---------- prompts ----------
function pool(){const kinds=P('kinds');let p=PROMPTS.filter(x=>kinds.includes(x.k)).concat(P('own').map(o=>({id:'o'+o.id,t:o.t,k:'own'})));
 if(kinds.includes('past')){const old=day(key());old.setDate(old.getDate()-7);const lim=key(old);
  p=p.concat(all().filter(n=>n.d<=lim).slice(-20).map(n=>{const s=n.text.replace(/\s+/g,' ').trim(),q=s.length>70?s.slice(0,67).trimEnd()+'…':s;
   return{id:'n'+n.id,k:'past',t:`On ${fmt(n.d,{day:'numeric',month:'long'})} you wrote “${q}” What’s happened with that since?`}}))}
 return p.length?p:PROMPTS}
const score=p=>{const h=P('ph')[p.id];return h?h[0]+2*h[1]:0}; // seen once = back of the queue; swapped away = further back
function choose(not){const t=key();let p=pool().filter(x=>x.id!==not);if(!p.length)p=pool();
 const past=p.filter(x=>x.k==='past'),rest=p.filter(x=>x.k!=='past');
 let from=rest.length?rest:past;if(past.length&&hash(t+(not||''))%4===0)from=past;
 return from.map(x=>[score(x),hash(t+x.id),x]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])[0][2]}
let auto=null; // today's automatic pick stays in memory; it is only saved once it's used or swapped
function current(){const c=P('today');if(c&&c.d===key()&&c.t)return c;
 if(auto?.d!==key()){const p=choose(c?.id);auto={d:key(),id:p.id,t:p.t}}return auto}
function setPrompt(p,swappedFrom){const c={d:key(),id:p.id,t:p.t},ph={...P('ph')};
 if(swappedFrom){const o=ph[swappedFrom]||[1,0];ph[swappedFrom]=[o[0],o[1]+1]}
 const h=ph[p.id]||[0,0];ph[p.id]=[h[0]+1,h[1]];setP('ph',ph);setP('today',c);return c}

// ---------- today ----------
let forDay=null,more=false,busy=false;
function torn(el){ // ripped left and right edges, as in the sketch
 const pts=[],n=13,r=i=>[3,13,6,16,2,11,5,15,4,12,7,14,3,10][i%14];
 for(let i=0;i<=n;i++)pts.push(`${r(i)}px ${i/n*100}%`);for(let i=n;i>=0;i--)pts.push(`calc(100% - ${r(i+5)}px) ${i/n*100}%`);
 el.style.clipPath=`polygon(${pts})`}
document.querySelectorAll('.paper').forEach(torn);
function drawToday(){
 const t=key(),n=on(t).length,max=P('perDay'),total=all().length,days=P('days'),name=look().name;
 const finished=!forDay&&n>0&&!more&&(max>0?n>=max:true);
 $('write').hidden=finished;$('done').hidden=!finished;
 if(finished){$('dhead').textContent=max>0?'That’s plenty for today':'It’s in the jar';
  $('dsub').textContent=total===1?'Your first note is in. Come back whenever something’s worth keeping.':`${plural(total,'note')} kept so far. Come back whenever something’s worth keeping.`;
  $('pull').hidden=total<2}
 else{
  const h=new Date().getHours();
  $('hello').textContent=forDay?'What was good that day?':n?'Anything else worth keeping?':'What’s one good thing?';
  $('sub').textContent=forDay?`Writing for ${fmt(forDay)}`:max>1&&n?`${n} of ${max} in the jar. Stopping here is fine too.`:days.length&&!days.includes(new Date().getDay())&&!n?'Not one of your writing days. The paper’s here if you want it.':`${h<5||h>=18?'Evening':h<12?'Morning':'Afternoon'}${name?', '+name:''}. One line is enough.`;
  const p=P('prompts');$('pbox').hidden=!p;$('swap').hidden=!p;$('ptoggle').textContent=p?'Blank page':'Give me a prompt';if(p)$('prompt').textContent=current().t}
 grow();drawScene()}
const grow=()=>{const e=$('note'),min=innerWidth<861?102:136;e.style.height='auto';e.style.height=Math.max(min,Math.ceil(e.scrollHeight/34)*34)+'px'};
$('note').addEventListener('input',()=>{S.draft=$('note').value;keep();grow();hot()});
$('note').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))$('form').requestSubmit()});
$('swap').onclick=()=>{const c=current();const p=choose(c.id);setPrompt(p,c.id);$('prompt').textContent=p.t};
$('ptoggle').onclick=()=>{setP('prompts',!P('prompts'));drawToday();$('note').focus()};
$('again').onclick=()=>{more=true;drawToday();$('note').focus()};
$('form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;
 const text=$('note').value.trim();if(!text){$('note').focus();return}
 const d=forDay||key(),first=!on(d).length,mode=P('climb'),n={id:rid(),d,t:Date.now(),text,c:all().length%RIBBON.length};
 if(P('prompts')){const c=current();n.p=c.t;if(c===auto)setPrompt(c)}
 const from=$('paper').getBoundingClientRect();
 busy=true;S.draft='';saveNote(n); // saved first, so closing the tab mid-climb loses nothing
 const back=forDay;const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(!(calm||mode==='never'||(mode==='first'&&!first)))await climb(n,from);
 $('note').value='';busy=false;more=false;forDay=null;
 $('write').style.opacity='';$('write').inert=false;
 if(P('prompts')&&P('perDay')!==1)setPrompt(choose(current().id));
 drawToday();
 if(back){sel=back;toast('Added to '+fmt(back,{day:'numeric',month:'long'}))}
 if(!$('done').hidden){$('dhead').focus({preventScroll:true})}else $('note').focus({preventScroll:true})});

// ---------- scene ----------
const scene=$('scene');
const BASE=[192,520],TOP=[318,214];const along=y=>BASE[0]+(BASE[1]-y)/(BASE[1]-TOP[1])*(TOP[0]-BASE[0]);
{let r='';for(let y=496;y>226;y-=32)r+=`M${along(y)-22} ${y}H${along(y)+22}`;
 $('ladder').innerHTML=`<path stroke="#d68a4c" d="${r}"/><path d="M${BASE[0]-24} ${BASE[1]}L${TOP[0]-24} ${TOP[1]}M${BASE[0]+24} ${BASE[1]}L${TOP[0]+24} ${TOP[1]}"/>`}
document.querySelector('.stars').innerHTML=Array.from({length:46},(_,i)=>`<circle cx="${hash('x'+i)%1440}" cy="${hash('y'+i)%430}" r="${1.5+hash('r'+i)%3}"/>`).join('');
const roll=c=>`<rect x="-30" y="-10" width="60" height="20" rx="9" fill="#fff8e2"/><path d="M-22 5H24" stroke="#e6d6ab" stroke-width="3" stroke-linecap="round"/><ellipse cx="27" rx="6" ry="10" fill="#efdfb4"/><path d="M27-5Q31 0 27 4Q24 1 27-1" fill="none" stroke="#b79a5c" stroke-width="2"/><rect x="-9" y="-11" width="11" height="22" rx="3" fill="${c}"/>`;
const SPOT=i=>{const r=i/5|0,c=i%5,half=82+r*5;return[440+(c-2)*half/2.3+(r%2?9:-9),500-r*36+hash('j'+i)%9,(hash('t'+i)%44)-22]};
function jarNotes(){const a=all(),n=a.length;const start=n?Math.floor((n-1)/PER_JAR)*PER_JAR:0;return a.slice(start)}
function drawScrolls(skip){$('scrolls').innerHTML=jarNotes().map((n,i)=>{if(n.id===skip)return'';const[x,y,r]=SPOT(i);return`<g transform="translate(${x} ${y}) rotate(${r})">${roll(RIBBON[n.c%6]||RIBBON[0])}</g>`}).join('')}
function drawFlowers(){ // one flower per day written, and they never wilt
 const k=Math.min(26,new Set(all().map(n=>n.d)).size);
 $('flowers').innerHTML=Array.from({length:k},(_,i)=>{const x=(20+i*269)%660,y=506+hash('f'+i)%36,c=['#fff6e3','#ffce47','#ff8f8f','#ffb765'][i%4],s=.7+hash('s'+i)%5/10;
  return`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q-3-14 0-26M0-8Q9-10 11-17Q2-17 0-8" stroke="#1f6b4d" stroke-width="3.500" fill="#1f6b4d" /><g transform="translate(0 -32)" fill="${c}">${dots([[0,-7,5.5],[7,-2,5.5],[4,6,5.5],[-4,6,5.5],[-7,-2,5.5]])}<circle r="4" fill="${i%4===1?'#f7626b':'#ffb52e'}"/></g></g>`}).join('')}
function setSky(){const h=new Date().getHours(),s=P('sky');$('v-today').dataset.sky=s!=='auto'?s:h>=20||h<6?'night':h>=17||h<8?'sunset':'day'}
const HOME=[104,520];let meAt=[...HOME],lookTo=[0,0];
function place(x,y,p,face=1){meAt=[x,y];$('me').setAttribute('transform',`translate(${x} ${y}) scale(${face} 1)`);$('shade').setAttribute('cx',x);$('shade').setAttribute('opacity',y>515?.25:0);pose($('me'),p)}
const lid=(x,y,r)=>$('lid').setAttribute('transform',`translate(${x} ${y}) rotate(${r})`);
function drawScene(){if(busy)return;setSky();$('me').innerHTML=avatar(look());place(...HOME,{lx:lookTo[0],ly:lookTo[1]});lid(440,196,0);$('held').innerHTML=$('spark').innerHTML=$('falling').innerHTML='';drawScrolls();drawFlowers();$('bubble').hidden=!!P('look');
 const n=jarNotes().length;scene.setAttribute('aria-label',`Your avatar beside a ladder and a jar holding ${plural(n,'note')}`)}
addEventListener('pointermove',e=>{if(busy||$('v-today').hidden)return;const m=scene.getScreenCTM();if(!m)return;const x=e.clientX-(m.a*104+m.e),y=e.clientY-(m.d*363+m.f),d=Math.hypot(x,y)||1,k=Math.min(1,d/160);lookTo=[x/d*6*k,y/d*4*k];
 pose($('me'),{lx:lookTo[0],ly:lookTo[1],tilt:x/d*3*k})});

let rush=1;
const ease=t=>t<.5?2*t*t:1-(-2*t+2)**2/2;
const tw=(ms,f)=>new Promise(done=>{let t=0,last=performance.now();const step=now=>{t+=(now-last)*rush/ms;last=now;t>=1?(f(1),done()):(f(Math.max(0,t)),requestAnimationFrame(step))};requestAnimationFrame(step)});
$('skip').onclick=()=>{rush=25};
// walking and climbing: limbs follow a phase, the scroll stays in the raised hand
async function climb(n,from){
 rush=1;$('skip').hidden=false;$('bubble').hidden=true;drawScrolls(n.id);
 const idx=jarNotes().findIndex(x=>x.id===n.id),col=RIBBON[n.c],held=$('held');
 const ghost=$('paper').parentNode.cloneNode(true);ghost.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
 const ta=ghost.querySelector('textarea');const gp=document.createElement('p');gp.textContent=n.text;gp.style.cssText='font:400 23px/34px var(--hand);white-space:pre-wrap;overflow:hidden;max-height:200px;margin:0';ta.replaceWith(gp);ghost.querySelector('label')?.remove();
 ghost.setAttribute('aria-hidden','true');
 ghost.style.cssText=`position:absolute;z-index:4;width:${from.width}px;left:${from.left+scrollX}px;top:${from.top+scrollY}px;transform-origin:0 0;pointer-events:none`;ghost.firstElementChild.style.height=from.height+'px';
 document.body.append(ghost);$('write').style.opacity=0;$('write').inert=true;
 const gb=scene.getBoundingClientRect();if(gb.bottom>innerHeight||gb.top<0)$('actors').scrollIntoView({behavior:'smooth',block:innerWidth<861?'end':'nearest'});
 const UP={la:[-50,-218],ra:[50,-218]},m=scene.getScreenCTM(),W=150,H=78,
  tx=m.a*(HOME[0]-W/2)+m.e+scrollX-(from.left+scrollX),ty=m.d*(520-301)+m.f+scrollY-(from.top+scrollY),sx=m.a*W/from.width,sy=m.d*H/from.height;
 // 1. the paper flies to raised hands while the lid hops off
 await Promise.all([tw(950,t=>{const e=ease(t);ghost.style.transform=`translate(${tx*e}px,${ty*e-Math.sin(t*Math.PI)*60}px) rotate(${-5*Math.sin(t*Math.PI)}deg) scale(${mix(1,sx,e)},${mix(1,sy,e)})`;
   const a=Math.min(1,t*1.6);place(...HOME,{la:[mix(-38,-50,a),mix(-64,-218,a)],ra:[mix(38,50,a),mix(-64,-218,a)],ly:-5*a,dy:-4*Math.sin(t*Math.PI)})}),
  tw(1100,t=>{const e=ease(t);lid(mix(440,622,e),mix(196,408,e*e)-Math.sin(t*Math.PI)*90,mix(0,82,e))})]);
 ghost.remove();
 const sheet=w=>{const jag=(x,s)=>Array.from({length:7},(_,i)=>`${x+s*(i%2?5:0)},${-H/2+i*H/6}`);const L=-W/2,R=L+w;
  return`<polygon points="${jag(L,1).join(' ')} ${jag(R,-1).reverse().join(' ')}" fill="#fffdf4"/>${[-20,-6,8,22].map((y,i)=>`<path d="M${L+14} ${y}H${Math.max(L+14,R-14-i%2*26)}" stroke="#7f93b8" stroke-width="3.500" stroke-linecap="round"/>`).join('')}`};
 // 2. roll it up
 await tw(900,t=>{const e=ease(t),w=W*(1-e),r=3+e*10,x=-W/2+w;held.setAttribute('transform',`translate(${HOME[0]+e*W/2} ${258+e*40}) rotate(${-4+Math.sin(t*18)*3})`);
  held.innerHTML=(w>14?sheet(w):'')+`<rect x="${x-r}" y="${-H/2-2}" width="${r*2}" height="${H+4}" rx="${r}" fill="#f3e5bd"/><path d="M${x-r*.3} ${-H/2+6}V${H/2-6}" stroke="#d8c48d" stroke-width="2.500"/>`;
  place(...HOME,{la:[mix(-50,-10,e),-218+Math.sin(t*20)*4],ra:[mix(50,12,e),-218-Math.sin(t*20)*4],ly:-5,tilt:Math.sin(t*9)*3})});
 held.innerHTML=roll(col);
 const hold=(x,y,hx,hy,r)=>held.setAttribute('transform',`translate(${x+hx} ${y+hy}) rotate(${r})`);
 await tw(260,t=>{place(...HOME,{la:[mix(-10,-38,t),mix(-218,-64,t)],ra:[mix(12,46,t),mix(-218,-196,t)],dy:-7*Math.sin(t*Math.PI)});hold(...HOME,mix(2,46,t),mix(-222,-204,t),mix(90,-12,t))});
 // 3. walk to the ladder
 const walk=(x0,x1,ms,steps,carry,face=1)=>tw(ms,t=>{const a=t*steps*Math.PI,x=mix(x0,x1,t),s=Math.sin(a),c=Math.cos(a),b=-Math.abs(s)*4;
  place(x,520,{ll:[-9+c*16*(t<1),-Math.max(0,s)*12],rl:[9-c*16*(t<1),-Math.max(0,-s)*12],la:[-34-c*12,-66],ra:carry?[46,-196+b]:[34+c*12,-66],dy:b,lx:5},face);if(carry)hold(x,520,46,-204+b,-12+s*4)});
 await walk(HOME[0],BASE[0],850,4,true);
 // 4. climb
 const Y1=352,rungs=5;
 const up=(a,b,ms,carry)=>tw(ms,t=>{const e=t,y=mix(a,b,e),x=along(y),ph=Math.abs(y-520)/32*Math.PI,s=Math.sin(ph);
  place(x,y,{ll:[-12,-Math.max(0,s)*26],rl:[12,-Math.max(0,-s)*26],la:[-22,-132-s*18],ra:carry?[48,-194]:[22,-132+s*18],dy:-Math.abs(s)*3,tilt:s*3,lx:5,ly:-4});if(carry)hold(x,y,48,-202,-12+s*5)});
 await up(520,Y1,1900,true);
 // 5. drop it in
 const X1=along(Y1),hx=X1+48,hy=Y1-202,[ex,ey,er]=SPOT(idx);
 await tw(420,t=>{const e=ease(t);place(X1,Y1,{la:[-22,-132],ra:[mix(48,72,e),mix(-194,-168+ -30*Math.sin(t*Math.PI),e)],tilt:6*e,lx:6,ly:-2});hold(X1,Y1,mix(48,76,e),mix(-202,-178,e)-30*Math.sin(t*Math.PI)*e,mix(-12,20,e))});
 const sx0=X1+76,sy0=Y1-178;
 await tw(420,t=>{held.setAttribute('transform',`translate(${mix(sx0,440,t)} ${mix(sy0,206,t*t)-52*Math.sin(t*Math.PI)}) rotate(${mix(20,80,t)})`);place(X1,Y1,{la:[-22,-132],ra:[74,-160+t*20],tilt:6,lx:6,ly:4*t})});
 held.innerHTML='';const f=$('falling');f.innerHTML=roll(col);
 await tw(480,t=>{const q=t*t,b=t>.8?Math.sin((t-.8)*5*Math.PI)*8:0;f.setAttribute('transform',`translate(${mix(440,ex,t)} ${mix(206,ey,q)-b}) rotate(${mix(80,er,t)})`);place(X1,Y1,{la:[-22,-132],ra:[60,-130],tilt:8,lx:6,ly:5})});
 f.innerHTML='';f.removeAttribute('transform');drawScrolls();drawFlowers();
 // 6. a little cheer, then back down
 const cs=Array.from({length:12},(_,i)=>[i/12*Math.PI*2,RIBBON[i%6]]);
 await tw(650,t=>{$('spark').innerHTML=cs.map(([a,c])=>`<circle cx="${440+Math.cos(a)*(40+t*100)}" cy="${190+Math.sin(a)*(20+t*70)+t*t*30}" r="${9*(1-t)}" fill="${c}"/>`).join('');
  place(X1,Y1,{la:[-44,-200-Math.sin(t*14)*8],ra:[48,-200+Math.sin(t*14)*8],dy:-Math.abs(Math.sin(t*10))*6})});$('spark').innerHTML='';
 await Promise.all([up(Y1,520,1000,false),tw(1000,t=>{const e=ease(t);lid(mix(622,440,e),mix(408,196,1-(1-e)**2)-Math.sin(t*Math.PI)*70,mix(82,0,e))})]);
 await walk(BASE[0],HOME[0],600,3,false);
 $('skip').hidden=true}

// ---------- pulling a note out ----------
let lastPulled=null;
function pull(){const a=all();if(!a.length){$('note').focus();return}
 let b=a.filter(n=>n.id!==lastPulled&&n.d!==key());if(!b.length)b=a.filter(n=>n.id!==lastPulled);if(!b.length)b=a;
 const n=b[Math.random()*b.length|0];lastPulled=n.id;$('dlgd').textContent=fmt(n.d,{weekday:'long',day:'numeric',month:'long',year:'numeric'});$('dlgp').textContent=n.p||'';$('dlgt').textContent=n.text;$('dlgn').hidden=a.length<2;if(!$('dlg').open)$('dlg').showModal()}
$('pull').onclick=$('dlgn').onclick=pull;$('dlgx').onclick=()=>$('dlg').close();
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))$('dlg').close()});
$('jar').onclick=()=>busy||pull();$('jar').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();busy||pull()}};
let tt;function toast(m,label,fn){const t=$('toast');t.hidden=false;t.firstElementChild.textContent=m;const b=t.lastElementChild;b.hidden=!label;b.textContent=label||'';b.onclick=()=>{t.hidden=true;fn()};clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,label?8000:4000)}

// ---------- calendar ----------
let month=new Date();month=new Date(month.getFullYear(),month.getMonth(),1);let sel=key(),editing=null;
const first=(()=>{try{const l=new Intl.Locale(navigator.language);return((l.getWeekInfo?.()||l.weekInfo)?.firstDay??1)%7}catch{return 1}})();
const DOW=Array.from({length:7},(_,i)=>{const d=(first+i)%7;return[d,new Date(2023,0,1+d)]});
$('dow').innerHTML=DOW.map(([,d])=>`<span>${d.toLocaleDateString(undefined,{weekday:'short'})}</span>`).join('');
function drawCal(){const y=month.getFullYear(),m=month.getMonth(),t=key(),by={};all().forEach(n=>(by[n.d]??=[]).push(n));
 $('mname').textContent=month.toLocaleDateString(undefined,{month:'long',year:'numeric'});
 const len=new Date(y,m+1,0).getDate(),pad=(month.getDay()-first+7)%7;let h='<span></span>'.repeat(pad),c=0;
 for(let i=1;i<=len;i++){const k=key(new Date(y,m,i)),n=by[k];if(n)c++;const col=n?RIBBON[n[0].c%6]:'';
  h+=`<button data-k="${k}" ${k>t?'disabled':''} class="${n?'has':''} ${k===t?'today':''}" aria-pressed="${k===sel}" aria-label="${esc(fmt(k))}${n?', '+plural(n.length,'note'):''}" ${n?`style="background:${col}${k===sel?'':'70'}"`:''}>${i}</button>`}
 $('grid').innerHTML=h;const total=all().length;
 $('calsum').textContent=!total?'Days you write will light up here. Blank days stay blank, and nothing resets.':c?`${plural(c,'day')} with something good in ${month.toLocaleDateString(undefined,{month:'long'})}. Nothing here resets when you take a break.`:'Nothing written this month, and that’s fine. Your notes are all still here.';
 $('tocur').hidden=y===new Date().getFullYear()&&m===new Date().getMonth();$('next').disabled=new Date(y,m+1,1)>new Date();
 $('next').style.opacity=$('next').disabled?.35:1;drawDay();drawShelf()}
function noteCard(n,withDate){const e=editing===n.id;return`<div class="n" data-id="${esc(n.id)}">${withDate?`<small>${esc(fmt(n.d,{day:'numeric',month:'long',year:'numeric'}))}</small>`:''}${n.p?`<small>${esc(n.p)}</small>`:''}${e?`<label class="vh" for="ed">Edit note</label><textarea id="ed" maxlength="1200">${esc(n.text)}</textarea><button data-a="save">Save</button><button data-a="cancel">Cancel</button>`:`<p>${esc(n.text)}</p><button class="link" data-a="edit">Edit</button><button class="link" data-a="del">Remove</button>`}</div>`}
function drawDay(){const q=$('find').value.trim().toLowerCase();
 if(q){const r=all().reverse().filter(n=>(n.text+' '+(n.p||'')).toLowerCase().includes(q));$('dname').textContent=r.length?plural(r.length,'note')+' found':'No notes with that';$('dnotes').innerHTML=r.slice(0,60).map(n=>noteCard(n,true)).join('');return}
 const r=on(sel);$('dname').textContent=sel===key()?'Today':fmt(sel);
 $('dnotes').innerHTML=r.map(n=>noteCard(n)).join('')+`<p style="margin-top:14px"><button class="big" data-a="add">${r.length?'Add another':sel===key()?'Write today’s note':'Add a note for this day'}</button></p>`}
function drawShelf(){const n=all().length,full=Math.floor(n/PER_JAR),a=all();$('shelf').hidden=$('shelfh').hidden=!n;if(!n)return;const js=[];
 for(let i=0;i<=full;i++){const c=Math.min(PER_JAR,n-i*PER_JAR);if(c>0)js.push([i,c])}
 $('shelf').innerHTML=js.map(([i,c])=>{const s=a.slice(i*PER_JAR,i*PER_JAR+c);return`<figure><figcaption>${c===PER_JAR?'Full jar':plural(c,'note')}</figcaption><svg viewBox="0 0 84 100" aria-hidden="true"><path d="M18 26C8 32 6 42 8 54L14 88Q15 98 26 98H58Q69 98 70 88L76 54C78 42 76 32 66 26Z" fill="#eafaff" stroke="#fff" stroke-width="4"/>${s.map((x,j)=>`<rect x="${20+(j%5)*9}" y="${88-(j/5|0)*10}" width="8" height="7" rx="3" fill="${RIBBON[x.c%6]}"/>`).join('')}<rect x="14" y="16" width="56" height="10" rx="5" fill="#f7626b"/><circle cx="42" cy="10" r="7" fill="#fff6e3"/></svg></figure>`}).join('')}
$('prev').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);drawCal()};$('next').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);drawCal()};
$('tocur').onclick=()=>{const d=new Date();month=new Date(d.getFullYear(),d.getMonth(),1);sel=key();drawCal()};
$('grid').onclick=e=>{const b=e.target.closest('button');if(!b)return;sel=b.dataset.k;editing=null;$('find').value='';drawCal();$('grid').querySelector(`[data-k="${sel}"]`)?.focus();if(innerWidth<861)$('daycard').scrollIntoView({behavior:'smooth',block:'nearest'})};
$('find').oninput=()=>{editing=null;drawDay()};
$('dnotes').onclick=e=>{const a=e.target.dataset.a;if(!a)return;const id=e.target.closest('.n')?.dataset.id,n=S.notes[id];
 if(a==='add'){forDay=sel===key()?null:sel;more=!forDay;location.hash='today';return}
 if(!n)return;if(a==='edit'){editing=id;drawDay();$('ed').focus()}if(a==='cancel'){editing=null;drawDay()}
 if(a==='save'){const t=$('ed').value.trim();if(t)saveNote({...n,text:t});editing=null;drawDay()}
 if(a==='del'){dropNote(id);drawCal();toast('Note removed','Undo',()=>{saveNote(n);refresh()})}};

// ---------- avatar ----------
const TABS=[['Skin',[['skin','Skin',SKIN],['freckles','Freckles']]],['Hair',[['hairC','Colour',HAIR],['hair','Style']]],['Face',[['eyes','Eyes'],['mouth','Mouth'],['beard','Facial hair'],['glasses','Glasses']]],['Clothes',[['topC','Top colour',CLOTH],['top','Top'],['bottomC','Bottom colour',CLOTH],['bottom','Bottom']]],['Extras',[['extra','Something extra']]]];
let tab=1;const VB={hair:'-82 -248 164 180',eyes:'-52 -206 104 100',mouth:'-52 -206 104 100',beard:'-58 -210 116 112',glasses:'-58 -210 116 112',top:'-66 -128 132 130',bottom:'-66 -116 132 130',extra:'-82 -248 164 180'};
function drawMirror(){$('mirror').innerHTML=avatar(look());pose($('mirror'),{ra:[62,-170],la:[-40,-66]})}
function drawMaker(){const l=look();drawMirror();if(document.activeElement!==$('aname'))$('aname').value=l.name;
 $('tabs').innerHTML=TABS.map(([n],i)=>`<button role="tab" id="tab${i}" aria-controls="opts" aria-selected="${i===tab}" data-i="${i}">${n}</button>`).join('');$('opts').setAttribute('aria-labelledby','tab'+tab);
 const hide=(l.top==='dress'||l.top==='dungarees');
 $('opts').innerHTML=TABS[tab][1].filter(([k])=>!(hide&&/^bottom/.test(k))).map(([k,lab,cols])=>`<fieldset><legend>${lab}</legend>${cols?`<div class="sw">${cols.map((c,i)=>`<button data-k="${k}" data-v="${i}" aria-pressed="${l[k]===i}" aria-label="${lab} ${i+1}" style="background:${c}"></button>`).join('')}</div>`:k==='freckles'?`<div class="chips">${[['Yes',1],['No',0]].map(([t,v])=>`<button data-k="freckles" data-v="${v}" aria-pressed="${l.freckles===!!v}">${t}</button>`).join('')}</div>`:`<div class="tiles">${OPTIONS[k].map(([v,t])=>`<button data-k="${k}" data-v="${v}" aria-pressed="${l[k]===v}"><svg viewBox="${VB[k]}" aria-hidden="true">${avatar({...l,[k]:v,...(k==='hair'?{extra:'none'}:{})})}</svg>${t}</button>`).join('')}</div>`}</fieldset>`).join('');
 $('opts').querySelectorAll('.tiles svg').forEach(s=>pose(s,{}))}
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b){tab=+b.dataset.i;drawMaker();$('tab'+tab).focus()}};
$('tabs').onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){tab=(tab+d+TABS.length)%TABS.length;drawMaker();$('tab'+tab).focus()}};
$('opts').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{k,v}=b.dataset,l=look();l[k]=/C$|skin/.test(k)?+v:k==='freckles'?v==='1':v;setP('look',l);drawMaker();$('opts').querySelector(`[data-k="${k}"][data-v="${v}"]`)?.focus()};
$('dice').onclick=()=>{setP('look',randomLook(look().name));drawMaker()};
let nt;$('aname').oninput=()=>{clearTimeout(nt);nt=setTimeout(()=>setP('look',{...look(),name:$('aname').value.trim()}),500)};

// ---------- settings ----------
let wipe=false;
const chips=(k,opts,cur)=>`<div class="chips">${opts.map(([v,t])=>`<button data-s="${k}" data-v="${v}" aria-pressed="${Array.isArray(cur)?cur.includes(v):cur===v}">${t}</button>`).join('')}</div>`;
function drawSet(){const own=P('own');
 $('setts').innerHTML=`<div class="card"><h2>Notes in one sitting</h2><p>One you mean is worth more than three you don’t. You can always stop early or add more.</p>${chips('perDay',[[1,'One'],[2,'Two'],[3,'Three'],[0,'No set number']],P('perDay'))}</div>
 <div class="card"><h2>Days you like to write</h2><p>Only changes the greeting. Other days are always open, and skipped days are never counted.</p>${chips('days',[['any','Whenever I like'],...DOW.map(([d,x])=>[d,x.toLocaleDateString(undefined,{weekday:'short'})])],P('days').length?P('days'):['any'])}</div>
 <div class="card"><h2>Prompts</h2><p>A new one each day, always optional. Swap any you don’t like and they’ll come up less.</p>${chips('prompts',[[true,'Show a prompt'],[false,'Blank page']],P('prompts'))}
 ${P('prompts')?`<p class="sub">Kinds you’d like</p>${chips('kinds',Object.entries(KINDS).map(([k,[t,d]])=>[k,`${t}<br><span style="font-weight:600;font-size:14px">${d}</span>`]),P('kinds')).replaceAll('<button','<button style="border-radius:20px;text-align:left"')}
 <p class="sub">Your own prompts</p><ul>${own.map(o=>`<li><span>${esc(o.t)}</span><button class="link" data-s="rm" data-v="${esc(o.id)}">Remove</button></li>`).join('')}</ul><form id="ownf"><label class="vh" for="ownt">New prompt</label><input id="ownt" maxlength="160" placeholder="What did the kids say today?" autocomplete="off"><button>Add</button></form>`:''}</div>
 <div class="card"><h2>The climb</h2><p>How often your avatar carries the note up the ladder.</p>${chips('climb',[['every','Every note'],['first','First note of the day'],['never','Never, just save it']],P('climb'))}</div>
 <div class="card"><h2>Look</h2><p class="sub">Sky</p>${chips('sky',[['auto','Match the time'],['day','Day'],['sunset','Sunset'],['night','Night']],P('sky'))}<p class="sub">Writing on the paper</p>${chips('font',[['hand','Handwritten'],['plain','Plain and clear']],P('font'))}</div>
 <div class="card"><h2>Your notes</h2><p>${plural(all().length,'note')} kept. Copy them as text to back them up somewhere else.</p><div class="row"><button class="soft" data-s="copy">Copy all notes</button>${wipe?'<button class="big" data-s="wipe2" style="background:#b3222e;box-shadow:none">Yes, delete every note</button><button class="soft" data-s="wipe0">Keep them</button>':'<button class="link" data-s="wipe1">Delete all notes</button>'}</div></div>`}
$('setts').addEventListener('submit',e=>{e.preventDefault();const t=$('ownt').value.trim();if(t){setP('own',[...P('own'),{id:rid(),t}]);drawSet();$('ownt').focus()}});
$('setts').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;const{s,v}=b.dataset;
 if(s==='perDay')setP(s,+v);else if(s==='prompts')setP(s,v==='true');
 else if(s==='days'){if(v==='any')setP(s,[]);else{const d=P('days');setP(s,d.includes(+v)?d.filter(x=>x!==+v):[...d,+v])}}
 else if(s==='kinds'){const k=P('kinds'),n=k.includes(v)?k.filter(x=>x!==v):[...k,v];if(n.length)setP(s,n);else toast('Keep at least one, or choose Blank page')}
 else if(s==='rm')setP('own',P('own').filter(o=>o.id!==v));
 else if(s==='copy'){const t=all().map(n=>`${fmt(n.d,{day:'numeric',month:'long',year:'numeric'})}\n${n.p?n.p+'\n':''}${n.text}`).join('\n\n');(navigator.clipboard?.writeText(t)??Promise.reject()).then(()=>toast('Copied'),()=>toast('Your browser blocked copying. Click and try again'));return}
 else if(s==='wipe1')wipe=true;else if(s==='wipe0')wipe=false;
 else if(s==='wipe2'){const old=all();old.forEach(n=>{delete S.notes[n.id];S.dirty[n.id]=(S.dirty[n.id]||0)+1});keep();push();wipe=false;toast('All notes deleted','Undo',()=>{old.forEach(saveNote);refresh()})}
 else setP(s,v);
 document.body.classList.toggle('plain',P('font')==='plain');drawSet();$('setts').querySelector(`[data-s="${s}"][data-v="${v}"]`)?.focus()};

// ---------- why ----------
$('people').innerHTML=Array.from({length:100},(_,i)=>`<i class="${i<59?'y':''}"></i>`).join('');
$('fade').innerHTML=[[8,140,1],[94,140,.5],[180,140,.22]].map(([x,y,o],i)=>`<g transform="translate(${x} ${y}) scale(.62)" opacity="${o}"><path d="M0 0H86V54Q86 84 56 84H30Q0 84 0 54Z" fill="#f7626b"/><path d="M86 14C118 10 118 60 82 58" fill="none" stroke="#f7626b" stroke-width="12"/></g>`).join('')
 +`<circle cx="353" cy="140" r="84" fill="#ffd561"/><g transform="translate(304 108)"><path d="M0 0H86V54Q86 84 56 84H30Q0 84 0 54Z" fill="#f7626b"/><path d="M58 0H86V54Q86 84 56 84H46Q66 70 58 0Z" fill="#d9434e"/><path d="M86 14C118 10 118 60 82 58" fill="none" stroke="#f7626b" stroke-width="12"/><path d="M24-14Q14-28 24-40T24-64M52-14Q42-28 52-40T52-64" fill="none" stroke="#fff6e3" stroke-width="8" stroke-linecap="round"/></g><g font-family="Nunito,sans-serif" font-weight="800" font-size="17" fill="#22304f" text-anchor="middle"><text x="36" y="222">Day 1</text><text x="122" y="222">Day 20</text><text x="208" y="222">Day 90</text><text x="353" y="252">Noticed again</text></g>`;
$('tryf').onsubmit=e=>{e.preventDefault();const t=$('thing').value.trim();if(!t){$('thing').focus();return}
 const o=$('tryout');o.innerHTML='<b></b><p>It was never there. What’s different about this week? Who or what would you go looking for instead?</p><p>And now it’s back.</p><button class="soft" style="color:#22304f">Write about it</button>';o.querySelector('b').textContent=t;
 o.querySelector('button').onclick=()=>{setP('prompts',true);setP('today',{d:key(),id:'try',t:`Picture your week without this: ${t}. What would be missing?`});more=true;forDay=null;location.hash='today'}};

// ---------- moving between views ----------
const VIEWS=['today','calendar','avatar','why','options'];let view='';
const draw=()=>({today:drawToday,calendar:drawCal,avatar:drawMaker,options:drawSet}[view]?.());
function refresh(){document.body.classList.toggle('plain',P('font')==='plain');
 if(busy||editing||document.activeElement?.id==='ownt')return;draw()}
function route(){const h=location.hash.slice(1),v=VIEWS.includes(h)?h:'today',moved=view&&v!==view;view=v;
 VIEWS.forEach(x=>$('v-'+x).hidden=x!==v);document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(v!=='today'&&!busy){forDay=null}wipe=false;editing=null;refresh();
 if(moved){scrollTo(0,0);v==='today'?(!$('write').hidden&&innerWidth>860&&$('note').focus({preventScroll:true})):$('v-'+v).querySelector('h1').focus({preventScroll:true})}}
addEventListener('hashchange',route);
let shown=key();document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(shown!==key()){shown=key();more=false}if(view==='today')refresh();push()}});
const hot=()=>window.claude?.hot?.snapshot?.(()=>({draft:$('note').value,more,forDay}));
const start=d=>{$('note').value=d?.draft||S.draft||'';more=!!d?.more||!!$('note').value;forDay=d?.forDay||null;hot();route();connect()};
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}
