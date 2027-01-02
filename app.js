{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const day=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const fmt=(k,o={weekday:'long',day:'numeric',month:'long'})=>day(k).toLocaleDateString(undefined,o);
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;return(h>>>0)};
const RIBBON=['#f59a6b','#f28fb1','#f6cb5c','#a98be0','#7db4e8','#e67fc4'];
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
function torn(el){ // finely ripped left and right edges
 const pts=[],n=34,e=i=>(1+hash('e'+i)%45/10+(hash('b'+(i/5|0))%30)/10).toFixed(1);
 for(let i=0;i<=n;i++)pts.push(`${e(i)}px ${(i/n*100).toFixed(1)}%`);for(let i=n;i>=0;i--)pts.push(`calc(100% - ${e(i+50)}px) ${(i/n*100).toFixed(1)}%`);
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
 busy=true;S.draft='';saveNote(n); // saved first, so closing the tab mid-throw loses nothing
 const back=forDay;const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(!(calm||mode==='never'||(mode==='first'&&!first)))await toss(n,from);
 $('note').value='';busy=false;more=false;forDay=null;
 $('write').style.opacity='';$('write').inert=false;
 if(P('prompts')&&P('perDay')!==1)setPrompt(choose(current().id));
 drawToday();
 if(back){sel=back;toast('Added to '+fmt(back,{day:'numeric',month:'long'}))}
 if(!$('done').hidden){$('dhead').focus({preventScroll:true})}else $('note').focus({preventScroll:true})});

// ---------- scene ----------
const scene=$('scene');
const roll=c=>`<rect x="-30" y="-9" width="58" height="18" rx="5" fill="#fffdf9" stroke="${INK}" stroke-width="1.800"/><ellipse cx="27" rx="5" ry="9" fill="#ffe9bd" stroke="${INK}" stroke-width="1.800"/><path d="M27-4Q30 0 27 3" fill="none" stroke="${INK}" stroke-width="1.400"/><rect x="-8" y="-9" width="8" height="18" fill="${c}" stroke="${INK}" stroke-width="1.400"/>`;
const SPOT=i=>{const r=i/5|0,c=i%5,half=82+r*5;return[440+(c-2)*half/2.3+(r%2?9:-9),500-r*36+hash('j'+i)%9,(hash('t'+i)%44)-22]};
function jarNotes(){const a=all(),n=a.length;const start=n?Math.floor((n-1)/PER_JAR)*PER_JAR:0;return a.slice(start)}
function drawScrolls(skip){const c=jarNotes().filter(n=>n.id!==skip).length; // the jar glows a little more with each note
 $('glow').style.transform=`scale(${c?.42+.58*c/PER_JAR:.3})`;$('glow').style.opacity=c?.6+.4*c/PER_JAR:.22;
 $('scrolls').innerHTML=jarNotes().map((n,i)=>{if(n.id===skip)return'';const[x,y,r]=SPOT(i);return`<g transform="translate(${x} ${y}) rotate(${r})">${roll(RIBBON[n.c%6]||RIBBON[0])}</g>`}).join('')}
const STEMS=[[-34,-92],[20,-150],[-14,-172],[48,-112],[2,-120]];
function drawPlant(){ // one new leaf per day written, and it never wilts
 const k=Math.min(26,new Set(all().map(n=>n.d)).size),X=706,Y=442;let st='',lv='';
 STEMS.forEach(([ex,ey],j)=>{const n=Math.max(0,Math.ceil((k-j)/5));if(!n&&j)return;const top=Math.min(1,(n+.6)/6),c=[ex*.15,ey*.6];
  st+=`<path d="M${X} ${Y}${quad([X,Y],[X+c[0],Y+c[1]],[X+ex,Y+ey],Math.max(.2,top)).replace(/^M[^Q]*/,'')}"/>`;
  for(let i=0;i<n;i++){const t=(i+1)/6+.06,u=1-t,x=X+2*u*t*c[0]+t*t*ex,y=Y+2*u*t*c[1]+t*t*ey,s=(i+j)%2?1:-1;
   lv+=`<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s} 1) rotate(${-28-i*5})" d="M0 0C7-10 21-11 29-3C21 6 8 7 0 0Z" fill="${['#f59a6b','#ffd45e','#f4a3bd','#a98be0'][(i*3+j)%4]}"/>`}});
 $('plant').innerHTML=`<g class="draw">${st}${lv}<path style="fill:#fffdf9" d="M680 440H732L726 489H686Z"/><path d="M682 454H730"/><path style="fill:#ffd97a" d="M650 489H756V503H650Z"/><path style="fill:#3c63c4" d="M660 503H764V519H660Z"/></g>`}
