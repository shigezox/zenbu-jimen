/* 動きの計算（2ボタン版）。描画とは切り離してある。単位は m, 秒
   F = 正回転（上へ押す） / B = 逆回転（下へ押す）
   押したまま面に触れると、その面に張り付く。離すと落ちる。反対のボタンで飛び離れる */
const ENV={ // idle: 何も押さないときのタイヤの踏んばり（G）。遊びやすいように、実際より少し強くしてある
  earth:{name:'地球',g:9.81,G:'1.00',idle:.95}, mars:{name:'火星の都市',g:3.71,G:'0.38',idle:.65}, moon:{name:'月面基地',g:1.62,G:'0.17',idle:.42}};
const RC=1.45, RB=1.0;                       // 角の丸み：機体の中心 / 球
const TUNE={run:15,grip:27,gain:19,turn:38,brake:30, // 走る速さ（素のまま / 押し付け中）と、加速・曲がり・止まる力
  lift:27,airV:21,airA:21,climb:8,dive:22,           // 飛ぶ力
  boost:13,vmax:44};                                  // 噴射1回で増える速さ / 全体の上限
const LEG={v:3.5,a:26};                              // 脚だけのジャンプ：蹴り出しの速さ / 押している間、脚が伸び切るまで足す力
const SHOTS=5;
const Y1=V(0,1,0), cl=(x,a,b)=>Math.min(b,Math.max(a,x)), ez=x=>x*x*(3-2*x), damp=(r,dt)=>1-Math.exp(-r*dt);
const S={acro:false,fpv:false,aq:null,env:'mars',rot:true,suck:false,press:'B',p:V(0,BR,84),v:V(0,0,0),s:V(0,1,0),f:V(0,0,-1),Q:new THREE.Quaternion(),Qe:new THREE.Quaternion(),side:1,on:true,h:0,vh:0,kick:false,launch:null,grace:0,ctl:null,
  q:[0,0,0],qs:[0,0,0],qa:0,fan:[-1,-1,-1],push:0,wind:V(0,1,0),gas:SHOTS,tAir:0,tOn:0,tuck:0,burst:0,burstD:V(0,0,0),roll:[0,1,2].map(()=>new THREE.Quaternion()),bp:null,got:MARKS.map(()=>false),time:0,run:false,ev:[],
  cam:{u:V(0,1,0),f:V(0,0,-1),pitch:.24,dist:7.6,hold:0,pos:V(0,3,90),look:V(0,0,-1),focus:V(0,1,84)}};
const _a=V(0,0,0),_b=V(0,0,0),_n=V(0,0,0);
/* a を b に重ねる最小の回転で v を回す。真逆のときは軸 k で回す */
function carry(v,a,b,k){ const c=a.dot(b); if(c>.99999)return v; const ax=_a.crossVectors(a,b); if(c<-.9995||ax.lengthSq()<1e-9)ax.copy(k); return v.applyAxisAngle(ax.normalize(),Math.acos(cl(c,-1,1))); }
const flat=(v,n)=>v.addScaledVector(n,-v.dot(n));
function frame(up,f,out){ const y=up.clone(), z=flat(f.clone(),y).normalize().negate(), x=y.clone().cross(z); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)); }
const DIR=[0,1,2].map(i=>V(Math.sin(i*120*D2R),0,-Math.cos(i*120*D2R)));
function ballAt(i,q,out){ const d=out.copy(DIR[i]).applyQuaternion(S.Q), u=_b.copy(Y1).applyQuaternion(S.Q).multiplyScalar(S.side); return d.multiplyScalar(HD+LP*Math.cos(q)).addScaledVector(u,LP*Math.sin(q)).add(S.p); }
/* 花びら i の折り角：球がちょうど面に触れる角度を、面に近い側から探す */
function solve(i,lo){ const g=q=>{const b=ballAt(i,q,_n);return gap(b.x,b.y,b.z,RB);}; let a=lo,ga=g(a); if(ga>=0)return lo; let best=lo,bg=ga; for(let k=1;k<=30;k++){ const b=lo+(1.65-lo)*k/30,gb=g(b); if(gb>bg){bg=gb;best=b;} if(gb>=0){ let x=a,y=b; for(let j=0;j<12;j++){const m=(x+y)/2;(g(m)<0)?x=m:y=m;} return y; } a=b; } return best; }
/* 入力（画面の向き）を、面 up に沿った向きに直す */
function screen(I,up){ const c=S.cam, f=carry(c.f.clone(),c.u,up,c.f), r=f.clone().cross(up); return r.multiplyScalar(I.x).addScaledVector(f,I.y); }
function stick(I,up){ if(S.rot||!S.on)return screen(I,up);
  /* 視点が回らない設定：天井では画面どおりの左右に。押しっぱなしの間は、角を越えても進む向きを引き継ぐ */
  const L=Math.min(1,Math.hypot(I.x,I.y)), c=S.cam, k=S.ctl; if(L<.06){S.ctl=null;return V(0,0,0);} const an=Math.atan2(I.x,I.y);
  if(k&&Math.cos(an-k.a)>.88&&c.f.dot(k.f)>.95){ carry(k.d,k.n,up,k.d); k.n.copy(up); flat(k.d,up).normalize(); return k.d.clone().multiplyScalar(L); }
  let d; if(up.y<-.8){ const f=flat(c.f.clone(),up).normalize(), r=c.f.clone().cross(c.u); d=flat(r,up).normalize().multiplyScalar(I.x).addScaledVector(f,I.y); } else d=screen(I,up);
  d.normalize(); S.ctl={a:an,d:d.clone(),n:up.clone(),f:c.f.clone()}; return d.multiplyScalar(L); }
