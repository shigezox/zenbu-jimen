/* ミツバ（仮称）の機体モデル。単位 m
   機体座標 +Y = B面の法線（A面は -Y）。花びら i の向きは方位 i*120度（0 = 前 = -Z） */
const BR=.24, HD=.34, LP=1.17, FC=.465, PT=.20; // 球半径 / 中心〜ちょうつがい / ちょうつがい〜球 / 〜ファン中心 / 板厚
const D2R=Math.PI/180, V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* 色の番号（ink.js の色表と同じ並び） */
const TONE={white:1,light:2,mid:3,dark:4,black:5,acc:6,skirt:7,glass:8,air:9,floor:10,wall:11,ceil:12,block:13,pipe:14,mark:15};
const sg=(n,m)=>Math.max(m,Math.round(n*.45));
function M(geo,tone){ const m=new THREE.Mesh(geo); m.userData.tone=TONE[tone]; return m; }
function at(m,x,y,z,rx,ry,rz){ m.position.set(x,y,z); m.rotation.set(rx||0,ry||0,rz||0); return m; }
const cyl=(r1,r2,h,n)=>new THREE.CylinderGeometry(r1,r2,h,sg(n||40,8));
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const lathe=(p,n)=>new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(q[0],q[1])),sg(n||72,16));
function ext(shape,w,b,seg){ const g=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.001,w-2*b),bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:1,curveSegments:sg(seg||28,6)}); g.translate(0,0,-(w-2*b)/2); return g; }
function stud(a,b,h){ // タイヤの山：底のない四角い台
  const T=[[-a,-a],[a,-a],[a,a],[-a,a]].map(p=>[p[0],h/2,p[1]]), B=[[-b,-b],[b,-b],[b,b],[-b,b]].map(p=>[p[0],-h/2,p[1]]), P=[]; const q=(a,b,c,d)=>P.push(...a,...b,...c,...a,...c,...d);
  q(T[3],T[2],T[1],T[0]); for(let i=0;i<4;i++){const j=(i+1)%4;q(T[i],T[j],B[j],B[i]);} const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals(); return g; }
function merge(list){ const P=[],N=[]; for(const [g,mt] of list){ const q=g.index?g.toNonIndexed():g.clone(); if(mt)q.applyMatrix4(mt); for(const v of q.attributes.position.array)P.push(v); for(const v of q.attributes.normal.array)N.push(v); }
  const o=new THREE.BufferGeometry(); o.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); o.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); return o; }
function petalShape(o){ o=o||0; const s=new THREE.Shape(), q=[[.06+o,-.47+o],[.10+o,-.515+o]]; s.moveTo(q[0][0],-q[0][1]*-1); s.lineTo(.10+o,-.525+o); s.bezierCurveTo(.40,-.60+o,.66-o,-.50+o,.80-o,-.27+o*.7); s.lineTo(.875-o,-.13); s.lineTo(.875-o,.13); s.lineTo(.80-o,.27-o*.7); s.bezierCurveTo(.66-o,.50-o,.40,.60-o,.10+o,.525-o); s.lineTo(.06+o,.47-o); s.closePath(); return s; }
function curtain(pts,th){ // 高さ1の幕（-Y へ伸びる）
  const n=pts.length,P=[],I=[]; const nor=pts.map((p,i)=>{const a=pts[(i+n-1)%n],b=pts[(i+1)%n];const d=b.clone().sub(a).normalize();return new THREE.Vector2(d.y,-d.x);});
  const ring=(k,y)=>pts.forEach((p,i)=>P.push(p.x+nor[i].x*k,y,-(p.y+nor[i].y*k))); ring(th/2,0);ring(th/2,-1);ring(-th/2,-1);ring(-th/2,0);
  for(let r=0;r<4;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=r*n+i,b=r*n+j,c=((r+1)%4)*n+i,d=((r+1)%4)*n+j;I.push(a,c,b,b,c,d);}
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();return g; }
function blade(r0,r1){ const P=[],I=[],uN=8,vN=4; for(let u=0;u<=uN;u++){const t=u/uN,r=r0+t*(r1-r0),ch=.085+.055*Math.sin(Math.min(1,t*1.1)*Math.PI*.6),sw=.10*t*t; for(let v=0;v<=vN;v++){const c=(v/vN-.5)*ch;P.push(r,0,c+sw*.6);}}
  for(let u=0;u<uN;u++)for(let v=0;v<vN;v++){const a=u*(vN+1)+v,b=a+vN+1;I.push(a,a+1,b,a+1,b+1,b);} const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g; }