function setSky(){const h=new Date().getHours(),s=P('sky');document.body.dataset.sky=s!=='auto'?s:h>=20||h<6?'night':h>=17||h<8?'sunset':'day'}
const HOME=[150,519];let lookTo=[0,0];
function place(x,y,p,face=1){$('me').setAttribute('transform',`translate(${x} ${y}) rotate(${p.rot||0}) scale(${face} 1)`);pose($('me'),p)}
const lid=(x,y,r)=>$('lid').setAttribute('transform',`translate(${x} ${y}) rotate(${r})`);
function drawScene(){if(busy)return;setSky();$('me').innerHTML=avatar(look());place(...HOME,{lx:lookTo[0],ly:lookTo[1]});lid(440,198,0);$('held').innerHTML=$('falling').innerHTML='';drawScrolls();drawPlant();$('bubble').hidden=!!P('look');
 const n=jarNotes().length;scene.setAttribute('aria-label',`Your avatar beside a jar holding ${plural(n,'note')}`)}
addEventListener('pointermove',e=>{if(busy||$('v-today').hidden)return;const m=scene.getScreenCTM();if(!m)return;const x=e.clientX-(m.a*HOME[0]+m.e),y=e.clientY-(m.d*338+m.f),d=Math.hypot(x,y)||1,k=Math.min(1,d/160);lookTo=[x/d*6*k,y/d*4*k];
 pose($('me'),{lx:lookTo[0],ly:lookTo[1],tilt:x/d*2*k})});

let rush=1;
const ease=t=>t<.5?2*t*t:1-(-2*t+2)**2/2;
const tw=(ms,f)=>new Promise(done=>{let t=0,last=performance.now();const step=now=>{t+=(now-last)*rush/ms;last=now;t>=1?(f(1),done()):(f(Math.max(0,t)),requestAnimationFrame(step))};requestAnimationFrame(step)});
$('skip').onclick=()=>{rush=25};
// three throws take turns; each has a wind-up (w) and a release (r): right hand, left hand, lean, crouch, hop
const THROWS=[
 {w:{ra:[-24,-190],la:[-44,-128],rot:-8,dy:4},r:{ra:[54,-192],la:[-30,-92],rot:7,dy:0},over:26}, // overarm
 {w:{ra:[-22,-100],la:[-40,-112],rot:-6,dy:8},r:{ra:[56,-180],la:[-34,-96],rot:5,dy:0},over:-30}, // underarm
 {w:{ra:[30,-202],la:[-32,-198],rot:0,dy:13},r:{ra:[36,-210],la:[-36,-196],rot:3,dy:0},over:0,hop:34}]; // jump shot