function land(s,btn,I){ S.on=true; S.kick=S.leg=S.bal=false; S.hop=null; S.launch=null; S.ctl=null; S.grace=0; S.s.copy(s); const nb=_b.copy(Y1).applyQuaternion(S.Q); S.side=nb.dot(s)>=0?1:-1; const vn=S.v.dot(s); S.h=Math.max(0,gap(S.p.x,S.p.y,S.p.z,RC)); S.vh=Math.max(-9,Math.min(0,vn)); flat(S.v,s);
  if(btn&&vn<-3){ const d=stick(I,s); if(d.lengthSq()>.04)S.v.addScaledVector(d.normalize(),-vn*.7); } // ぶつかる勢いを、面に沿って走る勢いに変える
  S.press=btn||'B'; S.f.copy(DIR[0]).applyQuaternion(S.Q); flat(S.f,s); if(S.f.lengthSq()<.01)S.f.copy(flat(S.cam.f.clone(),s)); S.f.normalize(); const ex=frame(_b.copy(s).multiplyScalar(S.side).clone(),S.f,new THREE.Quaternion()); S.Qe.copy(S.Q).multiply(ex.invert()); S.tOn=0; S.ev.push(['land',-vn]); }
/* いちばん近い面がレースの輪か。輪には、ZL（逆回転）を押しているときだけ張り付く */
function onRing(){ if(typeof isRace!=='function'||!isRace())return false; const p=S.p; let r=9; RINGS.forEach((o,i)=>{ if(Math.hypot(p.x-o.c.x,p.z-o.c.z)<7)r=Math.min(r,RINGD[i](p.x,p.y,p.z)); }); return r<4&&!ACT.some(f=>f(p.x,p.y,p.z)<r-.05); }
const footing=()=>S.on||(normalAt(S.p,RC,V(0,0,0)).y>.55&&gap(S.p.x,S.p.y,S.p.z,RC)<1.3&&!onRing()); // 脚が床に届く高さか
function leave(){ S.on=false; S.suck=false; S.ctl=null; S.qa=-1.13; S.kick=S.leg=false; S.v.addScaledVector(S.s,S.vh); S.tAir=0; }
/* 噴射。向き d へ一気に加速する。横向きの勢いは少し残す */
function boost(d){ if(S.gas<1){S.ev.push(['empty']);return;} S.gas-=1; const al=S.v.dot(d); S.v.addScaledVector(d,-al).multiplyScalar(.45).addScaledVector(d,Math.min(TUNE.vmax,Math.max(al,0)+TUNE.boost)); S.burst=.3; S.burstD.copy(d); if(!S.on)S.tuck=.3; S.ev.push(['gas']); }
/* I: x,y=進む向き  F,B=押している  FP,BP=押した瞬間  gasP=噴射キー  dash={x,y}=方向の2度押し  up,dn=F,Bの2度押し */
function step(dt,I){ if(STG.edge&&(Math.abs(S.p.x)>STG.edge||Math.abs(S.p.z)>STG.edge||S.p.y>STG.top)){ const g=S.got.slice(),t=S.time; reset(); S.got=g; S.time=t; S.ev.push(['far']); } if(S.real){realStep(dt,I);return;} focusWorld(S.p); S.time+=S.run?dt:0; S.burst=Math.max(0,S.burst-dt); S.tuck=Math.max(0,S.tuck-dt); S.lq=I.legP?.12:Math.max(0,(S.lq||0)-dt); if(S.hop){ const h=S.hop; h.t-=dt; if(h.m&&!I[h.m])h.m=null; if(h.t<=0&&!h.m&&!S.on)S.hop=null; }
  const w=I.dash||(I.gasP?{x:I.x,y:I.y}:null);
  if(w){ const up=S.on?S.s:Y1, d=stick(w,up); if(d.lengthSq()<.04)d.copy(stick({x:0,y:1},up)); if(!S.on&&w.y>=0){ const k=S.cam.pitch-.24; if(Math.abs(k)>.12){ const f=Math.max(w.y,Math.abs(w.x)<.1?1:0); d.addScaledVector(Y1,-Math.tan(cl(k,-1.2,1.2))*f); } } if(S.acro&&!S.on&&S.aq)d.copy(acroLook(S.aq)); boost(d.normalize()); } // 空中では、見ている高さへ飛び出す
  if(I.up){ const wall=S.on&&S.s.y<.55, hi=cast(S.p,Y1,3); if(wall)boost(S.s.clone()); else if(hi>2.2)boost(Y1.clone()); if(S.on&&S.burst>.29){S.v.copy(flat(S.v,S.s));S.kick=true;S.vh=TUNE.boost;} }
  if(I.dn&&!S.on)boost(Y1.clone().negate());
  if(S.on||!S.acro)S.aq=null; if(S.on) ground(dt,I,ENV[S.env]); else if(S.acro) acroAir(dt,I,ENV[S.env]); else air(dt,I,ENV[S.env]);
  for(let i=0;i<3;i++){ S.q[i]=S.on?solve(i,-1.13):solve(i,S.qa); const k=S.qs[i]+(S.q[i]-S.qs[i])*damp(S.on?45:14,dt); S.qs[i]=k; const b=ballAt(i,k,_n); if(gap(b.x,b.y,b.z,RB)<-.012) S.qs[i]=S.q[i]; }
  if(!S.on) for(let i=0;i<3;i++){ const b=ballAt(i,S.qs[i],_n), g=gap(b.x,b.y,b.z,.05); if(g<0){ const n=normalAt(b.clone(),.05,V(0,0,0)); S.p.addScaledVector(n,-g*(g<-.25?1:.6)); const vn=S.v.dot(n); if(vn<0)S.v.addScaledVector(n,-1.05*vn); } } // 空中で花びらの先が当たったら、体ごと押し戻す
  rollBalls(); view(dt,I);
  MARKS.forEach((m,i)=>{ if(!S.got[i]&&m.p.distanceTo(S.p)<2.8){ S.got[i]=true; S.ev.push(['mark']); if(S.got.every(x=>x)){S.run=false;S.ev.push(['all']);} } });
}
function ground(dt,I,E){ S.tOn+=dt; const s=S.s; if(s.y>.8&&!I.F)S.press='B'; // 床では、いつも「正回転＝離れる、逆回転＝押し付ける」に戻す
  const pr=S.press, ot=pr==='F'?'B':'F', held=!!I[pr], flo=s.y>.55&&!onRing(); S.suck=held&&!S.kick;
  /* 脚だけのジャンプ：ファンは回さず、花びらで面を押して離れる。跳ぶ前から押していたボタンは、押し直すまでファンを回さない（面に着けば張り付く） */
  if(S.lq>0&&!S.kick){ S.lq=0; S.kick=S.leg=S.bal=true; S.suck=false; S.launch=null; S.vh=LEG.v; S.hl=Math.max(.92,S.h+.7); S.hop={t:.3,m:held?pr:null}; S.ev.push(['leg']); }
  if(!S.kick&&I[ot]&&(I[ot+'P']||(!held&&S.tOn>.12))){
    if(I.sep){ S.vh=0; leave(); S.qa=.12; S.launch={b:ot,t:.34,d:s.clone()}; S.ev.push(['off']); return; } // 脚は使わず、ファンの力だけで離れる
    S.kick=true; S.vh=3+5*(I.tk===undefined?1:I.tk); S.launch={b:ot,t:.34,d:s.clone()}; S.ev.push(['jump']); }
  if(!held&&!flo&&!S.kick){ S.grace+=dt; if(S.grace>.09){ S.vh=.8; leave(); S.ev.push(['off']); return; } } else S.grace=0;
  const sp0=S.v.length(), d=stick(I,s), has=d.lengthSq()>.0016, base=held?TUNE.grip:TUNE.run, top=S.burst>0?Math.max(sp0,base):Math.max(base,sp0-10*dt), w=d.multiplyScalar(top), gt=flat(_b.set(0,-E.g,0).clone(),s);
  if(held&&has&&!flo)w.addScaledVector(gt,.35); // 登りは少し遅く、下りは少し速い
  if(!(S.burst>0&&!has)){ const dv=w.sub(S.v), id=E.idle*9.81*(I.sep&&!held&&S.h>.15?.05:1); if(sp0<.6){ const a=(held?TUNE.gain*1.4:id)*dt,L=dv.length(); S.v.addScaledVector(dv,L>a?a/L:1); } else { const t=S.v.clone().divideScalar(sp0), al=dv.dot(t), la=dv.addScaledVector(t,-al), L=la.length(), A=(al>0?(held?TUNE.gain:id):(held?(has?TUNE.brake:TUNE.brake*.8):id))*dt, B=(held?TUNE.turn:id*1.25)*dt; S.v.addScaledVector(t,cl(al,-A,A)).addScaledVector(la,L>B?B/L:1); } }
  if(!held)S.v.addScaledVector(gt,dt);
  if(S.kick){ if(S.leg&&I.leg)S.vh+=LEG.a*dt; S.h+=S.vh*dt; if(S.h>(S.leg?S.hl:.92)){ leave(); return; } } else { const k=11, aH=I.sep&&!held?-E.g*Math.max(0,s.y):-k*k*S.h-2*k*S.vh; // モード5：ZLなしでは吸い寄せず、重さで落ちるだけ
    S.vh+=aH*dt; S.h+=S.vh*dt; if(S.h<0){S.h=0;S.vh=Math.max(0,S.vh);} }
  const sp=S.v.length(), old=s.clone(); S.p.addScaledVector(S.v,dt); for(let k=0;k<3;k++){ normalAt(S.p,RC,s); S.p.addScaledVector(s,S.h-gap(S.p.x,S.p.y,S.p.z,RC)); } normalAt(S.p,RC,s);
  carry(S.v,old,s,S.f); flat(S.v,s); if(sp>.001)S.v.setLength(sp); carry(S.f,old,s,S.f); flat(S.f,s).normalize();
  if(sp>.6){ const t=S.v.clone().normalize(); let e=Math.atan2(_b.crossVectors(S.f,t).dot(s),S.f.dot(t)); const T=2*Math.PI/3; e-=Math.round(e/T)*T; S.f.applyAxisAngle(s,e*damp(5*Math.min(1,sp/4),dt)); } // いちばん近い花びらを前へ
  S.Qe.slerp(new THREE.Quaternion(),damp(12,dt)); frame(_b.copy(s).multiplyScalar(S.side).clone(),S.f,S.Q).premultiply(S.Qe);
  S.fan.fill(held&&!S.leg?-S.side:0); S.wind.copy(s); S.push=held&&!S.leg?.7:0; S.gas=Math.min(SHOTS,S.gas+dt/(held?.7:1.6)); }
