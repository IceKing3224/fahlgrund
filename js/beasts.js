// Tiere und Kreaturen: Modelle, Fell, Gangarten
import * as THREE from 'three';
import {clamp,lerp,smooth,damp,V,rng,noise3,triMat,tex,mergeGeos,tube,patch} from './core.js';
import {cap,ell,cut,mesh} from './sdf.js';
import {ik2,basisQ,Spring} from './humanoid.js';
const QB=['body','fore','neck','head','jaw','tail','uFL','lFL','fFL','uFR','lFR','fFR','uHL','lHL','fHL','uHR','lHR','fHR'];
const QP={fore:'body',neck:'fore',head:'neck',jaw:'head',tail:'body'};for(const s of['L','R']){QP['uF'+s]='fore';QP['uH'+s]='body';for(const e of['F','H']){QP['l'+e+s]='u'+e+s;QP['f'+e+s]='l'+e+s}}
// Maße je Tier: h = Rückenhöhe, l = Rumpflänge
export const KIND={
 deer:{name:'Dämmerhirsch',hp:45,speed:8.6,walk:1.2,h:1.18,l:.95,w:.17,chest:.24,belly:.19,rump:.21,neck:[.40,.42],nr:[.115,.075],head:.30,snout:[.055,.034],leg:[.056,.026,.021],hoof:1,col:['#6e5540','#8a7560','#3c2e26'],ears:.13,tail:.14,fur:.019,mane:.05,drops:{meat:3,hide:2,bone:1},r:.55,antlers:1},
 boar:{name:'Borstenkeiler',hp:85,speed:6.8,walk:1.0,h:.86,l:.92,w:.23,chest:.30,belly:.27,rump:.25,neck:[.03,.28],nr:[.235,.19],head:.36,snout:[.125,.062],leg:[.072,.034,.03],hoof:1,col:['#3a2e28','#4c3c32','#1e1816'],ears:.10,tail:.22,fur:.05,mane:.16,drops:{meat:4,hide:2,bone:1},r:.6,tusks:1,dmg:16},
 wolf:{name:'Aschenwolf',hp:60,speed:7.6,walk:1.4,h:.86,l:.88,w:.15,chest:.205,belly:.15,rump:.165,neck:[.17,.27],nr:[.125,.095],head:.27,snout:[.050,.034],leg:[.056,.030,.027],col:['#4a4b4e','#6e6a64','#232428'],ears:.10,tail:.46,fur:.062,mane:.115,drops:{meat:1,hide:2,bone:2},r:.5,dmg:11,glow:1},
 eiswolf:{like:'wolf',name:'Eiswolf',hp:170,speed:8.0,walk:1.5,h:1.02,l:1.04,w:.185,chest:.25,belly:.18,rump:.20,neck:[.19,.31],nr:[.16,.12],head:.31,snout:[.060,.041],leg:[.066,.036,.034],col:['#b4bec8','#d8dee4','#7c8894'],ears:.11,tail:.55,fur:.085,mane:.17,drops:{meat:2,pelt:2,bone:2},r:.6,dmg:27,eye:[0x081420,0x58c0ff]},
 aschenhund:{like:'wolf',name:'Aschenhund',hp:250,speed:8.4,walk:1.5,h:1.00,l:1.02,w:.17,chest:.25,belly:.16,rump:.19,neck:[.16,.31],nr:[.15,.11],head:.33,snout:[.066,.046],leg:[.066,.035,.032],col:['#241e1e','#38281f','#100d0d'],ears:.12,tail:.50,fur:.030,mane:.16,drops:{meat:1,skin5:1,obsidian:1},r:.6,dmg:38,eye:[0x200800,0xff5a14],vein:1},
 steinbock:{like:'deer',name:'Firnbock',hp:140,speed:7.6,walk:1.1,h:1.12,l:.98,w:.22,chest:.29,belly:.25,rump:.25,neck:[.30,.36],nr:[.16,.11],head:.31,snout:[.066,.042],leg:[.066,.034,.028],hoof:1,col:['#8c8478','#c8c0b4','#4a4038'],ears:.10,tail:.10,fur:.05,mane:.10,drops:{meat:4,pelt:1,bone:1},r:.6,horns:1,dmg:24},
 echse:{like:'lizard',name:'Moorechse',hp:115,speed:5.6,walk:1.0,h:.56,l:1.35,w:.23,chest:.21,belly:.21,rump:.20,neck:[.03,.36],nr:[.17,.125],head:.40,snout:[.095,.060],leg:[.075,.052,.045],sprawl:1.9,col:['#3c4a28','#8a8a58','#1e2618'],ears:0,tail:1.45,fur:0,mane:0,drops:{meat:2,scale:2},r:.65,dmg:19,eye:[0x141804,0xc8d840],crest:1},
 salamander:{like:'lizard',name:'Glutsalamander',hp:320,speed:6.0,walk:1.0,h:.74,l:1.7,w:.29,chest:.28,belly:.27,rump:.26,neck:[.05,.44],nr:[.22,.16],head:.50,snout:[.125,.080],leg:[.095,.066,.058],sprawl:1.9,col:['#2a1a18','#6a2c18','#140c0c'],ears:0,tail:1.8,fur:0,mane:0,drops:{meat:2,skin5:3},r:.85,dmg:40,eye:[0x200800,0xff7a1c],crest:1,vein:1}};