async function toss(n,from){
 rush=1;$('skip').hidden=false;$('bubble').hidden=true;drawScrolls(n.id);
 const idx=jarNotes().findIndex(x=>x.id===n.id),col=RIBBON[n.c],held=$('held');
 const ghost=$('paper').parentNode.cloneNode(true);ghost.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
 const ta=ghost.querySelector('textarea'),gp=document.createElement('p');gp.textContent=n.text;gp.className='ghost';ta.replaceWith(gp);ghost.querySelector('label')?.remove();
 ghost.setAttribute('aria-hidden','true');
 ghost.style.cssText=`position:absolute;z-index:4;width:${from.width}px;left:${from.left+scrollX}px;top:${from.top+scrollY}px;transform-origin:0 0;pointer-events:none`;ghost.firstElementChild.style.height=from.height+'px';
 document.body.append(ghost);$('write').style.opacity=0;$('write').inert=true;
 const gb=scene.getBoundingClientRect();if(gb.bottom>innerHeight||gb.top<0)$('actors').scrollIntoView({behavior:'smooth',block:innerWidth<861?'end':'nearest'});
 const W=130,H=70,PY=272,m=scene.getScreenCTM(),
  tx=m.a*(HOME[0]-W/2)+m.e-from.left,ty=m.d*(PY-H/2)+m.f-from.top,sx=m.a*W/from.width,sy=m.d*H/from.height;
 // 1. the page drifts to raised hands while the lid is set aside
 await Promise.all([tw(1300,t=>{const e=ease(t);ghost.style.transform=`translate(${tx*e}px,${ty*e}px) scale(${mix(1,sx,e)},${mix(1,sy,e)})`;
   const a=ease(Math.min(1,t*1.3));place(...HOME,{la:[mix(-27,-44,a),mix(-88,-209,a)],ra:[mix(27,44,a),mix(-88,-209,a)],ly:-4*a})}),
  tw(1300,t=>{const e=ease(t);lid(mix(440,600,e),mix(198,414,e*e)-Math.sin(t*Math.PI)*46,mix(0,84,e))})]);
 ghost.remove();
 const sheet=w=>{const L=-W/2,R=L+w;return`<rect x="${L}" y="${-H/2}" width="${w}" height="${H}" fill="#fffdf9" stroke="${INK}" stroke-width="1.800"/>${[-18,-6,6,18].map((y,i)=>`<path d="M${L+14} ${y}H${Math.max(L+14,R-14-i%2*22)}" stroke="${INK}" stroke-opacity=".5" stroke-width="1.800" stroke-linecap="round"/>`).join('')}`};
 // 2. roll it up
 await tw(1100,t=>{const e=ease(t),w=W*(1-e),r=3+e*6,x=-W/2+w;held.setAttribute('transform',`translate(${HOME[0]+e*W/2} ${PY+e*26})`);
  held.innerHTML=(w>12?sheet(w):'')+`<rect x="${x-r}" y="${-H/2-1}" width="${r*2}" height="${H+2}" rx="${r*.5}" fill="#fff1d0" stroke="${INK}" stroke-width="1.800"/>`;
  place(...HOME,{la:[mix(-44,-8,e),-209],ra:[mix(44,10,e),-209],ly:-4})});
 held.innerHTML=roll(col);
 const hold=(x,y,hx,hy,r)=>held.setAttribute('transform',`translate(${x+hx} ${y+hy}) rotate(${r})`);
 await tw(450,t=>{const e=ease(t);place(...HOME,{la:[mix(-8,-27,e),mix(-209,-88,e)],ra:[mix(10,42,e),mix(-209,-192,e)]});hold(...HOME,mix(2,42,e),mix(-221,-199,e),mix(90,-8,e))});
 // 3. wind up, then throw
 const [HX,HY]=HOME,T=THROWS[all().length%3],[ex,ey,er]=SPOT(idx),J=440;
 const spot=p=>{const a=(p.rot||0)*Math.PI/180,[x,y]=[p.ra[0],p.ra[1]-7];return[HX+x*Math.cos(a)-y*Math.sin(a),HY+(p.up||0)+x*Math.sin(a)+y*Math.cos(a)]};
 const act=p=>{place(HX,HY+(p.up||0),p);return spot(p)};
 const blend=(a,b,e)=>({ra:a.ra.map((v,i)=>mix(v,b.ra[i],e)),la:a.la.map((v,i)=>mix(v,b.la[i],e)),rot:mix(a.rot,b.rot,e),dy:mix(a.dy,b.dy,e),lx:5,ly:-2});
 const carry=(p,ang)=>{const[x,y]=act(p);held.setAttribute('transform',`translate(${x} ${y}) rotate(${ang})`)};
 const stand={ra:[42,-192],la:[-27,-88],rot:0,dy:0},up=T.hop||0;
 await tw(620,t=>{const e=ease(t);carry(blend(stand,T.w,e),mix(-8,-34,e))});
 await tw(170,()=>{}); // a beat of aim
 await tw(up?260:200,t=>{const p=blend(T.w,T.r,t);p.ra[1]-=T.over*Math.sin(t*Math.PI);p.up=-up*Math.sin(t*Math.PI/2);carry(p,mix(-34,20,t))});
 const [x0,y0]=spot({...T.r,up:-up}),ARC=T.hop?100:128;
 const follow={...T.r,ra:[46,-150],la:[-32,-94]};
 await tw(880,t=>{const x=mix(x0,J,t),y=mix(y0,204,t)-4*ARC*t*(1-t);held.setAttribute('transform',`translate(${x} ${y}) rotate(${mix(20,450,t)})`);
  const p=blend(T.r,follow,ease(t));p.up=-up*Math.max(0,1-(t*2.6)**2);p.lx=6;p.ly=mix(-3,1,t)-3*Math.sin(t*Math.PI);p.tilt=-5*Math.sin(t*Math.PI);act(p)});
 // 4. in it goes
 held.innerHTML='';const f=$('falling');f.innerHTML=roll(col);
 await tw(520,t=>{f.setAttribute('transform',`translate(${mix(J,ex,ease(t))} ${mix(204,ey,t*t)}) rotate(${mix(90,er,t)})`);act({...follow,lx:6,ly:3*t})});
 f.innerHTML='';f.removeAttribute('transform');drawScrolls();drawPlant();
 // 5. a small cheer while the jar settles and the lid goes back on
 const jar=$('jar'),rest={ra:[27,-88],la:[-27,-88],rot:0,dy:0},yay={ra:[34,-204],la:[-34,-204],rot:0,dy:0};
 await Promise.all([tw(420,t=>jar.setAttribute('transform',`rotate(${1.1*Math.sin(t*Math.PI*3)*(1-t)} 440 518)`)),
  tw(1250,t=>{const a=Math.min(1,t/.28),b=Math.max(0,(t-.62)/.38),p=b?blend(yay,rest,ease(b)):blend(follow,yay,ease(a));p.up=-14*Math.max(0,Math.sin(Math.min(1,Math.max(0,(t-.1)/.4))*Math.PI));p.lx=5*(1-b);act(p)}),
  tw(1250,t=>{const e=ease(t);lid(mix(600,440,e),mix(414,198,1-(1-e)**2)-Math.sin(t*Math.PI)*40,mix(84,0,e))})]);
 jar.removeAttribute('transform');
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
 for(let i=1;i<=len;i++){const k=key(new Date(y,m,i)),n=by[k];if(n)c++;
  h+=`<button data-k="${k}" ${k>t?'disabled':''} class="${n?'has':''} ${k===t?'today':''}" ${n?`style="--c:${RIBBON[n[0].c%6]||RIBBON[0]};--s:${[22,12,3][Math.min(3,n.length)-1]}%"`:''} aria-pressed="${k===sel}" aria-label="${esc(fmt(k))}${n?', '+plural(n.length,'note'):''}"><span>${i}</span></button>`}
 $('grid').innerHTML=h;const total=all().length;
 $('calsum').textContent=!total?'Days you write will light up here. Blank days stay blank, and nothing resets.':c?`${plural(c,'day')} with something good in ${month.toLocaleDateString(undefined,{month:'long'})}. Nothing here resets when you take a break.`:'Nothing written this month, and that’s fine. Your notes are all still here.';
 $('tocur').hidden=y===new Date().getFullYear()&&m===new Date().getMonth();$('next').disabled=new Date(y,m+1,1)>new Date();
 drawDay();drawShelf()}