function buildBall(){ const g=new THREE.Group(); g.add(M(new THREE.SphereGeometry(BR-.026,22,14),'mid')); const L=[],n=6; // 球状歯車の山 = タイヤの溝
  for(let f=0;f<6;f++)for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=Math.tan((( i+.5)/n-.5)*Math.PI/2),b=Math.tan(((j+.5)/n-.5)*Math.PI/2);const s=f%2?1:-1;const d=(f<2?V(s,a,b):f<4?V(a,s,b):V(a,b,s)).normalize();
    const ux=(f<2?V(0,1,0):V(1,0,0)),x=ux.addScaledVector(d,-ux.dot(d)).normalize(),z=x.clone().cross(d);const w=.0445*(1.02+.16*(1-Math.max(Math.abs(a),Math.abs(b))));const m=new THREE.Matrix4().makeBasis(x,d,z).setPosition(d.clone().multiplyScalar(BR-.022));const c=stud(w*.60,w*.72,.044);L.push([c,m]);}
  g.add(M(merge(L),'dark')); return g; }
function buildPetal(){ const g=new THREE.Group(), X={rot:[],bl:[],skA:null,skB:null};
  const sh=petalShape(0), hole=new THREE.Path(); hole.absarc(FC,0,.380,0,Math.PI*2,true); sh.holes.push(hole); const pl=M(ext(sh,PT,.032,40),'white'); pl.rotation.x=-Math.PI/2; g.add(pl);
  for(const s of[-1,1]){ // 両面同じ：ふちのパネル
    for(const q of[-1,1]){ const p=new THREE.Shape(); p.moveTo(.118,q*.455);p.lineTo(.118,q*.30);p.quadraticCurveTo(.20,q*.415,.36,q*.462);p.lineTo(.34,q*.492);p.quadraticCurveTo(.22,q*.500,.118,q*.455);p.closePath(); const m=M(ext(p,.012,.003,8),'light'); m.rotation.x=-Math.PI/2; m.position.y=s*(PT/2+.004); g.add(m); }
    for(const [x,z] of[[.15,.42],[.735,.29],[.735,-.29],[.15,-.42]]) g.add(at(M(cyl(.013,.013,.016,14),'mid'),x,s*(PT/2+.008),z));
  }
  const c=new THREE.Group(); c.position.x=FC; g.add(c);
  c.add(M(lathe([[.345,0],[.347,-.09],[.352,-.118],[.366,-.128],[.382,-.120],[.389,-.10],[.389,.10],[.382,.120],[.366,.128],[.352,.118],[.347,.09],[.345,0]],96),'white')); c.add(M(lathe([[.341,-.016],[.3465,-.016],[.3465,.016],[.341,.016],[.341,-.016]],96),'acc'));
  const bg=blade(.085,.337); for(const s of[-1,1]){ const r=new THREE.Group(); r.position.y=s*.046; r.userData.rig='rotor'; c.add(r); X.rot.push(r); const nb=s>0?9:7; for(let i=0;i<nb;i++){const h=new THREE.Group();h.rotation.y=i/nb*2*Math.PI;const b=M(bg,s>0?'light':'mid');h.add(b);r.add(h);X.bl.push([b,s]);} }
  c.add(M(lathe([[0,-.125],[.04,-.118],[.075,-.085],[.092,-.04],[.092,.04],[.075,.085],[.04,.118],[0,.125]],40),'white')); for(const s of[-1,1]){ c.add(at(M(cyl(.026,.026,.012,24),'acc'),0,s*.124,0)); for(let i=0;i<3;i++){const b=M(box(.29,.016,.020),'mid');b.geometry.translate(.215,0,0);b.position.y=s*.108;b.rotation.y=(i/3+(s>0?0:.1667))*2*Math.PI+Math.PI/3;c.add(b);} }
  // 幕（スカート）：A面 / B面
  const pts=petalShape(.035).getPoints(22); pts.pop(); X.area=Math.abs(THREE.ShapeUtils.area(pts));
  const cg=curtain(pts,.016), lg=curtain(pts,.026); X.sk=[]; for(const s of[-1,1]){ const h=new THREE.Group(); h.scale.y=-s; h.position.y=s*(PT/2-.012); const a=M(cg,'skirt'), b=M(lg,'dark'); h.add(a,b); g.add(h); X.sk.push({a,b,h}); }
  // ちょうつがい
  for(const [z,l,t] of[[-.36,.20,'white'],[0,.44,'white'],[.36,.20,'white'],[-.24,.05,'acc'],[.24,.05,'acc']]) g.add(at(M(cyl(t==='acc'?.050:.062,t==='acc'?.050:.062,l,28),t),0,0,z,Math.PI/2)); for(const z of[-.33,-.14,.14,.33]) g.add(at(M(box(.09,.07,.07),'mid'),.055,0,z));
  // 球受け：水平に200度抱える。上・下・外は開いたまま
  const a0=118*D2R, pf=[[.252,-.105],[.300,-.105],[.312,-.07],[.312,.07],[.300,.105],[.252,.105],[.252,-.105]].map(p=>new THREE.Vector2(...p)); const pod=M(new THREE.LatheGeometry(pf,24,-Math.PI/2-a0,a0*2),'white'); pod.position.x=LP; g.add(pod);
  for(const s of[-1,1]){ const an=Math.PI-s*a0; g.add(at(M(cyl(.040,.040,.225,24),'mid'),LP+Math.cos(an)*.283,0,Math.sin(an)*.283)); g.add(at(M(cyl(.024,.024,.24,20),'acc'),LP+Math.cos(an)*.283,0,Math.sin(an)*.283)); g.add(at(M(cyl(.062,.062,.17,28),'mid'),LP-.235,0,s*.225)); g.add(at(M(cyl(.040,.040,.19,24),'dark'),LP-.235,0,s*.225)); }
  const ball=buildBall(); ball.position.x=LP; g.add(ball); X.ball=ball; g.userData=X; return g; }
