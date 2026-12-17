const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const svg=$('map');
const mk=(tag,a,p)=>{const e=document.createElementNS(NS,tag);for(const k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e};

// ---------- Campus context from the supplied OpenStreetMap extract ----------
const world=mk('g',{});
mk('rect',{x:-5000,y:-5000,width:10000,height:10000,fill:'var(--land)'},world);
const UNITS_PER_METRE=7,FLOOR_METRES_PER_UNIT=.0377,FLOOR_ROTATION=75;
const context=mk('g',{id:'campus-context'},world);
const campusLabels=mk('g',{id:'campus-labels'},world);
const campusFeaturePath=feature=>feature.rings.map(ring=>{
  const points=ring.map(([x,y])=>`${x*UNITS_PER_METRE},${y*UNITS_PER_METRE}`).join(' ');
  return `M${points.replace(/ /g,'L')}Z`;
}).join('');
function polygonCentroid(points){
  let area=0,cx=0,cy=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],cross=a[0]*b[1]-b[0]*a[1];
    area+=cross;cx+=(a[0]+b[0])*cross;cy+=(a[1]+b[1])*cross;
  }
  if(Math.abs(area)<1e-8)return points[0];
  return[cx/(3*area),cy/(3*area)];
}
function wrapLabel(value,max){
  const lines=[];let line='';
  value.split(' ').forEach(word=>{
    if(line&&line.length+word.length+1>max){lines.push(line);line=word}
    else line+=(line?' ':'')+word;
  });
  if(line)lines.push(line);
  return lines;
}
CAMPUS.filter(f=>f.kind!=='acw').forEach(f=>{
  const cls=f.kind==='commons'?'commons':'campus-building'+(f.kind==='station'?' station':'');
  const shape=mk('path',{d:campusFeaturePath(f),class:cls,'fill-rule':'evenodd'},context);
  mk('title',{},shape).textContent=f.name;
  const center=polygonCentroid(f.rings[0].map(([x,y])=>[x*UNITS_PER_METRE,y*UNITS_PER_METRE]));
  const fontSize=f.kind==='commons'?54:42,lineHeight=fontSize*1.1,lines=wrapLabel(f.name,f.kind==='commons'?19:16);
  const text=mk('text',{x:center[0],y:center[1],'font-size':fontSize,class:'campus-label'+(f.kind==='commons'?' commons-label':'')},campusLabels);
  lines.forEach((line,i)=>{
    const t=mk('tspan',{x:center[0],dy:i?lineHeight:-((lines.length-1)*lineHeight/2)},text);
    t.textContent=line;
  });
});
const acw=CAMPUS.find(f=>f.kind==='acw');
const acwCenter=polygonCentroid(acw.rings[0].map(([x,y])=>[x*UNITS_PER_METRE,y*UNITS_PER_METRE]));
const bld=mk('g',{id:'bld',style:'cursor:pointer'},world);
const foot=mk('path',{d:campusFeaturePath(acw),class:'acw-footprint','fill-rule':'evenodd'},bld);
const bname=mk('g',{},bld);
const acwLabel=mk('text',{x:acwCenter[0],y:acwCenter[1],'font-size':44,'font-weight':700,fill:'#fff','text-anchor':'middle',class:'campus-building-name'},bname);
acwLabel.textContent='Accolade West';

const floorOutline=FLOORS[2].outline.split(' ').map(p=>p.split(',').map(Number));
const floorCenter=polygonCentroid(floorOutline);
const FLOOR_SCALE=UNITS_PER_METRE*FLOOR_METRES_PER_UNIT;
const FLOOR_ANGLE=FLOOR_ROTATION*Math.PI/180,FLOOR_COS=Math.cos(FLOOR_ANGLE),FLOOR_SIN=Math.sin(FLOOR_ANGLE);
window.floorToMap=(x,y)=>{
  const dx=x-floorCenter[0],dy=y-floorCenter[1];
  return[
    acwCenter[0]+(FLOOR_COS*dx-FLOOR_SIN*dy)*FLOOR_SCALE,
    acwCenter[1]+(FLOOR_SIN*dx+FLOOR_COS*dy)*FLOOR_SCALE
  ];
};
const floorTransform=`translate(${acwCenter[0]} ${acwCenter[1]}) rotate(${FLOOR_ROTATION}) scale(${FLOOR_SCALE}) translate(${-floorCenter[0]} ${-floorCenter[1]})`;
const uprightLabelTransform=(x,y)=>`rotate(${-FLOOR_ROTATION} ${x} ${y})`;

