/* リアルFPV。タイヤも噴射もない、本物と同じ大きさの5インチ機（対角22cm）。単位は m, 秒
   右スティックと左右の向きは「回る速さ」。離しても傾いたまま。押す力は機体の真上へだけ出る
   左スティックの上下は力。下げ切ると0、真ん中で重さと釣り合い、上げ切ると重さの約6倍 */
const REAL={r:.06,mid:70*D2R,max:670*D2R,tmax:60,d1:.10,d2:.025,crash:5.5,ang:55*D2R};
Object.assign(S,{real:false,rq:new THREE.Quaternion(),rw:V(0,0,0),rt:0,rh:0,down:false,tilt:25,rest:false});
function realReset(){ S.p.set(0,REAL.r,STG.z); S.v.set(0,0,0); S.rq.identity(); S.rw.set(0,0,0); S.rt=0; S.rh=0; S.down=false; S.wet=false; S.on=false; S.suck=false; S.aq=S.rq; S.cam.u.set(0,1,0); S.cam.f.set(0,0,-1); }
const SOFT={mid:55*D2R,max:400*D2R}; const rate=v=>{ const q=S.soft?SOFT:REAL; return v*q.mid+v*Math.abs(v)*(q.max-q.mid); }; // 中心は細かく、端は速く（1秒に670度）
const rgap=()=>gap(S.p.x,S.p.y,S.p.z,.02)+BR-REAL.r;
function realStep(dt,I){ focusWorld(S.p); S.time+=S.run?dt:0; S.tAir+=dt; S.on=false; S.suck=false; S.burst=0; S.aq=S.rq; const k=I.st||{x:0,y:0,yaw:0,th:0}, G=ENV[S.env].g, q=S.rq;
  if(S.down&&I.fix&&(S.wet||isRace()||isDrill()))respawn(); else if(S.down&&I.fix){ const f=V(0,0,-1).applyQuaternion(q); f.y=0; if(f.lengthSq()<.01)f.copy(S.cam.f); q.copy(frame(Y1,f.normalize(),new THREE.Quaternion())); S.v.set(0,0,0); S.rw.set(0,0,0); S.down=false; }
  const T=S.down?0:k.th>=0?G+k.th*(.35+.65*k.th)*(REAL.tmax-G):G*(1+k.th); S.rt+=(T-S.rt)*damp(30,dt); // プロペラの回転が追いつくまでの、わずかな遅れ
  if(S.down){ S.rw.multiplyScalar(Math.exp(-(S.rest?6:.4)*dt)); }
  else if(S.rest&&T<=G*1.02){ S.rw.set(0,0,0); }
  else if(S.acro){ S.rw.lerp(_b.set(-rate(k.y),-rate(k.yaw)*.75,-rate(k.x)),damp(35,dt)); }
  else S.rw.set(0,0,0);
  const w=S.rw.length(); if(w>1e-5)q.multiply(_q.setFromAxisAngle(_a.copy(S.rw).divideScalar(w),w*dt)).normalize();
  const f=V(0,0,-1).applyQuaternion(q); if(S.acro||S.down){ if(Math.hypot(f.x,f.z)>.2)S.rh=Math.atan2(-f.x,-f.z); }
  else if(!(S.rest&&T<=G*1.02)){ S.rh-=rate(k.yaw)*.4*dt; q.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-k.y*REAL.ang,S.rh,-k.x*REAL.ang,'YXZ')),damp(14,dt)); } // アングル：倒した分だけ傾き、離すと水平
  const up=V(0,1,0).applyQuaternion(q), sp=S.v.length(); S.v.addScaledVector(up,S.rt*dt); S.v.y-=G*dt; S.v.multiplyScalar(Math.exp(-(REAL.d1+REAL.d2*sp)*dt)); S.p.addScaledVector(S.v,dt); S.push=S.rt/REAL.tmax;
  const g=rgap(); S.rest=false; if(g<.012){ const n=normalAt(S.p,.02,V(0,0,0)), vn=S.v.dot(n); if(g<0)S.p.addScaledVector(n,-g);
    if(vn<0){ S.v.addScaledVector(n,-(vn<-1?1.35:1)*vn); if(vn<-REAL.crash&&!S.down){ S.down=true; S.rw.set(n.z*9+S.v.z,S.v.x*.5,-n.x*9-S.v.x).clampLength(4,16); S.ev.push(['crash',-vn]); } else if(vn<-1.2)S.ev.push(['land',-vn]); }
    if(STG.river&&S.p.y<.12&&S.p.z<RIVER.z1&&S.p.z>RIVER.z0){ if(!S.wet)S.ev.push(['wet']); S.down=S.wet=true; S.v.multiplyScalar(.2); } // 川に落ちた
    if(n.y>.6){ S.rest=true; const t=flat(S.v.clone(),n); S.v.addScaledVector(t,-damp(S.down?3:T<=G*1.02?5:.4,dt)); if(!S.down&&T<=G*1.02)q.slerp(frame(n,Math.abs(f.dot(n))<.95?f:S.cam.f.clone(),new THREE.Quaternion()),damp(12,dt)); } }
  const c=S.cam, h=V(-Math.sin(S.rh),0,-Math.cos(S.rh)); c.u.copy(Y1); c.f.lerp(h,damp(6,dt)); if(c.f.lengthSq()<.01)c.f.copy(h); flat(c.f,Y1).normalize(); c.look.copy(c.f); c.focus=S.p.clone(); const back=c.f.clone().multiplyScalar(-1.5).add(V(0,.45,0)), L=back.length(); back.divideScalar(L); c.d=Math.max(.3,Math.min(L,cast(S.p,back,L+.1)-.1)); c.pos.copy(S.p).addScaledVector(back,c.d);
  MARKS.forEach((m,i)=>{ if(!S.got[i]&&m.p.distanceTo(S.p)<2.8){ S.got[i]=true; S.ev.push(['mark']); if(S.got.every(x=>x)){S.run=false;S.ev.push(['all']);} } }); }
