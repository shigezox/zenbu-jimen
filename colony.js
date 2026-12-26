/* レースの舞台：建設が進むスペースコロニーの街。巨大な筒の内側で、床がそのまま壁になり、天井まで街が続く。
   同じ部品表から「見た目」と「面までの距離」を作る。おすすめコースの近くには、背の高い物を置かない */
const COL={half:110,len:400,cell:36,n:12}; COL.r=COL.half/Math.tan(Math.PI/COL.n); // 床の幅の半分 / 奥行きの半分 / 街区 / 何角形の筒か / 中心の高さ
const CB=[], CV=[]; // 当たりのある部品 / 見た目だけの部品
{ let sd=7; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647, rr=(a,b)=>a+(b-a)*rnd();
  const WAY=[...LEGS.flat(),...LEAD];
  /* 箱とコースの間のすきま */
  const room=(c,h)=>{ let m=1e9; for(const p of WAY){ const a=Math.max(0,Math.abs(p.x-c[0])-h[0]),b=Math.max(0,Math.abs(p.y-c[1])-h[1]),d=Math.max(0,Math.abs(p.z-c[2])-h[2]); m=Math.min(m,a*a+b*b+d*d); } return Math.sqrt(m); };
  const free=(c,h,k)=>room(c,h)>(k||6)&&!(Math.abs(c[0])-h[0]<12&&c[2]+h[2]>4&&c[2]-h[2]<48); // スタート地点のまわりも空ける
  let no=0; const box=(c,h,tone,n,see)=>{ const o={k:'block',c,h,r:Math.min(.25,...h.map(v=>v*.5)),tone,no:n||++no}; (see?CV:CB).push(o); return o; }, can=(x,z,r,h,tone)=>CB.push({k:'can',x,z,r,h,c:[x,h/2,z],h3:[r,h/2,r],tone,no:++no}), dome=(x,z,r)=>CB.push({k:'dome',x,z,r,c:[x,r/2,z],h3:[r,r/2,r],tone:'white',no:++no});
  /* 骨組みだけの階：柱と床。コースに近い柱と床は、まだ建っていない */
  const bare=(x,z,w,d,y0,fl,H)=>{ const n=++no,m=++no; for(let i=0;i<fl;i++){ const y=y0+i*H; for(const a of[-1,0,1])for(const b of[-1,0,1]){ if(!a&&!b)continue; const c=[x+a*(w-.6),y+H/2,z+b*(d-.6)],h=[.4,H/2,.4]; if(free(c,h,4))box(c,h,'pipe',n); } const c=[x,y+H,z],h=[w,.35,d]; if(free(c,h,4))box(c,h,'block',m); } };
  const tower=(x,z,w,d,h)=>{ box([x,h/2,z],[w,h/2,d],'ceil'); box([x,h+.5,z],[w+.4,.6,d+.4],'block'); if(rnd()<.6)box([x+rr(-.3,.3)*w,h+2.4,z],[w*.35,1.4,d*.35],'light'); };
  const crane=(x,z,h,t)=>{ const n=++no,m=++no; box([x,h/2,z],[.9,h/2,.9],'pipe',n); const L=26,s=t?1:-1,ax=t>1; const p=(q,y,a,b,c)=>box(ax?[x,y,z+q]:[x+q,y,z],ax?[c,b,a]:[a,b,c],'pipe',m); p(s*L*.36,h+.8,L*.7,.7,.7); box(ax?[x,h-1.4,z-s*7]:[x-s*7,h-1.4,z],[1.5,1.6,1.5],'dark'); box([x+(ax?1.6:0),h-1.2,z+(ax?0:1.6)],[1,1.1,1],'white'); const e=s*L*.8,hh=h*.35; box(ax?[x,h-hh/2,z+e]:[x+e,h-hh/2,z],[.07,hh/2,.07],'dark',0,1); box(ax?[x,h-hh-.8,z+e]:[x+e,h-hh-.8,z],[2.2,.7,1.1],'mid',0,1); };
  const crates=(x,z)=>{ for(let i=0;i<4;i++){ const a=x+rr(-7,7),b=z+rr(-7,7),t=rnd()<.5,h=t?[3,1.25,1.2]:[1.2,1.25,3],c=[a,1.25,b],q=rnd()<.4; if(!free(c,h,3)||CB.some(o=>o.lot===x*999+z&&Math.abs(o.c[0]-a)<6.2&&Math.abs(o.c[2]-b)<6.2))continue; const tn=['pipe','white','mid','block'][rnd()*4|0]; box(c,h,tn).lot=x*999+z; if(q&&free([a,3.8,b],h,3))box([a,3.75,b],h,['white','pipe'][rnd()*2|0]).lot=x*999+z; } };
  /* 高架の貨物線：コースはこの下をくぐり、次に上を越える */
  { const n=++no,q=++no; box([75,7.6,-34],[5,.9,150],'block',n); for(const s of[-1,1])box([75+s*1.6,8.75,-34],[.3,.3,150],'dark',q); for(const z of[-170,-140,-115,-88,-58,-32,-3,30,62,95])box([75,3.4,z],[2.4,3.5,1.1],'block'); for(const z of[-150,-134,48,64])box([75,11.2,z],[2.6,2.1,7.4],z%4?'white':'pipe'); }
  /* 街区ごとに建てる。外側ほど高い */
  const C=COL.cell; for(let i=-3;i<3;i++)for(let j=-6;j<4;j++){ const X=(i+.5)*C,Z=(j+.5)*C, far=Math.max(Math.abs(X)/90,Math.abs(Z+25)/130), big=free([X,30,Z],[12,30,12],7);
    if(Math.abs(X-75)<20){ if(free([95+3,10,Z],[7,10,12],6))tower(98,Z,7,12,rr(12,34)); else crates(97,Z); continue; }
    if(big){ const u=rnd(), h=Math.round(rr(18,34)+far*26); if(u<.3){ const f=Math.round(h*.45/4.5)*4.5; box([X,f/2,Z],[11,f/2,11],'ceil'); bare(X,Z,11,11,f,4,4.5); crane(X+(i<0?14:-14),Z,f+34,i<0?1:0); } else if(u<.75){ tower(X-5,Z-5,6.5,6.5,h); tower(X+6.5,Z+4,5,8,h*rr(.4,.7)); if(rnd()<.6)can(X-6,Z+8,3.6,rr(6,11),'white'); } else if(u<.9){ dome(X,Z,12); } else { for(const a of[-6,6])for(const b of[-6,6])can(X+a,Z+b,4.8,rr(11,17),'white'); } continue; }
    let did=false; for(const a of[-1,1])for(const b of[-1,1]){ const x=X+a*6.5,z=Z+b*6.5,h=rr(9,16)+far*22; if(free([x,h/2,z],[5,h/2,5],6.5)){ did=true; if(rnd()<.7)tower(x,z,5,5,h); else bare(x,z,5,5,0,Math.max(2,Math.round(h/5)),5); } } if(!did||rnd()<.5)crates(X,Z); }
  /* コースの上にかかる、建設中の大屋根と連絡橋 */
  bare(-70,-54,17,15,13.5,3,5.5); for(const [a,b]of[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[0,1],[-1,0],[1,0]]){ const c=[-70+a*16.4,6.75,-54+b*14.4],h=[.55,6.75,.55]; if(free(c,h,2.6))box(c,h,'pipe'); }
  crane(-98,-54,52,1); crane(20,-62,46,3);
  for(const [c,h]of[[[-18,14,-9],[17,1.3,1.8]],[[42,16.5,16],[20,1.3,1.8]],[[36,24,-46],[1.8,1.4,24]]])if(free(c,h,4))box(c,h,'white');
}
const canD=o=>(x,y,z)=>{ const a=Math.hypot(x-o.x,z-o.z)-o.r,b=y-o.h; return Math.min(Math.max(a,b),0)+Math.hypot(Math.max(a,0),Math.max(b,0)); }, domeD=o=>(x,y,z)=>Math.hypot(x-o.x,y,z-o.z)-o.r;
/* 部品が多いので、街区ごとにまとめ、遠いまとまりは囲む箱までの距離で代える */
function lump(L){ const m=new Map(); for(const o of L){ const h=o.h3||o.h, big=Math.max(h[0],h[2])>40, k=big?'b'+o.no:Math.floor(o.c[0]/COL.cell)+','+Math.floor(o.c[2]/COL.cell); if(!m.has(k))m.set(k,[]); m.get(k).push(o); }
  return [...m.values()].map(q=>{ const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; q.forEach(o=>{const h=o.h3||o.h;for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],o.c[i]-h[i]);hi[i]=Math.max(hi[i],o.c[i]+h[i]);}}); const f=q.map(o=>o.k==='can'?canD(o):o.k==='dome'?domeD(o):boxD(o)); return (x,y,z)=>{ const b=Math.hypot(Math.max(0,lo[0]-x,x-hi[0]),Math.max(0,lo[1]-y,y-hi[1]),Math.max(0,lo[2]-z,z-hi[2])); if(b>12)return b; let m=1e9; for(const g of f){const d=g(x,y,z);if(d<m)m=d;} return m; }; }); }
