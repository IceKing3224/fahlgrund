// Tiere und Kreaturen: Modelle, Fell, Gangarten
import * as THREE from 'three';
import {clamp,lerp,smooth,damp,V,rng,noise3,triMat,tex,mergeGeos,tube,patch} from './core.js';
import {cap,ell,cut,mesh} from './sdf.js';
import {ik2,basisQ} from './humanoid.js';
const QB=['body','fore','neck','head','jaw','tail','uFL','lFL','fFL','uFR','lFR','fFR','uHL','lHL','fHL','uHR','lHR','fHR'];
const QP={fore:'body',neck:'fore',head:'neck',jaw:'head',tail:'body'};for(const s of['L','R']){QP['uF'+s]='fore';QP['uH'+s]='body';for(const e of['F','H']){QP['l'+e+s]='u'+e+s;QP['f'+e+s]='l'+e+s}}
// Maße je Tier: h = Rückenhöhe, l = Rumpflänge
export const KIND={
 deer:{name:'Dämmerhirsch',hp:45,speed:8.6,walk:1.2,h:1.18,l:.95,w:.17,chest:.24,belly:.19,rump:.21,neck:[.40,.42],nr:[.115,.075],head:.30,snout:[.055,.034],leg:[.056,.026,.021],hoof:1,col:['#6e5540','#8a7560','#3c2e26'],ears:.13,tail:.14,fur:.019,mane:.05,drops:{meat:3,hide:2,bone:1},r:.55,antlers:1},
 boar:{name:'Borstenkeiler',hp:85,speed:6.8,walk:1.0,h:.86,l:.92,w:.23,chest:.30,belly:.27,rump:.25,neck:[.03,.28],nr:[.235,.19],head:.36,snout:[.125,.062],leg:[.072,.034,.03],hoof:1,col:['#3a2e28','#4c3c32','#1e1816'],ears:.10,tail:.22,fur:.05,mane:.16,drops:{meat:4,hide:2,bone:1},r:.6,tusks:1,dmg:16},
 wolf:{name:'Aschenwolf',hp:60,speed:7.6,walk:1.4,h:.86,l:.88,w:.15,chest:.205,belly:.15,rump:.165,neck:[.17,.27],nr:[.125,.095],head:.27,snout:[.050,.034],leg:[.056,.030,.027],col:['#4a4b4e','#6e6a64','#232428'],ears:.10,tail:.46,fur:.062,mane:.115,drops:{meat:1,hide:2,bone:2},r:.5,dmg:11,glow:1}};
