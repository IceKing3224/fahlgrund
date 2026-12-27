// Bewuchs, Felsen und sammelbare Vorkommen
import * as THREE from 'three';
import {clamp,lerp,smooth,rng,V,tex,patch,triMat,mergeGeos,tube,paint,noise3,fbm2} from './core.js';
import {SIZE,WATER,LAVA,LAKE,PLACES,LANDS} from './terrain.js';
const M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=V(),S=V();
/** Windbewegung über das Attribut "sway". */
export function windy(m,amt=1){return patch(m,'wind'+amt,s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float sway;uniform vec4 uAtmo[9];').replace('#include <begin_vertex>',`#include <begin_vertex>
  {vec3 ip=vec3(0.);
  #ifdef USE_INSTANCING
   ip=instanceMatrix[3].xyz;
  #endif
  float t=uAtmo[0].w,ph=ip.x*.13+ip.z*.17;float g=sin(t*.9+ph)*.6+sin(t*2.1+ph*2.+position.y*.4)*.25+.4;
  transformed.xz+=uAtmo[5].xy*g*sway*${amt.toFixed(2)};transformed.y+=sin(t*2.7+position.x*2.+position.z*1.7+ph)*sway*.12*${amt.toFixed(2)};}`);
  if(!s.uniforms.uAtmo)s.uniforms.uAtmo={value:THREE.ShaderLib.standard.uniforms.uAtmo.value}})}
function leafMat(t,o={}){const m=new THREE.MeshStandardMaterial({map:tex[t],alphaTest:.42,side:THREE.DoubleSide,roughness:.8,vertexColors:true,...o});
  patch(m,'leaf',s=>{s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`{ // Deckung in der Ferne erhalten, Laub direkt vor der Kamera auflösen
    vec2 tx=dFdx(vMapUv)*256.,ty=dFdy(vMapUv)*256.;float mip=max(0.,.5*log2(max(dot(tx,tx),dot(ty,ty))));diffuseColor.a*=1.+mip*.20;
    float cd=length(vViewPosition);if(cd<5.2&&fract(52.98*fract(dot(gl_FragCoord.xy+uAtmo[6].w*5.588,vec2(.06711,.00584))))>smoothstep(2.6,5.2,cd))discard;}
    #include <alphatest_fragment>`);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
   .replace('#include <opaque_fragment>','{float bk=pow(saturate(dot(normalize(vFogW-uAtmo[4].xyz),uAtmo[0].xyz)),4.);outgoingLight+=diffuseColor.rgb*uAtmo[2].rgb*bk*1.6;}\n#include <opaque_fragment>')});return windy(m)}
function card(list,o,dir,up,len,wid,droop,shade,swayBase){ // zweiteilige, geknickte Astkarte
  const side=V().crossVectors(dir,up).normalize(),p1=o.clone().addScaledVector(dir,len*.5),p2=o.clone().addScaledVector(dir,len*.97);p1.y-=droop*len*.18;p2.y-=droop*len*.62;const ps=[o,p1,p2],pos=[],uv=[],nor=[],sw=[],col=[];
  const n=dir.clone().setY(0).normalize().multiplyScalar(.75).add(V(0,.65,0)).normalize();
  for(let i=0;i<3;i++)for(const s of[-1,1]){const q=ps[i].clone().addScaledVector(side,s*wid*.5);pos.push(q.x,q.y,q.z);uv.push(i/2,s*.5+.5);nor.push(n.x,n.y,n.z);sw.push(swayBase+i*.07);const g=shade*(.55+.25*i);col.push(g,g,g)}
  const g=new THREE.BufferGeometry();for(const[k,a,z]of[['position',pos,3],['uv',uv,2],['normal',nor,3],['sway',sw,1],['color',col,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,z));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4]);list.push(g)}
