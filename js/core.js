// Grundbausteine: Mathe, Rauschen, Zufall, Texturen, triplanares Material
import * as THREE from 'three';
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export function rng(seed){let a=seed|0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const h2=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function noise2(x,y){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10);
  return lerp(lerp(h2(i,j),h2(i+1,j),u),lerp(h2(i,j+1),h2(i+1,j+1),u),v)}
export function fbm2(x,y,o=5){let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*noise2(x,y);n+=a;a*=.5;const t=x*1.6-y*1.2+7.3;y=x*1.2+y*1.6+3.1;x=t}return s/n}
export function ridge2(x,y,o=5){let s=0,a=.5,n=0;for(let i=0;i<o;i++){const r=1-Math.abs(noise2(x,y)*2-1);s+=a*r*r;n+=a;a*=.5;const t=x*1.6-y*1.2+17.3;y=x*1.2+y*1.6+9.1;x=t}return s/n}
const h3=(x,y,z)=>h2(x+Math.imul(z,57),y+Math.imul(z,131));
export function noise3(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let f=x-i,g=y-j,h=z-k;f=f*f*(3-2*f);g=g*g*(3-2*g);h=h*h*(3-2*h);
  return lerp(lerp(lerp(h3(i,j,k),h3(i+1,j,k),f),lerp(h3(i,j+1,k),h3(i+1,j+1,k),f),g),lerp(lerp(h3(i,j,k+1),h3(i+1,j,k+1),f),lerp(h3(i,j+1,k+1),h3(i+1,j+1,k+1),f),g),h)}

// ---- Texturen -------------------------------------------------------------
export const tex={};
const NAMES=['grass','forest','rock','dirt','bark','wood','brick','cloth','leather','shingle','fur','snow','ash','mud'];
async function loadTex(name,srgb,clampEdge){
  const t=new THREE.Texture();t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
  if(!clampEdge)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=8;
  try{const r=await fetch('tex/'+name);if(!r.ok)throw 0;
    t.image=await createImageBitmap(await r.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});t.flipY=false}
  catch(e){console.warn('Textur fehlt:',name);const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle=srgb?'#6b655c':'#8080ff';g.fillRect(0,0,4,4);t.image=c}
  t.needsUpdate=true;return t}
export async function loadTextures(progress){
  const jobs=[];for(const n of NAMES)jobs.push([n,n+'.jpg',1],[n+'N',n+'_n.jpg',0]);
  for(const n of['fir','leaves','leaves2','leaves3','fern'])jobs.push([n,n+'.png',1,1]);
  let done=0;await Promise.all(jobs.map(async([k,f,s,c])=>{tex[k]=await loadTex(f,s,c);progress(++done/jobs.length)}))}

// ---- Material-Helfer ------------------------------------------------------
/** Setzt mehrere onBeforeCompile-Erweiterungen auf ein Material. */
export function patch(mat,key,fn){const prev=mat.onBeforeCompile,pk=mat.userData.pk||'';mat.userData.pk=pk+'|'+key;
  mat.onBeforeCompile=(s,r)=>{prev.call(mat,s,r);fn(s)};mat.customProgramCacheKey=()=>mat.userData.pk;return mat}