const SHELL=[...Array(COL.n)].map((_,i)=>{ const a=i*2*Math.PI/COL.n; return {a,nx:-Math.sin(a),ny:Math.cos(a),land:![2,3,6,9,10].includes(i)}; }); // 筒の面。land でない所は、外の宇宙が見える窓
{ const base=STAGES.race; STAGES.race={...base,river:false,edge:205,top:160,dist:[...SHELL.map(s=>(x,y,z)=>x*s.nx+(y-COL.r)*s.ny+COL.r),...lump(CB),...base.dist.slice(-RINGS.length)]}; }
function buildColony(mat){ const P=[],N=[],T=[],I=[]; const put=(g,tone,n)=>{ const o=g.index?g.toNonIndexed():g; for(const v of o.attributes.position.array)P.push(v); for(const v of o.attributes.normal.array)N.push(v); for(let i=0;i<o.attributes.position.count;i++){T.push(TONE[tone]);I.push(60+n%160);} };
  const bx=(c,h)=>{ const g=new THREE.BoxGeometry(2*h[0],2*h[1],2*h[2]); g.translate(...c); return g; };
  for(const o of CB.concat(CV)){ let g; if(o.k==='can'){ g=new THREE.CylinderGeometry(o.r,o.r,o.h,32,1); g.translate(o.x,o.h/2,o.z); } else if(o.k==='dome'){ g=new THREE.SphereGeometry(o.r,36,12,0,Math.PI*2,0,Math.PI/2); g.translate(o.x,0,o.z); for(let i=0;i<6;i++){ const b=new THREE.TorusGeometry(o.r,.22,6,40,Math.PI); b.rotateY(i*Math.PI/6); b.translate(o.x,0,o.z); put(b,'mid',o.no+1); } } else g=bx(o.c,o.h); put(g,o.tone,o.no); }
  /* 筒の面と、その上に続く遠くの街 */
  let sd=99; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647, R=COL.r, W=COL.half, Z=COL.len;
  SHELL.forEach((s,i)=>{ const m=new THREE.Matrix4().makeRotationZ(s.a).setPosition(-s.nx*R,R-s.ny*R,0), add=(g,t,n)=>{g.applyMatrix4(m);put(g,t,n);};
    if(s.land){ const g=new THREE.PlaneGeometry(2*W,2*Z,1,1); g.rotateX(-Math.PI/2); add(g,i?'wall':'floor',150+i); for(let k=0;k<(i?46:26);k++){ const near=i===0, x=(rnd()*2-1)*(W-14), z=near?(rnd()<.5?-1:1)*(235+rnd()*150):(rnd()*2-1)*(Z-20), h=8+rnd()*rnd()*(near?60:44), w=6+rnd()*9, d=6+rnd()*9; if((i===1||i===11)&&(i===1?x:-x)<10&&Math.abs(z)<215)continue; add(bx([x,h/2,z],[w,h/2,d]),rnd()<.65?'ceil':'block',k*2+i*7); if(rnd()<.5)add(bx([x,h+3,z],[w*.4,3,d*.4]),'white',k*2+1+i*7); } }
    else for(let z=-Z;z<=Z;z+=80)add(bx([0,0,z],[W,1.5,2.5]),'block',90+i); // 窓の桟
    add(bx([W,1,0],[2.5,2.5,Z]),'white',100+i); });
  for(const s of[-1,1]){ const g=new THREE.CircleGeometry(R/Math.cos(Math.PI/COL.n),COL.n); g.rotateZ(Math.PI/COL.n+Math.PI/2); if(s>0)g.rotateY(Math.PI); g.translate(0,R,s*Z); put(g,'block',30); for(const [r,t]of[[60,9],[170,5],[290,5]]){ const q=new THREE.TorusGeometry(r,t,8,72); q.translate(0,R,s*Z); put(q,r<100?'pipe':'white',31+r); } for(let k=0;k<6;k++){ const b=bx([0,175,0],[5,115,4]); b.rotateZ(k*Math.PI/3); b.translate(0,R,s*Z); put(b,'white',34+k); } }
  const sun=new THREE.CylinderGeometry(7,7,2*Z,20,1,true); sun.rotateX(Math.PI/2); sun.translate(0,R,0); put(sun,'white',29); // 真ん中を通る、光の管
  return solid(P,N,T,I,mat); }