function sway(g,f){const p=g.attributes.position,a=new Float32Array(p.count);for(let i=0;i<p.count;i++)a[i]=f(p.getX(i),p.getY(i),p.getZ(i));g.setAttribute('sway',new THREE.BufferAttribute(a,1));return g}
function firTree(seed,lod){const R=rng(seed),H=15+R()*5,pts=[],lv=lod?17:34,leaf=[];let bx=0,bz=0;for(let i=0;i<=7;i++){pts.push(V(bx,i/7*H,bz));bx+=(R()-.5)*.22;bz+=(R()-.5)*.22}
  const at=y=>{const f=clamp(y/H*7,0,6.999),i=f|0;return pts[i].clone().lerp(pts[i+1],f-i)};
  const wood=[tube(pts,t=>lerp(.34,.03,Math.pow(t,.8))*(1+.7*Math.exp(-t*22)),lod?4:8,2)];
  for(let i=0;i<lv;i++){const t=i/lv,y=H*(.25+.74*Math.pow(t,.92));const o=at(y),L=lerp(3.5,.5,Math.pow(t,.9))*(.8+R()*.4),n=lod?5:t>.85?5:6,a0=R()*6.28;
    for(let k=0;k<n;k++){if(!lod&&t<.16&&R()<.6){const a=a0+k/n*6.28;if(R()<.7)wood.push(tube([o,o.clone().add(V(Math.cos(a)*L*.35,-.15,Math.sin(a)*L*.35)),o.clone().add(V(Math.cos(a)*L*.6,-.45,Math.sin(a)*L*.6))],u=>.04*(1-u*.8),3));continue}
      const a=a0+k/n*6.283+(R()-.5)*.5,d=V(Math.cos(a),lerp(-.18,.55,t*t),Math.sin(a)).normalize(),up=V((R()-.5)*(.7+t*2.4),1,(R()-.5)*(.7+t*2.4)).normalize();const dr=lerp(.72,.15,t),sh=.72+R()*.5,sb=.02+t*.18;card(leaf,o,d,up,L*(lod?1.15:1),L*(lod?.8:.44),dr,sh,sb);if(!lod){const w=V(-d.z,0,d.x);for(const q of[-1,1]){const e=o.clone().addScaledVector(d,L*(.30+R()*.12));e.y-=dr*L*.10;card(leaf,e,d.clone().addScaledVector(w,q*(.55+R()*.3)).normalize(),V((R()-.5)*1.2,1,(R()-.5)*1.2).normalize(),L*(.48+R()*.16),L*.27,dr*.8,sh*(.8+R()*.35),sb+.03)}}}}
  if(!lod)card(leaf,at(H*.95),V(.02,1,0).normalize(),V(1,0,0),1.5,.6,0,1,.2);
  return{wood:sway(mergeGeos(wood),(x,y)=>y*y*.0006),leaf:mergeGeos(leaf),r:.42,h:H}}
function branchy(seed,o){const R=rng(seed),wood=[],leaf=[];
  const grow=(p,d,len,r,lv)=>{const n=lv?5:7,pts=[p.clone()],q=p.clone(),dir=d.clone();const ends=[];for(let i=0;i<n;i++){dir.x+=(R()-.5)*o.gnarl;dir.z+=(R()-.5)*o.gnarl;dir.y+=(R()-.5)*o.gnarl*.6+(lv?o.lift:0.05);dir.normalize();q.addScaledVector(dir,len/n);pts.push(q.clone());ends.push([q.clone(),dir.clone(),(i+1)/n])}
    wood.push(tube(pts,t=>r*lerp(1,lv>=o.lv?.08:.42,t)*(lv?1:1+1.1*Math.exp(-t*14)),o.lod?3:lv?lv>1?3:5:9,lv?1:2));
    if(lv<o.lv){const c=lv?o.kids[1]:o.kids[0];for(let i=0;i<c;i++){const e=ends[Math.min(n-1,Math.floor(n*(lv?.3:.45)+i/c*n*(lv?.7:.6)))],a=i*2.4+R()*1.2,b=V(Math.cos(a),.25+R()*.5,Math.sin(a)).normalize().lerp(e[1],.25).normalize();grow(e[0],b,len*(.5+R()*.22)*(lv?.8:.85),r*lerp(1,.42,e[2])*.62,lv+1)}}
    else if(o.leaf&&o.leaf){for(let k=0;k<(o.lod?6:9);k++){const c=ends[Math.max(0,n-1-(k>>(o.lod?0:1)))][0].clone().add(V((R()-.5)*.9,(R()-.3)*.7,(R()-.5)*.9)),a=R()*6.28,w=o.leaf*(o.lod?1.35:.42+R()*.4),dd=V(Math.cos(a),-.35+R()*1.1,Math.sin(a)).normalize();card(leaf,c.clone().addScaledVector(dd,-w*.5),dd,V(R()-.5,1,R()-.5).normalize(),w,w,.25,.65+R()*.7,.12)}}};
  grow(V(0,-.2,0),V(o.lean*(R()-.5),1,o.lean*(R()-.5)).normalize(),o.H,o.r,0);
  return{wood:sway(mergeGeos(wood),(x,y)=>y*y*.0008),leaf:leaf.length?mergeGeos(leaf):null,r:o.r*1.15,h:o.H*1.4}}
export function rockGeo(seed,det=3,flat=.75){const g=new THREE.IcosahedronGeometry(1,det),R=rng(seed),ps=[];for(let i=0;i<9;i++){const a=R()*6.28,y=R()*2-1,s=Math.sqrt(1-y*y);ps.push([V(Math.cos(a)*s,y,Math.sin(a)*s),.62+R()*.3])}
  const p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();let r=1;for(const[n,d]of ps){const c=v.dot(n);if(c>.01)r=Math.min(r,d/c)}r*=.92+.22*noise3(v.x*2.3+seed,v.y*2.3+9,v.z*2.3+9)+.05*noise3(v.x*7+3,v.y*7+3,v.z*7);v.multiplyScalar(r);p.setXYZ(i,v.x,v.y*flat,v.z)}
  return smoothN(g)}
export function smoothN(g){ // verschweißte Normalen für nicht indizierte Geometrien
  g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,m=new Map();const k=i=>Math.round(p.getX(i)*500)+','+Math.round(p.getY(i)*500)+','+Math.round(p.getZ(i)*500);for(let i=0;i<p.count;i++){const q=k(i);let e=m.get(q);if(!e)m.set(q,e=V());e.x+=n.getX(i);e.y+=n.getY(i);e.z+=n.getZ(i)}for(let i=0;i<p.count;i++){const e=m.get(k(i));P.copy(e).normalize();n.setXYZ(i,P.x,P.y,P.z)}return g}
