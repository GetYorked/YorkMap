// navui.js — directions panel, route line, step stepper and camera moves.
(function(){
const BLUE='#1a73e8';
const P={start:'<circle cx="12" cy="12" r="5"/>',straight:'<path d="M12 20V5M7 10l5-5 5 5"/>',right:'<path d="M7 20v-9a3 3 0 0 1 3-3h8M14 4l4 4-4 4"/>',left:'<path d="M17 20v-9a3 3 0 0 0-3-3H6M10 4L6 8l4 4"/>',
  up:'<path d="M4 20h5v-5h5v-5h6M15 4h5v5"/>',down:'<path d="M20 4h-5v5h-5v5H4M9 20H4v-5"/>',elev:'<path d="M6 3h12v18H6zM9 10l3-3 3 3M9 14l3 3 3-3"/>',end:'<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const fm=m=>m<1?'':m<20?Math.max(1,Math.round(m))+' m':Math.round(m/5)*5+' m';
const info=$('info'),nav=document.createElement('div');
nav.className='panel';nav.id='nav';nav.hidden=true;document.body.appendChild(nav);
let sel=null,route=null,idx=0,mode='stairs',marks=[],anim=0;
const searchForm=$('room-search'),searchInput=$('room-query'),searchStatus=$('search-status');

function searchKey(value){
  return String(value).toLowerCase().replace(/[^a-z0-9]/g,'')
    .replace(/^(?:accoladewest|acw|accolade|west|room)/,'');
}

searchForm.onsubmit=e=>{
  e.preventDefault();
  const query=searchKey(searchInput.value);
  if(!query){searchStatus.textContent='Enter a room number to search.';return}
  let match=null;
  for(const f in FLOORS){
    const index=FLOORS[f].rooms.findIndex(r=>r[0]&&searchKey(r[0])===query);
    if(index>=0){match={f,index,row:FLOORS[f].rooms[index]};break}
  }
  if(!match){searchStatus.textContent='No matching room found. Try a room number such as 109.';return}
  const id=match.f+':r'+match.index,dest=NAV.dest(id);
  const room=[...layers[match.f].querySelectorAll('.room')].find(el=>el.dataset.id===id);
  if(!dest||!room){searchStatus.textContent='That room is not available on the map.';return}
  if(route)stop();
  setFloor(match.f);
  sel=id;
  window.selectMapRoom(room);
  const r=match.row,p1=NAV.toWorld(match.f,r[1],r[2]),p2=NAV.toWorld(match.f,r[3],r[4]);
  const roomWidth=Math.abs(p2[0]-p1[0]),roomHeight=Math.abs(p2[1]-p1[1]);
  const zoom=Math.max(2.2,Math.min(8,(W*.7)/(Math.max(1,roomWidth)*k0),(H*.55)/(Math.max(1,roomHeight)*k0)));
  const center=NAV.toWorld(match.f,(r[1]+r[3])/2,(r[2]+r[4])/2);
  camTo(center[0],center[1],zoom,H*.55);
  searchStatus.textContent=dest.title+' · '+FLOORS[match.f].name;
};

function showInfo(){
  nav.hidden=true;info.hidden=false;
  if(!sel){info.textContent='Tap Accolade West to view its floor plans.';return}
  const d=NAV.dest(sel);
  info.innerHTML=`<div class="selrow"><div><b>${d.title}</b><span>${FLOORS[d.f].name}</span></div><button class="btn pri" data-go>Directions</button></div>`;
}
info.onclick=e=>{if(e.target.closest('[data-go]'))start(sel)};
window.onRoomSelect=t=>{const id=t.dataset.id;if(!id||!NAV.dest(id))return;sel=id;route?start(id):showInfo()};
window.onFloorChange=()=>{if(!route){sel=null;showInfo()}};

function camTo(wx,wy,z,viewY){
  const k1=k0*z,tx1=W/2-wx*k1,ty1=(viewY===undefined?H*.36:viewY)-wy*k1,s={k,tx,ty},t0=performance.now(),id=++anim;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){k=k1;tx=tx1;ty=ty1;apply();return}
  (function f(t){if(id!=anim)return;const u=Math.min(1,(t-t0)/450),e=1-Math.pow(1-u,3);
    k=s.k*Math.pow(k1/s.k,e);tx=s.tx+(tx1-s.tx)*e;ty=s.ty+(ty1-s.ty)*e;apply();if(u<1)requestAnimationFrame(f)})(t0);
}
const el=(f,tag,a)=>mk(tag,Object.assign({'pointer-events':'none'},a),layers[f]);
const pts=a=>a.map(p=>p.x+','+p.y).join(' ');
function clear(){marks.forEach(e=>e.remove());marks=[]}

function drawRoute(){
  clear();
  let run=[];const runs=[];
  route.path.forEach((n,i)=>{if(run.length&&run[0].f!=n.f){runs.push(run);run=[]}run.push(n)});runs.push(run);
  runs.forEach(r=>{if(r.length<2)return;
    marks.push(el(r[0].f,'polyline',{points:pts(r),fill:'none',stroke:'#fff','stroke-width':20,'stroke-linecap':'round','stroke-linejoin':'round',opacity:.9}));
    marks.push(el(r[0].f,'polyline',{points:pts(r),fill:'none',stroke:BLUE,'stroke-width':11,'stroke-linecap':'round','stroke-linejoin':'round',opacity:.5}))});
  const d=route.path[route.path.length-1];
  marks.push(el(d.f,'circle',{cx:d.x,cy:d.y,r:24,fill:'#d93025',stroke:'#fff','stroke-width':7}));
}
let cur_marks=[];
function focusStep(){
  cur_marks.forEach(e=>e.remove());cur_marks=[];
  const s=route.steps[idx];
  if(s.pts.length>1){
    cur_marks.push(el(s.f,'polyline',{points:pts(s.pts),fill:'none',stroke:'#fff','stroke-width':24,'stroke-linecap':'round','stroke-linejoin':'round'}));
    cur_marks.push(el(s.f,'polyline',{points:pts(s.pts),fill:'none',stroke:BLUE,'stroke-width':15,'stroke-linecap':'round','stroke-linejoin':'round'}));
  }
  if(s.icon!='end')cur_marks.push(el(s.f,'circle',{cx:s.pts[0].x,cy:s.pts[0].y,r:17,fill:'#fff',stroke:BLUE,'stroke-width':8}));
}

function render(){
  const r=route,s=r.steps[idx],n=r.steps.length,last=idx==n-1;
  info.hidden=true;nav.hidden=false;
  nav.innerHTML=`<div class="nhead"><div><b>${r.dest.title}</b><span>${fm(r.totalM)} · ${r.mins} min · ${mode=='accessible'?'Step-free':'Via stairs'}</span></div><button class="btn x" data-x aria-label="Close directions">✕</button></div>
  <div class="scard" aria-live="polite"><div class="ico">${ic(s.icon)}</div><div class="stx"><div class="st">${s.title}</div><div class="ss">${s.sub||FLOORS[s.f].name}</div></div><div class="sd">${fm(s.m)}</div></div>
  <div class="ctl"><button class="btn" data-b ${idx?'':'disabled'}>Back</button><span>Step ${idx+1} of ${n}</span><button class="btn pri" data-n>${last?'Done':'Next'}</button></div>
  <label class="acc"><input type="checkbox" data-acc ${mode=='accessible'?'checked':''}> Step-free route (elevators)</label>
  <details><summary>All steps</summary><ol>${r.steps.map((x,i)=>`<li><button data-i="${i}" ${i==idx?'aria-current="step"':''}><span class="mini">${ic(x.icon)}</span><span>${x.title}</span><span class="d">${fm(x.m)}</span></button></li>`).join('')}</ol></details>`;
}
nav.onclick=e=>{
  const b=e.target.closest('button,input');if(!b)return;
  if(b.dataset.x!==undefined)stop();
  else if(b.dataset.b!==undefined)go(idx-1);
  else if(b.dataset.n!==undefined)idx==route.steps.length-1?stop():go(idx+1);
  else if(b.dataset.i!==undefined)go(+b.dataset.i);
  else if(b.dataset.acc!==undefined){mode=b.checked?'accessible':'stairs';start(route.dest.id)}
};
addEventListener('keydown',e=>{if(!route||e.target.closest('input'))return;if(e.key=='ArrowRight')go(Math.min(idx+1,route.steps.length-1));if(e.key=='ArrowLeft')go(Math.max(idx-1,0));if(e.key=='Escape')stop()});

function go(i){
  idx=i;const s=route.steps[i];
  if(String(cur)!=String(s.f))setFloor(s.f);
  focusStep();render();
  const a=s.pts[0],b=s.pts[s.pts.length-1],w=NAV.toWorld(s.f,(a.x+b.x)/2,(a.y+b.y)/2);
  camTo(w[0],w[1],s.icon=='end'?4:3.2);
}
function start(id){
  const r=NAV.route(id,mode);
  if(!r){sel=id;showInfo();info.insertAdjacentHTML('beforeend','<div style="margin-top:8px;font-size:13px">No route found for this mode.</div>');return}
  route=r;sel=id;drawRoute();go(0);
}
function stop(){route=null;clear();cur_marks.forEach(e=>e.remove());cur_marks=[];showInfo()}
showInfo();
})();