function air(dt,I,E){ S.tAir+=dt; const G=E.g, a=V(0,0,0), st=stick(I,Y1), has=st.lengthSq()>.04, hv=V(S.v.x,0,S.v.z), hm=S.hop?S.hop.m:null, mF=!!I.F&&hm!=='F', mB=!!I.B&&hm!=='B', F=mF, B=mB, gF=mF||(!!I.F&&!mB), gB=mB||(!!I.B&&!mF); let up=null, on=F||B; const lim=(v,L)=>v.lengthSq()>L*L?v.setLength(L):v;
  if(S.launch){ S.launch.t-=dt; if(S.launch.t<=0||!I[S.launch.b])S.launch=null; }
  if(S.launch){ a.copy(S.launch.d).multiplyScalar(14*(I.tk===undefined?1:I.tk)); a.y+=G*.8; } // 飛び離れた直後は、面から離れる向きへ
  else if(F&&B){ lim(a.copy(S.v).multiplyScalar(-4),TUNE.lift*.8); a.y+=G; } // 両方：その場で止まる
  else if(on){ const T=TUNE; if(has)lim(a.copy(st).multiplyScalar(T.airV*(F?1:.85)).sub(hv).multiplyScalar(2.6),T.airA*(F?1:.7)); else lim(a.copy(hv).multiplyScalar(-.9),6); // 傾けて進む
    const tk=I.tk===undefined?1:I.tk, vt=(F?(has?T.climb*.62:T.climb):-T.dive)*tk; a.y=F?G+cl((vt-S.v.y)*4,-Math.max(G*.5,10*(1-tk)),T.lift-G):cl((vt-S.v.y)*4+G,-T.lift,0); }
  else if(has&&hv.dot(st)<11) a.copy(st).multiplyScalar(4.5);
  if(on){ const h=Math.hypot(a.x,a.z), m=1.9*Math.max(3,Math.abs(a.y)), q=h>m?m/h:1; up=V(a.x*q,a.y,a.z*q); if(up.lengthSq()<.01)up.set(0,F?1:-1,0); up.normalize(); } else if(has) up=V(a.x*.06,1,a.z*.06).normalize();
  // 押している間は、近くの面が吸い寄せる。壁は、そちらへ向かっているときだけ（意図しない張り付きを防ぐ）
  const g0=gap(S.p.x,S.p.y,S.p.z,RC), n0=normalAt(S.p,RC,V(0,0,0)), fl=n0.y>.55, ce=n0.y<-.55, ring=onRing(), btn=I.sep?(gB&&!mF?'B':null):ring?(gB?'B':gF&&I.grip?'F':null):gF&&gB?null:fl?(gB?'B':null):ce?(gF?'F':null):gF?'F':gB?'B':null, wish=!!btn&&!S.launch&&!(S.hop&&(S.hop.t>0||S.v.dot(n0)>0))&&(fl||ce||st.dot(n0)<-.3||S.v.dot(n0)<-3||(!has&&g0<.6));
  if(I.sep&&wish&&g0<2.6&&n0.y<.55&&S.v.dot(n0)<3){ a.y=Math.max(a.y,0)+G; if(ce)up=V(0,1,0); } // 壁と天井では、下へ押す代わりに面へ吸い付く
  if(wish&&g0<2.6) a.addScaledVector(n0,-15*(1-g0/2.6)-2);
  S.push=on?cl(a.length()/TUNE.lift,.35,1):up?.2:0; if(up)S.wind.copy(up).negate();
  S.v.addScaledVector(a,dt); S.v.y-=G*dt; const vm=S.v.length(); if(vm>25)S.v.multiplyScalar(1-(vm-25)*.55*dt/vm*2); if(vm>TUNE.vmax)S.v.setLength(TUNE.vmax); S.p.addScaledVector(S.v,dt);
  // 面が近いときは、面と平行になるように体を向けて、花びらを先に出す
  const g=gap(S.p.x,S.p.y,S.p.z,RC), s=normalAt(S.p,RC,V(0,0,0)), vn=S.v.dot(s), flr=s.y>.55, can=flr&&!ring?(!F||vn<-4):wish; let t=up||Y1.clone(), k=0; if(vn<-.3&&(can||flr&&!ring)){ const tt=g/Math.max(1,-vn); k=ez(cl(1-(tt-.08)/.34,0,1)); } if(can&&S.tAir>.2)k=Math.max(k,ez(cl((1.9-g)/1.2,0,1)));
  const nb=Y1.clone().applyQuaternion(S.Q), sgn=x=>nb.dot(x)>=0?1:-1, tb=t.clone().multiplyScalar(sgn(t)); if(k>0)tb.lerp(s.clone().multiplyScalar(sgn(s)),k); tb.normalize(); S.side=sgn(k>.4?s:t);
  const f=DIR[0].clone().applyQuaternion(S.Q); S.Q.slerp(frame(tb,flat(f.clone(),tb).lengthSq()>.01?f:S.cam.f.clone(),new THREE.Quaternion()),damp(k>.3?16:9,dt)); S.fan.fill(on?sgn(up):0);
  S.qa=k>0?-.62*k+(-.08)*(1-k):S.tuck>0?.55:on?-.10:.12;
  if(can&&g<.7+cl(-vn*.02,0,.5)&&vn<.2&&S.tAir>.13&&!S.launch){ land(s,flr&&!ring?(gB?'B':null):btn,I); return; }
  if(g<0){ S.p.addScaledVector(s,-g); if(vn<0)S.v.addScaledVector(s,-1.2*vn); }
  S.gas=Math.min(SHOTS,S.gas+dt/9);
}
/* アクロ：右スティックは「傾き」ではなく「回る速さ」。離しても傾いたままで、押す力はいつも機体の真上へ出る。
   左スティックは真ん中で重さと釣り合い、下げ切ると力ゼロ。st={x:横回転,y:前後回転,yaw:向き,th:力,level:水平に戻す} */