function shroom(){const L=[],R=rng(3);for(let i=0;i<6;i++){const a=i*1.1+R(),d=.05+R()*.2,h=.12+R()*.24,x=Math.cos(a)*d,z=Math.sin(a)*d,r=.05+h*.28;L.push(paint(tube([V(x,0,z),V(x*1.1,h*.5,z*1.1),V(x*1.3,h,z*1.3)],t=>.018*(1.3-t*.5),6),.5,.62,.6));
    const c=new THREE.SphereGeometry(r,14,7,0,6.283,0,1.5);c.scale(1,.75,1);c.translate(x*1.3,h-.01,z*1.3);const p=c.attributes.position,k=new Float32Array(p.count*3);for(let j=0;j<p.count;j++){const f=clamp((p.getY(j)-h)/(r*.75));k[j*3]=lerp(.35,.12,f);k[j*3+1]=lerp(1.5,.45,f);k[j*3+2]=lerp(1.35,.42,f)}c.setAttribute('color',new THREE.BufferAttribute(k,3));L.push(c)}return mergeGeos(L)}
function crossCards(n,w,h,tilt,seed,sh=1){const L=[],R=rng(seed);for(let i=0;i<n;i++){const a=i/n*6.283+R()*.5,g=new THREE.BufferGeometry(),c=Math.cos(a),s=Math.sin(a),W=w*(.8+R()*.4),H=h*(.8+R()*.4),pos=[],uv=[],nor=[],sw=[],col=[];for(let j=0;j<4;j++){const t=j/3,o=tilt*Math.pow(t,1.3)*H,y=H*(t-tilt*.55*t*t);for(const k of[-.5,.5]){pos.push(c*o-s*W*k,y,s*o+c*W*k);uv.push(k+.5,t);nor.push(c*.3,.95,s*.3);sw.push(t*t*.12);const b=(.45+.7*t)*sh;col.push(b,b,b)}}
    for(const[k,A,z]of[['position',pos,3],['uv',uv,2],['normal',nor,3],['sway',sw,1],['color',col,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(A,z));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6,5,7,6]);L.push(g)}return mergeGeos(L)}
function flax(){const L=[],R=rng(8);for(let i=0;i<11;i++){const a=R()*6.28,d=R()*.16,x=Math.cos(a)*d,z=Math.sin(a)*d,h=.7+R()*.45,lx=(R()-.5)*.35,lz=(R()-.5)*.35;const t=paint(tube([V(x,0,z),V(x+lx*.4,h*.55,z+lz*.4),V(x+lx,h,z+lz)],u=>.009*(1.2-u*.6),4),.20,.24,.10);L.push(t);
    for(let k=0;k<3;k++){const b=new THREE.IcosahedronGeometry(.028,1);b.scale(1,1.5,1);b.translate(x+lx+(R()-.5)*.09,h-k*.05,z+lz+(R()-.5)*.09);L.push(paint(b,.34,.42,.62))}}
  const g=mergeGeos(L);return sway(g,(x,y)=>y*y*.12)}
function bush(){const L=[],R=rng(15),B=[];for(let i=0;i<13;i++){const a=R()*6.28,e=.2+R()*.9,d=V(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e));card(L,V(0,.05,0).addScaledVector(d,.12),d,V(R()-.5,1,R()-.5).normalize(),.95+R()*.35,.95,.15,.55+R()*.5,.03)}
  for(let i=0;i<26;i++){const a=R()*6.28,e=.15+R()*1.1,r=.6+R()*.28,b=new THREE.IcosahedronGeometry(.034,1);b.translate(Math.cos(a)*Math.cos(e)*r,.1+Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r);B.push(paint(b,.55,.02,.05))}
  return{leaf:mergeGeos(L),wood:sway(mergeGeos(B),()=>.05)}}
