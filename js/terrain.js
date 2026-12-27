// Gelände: Höhenfeld, Oberflächenmaterial, See, Gras
import * as THREE from 'three';
import {clamp,lerp,smooth,fbm2,ridge2,noise2,tex,patch,V,rng} from './core.js';
import {A,GLSL} from './atmo.js';
export const SIZE=1280,N=641,CELL=SIZE/(N-1),WATER=16.2,FAHL=8.5,LAVA=13;
export const LAKE={x:-100,z:95},SPAWN={x:20,z:64};
// Orte mit eingeebnetem Boden: x, z, Radius, Höhe (null = natürliche Höhe)
export const PLACES={chapel:{x:20,z:46,r:19,name:'Kapelle der letzten Glut'},tower:{x:92,z:-28,r:12,name:'Aschenwacht'},stones:{x:-22,z:122,r:14,name:'Schweigender Kreis'},camp:{x:-48,z:14,r:11,name:'Verlassenes Lager'},tree:{x:8,z:-152,r:20,name:'Die Tote Esche'},graves:{x:132,z:88,r:15,name:'Gräberfeld'},
 wurzel:{x:-128,z:-28,r:11,name:'Wurzelschlund'},morrweiler:{x:-392,z:74,r:15,name:'Morrweiler',y:17.6},tempel:{x:-508,z:22,r:17,name:'Versunkener Tempel',y:17.5},
 firnlager:{x:24,z:-398,r:13,name:'Erfrorenes Lager'},eisschlund:{x:-66,z:-548,r:14,name:'Eisschlund'},aschendorf:{x:392,z:46,r:14,name:'Verbranntes Dorf'},schmiede:{x:512,z:-58,r:17,name:'Glutschmiede'}};
/** Die äußeren Lande: Mitte, Halbmesser und der Pass, der durch das Gebirge dorthin führt. */
export const LANDS={moor:{x:-455,z:40,r:152,name:'Das Faulmoor',sub:'Der Boden trägt nicht überall.',pass:[[-188,34],[-250,26],[-318,42]]},frost:{x:0,z:-460,r:152,name:'Der Frostkamm',sub:'Ohne warme Kleidung hältst du hier nicht lange durch.',pass:[[10,-190],[-6,-255],[4,-325]]},glut:{x:455,z:20,r:152,name:'Die Glutöde',sub:'Die Hitze zehrt an dir.',pass:[[192,14],[258,-8],[322,18]]}};
const LK=Object.keys(LANDS),TARN={x:-46,z:-478,r:34},CONE={x:540,z:62};
const PATHS=[[[20,30],[8,8],[-18,6],[-48,14]],[[20,30],[44,6],[70,-12],[92,-28]],[[-48,14],[-52,-30],[-20,-70],[-2,-110],[8,-152]],[[34,60],[80,76],[132,88]],[[8,62],[-8,90],[-22,122]],[[-48,14],[-60,40]]];
function pathDist(x,z){let m=1e9;for(const p of PATHS)for(let i=1;i<p.length;i++){const[ax,az]=p[i-1],[bx,bz]=p[i],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));m=Math.min(m,Math.hypot(x-ax-dx*t,z-az-dz*t))}return m}
function rawH(x,z){
  let h=21+(fbm2(x*.0085+3,z*.0085+9,4)-.5)*30+(ridge2(x*.012+40,z*.012,4)-.4)*9+(fbm2(x*.05,z*.05,3)-.5)*3;
  const vc=-150+38*Math.sin(x*.011+.6),vd=Math.abs(z-vc)+(fbm2(x*.02+80,z*.02,3)-.5)*50;
  h=lerp(h,2.5+fbm2(x*.03,z*.03+50,4)*7,smooth(108,34,vd));
  const ld=Math.hypot(x-LAKE.x,(z-LAKE.z)*1.15)+(fbm2(x*.03+11,z*.03,3)-.5)*34;
  h=lerp(h,Math.max(h,18.4),smooth(105,82,ld));h=lerp(h,18.2,smooth(92,68,ld)*.85);h=lerp(h,8,smooth(70,18,ld));
  const r=Math.max(Math.hypot(x,z)*.86,Math.abs(x),Math.abs(z));
  const m=smooth(212,318,r+(fbm2(x*.015,z*.015+70,3)-.5)*46);h+=m*(26+ridge2(x*.013+5,z*.013+8,6)*105);
  return h}
