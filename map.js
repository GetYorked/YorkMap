const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const svg=$('map');
const mk=(tag,a,p)=>{const e=document.createElementNS(NS,tag);for(const k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e};

// ---------- World: campus (placeholder surroundings) + building ----------
const world=mk('g',{});
mk('rect',{x:-3000,y:-3000,width:7000,height:8000,fill:'var(--land)'},world);
// roads / paths
mk('rect',{x:-80,y:-600,width:140,height:3800,fill:'var(--path)'},world);
mk('rect',{x:-1500,y:1900,width:3400,height:140,fill:'var(--path)'},world);
mk('rect',{x:-1100,y:1500,width:700,height:420,fill:'var(--bldg)',stroke:'var(--bldgline)','stroke-width':6,rx:20},world);
const placeholder=(x,y,t)=>mk('text',{x,y,'font-size':60,fill:'var(--ink)',opacity:.55,'text-anchor':'middle'},world).textContent=t;
placeholder(-750,1730,'Burton Auditorium');

const bld=mk('g',{id:'bld',style:'cursor:pointer'},world);
mk('rect',{x:155,y:312,width:125,height:1793,fill:'var(--hall)',opacity:.9},bld); // colonnade
const foot=mk('polygon',{points:FLOORS[2].outline,fill:'var(--acw)',stroke:'var(--ink)','stroke-width':8,'stroke-linejoin':'round'},bld);
const bname=mk('g',{},bld);
[['Accolade',150,1000],['West',150,1160],['ACW',80,1290]].forEach(l=>{const t=mk('text',{x:760,y:l[2],'font-size':l[1],'font-weight':700,fill:'#fff','text-anchor':'middle'},bname);t.textContent=l[0]});
foot.classList.add('fade');

// ---------- Floor plan layers ----------
const plan=mk('g',{class:'fade',opacity:0,'pointer-events':'none'},world);
const layers={};let cur=2,selEl=null;
for(const key in FLOORS){
  const f=FLOORS[key],g=mk('g',{transform:f.t,display:'none'},plan);layers[key]=g;
  mk('polygon',{points:f.outline,class:'out'},g);
  f.hall.forEach(r=>mk('rect',{x:r[0],y:r[1],width:r[2]-r[0],height:r[3]-r[1],class:'hall'},g));
  (f.holes||[]).forEach(r=>{mk('rect',{x:r[0],y:r[1],width:r[2]-r[0],height:r[3]-r[1],class:'hole'},g);
    mk('path',{d:`M${r[0]},${r[1]}L${r[2]},${r[3]}M${r[2]},${r[1]}L${r[0]},${r[3]}`,class:'holex'},g)});
  f.rooms.forEach((r,ri)=>{
    const rr=r[6]?mk('polygon',{points:r[6],class:'room '+(r[5]||'')},g):mk('rect',{x:r[1],y:r[2],width:r[3]-r[1],height:r[4]-r[2],class:'room '+(r[5]||'')},g);
    rr.dataset.n=(r[0]||'Unnamed room').replace('\n',' ');rr.dataset.id=key+':r'+ri;
    if(r[0]){const t=mk('text',{x:(r[1]+r[3])/2,y:(r[2]+r[4])/2,'font-size':f.fs,class:'lbl'},g);
      r[0].split('\n').forEach((s,i)=>{const ts=mk('tspan',{x:(r[1]+r[3])/2,dy:i?f.fs*1.1:0},t);ts.textContent=s})}
  });
  f.stairs.forEach(s=>{const e=mk('rect',{x:s[1],y:s[2],width:s[3]-s[1],height:s[4]-s[2],class:'stair'},g);
    if(s[0]){e.classList.add('room');e.dataset.n=s[0];e.dataset.id=key+':'+s[0];const t=mk('text',{x:(s[1]+s[3])/2,y:(s[2]+s[4])/2,'font-size':f.fs,class:'lbl'},g);t.textContent=s[0]}
    else{mk('path',{d:`M${s[1]},${s[2]}L${s[3]},${s[4]}M${s[3]},${s[2]}L${s[1]},${s[4]}`,stroke:'var(--wall)','stroke-width':2},g)}});
  f.fhc.forEach(p=>{mk('rect',{x:p[0]-14,y:p[1]-10,width:28,height:20,rx:3,class:'fhc'},g);mk('title',{},g)});
  (f.extra||[]).forEach(e=>{const t=mk('text',{x:e[1],y:e[2],'font-size':f.fs,class:'lbl',transform:`rotate(-90 ${e[1]} ${e[2]})`},g);t.textContent=e[0]});
  if(f.here){mk('circle',{cx:f.here[0],cy:f.here[1],r:14,fill:'var(--accent)'},g);}
}

// ---------- Floor selector ----------
const fp=$('floors');
function setFloor(k){cur=k;for(const x in layers)layers[x].setAttribute('display',x==k?'':'none');
  [...fp.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==k));
  $('title').firstChild.textContent='Accolade West';selEl&&selEl.classList.remove('sel');selEl=null;if(window.onFloorChange)onFloorChange(k);}