const cache={};
function make(kind){if(cache[kind])return cache[kind];const c=KIND[kind],L=c.l/2,H=c.h,J={body:[0,H-c.belly*.9,-L*.55],fore:[0,H-c.chest*.85,L*.45]};
  J.neck=[0,H-c.chest*.45,L*.82];J.head=[0,J.neck[1]+c.neck[0],J.neck[2]+c.neck[1]];J.jaw=[0,J.head[1]-.02,J.head[2]+.04];J.tail=[0,H-.09,-L-c.rump*.62];
  for(const[s,m]of[['L',1],['R',-1]]){const x=m*c.w*.78;J['uF'+s]=[x,H-c.chest*1.15,L*.72];J['lF'+s]=[x*1.02,H*.42,L*.66];J['fF'+s]=[x*1.02,H*.075,L*.72];J['uH'+s]=[x*.95,H-c.rump*.95,-L*.80];J['lH'+s]=[x*1.02,H*.43,-L*.98];J['fH'+s]=[x*1.02,H*.075,-L*.92]}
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
    const e=c.ears;P.push(cap([m*c.snout[0]*1.05,D[1]+c.snout[0]*1.0,D[2]-.01],[m*(c.snout[0]*(kind==='wolf'?1.35:1.6)+(kind==='wolf'?0:e*.75)),D[1]+c.snout[0]*1.1+e*(kind==='wolf'?.95:.45),D[2]-.045],.028,.007,'head',{k:.014,sq:[1,.6]}))}
  const T=J.tail;P.push(cap(T,[0,T[1]-c.tail*(kind==='deer'?.55:.72),T[2]-c.tail*.60],kind==='wolf'?.042:.024,kind==='wolf'?.022:.010,'tail',{k:.03}));
  const[a,b,d]=c.col.map(h=>new THREE.Color(h));const color=(x,y,z,nx,ny)=>{const n=noise3(x*9,y*9,z*9)*.6+noise3(x*30,y*30,z*30)*.4;let t=smooth(.25,-.75,ny+(n-.5)*.5);const o=a.clone().lerp(b,t);const legs=smooth(H*.46,H*.22,y);o.lerp(d,legs*.85);o.lerp(d,smooth(D[2]+sn*.45,D[2]+sn*.88,z)*.8);if(ny>.55&&y>H*.7)o.lerp(d,.35);o.multiplyScalar(.7+.6*n);return[o.r,o.g,o.b]};
  const g=mesh(P,{cell:kind==='boar'?.0145:.0125,bones:QB,color,disp:(x,y,z)=>(noise3(x*24,y*24,z*12)-.5)*.007});
  // Fellsträhnen auf zufällig gewählten Netzpunkten
  const R=rng(9),p=g.attributes.position,nn=g.attributes.normal,cc=g.attributes.color,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,o={p:[],n:[],c:[],s:[],w:[],i:[]},v=V(),n=V(),dir=V(),t=V();const cnt=kind==='deer'?2600:3600;
  for(let q=0;q<cnt;q++){const i=R()*p.count|0;v.fromBufferAttribute(p,i);n.fromBufferAttribute(nn,i);if(v.y<H*.34||v.z>D[2]+sn*.12)continue;const top=smooth(.35,.95,n.y)*smooth(.10,.0,Math.abs(v.x))*smooth(-L*.4,L*.3,v.z),ruff=smooth(L*.35,L*.8,v.z)*smooth(D[2]+.02,D[2]-.1,v.z),tl=v.z<T[2]-.01?1:0;let len=c.fur*(.6+R()*.8)+c.mane*Math.max(top,ruff*.6)*(.6+R()*.6)+(tl?(kind==='wolf'?.09:.05):0);const w=len*.085+.0022;
    dir.copy(n).multiplyScalar(kind==='boar'&&top>.3?.85:.42).add(V(0,-.42*(1-top),-.85)).add(V(R()-.5,R()-.5,R()-.5).multiplyScalar(.5)).normalize();t.crossVectors(dir,n).normalize();const B=o.p.length/3,f0=.55+R()*.75;
    for(let k=0;k<3;k++){const f=k/2,e=w*(1-f*.95);const x=v.x+dir.x*len*f,y=v.y+dir.y*len*f-len*f*f*.18,z=v.z+dir.z*len*f;for(const m of[-1,1]){o.p.push(x+t.x*e*m,y+t.y*e*m,z+t.z*e*m);o.n.push(n.x,n.y,n.z);const g2=f0*(.62+.7*f);o.c.push(cc.getX(i)*g2,cc.getY(i)*g2,cc.getZ(i)*g2);o.s.push(si.getX(i),si.getY(i),si.getZ(i),si.getW(i));o.w.push(sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i))}if(k)o.i.push(B+k*2-2,B+k*2-1,B+k*2,B+k*2-1,B+k*2+1,B+k*2)}}
  const fur=new THREE.BufferGeometry();for(const[k,A,z]of[['position',o.p,3],['normal',o.n,3],['color',o.c,3],['skinWeight',o.w,4]])fur.setAttribute(k,new THREE.Float32BufferAttribute(A,z));fur.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(o.s,4));fur.setIndex(o.i);
  const mat=triMat({map:'fur',scale:3.2,vertexColors:true,color:new THREE.Color(2.7,2.7,2.7),roughness:.95,rim:.8}),fm=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.9,color:new THREE.Color(1.15,1.15,1.15)});
  // Augen, Geweih, Hauer
  const ex=[],em=c.glow?new THREE.MeshStandardMaterial({color:0x1a1408,emissive:0xffb040,emissiveIntensity:2.6,roughness:.2}):new THREE.MeshStandardMaterial({color:0x080605,roughness:.12});const at=(g3,m,b2='head')=>{const j=J[b2];g3.translate(-j[0],-j[1],-j[2]);ex.push([g3,m,b2])};
  for(const m of[-1,1]){const e=new THREE.SphereGeometry(kind==='deer'?.016:.0125,12,10);e.translate(m*c.snout[0]*1.0,D[1]+c.snout[0]*.40,D[2]+sn*.22);at(e,em)}
  const bone=triMat({map:'bark',scale:3,color:0xcdbda4,roughness:.6});
  if(c.antlers){const gs=[];for(const m of[-1,1]){const p0=V(m*.045,D[1]+.07,D[2]-.02),pt=(x,y,z)=>V(m*x,D[1]+y,D[2]+z);const main=[p0,pt(.12,.20,-.10),pt(.24,.36,-.16),pt(.29,.54,-.10),pt(.25,.70,.0)];gs.push(tube(main,t=>.021*(1-t*.75),7));for(const[i,x,y,z]of[[1,.13,.30,.12],[2,.30,.46,.06],[2,.36,.44,-.24],[3,.38,.66,-.10],[3,.22,.68,-.18]])gs.push(tube([main[i],main[i].clone().lerp(pt(x,y,z),.55).add(V(0,-.02,.01)),pt(x,y,z)],t=>.013*(1-t*.85),5))}at(mergeGeos(gs),bone)}
  if(c.tusks){const gs=[];for(const m of[-1,1])gs.push(tube([V(m*.045,D[1]-.10,D[2]+.25),V(m*.085,D[1]-.075,D[2]+.29),V(m*.095,D[1]-.01,D[2]+.29)],t=>.014*(1-t*.85),6));at(mergeGeos(gs),new THREE.MeshStandardMaterial({color:0xcfc2a4,roughness:.4}))}
  {const ns=new THREE.SphereGeometry(c.snout[1]*.62,10,8);ns.scale(1.15,.85,.8);ns.translate(0,D[1]-.055*(sn/.3)+c.snout[1]*.35,D[2]+sn*.86+c.snout[1]*.62);at(ns,new THREE.MeshStandardMaterial({color:0x100d0c,roughness:.35}))}
  return cache[kind]={g,fur,mat,fm,ex,J,c}}
