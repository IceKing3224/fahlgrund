// Menschliche Figur: Körper, Gesicht, Haare, Kleidung und Bewegungen – vollständig prozedural
import * as THREE from 'three';
import {clamp,lerp,smooth,damp,V,rng,noise3,triMat,patch,tex,mergeGeos,paint,tube} from './core.js';
import {cap,ell,cut,mesh,box} from './sdf.js';
export const BONES=['hips','spine','chest','neck','head','uaL','faL','haL','uaR','faR','haR','thL','shL','ftL','thR','shR','ftR'];
const PAR={spine:'hips',chest:'spine',neck:'chest',head:'neck',uaL:'chest',faL:'uaL',haL:'faL',uaR:'chest',faR:'uaR',haR:'faR',thL:'hips',shL:'thL',ftL:'shL',thR:'hips',shR:'thR',ftR:'shR'};
const fem=k=>k.form==='f'&&!k.husk;
function joints(k){const f=fem(k),w=f?lerp(.136,.158,k.statur)+k.build*.012:lerp(.152,.190,k.statur)+k.build*.018;const J={hips:[0,.98,0],spine:[0,1.12,0],chest:[0,1.29,-.01],neck:[0,1.5,-.022],head:[0,1.585,-.005]};
  for(const[s,m]of[['L',1],['R',-1]]){J['ua'+s]=[m*w,1.435,-.02];J['fa'+s]=[m*(w+.178),1.222,-.02];J['ha'+s]=[m*(w+.342),1.026,-.005];J['th'+s]=[m*(f?.099:.093),.93,0];J['sh'+s]=[m*.103,.5,.012];J['ft'+s]=[m*.108,.095,-.02]}return J}
export const DEFAULT_LOOK={name:'Namenlos',form:'m',origin:'jaeger',height:1,build:.4,statur:.6,skin:'#b98d72',face:.4,jaw:.36,cheek:.5,brow:.5,nose:.5,noseW:.5,lips:.45,eyes:.5,eyeColor:'#6c8a8c',ears:0,hair:'back',hairColor:'#3a2a20',beard:'none',paint:'none',paintColor:'#5a1c18',scar:0,outfit:'jaeger',c1:'#5a5344',c2:'#46342a',hood:0,cloak:1};
export const FORMS=[['m','Männlich'],['f','Weiblich']];
export const HAIRS=[['none','Kahl'],['short','Kurz'],['back','Zurückgekämmt'],['shoulder','Schulterlang'],['wild','Wild'],['hawk','Irokese'],['tail','Zopf'],['long','Lang und offen'],['braid','Flechtzopf'],['bun','Knoten']];
export const BEARDS=[['none','Keiner'],['stubble','Stoppeln'],['full','Vollbart'],['long','Langbart'],['mustache','Schnauzer'],['goatee','Kinnbart']];
export const PAINTS=[['none','Keine'],['band','Augenband'],['claws','Klauen'],['half','Halbseite'],['rune','Rune'],['tears','Tränen']];
export const OUTFITS=[['wanderer','Wanderer'],['jaeger','Jäger'],['soeldner','Söldner'],['pilger','Pilger']];
const HY=1.668,HZ=.012;
const mir=(f)=>[...f(1,'L'),...f(-1,'R')];
const C=h=>new THREE.Color(h);
// ---- Gesicht ---------------------------------------------------------------
function headPrims(k){const p=[],F=fem(k),fw=lerp(.92,1.09,k.face)*(F?.945:1),jw=lerp(.84,1.2,k.jaw)*(F?.70:.96),bo=k.husk?1:0;const H=(x,y,z)=>[x,y+HY,z+HZ];
  p.push(ell(H(0,.046,-.018),[.0755*fw,.092,.096],'head'));
  p.push(ell(H(0,-.018,.030),[(F?.0545:.0575)*fw,F?.079:.085,F?.0570:.060],'head',{k:.03}));
  p.push(ell(H(0,.062,.030),[.056*fw,.046,.052],'head',{k:.03})); // Stirn
  p.push(cap([0,1.42,-.025],[0,1.60,-.008],(F?.049:.060)+k.build*.008-bo*.014,(F?.042:.051)+k.build*.006-bo*.012,'neck',{k:.03}));
  p.push(...mir((s)=>[
    cap(H(s*.0455*fw*jw,-.050,.0),H(s*.016*jw,-.092,.058),.0165,F?.0135:.0150,'head',{k:.03}),
    ell(H(s*(F?.0395:.0415)*fw,-.017,.0605),F?[.0205,.0165,.0185]:[.0215,.0145,.020],'head',{k:F?.032:.024,rot:[0,s*.5,s*-.25]}),
    ell(H(s*(F?.0325:.029),F?-.036:-.048,F?.0555:.058),F?[.0185,.027,.0185]:[.0145,.024,.0145],'head',{k:F?.036:.03}),
    ell(H(s*.0305,.0085,.0955),[.0185,.0125,.0155],'head',{sub:1,k:.016}),
    cap(H(s*.045*fw,.0275,.066),H(s*.010,.0245,.0855),.0065+.004*k.brow-F*.0026,.0075+.004*k.brow-F*.0034,'head',{k:.014}),
    ell(H(s*.0765*fw,.004,-.010),[.0075,.0265,.0165],'head',{k:.010,rot:[-.15,s*.38,s*.1]}),
    ell(H(s*.0835*fw,.007,-.004),[.0050,.0165,.009],'head',{sub:1,k:.006,rot:[-.15,s*.38,s*.1]}),
  ]));
  if(k.ears>.02)p.push(...mir(s=>[cap(H(s*.081*fw,.014,-.018),H(s*(.088+.02*k.ears)*fw,.03+.055*k.ears,-.035-.03*k.ears),.0085,.0025,'head',{k:.012})]));
  if(bo)p.push(...mir(s=>[ell(H(s*.052,-.045,.05),[.016,.028,.02],'head',{sub:1,k:.02})]));
  const nl=lerp(.86,1.18,k.nose)*(F?.9:1),nw=lerp(.8,1.35,k.noseW)*(F?.82:1);
  p.push(cap(H(0,.018,.083),H(0,-.0205,.0985+.0085*nl),.0062*nw,.0083*nw,'head',{k:.012}));
  p.push(ell(H(0,-.0245,.0985+.006*nl),[.0088*nw,.0074,.0088],'head',{k:.008}));
  p.push(...mir(s=>[ell(H(s*.0098*nw,-.0262,.0935),[.0062,.0060,.0082],'head',{k:.006}),ell(H(s*.0062*nw,-.0335,.0985),[.0030,.0034,.0045],'head',{sub:1,k:.003})]));
  const lp=lerp(.75,1.35,k.lips)*(F?1.2:1);
  p.push(ell(H(0,-.0575,.0715),[F?.026:.032,F?.019:.021,.0180],'head',{k:.022}));
  p.push(...mir(s=>[cap(H(s*(F?.0205:.0245),-.0570,F?.0795:.0770),H(s*.004,-.0518,.0870),.0022*lp,.0044*lp,'head',{k:.005})]));
  p.push(cap(H(F?-.0105:-.0145,-.0622,.0815),H(F?.0105:.0145,-.0622,.0815),.0046*lp,.0046*lp,'head',{k:.006}));
  p.push(ell(H(0,-.0570,.0940),[F?.0215:.0265,.0009,.0085],'head',{sub:1,k:.0035}));
  p.push(ell(H(0,-.093,.062),[(F?.0185:.021)*jw,F?.0130:.0165,F?.0155:.018],'head',{k:.02}));
  // Lider
  const eo=lerp(.0033,.0055,k.eyes)*(bo?1.2:F?1.18:1);
  p.push(...mir(s=>[ell(H(s*.0310,.0072,.0725),[.0163,.0150,.0150],'head',{k:.005}),ell(H(s*.0312,.0060,.0880),[.0128,eo,.0125],'head',{sub:1,k:.0028})]));
  return p}
function headGeo(k,cell){const F=fem(k)?1:0,sk=C(k.skin),hc=C(k.hairColor),cr=(k.husk?.0:1),scalp=k.hair!=='none'&&!k.husk;
  return mesh(headPrims(k),{cell,bones:BONES,sym:1,soft:.03,color:(X,Y,Z)=>{const x=Math.abs(X),y=Y-HY,z=Z-HZ;let r=sk.r,g=sk.g,b=sk.b;const mul=(a,c,d,t)=>{r*=lerp(1,a,t);g*=lerp(1,c,t);b*=lerp(1,d,t)};
      const blob=(cx,cy,cz,R)=>clamp(1-Math.hypot(x-cx,y-cy,z-cz)/R);
      const n=noise3(X*60,Y*60,Z*60);mul(.86,.82,.80,n*(F?.18:.35));
      mul(1.08,.72,.66,blob(.042,-.02,.065,.034)*.8*cr);mul(1.05,.70,.64,blob(0,-.024,.11,.022)*.8*cr);mul(1.1,.72,.66,blob(.085,0,-.01,.035)*.7*cr);
      mul(.62,.50,.50,blob(.031,.007,.088,.024)*(.75+.5*(1-cr)));
      const lip=clamp(1.5-Math.hypot(x/(F?.0235:.0275),(y+.0572)/(F?.0112:.0098))*1.25)*(z>.07?1:0);mul(F?.98:.92,F?.42:.52,F?.44:.50,lip*.95);if(F){const l=smooth(.0032,.0008,Math.abs(y-.0072-.0062*Math.sqrt(Math.max(0,1-((x-.0315)/.0150)**2))))*smooth(.0165,.0135,Math.abs(x-.032))*(z>.055?1:0);mul(.16,.12,.12,l)}
      const brow=smooth(F?.0046:.0065,F?.0014:.0025,Math.abs(y-(F*.0022+.0255+.13*Math.min(x,.034)-Math.max(0,x-.034)*.30)))*smooth(.007,.012,x)*smooth(.053,.044,x)*(z>.045?1:0);if(cr&&brow>0){r=lerp(r,hc.r*.7,brow*.88);g=lerp(g,hc.g*.7,brow*.88);b=lerp(b,hc.b*.7,brow*.88)}
      if(k.beard!=='none'){const q=smooth(-.028,-.05,y)*smooth(.02,.045,z)+smooth(-.02,-.045,y)*smooth(-.02,.0,z)*smooth(.04,.055,x);const m=clamp(q)*(1-lip)*smooth(-.125,-.105,y)*(k.beard==='stubble'||k.beard==='full'||k.beard==='long'?.6:k.beard==='goatee'?.6*smooth(.03,.02,x):.6*smooth(-.052,-.045,y)*smooth(.034,.026,x));r=lerp(r,hc.r*.6,m);g=lerp(g,hc.g*.6,m);b=lerp(b,hc.b*.6,m)}
      if(scalp){const hl=.060+.02*smooth(.03,.06,x)-(z<.045?.05:0)-(z<-.01?.075:0);let m=smooth(hl-.008,hl+.008,y);if(k.hair==='hawk')m*=smooth(.034,.02,x)*.9+.28;if(k.hair==='short')m*=.9;const hs=k.hair==='hawk'||k.hair==='short'?.4:.62;r=lerp(r,hc.r*hs,m);g=lerp(g,hc.g*hs,m);b=lerp(b,hc.b*hs,m)}
      return[r,g,b]}})}