function reed(){const L=[],R=rng(31);for(let i=0;i<15;i++){const a=R()*6.28,d=R()*.3,x=Math.cos(a)*d,z=Math.sin(a)*d,h=1.1+R()*.9,lx=(R()-.5)*.4,lz=(R()-.5)*.4;L.push(paint(tube([V(x,0,z),V(x+lx*.3,h*.55,z+lz*.3),V(x+lx,h,z+lz)],u=>.012*(1.2-u*.8),4),.17,.19,.07));if(i%2===0){const c=new THREE.CapsuleGeometry(.028,.16,3,8);c.translate(x+lx*.82,h*.86,z+lz*.82);L.push(paint(c,.13,.06,.03))}}return sway(mergeGeos(L),(x,y)=>y*y*.05)}
function flower(petal,heart,n,h){const L=[],R=rng(n*7);for(let f=0;f<3;f++){const a=f*2.1+R(),d=f?.16+R()*.08:0,x=Math.cos(a)*d,z=Math.sin(a)*d,H=h*(1-.25*f*R());L.push(paint(tube([V(x,0,z),V(x*1.2,H*.6,z*1.2),V(x*1.35,H,z*1.35)],.011,5),.10,.16,.08));for(let i=0;i<n;i++){const p=new THREE.SphereGeometry(.06,8,6);p.scale(.42,.16,1.15);p.translate(0,0,.062);p.rotateX(-.62);p.rotateY(i/n*6.283);p.translate(x*1.35,H,z*1.35);L.push(paint(p,...petal))}const c=new THREE.IcosahedronGeometry(.024,1);c.translate(x*1.35,H+.02,z*1.35);L.push(paint(c,...heart));for(let i=0;i<3;i++){const g=i*2.1+R(),q=new THREE.SphereGeometry(.07,8,5);q.scale(.5,.1,1.3);q.translate(0,0,.08);q.rotateY(g);q.translate(x,.03,z);L.push(paint(q,.07,.12,.05))}}return mergeGeos(L)}
function shards(seed,n,thin){const L=[],R=rng(seed);for(let i=0;i<n;i++){const h=(i?.4+R()*.7:1.25)*(thin?1:.85),r=h*(thin?.13:.24),g=new THREE.CylinderGeometry(r*.55,r,h,thin?6:5,1),t=new THREE.ConeGeometry(r*.55,h*.38,thin?6:5);t.translate(0,h*.69,0);const m=mergeGeos([g.toNonIndexed(),t.toNonIndexed()]);m.translate(0,h*.42,0);m.rotateZ(i?.25+R()*.55:.06);m.rotateY(i*2.4+R());m.translate(Math.cos(i*2.4)*(i?.16:0),0,-Math.sin(i*2.4)*(i?.16:0));m.computeVertexNormals();L.push(m)}return mergeGeos(L)}
function stick(){return mergeGeos([tube([V(-.55,.04,0),V(-.1,.06,.05),V(.3,.05,-.02),V(.6,.07,.06)],t=>.034*(1-t*.5),6),tube([V(.05,.06,.03),V(.2,.09,.2),V(.32,.07,.34)],t=>.02*(1-t*.6),5)])}

// Definition der Vorkommen: Werkzeug, Trefferpunkte, Ertrag
/** pow: nötige Güte von Axt oder Picke, fx: Farbe der Splitter. */
export const NODE={
 alder:{name:'Moorerle',tool:'axe',pow:2,hp:6,yield:{bogwood:5},per:{},tree:1},
 pine:{name:'Firntanne',tool:'axe',pow:3,hp:7,yield:{frostwood:5,resin:1},per:{},tree:1},
 char:{name:'Kohlbaum',tool:'axe',pow:4,hp:7,yield:{emberwood:5},per:{},tree:1},
 bogore:{name:'Sumpferz',tool:'pick',pow:2,hp:7,yield:{stone:1,bronze:4},per:{}},
 frostore:{name:'Firnerz',tool:'pick',pow:3,hp:8,yield:{stone:1,firn:4},per:{}},
 crystal:{name:'Frostkristall',tool:'pick',pow:3,hp:5,yield:{crystal:2},per:{}},
 glutore:{name:'Gluterz',tool:'pick',pow:4,hp:9,yield:{stone:1,glut:4},per:{}},
 obsid:{name:'Obsidian',tool:'pick',pow:4,hp:6,yield:{obsidian:3},per:{}},
 reed:{name:'Rohrkolben',hand:1,yield:{reed:2,fiber:1}},
 lotus:{name:'Sumpfblüte',hand:1,yield:{lotus:1}},
 frostfl:{name:'Eisblume',hand:1,yield:{frostfl:1}},
 ashlily:{name:'Aschenlilie',hand:1,yield:{ashlily:1}},
 fir:{name:'Schwarztanne',tool:'axe',hp:5,yield:{wood:4,resin:1},per:{wood:1},tree:1},
 dead:{name:'Totholz',tool:'axe',hp:3,yield:{wood:3},per:{wood:1},tree:1},
 oak:{name:'Rosteiche',tool:'axe',hp:6,yield:{wood:6},per:{wood:1},tree:1},
 rock:{name:'Fels',tool:'pick',hp:5,yield:{stone:4},per:{stone:1}},
 ore:{name:'Eisenader',tool:'pick',hp:5,yield:{stone:1,iron:3},per:{stone:1}},
 bush:{name:'Blutbeerenstrauch',hand:1,yield:{berry:3}},
 flax:{name:'Aschflachs',hand:1,yield:{fiber:2}},
 shroom:{name:'Fahlpilz',hand:1,yield:{shroom:2}},
 stick:{name:'Ast',hand:1,yield:{wood:1}},
 pebble:{name:'Loser Stein',hand:1,yield:{stone:1}}};