const NOZ_A=20; // 斜めの口の角度。25度を超えると花びらに風が当たる
/* 噴射口12個の場所 o と、吹く向き d（機体座標） */
const NOZ=[]; for(let i=0;i<3;i++){ const a=(i*120+60)*D2R,u=V(Math.sin(a),0,-Math.cos(a)),t=V(Math.cos(a),0,Math.sin(a)); for(const s of[1,-1]){ NOZ.push({o:u.clone().multiplyScalar(.515).add(V(0,s*.155,0)),d:V(0,s,0)}); const d=u.clone().multiplyScalar(Math.cos(NOZ_A*D2R)).addScaledVector(t,s*Math.sin(NOZ_A*D2R)); NOZ.push({o:u.clone().multiplyScalar(.560).addScaledVector(t,s*.055).addScaledVector(d,.077),d}); } }
function buildHub(){ const g=new THREE.Group(), X={}; const R=HD-.072; // 六角（花びら側3辺が長い）
  const hex=(r,c)=>{const s=new THREE.Shape(),P=[];for(let i=0;i<3;i++){const a=(i*120+60)*D2R,ux=Math.sin(a),uy=Math.cos(a),tx=uy,ty=-ux;P.push([ux*c-tx*w(r,c),uy*c-ty*w(r,c)],[ux*c+tx*w(r,c),uy*c+ty*w(r,c)]);}P.forEach((p,i)=>s[i?'lineTo':'moveTo'](p[0],p[1]));s.closePath();return s;}, w=(r,c)=>(2*r-c)*Math.tan(60*D2R);
  const s=hex(R,.47), h=new THREE.Path(); h.absarc(0,0,.192,0,Math.PI*2,true); s.holes.push(h); const b=M(ext(s,.27,.03,30),'white'); b.rotation.x=-Math.PI/2; g.add(b);
  for(const q of[-1,1]){ const s2=hex(R-.045,.41),h2=new THREE.Path();h2.absarc(0,0,.215,0,Math.PI*2,true);s2.holes.push(h2);const m=M(ext(s2,.014,.004,30),'light');m.rotation.x=-Math.PI/2;m.position.y=q*.137;g.add(m);
    const l=M(lathe([[.180,.0],[.186,.150],[.200,.160],[.214,.150],[.214,.0]],60),'mid'); l.scale.y=q; g.add(l); }
  for(let i=0;i<3;i++){ const c=new THREE.Group(); c.rotation.y=-(i*120+60)*D2R; g.add(c); // ガス噴射：上・下・斜め外に2つ（真横だと自分の花びらに当たる）
    c.add(at(M(box(.19,.20,.10),'mid'),0,0,-.515)); for(const s of[-1,1]){ const t=NOZ_A*D2R, put=(d,o,h)=>{ const n=new THREE.Group(); n.add(at(M(cyl(.044,.022,h,24),'acc'),0,h/2,0)); n.add(at(M(cyl(.038,.038,.008,24),'black'),0,h+.001,0)); n.position.copy(o); n.quaternion.setFromUnitVectors(V(0,1,0),d); c.add(n); }; put(V(0,s,0),V(0,s*.098,-.515),.055); put(V(s*Math.sin(t),0,-Math.cos(t)),V(s*.055,0,-.560),.075); c.add(at(M(box(.045,.02,.012),'glass'),s*.055,.055,-.566)); } }
  const eye=new THREE.Group(); eye.add(M(new THREE.SphereGeometry(.176,24,16),'white')); eye.add(at(M(cyl(.098,.098,.05,40),'mid'),0,0,-.150,Math.PI/2)); eye.add(at(M(cyl(.082,.082,.056,40),'black'),0,0,-.152,Math.PI/2)); eye.add(at(M(cyl(.046,.046,.060,32),'acc'),0,0,-.153,Math.PI/2)); eye.add(at(M(cyl(.020,.020,.064,20),'white'),.036,.036,-.153,Math.PI/2)); g.add(eye); X.eye=eye; g.userData=X; return g; }