export function buildBeast(kind){const M=make(kind),J=M.J,g=new THREE.Group(),bones=QB.map(n=>{const b=new THREE.Bone();b.name=n;return b}),B=Object.fromEntries(bones.map(b=>[b.name,b]));for(const n of QB){const p=QP[n],a=J[n],c=p?J[p]:[0,0,0];B[n].position.set(a[0]-c[0],a[1]-c[1],a[2]-c[2]);(p?B[p]:g).add(B[n])}g.updateMatrixWorld(true);const sk=new THREE.Skeleton(bones);
  for(const[q,m,cs]of[[M.g,M.mat,true],[M.fur,M.fm,false]]){const s=new THREE.SkinnedMesh(q,m);s.castShadow=cs;s.receiveShadow=true;s.frustumCulled=false;s.bind(sk,new THREE.Matrix4());g.add(s)}
  for(const[q,m,b]of M.ex){const s=new THREE.Mesh(q,m);s.castShadow=true;B[b].add(s)}g.userData={B,J,rig:new QuadRig(B,J,M.c,kind)};return g}
const E=new THREE.Euler(),Qi=new THREE.Quaternion();
class QuadRig{constructor(B,J,c,kind){this.B=B;this.J=J;this.c=c;this.kind=kind;this.ph=0;this.t=Math.random()*20;this.spd=0;this.graze=0;this.atk=0;this.flinch=0;this.R={};this.Q={body:new THREE.Quaternion(),fore:new THREE.Quaternion()};const D=(a,b)=>V(J[b][0]-J[a][0],J[b][1]-J[a][1],J[b][2]-J[a][2]);
    for(const e of['F','H'])for(const s of['L','R']){const a=D('u'+e+s,'l'+e+s),b=D('l'+e+s,'f'+e+s);this.R[e+s]={a:a.clone().normalize(),b:b.clone().normalize(),A:a.length(),B:b.length(),qu:new THREE.Quaternion(),ql:new THREE.Quaternion()}}}
  attack(){this.atk=1}
  update(dt,s){const B=this.B,J=this.J,c=this.c;this.t+=dt;this.spd=damp(this.spd,s.speed,8,dt);const sp=this.spd,run=smooth(c.walk*1.6,c.speed*.75,sp),mv=smooth(.05,.6,sp);this.graze=damp(this.graze,s.graze||0,2.5,dt);this.atk=Math.max(0,this.atk-dt*2.2);this.flinch=damp(this.flinch,0,6,dt);
    const cyc=c.h*lerp(1.05,2.6,run);this.ph=(this.ph+sp/cyc*dt)%1;const P=this.ph*Math.PI*2,br=Math.sin(this.t*1.9),at=Math.sin(Math.min(1,(1-this.atk)*2)*Math.PI)*(this.atk>0?1:0);
    const bob=(Math.sin(P*2)*.012*(1-run)+Math.sin(P)*.055*run)*mv,pitch=Math.sin(P+1)*.09*run*mv-at*.10;
    B.body.position.set(J.body[0],J.body[1]+bob+br*.004-(s.crouch||0)*.1,J.body[2]+at*.12);B.body.quaternion.setFromEuler(E.set(pitch+(s.tilt||0),(s.bend||0)*-.15,Math.sin(P)*.02*mv,'YXZ'));B.fore.quaternion.setFromEuler(E.set(-pitch*1.1-run*.03,(s.bend||0)*.3,0,'YXZ'));
    const gz=this.graze,low=this.kind==='boar'?.35:1;B.neck.quaternion.setFromEuler(E.set(gz*1.45*low+run*.35*(this.kind==='deer'?.7:.25)-at*.25-this.flinch*.4+(s.alert||0)*-.12,(s.look||0)*.5+(s.bend||0)*.3,0,'YXZ'));B.head.quaternion.setFromEuler(E.set(gz*-.35*low+Math.sin(this.t*3)*.03*gz-run*.25+at*(this.kind==='boar'?-.6:.2),(s.look||0)*.5,Math.sin(this.t*.7)*.04,'YXZ'));B.jaw.quaternion.setFromEuler(E.set((this.kind==='wolf'?at*.55+run*.14:0)+gz*(.05+.05*Math.sin(this.t*7)),0,0));B.tail.quaternion.setFromEuler(E.set(-run*.7+(s.alert||0)*-.5,Math.sin(this.t*2.3)*.16,0));
    const qb=this.Q.body.copy(B.body.quaternion),qf=this.Q.fore.copy(qb).multiply(B.fore.quaternion),fp=B.fore.position.clone().applyQuaternion(qb).add(B.body.position),U=V(),W=V();
    const OFF={FL:lerp(.0,.08,run),FR:lerp(.5,.0,run),HL:lerp(.75,.52,run),HR:lerp(.25,.60,run)},st=lerp(.62,.36,run);
    for(const k in OFF){const e=k[0],sd=k[1]==='L'?1:-1,r=this.R[k],q=e==='F'?qf:qb,root=B['u'+k].position.clone().applyQuaternion(q).add(e==='F'?fp:B.body.position),ph=(this.ph+OFF[k])%1,len=cyc*st*mv;let o,up=0;if(ph<st)o=lerp(.5,-.5,ph/st);else{const f=(ph-st)/(1-st);o=lerp(-.5,.5,smooth(0,1,f));up=Math.sin(f*Math.PI)*c.h*lerp(.11,.26,run)*mv}
      const x=J['f'+k][0]*lerp(1,.8,run),z=J['f'+k][2]+o*len+at*.05,gy=s.gh?clamp(s.gh(x,z),-.3,.3):0;const T=V(x,J['f'+k][1]+up+gy,z);const pole=V(0,0,e==='F'?1:-1),p0=pole;ik2(root,T,pole,r.A,r.B,U,W);basisQ(r.a,p0,U,pole,r.qu);basisQ(r.b,p0,W,pole,r.ql);
      B['u'+k].quaternion.copy(Qi.copy(q).invert().multiply(r.qu));B['l'+k].quaternion.copy(Qi.copy(r.qu).invert().multiply(r.ql));B['f'+k].quaternion.copy(Qi.copy(r.ql).invert()).multiply(new THREE.Quaternion().setFromEuler(E.set(up*3.2,0,0)))}}
}