const cache={};
function make(kind){if(cache[kind])return cache[kind];const c=KIND[kind],lk=c.like||kind,wf=lk==='wolf',dr=lk==='deer',lz=lk==='lizard',sw1=c.sprawl||1.02,L=c.l/2,H=c.h,J={body:[0,H-c.belly*.9,-L*.55],fore:[0,H-c.chest*.85,L*.45]};
  J.neck=[0,H-c.chest*.45,L*.82];J.head=[0,J.neck[1]+c.neck[0],J.neck[2]+c.neck[1]];J.jaw=[0,J.head[1]-.02,J.head[2]+.04];J.tail=[0,H-.09,-L-c.rump*.62];
  for(const[s,m]of[['L',1],['R',-1]]){const x=m*c.w*.78;J['uF'+s]=[x,H-c.chest*1.15,L*.72];J['lF'+s]=[x*sw1,H*(lz?.55:.42),L*.66];J['fF'+s]=[x*sw1,H*.075,L*.72];J['uH'+s]=[x*.95,H-c.rump*.95,-L*.80];J['lH'+s]=[x*sw1,H*(lz?.55:.43),-L*.98];J['fH'+s]=[x*sw1,H*.075,-L*.92]}
  const N=J.neck,D=J.head,sn=c.head,P=[
   ell([0,H-c.chest,L*.50],[c.w*1.02,c.chest,c.l*.36],'fore',{k:.10}),ell([0,H-c.belly*1.02,0],[c.w*.98,c.belly,c.l*.42],'body',{k:.10}),ell([0,H-c.rump*.98,-L*.72],[c.w*1.0,c.rump,c.l*.30],'body',{k:.10}),
   cap([0,H-c.chest*.72,L*.70],[D[0],D[1]-.02,D[2]-.03],c.nr[0],c.nr[1],'neck',{k:.09}),
   ell([0,D[1]+.005,D[2]+.05],[c.snout[0]*1.42,c.snout[0]*1.42,sn*.42],'head',{k:.05}),cap([0,D[1]-.005,D[2]+sn*.34],[0,D[1]-.055*(sn/.3),D[2]+sn*.86],c.snout[0]*1.02,c.snout[1],'head',{k:.045}),
   cap([0,D[1]-c.snout[0]*.75,D[2]+sn*.16],[0,D[1]-.055*(sn/.3)-c.snout[1]*.95,D[2]+sn*.72],c.snout[0]*.62,c.snout[1]*.55,'jaw',{k:.014})];
  for(const[s,m]of[['L',1],['R',-1]]){const a=J['uF'+s],b=J['lF'+s],f=J['fF'+s],a2=J['uH'+s],b2=J['lH'+s],f2=J['fH'+s],g=c.leg;
    P.push(ell([a[0]*.92,a[1]+.03,a[2]-.02],[c.w*.42,c.chest*.72,.115],'uF'+s,{k:.07}),cap(a,b,g[0]*1.35,g[1]*1.22,'uF'+s,{k:.04}),cap(b,f,g[1]*1.12,g[2],'lF'+s,{k:.02}),
     ell([a2[0]*.90,a2[1]-.02,a2[2]+.04],[c.w*.50,c.rump*1.0,.145],'uH'+s,{k:.07}),cap([a2[0],a2[1]-.08,a2[2]+.03],b2,g[0]*1.45,g[1]*1.25,'uH'+s,{k:.05}),cap(b2,f2,g[1]*1.18,g[2],'lH'+s,{k:.02}));
    for(const[q,n]of[[f,'fF'],[f2,'fH']])P.push(c.hoof?cap([q[0],q[1]-.005,q[2]+.005],[q[0],.018,q[2]+.03],g[2]*1.12,g[2]*1.35,n+s,{k:.012}):ell([q[0],.034,q[2]+.035],[.042,.034,.066],n+s,{k:.02}));
    P.push(ell([m*c.snout[0]*.95,D[1]+c.snout[0]*.42,D[2]+sn*.22],[.012,.012,.016],'head',{sub:1,k:.012}));
    const e=c.ears;if(e)P.push(cap([m*c.snout[0]*1.05,D[1]+c.snout[0]*1.0,D[2]-.01],[m*(c.snout[0]*(wf?1.35:1.6)+(wf?0:e*.75)),D[1]+c.snout[0]*1.1+e*(wf?.95:.45),D[2]-.045],.028,.007,'head',{k:.014,sq:[1,.6]}))}
  const T=J.tail;if(lz)P.push(cap([0,T[1]-.06,T[2]+.12],[0,T[1]-H*.22,T[2]-c.tail*.5],c.rump*.62,c.rump*.30,'tail',{k:.06}),cap([0,T[1]-H*.22,T[2]-c.tail*.5],[0,H*.16,T[2]-c.tail],c.rump*.30,.018,'tail',{k:.04}));else P.push(cap(T,[0,T[1]-c.tail*(dr?.55:.72),T[2]-c.tail*.60],wf?.042:.024,wf?.022:.010,'tail',{k:.03}));
  const[a,b,d]=c.col.map(h=>new THREE.Color(h));const color=(x,y,z,nx,ny)=>{const n=noise3(x*9,y*9,z*9)*.6+noise3(x*30,y*30,z*30)*.4;let t=smooth(.25,-.75,ny+(n-.5)*.5);const o=a.clone().lerp(b,t);const legs=smooth(H*.46,H*.22,y);o.lerp(d,legs*.85);o.lerp(d,smooth(D[2]+sn*.45,D[2]+sn*.88,z)*.8);if(ny>.55&&y>H*.7)o.lerp(d,.35);o.multiplyScalar(.7+.6*n);return[o.r,o.g,o.b]};
  const g=mesh(P,{cell:kind==='boar'||c.l>1.2?.0165:.0125,bones:QB,color,disp:lz?(x,y,z)=>{const a=Math.sin(x*70+(Math.floor(z*24)&1)*1.57)*Math.sin(z*75);return-Math.max(0,a)*.006+(noise3(x*14,y*14,z*14)-.5)*.012}:(x,y,z)=>(noise3(x*24,y*24,z*12)-.5)*.007});
  // Fellsträhnen auf zufällig gewählten Netzpunkten
  const R=rng(9),p=g.attributes.position,nn=g.attributes.normal,cc=g.attributes.color,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,o={p:[],n:[],c:[],s:[],w:[],i:[]},v=V(),n=V(),dir=V(),t=V();const cnt=lz?0:dr?2600:3600;
  for(let q=0;q<cnt;q++){const i=R()*p.count|0;v.fromBufferAttribute(p,i);n.fromBufferAttribute(nn,i);if(v.y<H*.34||v.z>D[2]+sn*.12)continue;const top=smooth(.35,.95,n.y)*smooth(.10,.0,Math.abs(v.x))*smooth(-L*.4,L*.3,v.z),ruff=smooth(L*.35,L*.8,v.z)*smooth(D[2]+.02,D[2]-.1,v.z),tl=v.z<T[2]-.01?1:0;let len=c.fur*(.6+R()*.8)+c.mane*Math.max(top,ruff*.6)*(.6+R()*.6)+(tl?(wf?.09:.05):0);const w=len*.085+.0022;
    dir.copy(n).multiplyScalar(kind==='boar'&&top>.3?.85:.42).add(V(0,-.42*(1-top),-.85)).add(V(R()-.5,R()-.5,R()-.5).multiplyScalar(.5)).normalize();t.crossVectors(dir,n).normalize();const B=o.p.length/3,f0=.55+R()*.75;
    for(let k=0;k<3;k++){const f=k/2,e=w*(1-f*.95);const x=v.x+dir.x*len*f,y=v.y+dir.y*len*f-len*f*f*.18,z=v.z+dir.z*len*f;for(const m of[-1,1]){o.p.push(x+t.x*e*m,y+t.y*e*m,z+t.z*e*m);o.n.push(n.x,n.y,n.z);const g2=f0*(.62+.7*f);o.c.push(cc.getX(i)*g2,cc.getY(i)*g2,cc.getZ(i)*g2);o.s.push(si.getX(i),si.getY(i),si.getZ(i),si.getW(i));o.w.push(sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i))}if(k)o.i.push(B+k*2-2,B+k*2-1,B+k*2,B+k*2-1,B+k*2+1,B+k*2)}}
  const fur=new THREE.BufferGeometry();for(const[k,A,z]of[['position',o.p,3],['normal',o.n,3],['color',o.c,3],['skinWeight',o.w,4]])fur.setAttribute(k,new THREE.Float32BufferAttribute(A,z));fur.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(o.s,4));fur.setIndex(o.i);
  const mat=triMat({map:lz?'leather':'fur',scale:lz?5:3.2,vertexColors:true,color:new THREE.Color(2.7,2.7,2.7),roughness:lz?.42:.95,rim:.8}),fm=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.9,color:new THREE.Color(1.15,1.15,1.15)});
  if(c.vein)patch(mat,'glutader',q=>{q.fragmentShader=q.fragmentShader.replace('#include <emissivemap_fragment>','{vec2 q=vec2(vTP.z*4.5+vTP.x*2.,vTP.y*5.5-vTP.x*2.);float v=smoothstep(.024,.0,abs(aN(q)-.5)*(.4+aN(q*2.3)))*smoothstep(.30,.55,aN(q*1.7+9.));totalEmissiveRadiance+=vec3(2.4,.42,.04)*v*(.7+.3*sin(uAtmo[0].w*2.+vTP.z*6.));}')});
  // Augen, Geweih, Hauer
  const ex=[],em=c.eye?new THREE.MeshStandardMaterial({color:c.eye[0],emissive:c.eye[1],emissiveIntensity:2.6,roughness:.2}):c.glow?new THREE.MeshStandardMaterial({color:0x1a1408,emissive:0xffb040,emissiveIntensity:2.6,roughness:.2}):new THREE.MeshStandardMaterial({color:0x080605,roughness:.12});const at=(g3,m,b2='head')=>{const j=J[b2];g3.translate(-j[0],-j[1],-j[2]);ex.push([g3,m,b2])};
  for(const m of[-1,1]){const e=new THREE.SphereGeometry(dr?.016:lz?.022:.0125,12,10);e.translate(m*c.snout[0]*1.0,D[1]+c.snout[0]*.40,D[2]+sn*.22);at(e,em)}
  const bone=triMat({map:'bark',scale:3,color:0xcdbda4,roughness:.6});
  if(c.antlers){const gs=[];for(const m of[-1,1]){const p0=V(m*.045,D[1]+.07,D[2]-.02),pt=(x,y,z)=>V(m*x,D[1]+y,D[2]+z);const main=[p0,pt(.12,.20,-.10),pt(.24,.36,-.16),pt(.29,.54,-.10),pt(.25,.70,.0)];gs.push(tube(main,t=>.021*(1-t*.75),7));for(const[i,x,y,z]of[[1,.13,.30,.12],[2,.30,.46,.06],[2,.36,.44,-.24],[3,.38,.66,-.10],[3,.22,.68,-.18]])gs.push(tube([main[i],main[i].clone().lerp(pt(x,y,z),.55).add(V(0,-.02,.01)),pt(x,y,z)],t=>.013*(1-t*.85),5))}at(mergeGeos(gs),bone)}
  if(c.horns){const gs=[];for(const m of[-1,1]){const pt=(x,y,z)=>V(m*x,D[1]+y,D[2]+z);gs.push(tube([pt(.045,.07,-.01),pt(.09,.24,-.06),pt(.14,.36,-.20),pt(.19,.34,-.38),pt(.23,.20,-.48)],t=>.036*(1-t*.82)*(1+.14*Math.sin(t*46)),9))}at(mergeGeos(gs),bone)}
  if(c.crest){const gs=[];for(let i=0;i<16;i++){const f=i/15,z=lerp(L*.95,-L*1.05,f),h=(.05+.07*Math.sin(f*Math.PI))*c.h*1.6,q=new THREE.ConeGeometry(h*.34,h,5);q.rotateX(-.45);q.translate(0,H-c.belly*.02+h*.30-(f<.1?.02:0),z);gs.push(q)}at(mergeGeos(gs),new THREE.MeshStandardMaterial({color:c.vein?0x3a1a10:0x2c3418,roughness:.5,emissive:c.vein?0xc03c08:0,emissiveIntensity:.5}),'body')}
  if(c.tusks){const gs=[];for(const m of[-1,1])gs.push(tube([V(m*.045,D[1]-.10,D[2]+.25),V(m*.085,D[1]-.075,D[2]+.29),V(m*.095,D[1]-.01,D[2]+.29)],t=>.014*(1-t*.85),6));at(mergeGeos(gs),new THREE.MeshStandardMaterial({color:0xcfc2a4,roughness:.4}))}
  {const ns=new THREE.SphereGeometry(c.snout[1]*.62,10,8);ns.scale(1.15,.85,.8);ns.translate(0,D[1]-.055*(sn/.3)+c.snout[1]*.35,D[2]+sn*.86+c.snout[1]*.62);at(ns,new THREE.MeshStandardMaterial({color:0x100d0c,roughness:.35}))}
  return cache[kind]={g,fur,mat,fm,ex,J,c}}
