// Nachbearbeitung: Umgebungsverdeckung, Lichtstrahlen durch Schattenkarten, zeitliche Kantenglättung mit Hochskalierung, Bloom, Farbstimmung
import * as THREE from 'three';
import {A} from './atmo.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const NOISE='float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const JIT=Array.from({length:16},(_,i)=>[halton(i+1,2)-.5,halton(i+1,3)-.5]);
const V2=()=>new THREE.Vector2(),V3=()=>new THREE.Vector3(),M4=()=>new THREE.Matrix4();
export class Post{
  constructor(r){this.r=r;this.q={ao:true,rays:true,scale:1,steps:14,ssr:true};this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.fr=0;this.reset=true;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
    this.tri=new THREE.Mesh(g);this.tri.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.tri);
    const M=(u,f)=>{const o={};for(const k in u)o[k]={value:u[k]};return new THREE.ShaderMaterial({uniforms:o,vertexShader:VS,fragmentShader:'varying vec2 v;'+NOISE+f,depthTest:false,depthWrite:false,toneMapped:false})};
    this.mAO=M({tD:null,px:V2(),nf:V2(),pr:V2(),fr:0},`uniform sampler2D tD;uniform vec2 px,nf,pr;uniform float fr;
      float Z(vec2 u){float d=textureLod(tD,u,0.).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
      vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.)*pr*z,z);}
      void main(){vec3 p=P(v);if(p.z>120.){gl_FragColor=vec4(1.,p.z,0.,1.);return;}
        vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y));
        if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;if(abs(a.z)>.22+.01*p.z||abs(b.z)>.22+.01*p.z){gl_FragColor=vec4(1.,p.z,0.,1.);return;}vec3 n=normalize(cross(b,a));
        float h=ign(gl_FragCoord.xy+fr*5.588)*6.283,o=0.;float R=clamp(1.0/p.z,.004,.17);
        for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,t=h+f*15.7;vec3 s=P(v+vec2(cos(t),sin(t)*pr.x/pr.y)*R*f)-p;float l=length(s);o+=max(0.,dot(s,n)/(l+.0001)-.10)*smoothstep(1.4,.2,l);}
        gl_FragColor=vec4(1.-clamp(o/12.*1.75,0.,.8)*smoothstep(60.,16.,p.z),p.z,0.,1.);}`);
    this.mBl=M({t:null,px:V2()},`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,v).xy;float s=.03,w=.03;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=texture2D(t,v+(vec2(x,y)+.5)*px).xy;float k=exp(-abs(q.y-c.y)*3./max(1.,c.y*.15));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/max(w,.001),c.y,0.,1.);}`);
    // Sonnenlicht im Dunst: wandert den Sehstrahl entlang und fragt die Schattenkarten
    this.mVol=M({tD:null,nf:V2(),pr:V2(),cR:new THREE.Matrix3(),cam:V3(),sun:V3(),s0:M4(),s1:M4(),m0:null,m1:null,den:.01,bas:18,fr:0,far:100},`precision highp sampler2DShadow;uniform sampler2D tD;uniform sampler2DShadow m0,m1;uniform vec2 nf,pr;uniform mat3 cR;uniform vec3 cam,sun;uniform mat4 s0,s1;uniform float den,fr,far;
      void main(){float d=texture2D(tD,v).x,z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));vec3 r=cR*vec3((v*2.-1.)*pr,-1.);float k=length(r);r/=k;float L=min(z*k,far),n=ign(gl_FragCoord.xy+fr*5.588),s=0.,pt=0.;
        float c=dot(r,sun),ph=.026/pow(max(1.5-1.2*c,.05),1.5)+.012;
        for(int i=0;i<STEPS;i++){float f=(float(i)+n)/float(STEPS),t=L*f*f;vec3 p=cam+r*t;vec3 q=(s0*vec4(p,1.)).xyz;float l=1.;
          if(all(lessThan(abs(q-.5),vec3(.49))))l=textureLod(m0,q,0.);else{q=(s1*vec4(p,1.)).xyz;if(all(lessThan(abs(q-.5),vec3(.495))))l=textureLod(m1,vec3(q.xy,q.z-.0012),0.);}
          s+=l*exp(-max(p.y-18.,-14.)*.028)*L*2.*max(f,.02)/float(STEPS);}
        gl_FragColor=vec4(s*den*ph,z,0.,1.);}`);this.mVol.defines={STEPS:14};
    // Zeitliche Glättung: verrechnet leicht versetzte Bilder zu voller Bildschirmauflösung
    this.mT=M({tC:null,tD:null,tAO:null,tV:null,tH:null,rs:V2(),os:V2(),jit:V2(),nf:V2(),pr:V2(),cR:new THREE.Matrix3(),pM:M4(),pl:V3(),pd:V3(),sunC:new THREE.Color(),on:new THREE.Vector3()},`uniform sampler2D tC,tD,tAO,tV,tH;uniform vec2 rs,os,jit,nf,pr;uniform mat3 cR;uniform mat4 pM;uniform vec3 pl,pd,sunC,on;
      vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 I(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
      vec3 T(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 U(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
      vec3 cub(vec2 u){vec2 p=u*os,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 a=(c-1.)/os,b=(c+w2/w)/os,d=(c+2.)/os;
        vec4 s=vec4(texture2D(tH,b).rgb,1.)*w.x*w.y;s+=vec4(texture2D(tH,vec2(b.x,a.y)).rgb,1.)*w.x*w0.y;s+=vec4(texture2D(tH,vec2(a.x,b.y)).rgb,1.)*w0.x*w.y;s+=vec4(texture2D(tH,vec2(d.x,b.y)).rgb,1.)*w3.x*w.y;s+=vec4(texture2D(tH,vec2(b.x,d.y)).rgb,1.)*w.x*w3.y;return max(s.rgb/s.a,0.);}
      void main(){vec2 q=v*rs;ivec2 ic=ivec2(floor(q-jit)),mx=ivec2(rs)-1;
        float ao=on.x>.5?texture2D(tAO,v).x:1.,vl=on.y>.5?texture2D(tV,v).x:0.;vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.);float W=0.,wm=0.,D=1.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 i=clamp(ic+ivec2(x,y),ivec2(0),mx);vec3 c=min(texelFetch(tC,i,0).rgb,vec3(60.));c*=mix(1.,ao,clamp(1.2-dot(c,vec3(.3))*.35,.35,1.));c+=sunC*vl;c=Y(T(c));
          vec2 d=vec2(i)+.5+jit-q;float w=exp(-2.4*dot(d,d));sum+=c*w;W+=w;wm=max(wm,w);m1+=c;m2+=c*c;D=min(D,texelFetch(tD,i,0).x);}
        sum/=W;m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.));
        float z=nf.x*nf.y/(nf.y-D*(nf.y-nf.x));vec3 rel=cR*vec3((v*2.-1.)*pr*z,-z);
        if(length(rel.xz-pl.xz)<1.0&&rel.y>pl.y+.07&&rel.y<pl.y+2.3)rel-=pd; // die eigene Figur wandert mit
        vec4 p=pM*vec4(rel,1.);vec2 u=p.xy/p.w*.5+.5;float vel=length((u-v)*os);
        float al=mix(.075,.16,clamp(vel/24.,0.,1.))*mix(.4,1.,wm);
        float cn=texture2D(tH,u).a;if(on.z>.5||p.w<=0.||any(greaterThan(abs(u-.5),vec2(.5))))cn=0.;al=max(al,1./(cn+1.));
        vec3 h=Y(T(cub(u)));vec3 e=sd*mix(1.6,1.05,clamp(vel/12.,0.,1.))+.0015;vec3 o=h-m1,k=abs(o/e);float mk=max(k.x,max(k.y,k.z));if(mk>1.){h=m1+o/mk;cn=min(cn,mix(16.,5.,clamp(mk*.3-.3,0.,1.)));}
        gl_FragColor=vec4(U(max(I(mix(h,sum,al)),0.)),min(cn+1.,40.));}`);
    this.mDn=M({t:null,px:V2(),k:0},`uniform sampler2D t;uniform vec2 px;uniform float k;vec3 S(vec2 o){return min(texture2D(t,v+o*px).rgb,vec3(24.));}
      void main(){vec3 c=S(vec2(0.))*4.+S(vec2(-1.))+S(vec2(1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.));c/=8.;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-k)/max(l,.001);}gl_FragColor=vec4(c,1.);}`);
    this.mUp=M({t:null,t2:null,px:V2()},`uniform sampler2D t,t2;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(t,v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(t2,v).rgb+c/16.*.85,1.);}`);
    this.mOut=M({t:null,tB:null,time:0,hurt:0,fahl:0,low:0,fade:0,asp:1,px:V2(),sh:.6,expo:1,cold:0,heat:0},`uniform sampler2D t,tB;uniform float time,hurt,fahl,low,fade,asp,expo,sh,cold,heat;uniform vec2 px;
      vec3 tone(vec3 c){c*=expo*1.75;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;return pow(clamp(c,0.,1.),vec3(1./2.2));}
      void main(){vec2 u=v,q=v-.5;if(fahl>.01||heat>.01)u+=vec2(sin(v.y*18.+time*1.1),cos(v.x*15.+time*.9))*(.0014*fahl+.0007*heat);
        vec3 b=texture2D(tB,u).rgb*(.34+.26*fahl),h=texture2D(t,u).rgb,c=tone(h+b);
        vec3 n=tone(texture2D(t,u+vec2(0.,px.y)).rgb+b),s=tone(texture2D(t,u-vec2(0.,px.y)).rgb+b),e=tone(texture2D(t,u+vec2(px.x,0.)).rgb+b),w=tone(texture2D(t,u-vec2(px.x,0.)).rgb+b);
        vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w)));float g=min(mn.g,1.-mx.g)/max(mx.g,.02);float k=-sqrt(clamp(g,0.,1.))*mix(.125,.2,sh);c=clamp((c+(n+s+e+w)*k)/(1.+4.*k),0.,1.);
        float l=dot(c,vec3(.3,.59,.11));float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
        c=mix(vec3(l),c,1.14-.18*sat-.55*low);
        c=mix(c,c*vec3(.90,1.,1.10)+vec3(0.,.003,.008),(1.-smoothstep(.0,.42,l))*.7);
        c=mix(c,c*vec3(1.05,1.005,.94),smoothstep(.4,.9,l)*.7);
        c=mix(c,c*c*(3.-2.*c),.12);
        c=mix(c,c*vec3(.93,1.,1.08),cold*.7);c=mix(c,c*vec3(1.08,.98,.88),heat*.7);
        float r=length(q*vec2(mix(1.,asp,.35),1.));
        c*=1.-smoothstep(.5,1.2,r)*(.42+.3*fahl);
        c=mix(c,vec3(.42,.015,.01)*(.4+l),smoothstep(.34,.95,r)*hurt*.8);
        c=mix(c,vec3(.55,.70,.67)*(.3+l),fahl*.10);
        c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.009;
        gl_FragColor=vec4(c*(1.-fade),1.);}`);
    this.fade=0;this.hurt=0;this.fahl=0;this.low=0;this.expo=1;this.cold=0;this.heat=0;this.pP=M4();this.pV=M4();this.pC=V3();this.pl=V3();this.plL=V3();this.wM=M4()}
  mk(W,H,o={}){return new THREE.WebGLRenderTarget(Math.max(1,W|0),Math.max(1,H|0),{type:THREE.HalfFloatType,depthBuffer:false,...o})}
  resize(w,h){this.w=w;this.h=h;for(const t of this.outs||[])t.dispose();this.hist=[this.mk(w,h),this.mk(w,h)];this.dn=[];this.up=[];let a=w/2,b=h/2;for(let i=0;i<6;i++){this.dn.push(this.mk(a,b));if(i<5)this.up.push(this.mk(a,b));a/=2;b/=2}
    this.outs=[...this.hist,...this.dn,...this.up];this.reset=true;this.scale(this.q.scale)}
  /** Innere Auflösung wechseln; das fertige Bild behält seine Größe. */
  scale(s){this.q.scale=s;for(const t of this.rts||[]){t.depthTexture?.dispose();t.dispose()}const W=Math.max(8,this.w*s|0),H=Math.max(8,this.h*s|0);this.main=this.mk(W,H,{depthBuffer:true});this.main.depthTexture=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);
    this.ao=this.mk(W/2,H/2);this.ao2=this.mk(W/2,H/2);this.vol=this.mk(W/2,H/2);this.rts=[this.main,this.ao,this.ao2,this.vol]}
  pass(m,t){this.tri.material=m;this.r.setRenderTarget(t);this.r.render(this.sc,this.cam)}
  /** Letztes fertiges Bild und Tiefe, z. B. für Spiegelungen im Wasser. */
  get last(){return{img:this.hist[this.fr&1].texture,z:this.ao.texture,m:this.wM,c:this.pC,on:this.q.ssr&&this.q.ao&&!this.reset&&this.fr>2}}
  render(scene,cam,atmo,dt,me){const r=this.r,q=this.q,w=this.main.width,h=this.main.height,n=++this.fr,j=JIT[n%16],P=cam.projectionMatrix,ty=Math.tan(cam.fov*Math.PI/360);
    A[27]=n%32;P.elements[8]+=2*j[0]/w;P.elements[9]+=2*j[1]/h;cam.projectionMatrixInverse.copy(P).invert();
    r.setRenderTarget(this.main);r.render(scene,cam);P.elements[8]-=2*j[0]/w;P.elements[9]-=2*j[1]/h;cam.projectionMatrixInverse.copy(P).invert();
    const D=this.main.depthTexture,au=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
    if(q.ao){const u=this.mAO.uniforms;u.tD.value=D;u.fr.value=n%32;u.px.value.set(1/w,1/h);u.nf.value.set(cam.near,cam.far);u.pr.value.set(ty*cam.aspect,ty);this.pass(this.mAO,this.ao);const b=this.mBl.uniforms;b.t.value=this.ao.texture;b.px.value.set(1/this.ao.width,1/this.ao.height);this.pass(this.mBl,this.ao2)}
    const s0=atmo?.sun.shadow,s1=atmo?.far.shadow,ray=q.rays&&s0?.map&&s1?.map&&atmo.sun.intensity>.02;
    if(ray){const u=this.mVol.uniforms;if(this.mVol.defines.STEPS!==q.steps){this.mVol.defines.STEPS=q.steps;this.mVol.needsUpdate=true}u.tD.value=D;u.fr.value=n%32;u.nf.value.set(cam.near,cam.far);u.pr.value.set(ty*cam.aspect,ty);u.cR.value.setFromMatrix4(cam.matrixWorld);u.cam.value.copy(cam.position);u.sun.value.copy(atmo.lightDir);u.s0.value.copy(s0.matrix);u.s1.value.copy(s1.matrix);u.m0.value=s0.map.depthTexture;u.m1.value=s1.map.depthTexture;u.den.value=A[7]*1.6;this.pass(this.mVol,this.vol)}
    {const u=this.mT.uniforms,o=this.hist[n&1];u.tC.value=this.main.texture;u.tD.value=D;u.tAO.value=this.ao2.texture;u.tV.value=this.vol.texture;u.tH.value=this.hist[n-1&1].texture;u.rs.value.set(w,h);u.os.value.set(this.w,this.h);u.jit.value.set(...j);u.nf.value.set(cam.near,cam.far);u.pr.value.set(ty*cam.aspect,ty);u.cR.value.setFromMatrix4(cam.matrixWorld);
      if(cam.position.distanceTo(this.pC)>9)this.reset=true;const d=cam.position.clone().sub(this.pC);u.pM.value.copy(this.pP).multiply(this.pV).multiply(M4().makeTranslation(d.x,d.y,d.z));
      const p=me||this.pl;u.pl.value.copy(p).sub(cam.position);u.pd.value.copy(p).sub(this.plL);if(u.pd.value.length()>2)u.pd.value.set(0,0,0);this.plL.copy(p);
      if(atmo)u.sunC.value.copy(atmo.sun.color).multiplyScalar(atmo.sun.intensity);u.on.value.set(q.ao?1:0,ray?1:0,this.reset?1:0);this.reset=false;this.pass(this.mT,o);
      this.pP.copy(P);this.pV.copy(cam.matrixWorldInverse).setPosition(0,0,0);this.pC.copy(cam.position);this.wM.copy(this.pP).multiply(this.pV)}
    const H=this.hist[n&1];let src=H;for(let i=0;i<6;i++){const u=this.mDn.uniforms;u.t.value=src.texture;u.px.value.set(1/src.width,1/src.height);u.k.value=i?0:1.05;this.pass(this.mDn,this.dn[i]);src=this.dn[i]}
    for(let i=4;i>=0;i--){const u=this.mUp.uniforms;u.t.value=src.texture;u.t2.value=this.dn[i].texture;u.px.value.set(1/src.width,1/src.height);this.pass(this.mUp,this.up[i]);src=this.up[i]}
    const u=this.mOut.uniforms;u.t.value=H.texture;u.tB.value=src.texture;u.time.value=(u.time.value+dt)%100;for(const k of['hurt','fahl','low','fade','expo','cold','heat'])u[k].value=this[k];u.asp.value=cam.aspect;u.px.value.set(1/this.w,1/this.h);u.sh.value=q.scale<.99?.75:.45;
    this.pass(this.mOut,null);r.shadowMap.autoUpdate=au}
}