function noteCard(n,withDate){const e=editing===n.id;return`<div class="n" data-id="${esc(n.id)}">${withDate?`<small>${esc(fmt(n.d,{day:'numeric',month:'long',year:'numeric'}))}</small>`:''}${n.p?`<small>${esc(n.p)}</small>`:''}${e?`<label class="vh" for="ed">Edit note</label><textarea id="ed" maxlength="1200">${esc(n.text)}</textarea><button data-a="save">Save</button><button data-a="cancel">Cancel</button>`:`<p>${esc(n.text)}</p><button class="link" data-a="edit">Edit</button><button class="link" data-a="del">Remove</button>`}</div>`}
function drawDay(){const q=$('find').value.trim().toLowerCase();
 if(q){const r=all().reverse().filter(n=>(n.text+' '+(n.p||'')).toLowerCase().includes(q));$('dname').textContent=r.length?plural(r.length,'note')+' found':'No notes with that';$('dnotes').innerHTML=r.slice(0,60).map(n=>noteCard(n,true)).join('');return}
 const r=on(sel);$('dname').textContent=sel===key()?'Today':fmt(sel);
 $('dnotes').innerHTML=r.map(n=>noteCard(n)).join('')+`<p style="margin-top:14px"><button class="big" data-a="add">${r.length?'Add another':sel===key()?'Write today’s note':'Add a note for this day'}</button></p>`}