// ---------- Floor plan layers ----------
const plan=mk('g',{class:'fade',opacity:0,'pointer-events':'none',transform:floorTransform},world);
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
    if(r[0]){
      const x=(r[1]+r[3])/2,y=(r[2]+r[4])/2,t=mk('text',{x,y,'font-size':f.fs,class:'lbl',transform:uprightLabelTransform(x,y)},g);
      r[0].split('\n').forEach((s,i)=>{const ts=mk('tspan',{x,dy:i?f.fs*1.1:0},t);ts.textContent=s});
    }
  });
  f.stairs.forEach(s=>{const e=mk('rect',{x:s[1],y:s[2],width:s[3]-s[1],height:s[4]-s[2],class:'stair'},g);
    if(s[0]){
      const x=(s[1]+s[3])/2,y=(s[2]+s[4])/2;
      e.classList.add('room');e.dataset.n=s[0];e.dataset.id=key+':'+s[0];
      const t=mk('text',{x,y,'font-size':f.fs,class:'lbl',transform:uprightLabelTransform(x,y)},g);t.textContent=s[0];
    }
    else{mk('path',{d:`M${s[1]},${s[2]}L${s[3]},${s[4]}M${s[3]},${s[2]}L${s[1]},${s[4]}`,stroke:'var(--wall)','stroke-width':2},g)}});
  f.fhc.forEach(p=>{mk('rect',{x:p[0]-14,y:p[1]-10,width:28,height:20,rx:3,class:'fhc'},g);mk('title',{},g)});
  (f.extra||[]).forEach(e=>{const t=mk('text',{x:e[1],y:e[2],'font-size':f.fs,class:'lbl',transform:uprightLabelTransform(e[1],e[2])},g);t.textContent=e[0]});
  if(f.here){mk('circle',{cx:f.here[0],cy:f.here[1],r:14,fill:'var(--accent)'},g);}
}

// ---------- Floor selector ----------
const fp=$('floors');
function setFloor(k){cur=k;for(const x in layers)layers[x].setAttribute('display',x==k?'':'none');
  [...fp.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==k));
  selEl&&selEl.classList.remove('sel');selEl=null;if(window.onFloorChange)onFloorChange(k);}
for(const k of ['3',2,'G']){const b=document.createElement('button');b.textContent=FLOORS[k].btn;b.dataset.k=k;b.setAttribute('aria-label',FLOORS[k].name);b.onclick=()=>setFloor(k);fp.appendChild(b)}
setFloor('G');

// ---------- Pan / zoom ----------
let W,H,k,tx,ty,k0;const CX=40*UNITS_PER_METRE,CY=-100*UNITS_PER_METRE;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function apply(){
  world.setAttribute('transform',`translate(${tx} ${ty}) scale(${k})`);
  const z=k/k0,p=clamp((z-1.15)/0.6,0,1);
  plan.setAttribute('opacity',p);plan.setAttribute('pointer-events',p>.6?'auto':'none');
  context.setAttribute('opacity',1-.55*p);campusLabels.setAttribute('opacity',1-p);
  foot.setAttribute('opacity',1-.9*p);bname.setAttribute('opacity',1-p);
  fp.classList.toggle('on',p>.2);
  $('map-title').textContent=p>.2?'Accolade West':'Arthur Commons';
  $('hint').textContent=p>.2?FLOORS[cur].name:'York University · Keele Campus';
}
function reset(){W=svg.clientWidth;H=svg.clientHeight;k0=Math.min(W,H)/3400;k=k0;tx=W/2-CX*k;ty=H/2-CY*k;apply()}
function zoomAt(px,py,f){const nk=clamp(k*f,k0*.5,k0*14),r=nk/k;tx=px-(px-tx)*r;ty=py-(py-ty)*r;k=nk;apply()}
function flyTo(z){k=k0*z;tx=W/2-acwCenter[0]*k;ty=H/2-acwCenter[1]*k;apply()}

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