/** Triplanar texturiertes Standardmaterial; funktioniert statisch, instanziert und mit Skelett. */
export function triMat({map,scale=1,world=false,moss=0,bump=1,stretch=null,rim=0,up=0,...p}){
  const m=new THREE.MeshStandardMaterial({roughness:.9,metalness:0,...p});
  const u={tA:{value:tex[map]},tN:{value:tex[map+'N']},tM:{value:tex.grass},uTri:{value:new THREE.Vector4(scale,bump,moss,rim)}};
  m.userData.tri=u;
  return patch(m,'tri'+(world?1:0)+(moss?1:0)+(rim?1:0)+(up?'u':''),s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTP;varying vec3 vTN;varying mat3 vTR;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      {mat3 tr=mat3(1.);
      #ifdef USE_SKINNING
        tr=mat3(skinMatrix);
      #endif
      ${world?`mat4 wm=modelMatrix;
      #ifdef USE_INSTANCING
        wm=wm*instanceMatrix;
      #endif
      vTP=(wm*vec4(position,1.)).xyz;vTN=normalize(mat3(wm)*normal);vTR=mat3(viewMatrix);`:`
      #ifdef USE_INSTANCING
        tr=mat3(instanceMatrix)*tr;
      #endif
      vTP=position;vTN=normal;vTR=normalMatrix*tr;`}}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTP;varying vec3 vTN;varying mat3 vTR;uniform sampler2D tA,tN,tM;uniform vec4 uTri;vec3 triN;')
    .replace('#include <map_fragment>',`{vec3 n0=normalize(vTN);vec3 w=pow(abs(n0),vec3(5.));w/=w.x+w.y+w.z;vec3 p=vTP*uTri.x;
      vec2 ux=${up?'p.yz':'p.zy'},uy=p.xz,uz=${up?'p.yx':'p.xy'};
      vec3 c=texture2D(tA,ux).rgb*w.x+texture2D(tA,uy).rgb*w.y+texture2D(tA,uz).rgb*w.z;
      vec2 a=(texture2D(tN,ux).xy*2.-1.)*w.x*uTri.y,b=(texture2D(tN,uy).xy*2.-1.)*w.y*uTri.y,d=(texture2D(tN,uz).xy*2.-1.)*w.z*uTri.y;
      triN=normalize(n0+${up?'vec3(b.x+d.y,a.x+d.x,a.y+b.y)':'vec3(b.x+d.x,a.y+d.y,a.x+b.y)'});
      ${moss?`float mo=smoothstep(.35,.85,triN.y+c.g*.5-.2)*min(uTri.z,1.);c=mix(c,texture2D(tM,uy*1.7).rgb*(uTri.z>1.?vec3(.72):vec3(.8,.85,.6)),mo);`:''}
      diffuseColor.rgb*=c;}`)
    .replace('#include <normal_fragment_maps>','normal=normalize(vTR*triN);\n#ifdef DOUBLE_SIDED\nnormal*=faceDirection;\n#endif')
    .replace('#include <opaque_fragment>',rim?'outgoingLight+=diffuseColor.rgb*uTri.w*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02)))*1.;\n#include <opaque_fragment>':'#include <opaque_fragment>')})}
export function mergeGeos(list){ // vereinigt Geometrien mit position/normal/uv/color(+sway)
  let nv=0,ni=0;const names=['position','normal','uv','color','sway'],size={position:3,normal:3,uv:2,color:3,sway:1},has=names.filter(n=>list.some(g=>g.attributes[n]));
  for(const g of list){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
  const out={};for(const n of has)out[n]=new Float32Array(nv*size[n]).fill(n==='color'?1:0);const idx=new Uint32Array(ni);let v=0,i=0;
  for(const g of list){const c=g.attributes.position.count;for(const n of has)if(g.attributes[n])out[n].set(g.attributes[n].array,v*size[n]);
    if(g.index)for(let k=0;k<g.index.count;k++)idx[i++]=g.index.array[k]+v;else for(let k=0;k<c;k++)idx[i++]=k+v;v+=c}
  const r=new THREE.BufferGeometry();for(const n of has)r.setAttribute(n,new THREE.BufferAttribute(out[n],size[n]));r.setIndex(new THREE.BufferAttribute(idx,1));return r}
export function paint(g,r,gg,b){const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=r;c[i*3+1]=gg;c[i*3+2]=b}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
/** Verjüngte Röhre entlang von Punkten. */
export function tube(pts,rad,sides=6,uvS=1){const P=[],N=[],U=[],I=[];const up=V(),t=V(),a=V(),b=V(),q=V();let len=0;
  t.subVectors(pts[1],pts[0]).normalize();a.set(1,0,0);if(Math.abs(t.x)>.8)a.set(0,0,1);b.crossVectors(t,a).normalize();a.crossVectors(b,t).normalize();
  for(let i=0;i<pts.length;i++){const p=pts[i];const n=t.clone();if(i<pts.length-1)n.subVectors(pts[i+1],p);else n.subVectors(p,pts[i-1]);if(i>0&&i<pts.length-1)n.add(q.subVectors(p,pts[i-1]));n.normalize();
    b.crossVectors(n,a).normalize();a.crossVectors(b,n).normalize();if(i)len+=p.distanceTo(pts[i-1]);const r=typeof rad==='function'?rad(i/(pts.length-1)):rad;
    for(let k=0;k<=sides;k++){const f=k/sides*Math.PI*2;up.copy(a).multiplyScalar(Math.cos(f)).addScaledVector(b,Math.sin(f));P.push(p.x+up.x*r,p.y+up.y*r,p.z+up.z*r);N.push(up.x,up.y,up.z);U.push(k/sides*uvS,len*.35)}
    if(i)for(let k=0;k<sides;k++){const o=(i-1)*(sides+1)+k,w=sides+1;I.push(o,o+1,o+w,o+1,o+w+1,o+w)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g}