function buildMob(){ const root=new THREE.Group(), hub=buildHub(), pet=[]; root.add(hub); for(let i=0;i<3;i++){ const y=new THREE.Group(); y.rotation.y=Math.PI/2-i*120*D2R; const f=new THREE.Group(); f.position.x=HD; const p=buildPetal(); f.add(p); y.add(f); root.add(y); pet.push({f,p,X:p.userData}); } const fx=new THREE.Group(); root.add(fx); return {root,hub,pet,fx,area:3*pet[0].X.area}; }

/* 動きがひとまとまりの部品どうしを1つの形にまとめる（描画の回数を減らす）。色と部品番号は頂点に持たせる */
let partNo=0;
function bake(root,mat,skip){ root.updateMatrixWorld(true); const inv=root.matrixWorld.clone().invert(), P=[],N=[],T=[],I=[];
  (function walk(o){ if(o!==root&&skip.includes(o))return; if(o.isMesh){ const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); const n=g.attributes.position.count; partNo=partNo%219+1; for(let i=0;i<n*3;i++){P.push(g.attributes.position.array[i]);N.push(g.attributes.normal.array[i]);} for(let i=0;i<n;i++){T.push(o.userData.tone);I.push(partNo);} } o.children.forEach(walk); })(root);
  return solid(P,N,T,I,mat); }
function solid(P,N,T,I,mat){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('tone',new THREE.Float32BufferAttribute(T,1)); g.setAttribute('part',new THREE.Float32BufferAttribute(I,1)); const m=new THREE.Mesh(g,mat); m.frustumCulled=false; return m; }
/* 軽い機体を組む。戻り値の部品だけを毎コマ動かす */
function buildLight(mat){ const src=buildMob(), P=src.pet[0], X=P.X, root=new THREE.Group(), pet=[];
  const rotors=X.rot, sk=X.sk.map(s=>s.h), ball=X.ball;
  X.bl.forEach(([b,s])=>b.rotation.x=-s*34*D2R); X.sk.forEach(s=>{s.a.scale.y=1;s.b.scale.y=.15;s.b.position.y=-.93;s.h.scale.y=Math.sign(s.h.scale.y);});
  const gBody=bake(P.p,mat,[...rotors,...sk,ball]).geometry, gRot=rotors.map(r=>bake(r,mat,[]).geometry), gSk=sk.map(h=>bake(h,mat,[]).geometry), gBall=bake(ball,mat,[]).geometry;
  const mk=g=>{const m=new THREE.Mesh(g,mat);m.frustumCulled=false;return m;};
  const eye=src.hub.userData.eye, hub=bake(src.hub,mat,[eye]), eyeM=bake(eye,mat,[]); root.add(hub,eyeM);
  for(let i=0;i<3;i++){ const y=new THREE.Group(); y.rotation.y=Math.PI/2-i*120*D2R; root.add(y); const f=new THREE.Group(); f.position.x=HD; y.add(f); f.add(mk(gBody));
    const rot=gRot.map((g,k)=>{const m=mk(g);m.position.set(FC,(k?1:-1)*.046,0);f.add(m);return m;}), skirt=gSk.map((g,k)=>{const m=mk(g);m.position.y=(k?1:-1)*(PT/2-.012);f.add(m);return m;}), b=mk(gBall); b.position.x=LP; f.add(b); pet.push({f,rot,skirt,ball:b,dir:V(Math.sin(i*120*D2R),0,-Math.cos(i*120*D2R))}); }
  return {root,eye:eyeM,pet}; }