const ACRO={roll:6.6,pitch:6.0,yaw:3.6,lift:21,tilt:22*D2R,rate:v=>curve(v),d1:.26,d2:.008,lv:9,q:26};
const curve=v=>v*(.35+.65*v*v), _q=new THREE.Quaternion();
/* 機体の重さ。100kg：ファンの力は300kgのときと同じまま、重さを3分の1にする。加速は重力の約6倍になり、回る速さと空気抵抗もリアルFPVに合わせる。
   脚と噴射は、3倍だと跳びすぎ・飛びすぎるので控えめ */
const KG={300:[{...TUNE},{...LEG},{...ACRO}], 100:[{gain:40,turn:60,brake:55,lift:54,airA:42,climb:11,boost:18},{v:4.5,a:40},{roll:11.7,pitch:11.7,yaw:8.8,lift:60,rate:v=>v*(.2+.8*Math.abs(v)),d1:.10,d2:.025,lv:14,q:45}]};
function setKg(k){ S.kg=k; [TUNE,LEG,ACRO].forEach((o,i)=>Object.assign(o,KG[k][i])); } S.kg=300;
function acroLook(q){ return V(0,Math.sin(ACRO.tilt),-Math.cos(ACRO.tilt)).applyQuaternion(q); }
function acroAir(dt,I,E){ S.tAir+=dt; S.launch=null; const c=S.cam, k=I.st||{x:0,y:0,yaw:0,th:0}, G=E.g; if(!S.aq){ S.aq=frame(c.u,c.f,new THREE.Quaternion()); }
  const q=S.aq, spin=(x,y,z,a)=>q.multiply(_q.setFromAxisAngle(_a.set(x,y,z),a)); spin(0,0,1,-ACRO.rate(k.x)*ACRO.roll*dt); spin(1,0,0,-ACRO.rate(k.y)*ACRO.pitch*dt); spin(0,1,0,-ACRO.rate(k.yaw)*ACRO.yaw*dt); q.normalize();
  if(k.level){ const f=V(0,0,-1).applyQuaternion(q); if(Math.hypot(f.x,f.z)<.2)f.copy(c.f); f.y=0; if(f.lengthSq()<.01)f.set(0,0,-1); q.slerp(frame(Y1,f.normalize(),new THREE.Quaternion()),damp(ACRO.lv,dt)); S.v.multiplyScalar(Math.exp(-1.2*dt)); }
  const up=V(0,1,0).applyQuaternion(q), th=S.hop&&S.hop.m?0:k.th; if(th>.05)S.bal=false; const nz=normalAt(S.p,RC,V(0,0,0)), pull=I.sep&&I.grip&&gap(S.p.x,S.p.y,S.p.z,RC)<2.6&&S.v.dot(nz)<3&&up.dot(nz)<.5; const T=S.bal||pull?0:th>=0?G+th*(.35+.65*th)*(ACRO.lift-G):I.sep?G+th*(.35-.65*th)*(ACRO.lift+G):G*(1+th), sp=S.v.length(); S.v.addScaledVector(up,T*dt); S.v.y-=G*dt; S.v.multiplyScalar(Math.exp(-(ACRO.d1+ACRO.d2*sp)*dt)); if(sp>TUNE.vmax)S.v.setLength(TUNE.vmax);
  const g0=gap(S.p.x,S.p.y,S.p.z,RC); const gr=I.grip&&!(S.hop&&(S.hop.t>0||S.v.dot(normalAt(S.p,RC,V(0,0,0)))>0)); if(gr&&g0<2.6)S.v.addScaledVector(normalAt(S.p,RC,V(0,0,0)),-(15*(1-g0/2.6)+2+(pull?G:0))*dt); // ZL：近くの面が吸い寄せる
  S.p.addScaledVector(S.v,dt); S.push=cl(Math.abs(T)/ACRO.lift,0,1); S.wind.copy(up).multiplyScalar(T<0?1:-1); S.side=1; S.Q.slerp(q,damp(ACRO.q,dt)); S.fan.fill(T>.05?1:T<-.05?-1:0); S.qa=S.tuck>0?.55:-.06; // I.sep（モード5）：ZLは力を抜くだけでなく、逆回転で機体の下へ押す
  const g=gap(S.p.x,S.p.y,S.p.z,RC), n=normalAt(S.p,RC,V(0,0,0)), vn=S.v.dot(n), fl=n.y>.55, ring=onRing();
  if(g<(S.lq>0&&fl?1.3:I.sep&&gr?1.6:.7)&&vn<(S.lq>0?1.5:.2)&&S.tAir>.25&&(gr||!ring&&(S.lq>0&&fl||(!I.sep||g<.15)&&fl&&(S.bal||(up.y>.6&&vn>-7&&k.th<.1))))){ c.u.copy(up); c.f.copy(V(0,0,-1).applyQuaternion(q)); flat(c.f,c.u).normalize(); land(n,I.grip?(n.y<-.55&&!ring&&!I.sep?'F':'B'):null,I); return; }
  if(g<0){ S.p.addScaledVector(n,-g); if(vn<0){ S.v.addScaledVector(n,-1.35*vn); if(vn<-3)S.ev.push(['land',-vn]); } }
  S.gas=Math.min(SHOTS,S.gas+dt/5); }