export function buildBeast(kind){const M=make(kind),J=M.J,g=new THREE.Group(),bones=QB.map(n=>{const b=new THREE.Bone();b.name=n;return b}),B=Object.fromEntries(bones.map(b=>[b.name,b]));for(const n of QB){const p=QP[n],a=J[n],c=p?J[p]:[0,0,0];B[n].position.set(a[0]-c[0],a[1]-c[1],a[2]-c[2]);(p?B[p]:g).add(B[n])}g.updateMatrixWorld(true);const sk=new THREE.Skeleton(bones);
  for(const[q,m,cs]of[[M.g,M.mat,true],[M.fur,M.fm,false]]){if(!q.index?.count)continue;const s=new THREE.SkinnedMesh(q,m);s.castShadow=cs;s.receiveShadow=true;s.frustumCulled=false;s.bind(sk,new THREE.Matrix4());g.add(s)}
  for(const[q,m,b]of M.ex){const s=new THREE.Mesh(q,m);s.castShadow=true;B[b].add(s)}g.userData={B,J,rig:new QuadRig(B,J,M.c,kind)};return g}
const E=new THREE.Euler(),Qi=new THREE.Quaternion(),Qf=new THREE.Quaternion();
/** Angriff: Dauer und Zeitpunkt des Treffers, gemeinsam für Bewegung und Spiellogik. */
export const BITE={d:.92,hit:.46};
class QuadRig{constructor(B,J,c,kind){this.B=B;this.J=J;this.c=c;this.kind=c.like||kind;this.ph=0;this.t=Math.random()*20;this.spd=0;this.graze=0;this.atk=0;this.R={};this.Q={body:new THREE.Quaternion(),fore:new THREE.Quaternion()};this.px=new Spring(110,10);this.pz=new Spring(110,10);this.dy=new Spring(170,17);this.tl=new Spring(40,6);this.acc=0;this.freeze=0;this.lk=0;const D=(a,b)=>V(J[b][0]-J[a][0],J[b][1]-J[a][1],J[b][2]-J[a][2]);
    for(const e of['F','H'])for(const s of['L','R']){const a=D('u'+e+s,'l'+e+s),b=D('l'+e+s,'f'+e+s);this.R[e+s]={a:a.clone().normalize(),b:b.clone().normalize(),A:a.length(),B:b.length(),qu:new THREE.Quaternion(),ql:new THREE.Quaternion()}}}
  attack(){this.atk=1e-4}
  set flinch(v){if(v)this.hurt(0,-1,v)}get flinch(){return Math.abs(this.px.x)}
  hurt(x,z,p=1){this.px.v+=z*3*p;this.pz.v-=x*4*p;this.dy.v-=.9*p*this.c.h}
  die(){this.down??={t:0}}
  update(dt,s){if(this.freeze>0){this.freeze-=dt;dt*=.06}const B=this.B,J=this.J,c=this.c,K=this.kind,liz=K==='lizard';this.t+=dt;const o0=this.spd;this.spd=damp(this.spd,s.speed,8,dt);this.acc=damp(this.acc,clamp((this.spd-o0)/Math.max(dt,.004),-14,14),6,dt);
    const sp=this.spd,run=smooth(Math.max(c.walk*2.2,c.speed*.38),c.speed*.8,sp),trot=smooth(c.walk*1.25,c.walk*2.1,sp),mv=smooth(.05,.6,sp);this.graze=damp(this.graze,s.graze||0,2.5,dt);this.lk=damp(this.lk,s.look||0,6,dt);if(this.down)this.down.t+=dt;
    // Angriff: Körper spannen, zustoßen, abfangen
    let ant=0,str=0,jaw=0;if(this.atk>0){this.atk+=dt/BITE.d;const t=this.atk,h=BITE.hit;ant=smooth(0,.22,t)*(1-smooth(h-.16,h-.04,t));str=smooth(h-.16,h,t)*(1-smooth(h+.10,.98,t));jaw=smooth(.12,h-.08,t)*(1-smooth(h-.01,h+.05,t));if(t>=1)this.atk=0}
    const cyc=c.h*lerp(lerp(1.02,1.5,trot),2.9,run)*(liz?1.5:1);this.ph=(this.ph+sp/cyc*dt)%1;const P=this.ph*Math.PI*2,br=Math.sin(this.t*(1.7+run*2+(s.alert||0)));
    const px=clamp(this.px.to(0,dt),-.6,.6),pz=clamp(this.pz.to(0,dt),-.6,.6),dn=this.down?smooth(0,.42,this.down.t):0,dy=clamp(this.dy.to(-(s.alert||0)*.03*c.h*(K==='wolf'?1.8:0),dt),-.3*c.h,.1);
    const flex=Math.sin(P+.9)*run*mv,rear=K==='deer'?ant*.55-str*.18:K==='wolf'?str*-.02+ant*-.05:0;
    const bob=(Math.sin(P*2+.4)*lerp(.010,.026,trot)*(1-run)+Math.sin(P-.3)*.075*run*c.h)*mv*(liz?.4:1),pitch=-flex*.13-rear-ant*(K==='boar'?-.06:.04)+str*.07+px*.4-clamp(this.acc*.010,-.10,.10);
    const sway=liz?Math.sin(P)*.22*mv:0;
    B.body.position.set(J.body[0]+pz*-.10,J.body[1]+bob+br*.004+dy-(s.crouch||0)*.1-ant*(K==='deer'?-.05:.13)*c.h-dn*c.h*.42,J.body[2]-ant*.13+str*.30*(K==='deer'?.6:1));B.body.quaternion.setFromEuler(E.set(pitch+(s.tilt||0),(s.bend||0)*-.18+sway,Math.sin(P)*.028*mv*(1-run*.5)+pz+(s.bend||0)*-.10*run,'YXZ'));
    B.fore.position.z=J.fore[2]-J.body[2]+flex*.045*c.l;B.fore.quaternion.setFromEuler(E.set(flex*.20-run*.03+rear*.25+px*.3,(s.bend||0)*.34-sway*1.9,pz*.35,'YXZ'));
    const gz=this.graze,low=K==='boar'||liz?.35:1,toss=K==='boar'?ant*.55-str*.75:K==='deer'?ant*.2+str*.85:ant*-.30+str*.22,tw=(K==='wolf'||liz)?str*Math.sin(this.atk*26)*.28:0;
    B.neck.quaternion.setFromEuler(E.set(gz*1.45*low+run*.30*(K==='deer'?.7:.4)-flex*.10+toss*.7+px*-.5+(s.alert||0)*(K==='wolf'?.20:-.12)-pitch*.5,this.lk*.5+(s.bend||0)*.3+sway*.6+tw*.5,-pz*.4,'YXZ'));
    B.head.quaternion.setFromEuler(E.set(gz*-.35*low+Math.sin(this.t*3)*.03*gz-run*.22+flex*.08+toss*.5-(s.alert||0)*(K==='wolf'?.18:0)-pitch*.4,this.lk*.5+tw+sway*.5+(1-mv)*(1-gz)*Math.sin(this.t*.43)*.10,Math.sin(this.t*.7)*.04+tw*.6,'YXZ'));
    B.jaw.quaternion.setFromEuler(E.set((K==='wolf'||liz?jaw*.75+run*.13*(1+Math.sin(this.t*9)*.4)+(s.alert||0)*.10:jaw*.15)+gz*(.05+.05*Math.sin(this.t*7)),0,0));
    const tl=this.tl.to((s.bend||0)*-.6+(liz?-Math.sin(P-1.1)*.45*mv:0)+pz,dt);B.tail.quaternion.setFromEuler(E.set(liz?.05-bob:-run*.75+(s.alert||0)*-.55+flex*.25+dn*.4,tl+Math.sin(this.t*(liz?1.1:2.3))*(.14-.08*run),0));
    const qb=this.Q.body.copy(B.body.quaternion),qf=this.Q.fore.copy(qb).multiply(B.fore.quaternion),fp=B.fore.position.clone().applyQuaternion(qb).add(B.body.position),U=V(),W=V();
    const g3=(w,t,g)=>lerp(lerp(w,t,trot),g,run),OFF={FL:g3(0,0,.08),FR:g3(.5,.5,1),HL:g3(.75,.5,.50),HR:g3(.25,0,-.40)},st=lerp(lerp(.64,.52,trot),.30,run);
    for(const k in OFF){const e=k[0],F=e==='F',sd=k[1]==='L'?1:-1,r=this.R[k],q=F?qf:qb,root=B['u'+k].position.clone().applyQuaternion(q).add(F?fp:B.body.position),ph=((this.ph+OFF[k])%1+1)%1,len=cyc*st*mv;let o,up=0,cu=0;
      if(ph<st){const f=ph/st;o=lerp(.5,-.5,f);cu=f>.75?(f-.75)*2.2*mv:0}else{const f=(ph-st)/(1-st);o=lerp(-.5,.5,f*f*(3-2*f));up=Math.sin(Math.pow(f,F?.75:.85)*Math.PI)*c.h*lerp(lerp(.12,.17,trot),.27,run)*mv*(liz?.5:1);cu=Math.sin(f*Math.PI)*lerp(.9,1.5,run)*mv+(1-f)*.5*mv}
      let x=J['f'+k][0]*lerp(1,.75,liz?0:run),y=J['f'+k][1]+up,z=J['f'+k][2]+o*len+(F?.06:-.10)*c.l*run*mv;const gy=s.gh?clamp(s.gh(x,z),-.3,.3):0;y+=gy;
      if(F&&(ant||str)){const l=K==='deer'?ant*.55:K==='wolf'?Math.sin(clamp((this.atk-.24)/.30)*Math.PI)*(sd>0?.34:.22):0;y+=l*c.h;z+=l*c.h*.5+str*.18;cu+=l*2}else if(!F)z+=str*.04-ant*.03;
      if(dn){const rx=J['f'+k][0]*(sd*(s.side||1)>0?1.0:1.25);x=lerp(x,rx,dn);y=lerp(y,J['f'+k][1]+c.h*(F?.16:.10),dn);z=lerp(z,J['f'+k][2]+(F?.10:-.06)*c.l,dn);cu=lerp(cu,.7,dn)}
      const T=V(x,y,z),pole=V(liz?sd*1.6:0,liz?.7:0,F?1:-1),p0=V(liz?sd*1.6:0,liz?.7:0,F?1:-1);ik2(root,T,pole,r.A,r.B,U,W);basisQ(r.a,p0,U,pole,r.qu);basisQ(r.b,p0,W,pole,r.ql);
      B['u'+k].quaternion.copy(Qi.copy(q).invert().multiply(r.qu));B['l'+k].quaternion.copy(Qi.copy(r.qu).invert().multiply(r.ql));B['f'+k].quaternion.copy(Qi.copy(r.ql).invert()).multiply(Qf.setFromEuler(E.set(cu,0,0)))}
    if(sp>.6&&this.foot){const n=Math.floor(this.ph*(run>.5?1:2));if(n!==this.fn){this.fn=n;this.foot(run)}}}
}