const SOLID=new Set(['rock','ore','bogore','frostore','glutore','crystal','obsid']);
export class Flora{
  constructor(ter,group,q){this.ter=ter;this.group=group;this.nodes=[];this.cell=new Map();this.types={};this.deco=[];
    const bark=windy(triMat({map:'bark',scale:.55,vertexColors:false,color:0xc9c2ba})),bark2=windy(triMat({map:'bark',scale:.7,color:0xe2ddd6})),firM=leafMat('fir',{color:0xfff0c4}),oakM=leafMat('leaves',{color:0xe8dcc8}),fernM=leafMat('fern',{color:0xb9b48f}),bushM=leafMat('leaves',{color:0x7f9a72});
    const rockM=triMat({map:'rock',scale:.42,world:true,moss:.75,color:0xd8d4cc}),oreM=triMat({map:'rock',scale:.5,world:true,color:0xb49a8c,metalness:.25,roughness:.6});
    patch(oreM,'ore',s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','{float v=smoothstep(.035,.0,abs(aN(vTP.xy*3.1+vTP.z*2.)-.5)*(.5+aN(vTP.zy*5.)));totalEmissiveRadiance+=vec3(.75,.2,.05)*v*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.2,.1),v*.8);}')});
    /** Erzfels mit leuchtenden Adern. */
    const veined=(col,vein,glow,o={})=>{const m=triMat({map:'rock',scale:.5,world:true,color:col,metalness:.25,roughness:.55,...o}),c=new THREE.Color(...vein),e=new THREE.Color(...glow);return patch(m,'ader'+col,s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`{float v=smoothstep(.05,.0,abs(aN(vTP.xy*2.7+vTP.z*2.)-.5)*(.5+aN(vTP.zy*4.)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)}),v*.85);totalEmissiveRadiance+=vec3(${e.r.toFixed(3)},${e.g.toFixed(3)},${e.b.toFixed(3)})*v;}`)})};
    const bogM=veined(0x8f8a70,[.45,.30,.08],[.10,.16,.03]),firnM=veined(0xb8c4d0,[.55,.75,.95],[.10,.35,.60]),glutM=veined(0x5c4c48,[.9,.25,.04],[2.6,.55,.06]);
    const snowR=triMat({map:'rock',scale:.42,world:true,moss:1.25,color:0xd2dae2}),ashR=triMat({map:'rock',scale:.42,world:true,color:0x6a5e5a});snowR.userData.tri.tM={value:tex.snow};
    const iceM=new THREE.MeshStandardMaterial({color:0x9cc8e0,roughness:.08,metalness:.1,emissive:0x2a6a90,emissiveIntensity:.55,flatShading:true}),obsM=new THREE.MeshStandardMaterial({color:0x17141c,roughness:.10,metalness:.35,flatShading:true});
    const snowy=(m,k)=>patch(m,'schnee',s=>{s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`{float n=aN(vFogW.xz*1.9+vFogW.y*1.3)*.6+aN(vFogW.xz*6.)*.4;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.66,.73),smoothstep(${k},${(k+.25).toFixed(2)},n+vColor.r*.18));}\n#include <alphatest_fragment>`)});
    const pineM=snowy(leafMat('fir',{color:0xc8d8d0}),.42),alderM=leafMat('leaves2',{color:0xa8ac78});
    const charM=patch(windy(triMat({map:'bark',scale:.7,color:0x4a403c})),'glutholz',s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','{float v=smoothstep(.045,.0,abs(aN(vTP.xy*2.2+vTP.z*1.7)-.5)*(.5+aN(vTP.zy*3.)))*smoothstep(3.6,.2,vTP.y);totalEmissiveRadiance+=vec3(2.4,.45,.05)*v*(.7+.3*sin(uAtmo[0].w+vTP.y*3.));}')});
    const vcM=windy(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7})),glowM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5});patch(glowM,'glow',s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor.rgb*vColor.rgb*(.25+.55*uAtmo[5].w);')});
    this.mats={bark,bark2,rockM,firM,oakM};
    const T=(k,parts,near,far,parts2,cs=true)=>this.types[k]={near,far,lods:[parts,parts2].filter(Boolean).map((ps,l)=>ps.map(([g,m])=>({g,m,l,cs})))};
    const tr=(k,f,bm,lm)=>{const a=f(0),b=f(1);T(k,[[a.wood,bm]].concat(a.leaf?[[a.leaf,lm]]:[]),q.near,q.far,[[b.wood,bm]].concat(b.leaf?[[b.leaf,lm]]:[]));this.types[k].r=a.r;this.types[k].h=a.h};
    tr('fir0',l=>firTree(11,l),bark,firM);tr('fir1',l=>firTree(27,l),bark,firM);tr('fir2',l=>firTree(45,l),bark,firM);
    tr('dead0',l=>branchy(5,{H:7.5,r:.27,gnarl:.34,lift:.04,lv:l?1:3,kids:[6,3],lean:.4,lod:l}),bark2);tr('dead1',l=>branchy(19,{H:5.5,r:.33,gnarl:.55,lift:-.02,lv:l?1:3,kids:[5,3],lean:.9,lod:l}),bark2);
    tr('oak0',l=>branchy(31,{H:6.5,r:.42,gnarl:.45,lift:.03,lv:l?1:2,kids:[7,4],lean:.6,leaf:2.5,lod:l}),bark,oakM);tr('oak1',l=>branchy(77,{H:7.8,r:.46,gnarl:.36,lift:.05,lv:l?1:2,kids:[8,4],lean:.4,leaf:2.7,lod:l}),bark,oakM);
    for(let i=0;i<3;i++)T('rock'+i,[[rockGeo(100+i,3),rockM]],70,260,[[rockGeo(100+i,1),rockM]]);T('ore0',[[rockGeo(140,3,.9),oreM]],120,0);
    const b=bush();T('bush0',[[b.leaf,bushM],[b.wood,vcM]],90,0);T('flax0',[[flax(),vcM]],70,0);T('shroom0',[[shroom(),glowM]],90,0);T('stick0',[[stick(),triMat({map:'bark',scale:1.5})]],55,0,null);T('pebble0',[[rockGeo(120,1,.7),rockM]],55,0);
    tr('alder0',l=>branchy(52,{H:5.8,r:.40,gnarl:.62,lift:-.01,lv:l?1:2,kids:[8,4],lean:.9,leaf:2.1,lod:l}),bark2,alderM);tr('alder1',l=>branchy(91,{H:7.0,r:.44,gnarl:.5,lift:.0,lv:l?1:2,kids:[8,4],lean:.7,leaf:2.3,lod:l}),bark2,alderM);
    tr('pine0',l=>firTree(63,l),bark,pineM);tr('pine1',l=>firTree(84,l),bark,pineM);
    tr('char0',l=>branchy(23,{H:6.8,r:.34,gnarl:.40,lift:.05,lv:l?1:3,kids:[5,3],lean:.5,lod:l}),charM);tr('char1',l=>branchy(38,{H:4.6,r:.40,gnarl:.6,lift:.0,lv:l?1:3,kids:[4,3],lean:1.0,lod:l}),charM);
    for(let i=0;i<3;i++){T('rock'+(3+i),[[rockGeo(100+i,3),snowR]],70,260,[[rockGeo(100+i,1),snowR]]);T('rock'+(6+i),[[rockGeo(100+i,3,.95),ashR]],70,260,[[rockGeo(100+i,1,.95),ashR]])}
    T('bogore0',[[rockGeo(150,3,.8),bogM]],120,0);T('frostore0',[[rockGeo(151,3,.95),firnM]],130,0);T('glutore0',[[rockGeo(152,3,.95),glutM]],130,0);T('crystal0',[[shards(5,6,1),iceM]],130,0);T('obsid0',[[shards(9,5,0),obsM]],120,0);
    T('reed0',[[reed(),vcM]],80,0);const fl=(k,p,h,n,e)=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,side:THREE.DoubleSide});patch(m,'bluete'+k,s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=vColor.rgb*vColor.rgb*${e.toFixed(2)};`)});T(k+'0',[[flower(p,h,n,.42),m]],80,0)};
    fl('lotus',[.62,.20,.70],[1.2,.9,.2],7,.9);fl('frostfl',[.45,.75,1.0],[.9,1,1],6,.8);fl('ashlily',[1.0,.28,.06],[1.4,.9,.2],5,1.4);
    T('fern0',[[crossCards(7,.42,.95,.75,4),fernM]],52,0,null,false);
    for(const k in this.types){const t=this.types[k];t.items=[];t.mesh=t.lods.map((ps,l)=>ps.map(p=>{const cap=k.startsWith('fern')?700:l?1600:k[0]==='f'||k[0]==='d'||k[0]==='o'?260:260;const m=new THREE.InstancedMesh(p.g,p.m,cap);m.count=0;m.frustumCulled=false;m.castShadow=p.cs;m.receiveShadow=true;if(l){m.nm=0;m.nf=0;m.onBeforeShadow=(r,o,c,s)=>{o.count=s.right>100?o.nf:0};m.onAfterShadow=(r,o)=>{o.count=o.nm}}else if(t.lods[1])m.onBeforeShadow=(r,o,c,s)=>{o.nm=o.count;if(s.right>100)o.count=0},m.onAfterShadow=(r,o)=>{o.count=o.nm};group.add(m);return m}))}
    this.scatter();this.last=V(1e9,0,0);this.dirty=true}
  add(kind,v,x,z,s,rot,sink=0,extra={}){if(x>338&&x<380&&Math.abs(z-18)<5.5)z=z<18?z-9:z+9;const n={id:this.nodes.length,kind,type:kind+v,x,z,y:this.ter.h(x,z)-sink,s,rot,alive:true,hp:NODE[kind]?.hp||1,shake:0,regrow:0,...extra};n.r=(this.types[n.type].r||0)*s||(SOLID.has(kind)?s*(kind==='crystal'||kind==='obsid'?.35:.85):0);
    E.set(extra.tx||0,rot,extra.tz||0);n.m=new THREE.Matrix4().compose(P.set(x,n.y,z),Q.setFromEuler(E),S.set(s,s*(extra.sy||1),s));this.types[n.type].items.push(n);if(NODE[kind]){this.nodes.push(n);const k=(x>>3)+','+(z>>3);if(!this.cell.has(k))this.cell.set(k,[]);this.cell.get(k).push(n)}return n}
  near(x,z,r,f){const a=(x-r)>>3,b=(x+r)>>3,c=(z-r)>>3,d=(z+r)>>3;for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){const l=this.cell.get(i+','+j);if(l)for(const n of l)if(n.alive)f(n)}}
  scatter(){const R=rng(42),t=this.ter,H=SIZE/2-12;
    const free=(x,z,m)=>{for(const k in PLACES){const p=PLACES[k];if(Math.abs(x-p.x)<p.r*m&&Math.hypot(x-p.x,z-p.z)<p.r*m)return false}for(const k in LANDS){const p=LANDS[k].pass;for(let i=1;i<p.length;i++){const[ax,az]=p[i-1],[bx,bz]=p[i],dx=bx-ax,dz=bz-az,q=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));if(Math.hypot(x-ax-dx*q,z-az-dz*q)<4.5*m)return false}}return true};
    // Bäume
    for(let x=-H;x<H;x+=5.2)for(let z=-H;z<H;z+=5.2){const px=x+R()*4.6,pz=z+R()*4.6,h=t.h(px,pz),r=R(),k=R(),a=R()*6.28;if(h>78||r>.7)continue;const b=t.bio(px,pz);if(b==='wald'&&h>66)continue;const sl=t.slope(px,pz),f=t.mask(px,pz,1),d=t.mask(px,pz,2);if(sl>.26||d>.35||!free(px,pz,1.05)||t.inLake(px,pz))continue;
      if(b==='moor'){if(h>WATER+.12&&r<.10+f*.30)this.add('alder',(k*2)|0,px,pz,.62+R()*.6,a,.15);continue}
      if(b==='frost'){if(t.mask(px,pz,3)<.3&&r<.05+f*.42)this.add('pine',(k*2)|0,px,pz,.55+R()*.62,a,.15);continue}
      if(b==='glut'){if(h>LAVA+1.5&&r<.05+f*.12)this.add('char',(k*2)|0,px,pz,.75+R()*.6,a,.1);continue}
      const lake=Math.hypot(px-LAKE.x,pz-LAKE.z)<92;if(lake&&h<WATER+.6)continue;
      if(h<11){if(r<.15)this.add('dead',k*2|0,px,pz,.75+k*.7,a,.1);continue}
      const p=.035+f*.62;if(r<p){if(k<.70)this.add('fir',(R()*3)|0,px,pz,.62+R()*.62,a,.15);else if(k<.86)this.add('oak',(R()*2)|0,px,pz,.75+R()*.5,a,.15);else this.add('dead',(R()*2)|0,px,pz,.8+R()*.5,a,.1)}}
    const many=(n,fn,land)=>{const L=LANDS[land],c=L?L.r+20:H,X=L?.x||0,Z=L?.z||0;for(let i=0;i<n;i++){const x=X+(R()*2-1)*c,z=Z+(R()*2-1)*c,b=t.bio(x,z);if(b!==(land||'wald')||!land&&t.h(x,z)>95)continue;fn(x,z,t.h(x,z),t.slope(x,z))}};
    many(3700,(x,z,h,sl)=>{if(!free(x,z,1)||t.mask(x,z,2)>.6||h>75)return;const s=R()<.18?1.6+R()*2.4:.5+R()*.9;this.add('rock',(R()*3)|0,x,z,s,R()*6.28,s*.28,{sy:.7+R()*.7,tx:(R()-.5)*.5,tz:(R()-.5)*.5})});
    const R2=rng(77),dryOre=(x,z)=>{for(let i=0;i<4000&&(t.inLake(x,z)||t.h(x,z)>8||t.slope(x,z)>.25||!free(x,z,.8));i++){if(i===0&&!t.inLake(x,z))return[x,z];x=(R2()*2-1)*215;z=(R2()*2-1)*215}return[x,z]};
    many(4500,(x,z,h,sl)=>{if(h>13||sl>.25||!free(x,z,.8)||R()<.75)return;[x,z]=dryOre(x,z);this.add('ore',0,x,z,.7+R()*.6,R()*6.28,.2)});
    many(3700,(x,z,h,sl)=>{if(h<13||h>50||sl>.2||t.mask(x,z,2)>.3||!free(x,z,.9)||t.inLake(x,z)||R()<.45)return;this.add('bush',0,x,z,.8+R()*.45,R()*6.28)});
    many(10700,(x,z,h,sl)=>{if(h<12||h>50||sl>.2||t.mask(x,z,0)<.55||t.inLake(x,z)||R()<.45)return;this.add('flax',0,x,z,.8+R()*.4,R()*6.28)});
    many(10700,(x,z,h,sl)=>{if(h>10?t.mask(x,z,1)<.7||R()<.78:R()<.5)return;if(sl>.25||t.inLake(x,z))return;this.add('shroom',0,x,z,.8+R()*.9,R()*6.28)});
    many(13000,(x,z,h,sl)=>{if(h>50||sl>.2||t.inLake(x,z)||t.mask(x,z,1)<R()*.8)return;this.add('stick',0,x,z,.8+R()*.4,R()*6.28)});
    many(7400,(x,z,h,sl)=>{if(h>60||sl>.25||t.inLake(x,z)||R()<.4)return;this.add('pebble',0,x,z,.13+R()*.08,R()*6.28,.02)});
    many(37000,(x,z,h,sl)=>{if(h<12||h>55||sl>.24||t.inLake(x,z)||t.mask(x,z,1)<.45||t.mask(x,z,2)>.3)return;this.add('fern',0,x,z,.7+R()*.75,R()*6.28)});
    // Äußere Lande
    const put=(land,n,kind,v,s0,s1,sink,ok)=>many(n,(x,z,h,sl)=>{if(!free(x,z,1)||!ok(h,sl,x,z))return;const s=s0+R()*(s1-s0);this.add(kind,(R()*v)|0,x,z,s,R()*6.28,sink*s)},land);
    const dry=(h,sl)=>h>WATER+.15&&sl<.2,cold=(h,sl,x,z)=>h<76&&sl<.24&&t.mask(x,z,3)<.3,hot=(h,sl)=>h>LAVA+.8&&h<62&&sl<.24;
    put('moor',900,'reed',1,.8,1.25,0,(h,sl)=>h>WATER-.45&&h<WATER+.7&&sl<.2);put('moor',240,'lotus',1,.9,1.3,0,dry);put('moor',230,'bogore',1,.7,1.3,.2,(h,sl)=>h>WATER-.5&&sl<.2);put('moor',120,'rock',3,.5,1.5,.25,dry);put('moor',1500,'fern',1,.8,1.5,0,dry);put('moor',200,'stick',1,.8,1.2,0,dry);
    const vr=(land,n,o,ok)=>many(n,(x,z,h,sl)=>{if(!free(x,z,1)||!ok(h,sl,x,z))return;const s=R()<.2?1.6+R()*2.2:.5+R()*.9;this.add('rock',o+((R()*3)|0),x,z,s,R()*6.28,s*.28,{sy:.7+R()*.7,tx:(R()-.5)*.5,tz:(R()-.5)*.5})},land);
    vr('frost',300,3,cold);put('frost',210,'frostore',1,.8,1.4,.2,cold);put('frost',150,'crystal',1,.8,1.6,.05,cold);put('frost',240,'frostfl',1,.9,1.3,0,cold);put('frost',220,'stick',1,.8,1.2,0,cold);
    vr('glut',380,6,hot);put('glut',220,'glutore',1,.8,1.4,.2,hot);put('glut',190,'obsid',1,.9,1.7,.05,hot);put('glut',230,'ashlily',1,.9,1.3,0,hot);
    // Startgebiet: garantierte Grundstoffe
    for(let i=0;i<26;i++){const a=R()*6.28,d=17+R()*22;this.add(i%2?'stick':'pebble',0,20+Math.cos(a)*d,52+Math.sin(a)*d,i%2?1:.17,R()*6.28)}
    for(let i=0;i<8;i++){const a=R()*6.28,d=20+R()*16;this.add('flax',0,20+Math.cos(a)*d,52+Math.sin(a)*d,1,R()*6.28)}}
  update(pos,force){if(!this.dirty&&!force&&Math.hypot(pos.x-this.last.x,pos.z-this.last.z)<5)return;this.last.copy(pos);this.dirty=false;
    for(const k in this.types){const t=this.types[k],n2=t.near*t.near,f2=t.far*t.far,c=t.mesh.map(()=>0),nr=[],cap=t.mesh.map(m=>m[0].instanceMatrix.count);
      for(const n of t.items){if(!n.alive)continue;const dx=n.x-pos.x,dz=n.z-pos.z,d=dx*dx+dz*dz;let l=d<n2?0:t.mesh[1]&&d<f2?1:-1;if(l<0)continue;if(c[l]>=cap[l]){if(l===0&&t.mesh[1]&&c[1]<cap[1])l=1;else continue}
        for(const m of t.mesh[l])n.m.toArray(m.instanceMatrix.array,c[l]*16);n.slot=l*1e5+c[l];c[l]++;if(l===0&&t.mesh[1])nr.push(n)}
      let e=c[1];if(t.mesh[1])for(const n of nr){if(e>=cap[1])break;for(const m of t.mesh[1])n.m.toArray(m.instanceMatrix.array,e*16);e++} // nahe Bäume werfen auch ferne Schatten
      t.mesh.forEach((ms,l)=>{for(const m of ms){const k=l?e:c[0];m.count=m.nm=c[l];m.nf=k;m.visible=k>0;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,k*16);m.instanceMatrix.needsUpdate=true}})}}
  /** Einzelnes Modell, z. B. für den fallenden Baum. */
  model(n){const g=new THREE.Group();for(const p of this.types[n.type].lods[0]){const m=new THREE.Mesh(p.g,p.m);m.castShadow=true;m.receiveShadow=true;g.add(m)}g.position.set(n.x,n.y,n.z);g.rotation.y=n.rot;g.scale.setScalar(n.s);return g}
  jiggle(n,amt){const t=this.types[n.type],l=(n.slot/1e5)|0,i=n.slot%1e5;M4.copy(n.m);E.set(Math.sin(amt*40)*amt*.06,0,Math.cos(amt*33)*amt*.06);Q.setFromEuler(E);const r=new THREE.Matrix4().makeRotationFromQuaternion(Q);P.setFromMatrixPosition(M4);M4.setPosition(0,0,0);M4.premultiply(r);M4.setPosition(P);for(const m of t.mesh[l]||[]){M4.toArray(m.instanceMatrix.array,i*16);m.instanceMatrix.addUpdateRange(i*16,16);m.instanceMatrix.needsUpdate=true}}
}