for(const k of ['3',2,'G']){const b=document.createElement('button');b.textContent=FLOORS[k].btn;b.dataset.k=k;b.setAttribute('aria-label',FLOORS[k].name);b.onclick=()=>setFloor(k);fp.appendChild(b)}
setFloor('G');

// ---------- Pan / zoom ----------
let W,H,k,tx,ty,k0;const CX=800,CY=1150;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function apply(){
  world.setAttribute('transform',`translate(${tx} ${ty}) scale(${k})`);
  const z=k/k0,p=clamp((z-1.15)/0.6,0,1);
  plan.setAttribute('opacity',p);plan.setAttribute('pointer-events',p>.6?'auto':'none');
  foot.setAttribute('opacity',1-.9*p);bname.setAttribute('opacity',1-p);
  fp.classList.toggle('on',p>.2);$('hint').textContent=p>.2?FLOORS[cur].name:'Zoom in to see floor plans';
}
function reset(){W=svg.clientWidth;H=svg.clientHeight;k0=Math.min(W,H)/2600;k=k0;tx=W/2-CX*k;ty=H/2-CY*k;apply()}
function zoomAt(px,py,f){const nk=clamp(k*f,k0*.5,k0*14),r=nk/k;tx=px-(px-tx)*r;ty=py-(py-ty)*r;k=nk;apply()}
function flyTo(z){k=k0*z;tx=W/2-CX*k;ty=H/2-CY*k;apply()}

function handleTap(t){
  if(t&&t.classList&&t.classList.contains('room')&&plan.getAttribute('pointer-events')=='auto'){
    window.selectMapRoom(t);
  }else if(t&&bld.contains(t)&&k/k0<1.15){
    flyTo(3.2);
  }
}

window.selectMapRoom=function(t){
  selEl&&selEl.classList.remove('sel');
  selEl=t;
  t.classList.add('sel');
  window.onRoomSelect&&onRoomSelect(t);
};

const pts=new Map();
let startX=0,startY=0,moved=0,pd=0,downTarget=null,captured=false,lastTapAt=0;

svg.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.pointerType==='mouse')return;
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===1){
    startX=e.clientX;startY=e.clientY;
    downTarget=e.target;
    moved=0;captured=false;
  }
  if(pts.size===2){
    const[a,b]=[...pts.values()];
    pd=Math.hypot(a.x-b.x,a.y-b.y);
    moved=99;
  }
});

svg.addEventListener('pointermove',e=>{
  const p=pts.get(e.pointerId);if(!p)return;
  if(pts.size===1){
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    const totalDist=Math.hypot(e.clientX-startX,e.clientY-startY);
    if(totalDist>moved)moved=totalDist;
    if(moved>6&&!captured){
      try{svg.setPointerCapture(e.pointerId)}catch(_){}
      captured=true;
      svg.classList.add('drag');
    }
    if(captured){
      tx+=dx;ty+=dy;apply();
    }
    p.x=e.clientX;p.y=e.clientY;
  }else if(pts.size===2){
    p.x=e.clientX;p.y=e.clientY;
    const[a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y);
    if(pd>0)zoomAt((a.x+b.x)/2,(a.y+b.y)/2,d/pd);
    pd=d;moved=99;
  }
});

const up=e=>{
  pts.delete(e.pointerId);
  if(pts.size===0){
    svg.classList.remove('drag');
    downTarget=null;
    captured=false;
  }
};

svg.addEventListener('pointerup',e=>{
  if(moved<=12&&pts.size===1){
    const t=downTarget||document.elementFromPoint(e.clientX,e.clientY)||e.target;
    lastTapAt=performance.now();
    handleTap(t);
  }
  up(e);
});

svg.addEventListener('click',e=>{
  if(performance.now()-lastTapAt<400)return;
  if(moved<=12)handleTap(e.target);
});

svg.addEventListener('pointercancel',up);
svg.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)))},{passive:false});
$('zi').onclick=()=>zoomAt(W/2,H/2,1.5);$('zo').onclick=()=>zoomAt(W/2,H/2,1/1.5);$('zr').onclick=reset;
addEventListener('resize',reset);reset();
