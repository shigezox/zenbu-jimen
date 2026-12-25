/* 部屋。同じ部品表から「見た目」と「面までの距離」の両方を作る。どの面も走れる */
const ROOM={x:60,y:44,z:96}; // 120×192m、高さ44m
const THINGS=[
  {k:'post',x:-26,z:-54,r:2.6}, {k:'post',x:30,z:12,r:3.2}, {k:'post',x:-34,z:66,r:2.2}, {k:'post',x:18,z:-80,r:2.4},   // 床から天井までの柱
  {k:'pipe',y:23,z:8,r:2.2}, {k:'pipe',y:31,z:-62,r:1.7}, {k:'pipe',y:13,z:68,r:1.6},                                 // 壁から壁への管
  {k:'long',x:42,y:29,r:2.0}, {k:'long',x:-46,y:14.5,r:1.8},                                                           // 奥まで通る管
  {k:'block',c:[-43,22,-30],h:[20,25,1.6],r:1.1}, {k:'block',c:[45,22,-30],h:[20,25,1.6],r:1.1}, {k:'block',c:[1,39,-30],h:[26,8,1.3],r:.9}, // 仕切り壁1：真ん中が開いている
  {k:'block',c:[-6,2,38],h:[24,6,1.6],r:1.1}, {k:'block',c:[-6,37,38],h:[30,10,1.6],r:1.1},                          // 仕切り壁2：上と下から出て、横長の窓になる
  {k:'block',c:[36,1.6,-68],h:[9,5.5,7.5],r:1.1}, {k:'block',c:[-30,42.5,6],h:[9,6.5,9],r:1.1},                       // 床の台 / 天井から下がる台
  {k:'block',c:[59.5,16,68],h:[10,3,10],r:1.1}, {k:'block',c:[-59.5,28,-72],h:[10,3,10],r:1.1},                       // 壁から出た台
  {k:'block',c:[-10,.8,-8],h:[3.2,3,3.2],r:1.0}, {k:'block',c:[10,.6,70],h:[2.8,2.2,2.8],r:.9}];
let DIST=[(x,y,z)=>y,(x,y,z)=>ROOM.y-y,(x,y,z)=>ROOM.x-x,(x,y,z)=>ROOM.x+x,(x,y,z)=>ROOM.z-z,(x,y,z)=>ROOM.z+z,
  ...THINGS.map(o=>o.k==='post'?(x,y,z)=>Math.hypot(x-o.x,z-o.z)-o.r:o.k==='pipe'?(x,y,z)=>Math.hypot(y-o.y,z-o.z)-o.r:o.k==='long'?(x,y,z)=>Math.hypot(x-o.x,y-o.y)-o.r:(x,y,z)=>{ const a=Math.abs(x-o.c[0])-o.h[0]+o.r,b=Math.abs(y-o.c[1])-o.h[1]+o.r,c=Math.abs(z-o.c[2])-o.h[2]+o.r; return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(c,0))+Math.min(Math.max(a,b,c),0)-o.r; })];
/* 球の表面から面までの距離。面どうしの角は半径 R の丸みでつなぐ：これが「弧を描いて乗り移る」動きになる */
/* 機体から遠い面は調べない（速く動いても重くならないように） */
let ACT=DIST, actP=null; function focusWorld(p){ if(actP&&actP.distanceToSquared(p)<2.2)return; actP=p.clone(); ACT=DIST.filter(f=>f(p.x,p.y,p.z)<11.5); }
function gap(x,y,z,R){ let m=8,s=0; for(const f of ACT){ const d=f(x,y,z)-BR; if(d<m)m=d; if(d<R)s+=(R-d)*(R-d); } return m<R?R-Math.sqrt(s):m; }
function near(x,y,z){ let m=1e9; for(const f of DIST){const d=f(x,y,z);if(d<m)m=d;} return m; }
function normalAt(p,R,out){ const e=.012; return out.set(gap(p.x+e,p.y,p.z,R)-gap(p.x-e,p.y,p.z,R),gap(p.x,p.y+e,p.z,R)-gap(p.x,p.y-e,p.z,R),gap(p.x,p.y,p.z+e,R)-gap(p.x,p.y,p.z-e,R)).normalize(); }
/* 光線を面に当てる */
function cast(o,d,max){ let t=0; for(let i=0;i<90&&t<max;i++){ const k=near(o.x+d.x*t,o.y+d.y*t,o.z+d.z*t); if(k<.012)return t; t+=k; } return max; }
function buildWorld(mat){ const P=[],N=[],T=[],I=[]; let id=225;
  const put=(g,tone,no)=>{ const q=g.index?g.toNonIndexed():g; for(const v of q.attributes.position.array)P.push(v); for(const v of q.attributes.normal.array)N.push(v); for(let i=0;i<q.attributes.position.count;i++){T.push(tone);I.push(no);} };
  const wall=(w,h,x,y,z,rx,ry,tone)=>{ const g=new THREE.PlaneGeometry(w,h); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,0,'YXZ')).setPosition(x,y,z)); put(g,tone,id++); }, X=ROOM.x,Y=ROOM.y,Z=ROOM.z,H=Math.PI/2;
  wall(2*X,2*Z,0,0,0,-H,0,TONE.floor); wall(2*X,2*Z,0,Y,0,H,0,TONE.ceil); wall(2*Z,Y,X,Y/2,0,0,-H,TONE.wall); wall(2*Z,Y,-X,Y/2,0,0,H,TONE.wall); wall(2*X,Y,0,Y/2,Z,0,Math.PI,TONE.wall); wall(2*X,Y,0,Y/2,-Z,0,0,TONE.wall);
  for(const o of THINGS){ let g; if(o.k==='post'){g=new THREE.CylinderGeometry(o.r,o.r,Y,56,1,true);g.translate(o.x,Y/2,o.z);} else if(o.k==='pipe'){g=new THREE.CylinderGeometry(o.r,o.r,2*X,48,1,true);g.rotateZ(H);g.translate(0,o.y,o.z);} else if(o.k==='long'){g=new THREE.CylinderGeometry(o.r,o.r,2*Z,48,1,true);g.rotateX(H);g.translate(o.x,o.y,0);} else g=roundBox(o); put(g,o.k==='block'?TONE.block:TONE.pipe,id++); }
  return solid(P,N,T,I,mat); }