function skinMat(k){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:k.husk?.75:.56});const pid={none:0,band:1,claws:2,half:3,rune:4,tears:5}[k.paint]||0;
  const u={uP:{value:new THREE.Vector4(pid,k.scar?1:0,k.husk?1:0,0)},uPC:{value:C(k.paintColor)},tL:{value:tex.leatherN}};m.userData.u=u;
  return patch(m,'skin',s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vR;varying mat3 vTR;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;vTR=normalMatrix*mat3(skinMatrix);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vR;varying mat3 vTR;uniform vec4 uP;uniform vec3 uPC;uniform sampler2D tL;
    float hsk(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nsk(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsk(i),hsk(i+vec2(1,0)),f.x),mix(hsk(i+vec2(0,1)),hsk(i+vec2(1,1)),f.x),f.y);}
    float ln(vec2 p,vec2 a,vec2 b,float w){vec2 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return smoothstep(w,w*.55,length(q-d*h)*(1.+.8*abs(h-.5)));}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      {vec3 q=vR-vec3(0.,${HY},${HZ});float f=step(.03,q.z),m=0.;float n=nsk(q.xy*420.)*.5+nsk(q.xy*1100.)*.5,e=nsk(q.xy*170.);
       if(uP.x>.5&&f>.5){
        if(uP.x<1.5)m=smoothstep(.0165+e*.004,.0145+e*.003,abs(q.y-.006+abs(q.x)*.05));
        else if(uP.x<2.5){for(int i=0;i<3;i++){float k=float(i)*.0125;m=max(m,ln(q.xy,vec2(-.052+k,.052-k*.3),vec2(-.012+k*1.1,-.062+k*.3),.0036));}}
        else if(uP.x<3.5)m=smoothstep(-.002,.003,q.x+(e-.5)*.008)*smoothstep(-.108,-.095,q.y);
        else if(uP.x<4.5){m=ln(q.xy,vec2(0.,.078),vec2(0.,.036),.0026);m=max(m,ln(q.xy,vec2(0.,.068),vec2(.014,.057),.0024));m=max(m,ln(q.xy,vec2(0.,.068),vec2(-.014,.057),.0024));m=max(m,ln(q.xy,vec2(-.010,.045),vec2(.010,.045),.0024));}
        else {m=max(ln(vec2(abs(q.x),q.y),vec2(.031,.0),vec2(.033,-.062),.0042),smoothstep(.013,.010,length((vec2(abs(q.x),q.y)-vec2(.031,.007))*vec2(.62,1.))));}
        m*=.70+.35*n;m=clamp(m,0.,1.);}
       diffuseColor.rgb=mix(diffuseColor.rgb,uPC,m*.92);
       if(uP.y>.5&&f>.5){float s=ln(q.xy+vec2((e-.5)*.003,0.),vec2(.040,.050),vec2(.026,-.040),.0024);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,.72,.68)+.03,s);}
       if(uP.z>.5){float v=smoothstep(.06,.0,abs(nsk(vR.xy*38.+vR.z*30.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.10,.09),v*.7);}}`)
    .replace('#include <normal_fragment_maps>','{vec3 p=vR*13.;vec2 a=texture2D(tL,p.xy).xy*2.-1.;normal=normalize(normal+vTR*vec3(a,0.)*.16);}')
    .replace('#include <opaque_fragment>','{float ndv=saturate(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*vec3(1.,.42,.3)*pow(1.-ndv,2.5)*.22*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03)));}\n#include <opaque_fragment>')})}
function eyeTex(k){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=rng(4);g.fillStyle=k.husk?'#0b1513':'#b9aea4';g.fillRect(0,0,256,256);
  if(!k.husk){g.strokeStyle='rgba(150,50,40,.18)';for(let i=0;i<40;i++){const a=R()*6.28;g.beginPath();g.moveTo(128+Math.cos(a)*120,128+Math.sin(a)*120);g.lineTo(128+Math.cos(a+.1)*70,128+Math.sin(a+.1)*70);g.stroke()}}
  const r=k.husk?46:60,col=k.husk?'#8ffff0':k.eyeColor;let gr=g.createRadialGradient(128,128,8,128,128,r);const cc=C(col);gr.addColorStop(0,col);gr.addColorStop(.75,'#'+cc.clone().multiplyScalar(.6).getHexString());gr.addColorStop(1,k.husk?'#0b1513':'#15100e');g.fillStyle=gr;g.beginPath();g.arc(128,128,r,0,7);g.fill();
  if(!k.husk){for(let i=0;i<90;i++){const a=R()*6.28;g.strokeStyle=i%2?'rgba(255,255,255,.14)':'rgba(0,0,0,.2)';g.beginPath();g.moveTo(128+Math.cos(a)*20,128+Math.sin(a)*20);g.lineTo(128+Math.cos(a)*r*.92,128+Math.sin(a)*r*.92);g.stroke()}g.fillStyle='#050404';g.beginPath();g.arc(128,128,24,0,7);g.fill();g.fillStyle='rgba(255,255,255,.8)';g.beginPath();g.arc(144,108,7,0,7);g.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
// ---- Haare: Strähnen werden über Schädel und Schultern "simuliert" ----------
const COL=[[[0,HY+.046,HZ-.018],[.0800,.0965,.1005]],[[0,HY-.02,HZ+.012],[.070,.085,.060]],[[0,1.54,-.02],[.066,.13,.066]],[[.115,1.435,-.02],[.13,.075,.095]],[[-.115,1.435,-.02],[.13,.075,.095]],[[0,1.31,-.012],[.165,.19,.128]]];
function strand(out,p,v,o){const n=o.seg||9,ds=o.len/n,pts=[],outs=[],q=V();for(let i=0;i<=n;i++){let nn=null;for(const[c,r]of COL){q.set((p.x-c[0])/r[0],(p.y-c[1])/r[1],(p.z-c[2])/r[2]);const l=q.length();const skull=c===COL[0][0];if(l<1+(o.lift||.0)||(skull&&!o.free&&p.y>HY+.004&&l<1.6)){const e=(1+(o.lift||0)*(skull&&!o.free?Math.min(1,.35+i/n*1.6):1))/l;p.set(c[0]+(p.x-c[0])*e,c[1]+(p.y-c[1])*e,c[2]+(p.z-c[2])*e)}if(l<1.35){q.set(q.x/r[0],q.y/r[1],q.z/r[2]).normalize();if(!nn)nn=q.clone();const d=v.dot(q);if(d<0)v.addScaledVector(q,-d)}}
    pts.push(p.clone());outs.push(nn||outs[outs.length-1]||V(0,0,1));v.y-=o.g*(1/n);if(o.wave){v.x+=Math.sin(i*1.9+o.ph)*o.wave;v.z+=Math.cos(i*1.6+o.ph)*o.wave}v.normalize();p.addScaledVector(v,ds)}
  ribbon(out,pts,outs,o)}
function ribbon(out,pts,outs,o){const n=pts.length-1,P=out.p,N=out.n,U=out.u,K=out.c,I=out.i;const t=V(),s=V(),u=V();for(let i=0;i<=n;i++){const a=pts[i],f=i/n;t.subVectors(pts[Math.min(n,i+1)],pts[Math.max(0,i-1)]).normalize();u.copy(outs[i]);s.crossVectors(t,u).normalize();u.crossVectors(s,t).normalize();const w=o.w*(o.even?Math.min(1,.25+Math.min(f,1-f)*9):f<.15?.75+f*1.7:Math.pow(1-(f-.15)/.85,.7)+.04);const b=P.length/3;
    const Q=[[-1,0,-1,.35],[0,.42,0,1],[1,0,1,.35],[0,-.25,0,-1]];for(let k=0;k<4;k++){const[e,h,x,y]=Q[k];P.push(a.x+s.x*e*w+u.x*h*w,a.y+s.y*e*w+u.y*h*w,a.z+s.z*e*w+u.z*h*w);const nx=s.x*x*.75+u.x*y,ny=s.y*x*.75+u.y*y,nz=s.z*x*.75+u.z*y,l=Math.hypot(nx,ny,nz);N.push(nx/l,ny/l,nz/l);U.push(k*.25+o.ph,f);const g=o.shade*(.55+.6*f);K.push(g,g,g)}
    if(i)for(let k=0;k<4;k++){const c=b-4+k,d=b-4+(k+1)%4;I.push(c,c+4,d,d,c+4,d+4)}}}
const buf=()=>({p:[],n:[],u:[],c:[],i:[]});
function bufGeo(o){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(o.c,3));g.setIndex(o.i);return g}
function hairGeo(k){const R=rng(21),o=buf(),st=k.hair;if(st!=='none'){const n={short:420,back:300,shoulder:330,wild:300,hawk:150,tail:300,long:380,braid:320,bun:320}[st],nf=st==='hawk'||st==='short'?0:44;
    // Die letzten nf Strähnen sitzen dicht am Stirnansatz und schließen ihn
    for(let i=0;i<n+nf;i++){const y=1-(i+.5)/n*1.35,a=i*2.39996+R()*.3,r=Math.sqrt(Math.max(0,1-y*y));let d=V(Math.cos(a)*r,y,Math.sin(a)*r);if(i>=n){const f=(i-n+.5)/nf*2-1,q=.24+(i%3)*.13+R()*.05;d=V(f*.62,q,0);d.z=Math.sqrt(1-d.x*d.x-q*q)}const X=Math.abs(d.x)*.08,Y=d.y*.0965+.046,Z=d.z*.1-.018;
      const line=.060+.02*smooth(.03,.06,X)-(Z<.045?.05:0)-(Z<-.01?.085:0);if(Y<line+(i>=n?-.004:.004))continue;if(st==='hawk'&&X>.02)continue;
      const p=V(d.x*.0775,HY+Y*.985,HZ+Z*.985);const sh=.75+R()*.5,ph=R()*9;let v,q;
      if(st==='short'){v=V(d.x*.55+(R()-.5)*.3,.15,d.z>.3?.55:-.35).addScaledVector(d,.35);q={len:.034+R()*.016,w:.0095,g:1.6,lift:.03,seg:5,free:1}}
      else if(st==='back'){v=V(d.x*.18,.42*(d.z>0?1:-.2),-1);q={len:.13+R()*.05,w:.0125,g:4,lift:.03+R()*.06}}
      else if(st==='shoulder'){const sd=d.x+.012>0?1:-1;v=V(sd*(.9-Math.abs(d.x)*.5),.15,d.z>.45?-.25:-.35-(.4*(1-Math.abs(d.x))));q={len:.25+R()*.07,w:.0135,g:7,lift:.03+R()*.08,seg:13,wave:.09}}
      else if(st==='long'){const sd=d.x+.014>0?1:-1;v=d.z<-.15?V(d.x*.7+(R()-.5)*.35,.1,-.6):V(sd*(.95-Math.abs(d.x)*.5),.2,d.z>.45?-.3:-.4-(.45*(1-Math.abs(d.x))));q={len:.38+R()*.09,w:.0135,g:7.5,lift:.03+R()*.09,seg:17,wave:.055}}
      else if(st==='wild'){v=V(d.x+(R()-.5)*.8,d.y*.6+(R()-.2)*.5,d.z*.55+(R()-.6)*.8);q={len:.085+R()*.06,w:.0125,g:2.6,lift:.05+R()*.1,wave:.16,free:1}}
      else if(st==='hawk'){v=V((R()-.5)*.25,1,-.55);q={len:.085+R()*.03-(1-d.y)*.02,w:.011,g:.8,lift:.02,free:1}}
      else{v=V(d.x*-.1,.3*(d.z>0?1:-.6),-1);q={len:.115,w:.0125,g:.9,lift:.03+R()*.03}}
      strand(o,p,v.normalize(),{...q,shade:sh,ph})}
    if(st==='braid'){const c=t=>V(Math.sin(t*3)*.006,HY-.01-t*.30,HZ-.108-.012*Math.sin(t*3.1)-(t<.12?(.12-t)*-.1:0));for(let s=0;s<3;s++)for(let j=0;j<7;j++){const pts=[],outs=[],a=j/7*6.283,rr=j?.0062:0;for(let i=0;i<=46;i++){const t=i/46,q=c(t),w=t*30+s*2.0944,f=1.12-.62*t;q.x+=Math.sin(w)*.0135*f+Math.cos(a)*rr*f;q.z+=Math.sin(w*2)*.0065*f+Math.sin(a)*rr*f;pts.push(q);outs.push(V(Math.cos(a)*.7,0,Math.sin(a)-.35).normalize())}ribbon(o,pts,outs,{w:.0068,even:1,shade:.72+R()*.45,ph:R()*9})}
      for(let i=0;i<26;i++){const a=R()*6.28;strand(o,c(1).add(V(Math.cos(a)*.006,.012,Math.sin(a)*.006)),V(Math.cos(a)*.3,-1,Math.sin(a)*.3).normalize(),{len:.055+R()*.02,w:.005,g:1,free:1,lift:-.4,seg:5,shade:.75+R()*.4,ph:R()*9})}}
    if(st==='bun')for(let i=0;i<64;i++){const pts=[],outs=[],c=V(0,HY+.062,HZ-.128),b=(R()-.5)*4.7,r=.036*Math.cos(b*.6)+.002,p0=R()*6.28,l=2.6+R()*2.4,tl=.35+R()*.25;for(let j=0;j<=14;j++){const a=p0+j/14*l,n=V(Math.cos(a)*Math.cos(b*.6),Math.sin(a)*Math.cos(b*.6),-Math.sin(b*.6)-.1*Math.sin(a*tl)).normalize();pts.push(c.clone().add(V(n.x*(r+.004),n.y*(r+.004),n.z*.034)));outs.push(n)}ribbon(o,pts,outs,{w:.0088,even:1,shade:.7+R()*.5,ph:R()*9})}
    if(st==='tail')for(let i=0;i<34;i++){const a=R()*6.28,r=.014*Math.sqrt(R());strand(o,V(Math.cos(a)*r,HY+.055+Math.sin(a)*r,HZ-.118),V(Math.cos(a)*.18,.35,-1).normalize(),{len:.26+R()*.06,w:.0115,g:4.6,lift:.09,seg:13,wave:.05,shade:.75+R()*.5,ph:R()*9})}}
  const b=k.beard;if(b&&b!=='none'&&b!=='stubble'){const n=b==='mustache'?60:b==='goatee'?80:300;for(let i=0;i<n;i++){let p,v,L;const s=R()<.5?-1:1;const jw=lerp(.84,1.2,k.jaw);
      const mu=b==='mustache'||(i%5===0);if(mu){const x=R()*.022;p=V(s*x,HY-.0425-x*.12+R()*.003,HZ+.0935-x*x*16);v=V(s*.9,-.42-x*14,.22);L=b==='mustache'?.036:.024}
      else if(b==='goatee'){const x=R()*.019;p=V(s*x,HY-.078-R()*.02,HZ+.083-x*.35-R()*.01);v=V(s*.12,-1,.25);L=.045+R()*.02}
      else{const t=Math.pow(R(),.8),y=R();p=V(s*lerp(.004,.064*Math.min(1.08,jw),t),HY+lerp(-.076,lerp(-.056,-.028,t),y)-.006*(1-t),HZ+lerp(.083,.002,Math.pow(t,1.35))+lerp(0,.006,y)*(1-t));v=V(s*.35*t,-1,.42*(1-t));L=b==='long'?lerp(.15,.05,t)+R()*.03:.03+R()*.014}
      strand(o,p,v.normalize(),{len:L,w:b==='long'?.0088:.0068,g:b==='long'?.8:.5,free:1,lift:-.4,seg:b==='long'?8:5,shade:.7+R()*.5,ph:R()*9,wave:b==='long'?.10:.03})}}
  return o.p.length?bufGeo(o):null}
export function hairMat(color){const m=new THREE.MeshStandardMaterial({color:C(color).multiplyScalar(1.7),vertexColors:true,roughness:.82,side:THREE.DoubleSide});return patch(m,'hair',s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vH;').replace('#include <begin_vertex>','#include <begin_vertex>\nvH=uv;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vH;').replace('#include <color_fragment>','#include <color_fragment>\n{float n=aN(vec2(vH.x*42.,vH.y*3.))*.6+aN(vec2(vH.x*95.,vH.y*5.))*.4;diffuseColor.rgb*=.45+1.05*n;}')})}
const hairFlat=c=>new THREE.MeshStandardMaterial({color:C(c),vertexColors:true,roughness:1});
/** Fell aus Strähnen entlang eines Rings (Kragen, Stiefelrand). */
export function furRing(cx,cy,cz,rx,rz,o){const R=rng(o.seed||2),b=buf(),n=o.n;for(let i=0;i<n;i++){const a=R()*6.283,j=(R()-.5);const c=Math.cos(a),s=Math.sin(a),yy=cy+j*o.th+(o.slope||0)*s;const p=V(cx+c*(rx-Math.abs(j)*.02),yy,cz+s*(rz-Math.abs(j)*.02)),v=V(c*.9+(R()-.5)*.5,(o.up||.1)+(R()-.5)*.5,s*.9+(R()-.5)*.5).normalize();
    const pts=[];const w=o.w*(.7+R()*.6),L=o.len*(.7+R()*.6),sh=.55+R()*.75;const B=b.p.length/3;const t=V(-s,0,c);for(let k=0;k<4;k++){const f=k/3,ww=w*(1-f*.92);const q=p.clone().addScaledVector(v,L*f);q.y-=L*f*f*(o.drop??.55);for(const e of[-1,1]){b.p.push(q.x+t.x*e*ww,q.y,q.z+t.z*e*ww);b.n.push(c*.6+v.x*.4,.6,s*.6+v.z*.4);b.u.push(e*.2+i*.37,f);const g=sh*(.35+.8*f);b.c.push(g,g,g)}if(k)b.i.push(B+k*2-2,B+k*2-1,B+k*2,B+k*2-1,B+k*2+1,B+k*2)}}return bufGeo(b)}

// ---- Körper & Kleidung ------------------------------------------------------
function parts(k,J){if(fem(k))return partsF(k,J);const b=k.build,st=k.statur,hw=lerp(.018,-.004,st),hk=k.husk?-.022:0;
  const torso=e=>[ell([0,.965,-.004],[.150+hw+e+hk,.115+e,.108+b*.02+e+hk],'hips',{k:.06}),cap([0,1.05,0],[0,1.19,0],.108+b*.028+e+hk,.112+b*.024+e+hk,'spine',{k:.06,sq:[1.2,.88]}),ell([0,1.315,-.004],[lerp(.138,.17,st)+b*.02+e+hk,.165+e,.112+b*.024+e+hk],'chest',{k:.06}),
    ...mir(s=>[ell([s*.066,1.352,.062+b*.014],[.068,.058,.045+e],'chest',{k:.05}),cap([s*.06,1.475,-.026],[s*(J.uaL[0]-.01),1.452,-.022],.047+b*.012+e,.052+b*.012+e+hk*.6,'chest',{k:.05})]),cap([0,1.44,-.025],[0,1.52,-.02],.062+e,.056+e,'neck',{k:.05})];
  const sh=e=>mir((s,S)=>[ell(J['ua'+S].map((v,i)=>v+[s*.004,.004,0][i]),[.056+b*.016+e+hk*.5,.056+b*.014+e+hk*.5,.058+b*.014+e+hk*.5],'ua'+S,{k:.05})]);
  const upArm=e=>mir((s,S)=>[cap(J['ua'+S],J['fa'+S],.052+b*.016+e+hk*.6,.042+b*.008+e+hk*.5,'ua'+S,{k:.03})]);
  const foArm=(e,f=1)=>mir((s,S)=>{const a=J['fa'+S],c=J['ha'+S];return[cap(a,a.map((v,i)=>lerp(v,c[i],f)),.043+b*.011+e+hk*.5,.0295+b*.004+e+hk*.3,'fa'+S,{k:.03})]});
  const legs=(e,f=1)=>mir((s,S)=>{const a=J['th'+S],c=J['sh'+S],d=J['ft'+S];return[cap([a[0]*1.02,a[1]-.01,a[2]-.004],c,.083+b*.018+e+hk*1.2,.056+b*.006+e+hk*.6,'th'+S,{k:.045}),cap(c,d.map((v,i)=>lerp(c[i],v,f)),.054+b*.006+e+hk*.6,.037+e+hk*.3,'sh'+S,{k:.03}),ell([c[0]*1.01,.375,-.022],[.048+b*.01+e+hk,.10,.05+b*.01+e+hk],'sh'+S,{k:.03})]});
  const skirt=(bot,r0,r1)=>[...mir((s,S)=>[cap([s*.045,1.0,-.002],[s*.092,bot,-.002],r0,r1,'hips',{bone2:'th'+S,k:.10,sq:[1,1]})]),cut([0,-1,0],-bot,.004)];
  return{torso,sh,upArm,foArm,legs,skirt}}
/** Weibliche Form: schmalere Schultern und Taille, breiteres Becken. Schnittstelle wie parts(). */
function partsF(k,J){const b=k.build,st=k.statur,hw=lerp(-.004,.008,st);
  const torso=e=>[ell([0,.955,-.006],[.152+hw+b*.014+e,.118+e,.110+b*.020+e],'hips',{k:.06}),...mir(s=>[ell([s*.064,.945,-.046],[.074+e,.080+e,.066+b*.012+e],'hips',{k:.05})]),cap([0,1.07,-.002],[0,1.19,-.002],.092+b*.028+e,.098+b*.024+e,'spine',{k:.07,sq:[1.18,.88]}),ell([0,1.312,-.008],[lerp(.120,.140,st)+b*.017+e,.152+e,.099+b*.022+e],'chest',{k:.06}),
    ...mir(s=>[ell([s*.060,1.322,.066+b*.010],[.056+b*.008,.054+b*.006,.046+b*.010+e],'chest',{k:.035}),cap([s*.05,1.470,-.026],[s*(J.uaL[0]-.008),1.448,-.022],.038+b*.010+e,.043+b*.010+e,'chest',{k:.05})]),cap([0,1.44,-.025],[0,1.52,-.02],.050+e,.045+e,'neck',{k:.05})];
  const sh=e=>mir((s,S)=>[ell(J['ua'+S].map((v,i)=>v+[s*.003,.003,0][i]),[.047+b*.013+e,.047+b*.012+e,.049+b*.012+e],'ua'+S,{k:.05})]);
  const upArm=e=>mir((s,S)=>[cap(J['ua'+S],J['fa'+S],.043+b*.014+e,.035+b*.008+e,'ua'+S,{k:.03})]);
  const foArm=(e,f=1)=>mir((s,S)=>{const a=J['fa'+S],c=J['ha'+S];return[cap(a,a.map((v,i)=>lerp(v,c[i],f)),.0365+b*.010+e,.0255+b*.004+e,'fa'+S,{k:.03})]});
  const legs=(e,f=1)=>mir((s,S)=>{const a=J['th'+S],c=J['sh'+S],d=J['ft'+S];return[cap([a[0]*1.02,a[1]-.01,a[2]-.004],c,.087+b*.018+e,.052+b*.007+e,'th'+S,{k:.05}),cap(c,d.map((v,i)=>lerp(c[i],v,f)),.049+b*.006+e,.034+e,'sh'+S,{k:.03}),ell([c[0]*1.01,.375,-.020],[.045+b*.01+e,.10,.047+b*.01+e],'sh'+S,{k:.03})]});
  const skirt=(bot,r0,r1)=>[...mir((s,S)=>[cap([s*.050,1.0,-.004],[s*.094,bot,-.004],r0+.002,r1,'hips',{bone2:'th'+S,k:.10,sq:[1,1]})]),cut([0,-1,0],-bot,.004)];
  return{torso,sh,upArm,foArm,legs,skirt}}
const fold=(a,f)=>(x,y,z)=>{const n=noise3(x*f,y*f*.55,z*f)-.5,m=noise3(x*f*2.3+5,y*f*1.6,z*f*2.3)-.5;return n*a+m*a*.45};
function hands(k,J){const fat=k.husk?-.0015:k.build*.0015-(fem(k)?.0018:0);return mir((s,S)=>{const h=J['ha'+S],d=V(h[0]-J['fa'+S][0],h[1]-J['fa'+S][1],h[2]-J['fa'+S][2]).normalize(),z=V(0,0,1),n=V().crossVectors(z,d).normalize().multiplyScalar(s); // n: Handrücken nach außen
    const P=(a,b,c)=>[h[0]+d.x*a+n.x*b,h[1]+d.y*a+n.y*b,h[2]+d.z*a+n.z*b+c];const B='ha'+S,o={k:.012};
    const r=[cap(P(-.02,0,0),P(.02,0,0),.0275+fat,.028,B,{k:.02,sq:[1,1]}),cap(P(.03,.004,.018),P(.075,.002,.024),.0165+fat,.0145+fat,B,o),cap(P(.03,.004,-.012),P(.075,.002,-.018),.0165+fat,.0145+fat,B,o)];
    for(let i=0;i<4;i++){const c=.030-i*.0185,l=[1,1.08,1.02,.85][i];r.push(cap(P(.076,.002,c),P(.076+.034*l,-.010,c*1.02),.0092+fat,.0083+fat,B,{k:.006}),cap(P(.076+.034*l,-.010,c*1.02),P(.076+.040*l,-.038*l,c),.0083+fat,.0072+fat,B,{k:.005}))}
    r.push(cap(P(.018,-.006,.026),P(.050,-.024,.044),.0115+fat,.0098+fat,B,{k:.008}),cap(P(.050,-.024,.044),P(.074,-.036,.036),.0096+fat,.008+fat,B,{k:.005}));return r})}
const dark=(c,f)=>'#'+C(c).multiplyScalar(f).getHexString();
/** Baut eine Figur. Rückgabe: Group mit Skelett, Teilen und Bewegungssteuerung. */
export function buildHumanoid(look,{detail=1,onlyHead=null,share=null}={}){if(share?.src)return cloneHumanoid(share.src,look.height||1);
  const k={...DEFAULT_LOOK,...look};const J=joints(k);if(onlyHead)return refreshHead(onlyHead,k,detail);
  const g=new THREE.Group(),bones=BONES.map(n=>{const b=new THREE.Bone();b.name=n;return b}),B=Object.fromEntries(bones.map(b=>[b.name,b]));
  for(const n of BONES){const p=PAR[n],a=J[n],c=p?J[p]:[0,0,0];B[n].position.set(a[0]-c[0],a[1]-c[1],a[2]-c[2]);(p?B[p]:g).add(B[n])}
  g.updateMatrixWorld(true);const skel=new THREE.Skeleton(bones);
  const add=(geo,mat,tag)=>{if(!geo.attributes.skinIndex){const n=geo.attributes.position.count,a=new Uint16Array(n*4),w=new Float32Array(n*4);for(let i=0;i<n;i++){a[i*4]=2;w[i*4]=1}geo.setAttribute('skinIndex',new THREE.BufferAttribute(a,4));geo.setAttribute('skinWeight',new THREE.BufferAttribute(w,4))}const m=new THREE.SkinnedMesh(geo,mat);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.bind(skel,new THREE.Matrix4());m.userData.tag=tag;g.add(m);return m};
  const cl=detail<1?.0150:.0122,P=parts(k,J),O=k.outfit,fe=fem(k),sl=fe?.0085:0;
  const sm=skinMat(k);g.userData={look:k,J,B,skel,add,skinMat:sm};
  const sk=C(k.skin);const skCol=(x,y,z)=>{const n=.85+.22*noise3(x*50,y*50,z*50);return[sk.r*n,sk.g*n*.97,sk.b*n*.95]};
  add(mesh(hands(k,J),{cell:detail<1?.0062:.0046,bones:BONES,color:skCol,soft:.01}),sm,'skin');
  const cloth=(c,o={})=>triMat({map:'cloth',scale:7,color:C(c).multiplyScalar(2.3),roughness:.95,rim:.5,...o}),lea=(c,o={})=>triMat({map:'leather',scale:8.5,bump:.7,color:C(c).multiplyScalar(2.6),roughness:.6,...o}),metal=triMat({map:'leather',scale:5,bump:.5,color:new THREE.Color(1.15,1.2,1.25),roughness:.4,metalness:.7});
  const M1=cloth(k.c1),M2=cloth(k.c2),L1=lea('#8a6242'),L2=lea('#5b4334'),F=fold(.017,17);const mk=(p,m,o={})=>add(mesh(p,{cell:cl,bones:BONES,...o}),m,'cloth');
  const band=(e,y0,y1,k2=.004)=>[...P.torso(e),cut([0,1,0],y1,k2),cut([0,-1,0],-y0,k2)];
  if(O==='husk'){add(mesh([...P.torso(0),...P.sh(0),...P.upArm(0),...P.foArm(0)],{cell:cl,bones:BONES,color:skCol}),sm,'skin');add(mesh([...P.legs(-.004),...mir((s,S)=>[cap(J['ft'+S],[s*.12,.028,.10],.034,.022,'ft'+S,{k:.02})])],{cell:cl,bones:BONES,color:skCol}),sm,'skin');
    mk([...P.torso(.012),...P.sh(.010),...P.skirt(.60,.128,.155),cut([.35,.9,.1],1.40,.01)],M1,{disp:(x,y,z)=>F(x,y,z)*1.6+(y<.72?Math.max(0,noise3(x*28,2,z*28)-.45)*.22*smooth(.76,.6,y):0)});mk(band(.020,1.01,1.05),L2);
    add(furRing(0,1.47,-.03,.17,.12,{n:80,th:.05,len:.12,w:.018,drop:1.1}),hairMat('#3a4440'),'cloth')}
  else{
    // Hose, Stiefel
    mk([ell([0,.95,-.004],[.148+k.build*.012,.10,.112+k.build*.016],'hips',{k:.05}),...P.legs(.010,.75)],O==='pilger'?M2:cloth(dark(k.c2,.8)),{disp:F});
    mk([...mir((s,S)=>{const c=J['sh'+S],f=J['ft'+S];return[cap([c[0]*1.02,.37,-.012],f,.064,.047,'sh'+S,{k:.03}),cap(f,[s*.112,.055,-.045],.044,.043,'ft'+S,{k:.03}),cap([s*.112,.052,-.02],[s*.124,.038,.125],.046,.036,'ft'+S,{k:.03,sq:[1,1]})]}),cut([0,1,0],.40,.004),cut([0,-1,0],-.002,.004)],L2,{disp:(x,y,z)=>F(x,y,z)*.45+.0025*Math.sin(y*70)*smooth(.16,.1,Math.abs(y-.16))});
    mk([...mir((s,S)=>[cap([J['sh'+S][0]*1.02,.345,-.012],[J['sh'+S][0]*1.02,.385,-.01],.071,.073,'sh'+S)]),cut([0,1,0],.398,.004),cut([0,-1,0],-.345,.004)],L1);
    mk([...mir((s,S)=>[cap([s*.113,.012,-.05],[s*.125,.012,.125],.046,.041,'ft'+S)]),cut([0,1,0],.018,.003),cut([0,-1,0],.001,.003)],lea('#2a211c'));
    // Hemd/Tunika mit Ärmeln
    const bot=O==='pilger'?.30:O==='wanderer'?.60:.72;
    mk([...P.torso(.010),...P.sh(.006),...P.upArm(.009),...P.foArm(.010,.92)],M1,{disp:F});
    mk(P.skirt(bot,.135+k.build*.014,O==='pilger'?.205:.165),M1,{disp:(x,y,z)=>{const a=Math.atan2(z,x);return F(x,y,z)+.011*Math.sin(a*11+Math.sin(y*5)*1.2)*smooth(1.0,.75,y)}});
    if(O!=='pilger')mk([...P.skirt(bot+.055,.142+k.build*.014,.176)],M2,{disp:(x,y,z)=>F(x,y,z)+(Math.abs(x)<.035+.09*(1-y)?.05:0)+(Math.abs(x)>.16&&Math.abs(z)<.03?.03:0)});
    // Gürtel, Schnalle, Taschen
    const by=1.02;mk(band(.030,by-.022,by+.026),L2);mk(band(.026,by+.052,by+.076),L1);
    const box=(w,h,d,x,y,z,ry,m,b)=>{const q=new THREE.Mesh(roundBox(w,h,d,Math.min(w,h,d)*.32),m);const a=J[b];q.position.set(x-a[0],y-a[1],z-a[2]);q.rotation.y=ry;q.castShadow=q.receiveShadow=true;q.userData.tag='cloth';B[b].add(q);return q};
    const fz=.146+k.build*.026;box(.055,.055,.014,0,by+.002,fz,0,metal,'hips');box(.034,.032,.018,0,by+.002,fz+.002,0,L2,'hips');
    box(.085,.095,.05,.155,by-.045,.075,.95,L1,'hips');box(.088,.04,.056,.156,by-.012,.076,.95,L2,'hips');box(.07,.08,.045,-.168,by-.04,.03,-1.2,L1,'hips');box(.05,.12,.03,-.13,by-.05,-.11,-2.4,L2,'hips');
    // Armschienen
    const br=(e,a,c,m)=>mk(mir((s,S)=>{const p=J['fa'+S],q=J['ha'+S],A=p.map((v,i)=>lerp(v,q[i],a)),D=p.map((v,i)=>lerp(v,q[i],c));return[cap(A,D,.050-sl+e+k.build*.01-a*.012,.043-sl+e+k.build*.006-c*.008,'fa'+S)]}),m,{cell:.0085});
    br(.0,.32,.86,L2);br(.005,.40,.44,L1);br(.004,.74,.78,L1);
    // Diagonaler Riemen
    const X=(m,k2)=>(m.userData.x=k2,m),strap=(m,a,e)=>{const n=V(a,.80,0).normalize();const d=n.y*1.30;X(mk([...P.torso(e),cut([n.x,n.y,0],d+.021,.003),cut([-n.x,-n.y,0],-(d-.021),.003),cut([0,-1,0],-1.03,.003)],m),'chest')};
    const vest=(m,e,lo)=>X(mk([...P.torso(e),cut([0,-1,0],-lo,.006),ell([0,1.54,.07],[.075,.13,.10],null,{sub:1,k:.012}),...mir(s=>[ell([s*(J.uaL[0]+(fe?.040:.045)),1.40,-.015],[.085,.125,.2],null,{sub:1,k:.014})])],m,{disp:(x,y,z)=>F(x,y,z)*.35-(Math.abs(Math.abs(x)-.004)<.0065&&z>0?-.012:0)-.0025*smooth(.004,.0,Math.abs(((y*13)%1)-.5)*.05)}),'chest');
    if(O==='wanderer'){vest(M2,.026,.98);strap(L1,.62,.036)}
    if(O==='jaeger'){vest(L1,.028,.94);strap(L2,-.62,.038);const fr=(fe?.112:.128)+k.build*.014+k.statur*.014,ring=[];for(let i=0;i<12;i++){const A=i/12*6.283,Z=(i+1)/12*6.283,q=a=>[Math.cos(a)*(fr+.012),1.508-Math.sin(a)*.038,-.030+Math.sin(a)*.100];ring.push(cap(q(A),q(Z),.032,.032,'chest',{k:.02}))}X(add(mesh(ring,{cell:.0095,bones:BONES,color:()=>[.35,.35,.35]}),hairFlat('#6b5a48'),'cloth'),'chest');X(add(furRing(0,1.515,-.030,fr+.032,.118,{n:1300,th:.055,len:.058,w:.0052,slope:-.038,drop:.55,up:.35}),hairMat('#6b5a48'),'cloth'),'chest')}
    if(O==='soeldner'){vest(L2,.032,.93);
      X(mk(band(.040,1.10,1.36),metal,{disp:(x,y,z)=>z<-.02?.05:(Math.abs(x)>.135?.03:0)-.004*smooth(.02,0,Math.abs(x))}),'chest');
      for(let i=0;i<3;i++)X(mk([...mir((s,S)=>{const a=J['ua'+S];return[ell([a[0]+s*(.010+i*.024),a[1]+.010-i*.030,a[2]],[.088+k.build*.014-i*.008,.080-i*.006,.090+k.build*.012-i*.006],i?'ua'+S:'ua'+S)]}),...mir((s,S)=>{const a=J['ua'+S];return[ell([a[0]+s*(-.02+i*.024),a[1]-.055-i*.030,a[2]],[.12,.075,.13],null,{sub:1,k:.004})]})],metal,{cell:.008}),'chest');
      X(mk([...P.legs(.02),cut([0,-1,0],-.42,.004),cut([0,1,0],.58,.004),cut([0,0,-1],-.008,.004)],metal),'legs');strap(L1,.62,.052)}
    if(O==='pilger'){strap(L2,.62,.024);X(mk([...P.torso(.024),...P.sh(.018),cut([0,-1,0],-1.33,.004)],M2,{disp:(x,y,z)=>F(x,y,z)+Math.max(0,noise3(x*20,1,z*20)-.5)*.1*smooth(1.40,1.33,y)}),'chest')}
    // Kapuze oder Kragen
    if(k.hood)X(mk([ell([0,HY+.035,HZ-.028],[.112,.135,.135],'head',{k:.05}),cap([0,1.60,-.03],[0,1.50,-.03],.105,.13,'neck',{k:.05}),ell([0,1.455,-.028],[.185+k.statur*.02,.075,.135],'chest',{k:.06}),cap([0,HY+.09,-.09],[0,HY+.02,-.19],.05,.018,'head',{k:.05}),ell([0,HY+.005,HZ+.085],[.078,.112,.135],'head',{sub:1,k:.02}),ell([0,HY+.03,HZ-.018],[.092,.112,.116],'head',{sub:1,k:.01}),ell([0,1.555,.10],[.06,.10,.07],'neck',{sub:1,k:.02})],M2,{disp:(x,y,z)=>F(x,y,z)*.8,cell:.0095}),'head');
    else if(O!=='jaeger'){const sc=[];for(const[rr,yy,th,dr]of[[.076,1.525,.024,.020],[.094,1.500,.027,.034]])for(let i=0;i<12;i++){const q=i=>{const a=i/12*6.283;return[Math.cos(a)*rr*1.08,yy-Math.max(0,Math.sin(a))*dr,-.026+Math.sin(a)*rr]};sc.push(cap(q(i),q(i+1),th,th,'chest',{k:.012}))}mk(sc,M2,{disp:F,cell:.009})}}
  if(k.cloak&&O!=='husk'){const c=new Cloak(cloth(dark(k.c2,1.25),{side:THREE.DoubleSide,scale:6}),k);g.add(c.mesh);g.userData.cloak=c}
  refreshHead(g,k,detail);if(k.gear)setGear(g,k.gear);g.userData.rig=new Rig(g);g.scale.setScalar(k.height);if(share)share.src=g;return g}
// ---- Rüstung ---------------------------------------------------------------
/** Farbe und Stoff je Satz: Stufe 1 bis 5, l = leicht, s = schwer. */
const SETS={'1l':{c:'#7a5236',t:'#4a3426'},'1s':{c:'#b9ab8c',t:'#4a3426',bone:1},'2l':{c:'#5b5a5c',t:'#3b2f28',fur:'#6a655e'},'2s':{c:'#8a9098',t:'#3a2f2a',m:1},'3l':{c:'#4c6a3c',t:'#33402a',scale:1},'3s':{c:'#b07c38',t:'#38432c',m:1},'4l':{c:'#dfe6ea',t:'#35506a',fur:'#e8eef2'},'4s':{c:'#a9c6de',t:'#2c4258',m:1,ice:1},'5l':{c:'#7c2a18',t:'#241a1a',scale:1,glow:1},'5s':{c:'#2c2a30',t:'#1c1616',m:1,glow:1}};
const setMats={};
function matsOf(s){if(setMats[s])return setMats[s];const S=SETS[s],glow=(m,a)=>S.glow?patch(m,'glutnaht'+a,q=>{q.fragmentShader=q.fragmentShader.replace('#include <emissivemap_fragment>',`{float v=smoothstep(.022,.0,abs(aN(vTP.xy*${a}.+vTP.z*7.)-.5)*(.6+aN(vTP.zy*13.)));totalEmissiveRadiance+=vec3(1.7,.30,.03)*v;}`)}):m;
  const c=C(S.c),main=S.m?glow(triMat({map:'leather',scale:5,bump:.5,color:c.clone().multiplyScalar(2.6),roughness:.34,metalness:.72}),9):S.bone?triMat({map:'leather',scale:3,bump:.35,color:c.clone().multiplyScalar(3.4),roughness:.5}):S.fur?triMat({map:'fur',scale:5,color:c.clone().multiplyScalar(2.4),roughness:.95,rim:.7}):glow(triMat({map:'leather',scale:8.5,bump:.8,color:c.clone().multiplyScalar(2.6),roughness:.58}),11);
  return setMats[s]={main,trim:triMat({map:'leather',scale:8.5,bump:.7,color:C(S.t).multiplyScalar(2.6),roughness:.65}),ice:new THREE.MeshStandardMaterial({color:0x9fd0ea,emissive:0x2c7cae,emissiveIntensity:.8,roughness:.1,flatShading:true}),bone:triMat({map:'leather',scale:4,bump:.3,color:C('#c8bb9c').multiplyScalar(3.2),roughness:.45}),ember:new THREE.MeshStandardMaterial({color:0x200804,emissive:0xff5a14,emissiveIntensity:2.2,roughness:.4})}}
const gearCache=new Map();
/** Legt Rüstungsteile an oder ab. gear: {head,chest,legs} mit Satznamen wie '3s'. */
export function setGear(g,gear={}){gear=gear||{};const u=g.userData,k=u.look,J=u.J,B=u.B;for(const m of[...g.children,...BONES.flatMap(n=>B[n].children)])if(m.userData.tag==='gear')m.parent.remove(m);else if(m.userData.x)m.visible=!gear[m.userData.x];
  const P=parts(k,J),fe=fem(k),b=k.build,key=[k.form,b,k.statur,k.husk?1:0].join();
  /** Netz bauen oder aus dem Speicher holen. */
  const mk=(id,prims,m,o={})=>{const q=key+id;let geo=gearCache.get(q);if(!geo){geo=mesh(typeof prims==='function'?prims():prims,{cell:.0115,bones:BONES,...o});if(gearCache.size>160)gearCache.clear();gearCache.set(q,geo)}const r=new THREE.SkinnedMesh(geo,m);r.castShadow=r.receiveShadow=true;r.frustumCulled=false;r.bind(u.skel,new THREE.Matrix4());r.userData.tag='gear';g.add(r);return r};
  const on=(bone,geo,m,x,y,z,rx=0,ry=0,rz=0)=>{const q=new THREE.Mesh(geo,m),a=J[bone];q.position.set(x-a[0],y-a[1],z-a[2]);q.rotation.set(rx,ry,rz);q.castShadow=true;q.userData.tag='gear';B[bone].add(q);return q};
  const horn=(L,r,bend,s)=>tube([V(0,0,0),V(s*L*.42,L*.10,-L*.05),V(s*L*(.78-bend*.2),L*.42,-L*.10),V(s*L*(.86-bend*.55),L*.95,-L*.02)],t=>r*(1-t*.92),9);
  const spike=(h,r)=>new THREE.ConeGeometry(r,h,6).translate(0,h/2,0);
  const scl=(a)=>(x,y,z)=>{const t=Math.atan2(z,x)*9,v=y*46,i=Math.floor(v),f=v-i,h=Math.abs(((t+(i&1)*.5)%1+1)%1-.5)*2;return-a*(1-f)*(1-h*h)+a*.4};
  const cx=J.uaL[0];
  {const s=gear.chest,S=SETS[s];if(S){const M=matsOf(s),heavy=s[1]==='s',tr=+s[0];const neck=ell([0,1.54,.05],[.082,.12,.11],null,{sub:1,k:.012}),arm=mir(q=>[ell([q*(cx+(fe?.050:.056)),1.395,-.015],[.085,.125,.2],null,{sub:1,k:.012})]),lo=(y,e)=>cut([0,-1,0],-y,e||.004);
    if(heavy){const e=S.bone?.036:.041;
      mk('b'+s,()=>[...P.torso(e),cut([0,1,0],1.455,.02),lo(1.17),neck,...arm],M.main,{disp:S.bone?(x,y,z)=>-.011*smooth(.35,.95,Math.abs(Math.sin(y*46+Math.abs(x)*5)))*(Math.abs(x)>.016?1:0):(x,y,z)=>-.006*smooth(.016,.0,Math.abs(x))*(z>0?1:-.3)+(tr===3?-.005*smooth(.35,.0,Math.abs(Math.sin(y*30+Math.abs(x)*9))):0)-(tr>=4?.010*smooth(.10,.0,Math.abs(y-1.36-Math.abs(x)*.55)):0)});
      for(let i=0;i<3;i++)mk('bb'+i+s,()=>[...P.torso(.036-i*.002+i*.004),cut([0,1,0],1.185-i*.056,.003),lo(1.122-i*.056)],M.main);
      mk('bg'+s,()=>[...P.torso(.034),cut([0,1,0],1.040,.003),lo(.995)],M.trim);
      const n=S.bone?1:3;for(let i=0;i<n;i++)mk('p'+i+s,()=>[...mir((q,Q)=>{const a=J['ua'+Q],w=.012*(tr-2);return[ell([a[0]+q*(.012+i*.024),a[1]+.014-i*.032,a[2]],[.088+w+b*.014-i*.008,.078+w*.7-i*.006,.092+w*.8+b*.012-i*.006],'ua'+Q)]}),...mir((q,Q)=>{const a=J['ua'+Q];return[ell([a[0]+q*(-.02+i*.024),a[1]-.056-i*.032,a[2]],[.13,.077,.14],null,{sub:1,k:.004})]})],M.main,{cell:.0085,disp:tr===3?(x,y,z)=>-.012*smooth(.02,0,Math.abs(z+.02)):undefined});
      mk('ab'+s,()=>mir((q,Q)=>{const p=J['fa'+Q],r=J['ha'+Q],L=t=>p.map((v,i)=>lerp(v,r[i],t));return[cap(L(.22),L(.88),.058+b*.01,.046+b*.006,'fa'+Q)]}),M.main,{cell:.0085,disp:(x,y)=>-.004*smooth(.3,0,Math.abs(Math.sin(y*60)))});
      for(const[q,Q]of[[1,'L'],[-1,'R']]){const a=J['ua'+Q],T='ua'+Q;
        if(S.bone)for(let i=0;i<3;i++)on(T,spike(.10-i*.018,.017),M.bone,a[0]+q*(.02+i*.03),a[1]+.075-i*.022,a[2]-.01,0,0,-q*(.25+i*.35));
        if(tr===3)on(T,spike(.11,.026),M.main,a[0]+q*.075,a[1]+.07,a[2],0,0,-q*.7);
        if(S.ice)for(let i=0;i<4;i++)on(T,spike(.17-i*.026,.021),M.ice,a[0]+q*(.005+i*.027),a[1]+.075-i*.014,a[2]-.02+(i%2)*.03,-.15+i*.1,i,-q*(.1+i*.22));
        if(tr===5){on(T,horn(.19,.026,.5,q),M.main,a[0]+q*.06,a[1]+.055,a[2]);on(T,horn(.12,.02,.4,q),M.main,a[0]+q*.07,a[1]+.02,a[2]+.05)}}
      if(tr>=4)on('chest',new THREE.OctahedronGeometry(.027).scale(.8,1.4,.5),tr===4?M.ice:M.ember,0,1.335,.158+b*.03+(fe?.012:0));
      if(tr===5)mk('bs'+s,()=>[...mir((q,Q)=>[cap([q*.10,1.0,.02],[q*.135,.78,.035],.085,.105,'hips',{bone2:'th'+Q,k:.01})]),cut([0,1,0],1.02,.003),lo(.74),ell([0,.88,.0],[.072,.5,.4],null,{sub:1,k:.01})],M.main)}
    else{mk('b'+s,()=>[...P.torso(.030),lo(S.fur?.90:.94,.006),neck,...arm],M.main,{disp:S.scale?scl(.010):(x,y,z)=>(noise3(x*18,y*12,z*18)-.5)*(S.fur?.022:.010)-(Math.abs(Math.abs(x)-.004)<.0065&&z>0?.012:0)});
      mk('bg'+s,()=>[...P.torso(.040),cut([0,1,0],1.052,.003),lo(1.0)],M.trim);
      mk('p0'+s,()=>[...mir((q,Q)=>{const a=J['ua'+Q];return[ell([a[0]+q*.006,a[1]+.006,a[2]],[.079+b*.014,.076,.084+b*.012],'ua'+Q)]}),...mir((q,Q)=>{const a=J['ua'+Q];return[ell([a[0]-q*.02,a[1]-.072,a[2]],[.14,.08,.14],null,{sub:1,k:.01})]})],M.main,{cell:.0095,disp:S.scale?scl(.008):(x,y,z)=>(noise3(x*22,y*16,z*22)-.5)*.014});
      mk('ab'+s,()=>mir((q,Q)=>{const p=J['fa'+Q],r=J['ha'+Q],L=t=>p.map((v,i)=>lerp(v,r[i],t));return[cap(L(.25),L(.86),.054+b*.01,.045+b*.006,'fa'+Q)]}),M.trim,{cell:.009,disp:(x,y)=>-.004*smooth(.25,0,Math.abs(Math.sin(y*48)))});
      if(S.fur){const fr=(fe?.120:.137)+b*.014+k.statur*.014,q=key+'fk'+s;let fg=gearCache.get(q);if(!fg)gearCache.set(q,fg=furRing(0,1.49,-.028,fr+.045,.135,{n:1500,th:.075,len:.078,w:.0062,slope:-.04,drop:.65,up:.3}));on('chest',fg.clone().translate(0,0,0),hairMat(S.fur),J.chest[0],J.chest[1],J.chest[2]).position.set(-J.chest[0],-J.chest[1],-J.chest[2])}
      if(S.glow)for(let i=0;i<4;i++)on('chest',new THREE.OctahedronGeometry(.010),M.ember,0,1.40-i*.075,.150+b*.026-(i===3?.016:0)+(fe&&i<2?.012:0))}}}
  {const s=gear.legs,S=SETS[s];if(S){const M=matsOf(s),heavy=s[1]==='s',tr=+s[0];
    if(heavy){mk('t'+s,()=>[...P.legs(.026),cut([0,-1,0],-.60,.004),cut([0,1,0],.86,.006),cut([0,0,-1],.02,.004)],M.main,{disp:(x,y)=>-.005*smooth(.3,0,Math.abs(Math.sin(y*36)))});mk('g'+s,()=>[...P.legs(.028),cut([0,-1,0],-.13,.004),cut([0,1,0],.43,.005)],M.main,{disp:(x,y,z)=>-.007*smooth(.012,0,Math.abs(Math.abs(x)-.105))*(z>0?1:0)});
      mk('n'+s,()=>mir((q,Q)=>{const c=J['sh'+Q];return[ell([c[0]*1.02,c[1]+.005,c[2]+.028],[.062+b*.008,.066,.058],'sh'+Q)]}),M.main,{cell:.0085});
      for(const[q,Q]of[[1,'L'],[-1,'R']]){const c=J['sh'+Q];if(tr!==2)on('sh'+Q,spike(tr===1?.055:.075,.016),S.bone?M.bone:S.ice?M.ice:M.main,c[0]*1.02+q*.01,c[1]+.012,c[2]+.075,1.15,0,0)}}
    else{mk('t'+s,()=>[...P.legs(.020),cut([0,-1,0],-.13,.004),cut([0,1,0],.88,.006)],M.main,{disp:S.scale?scl(.007):(x,y,z)=>(noise3(x*24,y*18,z*24)-.5)*.012});mk('n'+s,()=>[...P.legs(.030),cut([0,-1,0],-.44,.004),cut([0,1,0],.56,.004)],M.trim);
      if(S.fur)for(const[q,Q]of[[1,'L'],[-1,'R']]){const f=furRing(0,0,0,.088,.090,{n:420,th:.05,len:.055,w:.006,drop:.8});const c=J['sh'+Q];on('sh'+Q,f,hairMat(S.fur),c[0]*1.03,.385,c[2]-.008)}}}}
  const s=gear.head,S=SETS[s],was=!!u.helm;u.helm=!!S;for(const m of B.head.children)if(m.userData.tag==='hair')m.visible=!S;
  if(S){const M=matsOf(s),heavy=s[1]==='s',tr=+s[0];const face=(w,h,y=0)=>ell([0,HY-.018+y,HZ+.115],[w,h,.13],'head',{sub:1,k:.010}),hole=ell([0,HY+.022,HZ-.018],[.092,.113,.114],'head',{sub:1,k:.004}),low=y=>cut([0,-1,0],-(HY+y),.005);
    if(heavy){const vis=tr===5?[...mir(q=>[box([q*.031,HY+.008,HZ+.14],[.021,.0065,.09],{sub:1,k:.004})]),box([0,HY-.055,HZ+.14],[.0045,.034,.09],{sub:1,k:.004})]:tr===2?[face(.060,.080,-.03),box([0,HY-.005,HZ+.118],[.009,.042,.012],{bone:'head',k:.006})]:tr===3?[box([0,HY-.052,HZ+.14],[.022,.085,.10],{sub:1,k:.012}),box([0,HY+.004,HZ+.14],[.056,.020,.10],{sub:1,k:.012})]:tr===4?[face(.052,.075,-.034)]:[face(.058,.072,-.036)];
      mk('h'+s,()=>[ell([0,HY+.026,HZ-.012],[.104,.128,.130],'head'),...(tr===5||tr===3?[cap([0,HY-.05,HZ+.035],[0,HY-.085,HZ+.045],.080,.060,'head',{k:.04})]:[]),hole,...vis,low(tr===5?-.115:tr===3?-.10:-.075)],M.main,{cell:.0075,disp:tr===1?(x,y,z)=>(noise3(x*30,y*30,z*30)-.5)*.012:(x,y,z)=>-.009*smooth(.013,0,Math.abs(x))*(y>HY+.04?1:0)});
      if(tr===2)on('head',new THREE.TorusGeometry(.106,.009,6,30).scale(1,1.22,1).rotateX(Math.PI/2),M.main,0,HY+.028,HZ-.012);
      if(tr===3){const f=[];for(let i=0;i<13;i++){const a=-.35+i*.19;f.push(new THREE.ConeGeometry(.011,.10-.004*Math.abs(i-5),4).scale(.6,1,1.6).translate(0,.18,0).rotateX(.95-a*1.0))}for(const q of f)on('head',q,M.main,0,HY+.018,HZ-.012)}
      for(const q of[1,-1]){if(tr===1)on('head',horn(.17,.021,.7,q),M.bone,q*.085,HY+.075,HZ-.01);if(tr===5)on('head',horn(.23,.026,.9,q),M.main,q*.080,HY+.085,HZ+.005)}
      if(tr===5)for(const q of[1,-1])on('head',new THREE.SphereGeometry(.012,8,6).scale(1.5,.5,.4),M.ember,q*.031,HY+.008,HZ+.094);
      if(tr===4)for(let i=0;i<9;i++){const a=i/9*6.283+.35,h=.10+.05*Math.cos(a-Math.PI/2)+.02*(i%2);on('head',spike(h,.016),M.ice,Math.cos(a)*.092,HY+.085,HZ-.012+Math.sin(a)*.112,Math.sin(a)*.28,0,-Math.cos(a)*.28)}}
    else if(tr===1){mk('h'+s,()=>[ell([0,HY+.030,HZ-.012],[.099,.118,.124],'head'),hole,low(.036),...mir(q=>[cap([q*.090,HY+.03,HZ-.015],[q*.084,HY-.055,HZ+.0],.018,.014,'head',{k:.02})])],M.main,{cell:.0075,disp:(x,y,z)=>-.004*smooth(.007,0,Math.abs(x))});on('head',new THREE.TorusGeometry(.102,.008,6,30).scale(1,1.2,1).rotateX(Math.PI/2),M.trim,0,HY+.044,HZ-.012)}
    else{mk('h'+s,()=>[ell([0,HY+.030,HZ-.026],[.112,.134,.134],'head',{k:.05}),cap([0,1.59,-.03],[0,1.50,-.03],.104,.125,'neck',{k:.05}),cap([0,HY+.09,-.09],[0,HY+.02,S.fur?-.12:-.18],.05,.02,'head',{k:.05}),ell([0,HY-.005,HZ+.095],[.070,.100,.135],'head',{sub:1,k:.018}),hole,ell([0,1.555,.10],[.06,.10,.07],'neck',{sub:1,k:.02}),...(tr===2?mir(q=>[cap([q*.062,HY+.125,HZ-.03],[q*.080,HY+.195,HZ-.045],.030,.006,'head',{k:.02,sq:[1,.5]})]):[])],M.main,{cell:.0085,disp:S.scale?scl(.007):(x,y,z)=>(noise3(x*22,y*20,z*22)-.5)*.016});
      if(S.fur){const f=furRing(0,0,0,.082,.112,{n:620,th:.03,len:.042,w:.0050,drop:.1,up:.05}).rotateX(Math.PI/2-.05);on('head',f,hairMat(S.fur),0,HY-.004,HZ+.058)}
      if(tr===5||tr===3)mk('v'+s,()=>[ell([0,HY-.055,HZ+.030],[.082,.060,.082],'head'),ell([0,HY-.05,HZ+.022],[.075,.068,.076],'head',{sub:1,k:.003}),cut([0,1,0],HY-.026,.004)],M.trim,{cell:.0072})}}
  if(was&&!S&&!B.head.children.some(m=>m.userData.tag==='hair'))refreshHead(g,k,1);u.gear=gear}
/** Weitere Figur mit gemeinsam genutzter Geometrie, aber eigenem Skelett. */
function cloneHumanoid(src,h){const u=src.userData,J=u.J,g=new THREE.Group(),bones=BONES.map(n=>{const b=new THREE.Bone();b.name=n;return b}),B=Object.fromEntries(bones.map(b=>[b.name,b]));for(const n of BONES){const p=PAR[n],a=J[n],c=p?J[p]:[0,0,0];B[n].position.set(a[0]-c[0],a[1]-c[1],a[2]-c[2]);(p?B[p]:g).add(B[n])}g.updateMatrixWorld(true);const sk=new THREE.Skeleton(bones);
  for(const m of src.children)if(m.isSkinnedMesh&&m.visible){const q=new THREE.SkinnedMesh(m.geometry,m.material);q.castShadow=q.receiveShadow=true;q.frustumCulled=false;q.bind(sk,new THREE.Matrix4());g.add(q)}for(const n of BONES)for(const m of u.B[n].children)if(m.isMesh){const q=new THREE.Mesh(m.geometry,m.material);q.position.copy(m.position);q.rotation.copy(m.rotation);q.castShadow=true;B[n].add(q)}
  g.userData={look:u.look,J,B,skel:sk};g.userData.rig=new Rig(g);g.scale.setScalar(h);return g}
/** Erneuert nur Kopf, Augen und Haare – schnell genug für den Editor. */
function refreshHead(g,k,detail){const u=g.userData,B=u.B;u.look=k;for(const t of['head','hair'])for(const m of[...g.children,...B.head.children])if(m.userData.tag===t){m.geometry.dispose();m.parent.remove(m)}
  const nm=skinMat(k);for(const q of['uP','uPC'])u.skinMat.userData.u[q].value=nm.userData.u[q].value;
  u.add(headGeo(k,detail>=1?.0029:detail>.5?.0046:.0055),u.skinMat,'head');
  const et=new THREE.MeshStandardMaterial({map:eyeTex(k),roughness:.12});if(k.husk){et.emissive=C(k.glow||'#5fe0d0');et.emissiveMap=et.map;et.emissiveIntensity=6}
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.0130,24,16),et);const ep=e.geometry.attributes.position,uv=e.geometry.attributes.uv;for(let i=0;i<ep.count;i++)uv.setXY(i,.5+ep.getX(i)/.026,.5+ep.getY(i)/.026);e.position.set(s*.031,HY+.0072-u.J.head[1],HZ+.0725-u.J.head[2]);e.rotation.y=s*.03;e.userData.tag='head';B.head.add(e)}
  if(!k.husk){const kk=k.hood?{...k,hair:'none'}:k,h=u.helm?null:hairGeo(kk);if(h){h.translate(-u.J.head[0],-u.J.head[1],-u.J.head[2]);const m=new THREE.Mesh(h,hairMat(k.hairColor));m.castShadow=m.receiveShadow=true;m.userData.tag='hair';B.head.add(m)}}
  return g}
export function roundBox(w,h,d,r,s=2){const g=new THREE.BoxGeometry(w,h,d,s*2,s*2,s*2),p=g.attributes.position,n=g.attributes.normal,q=V(),c=V();const hx=w/2-r,hy=h/2-r,hz=d/2-r;for(let i=0;i<p.count;i++){q.fromBufferAttribute(p,i);c.set(clamp(q.x,-hx,hx),clamp(q.y,-hy,hy),clamp(q.z,-hz,hz));const e=q.clone().sub(c);if(e.lengthSq()<1e-10)e.fromBufferAttribute(n,i);e.normalize();q.copy(c).addScaledVector(e,r);p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,e.x,e.y,e.z)}return g}
class Cloak{constructor(mat,k){this.W=13;this.H=16;this.k=k;const g=new THREE.PlaneGeometry(1,1,this.W-1,this.H-1);this.g=g;this.mesh=new THREE.Mesh(g,mat);this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;this.sw=0;this.side=0;this.t=0;this.R=[];const R=rng(5);for(let i=0;i<this.W;i++)this.R.push(R());this.ref=null}
  update(dt,chest,speed,turn,crouch){this.t+=dt*(1+speed*.8);this.sw=damp(this.sw,clamp(speed/6),4,dt);this.side=damp(this.side,clamp(turn,-1,1),4,dt);const p=this.g.attributes.position,W=this.W,H=this.H,q=V(),w=(fem(this.k)?.178:.2)+.02*this.k.statur+.015*this.k.build,len=1.12*(1-crouch*.25);
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/(W-1)*2-1,v=j/(H-1),a=u*1.22;
      // obere Kante liegt auf den Schultern, darunter fällt der Stoff frei
      q.set(Math.sin(a)*(w+.012),.175-.045*Math.abs(u)**2,-.022-Math.cos(a)*(.115)+(Math.abs(u)>.8?.05*(Math.abs(u)-.8)*5:0));q.applyMatrix4(chest);
      const back=(.03+.10*v+this.sw*(.62*v+.35*v*v)),wv=Math.sin(v*5-this.t*4.2+u*1.6)*(.012+.05*this.sw)*v+Math.sin(u*9+v*2+this.R[i]*2)*.020*Math.min(1,v*3);
      const spread=1+v*(.26+.12*this.sw);p.setXYZ(j*W+i,q.x*spread-this.side*v*v*.22,Math.max(q.y-len*v*(1-this.sw*.24*v)+(v>.97?-(this.R[i])*.06:0),.03),q.z-back-wv-(1-Math.abs(u))*.03*v)}
    p.needsUpdate=true;this.g.computeVertexNormals()}}

// ---- Bewegungen -------------------------------------------------------------
const QI=new THREE.Quaternion(),m0=new THREE.Matrix4(),m1=new THREE.Matrix4(),sX=V(),sP=V();
export function basisQ(d0,p0,d1,p1,out){const f=(m,d,p)=>{sX.crossVectors(d,p).normalize();sP.crossVectors(sX,d).normalize();m.makeBasis(sX,d,sP)};f(m0,d0,p0);f(m1,d1,p1);m0.invert();m1.multiply(m0);return out.setFromRotationMatrix(m1)}
/** Zwei-Knochen-IK: liefert die Richtungen von Ober- und Unterglied. */
export function ik2(root,target,pole,A,B,outU,outL){const d=V().subVectors(target,root);let l=d.length();const L=clamp(l,Math.abs(A-B)+.01,(A+B)*.9985);d.divideScalar(l||1);const c=clamp((A*A+L*L-B*B)/(2*A*L),-1,1),s=Math.sqrt(1-c*c);const p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();outU.copy(d).multiplyScalar(c).addScaledVector(p,s);const e=root.clone().addScaledVector(outU,A),t=root.clone().addScaledVector(d,L);outL.subVectors(t,e).normalize()}
const E3=new THREE.Euler();
// Aktionen: Zeit, rechte Hand (Brustraum), Richtung der Waffe, Drehung und Beugung des Rumpfs. Die Hand folgt einer
// Kurve durch alle Stützstellen, dadurch läuft ein Hieb durch das Ziel, statt an jeder Stelle anzuhalten.
const G0=[-.28,-.26,.24,.05,.35,1,0,0];
const ACT={
  swing:{d:.74,hit:.47,cut:[.36,.62],step:1,k:[[0,...G0],[.18,-.42,.14,.04,-.35,.9,-.2,-.50,-.03],[.33,-.45,.33,-.13,-.25,.62,-.8,-.82,-.07],[.41,-.36,.27,.24,-.75,.40,.55,-.38,.05],[.47,-.07,.06,.53,.0,-.05,1,.14,.18],[.55,.22,-.14,.40,.85,-.35,.35,.56,.25],[.68,.30,-.25,.22,.9,-.35,-.25,.68,.20],[1,...G0]]},
  swing2:{d:.72,hit:.48,cut:[.37,.63],step:-1,k:[[0,.14,-.16,.34,.8,.1,.4,.35,.05],[.20,.28,.08,.24,.95,.35,-.1,.74,.0],[.34,.30,.14,.15,.75,.45,-.55,.90,-.03],[.42,.14,.07,.45,.6,.12,.8,.38,.10],[.48,-.10,.02,.55,-.1,.0,1,-.08,.15],[.57,-.41,-.02,.37,-.9,.0,.4,-.60,.12],[.70,-.48,-.08,.14,-.9,.1,-.4,-.74,.07],[1,...G0]]},
  swing3:{d:1.0,hit:.53,cut:[.44,.62],step:1.5,two:1,k:[[0,-.22,-.2,.28,0,.5,.9,0,0],[.26,-.17,.40,.06,.05,.75,-.6,-.28,-.15],[.40,-.12,.47,-.05,.05,.25,-.97,-.36,-.24],[.47,-.08,.36,.32,0,.75,.65,-.12,-.02],[.53,-.03,-.03,.53,0,-.15,1,.08,.28],[.61,.0,-.30,.41,0,-.62,.8,.14,.46],[.76,.0,-.32,.39,0,-.62,.8,.12,.43],[1,...G0]]},
  punch:{d:.52,hit:.42,step:1,k:[[0,-.18,-.02,.30,0,.2,1,0,.05],[.24,-.24,-.02,.14,0,.2,1,-.42,.02],[.42,-.02,.10,.55,.1,0,1,.46,.16],[.52,-.03,.09,.52,.1,0,1,.44,.15],[1,-.24,-.12,.26,0,.2,1,0,0]]},
  chop:{d:.98,hit:.50,cut:[.40,.52],step:.8,two:1,k:[[0,-.22,-.22,.30,.1,.5,.9,0,0],[.20,-.34,.10,.12,-.4,.85,.1,-.45,-.02],[.36,-.33,.28,-.05,-.55,.62,-.55,-.86,-.06],[.44,-.18,.12,.30,-.45,.5,.7,-.35,.08],[.50,.02,-.12,.50,.55,-.18,.85,.42,.24],[.62,.02,-.13,.50,.56,-.19,.84,.43,.25],[.74,-.06,-.16,.36,.4,.1,.9,.2,.14],[1,-.22,-.22,.30,.1,.5,.9,0,0]]},
  mine:{d:1.05,hit:.52,cut:[.44,.54],step:.6,two:1,k:[[0,-.20,-.22,.32,0,.5,.9,0,0],[.22,-.19,.20,.24,.05,.95,.1,-.18,-.04],[.40,-.13,.47,.0,.1,.6,-.8,-.28,-.18],[.47,-.10,.30,.36,.05,.65,.7,-.08,.08],[.52,-.05,-.16,.52,.02,-.35,.94,.12,.38],[.63,-.05,-.17,.51,.02,-.37,.93,.12,.40],[.76,-.12,-.14,.40,0,.1,1,.05,.22],[1,-.20,-.22,.32,0,.5,.9,0,0]]},
  build:{d:.55,hit:.45,k:[[0,-.26,-.20,.26,.1,.6,.8,0,0],[.28,-.26,.18,.12,0,.95,-.3,-.25,0],[.45,-.12,-.02,.48,.05,.0,1,.15,.1],[.56,-.12,-.02,.47,.05,.0,1,.15,.1],[1,-.26,-.20,.26,.1,.6,.8,0,0]]},
  claw:{d:1.05,hit:.55,step:1.2,two:2,k:[[0,-.25,-.10,.32,0,0,1,0,.15],[.22,-.36,.26,.14,0,.7,.1,-.25,.0],[.42,-.36,.46,-.04,0,.8,-.4,-.42,-.20],[.50,-.24,.28,.36,.05,.2,.9,-.05,.14],[.56,-.06,.0,.58,.1,-.3,.9,.28,.42],[.66,.06,-.22,.44,.1,-.5,.8,.40,.50],[1,-.25,-.10,.32,0,0,1,0,.15]]},
  slam:{d:1.75,hit:.62,cut:[.56,.68],step:1.6,two:1,k:[[0,-.22,-.2,.28,0,.5,.9,0,0],[.25,-.18,.34,.12,.05,.8,-.5,-.2,-.12],[.48,-.12,.50,-.08,.05,.25,-.97,-.34,-.30],[.55,-.10,.46,.10,.02,.6,-.4,-.3,-.18],[.62,-.02,-.10,.52,0,-.35,.95,.06,.42],[.68,.0,-.34,.40,0,-.7,.7,.1,.58],[.82,.0,-.35,.38,0,-.7,.7,.1,.56],[1,...G0]]},
  roar:{d:1.8,hit:.4,two:2,k:[[0,-.25,-.10,.32,0,0,1,0,.15],[.30,-.20,-.16,.36,0,.3,1,0,.34],[.45,-.46,.10,.04,-.7,.5,.3,0,-.34],[.78,-.48,.12,.02,-.7,.5,.3,.05,-.36],[1,...G0]]},
  gather:{d:.9,hit:.55,two:3,k:[[0,-.2,-.35,.3,0,0,1,0,.3],[.35,-.12,-.42,.46,0,-.6,.8,0,.85],[.7,-.10,-.40,.44,0,-.6,.8,.1,.85],[1,-.2,-.35,.3,0,0,1,0,.2]]},
  eat:{d:1.3,hit:.6,k:[[0,-.25,-.25,.25,0,0,1,0,0],[.25,-.06,.20,.17,.4,.4,.6,.05,.03],[.75,-.05,.22,.16,.4,.4,.6,.05,.02],[1,-.25,-.25,.25,0,0,1,0,0]]}};
/** Kurve durch die Stützstellen einer Aktion (Hermite mit angepassten Steigungen). */
function curve(K,t){let i=0;while(i<K.length-2&&K[i+1][0]<=t)i++;const a=K[i],b=K[i+1],p=K[Math.max(0,i-1)],n=K[Math.min(K.length-1,i+2)],h=b[0]-a[0],f=clamp((t-a[0])/h),f2=f*f,f3=f2*f,o=[0];
  for(let j=1;j<9;j++){const s=(b[j]-a[j])/h,s0=i?(a[j]-p[j])/(a[0]-p[0]):0,s1=i<K.length-2?(n[j]-b[j])/(n[0]-b[0]):0,mt=(u,v)=>u*v<=0?0:2*u*v/(u+v);const m0=i?mt(s0,s):0,m1=i<K.length-2?mt(s,s1):0;o[j]=(2*f3-3*f2+1)*a[j]+(f3-2*f2+f)*h*m0+(3*f2-2*f3)*b[j]+(f3-f2)*h*m1}return o}
/** Gedämpfte Feder für Nachschwingen. */
export class Spring{constructor(k=120,c=13){this.k=k;this.c=c;this.x=0;this.v=0}to(t,dt){const n=Math.max(1,Math.ceil(dt/.012)),h=dt/n;for(let i=0;i<n;i++){this.v+=((t-this.x)*this.k-this.v*this.c)*h;this.x+=this.v*h}return this.x}}
const wrap=a=>{a%=Math.PI*2;return a>Math.PI?a-Math.PI*2:a<-Math.PI?a+Math.PI*2:a};
export class Rig{constructor(g){const u=g.userData,J=u.J;this.g=g;this.B=u.B;this.J=J;this.q={};for(const n of BONES)this.q[n]=new THREE.Quaternion();const D=(a,b)=>V(J[b][0]-J[a][0],J[b][1]-J[a][1],J[b][2]-J[a][2]);
    this.r={};for(const S of['L','R'])this.r[S]={u:D('ua'+S,'fa'+S),f:D('fa'+S,'ha'+S),t:D('th'+S,'sh'+S),s:D('sh'+S,'ft'+S)};this.len={};for(const S of['L','R']){const r=this.r[S];this.len[S]=[r.u.length(),r.f.length(),r.t.length(),r.s.length()];for(const n in r)r[n].normalize()}
    this.ph=0;this.t=Math.random()*9;this.act=null;this.crouch=0;this.hand={L:V(.3,.95,.05),R:V(-.3,.95,.05)};this.wdir=V(0,.2,1);this.bow=0;this.draw=0;this.lean=0;this.spd=0;this.air=0;this.dead=0;this.tw=0;this.bend=0;this.mv=V(0,0,1);this.fy={L:0,R:0};this.foot=null;this.block=0;this.guard=0;this.tuck=0;this.gaunt=u.look.husk?u.look.stark?.35:1:0;
    this.hip=new Spring(190,20);this.px=new Spring(95,10);this.pz=new Spring(95,10);this.ax=new Spring(60,12);this.az=new Spring(60,12);this.vl=V();this.freeze=0;this.pl={};this.down=null}
  play(n,onHit,speed=1){if(this.down)return;this.act={n,t:0,done:false,onHit,speed,A:ACT[n]}}
  get busy(){return!!this.act}
  /** Trifft die Waffe gerade? Für die Spur der Klinge. */
  get cutting(){const c=this.act,k=c?.A.cut;return!!k&&c.t>k[0]&&c.t<k[1]}
  set flinch(v){if(v)this.hurt(0,-1,v)}get flinch(){return Math.abs(this.px.x)}
  /** Treffer: Stoßrichtung im Raum der Figur, Stärke um 1. */
  hurt(x,z,p=1){this.px.v+=z*3.4*p;this.pz.v-=x*3.4*p;this.hip.v-=.5*p}
  /** Zusammenbrechen: nach vorn (1) oder nach hinten (-1). */
  die(dir=-1){if(this.down)return;this.act=null;this.down={t:0,dir,s:Math.random()<.5?1:-1}}
  rise(){this.down=null;this.pl={}}
  /** Standfüße bleiben am Boden, bis der Körper sich zu weit weggedreht hat. */
  plant(S,ideal,dt,mvg){const g=this.g,sc=g.scale.x,y=g.rotation.y,c=Math.cos(y),s=Math.sin(y),gx=g.position.x,gz=g.position.z;const W=[gx+(ideal.x*c+ideal.z*s)*sc,gz+(-ideal.x*s+ideal.z*c)*sc,y];let p=this.pl[S];
    if(!p||mvg>.55||Math.hypot(p.x-W[0],p.z-W[1])>.9){p=this.pl[S]={x:W[0],z:W[1],y,k:1};return[ideal.x,ideal.z,0,0]}
    const o=this.pl[S==='L'?'R':'L'],far=Math.hypot(p.x-W[0],p.z-W[1])/sc,tw=Math.abs(wrap(W[2]-p.y));if(p.k>=1&&(far>.13||tw>.55)&&(!o||o.k>=.7)){p.k=0;p.f=[p.x,p.z,p.y]}
    if(p.k<1){p.k=Math.min(1,p.k+dt*3.6);const f=smooth(0,1,p.k);p.x=lerp(p.f[0],W[0],f);p.z=lerp(p.f[1],W[1],f);p.y=p.f[2]+wrap(W[2]-p.f[2])*f}
    const dx=(p.x-gx)/sc,dz=(p.z-gz)/sc;return[dx*c-dz*s,dx*s+dz*c,p.k<1?Math.sin(p.k*Math.PI)*.07:0,wrap(p.y-y)]}
  /** s: speed, vel(lokal), grounded, crouch, bow(0/1), draw, pitch, turn, hold, vy, guard, block, tuck, gh(x,z) Bodenhöhe relativ */
  update(dt,s){if(this.freeze>0){this.freeze-=dt;dt*=.06}
    const J=this.J,B=this.B,Q=this.q,g=this.gaunt;this.t+=dt;this.spd=damp(this.spd,s.speed,10,dt);const sp=this.spd,run=smooth(2.5,4.7,sp),mvg=smooth(.08,.9,sp),D=this.down;this.crouch=damp(this.crouch,s.crouch||0,9,dt);this.bow=damp(this.bow,s.bow||0,10,dt);this.draw=s.draw||0;this.guard=damp(this.guard,s.guard||0,5,dt);this.block=damp(this.block,s.block||0,16,dt);this.tuck=damp(this.tuck,s.tuck||0,18,dt);
    if(s.grounded&&this.air>.45&&!this.lnd){this.hip.v-=clamp((this.vy||0)*-.42,.6,3.2);this.lnd=1}if(!s.grounded)this.lnd=0;this.vy=s.vy??(s.grounded?0:-3);this.air=damp(this.air,s.grounded?0:1,s.grounded?16:9,dt);
    // Beschleunigung neigt den Körper: beim Antritt nach vorn, beim Bremsen zurück, in Kurven nach innen
    const vx=s.vel?.x||0,vz=s.vel?s.vel.z:sp,ddt=Math.max(dt,.004);const acx=clamp((vx-this.vl.x)/ddt,-30,30)+vz*clamp(s.turn||0,-3,3)*.55,acz=clamp((vz-this.vl.z)/ddt,-30,30);this.vl.set(vx,0,vz);const lx=this.ax.to(clamp(acx*.012,-.20,.20),dt),lz=this.az.to(clamp(acz*.013,-.24,.22),dt);
    if(s.vel&&sp>.2)this.mv.lerp(V(s.vel.x,0,s.vel.z).normalize(),1-Math.exp(-10*dt)).normalize();
    const cyc=(.92+.315*sp)*lerp(1,.8,this.crouch)*(1-.22*g),old=this.ph;this.ph=(this.ph+sp/cyc*dt)%1;if(sp>.5&&this.air<.3&&(Math.floor(old*2)!==Math.floor(this.ph*2)))this.foot?.(run);
    // Aktion auswerten
    let a=null,st=0;if(this.act){const c=this.act;c.t+=dt*c.speed/c.A.d;const t=Math.min(c.t,1),e=curve(c.A.k,t);a={h:V(e[1],e[2],e[3]),d:V(e[4],e[5],e[6]).normalize(),tw:e[7],bd:e[8],two:c.A.two||0};st=(c.A.step||0)*smooth(.24,c.A.hit,t)*(1-smooth(.74,1,t));if(!c.done&&t>=c.A.hit){c.done=true;c.onHit?.()}if(c.t>=1)this.act=null}
    this.st=damp(this.st||0,st,18,dt);const sa=Math.abs(this.st);
    this.tw=damp(this.tw,a?a.tw:0,a?46:9,dt);this.bend=damp(this.bend,a?a.bd:0,a?34:8,dt);const kneel=a&&a.two===3?1:0;this.kn=damp(this.kn||0,kneel,9,dt);
    const P=this.ph*Math.PI*2,br=Math.sin(this.t*1.6),idle=(1-mvg)*(1-this.guard*.7)*(1-g),ws=Math.sin(this.t*.31)+.35*Math.sin(this.t*.83+1);const wsS=clamp(ws*1.6,-1,1)*idle;
    // Becken: beim Gehen am höchsten über dem Standbein, beim Rennen dort am tiefsten
    const bob=lerp(-Math.cos(P*2-.25)*.019,-Math.cos(P*2-2.26)*.046,run)*mvg*(1-this.air),lat=Math.sin(P-.38),fwd=Math.cos(P);
    const cr=Math.max(this.crouch*.25,this.kn*.36)+g*.07+this.guard*.045*(1-run)+this.block*.05+sa*.055+this.tuck*.26;
    const hy0=this.hip.to(-cr-.012-.030*run-mvg*.016+this.air*.03,dt),hy=clamp(hy0,-.62,.12)+bob+br*.0025;
    const hp=B.hips.position.set(J.hips[0]+lat*lerp(.024,.010,run)*mvg+wsS*.030,J.hips[1]+hy,J.hips[2]-(this.crouch+this.kn)*.06+this.st*.07+lz*.10);
    const L=(n,x,y,z)=>B[n].quaternion.setFromEuler(E3.set(x,y,z,'YXZ'));const bo=this.bow,by=-1.05*bo;
    const px=clamp(this.px.to(0,dt),-.7,.7),pz=clamp(this.pz.to(0,dt),-.6,.6);
    const fw=(.045+.15*run)*mvg+this.crouch*.34+this.kn*.35+g*.22+lz+this.guard*.07+this.block*.05+this.tuck*1.35;
    const yaw=-fwd*lerp(.09,.17,run)*mvg,list=lat*lerp(.045,.030,run)*mvg+wsS*.045;
    L('hips',fw*.35+px*.18,yaw+by*.25+this.tw*.30+this.guard*-.10,list-lx*.55+pz*.2);L('spine',fw*.35+this.bend*.4+px*.45,-yaw*.8+this.tw*.30+by*.3,-list*.8-lx*.25+pz*.4);L('chest',fw*.3+this.bend*.6+br*.014+px*.45,-yaw*lerp(1.3,1.55,run)+this.tw*.40+by*.45,-list*.5+pz*.4+lx*.2);
    // Der Kopf gleicht die Bewegungen des Rumpfs aus und bleibt ruhig
    const pit=clamp(s.pitch||0,-.7,.7),ny=-(this.tw*.92+by*.98-this.guard*.10-yaw*1.1),lk=s.look||0;L('neck',-fw*.42-this.bend*.45+pit*.3-g*.1-px*.35,ny*.45+lk*.4,lx*.25-pz*.35);L('head',-fw*.45-this.bend*.45+pit*.4-g*.1-px*.45+Math.sin(this.t*.6)*.015+this.tuck*1.0,ny*.55+lk*.6+idle*(Math.sin(this.t*.37)*.07+Math.sin(this.t*.21+2)*.06),g*.12*Math.sin(this.t*.9)+lx*.30-pz*.35);
    // Zusammenbruch: erst geben die Knie nach, dann kippt der Rumpf
    let fk=0,ft=0;if(D){D.t+=dt;fk=smooth(0,.42,D.t);const q=clamp((D.t-.30)/.52);ft=q*q*(1+.0*q);if(D.t>.82)ft=1-Math.sin(clamp((D.t-.82)/.28)*Math.PI)*.045;const f=D.dir>0;hp.y=lerp(lerp(J.hips[1]+hy,f?.50:.46,fk),.125,ft);hp.z=lerp(hp.z,f?.04:-.16,fk)+(f?.30:-.24)*ft;L('hips',lerp(lerp(fw*.35,f?.18:.10,fk),f?1.50:-1.48,ft),D.s*.18*ft,D.s*.10*ft);L('spine',lerp(f?.30*fk:.35*fk,f?.02:.06,ft),D.s*.10*ft,D.s*.08*ft);L('chest',lerp(.30*fk,f?-.03:.04,ft),D.s*.12*ft,0);L('neck',lerp(.35*fk,f?-.18:-.10,ft),D.s*.35*ft,0);L('head',lerp(.35*fk,f?-.2:-.12,ft),D.s*.55*ft,D.s*.15*ft)}
    // Globale Orientierungen im Figurenraum
    Q.hips.copy(B.hips.quaternion);Q.spine.copy(Q.hips).multiply(B.spine.quaternion);Q.chest.copy(Q.spine).multiply(B.chest.quaternion);
    const spP=B.spine.position.clone().applyQuaternion(Q.hips).add(hp),chP=B.chest.position.clone().applyQuaternion(Q.spine).add(spP);
    // Beine
    const stF=lerp(.62,.37,run),dU=V(),dL=V();
    for(const S of['L','R']){const sd=S==='L'?1:-1,ph=(this.ph+(S==='L'?0:.5))%1,sl=cyc*stF;let off,up=0,pi=0,con=1;
      if(ph<stF){const f=ph/stF;off=lerp(.5,-.5,f)*sl;pi=f<.16?-(1-f/.16)*lerp(.34,.10,run):f>.62?Math.pow((f-.62)/.38,1.4)*lerp(.62,.80,run):0}
      else{const f=(ph-stF)/(1-stF);con=0;off=lerp(-.5,.5,f*f*(3-2*f)+Math.sin(f*Math.PI*2)*-.035)*sl;const kick=Math.sin(Math.pow(f,.72)*Math.PI);up=lerp(kick*.085+Math.exp(-(((f-.12)*7)**2))*.03,kick*.34+Math.sin(clamp(f*1.2)*Math.PI)*.05,run);pi=f<.45?lerp(lerp(.62,.80,run),lerp(.25,1.05,run),f/.45):lerp(lerp(.25,1.05,run),lerp(-.34,-.10,run),smooth(.45,.92,f))}
      off*=mvg;up*=mvg;pi*=mvg;const wd=.108*lerp(1.10,.62,run)+(1-mvg)*.022+bo*.03+this.guard*.035+sa*.02;
      const sx=sd*wd,sz=-.02+(1-mvg)*(sd*(-.03-.16*bo+.24*this.kn+(this.guard*.13+this.block*.05)*(1-bo)))+.03*run+sd*this.st*.20*(1-.6*mvg);
      const pp=this.plant(S,V(sx,0,sz),dt,mvg+this.air+sa*.4+this.tuck+(D?1:0));const ix=lerp(pp[0],sx,mvg),iz=lerp(pp[1],sz,mvg);up+=pp[2]*(1-mvg);const fyw=pp[3]*(1-mvg);
      const tx=ix+this.mv.x*off,tz=iz+this.mv.z*off;let gr=0,sl2=0;if(s.gh){gr=clamp(s.gh(tx,tz),-.35,.35);if(con)sl2=clamp(Math.atan2(s.gh(tx,tz+.13)-s.gh(tx,tz-.07),.20),-.5,.5)}this.fy[S]=damp(this.fy[S],gr,18,dt);
      const ty=.095+up+Math.max(0,Math.sin(Math.max(0,pi)))*.105*(con||run<.5?1:.4)+this.fy[S]*(1-this.air);this['sl'+S]=damp(this['sl'+S]||0,sl2,12,dt);pi-=this['sl'+S];
      let T=V(tx,ty,tz);if(this.kn>.01&&S==='R'){T.y+=this.kn*.06;T.z-=this.kn*.10;pi+=this.kn*.9}
      if(this.air>.01){const rs=smooth(-2,3,this.vy),A=V(sd*.11,lerp(S==='L'?.16:.10,S==='L'?.40:.14,rs),lerp(S==='L'?.14:-.05,S==='L'?.20:-.24,rs));T.lerp(A,this.air);pi=lerp(pi,lerp(.25,.7,rs),this.air)}
      const r=B['th'+S].position.clone().applyQuaternion(Q.hips).add(hp),l=this.len[S];const kp=V(sd*(.14+.25*this.kn+.10*this.guard)+(this.st&&sd*this.st>0?.02:0),0,1);
      if(D){const f=D.dir>0,e=f?V(sd*.15,.05,-.16):V(sd*.15,.06,lerp(.10,.20,fk));T.lerp(e,fk);if(f)T.lerp(V(r.x+sd*.05,.07,r.z-.80+(S==='R'?.10:0)),ft);else T.lerp(V(r.x+sd*.10,.07,r.z+(sd*D.s>0?.80:.62)),ft);pi=lerp(pi,f?1.25:-.1,fk);kp.set(sd*(.15+.5*ft),f?-.6*ft:.8*ft,1-.6*ft)}
      ik2(r,T,kp.clone().applyAxisAngle(V(0,1,0),fyw*.5),l[2],l[3],dU,dL);
      const pl=V(0,0,1),p2=V(sd*.12,D?kp.y:0,D?kp.z:1).applyAxisAngle(V(0,1,0),fyw*.6);basisQ(this.r[S].t,pl,dU,p2,Q['th'+S]);basisQ(this.r[S].s,pl,dL,p2,Q['sh'+S]);Q['ft'+S].setFromEuler(E3.set(pi,sd*.14+fyw+(this.guard*(S==='R'?-.35:0)+sa*(S==='R'?-.3:0))*(1-mvg),0,'YXZ'));if(D&&ft>.01)Q['ft'+S].slerp(QI.copy(Q['sh'+S]),ft*.8);
      B['th'+S].quaternion.copy(QI.copy(Q.hips).invert().multiply(Q['th'+S]));B['sh'+S].quaternion.copy(QI.copy(Q['th'+S]).invert().multiply(Q['sh'+S]));B['ft'+S].quaternion.copy(QI.copy(Q['sh'+S]).invert().multiply(Q['ft'+S]))}
    // Arme
    const CH=v=>v.applyQuaternion(Q.chest).add(chP);const hold=s.hold,gu=this.guard*(1-run)*(1-bo),bl=this.block;const T={},W={R:V(.05,-.25,1),L:V(0,0,1)};
    for(const S of['L','R']){const sd=S==='L'?1:-1,sw=(S==='L'?-1:1)*Math.cos(P-.25)*mvg,x=J['ua'+S][0];
      let h=V(x+sd*lerp(.085,.07,run),lerp(-.35,-.14,run)+Math.max(0,sw)*lerp(.05,.12,run)+br*.004,lerp(.045,.10,run)+sw*lerp(.15,.27,run));h.x-=sd*Math.max(0,sw)*lerp(.03,.13,run);h.z-=lz*.25;h.x+=pz*.25;h.z+=px*-.35;h.y+=Math.abs(px)*.10;
      if(this.air>.1){h.x+=sd*.18*this.air;h.y+=lerp(.24,.08,smooth(-3,3,this.vy))*this.air}
      if(gu>.01&&!g)h.lerp(S==='R'?hold?V(-.23,-.09,.30):V(-.15,.0,.30):hold?V(.20,-.10,.26):V(.16,.04,.36),gu);
      if(g){h.lerp(V(x+sd*.05,-.12+Math.sin(this.t*1.3+sd)*.03,.34+sw*.06),hold&&S==='R'?.4:1)}
      if(this.tuck>.01)h.lerp(V(sd*.12,-.30,.34),this.tuck);
      if(hold==='torch'&&S==='L'){h.set(.30,.08+br*.008+Math.abs(sw)*.03,.34);W.L.set(.15,1,.12)}
      T[S]=CH(h)}
    if(hold&&hold!=='bow')W.R.set(.02+.10*gu,.12-.3*run+.75*gu,1-.25*gu);
    if(bl>.01){const h=CH(V(-.17,.08,.40)),d=V(.95,.30,.12).normalize().applyQuaternion(Q.chest);T.R.lerp(h,bl);W.R.lerp(d,bl).normalize();if(hold&&hold!=='torch')T.L.lerp(h.clone().addScaledVector(d,.36).add(V(0,0,.03)),bl);else T.L.lerp(CH(V(.12,.12,.36)),bl)}
    if(a){T.R=CH(a.h.clone());W.R.copy(a.d).applyQuaternion(Q.chest);if(a.two===1){T.L=T.R.clone().addScaledVector(W.R,-.24);T.L.add(V(.02,0,0).applyQuaternion(Q.chest));W.L.copy(W.R)}else if(a.two===2)T.L=CH(V(-a.h.x*1.0,a.h.y*.9,a.h.z));else if(a.two===3)T.L=CH(V(-a.h.x+.02+Math.sin(this.t*9)*.03,a.h.y+Math.sin(this.t*11)*.03,a.h.z));else if(hold!=='torch')T.L=CH(V(.21+Math.abs(this.tw)*.10,-.10-this.tw*.06,.20-this.tw*.22))}
    if(D){for(const S of['L','R']){const sd=S==='L'?1:-1;const lim=V(sd*lerp(.24,.42,ft),lerp(-.30,D.dir>0?.16:sd*D.s>0?.10:-.22,ft),lerp(.12,D.dir>0?.12:-.02,ft));T[S].lerp(CH(lim),Math.max(fk*.8,ft));T[S].y=Math.max(.05,T[S].y)}W.R.lerp(V(-.6,-.1,.6),fk).normalize()}
    const fast=a?70:D?14:16;for(const S of['L','R']){this.hand[S].lerp(T[S],1-Math.exp(-(a&&!a.two&&S==='L'?18:fast)*dt))}this.wdir.lerp(W.R,1-Math.exp(-(a?55:12)*dt)).normalize();
    const hl=this.hand.L.clone(),hr=this.hand.R.clone();let wl=W.L.clone();
    if(bo>.01){const c=Math.cos(pit),sn=-Math.sin(pit),dir=V(0,sn,c),eye=V(-.02,1.50+hy,.0);const a1=eye.clone().addScaledVector(dir,.66),a2=eye.clone().addScaledVector(dir,lerp(.44,.06,this.draw)).add(V(-.035,-.02,0));hl.lerp(a1,bo);hr.lerp(a2,bo);wl.lerp(V(0,c,-sn),bo).normalize();this.bowDir=dir}
    for(const S of['L','R']){const sd=S==='L'?1:-1,r=B['ua'+S].position.clone().applyQuaternion(Q.chest).add(chP),l=this.len[S],tg=S==='L'?hl:hr;const pole=V(sd*(.55+.25*gu),-.62,-.75).applyQuaternion(Q.chest);if(bo>.01)pole.lerp(S==='R'?V(-.8,.25,-.6):V(.5,-.8,0),bo).normalize();
      ik2(r,tg,pole,l[0],l[1],dU,dL);const p0=V(sd*.55,-.62,-.75);basisQ(this.r[S].u,p0,dU,pole,Q['ua'+S]);basisQ(this.r[S].f,p0,dL,pole,Q['fa'+S]);
      const wv=S==='R'?this.wdir:wl;const useW=(S==='R'&&(hold&&hold!=='bow'||a))||(S==='L'&&(bo>.3||hold==='torch'||(a&&a.two===1)));if(useW)basisQ(this.r[S].f,V(0,0,1),dL.clone().addScaledVector(wv,.12).normalize(),wv,Q['ha'+S]);else{Q['ha'+S].copy(Q['fa'+S]);const nf=basisQ(this.r[S].f,V(0,0,1),dL,V(-sd*.5,0,1).applyQuaternion(Q.chest),QI);Q['ha'+S].copy(nf)}
      B['ua'+S].quaternion.copy(QI.copy(Q.chest).invert().multiply(Q['ua'+S]));B['fa'+S].quaternion.copy(QI.copy(Q['ua'+S]).invert().multiply(Q['fa'+S]));B['ha'+S].quaternion.copy(QI.copy(Q['fa'+S]).invert().multiply(Q['ha'+S]))}
    const ck=this.g.userData.cloak;if(ck){m0.compose(chP,Q.chest,V(1,1,1));ck.update(dt,m0,sp*Math.max(.2,this.mv.z)+(this.air>.4?3:0),s.turn||0,Math.max(this.crouch,this.kn,D?ft:0))}}
}