function lineD(p,x,z){let m=1e9,t=0;for(let i=1;i<p.length;i++){const[ax,az]=p[i-1],[bx,bz]=p[i],dx=bx-ax,dz=bz-az,q=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)),d=Math.hypot(x-ax-dx*q,z-az-dz*q);if(d<m){m=d;t=(i-1+q)/(p.length-1)}}return[m,t]}
const LH={moor:(x,z)=>Math.max(15.35,16.75+(fbm2(x*.021,z*.021+30,3)-.5)*7+(fbm2(x*.09,z*.09,2)-.5)*1.6),
 frost:(x,z)=>lerp(45+(fbm2(x*.011+7,z*.011,3)-.5)*40+(ridge2(x*.018,z*.018+9,4)-.4)*12+(fbm2(x*.05,z*.05,2)-.5)*2.4,40,smooth(TARN.r+26,TARN.r+4,Math.hypot(x-TARN.x,z-TARN.z))),
 glut:(x,z)=>{let h=24+(fbm2(x*.013+50,z*.013,3)-.5)*30+(ridge2(x*.02+3,z*.02,4)-.4)*10;const c=Math.abs(noise2(x*.0145+9.3,z*.0145+4.1)-.5)+(fbm2(x*.05,z*.05,2)-.5)*.05;h=lerp(h,10.4,smooth(.075,.028,c));const d=Math.hypot(x-CONE.x,z-CONE.z)*(1+(noise2(x*.05,z*.05)-.5)*.25);return h+smooth(92,14,d)*62*(d<14?1:1)-smooth(20,8,d)*24}};