function roundBox(o){ const g=new THREE.BoxGeometry(2,2,2,12,12,12), p=g.attributes.position, n=g.attributes.normal; for(let i=0;i<p.count;i++){ const a=[p.getX(i),p.getY(i),p.getZ(i)], k=[n.getX(i),n.getY(i),n.getZ(i)].map(Math.abs).indexOf(1), b=[0,0,0], d=[0,0,0]; for(let j=0;j<3;j++){ const q=o.h[j]-o.r,s=Math.sign(a[j]),m=Math.abs(a[j]); if(j===k){b[j]=s*q;d[j]=s;} else if(m<=.5) b[j]=a[j]*2*q; else {b[j]=s*q;d[j]=s*Math.tan((m-.5)*Math.PI/2);} } const L=Math.hypot(...d); p.setXYZ(i,...[0,1,2].map(j=>o.c[j]+b[j]+o.r*d[j]/L)); n.setXYZ(i,d[0]/L,d[1]/L,d[2]/L); } return g; }
/* 光るしるし：いろいろな向きの面に置く [始点, 向き] */
const MARKS0=[[[0,3,60],[0,-1,0]],[[-10,20,-8],[0,-1,0]],[[12,36,24],[0,1,0]],[[48,18,0],[1,0,0]],[[-48,29,28],[-1,0,0]],[[36,22,-68],[0,-1,0]],[[-12,36,-52],[0,1,0]],[[-4,26,84],[0,0,1]],[[8,15,-84],[0,0,-1]],[[-30,31,6],[0,1,0]],[[54,26,68],[0,-1,0]],[[-32,11,-48],[0,0,1]]];
const putMark=([o,d])=>{ const a=V(...o),b=V(...d),p=a.clone().addScaledVector(b,cast(a,b,200)); return {p,n:normalAt(p.clone().addScaledVector(b,-.4),.01,V(0,0,0))}; };
const MARKS=MARKS0.map(putMark);
function buildMark(mat){ const g=new THREE.Group(); g.add(at(M(cyl(.42,.50,.10,60),'dark'),0,.05,0)); g.add(at(M(new THREE.SphereGeometry(.30,20,14),'mark'),0,.24,0)); partNo=239; return bake(g,mat,[]); }