function rollBalls(){ const P=[0,1,2].map(i=>ballAt(i,S.qs[i],V(0,0,0))); if(S.bp) P.forEach((b,i)=>{ if(gap(b.x,b.y,b.z,RB)>.03)return; const d=b.clone().sub(S.bp[i]), n=normalAt(b,RB,V(0,0,0)); flat(d,n); const L=d.length(); if(L<1e-5||L>.8)return; const ax=n.cross(d).normalize(); S.roll[i].premultiply(new THREE.Quaternion().setFromAxisAngle(ax,L/BR)); }); S.bp=P; }
/* 追いかけるカメラ。視点が回る設定では、張り付いた面が「床」に見えるように回る。離れると少し遅れて戻るので、頭の上へ落ちていくように見える */
function view(dt,I){ if(S.aq&&!S.on){ const c=S.cam,f=V(0,0,-1).applyQuaternion(S.aq),u=V(0,1,0).applyQuaternion(S.aq); if(u.y>.1&&Math.hypot(f.x,f.z)>.3){ f.y=0; flat(f,c.u).normalize(); c.f.lerp(f,damp(7,dt)); if(flat(c.f,c.u).lengthSq()<.01)c.f.copy(f); c.f.normalize(); } c.hold=.3; I=Object.assign({},I,{lx:0}); } const c=S.cam, E=ENV[S.env], to=S.rot&&S.on?S.s:Y1, rate=S.on||!S.rot?6.2:S.tAir<.45?0:1.1+1.6*E.g/9.81, ang=Math.acos(cl(c.u.dot(to),-1,1)); if(ang>.0005&&rate>0){ const th=Math.min(ang*damp(rate,dt),4.9*dt), ax=_a.crossVectors(c.u,to).clone(); if(ax.lengthSq()<1e-4)ax.copy(c.f); ax.normalize(); c.u.applyAxisAngle(ax,th).normalize(); c.f.applyAxisAngle(ax,th); } flat(c.f,c.u).normalize();
  c.hold=Math.max(0,c.hold-dt); if(I.lx||I.ly){ c.f.applyAxisAngle(c.u,-I.lx); c.pitch=cl(c.pitch+I.ly,-1.25,1.3); c.hold=I.hold||1.4; }
  const r=c.f.clone().cross(c.u), sp=S.v.length(); if(c.hold<=0&&sp>1){ const k=S.v.dot(r)/sp; if(!I.still)c.f.applyAxisAngle(c.u,-k*1.6*Math.min(1,sp/6)*(I.y<-.5?.25:1)*dt); c.pitch+=(.24-c.pitch)*damp(.7,dt); }
  c.look.copy(c.f).multiplyScalar(Math.cos(c.pitch)).addScaledVector(c.u,-Math.sin(c.pitch)); const out=S.on?S.s.clone():normalAt(S.p,RC,V(0,0,0)), fu=S.on?c.u.clone().multiplyScalar(.6).add(out).normalize():c.u.clone(); // out: 面の外側
  const hi=Math.min(1.15,Math.max(.1,cast(S.p,fu,1.7)-.5)); c.hi=(c.hi===undefined?hi:c.hi)+(hi-(c.hi===undefined?hi:c.hi))*damp(hi<c.hi?30:5,dt); c.fu=c.fu||fu.clone(); c.fu.lerp(fu,damp(16,dt)).normalize(); c.focus=S.p.clone().addScaledVector(c.fu,Math.min(c.hi,hi+.15)*cl((c.d||9)/4.5,.1,1)); { const k=near(c.focus.x,c.focus.y,c.focus.z); if(k<.5)c.focus.addScaledVector(normalAt(c.focus.clone(),.01,V(0,0,0)),.5-k); }
  /* 後ろがふさがっているときは、面の外側へ回り込んで見る */
  const far=c.dist+sp*.05, need=Math.min(far,5.2), bk=c.look.clone().negate(), mix=e=>bk.clone().multiplyScalar(1-e).addScaledVector(out,e).normalize(); let be=0,br=-1; for(const e of[0,.25,.45,.65,.8,.92]){ const q=cast2(c.focus,mix(e),far); if(q>br+.3){br=q;be=e;} if(q>=need)break; }
  c.e=(c.e||0)+(be-(c.e||0))*damp(be>(c.e||0)?20:4,dt); let back=mix(c.e), room=cast2(c.focus,back,far); if(room<2.2&&br>room+.5){ c.e=be; back=mix(be); room=br; }
  const want=Math.min(far,room); c.d=(c.d||want)+(want-(c.d||want))*damp(want<(c.d||want)?18:11,dt); c.d=Math.min(c.d,Math.max(.3,room)); const goal=c.focus.clone().addScaledVector(back,c.d);
  /* 回り込みの途中は、見通しが通る限り、カメラを飛ばさずに滑らせる */
  c.sm=be>0||c.e>.03||room<far-.3?.5:Math.max(0,(c.sm||0)-dt); if(c.sm>0&&c.pf){ const cur=c.pos.clone().add(c.focus).sub(c.pf), mv=goal.clone().sub(cur), L=mv.length(), M=(16+L*5)*dt; if(L>M){ let ok=false; for(const k of[1,1.8,3,5,8]){ const q=cur.clone().addScaledVector(mv,Math.min(1,M*k/L)), o=q.clone().sub(c.focus), l=o.length(); if(l>1.7&&near(q.x,q.y,q.z)>.3&&cast2(c.focus,o.divideScalar(l),l)>l-.12){ goal.copy(q); ok=true; break; } } if(!ok)c.cut=(c.cut||0)+1; } }
  c.pf=(c.pf||V(0,0,0)).copy(c.focus); c.pos.copy(goal); c.d=Math.max(.3,goal.distanceTo(c.focus)); }
function cast2(o,d,max){ let t=0; for(let i=0;i<40&&t<max;i++){ const k=near(o.x+d.x*t,o.y+d.y*t,o.z+d.z*t)-.35; if(k<.02)return Math.max(.3,t); t+=k; } return Math.min(t,max); }
function reset(){ S.p.set(0,BR,STG.z); S.v.set(0,0,0); S.s.set(0,1,0); S.f.set(0,0,-1); S.Q.identity(); S.Qe.identity(); S.side=1; S.on=true; S.press='B'; S.suck=false; S.h=S.vh=0; S.kick=S.leg=S.bal=false; S.hop=null; S.lq=0; S.launch=S.ctl=null; S.grace=0; S.gas=SHOTS; S.qs.fill(0); S.bp=null; S.got.fill(false); S.time=0; S.burst=0; S.cam.u.set(0,1,0); S.cam.f.set(0,0,-1); S.cam.pitch=.24; S.cam.d=0; S.cam.hold=0; S.cam.e=0; S.cam.fu=S.cam.pf=null; if(S.real)realReset(); if(typeof raceReset==='function')raceReset(); }
