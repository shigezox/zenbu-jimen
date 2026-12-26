/* 線画の実時間レンダラー
   1回目：色番号・部品番号・法線を1枚に書く。 2回目：境目を墨線にして、色と影を塗る */
const PAL=[0xff4a1c,0xffffff,0xe4e4e0,0xb4b5b2,0x55585a,0x1d1f21,0xff4a1c,0xff4a1c,0x2a3a44,0x43b0f5,0xffe486,0xffefb6,0xf6c921,0xffd42e,0xffbf1f,0xff4a1c];
const PAL2=[0xff4a1c,0xffffff,0xe4e4e0,0xb4b5b2,0x55585a,0x1d1f21,0xff4a1c,0xff4a1c,0x2a3a44,0xb07f10,0xe9bd3a,0xefcf6a,0xfff6d6,0xffd42e,0xffbf1f,0xff4a1c]; // 模様の色（床と壁の目地、天井の灯り）
class Ink{
  constructor(canvas){
    this.r=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'}); this.r.autoClear=false; this.scene=new THREE.Scene();
    this.G=new THREE.WebGLRenderTarget(4,4,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,stencilBuffer:false,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)});
    const vs=`attribute float tone,part;varying vec3 vn,wn,wp;varying float vt,vi;void main(){vt=tone;vi=part;vn=normalMatrix*normal;wn=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    const out=`vec3 m=normalize(vn);if(!gl_FrontFacing)m=-m;gl_FragColor=vec4((t*16.+lv)/255.,floor(vi+.5)/255.,m.xy*.5+.5);`;
    this.part=new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexShader:vs,fragmentShader:`varying vec3 vn;varying float vt,vi;void main(){float t=floor(vt+.5),lv=0.;if(t>20.){t-=20.;lv=3.;}${out}}`});
    /* 部屋の面：目地・灯り・機体の影・行き先の印を、その場で計算する。影はどの面にも、その面の真上から落ちる */
    this.uw={fc:{value:[V(0,0,0),V(0,0,0),V(0,0,0),V(0,0,0)]},fa:{value:[V(0,1,0),V(0,1,0),V(0,1,0),V(0,1,0)]},bl:{value:[V(0,0,0),V(0,0,0),V(0,0,0)]},tp:{value:V(0,-99,0)},tn:{value:V(0,1,0)},tk:{value:0},mn:{value:V(0,1,0)},cty:{value:0}};
    this.world=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:this.uw,extensions:{derivatives:true},vertexShader:vs,fragmentShader:`varying vec3 vn,wn,wp;varying float vt,vi;uniform vec3 fc[4],fa[4],bl[3],tp,tn,mn;uniform float tk,cty;
      float ln(float x,float s,float w){float d=abs(fract(x/s+.5)-.5)*s,f=max(fwidth(x),.0001);return clamp((w-d)/f+.5,0.,1.)*clamp(1.-f*4.,0.,1.);}
      void main(){ float t=floor(vt+.5),g=0.; vec3 n=normalize(wn),a=abs(n);
        vec2 q=a.y>.7?wp.xz:a.x>.7?wp.zy:wp.xy;
        if(t<11.5) g=max(ln(q.x,3.,.035),ln(q.y,3.,.035)); else if(t<12.5){ vec2 c=abs(fract(q/vec2(6.,4.5))-.5)*vec2(6.,4.5); float d=max(c.x-2.1,c.y-.5),f=fwidth(q.x)+fwidth(q.y); g=clamp(.5-d/max(f,.001),0.,1.); }
        if(cty>.5&&t>9.5&&t<11.5&&a.y>.3){ vec2 r=abs(fract(wp.xz/36.+.5)-.5)*36.; float f=max(fwidth(wp.x),fwidth(wp.z)),e=min(r.x,r.y),o=r.x<r.y?wp.z:wp.x; g*=.34; if(e<5.){ float c=(1.-smoothstep(.12,.12+f,e))*step(.5,fract(o/6.))*step(6.,max(r.x,r.y)),s=1.-smoothstep(.1,.1+f,abs(e-4.6)); g=1.-max(c,s)*clamp(1.4-f*3.,0.,1.); } } // 街の道路
        float sh=0.,far=abs(dot(n,mn))>.7?48.:2.4; for(int i=0;i<4;i++){ float k=dot(n,fa[i]); if(abs(k)<.08)continue; float s=dot(fc[i]-wp,fa[i])/k; if(s<0.||s>far)continue; if(length(wp+n*s-fc[i])<(i==3?.40:.49)) sh=max(sh,s<2.2?3.:s<4.?2.:1.); }
        for(int i=0;i<3;i++){ vec3 d=bl[i]-wp; float s=dot(d,n); if(s<0.||s>far)continue; if(length(d-n*s)<.24) sh=max(sh,s<2.2?3.:s<4.?2.:1.); }
        if(tk>.5&&dot(n,tn)>.5){ float d=distance(wp,tp); if((d>.95&&d<1.13)||d<.16){t=15.;g=0.;} }
        float lv=floor(g*3.+.5)+sh*4.; ${out} }`});
    this.fs=new THREE.Scene(); this.oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1); const col=a=>a.map(c=>{const k=new THREE.Color(c);return V(k.r,k.g,k.b);});
    this.u={g:{value:this.G.texture},z:{value:this.G.depthTexture},px:{value:new THREE.Vector2()},w:{value:new THREE.Vector2(1.5,.95)},hs:{value:7},nf:{value:new THREE.Vector2()},pal:{value:col(PAL)},pa2:{value:col(PAL2)},v2w:{value:new THREE.Matrix3()},fe:{value:new THREE.Vector4(1,1,1,0)},gs:{value:new THREE.Vector2(4,4)},cty:{value:0}};
    this.fs.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:this.u,vertexShader:`varying vec2 u0;void main(){u0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`precision highp float;varying vec2 u0;uniform sampler2D g;uniform highp sampler2D z;uniform vec4 fe;uniform vec2 gs,px,w,nf;uniform float hs,cty;uniform vec3 pal[16],pa2[16];uniform mat3 v2w;
      vec3 N(vec4 s){vec2 q=s.zw*2.-1.;return vec3(q,sqrt(max(0.,1.-dot(q,q))));} float T(vec4 s){return floor(floor(s.x*255.+.5)/16.);} float Q(vec2 p){return nf.x-texture2D(z,p).x*nf.y;}
      bool jt(float i){return i<.5||(i>8.5&&i<9.5);} vec3 pick(float i,float k){vec3 a=vec3(0.),b=vec3(0.);for(int j=0;j<16;j++)if(abs(float(j)-i)<.5){a=pal[j];b=pa2[j];}return mix(a,b,k);}
      void main(){ vec2 u=u0; float ps=1.; if(fe.w>.5){ vec2 c=(u0*2.-1.)*vec2(fe.y,1.); float r=max(length(c),.0001); ps=tan(atan(r/fe.x)/.75)/(r*fe.z); u=(u0*2.-1.)*ps*.5+.5; u=(floor(u*gs)+.5)/gs; } vec4 a=texture2D(g,u); float t=T(a),lv=floor(a.x*255.+.5)-t*16.,sh=floor(lv/4.),pt=lv-sh*4.; vec3 n=N(a); float q0=Q(u); bool rm=t>9.5; vec3 o=pick(t,pt/3.); float line=0.;
        if(jt(t)){ float pn=floor(a.y*255.+.5); if(pn>250.5)o=vec3(.02,.42,1.); else if(pn>249.5)o=vec3(1.); gl_FragColor=vec4(o,1.);return;}
        float c1=0.,c2=0.; for(int i=0;i<4;i++){ float an=float(i)*.7854+.2; vec2 d=vec2(cos(an),sin(an))*px*ps; float q1=Q(u+d*w.x),q2=Q(u-d*w.x); bool air=false;
          for(int s=0;s<2;s++){ vec2 e=s==0?d:-d; vec4 b=texture2D(g,u+e*w.x); float tb=T(b); if(tb<.5){c1+=2.;air=true;continue;} if(jt(tb)){air=true;continue;} if((tb>9.5)!=rm) c1+=1.; vec4 f=texture2D(g,u+e*w.y); float tf=T(f); if(jt(tf))continue; if(abs(f.y-a.y)*255.>.5||dot(N(f),n)<.78) c2+=1.; }
          if(!air&&abs(q1+q2-2.*q0)/q0>(rm?.05:.022)) c1+=2.; }
        line=max(smoothstep(0.,.42,c1/8.),smoothstep(0.,.42,c2/8.)*(rm?.9:1.));
        vec2 p=gl_FragCoord.xy; float h1=mod(p.x+p.y,hs)/hs,h2=mod(p.x-p.y,hs)/hs; vec3 ink=vec3(.075);
        if(rm){ if((t>12.5||cty>.5&&t>11.5)&&t<14.5){ float l=dot(v2w*n,normalize(vec3(-.35,.8,.45))); if(l<.35)o*=cty>.5?vec3(.80,.86,.93):vec3(.97,.88,.72); if(l<-.25)o*=cty>.5?vec3(.86,.90,.95):vec3(.96,.87,.72); }
          if(sh>.5) o=mix(o,o*vec3(.62,.58,.50),sh>2.5?1.:sh>1.5?.62:.34); }
        else { float l=dot(n,normalize(vec3(-.45,.72,.53))),lum=dot(o,vec3(.3,.6,.1)); if(l<.38)o*=.86; if(l<.02)o*=.86; if(l<.20&&h1<.20&&lum>.3)o=mix(o,ink,.5); if(l<-.18&&h2<.20&&lum>.3)o=mix(o,ink,.4); if(l>.93&&lum<.5)o=mix(o,vec3(1.),.28); }
        gl_FragColor=vec4(mix(o,ink,line),1.); }`})));
  }
  /* 広角レンズ。広めに描いてから、端を曲げて縮める。真ん中の大きさは左右120度のときとほぼ同じで、横長の画面で左右約140度。描く側に必要な縦の画角を返す */
  lens(on,A){ const d=Math.hypot(A,1),f=Math.max(A>1?1.366:.85,d/1.54),t=Math.tan(Math.atan(d/f)/.75)/d; this.u.fe.value.set(f,A,t,on?1:0); if(on!==this.wide){ this.wide=on; this.buf(); } return 2*Math.atan(t)*180/Math.PI; }
  /* 描いた絵の上の位置を、レンズで曲げたあとの画面の位置に直す（印や矢印を重ねるため） */
  bend(x,y){ const e=this.u.fe.value; if(!e.w)return [x,y]; const R=Math.hypot(x*e.y,y); if(R<1e-6)return [x,y]; const k=e.x*Math.tan(.75*Math.atan(R*e.z))/R; return [x*k,y*k]; }
  buf(){ const k=this.wide?1.4:1; this.G.setSize(Math.round(this.W*k),Math.round(this.H*k)); this.u.gs.value.set(this.G.width,this.G.height); }
  size(w,h,s){ this.s=s; this.W=Math.round(w*s); this.H=Math.round(h*s); this.r.setPixelRatio(1); this.r.setSize(Math.round(w*s),Math.round(h*s),false); this.buf(); this.u.px.value.set(1/Math.round(w*s),1/Math.round(h*s)); this.u.w.value.set(Math.max(1.2,1.25*s),Math.max(.9,.72*s)); this.u.hs.value=Math.max(5,Math.round(4*s)); }
  draw(cam){ cam.updateMatrixWorld(); const r=this.r,n=cam.near,f=cam.far; this.u.nf.value.set(1/n,1/n-1/f); this.u.v2w.value.setFromMatrix4(cam.matrixWorld); r.setRenderTarget(this.G); r.setClearColor(0,1); r.clear(); r.render(this.scene,cam); r.setRenderTarget(null); r.render(this.fs,this.oc); }
}