/* 河原。手前から、土手・砂利の河原（スタート）・川・向こう岸・土手。橋と木と、くぐる枠がある。天井も壁もない */
const RIVER={z0:-70,z1:-20}, BANKS=[62,-130], BH=6, BT=4, BR0=14, KB=[];
const blk=(c,h,r,tone,no)=>KB.push({k:'block',c,h,r,tone,no});
blk([75,7.6,-34],[5,.9,100],.3,'block','deck'); for(const z of[-3,-32,-58,-88])blk([75,3.2,z],[2.6,3.9,1.2],.5,'block','p'+z);
blk([-14,.3,3],[1.7,1,1.3],.6,'block','r1'); blk([13,.2,-9],[1.3,.9,1.5],.6,'block','r2'); blk([-25,.4,-80],[2.4,1.3,1.8],.8,'block','r3');
const gate=(x,y,z,ax,no)=>{ const H=2.0,Wd=2.6,t=.18, o=(a,b)=>ax?[x,y+b,z+a]:[x+a,y+b,z], hh=(a,b)=>ax?[t,b,a]:[a,b,t]; blk(o(-Wd,0),hh(t,H+t),.12,'mark',no); blk(o(Wd,0),hh(t,H+t),.12,'mark',no); blk(o(0,H),hh(Wd+t,t),.12,'mark',no); blk(o(0,-H),hh(Wd+t,t),.12,'mark',no); };
gate(0,3.2,-5,0,'g1'); gate(-45,5,-45,0,'g2'); gate(-28,3.2,-94,1,'g3');
const TREES=[[-45,14,4.2,7.5],[-62,30,5,8.5],[-36,38,3.6,6.5],[34,36,4.4,7.8],[-92,-96,5,8.6],[22,-104,4.2,7.4],[48,-94,4.8,8.2]]; // x, z, 葉の半径, 葉の高さ
const boxD=o=>(x,y,z)=>{ const a=Math.abs(x-o.c[0])-o.h[0]+o.r,b=Math.abs(y-o.c[1])-o.h[1]+o.r,c=Math.abs(z-o.c[2])-o.h[2]+o.r; return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(c,0))+Math.min(Math.max(a,b,c),0)-o.r; };
const DIST_K=[(x,y,z)=>y, ...BANKS.map(c=>(x,y,z)=>Math.max(y-BH,((Math.abs(z-c)-BT)*BH+(y-BH)*BR0)/Math.hypot(BH,BR0))), ...KB.map(boxD), ...TREES.map(t=>(x,y,z)=>Math.min(Math.hypot(x-t[0],y-t[3],z-t[1])-t[2],Math.max(Math.hypot(x-t[0],z-t[1])-.38,y-t[3])))];
const MARKS_K=[[[0,9,-5],[0,-1,0]],[[13,5,-9],[0,-1,0]],[[75,20,-34],[0,-1,0]],[[75,3,-18],[0,1,0]],[[-45,30,14],[0,-1,0]],[[48,30,-94],[0,-1,0]],[[0,20,62],[0,-1,0]],[[-70,20,-130],[0,-1,0]],[[-25,9,-80],[0,-1,0]],[[-28,12,-94],[0,-1,0]],[[-45,15,-45],[0,-1,0]],[[60,3,-58],[1,0,0]]];
const STAGES={room:{name:'部屋',z:84,dist:DIST,marks:MARKS0}, kawara:{name:'河原',z:20,dist:DIST_K,marks:MARKS_K,edge:230,top:160}}; let STG=STAGES.room;
function setWorld(k){ STG=STAGES[k]; DIST=STG.dist; ACT=DIST; actP=null; if(!STG.marks)MARKS.forEach(m=>m.p.set(0,-999,0)); else STG.marks.map(putMark).forEach((m,i)=>{MARKS[i].p.copy(m.p);MARKS[i].n.copy(m.n);}); }
function buildKawara(mat,race){ const P=[],N=[],T=[],I=[]; let id=225; const ids={}; const no=n=>n?(ids[n]=ids[n]||id++):id++; const put=(g,tone,n)=>{ const o=g.index?g.toNonIndexed():g; for(const v of o.attributes.position.array)P.push(v); for(const v of o.attributes.normal.array)N.push(v); for(let i=0;i<o.attributes.position.count;i++){T.push(tone);I.push(n);} }, H=Math.PI/2;
  const strip=(z0,y0,z1,y1,tone,n,X)=>{ const L=Math.hypot(z1-z0,y1-y0), g=new THREE.PlaneGeometry(2*(X||420),L); g.rotateX(-H); const a=Math.atan2(y1-y0,z0-z1); g.rotateX(a); g.translate(0,(y0+y1)/2,(z0+z1)/2); put(g,tone,n); };
  const gr=no(); strip(420,0,RIVER.z1,0,TONE.floor,gr); strip(RIVER.z1,0,RIVER.z0,0,TONE.ceil,no()); strip(RIVER.z0,0,-420,0,TONE.floor,no());
  for(const c of BANKS){ const n=no(); strip(c+BT+BR0,0,c+BT,BH,TONE.wall,n); strip(c+BT,BH,c-BT,BH,TONE.wall,no()); strip(c-BT,BH,c-BT-BR0,0,TONE.wall,n); }
  for(const o of KB)if(!race||!/^g/.test(o.no))put(roundBox(o),TONE[o.tone],no(o.no)); for(const [x,z,R,y] of TREES){ const n=no(), a=new THREE.SphereGeometry(R,28,20); a.translate(x,y,z); put(a,TONE.pipe,n); const b=new THREE.CylinderGeometry(.38,.38,y,14,1,true); b.translate(x,y/2,z); put(b,TONE.block,n); }
  const f=new THREE.CylinderGeometry(34,250,78,64,1,true); f.translate(-60,38,-560); put(f,TONE.wall,no()); const f2=new THREE.CylinderGeometry(13,34.2,14,64,1); f2.translate(-60,84,-560); put(f2,TONE.white,no()); // 遠くの山
  const cn=no(); for(const [x,y,z,s] of [[-130,70,-300,1.5],[40,95,-330,2],[190,75,-240,1.4],[-250,90,-120,1.7],[260,85,20,1.6],[-60,110,-180,1.1],[110,105,-110,1.0],[-150,100,190,1.6],[90,90,260,1.7]])for(const [dx,dy,r1] of [[-13,0,7],[0,3,10],[13,0,8],[24,-2,5]]){ const c=new THREE.SphereGeometry(r1*s,20,12); c.scale(1.25,.62,.8); c.translate(x+dx*s,y+dy*s,z); put(c,TONE.white,cn); } // 雲
  return solid(P,N,T,I,mat); }
