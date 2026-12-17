// nav.js — routing graph, shortest path and turn-by-turn steps. No DOM code in here.
// Node coordinates are floor-local plan pixels (same space as floors.js). Edit the graph below when plans change.
const NAV=(()=>{
  const PXM=17.7;                       // world pixels per metre (from the plan scale bar)
  const ORDER={G:1,'2':2,'3':3};
  const N={},E=[],D={};
  const nodes=(f,rows)=>rows.forEach(([n,x,y,kind])=>N[f+'.'+n]={id:f+'.'+n,f,x,y,kind:kind||'walk'});
  const links=(f,rows)=>rows.forEach(([a,b])=>E.push([f+'.'+a,f+'.'+b]));

  // ---- Corridor graph ('stairs' / 'elev' nodes join floors) ----
  nodes('G',[['in',705,1175,'entry'],['j1',850,1175],['c',990,1175],['n1',990,560],['n2',990,760],['n3',990,980],['n4',990,1330],['wh',990,1500],['ws',810,1588,'stairs'],['h',1180,850],['e1',1180,540],['esh',1330,790],['es',1327,652,'stairs'],['el0',1100,450],['el',1030,465,'elev']]);
  links('G',[['in','j1'],['j1','c'],['c','n3'],['n3','n2'],['n2','n1'],['c','n4'],['n4','wh'],['wh','ws'],['n3','h'],['h','e1'],['h','esh'],['esh','es'],['e1','el0'],['el0','el']]);
  nodes('2',[['n1',645,690],['n2',765,690],['n3',855,690],['n4',1100,690],['ev',765,560],['el',685,570,'elev'],['w2',645,1000],['w3',645,1225],['w4',645,1500],['w5',645,1600],['w6',645,1800],['ws',450,1845,'stairs'],['m1',855,810],['m2',855,1000],['m3',855,1225],['m4',760,1225],['m5',950,1225],['es',1010,810,'stairs']]);
  links('2',[['n1','n2'],['n2','n3'],['n3','n4'],['n2','ev'],['ev','el'],['n1','w2'],['w2','w3'],['w3','w4'],['w4','w5'],['w5','w6'],['w6','ws'],['n3','m1'],['m1','m2'],['m2','m3'],['w3','m4'],['m4','m3'],['m3','m5'],['m1','es']]);
  nodes('3',[['j',835,875],['n2',835,935],['n3',835,1100],['n4',835,1280],['n5',835,1480],['n6',835,1565],['ws',712,1650,'stairs'],['t1',950,875],['t2',1060,875],['es',1050,955,'stairs'],['u1',875,825],['u2',875,780],['el',838,790,'elev']]);
  links('3',[['j','n2'],['n2','n3'],['n3','n4'],['n4','n5'],['n5','n6'],['n6','ws'],['j','t1'],['t1','t2'],['t2','es'],['j','u1'],['u1','u2'],['u2','el']]);
  [['G.ws','2.ws'],['2.ws','3.ws'],['G.es','2.es'],['2.es','3.es'],['G.el','2.el'],['2.el','3.el']].forEach(e=>E.push(e));

  // ---- Start node: use FLOORS[f].here if defined, falling back to 'G.in' ----
  const walkNodes=f=>Object.values(N).filter(n=>n.f==f&&n.kind!='stairs'&&n.kind!='elev');
  let startId='G.in';
  for(const f in FLOORS){
    if(Array.isArray(FLOORS[f].here)){
      const [hx,hy]=FLOORS[f].here;
      if(f==='G'&&N['G.in']){
        N['G.in'].x=hx;N['G.in'].y=hy;
        startId='G.in';
      }else{
        startId=f+'.here';
        N[startId]={id:startId,f,x:hx,y:hy,kind:'entry'};
        let bestN=null,bestD=Infinity;
        walkNodes(f).forEach(n=>{
          if(n.id===startId)return;
          const d=Math.hypot(n.x-hx,n.y-hy);
          if(d<bestD){bestD=d;bestN=n}
        });
        if(bestN)E.push([startId,bestN.id]);
      }
      break;
    }
  }

  // ---- Floor-local -> world coordinates (parses each floor's transform in floors.js) ----
  const T={};for(const f in FLOORS){const n=(FLOORS[f].t.match(/-?[\d.]+/g)||[]).map(Number);T[f]=n.length?{a:n[0],b:n[1],s:n[2],c:n[3],d:n[4]}:{a:0,b:0,s:1,c:0,d:0}}
  const toWorld=(f,x,y)=>{
    const p=[T[f].a+T[f].s*(x+T[f].c),T[f].b+T[f].s*(y+T[f].d)];
    return window.floorToMap?window.floorToMap(p[0],p[1]):p;
  };

  // ---- Destinations: every room and stairwell gets a door node linked to the nearest corridor node ----
  const DOORS={G:{'109':[1075,1240]},'2':{'207–208':[745,1560]}};   // manual door positions for curved rooms
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  for(const f in FLOORS){
    FLOORS[f].rooms.forEach((r,i)=>{
      const id=f+':r'+i,c=[(r[1]+r[3])/2,(r[2]+r[4])/2];
      const manualDoor=DOORS[f]&&DOORS[f][r[0]];
      let link=null,bestDoor=null,best=Infinity;
      walkNodes(f).forEach(n=>{
        const p=manualDoor||[clamp(n.x,r[1],r[3]),clamp(n.y,r[2],r[4])];
        const d=Math.hypot(n.x-p[0],n.y-p[1]);
        if(d<best){best=d;link=n;bestDoor=p}
      });
      if(link&&bestDoor){
        N[id+'.d']={id:id+'.d',f,x:bestDoor[0],y:bestDoor[1],kind:'door'};
        N[id]={id,f,x:c[0],y:c[1],kind:'room'};
        E.push([link.id,id+'.d'],[id+'.d',id]);
        D[id]={id,f,node:id,kind:'room',title:r[0]?(/^\d/.test(r[0])?'Room '+r[0]:r[0]):'Unnamed room'};
      }
    });
    FLOORS[f].stairs.forEach(s=>{if(s[0])D[f+':'+s[0]]={id:f+':'+s[0],f,node:f+'.'+(s[0][0]=='E'?'es':'ws'),kind:'stairs',title:s[0]}});
  }

  // ---- Dijkstra from the main entrance. mode 'stairs' prefers stairs; 'accessible' uses elevators only ----
  const wdist=(a,b)=>a.f==b.f?Math.hypot(a.x-b.x,a.y-b.y)*T[a.f].s:0;
  function cost(a,b,mode){
    if(a.f==b.f)return wdist(a,b);
    const lift=a.kind=='elev';
    if(mode=='accessible')return lift?160:Infinity;
    return lift?1660:160;
  }
  function shortest(to,mode){
    const adj={};E.forEach(([a,b])=>{(adj[a]=adj[a]||[]).push(b);(adj[b]=adj[b]||[]).push(a)});
    const dist={[startId]:0},prev={},done=new Set();
    for(;;){
      let u=null;for(const k in dist)if(!done.has(k)&&(u===null||dist[k]<dist[u]))u=k;
      if(u===null)return null;if(u==to)break;done.add(u);
      (adj[u]||[]).forEach(v=>{const c=cost(N[u],N[v],mode),nd=dist[u]+c;if(c<Infinity&&(dist[v]===undefined||nd<dist[v])){dist[v]=nd;prev[v]=u}});
    }
    const path=[to];while(path[0]!=startId)path.unshift(prev[path[0]]);return path;
  }

  // ---- Turn-by-turn steps ----
  const deg=r=>r*180/Math.PI,norm=a=>((a+540)%360)-180;
  function route(destId,mode){
    const dest=D[destId];if(!dest)return null;
    const path=shortest(dest.node,mode);if(!path)return null;
    const P=path.map(id=>N[id]),fn=f=>FLOORS[f].name,S=[];
    S.push({icon:'start',title:'Start at the main entrance',m:0,f:N[startId].f,pts:[P[0]]});
    let hd=0,cur=null,fresh=false,lift=false;
    const end=dest.kind=='room'?P.length-2:P.length-1;
    for(let i=0;i<end;i++){
      const a=P[i],b=P[i+1];
      if(a.f!=b.f){
        const up=ORDER[b.f]>ORDER[a.f];lift=a.kind=='elev';
        const pv=S[S.length-1];
        if(pv.vert){pv.title=pv.title.replace(/to the .*$/,'to the '+fn(b.f).toLowerCase());cur=null;hd=null;fresh=true;continue}
        S.push({icon:lift?'elev':up?'up':'down',title:`Take the ${lift?'elevator':(a.id.endsWith('.es')?'east':'west')+' stairs'} ${up?'up':'down'} to the ${fn(b.f).toLowerCase()}`,m:0,f:a.f,pts:[a],vert:true});
        cur=null;hd=null;fresh=true;continue;
      }
      const d=wdist(a,b)/PXM,ang=Math.atan2(b.y-a.y,b.x-a.x);
      if(cur&&hd!==null&&Math.abs(norm(deg(ang-hd)))<35){cur.m+=d;cur.pts.push(b);hd=ang;continue}
      const t=hd===null?0:norm(deg(ang-hd)),side=t>0?'right':'left';
      let icon='straight',title;
      if(hd===null)title=fresh?`Exit the ${lift?'elevator':'stairwell'}`:'Continue';
      else if(S.length==1&&Math.abs(t)<35)title='Head straight into the building';
      else if(Math.abs(t)<35)title='Continue straight';
      else{icon=side;title=Math.abs(t)<60?`Bear ${side}`:Math.abs(t)<135?`Turn ${side}`:`Turn sharp ${side}`}
      cur={icon,title,m:d,f:a.f,pts:[a,b]};S.push(cur);hd=ang;fresh=false;
    }
    const lw=S[S.length-1],pw=S[S.length-2];
    if(S.length>2&&!lw.vert&&lw.m<4&&pw&&!pw.vert&&pw.icon!='start'){pw.m+=lw.m;pw.pts.push(...lw.pts.slice(1));S.pop()}
    let sub=fn(dest.f);
    if(dest.kind=='room'&&hd!==null){
      const dr=P[P.length-2],c=P[P.length-1],vx=c.x-dr.x,vy=c.y-dr.y,cr=Math.cos(hd)*vy-Math.sin(hd)*vx,len=Math.hypot(vx,vy)||1;
      sub+=' · '+(Math.abs(cr)/len<.35?'straight ahead':cr>0?'on your right':'on your left');
    }
    S.push({icon:'end',title:'Arrive at '+dest.title,sub,m:0,f:dest.f,pts:dest.kind=='room'?[P[P.length-2],P[P.length-1]]:[P[P.length-1]]});
    const totalM=S.reduce((s,x)=>s+x.m+(x.vert?8:0),0);
    return{steps:S,path:P,dest,totalM,mins:Math.max(1,Math.round(totalM/78))};
  }
  return{route,dest:id=>D[id],toWorld,N};
})();
