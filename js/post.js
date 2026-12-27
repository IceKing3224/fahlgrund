// Nachbearbeitung: Umgebungsverdeckung, Lichtstrahlen, Bloom, Farbstimmung
import * as THREE from 'three';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{
  constructor(r){this.r=r;this.q={ao:true,rays:true,msaa:4,scale:1};this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
    this.tri=new THREE.Mesh(g);this.tri.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.tri);
    const M=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:'varying vec2 v;'+f,depthTest:false,depthWrite:false,toneMapped:false});
    const val=o=>{const u={};for(const k in o)u[k]={value:o[k]};return u};
    this.mAO=M(val({tD:null,px:new THREE.Vector2(),nf:new THREE.Vector2(),pr:new THREE.Vector2()}),`uniform sampler2D tD;uniform vec2 px,nf,pr;
      float Z(vec2 u){float d=texture2D(tD,u).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
      vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.)*pr*z,z);}
      void main(){vec3 p=P(v);if(p.z>120.){gl_FragColor=vec4(1.,p.z,0.,1.);return;}
        vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y));
        if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;if(abs(a.z)>.22+.01*p.z||abs(b.z)>.22+.01*p.z){gl_FragColor=vec4(1.,p.z,0.,1.);return;}vec3 n=normalize(cross(b,a));
        float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,o=0.;float R=clamp(.9/p.z,.004,.16);
        for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,t=h+f*15.7;vec3 s=P(v+vec2(cos(t),sin(t)*pr.x/pr.y)*R*f)-p;float l=length(s);o+=max(0.,dot(s,n)/(l+.0001)-.12)*smoothstep(1.3,.2,l);}
        gl_FragColor=vec4(1.-clamp(o/12.*1.7,0.,.75)*smoothstep(55.,14.,p.z),p.z,0.,1.);}`);
    this.mBl=M(val({t:null,px:new THREE.Vector2()}),`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,v).xy;float s=.03,w=.03;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=texture2D(t,v+(vec2(x,y)+.5)*px).xy;float k=exp(-abs(q.y-c.y)*3./max(1.,c.y*.15));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/max(w,.001),c.y,0.,1.);}`);
    this.mRay=M(val({tD:null,sun:new THREE.Vector3(),asp:1}),`uniform sampler2D tD;uniform vec3 sun;uniform float asp;void main(){vec2 d=(sun.xy-v)/28.;vec2 u=v+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));float s=0.,w=1.;for(int i=0;i<28;i++){vec2 q=clamp(u,0.,1.);float g=length((q-sun.xy)*vec2(asp,1.));s+=step(.99999,texture2D(tD,q).x)*w*exp(-g*3.2);w*=.955;u+=d;}gl_FragColor=vec4(vec3(s/18.*sun.z),1.);}`);
    this.mDn=M(val({t:null,px:new THREE.Vector2(),k:0}),`uniform sampler2D t;uniform vec2 px;uniform float k;vec3 S(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(24.));return c;}
      void main(){vec3 c=S(vec2(0.))*4.+S(vec2(-1.))+S(vec2(1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.));c/=8.;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-k)/max(l,.001);}gl_FragColor=vec4(c,1.);}`);
    this.mUp=M(val({t:null,t2:null,px:new THREE.Vector2()}),`uniform sampler2D t,t2;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(t,v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(t2,v).rgb+c/16.*.85,1.);}`);
    this.mOut=M(val({t:null,tAO:null,tB:null,tR:null,rayC:new THREE.Color(),useAO:1,useR:1,time:0,hurt:0,fahl:0,low:0,fade:0,asp:1,px:new THREE.Vector2(),fx:0,expo:1}),`uniform sampler2D t,tAO,tB,tR;uniform vec3 rayC;uniform float useAO,useR,time,hurt,fahl,low,fade,asp,fx,expo;uniform vec2 px;
      vec3 aces(vec3 x){x*=.98;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      vec3 tone(vec3 c){return pow(aces(c),vec3(1./2.2));}
      vec3 col(vec2 u){return texture2D(t,u).rgb;}
      void main(){vec2 u=v;vec2 q=v-.5;if(fahl>.01)u+=vec2(sin(v.y*18.+time*1.1),cos(v.x*15.+time*.9))*.0016*fahl;
        vec3 c=col(u);
        if(fx>.5){ // einfache Kantenglättung ohne MSAA
          vec3 l=vec3(.3,.59,.11);vec3 a=col(u+vec2(-px.x,-px.y)*.6),b=col(u+vec2(px.x,-px.y)*.6),d=col(u+vec2(-px.x,px.y)*.6),e=col(u+px*.6);
          float la=dot(a,l),lb=dot(b,l),ld=dot(d,l),le=dot(e,l),lm=dot(c,l),mx=max(max(la,lb),max(ld,le)),mn=min(min(la,lb),min(ld,le));
          vec2 g=vec2(-(la+lb-ld-le),la+ld-lb-le);g=clamp(g/(min(abs(g.x),abs(g.y))+.02),-4.,4.)*px;
          if(mx-mn>.05*max(lm,.2))c=.5*(col(u+g*.17)+col(u-g*.17));}
        if(useAO>.5)c*=mix(1.,texture2D(tAO,u).x,clamp(1.2-dot(c,vec3(.3))*.35,.35,1.));
        if(useR>.5)c+=rayC*texture2D(tR,u).r;
        c+=texture2D(tB,u).rgb*(.42+.3*fahl);
        c=tone(c*expo);
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,.86-.35*low);                         // leicht entsättigt
        c=mix(c,c*vec3(.90,.99,1.08),(1.-smoothstep(.0,.45,l))*.6); // kühle Schatten
        c=mix(c,c*vec3(1.06,1.,.93),smoothstep(.45,.9,l)*.7);      // warme Lichter
        c=mix(c,c*c*(3.-2.*c),.16);
        float r=length(q*vec2(mix(1.,asp,.35),1.));
        c*=1.-smoothstep(.42,1.1,r)*(.6+.2*fahl);
        c=mix(c,vec3(.32,.015,.01)*(.5+l),smoothstep(.34,.95,r)*hurt*.8);
        c=mix(c,vec3(.55,.68,.66)*(.3+l),fahl*.12);
        float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;
        c+=g*.022;c*=1.-fade;
        gl_FragColor=vec4(c,1.);}`);
    this.fade=0;this.hurt=0;this.fahl=0;this.low=0;this.expo=1}
  resize(w,h){this.w=w;this.h=h;for(const t of this.rts||[])t.dispose();
    const HF=THREE.HalfFloatType,mk=(W,H,o={})=>{const t=new THREE.WebGLRenderTarget(Math.max(1,W|0),Math.max(1,H|0),{type:HF,depthBuffer:false,...o});return t};
    const s=this.q.scale,W=Math.max(2,w*s|0),H=Math.max(2,h*s|0);this.main=mk(W,H,{depthBuffer:true,samples:this.q.msaa});this.main.depthTexture=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);
    this.ao=mk(W/2,H/2);this.ao2=mk(W/2,H/2);this.ray=mk(W/3,H/3);this.dn=[];this.up=[];let a=W/2,b=H/2;for(let i=0;i<6;i++){this.dn.push(mk(a,b));if(i<5)this.up.push(mk(a,b));a/=2;b/=2}
    this.rts=[this.main,this.ao,this.ao2,this.ray,...this.dn,...this.up]}
  pass(m,t){this.tri.material=m;this.r.setRenderTarget(t);this.r.render(this.sc,this.cam)}
  render(scene,cam,atmo,dt){const r=this.r,q=this.q;r.setRenderTarget(this.main);r.render(scene,cam);const D=this.main.depthTexture,au=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
    const ty=Math.tan(cam.fov*Math.PI/360);
    if(q.ao){const u=this.mAO.uniforms;u.tD.value=D;u.px.value.set(1/this.main.width,1/this.main.height);u.nf.value.set(cam.near,cam.far);u.pr.value.set(ty*cam.aspect,ty);this.pass(this.mAO,this.ao);const b=this.mBl.uniforms;b.t.value=this.ao.texture;b.px.value.set(1/this.ao.width,1/this.ao.height);this.pass(this.mBl,this.ao2)}
    let ray=0;if(q.rays&&atmo){const p=cam.position.clone().addScaledVector(atmo.lightDir,500).project(cam),f=atmo.lightDir.dot(cam.getWorldDirection(new THREE.Vector3()));ray=Math.max(0,Math.min(1,(f-.1)*2.2))*(1-atmo.inFahl*.5);
      if(ray>0){const u=this.mRay.uniforms;u.tD.value=D;u.sun.value.set(p.x*.5+.5,p.y*.5+.5,ray);u.asp.value=cam.aspect;this.pass(this.mRay,this.ray)}}
    let src=this.main;for(let i=0;i<6;i++){const u=this.mDn.uniforms;u.t.value=src.texture;u.px.value.set(1/src.width,1/src.height);u.k.value=i?0:.95;this.pass(this.mDn,this.dn[i]);src=this.dn[i]}
    for(let i=4;i>=0;i--){const u=this.mUp.uniforms;u.t.value=src.texture;u.t2.value=this.dn[i].texture;u.px.value.set(1/src.width,1/src.height);this.pass(this.mUp,this.up[i]);src=this.up[i]}
    const u=this.mOut.uniforms;u.t.value=this.main.texture;u.tAO.value=this.ao2.texture;u.tB.value=src.texture;u.tR.value=this.ray.texture;u.useAO.value=q.ao?1:0;u.useR.value=ray>0?1:0;
    if(atmo)u.rayC.value.copy(atmo.sun.color).multiplyScalar(atmo.sun.intensity*.16);
    u.time.value=(u.time.value+dt)%100;u.hurt.value=this.hurt;u.fahl.value=this.fahl;u.low.value=this.low;u.fade.value=this.fade;u.asp.value=cam.aspect;u.px.value.set(1/this.main.width,1/this.main.height);u.fx.value=q.msaa?0:1;u.expo.value=this.expo;
    this.pass(this.mOut,null);r.shadowMap.autoUpdate=au}
}