/** Anteil der drei äußeren Lande an einem Ort. */
function landW(x,z){const o=[0,0,0];LK.forEach((k,i)=>{const L=LANDS[k];if(Math.abs(x-L.x)>240||Math.abs(z-L.z)>240)return;o[i]=smooth(L.r+34,L.r-24,Math.hypot(x-L.x,z-L.z)+(fbm2(x*.013+i*31,z*.013,3)-.5)*80)});return o}
export class Terrain{
  constructor(){this.H=new Float32Array(N*N);this.M=new Uint8Array(N*N*4);this.B=new Uint8Array(N*N*4);
    for(const k in PLACES){const p=PLACES[k];p.y??=k==='chapel'?25:k==='tree'?4.2:this.rawAll(p.x,p.z)+(k==='tower'?3:0)}
    const pd=new Float32Array(N*N);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*CELL-SIZE/2,z=j*CELL-SIZE/2;let h=this.rawAll(x,z,j*N+i);const d=pathDist(x,z)+(noise2(x*.2,z*.2)-.5)*2.4;pd[j*N+i]=d;
      for(const k in PLACES){const p=PLACES[k],q=Math.hypot(x-p.x,z-p.z);h=lerp(h,p.y+(noise2(x*.15,z*.15)-.5)*.5,smooth(p.r*2.3,p.r,q))}
      this.H[j*N+i]=h}
    // Wege glätten
    const S=this.H.slice();for(let j=3;j<N-3;j++)for(let i=3;i<N-3;i++){const w=smooth(7,2,pd[j*N+i]);if(w>0){let s=0;for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)s+=S[(j+a)*N+i+b];this.H[j*N+i]=lerp(S[j*N+i],s/49-.12,w)}}
    const pos=new Float32Array(N*N*3),nor=new Float32Array(N*N*3),n=V();
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=j*N+i,x=i*CELL-SIZE/2,z=j*CELL-SIZE/2,h=this.H[o];pos[o*3]=x;pos[o*3+1]=h;pos[o*3+2]=z;
      this.normal(x,z,n);nor[o*3]=n.x;nor[o*3+1]=n.y;nor[o*3+2]=n.z;
      const f=fbm2(x*.016+20,z*.016+60,4),slope=1-n.y;let forest=smooth(.44,.58,f)*(1-smooth(.16,.3,slope));
      const path=smooth(3.2,1.1,pd[o]);let place=0;for(const k in PLACES){const p=PLACES[k];place=Math.max(place,smooth(p.r*1.05,p.r*.5,Math.hypot(x-p.x,z-p.z))*(k==='tree'?.4:.62))}
      const shore=smooth(WATER+1.5,WATER+.2,h)*smooth(105,85,Math.hypot(x-LAKE.x,z-LAKE.z));const valley=smooth(12,6,h)*(shore>0?0:1)*(this.B[o*4+2]>60?0:1);
      const dirt=Math.max(path,place*.9,shore,valley*.35);const grass=(1-forest*.75)*(1-Math.min(1,dirt*1.15))*(1-smooth(.18,.34,slope))*(1-smooth(48,75,h));const bm=this.B[o*4]/255,bf=this.B[o*4+1]/255,bg=this.B[o*4+2]/255,bw=Math.max(bm,bf,bg);
      let G=grass,Fo=forest,wt=Math.max(shore,valley*.6);if(bw>.01){const dry=smooth(WATER-.1,WATER+.9,h),ice=smooth(TARN.r+6,TARN.r-2,Math.hypot(x-TARN.x,z-TARN.z)+(noise2(x*.15,z*.15)-.5)*8),hot=smooth(15.5,11.5,h)*.9+smooth(.62,.8,fbm2(x*.03,z*.03+5,3))*.7+smooth(24,14,Math.hypot(x-CONE.x,z-CONE.z))*1.2;G=lerp(grass,bm*dry*(.95-.5*forest)*(1-dirt)+bf*.10*(1-ice)*(1-smooth(.1,.2,slope)),bw);wt=lerp(wt,bm*(.35+.65*(1-dry))+bf*ice+bg*hot,bw)}
      this.M[o*4]=clamp(G)*255;this.M[o*4+1]=clamp(Fo)*255;this.M[o*4+2]=clamp(dirt)*255;this.M[o*4+3]=clamp(wt)*255}
    this.group=new THREE.Group();this.mat=this.material();
    const C=16,Q=(N-1)/C;for(let cj=0;cj<C;cj++)for(let ci=0;ci<C;ci++){const g=new THREE.BufferGeometry(),w=Q+1,P=new Float32Array(w*w*3),O=new Float32Array(w*w*3),K=new Uint8Array(w*w*4),L=new Uint8Array(w*w*4),I=[];
      for(let b=0;b<w;b++)for(let a=0;a<w;a++){const s=(cj*Q+b)*N+ci*Q+a,d=b*w+a;for(let k=0;k<3;k++){P[d*3+k]=pos[s*3+k];O[d*3+k]=nor[s*3+k]}for(let k=0;k<4;k++)K[d*4+k]=this.M[s*4+k],L[d*4+k]=this.B[s*4+k];if(a<Q&&b<Q)I.push(d,d+w,d+1,d+1,d+w,d+w+1)}
      g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(O,3));g.setAttribute('mask',new THREE.BufferAttribute(K,4,true));g.setAttribute('land',new THREE.BufferAttribute(L,4,true));g.setIndex(I);
      const m=new THREE.Mesh(g,this.mat);m.receiveShadow=true;m.matrixAutoUpdate=false;this.group.add(m)}
    this.hTex=new THREE.DataTexture(this.H,N,N,THREE.RedFormat,THREE.FloatType);this.hTex.needsUpdate=true;
    this.gTex=new THREE.DataTexture(new Uint8Array(SIZE*SIZE),SIZE,SIZE,THREE.RedFormat);this.gTex.needsUpdate=true;this.mTex=new THREE.DataTexture(this.M,N,N,THREE.RGBAFormat);this.mTex.magFilter=this.mTex.minFilter=THREE.LinearFilter;this.mTex.needsUpdate=true;this.bTex=new THREE.DataTexture(this.B,N,N,THREE.RGBAFormat);this.bTex.magFilter=this.bTex.minFilter=THREE.LinearFilter;this.bTex.needsUpdate=true;
    this.water();this.backdrop()}
  /** Höhe aus Grundland, Pässen und äußeren Landen; merkt sich nebenbei deren Anteile. */
  rawAll(x,z,o){const w=landW(x,z),w0=[...w];let h=w[0]>=1||w[1]>=1||w[2]>=1?0:rawH(x,z);
    LK.forEach((k,i)=>{const P=LANDS[k].pass;if(Math.abs(x-P[1][0])<120&&Math.abs(z-P[1][1])<120){const[d,t]=lineD(P,x,z),a=this.pa??={},q=a[k]??=[rawH(...P[0]),LH[k](...P[2])];h=lerp(h,lerp(q[0],q[1],smooth(0,1,t))+(noise2(x*.12,z*.12)-.5)*1.2,smooth(30,9,d+(fbm2(x*.04,z*.04+i*9,3)-.5)*16));if(t>.45)w[i]=Math.max(w[i],smooth(.45,.95,t)*smooth(60,20,d))}});
    LK.forEach((k,i)=>{if(w0[i]>0)h=lerp(h,LH[k](x,z),w0[i])});
    const e=smooth(596,634,Math.max(Math.abs(x),Math.abs(z)));h+=e*40;
    if(o!==undefined)for(let i=0;i<3;i++)this.B[o*4+i]=w[i]*255;return h}
  /** Land an einem Ort: wald, moor, frost oder glut. */
  bio(x,z){if(x>SIZE)return'wald';const o=this.at(x,z)*4,B=this.B;return B[o]>127?'moor':B[o+1]>127?'frost':B[o+2]>127?'glut':'wald'}
  land(x,z,i){return x>SIZE?0:this.B[this.at(x,z)*4+i]/255}
  at(x,z){return clamp(Math.round((z+SIZE/2)/CELL),0,N-1)*N+clamp(Math.round((x+SIZE/2)/CELL),0,N-1)}
  h(x,z){if(x>SIZE)return this.zones?.at(x)?.h(x,z)??60;const u=clamp((x+SIZE/2)/CELL,0,N-1.001),v=clamp((z+SIZE/2)/CELL,0,N-1.001),i=u|0,j=v|0,f=u-i,g=v-j,o=j*N+i,H=this.H;
    // gleiche Dreiecksteilung wie im Netz
    return f+g<1?H[o]+(H[o+1]-H[o])*f+(H[o+N]-H[o])*g:H[o+N+1]+(H[o+N]-H[o+N+1])*(1-f)+(H[o+1]-H[o+N+1])*(1-g)}
  normal(x,z,out=V()){if(x>SIZE){const e=.4;return out.set(this.h(x-e,z)-this.h(x+e,z),2*e,this.h(x,z-e)-this.h(x,z+e)).normalize()}const e=CELL,H=(a,b)=>this.H[clamp(Math.round((b+SIZE/2)/CELL),0,N-1)*N+clamp(Math.round((a+SIZE/2)/CELL),0,N-1)];return out.set(H(x-e,z)-H(x+e,z),2*e,H(x,z-e)-H(x,z+e)).normalize()}
  mask(x,z,c){if(x>SIZE)return 0;const i=clamp(Math.round((x+SIZE/2)/CELL),0,N-1),j=clamp(Math.round((z+SIZE/2)/CELL),0,N-1);return this.M[(j*N+i)*4+c]/255}
  slope(x,z){return 1-this.normal(x,z).y}
  inLake(x,z){return(Math.hypot(x-LAKE.x,z-LAKE.z)<100||x<-280&&this.land(x,z,0)>.3)&&this.h(x,z)<WATER}
  inLava(x,z){return x>280&&(x<SIZE?this.land(x,z,2)>.3&&this.h(x,z)<LAVA-.05:!!this.zones?.at(x)?.hot(x,z))}
  /** Abstand zum Ufer, 0 am und im See. */
  /** Graskarte: 1 m je Punkt, wo ein Fundament steht, wächst kein Gras. */
  cut(s,on){const t=this.gTex,c=Math.cos(s.ry),k=Math.sin(s.ry);for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const X=Math.floor(s.x+SIZE/2)+i,Z=Math.floor(s.z+SIZE/2)+j,x=X+.5-SIZE/2-s.x,z=Z+.5-SIZE/2-s.z;if(X>=0&&Z>=0&&X<SIZE&&Z<SIZE&&Math.abs(x*c-z*k)<1.7&&Math.abs(x*k+z*c)<1.7)t.image.data[Z*SIZE+X]=on?255:0}t.needsUpdate=true}
  lakeDist(x,z){return x>SIZE?99: this.land(x,z,0)>.5?8:Math.max(0,Math.hypot(x-LAKE.x,z-LAKE.z)-62)}
  material(){const m=new THREE.MeshStandardMaterial({roughness:.95,metalness:0});const u={};for(const k of['grass','forest','rock','dirt']){u['t_'+k]={value:tex[k]};u['n_'+k]={value:tex[k+'N']}}for(const k of['snow','ash','mud'])u['t_'+k]={value:tex[k]};u.n_snow={value:tex.snowN};
    return patch(m,'terrain',s=>{Object.assign(s.uniforms,u);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 mask,land;varying vec4 vM;varying vec3 vL;varying vec3 vWP,vWN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvM=mask;vL=land.xyz;vWP=position;vWN=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vM;varying vec3 vWP,vWN,vL;vec3 gEm=vec3(0.);uniform sampler2D t_snow,n_snow,t_ash,t_mud,t_grass,n_grass,t_forest,n_forest,t_rock,n_rock,t_dirt,n_dirt;vec3 gN;float gRo;`)
      .replace('#include <map_fragment>',`{vec2 p=vWP.xz;vec3 wn=normalize(vWN);float far=smoothstep(12.,70.,length(vViewPosition));
        float big=texture2D(t_rock,p*.011).g,mid=texture2D(t_dirt,p*.043+.3).g;
        #define TW(t,a,b) mix(texture2D(t,p*a).rgb,texture2D(t,p.yx*b+.37).rgb,.35+.4*far)
        vec3 cg=TW(t_grass,.30,.071)*mix(vec3(1.12,1.02,.70),vec3(.80,.98,.72),smoothstep(.25,.5,big)),cf=TW(t_forest,.27,.063)*vec3(.86,.92,.95),cd=TW(t_dirt,.26,.057);
        float lg=dot(cg,vec3(1.)),lf=dot(cf,vec3(1.)),ld=dot(cd,vec3(1.));
        float sl=1.-wn.y;float rk=smoothstep(.17,.30,sl+(mid-.22)*.22+(big-.35)*.08+smoothstep(46.,80.,vWP.y)*.10);
        vec4 w=vec4(1.-max(vM.g,vM.b),vM.g,vM.b*1.25,0.);w.xyz+=.001;w.xyz*=.35+vec3(lg,lf*1.3,ld)*1.4;w.xyz=pow(max(w.xyz,0.),vec3(3.));w/=w.x+w.y+w.z;
        vec3 c=cg*w.x+cf*w.y+cd*w.z;
        vec2 n=(texture2D(n_grass,p*.30).xy*2.-1.)*w.x+(texture2D(n_forest,p*.27).xy*2.-1.)*w.y+(texture2D(n_dirt,p*.26).xy*2.-1.)*w.z;
        gN=wn+vec3(n.x,0.,n.y)*(1.-.6*far);
        if(rk>.001){vec2 bx=abs(wn.x)>abs(wn.z)?p.yx*vec2(1.,0.)+vec2(0.,vWP.y):vec2(p.x,vWP.y);if(abs(wn.x)>abs(wn.z))bx=vec2(vWP.z,vWP.y);
          float ax=smoothstep(.35,.65,abs(wn.x)/(abs(wn.x)+abs(wn.z)+.001));
          vec2 a=vec2(vWP.z,vWP.y)*.17,b=vec2(vWP.x,vWP.y)*.17;
          vec3 cr=mix(texture2D(t_rock,b).rgb,texture2D(t_rock,a).rgb,ax);cr=mix(cr,mix(texture2D(t_rock,b*.23).rgb,texture2D(t_rock,a*.23).rgb,ax),.5)*1.02;
          vec2 na=texture2D(n_rock,a).xy*2.-1.,nb=texture2D(n_rock,b).xy*2.-1.;vec3 rn=wn+mix(vec3(nb.x,nb.y,0.),vec3(0.,na.y,na.x),ax)*1.1;
          cr=mix(cr,cg,smoothstep(.62,.86,normalize(rn).y)*.8*(1.-smoothstep(50.,85.,vWP.y)));
          c=mix(c,cr,rk);gN=mix(gN,rn,rk);}
        float iceA=0.;vec3 L=vL*vL*(3.-2.*vL);
        if(L.x>.004){vec3 cm=TW(t_mud,.24,.061)*vec3(.62,.66,.50);c=mix(c,cm,L.x*(1.-rk*.6)*(1.-vM.b*.7));gN.xz*=1.+.4*L.x;}
        if(L.y>.004){vec3 cs=TW(t_snow,.17,.043);float up=smoothstep(.42,.78,normalize(gN).y+(mid-.25)*.5+(big-.35)*.2);float a=L.y*up;vec2 ns=texture2D(n_snow,p*.17).xy*2.-1.;c=mix(c,cs*vec3(.70,.67,.66),a);gN=mix(gN,wn+vec3(ns.x,0.,ns.y)*.6*(1.-.7*far),a);rk*=1.-a;
          iceA=smoothstep(.45,.7,vM.a)*L.y;float cr=smoothstep(.16,.03,abs(texture2D(t_rock,p*.035).g-.33));vec3 ci=mix(vec3(.10,.17,.20),vec3(.34,.44,.48),cr*.7+big*.35);c=mix(c,ci,iceA*.9);gN=mix(gN,wn,iceA*.9);}
        if(L.z>.004){vec3 ca=TW(t_ash,.21,.052);float a=L.z*(1.-rk*.55);c=mix(c,ca*vec3(.80,.72,.68),a);float cr=smoothstep(.10,.02,dot(texture2D(t_ash,p*.21).rgb,vec3(1.))),hot=vM.a*L.z;float pu=.7+.3*sin(uAtmo[0].w*.8+big*30.);gEm=vec3(2.2,.36,.04)*cr*smoothstep(.12,.8,hot)*pu*(1.-.6*far)+vec3(.55,.07,.006)*smoothstep(.75,1.,hot)*pu;}
        float snow=smoothstep(62.,88.,vWP.y+(mid-.3)*30.)*smoothstep(.3,.75,normalize(gN).y);c=mix(c,vec3(.42,.47,.52),snow*.8);
        float wet=clamp(vM.a*(1.-L.y)*(1.-L.z)+uAtmo[5].z*.6*(1.-L.y),0.,1.);c*=1.-.45*wet;gRo=mix(mix(.97,.42,wet*(1.-rk*.5)),.14,iceA);
        c*=.80+.72*big;
        gN=normalize(gN);diffuseColor.rgb*=c;}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRo;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gEm;')
      .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace(/void main\(\) \{/,'void main() {')});}
  water(){const g=new THREE.PlaneGeometry(230,230,1,1);g.rotateX(-Math.PI/2);
    this.wu={uAtmo:{value:A},hT:{value:this.hTex},sky:{value:new THREE.Color()},zen:{value:new THREE.Color()},sun:{value:new THREE.Color()},rp:{value:[0,1,2,3].map(()=>new THREE.Vector4(0,0,0,99))},tH:{value:null},tZ:{value:null},wM:{value:new THREE.Matrix4()},wC:{value:V()},ssr:{value:0}};
    const m=new THREE.ShaderMaterial({transparent:true,uniforms:this.wu,vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:`varying vec3 w;uniform sampler2D hT;uniform vec3 sky,zen,sun;uniform vec4 rp[4];uniform sampler2D tH,tZ;uniform mat4 wM;uniform vec3 wC;uniform float ssr;${GLSL}
      float hh(vec2 p){vec2 u=(p/${SIZE}.+.5)*${N-1}.;ivec2 i=ivec2(u);vec2 f=fract(u);return mix(mix(texelFetch(hT,i,0).r,texelFetch(hT,i+ivec2(1,0),0).r,f.x),mix(texelFetch(hT,i+ivec2(0,1),0).r,texelFetch(hT,i+ivec2(1,1),0).r,f.x),f.y);}
      float wv(vec2 p){float t=uAtmo[0].w;return aN(p*.55+t*vec2(.35,.2))*.5+aN(p*1.3-t*vec2(.4,.55))*.28+aN(p*3.1+t*vec2(.8,-.6))*.13+aN(p*7.+t*1.3)*.06*(1.+uAtmo[5].z*4.);}
      void main(){vec2 p=w.xz;float dep=w.y-hh(p);if(dep<-.05)discard;vec3 cam=uAtmo[4].xyz,rd=normalize(w-cam);float dist=length(w-cam);
        float e=.08+dist*.004;float a=wv(p),k=.55*exp(-dist*.012)+.06;vec3 n=vec3((a-wv(p+vec2(e,0.)))/e*k,1.,(a-wv(p+vec2(0.,e)))/e*k);
        for(int i=0;i<4;i++){float d=length(p-rp[i].xy),q=rp[i].w;if(q<3.)n.xz+=(p-rp[i].xy)/max(d,.1)*sin((d-q*1.6)*9.)*exp(-abs(d-q*1.6)*3.)*(1.-q/3.)*.5;}
        n=normalize(n);
        float fr=.03+.97*pow(1.-max(dot(n,-rd),0.),5.);vec3 r=reflect(rd,n);r.y=abs(r.y);
        vec3 refl=mix(sky,zen,pow(r.y,.5));float s=max(dot(r,uAtmo[0].xyz),0.);refl+=uAtmo[2].rgb*pow(s,8.)*.4;refl+=sun*(pow(s,420.)*5.+pow(s,60.)*.25);
        float tree=smoothstep(.16,.03,r.y+aN(r.xz*22.)*.09);refl*=1.-.62*tree;
        if(ssr>.5&&fr>.04){vec3 P=w;float st=.35+dist*.012,hit=0.;vec2 hu=vec2(0.);for(int i=0;i<22;i++){P+=r*st;vec4 q=wM*vec4(P-wC,1.);if(q.w<.1)break;vec2 u=q.xy/q.w*.5+.5;if(any(greaterThan(abs(u-.5),vec2(.5))))break;float z=textureLod(tZ,u,0.).y,o=q.w-z;if(o>0.&&o<st*2.2+.4){P-=r*st*.5;q=wM*vec4(P-wC,1.);hu=mix(u,q.xy/q.w*.5+.5,.5);hit=1.;break;}st*=1.24;}
          if(hit>.5){vec2 g=smoothstep(.5,.40,abs(hu-.5));refl=mix(refl,min(texture2D(tH,hu).rgb,vec3(6.)),g.x*g.y*.92);}}
        float bog=step(w.x,-260.);vec3 deep=(mix(vec3(.012,.032,.034),vec3(.022,.026,.010),bog)*(sky+zen+.15));vec3 shal=mix(vec3(.10,.095,.06),vec3(.055,.062,.022),bog)*(sky+.1);vec3 c=mix(shal,deep,1.-exp(-dep*.9));
        c=mix(c,refl,fr);
        float fo=smoothstep(.42,.0,dep+(aN(p*2.+uAtmo[0].w*.4)-.5)*.5)*smoothstep(.35,.75,aN(p*6.-uAtmo[0].w*.5));c+=fo*(sky+.05)*.35;
        gl_FragColor=vec4(applyFog(c,w),clamp(smoothstep(-.03,.25,dep)*(.55+.45*(1.-exp(-dep*1.4)))+fr*.4,0.,1.));}`});
    this.waterMesh=new THREE.Mesh(g,m);this.waterMesh.position.set(LAKE.x,WATER,LAKE.z);this.waterMesh.renderOrder=2;this.group.add(this.waterMesh);this.rpI=0;
    const b=new THREE.Mesh(new THREE.PlaneGeometry(390,390).rotateX(-Math.PI/2),m);b.position.set(LANDS.moor.x,WATER,LANDS.moor.z);b.renderOrder=2;this.group.add(b);
    this.lavaMat=new THREE.ShaderMaterial({uniforms:{uAtmo:{value:A}},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`varying vec3 w;${GLSL}
      void main(){vec2 p=w.xz;float t=uAtmo[0].w;vec2 q=p*.23+vec2(aN(p*.11+t*.05),aN(p*.11-t*.04+7.))*2.2;float a=aN(q+t*.06),b=aN(q*2.7-t*.09),e=abs(a-.5)*2.+abs(b-.5)*.7;float hot=smoothstep(.62,.05,e);
        vec3 c=mix(vec3(.035,.022,.020),vec3(1.0,.13,.012),smoothstep(.12,.55,hot));c=mix(c,vec3(2.4,.72,.11),smoothstep(.6,1.,hot));c*=.85+.25*sin(t*.7+a*9.);gl_FragColor=vec4(applyFog(c,w),1.);}`});
    const l=new THREE.Mesh(new THREE.PlaneGeometry(390,390).rotateX(-Math.PI/2),this.lavaMat);l.position.set(LANDS.glut.x,LAVA,LANDS.glut.z);this.group.add(l)}
  ripple(x,z,t){this.wu.rp.value[this.rpI++%4].set(x,z,0,0)}
  updateWater(atmo,dt,L){if(L){const u=this.wu;u.tH.value=L.img;u.tZ.value=L.z;u.wM.value.copy(L.m);u.wC.value.copy(L.c);u.ssr.value=L.on?1:0}this.wu.sky.value.copy(atmo.u.hor.value);this.wu.zen.value.copy(atmo.u.zen.value).multiplyScalar(.9);this.wu.sun.value.copy(atmo.sun.color).multiplyScalar(atmo.sun.intensity*.5);for(const r of this.wu.rp.value)r.w+=dt}
  backdrop(){const P=[],I=[],W=160,R=[640,745,900,1120,1400];for(let j=0;j<R.length;j++)for(let i=0;i<=W;i++){const a=i/W*Math.PI*2,x=Math.cos(a)*R[j]*1.12,z=Math.sin(a)*R[j]*1.12;const h=j===0?-30:40+ridge2(x*.0042+30,z*.0042,6)*250*smooth(-1,3,j)*(j>3?.95:1)-20;P.push(x,h,z);if(j&&i<W){const o=(j-1)*(W+1)+i,w=W+1;I.push(o,o+1,o+w,o+1,o+w+1,o+w)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x33363a,roughness:1,side:THREE.DoubleSide,flatShading:false}));this.group.add(m)}
}
/** Gras: Büschel folgen der Kamera und lesen Höhe und Bewuchs aus Texturen (reine GPU-Arbeit). */
export class Grass{
  constructor(ter,count,range){const R=rng(5),P=[],I=[];const blades=9;
    for(let b=0;b<blades;b++){const a=R()*6.28,d=R()*.26,ox=Math.cos(a)*d,oz=Math.sin(a)*d,r=R()*6.28,c=Math.cos(r),s=Math.sin(r),h=.5+R()*.62,w=.0095+R()*.008,l=(R()-.25)*.62;const o=P.length/3;
      for(let k=0;k<3;k++){const t=k/3,ww=w*(1-t*.55),y=h*t,q=l*t*t;P.push(ox-c*ww+s*q,y,oz-s*ww-c*q, ox+c*ww+s*q,y,oz+s*ww-c*q)}P.push(ox+s*l,h,oz-c*l);
      I.push(o,o+1,o+2,o+1,o+3,o+2,o+2,o+3,o+4,o+3,o+5,o+4,o+4,o+5,o+6)}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3==1?1:0),3));g.setIndex(I);
    const off=new Float32Array(count*4);for(let i=0;i<count;i++){off[i*4]=R();off[i*4+1]=R();off[i*4+2]=R();off[i*4+3]=R()}g.setAttribute('off',new THREE.InstancedBufferAttribute(off,4));g.instanceCount=count;
    this.u={hT:{value:ter.hTex},mT:{value:ter.mTex},bT:{value:ter.bTex},cT:{value:ter.gTex},rg:{value:range},pl:{value:V()}};
    const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85,color:0xffffff});
    patch(m,'grass',s=>{Object.assign(s.uniforms,this.u);
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 off;uniform sampler2D hT,mT,bT,cT;uniform float rg;uniform vec3 pl;uniform vec4 uAtmo[9];varying vec3 gC;varying float gT;
float hF(ivec2 i){return texelFetch(hT,clamp(i,ivec2(0),ivec2(${N-1})),0).r;}
float gh(vec2 p){vec2 u=(p/${SIZE}.+.5)*${N-1}.;ivec2 i=ivec2(floor(u));vec2 f=u-floor(u);float a=hF(i+ivec2(1,0)),b=hF(i+ivec2(0,1));if(f.x+f.y<1.){float c=hF(i);return c+(a-c)*f.x+(b-c)*f.y;}float d=hF(i+ivec2(1,1));return d+(b-d)*(1.-f.x)+(a-d)*(1.-f.y);}
float gh1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh1(i),gh1(i+vec2(1,0)),f.x),mix(gh1(i+vec2(0,1)),gh1(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <beginnormal_vertex>',`vec2 c0=uAtmo[4].xz;vec2 gp=(off.xy-.5)*rg*2.;gp=c0+mod(gp-c0+rg,rg*2.)-rg;
        float gH=gh(gp);vec3 objectNormal=normalize(vec3(gh(gp-vec2(1.,0.))-gh(gp+vec2(1.,0.)),1.6,gh(gp-vec2(0.,1.))-gh(gp+vec2(0.,1.))));`)
      .replace('#include <begin_vertex>',`vec4 mk=texture2D(mT,(gp/${SIZE}.+.5)*${N-1}./${N}.+.5/${N}.);float dd=length(gp-c0);
        float cl=gn(gp*.35),big=gn(gp*.07+9.);float den=mk.r*(.45+.9*cl)+mk.g*.10;
        float keep=step(texelFetch(cT,ivec2(gp+${SIZE/2}.),0).r,.5)*step(off.z*.9+.05,den)*(1.-smoothstep(rg*.65,rg,dd));
        float hg=keep*smoothstep(.8,2.1,length(vec3(gp.x,gH+.5,gp.y)-uAtmo[4].xyz))*mix(.32,.95,off.w)*(.55+.75*big)*(.6+.4*mk.r)*(1.+.25*smoothstep(8.,rg,dd));
        vec3 transformed=position;float t=position.y;float ro=off.w*40.;transformed.xz=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*transformed.xz;
        transformed.xz*=1.+dd*.05;transformed*=vec3(min(1.,hg*2.5),hg,min(1.,hg*2.5));
        float tm=uAtmo[0].w;float wi=sin(tm*1.7+gp.x*.33+gp.y*.21)*.5+sin(tm*3.3+gp.x*.9-gp.y*.5)*.22+.55+gn(gp*.12-tm*.6)*.8;
        transformed.xz+=uAtmo[5].xy*wi*t*t*hg*.38;
        vec2 aw=gp-pl.xz;float pd=length(aw);float ps=smoothstep(.95,.15,pd)*step(abs(gH-pl.y),1.5);transformed.xz+=aw/max(pd,.05)*ps*t*.45;transformed.y*=1.-.55*ps;
        transformed+=vec3(gp.x,gH-.03,gp.y);
        vec3 dry=vec3(.235,.185,.085),gre=mix(vec3(.060,.105,.030),vec3(.105,.135,.040),off.z),pal=vec3(.17,.19,.15);gC=mix(gre,dry,smoothstep(.52,.95,big*.75+off.w*.35));gC=mix(gC,pal,smoothstep(12.,7.,gH)*.75);vec3 la=texture2D(bT,(gp/${SIZE}.+.5)*${N-1}./${N}.+.5/${N}.).xyz;gC=mix(gC,mix(vec3(.085,.105,.022),vec3(.15,.13,.04),off.w),la.x*.85);gC=mix(gC,vec3(.30,.31,.30),la.y);gC*=.75+.5*off.z;gT=t;`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 gC;varying float gT;')
      .replace('#include <map_fragment>','diffuseColor.rgb*=gC*mix(.22,1.55,gT*gT*.6+gT*.4);')
      .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
      .replace('#include <opaque_fragment>','{float bk=pow(saturate(dot(normalize(vFogW-uAtmo[4].xyz),uAtmo[0].xyz)),3.);outgoingLight+=diffuseColor.rgb*uAtmo[2].rgb*bk*gT*2.4;outgoingLight+=diffuseColor.rgb*gT*.12*reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02));}\n#include <opaque_fragment>')});
    this.mesh=new THREE.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.receiveShadow=true}
}