/* 機体の形。モーターの間隔は対角22cm、プロペラは直径12.7cm */
function buildQuad(mat){ const root=new THREE.Group(), g=new THREE.Group(), a=.078, props=[]; const add=(m,...p)=>g.add(at(m,...p));
  for(const s of[-1,1])add(M(box(.022,.005,.232),'dark'),0,-.012,0,0,s*Math.PI/4); add(M(box(.044,.004,.115),'dark'),0,-.007,0); add(M(box(.040,.003,.120),'black'),0,.022,0); for(const x of[-.016,.016])for(const z of[-.048,.048])add(M(cyl(.003,.003,.028,10),'acc'),x,.007,z);
  add(M(box(.032,.010,.034),'mid'),0,.003,.006); add(M(box(.036,.030,.076),'light'),0,.039,.008); add(M(box(.038,.0315,.016),'acc'),0,.039,.008); add(M(box(.022,.022,.018),'white'),0,.008,-.056,25*D2R); add(M(cyl(.008,.009,.012,20),'black'),0,.012,-.069,Math.PI/2+25*D2R); add(M(cyl(.002,.002,.060,8),'black'),0,.040,.070,-.5); add(M(cyl(.008,.008,.012,16),'acc'),0,.066,.056,-.5);
  for(const x of[-1,1])for(const z of[-1,1]){ add(M(cyl(.0145,.0145,.016,24),'mid'),x*a,.001,z*a); add(M(cyl(.013,.0145,.006,24),'acc'),x*a,.012,z*a); add(M(cyl(.004,.004,.030,10),'dark'),x*a,-.022,z*a); }
  root.add(bake(g,mat,[])); const prop=t=>{ const pg=new THREE.Group(); for(let i=0;i<3;i++){ const b=M(box(.054,.0016,.013),t); b.geometry.translate(.036,0,0); b.rotation.set(.25,i*2*Math.PI/3,0,'YXZ'); pg.add(b); } pg.add(M(cyl(.005,.005,.008,14),'acc')); return bake(pg,mat,[]).geometry; }, pF=prop('white'), pR=prop('acc'); // 前が白、後ろが赤。どっちを向いているか分かるように
  for(const x of[-1,1])for(const z of[-1,1]){ const m=new THREE.Mesh(z<0?pF:pR,mat); m.frustumCulled=false; m.position.set(x*a,.019,z*a); m.userData.s=x*z; root.add(m); props.push(m); } return {root,props}; }