function drawShelf(){const n=all().length,full=Math.floor(n/PER_JAR),a=all();$('shelf').hidden=$('shelfh').hidden=!n;if(!n)return;const js=[];
 for(let i=0;i<=full;i++){const c=Math.min(PER_JAR,n-i*PER_JAR);if(c>0)js.push([i,c])}
 $('shelf').innerHTML=js.map(([i,c])=>{const s=a.slice(i*PER_JAR,i*PER_JAR+c);return`<figure><figcaption>${c===PER_JAR?'Full jar':plural(c,'note')}</figcaption><svg viewBox="0 0 84 100" aria-hidden="true"><path class="draw" style="fill:#fffdf9" d="M18 26C8 32 6 42 8 54L14 88Q15 98 26 98H58Q69 98 70 88L76 54C78 42 76 32 66 26Z"/>${s.map((x,j)=>`<rect x="${20+(j%5)*9}" y="${88-(j/5|0)*10}" width="7.500" height="6" rx="1.500" fill="${RIBBON[x.c%6]}"/>`).join('')}<rect class="draw" style="fill:#fffdf9" x="14" y="17" width="56" height="9" rx="2"/><circle class="draw" style="fill:#ffd45e" cx="42" cy="12" r="4.500"/></svg></figure>`}).join('')}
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
let tab=1;const VB={hair:'-46 -228 92 92',eyes:'-28 -208 56 56',mouth:'-28 -208 56 56',beard:'-30 -208 60 60',glasses:'-30 -208 60 60',top:'-46 -164 92 92',bottom:'-52 -102 104 104',extra:'-40 -222 80 80'};
function drawMirror(){$('mirror').innerHTML=avatar(look());pose($('mirror'),{ra:[27,-88]})}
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
 ${P('prompts')?`<p class="sub">Kinds you’d like</p>${chips('kinds',Object.entries(KINDS).map(([k,[t,d]])=>[k,`${t}<span>${d}</span>`]),P('kinds')).replace('class="chips"','class="chips kinds"')}
 <p class="sub">Your own prompts</p><ul>${own.map(o=>`<li><span>${esc(o.t)}</span><button class="link" data-s="rm" data-v="${esc(o.id)}">Remove</button></li>`).join('')}</ul><form id="ownf"><label class="vh" for="ownt">New prompt</label><input id="ownt" maxlength="160" placeholder="What did the kids say today?" autocomplete="off"><button>Add</button></form>`:''}</div>
 <div class="card"><h2>The throw</h2><p>How often your avatar throws the note into the jar.</p>${chips('climb',[['every','Every note'],['first','First note of the day'],['never','Never, just save it']],P('climb'))}</div>
 <div class="card"><h2>Look</h2><p class="sub">Sky</p>${chips('sky',[['auto','Match the time'],['day','Day'],['sunset','Sunset'],['night','Night']],P('sky'))}<p class="sub">Lettering for your notes</p>${chips('font',[['hand','Flowing'],['plain','Plain and clear']],P('font'))}</div>
 <div class="card"><h2>Your notes</h2><p>${plural(all().length,'note')} kept. Copy them as text to back them up somewhere else.</p><div class="row"><button class="soft" data-s="copy">Copy all notes</button>${wipe?'<button class="big" data-s="wipe2">Yes, delete every note</button><button class="soft" data-s="wipe0">Keep them</button>':'<button class="link" data-s="wipe1">Delete all notes</button>'}</div></div>`}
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
const MUG='<path d="M0 0H76V46Q76 72 50 72H26Q0 72 0 46Z"/><path d="M76 12C104 8 104 52 73 50"/>';
$('fade').innerHTML=[[10,1,'Day 1'],[126,.45,'Day 20'],[242,.16,'Day 90']].map(([x,o,t])=>`<g transform="translate(${x} 86) scale(.84)" class="draw" opacity="${o}">${MUG}</g><text x="${x+32}" y="178">${t}</text>`).join('')
 +`<g transform="translate(358 86) scale(.84)" class="draw"><g style="fill:#f59a6b">${MUG.replace('<path d="M76','<path style="fill:none" d="M76')}</g><path d="M26-14Q18-26 26-36T26-58M50-14Q42-26 50-36T50-58"/></g><text x="390" y="178">Noticed again</text>`;
$('tryf').onsubmit=e=>{e.preventDefault();const t=$('thing').value.trim();if(!t){$('thing').focus();return}
 const o=$('tryout');o.innerHTML='<b></b><p>It was never there. What’s different about this week? Who or what would you go looking for instead?</p><p>And now it’s back.</p><button class="soft">Write about it</button>';o.querySelector('b').textContent=t;
 o.querySelector('button').onclick=()=>{setP('prompts',true);setP('today',{d:key(),id:'try',t:`Picture your week without this: ${t}. What would be missing?`});more=true;forDay=null;location.hash='today'}};

// ---------- moving between views ----------
const VIEWS=['today','calendar','avatar','why','options'];let view='';
const draw=()=>({today:drawToday,calendar:drawCal,avatar:drawMaker,options:drawSet}[view]?.());
function refresh(){document.body.classList.toggle('plain',P('font')==='plain');
 if(busy||editing||document.activeElement?.id==='ownt')return;draw()}
function route(){const h=location.hash.slice(1),v=VIEWS.includes(h)?h:'today',moved=view&&v!==view;view=v;
 VIEWS.forEach(x=>$('v-'+x).hidden=x!==v);document.body.dataset.view=v;setSky();document.querySelectorAll('#v-'+v+' .perch').forEach(p=>{p.innerHTML=avatar(look());pose(p,{ra:[44,-196]})});document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(v!=='today'&&!busy){forDay=null}wipe=false;editing=null;refresh();
 if(moved){scrollTo(0,0);v==='today'?(!$('write').hidden&&innerWidth>860&&$('note').focus({preventScroll:true})):$('v-'+v).querySelector('h1').focus({preventScroll:true})}}
addEventListener('hashchange',route);
let shown=key();document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(shown!==key()){shown=key();more=false}if(view==='today')refresh();push()}});
const hot=()=>window.claude?.hot?.snapshot?.(()=>({draft:$('note').value,more,forDay}));
const start=d=>{$('note').value=d?.draft||S.draft||'';more=!!d?.more||!!$('note').value;forDay=d?.forDay||null;hot();route();connect()};
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}