/* 河原の色 */
const PAL_K=PAL.slice(), PAL2_K=PAL2.slice(); Object.assign(PAL_K,{0:0xffc98a,10:0xf2e6c8,11:0xb9c75a,12:0x7ccbe6,13:0xe6dfd0,14:0x7fae4a,15:0xff4a1c}); Object.assign(PAL2_K,{0:0xffc98a,10:0xdccca4,11:0xa3b248,12:0xc4ecf7,13:0xe6dfd0,14:0x7fae4a,15:0xff4a1c});
/* コロニーの色。窓の外は宇宙 */
const PAL_C=PAL.slice(), PAL2_C=PAL2.slice(); Object.assign(PAL_C,{0:0x1b3350,10:0xe9e4d8,11:0xdcdcd2,12:0xf6f4ec,13:0xcfd3d1,14:0xf4b51e,15:0xff4a1c}); Object.assign(PAL2_C,{0:0x1b3350,10:0xa9adab,11:0xb7bab4,12:0x58b4bd,13:0xcfd3d1,14:0xf4b51e,15:0xff4a1c});
function setPal(ink,k){ const kw=k!=='room', cty=k==='race'; ink.uw.cty.value=ink.u.cty.value=cty?1:0; const f=a=>a.map(c=>{const o=new THREE.Color(c);return V(o.r,o.g,o.b);}); ink.u.pal.value=f(cty?PAL_C:kw?PAL_K:PAL); ink.u.pa2.value=f(cty?PAL2_C:kw?PAL2_K:PAL2); }
