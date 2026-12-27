// Organische Modelle aus Distanzfeldern: Primitive -> Netz (Surface Nets) -> Skelettgewichte
import * as THREE from 'three';
const S=Math.sqrt;
/** Kapsel mit zwei Radien; opt: {b:Knochen, k:Glättung, sub:abziehen, col:[r,g,b]} */
export const cap=(a,b,ra,rb,bone,o={})=>({t:0,a,b,ra,rb:rb??ra,bone,k:.03,...o});
export const ell=(c,r,bone,o={})=>({t:1,c,r,bone,k:.03,...o,rot:o.rot?mat(o.rot):null});
function mat([x,y,z]){const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x,y,z)).transpose().elements;return[m[0],m[4],m[8],m[1],m[5],m[9],m[2],m[6],m[10]]}
/** Ebene als Schnitt: behält die Seite n·p < d. */
export const cut=(n,d,k=.006)=>({t:2,n,d,cut:1,k});
/** Quader: Mitte, halbe Kantenlängen, Drehung um y. */
export const box=(c,h,o={})=>({t:3,c,h,cy:Math.cos(o.ry||0),sy:Math.sin(o.ry||0),k:.02,...o});
function dist(p,x,y,z){
  if(p.t===3){const u=x-p.c[0],w=z-p.c[2],a=Math.abs(u*p.cy-w*p.sy)-p.h[0],b=Math.abs(y-p.c[1])-p.h[1],c=Math.abs(u*p.sy+w*p.cy)-p.h[2];return S(Math.max(a,0)**2+Math.max(b,0)**2+Math.max(c,0)**2)+Math.min(Math.max(a,b,c),0)}
  if(p.t===2)return p.n[0]*x+p.n[1]*y+p.n[2]*z-p.d;
  if(p.t===0){const a=p.a,b=p.b,bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2];let h=(px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz||1);h=h<0?0:h>1?1:h;
    let dx=px-bx*h,dy=py-by*h,dz=pz-bz*h;if(p.sq){dx/=p.sq[0];dz/=p.sq[1]}return S(dx*dx+dy*dy+dz*dz)-(p.ra+(p.rb-p.ra)*h)}
  let u=x-p.c[0],v=y-p.c[1],w=z-p.c[2];if(p.rot){const m=p.rot,a=m[0]*u+m[1]*v+m[2]*w,b=m[3]*u+m[4]*v+m[5]*w;w=m[6]*u+m[7]*v+m[8]*w;u=a;v=b}
  const r=p.r,a=u/r[0],b=v/r[1],c=w/r[2],k0=S(a*a+b*b+c*c);if(k0<1e-6)return-Math.min(r[0],r[1],r[2]);const e=a/r[0],f=b/r[1],g=c/r[2];return k0*(k0-1)/S(e*e+f*f+g*g)}
export function field(prims,x,y,z,disp){let d=1e3;for(const p of prims){const q=dist(p,x,y,z),k=p.k;if(p.sub){const h=Math.max(k-Math.abs(d+q),0)/k;d=Math.max(d,-q)+h*h*k*.25}else if(p.cut){d=Math.max(d,q)}else{if(q>d+k)continue;const h=Math.max(k-Math.abs(d-q),0)/k;d=Math.min(d,q)-h*h*k*.25}}return disp?d+disp(x,y,z):d}
const HOLD=.03;
/** Netz aus Primitiven. o: {cell, bones:[Namen], disp, color(x,y,z,n)->[r,g,b], sharp} */
/** Entfernt lose Stücke, die über der Höhe h beginnen und nirgends aufliegen. */
function drop(I,P,h){const n=P.length/3,U=new Int32Array(n).map((_,i)=>i),f=i=>{while(U[i]!==i)i=U[i]=U[U[i]];return i},lo=new Float32Array(n).fill(1e9);for(let i=0;i<I.length;i+=3){const a=f(I[i]);U[f(I[i+1])]=a;U[f(I[i+2])]=a}for(let i=0;i<n;i++){const q=f(i);lo[q]=Math.min(lo[q],P[i*3+1])}let w=0;for(let i=0;i<I.length;i+=3)if(lo[f(I[i])]<h){I[w]=I[i];I[w+1]=I[i+1];I[w+2]=I[i+2];w+=3}I.length=w}
export function mesh(prims,o){
  const c=o.cell,mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];const inc=(q,r)=>{for(let i=0;i<3;i++){mn[i]=Math.min(mn[i],q[i]-r);mx[i]=Math.max(mx[i],q[i]+r)}};
  for(const p of prims){if(p.sub||p.cut)continue;if(p.t===0){const m=p.sq?Math.max(...p.sq,1):1;inc(p.a,p.ra*m);inc(p.b,p.rb*m)}else if(p.t===3)inc(p.c,0),inc([p.c[0]+Math.hypot(p.h[0],p.h[2]),p.c[1]+p.h[1],p.c[2]+Math.hypot(p.h[0],p.h[2])],0),inc([p.c[0]-Math.hypot(p.h[0],p.h[2]),p.c[1]-p.h[1],p.c[2]-Math.hypot(p.h[0],p.h[2])],0);else inc(p.c,Math.max(...p.r))}
  if(o.box){for(let i=0;i<3;i++){mn[i]=Math.max(mn[i],o.box[0][i]);mx[i]=Math.min(mx[i],o.box[1][i])}}
  if(o.sym){const m=Math.max(-mn[0],mx[0]);mn[0]=-m;mx[0]=m}
  const pad=c*2.5+(o.pad||.012);const N=[0,1,2].map(i=>{mn[i]-=pad;mx[i]+=pad;return Math.ceil((mx[i]-mn[i])/c)+1});if(o.sym){mn[0]=-(N[0]-1)*c/2}
 const[nx,ny,nz]=N,nxy=nx*ny,F=new Float32Array(nxy*nz).fill(1);
  // zweistufig: erst grob abtasten, nur nahe der Oberfläche fein
  const BL=new Map(),B=4,lim=c*B*1.0,hx=o.sym?Math.ceil(nx/2):nx;for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<hx;i+=B){const cx=mn[0]+(i+B/2)*c,cy=mn[1]+(j+B/2)*c,cz=mn[2]+(k+B/2)*c;const d=field(prims,cx,cy,cz);const far=Math.abs(d)>lim*1.35+HOLD;let loc=prims;
    if(!far){const r=c*B*1.75+.012;loc=prims.filter(p=>p.sub||p.cut||dist(p,cx,cy,cz)<=Math.max(d,0)+2*r+p.k);BL.set((k/B|0)*1e6+(j/B|0)*1e3+(i/B|0),loc)}
    for(let a=k;a<Math.min(k+B,nz);a++)for(let b=j;b<Math.min(j+B,ny);b++)for(let e=i;e<Math.min(i+B,nx);e++)F[a*nxy+b*nx+e]=far?d:field(loc,mn[0]+e*c,mn[1]+b*c,mn[2]+a*c,o.disp)}
  if(o.sym)for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=hx;i<nx;i++)F[k*nxy+j*nx+i]=F[k*nxy+j*nx+nx-1-i];
  const id=new Int32Array(nxy*nz).fill(-1),P=[];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const s=k*nxy+j*nx+i;let m=0;const v=[F[s],F[s+1],F[s+nx],F[s+nx+1],F[s+nxy],F[s+nxy+1],F[s+nxy+nx],F[s+nxy+nx+1]];for(let q=0;q<8;q++)if(v[q]<0)m|=1<<q;if(m===0||m===255)continue;
    let x=0,y=0,z=0,n=0;const E=(a,b)=>{const p=v[a],q=v[b];if((p<0)===(q<0))return;const t=p/(p-q),ax=a&1,ay=a>>1&1,az=a>>2;x+=ax+((b&1)-ax)*t;y+=ay+((b>>1&1)-ay)*t;z+=az+((b>>2)-az)*t;n++};
    E(0,1);E(2,3);E(4,5);E(6,7);E(0,2);E(1,3);E(4,6);E(5,7);E(0,4);E(1,5);E(2,6);E(3,7);id[s]=P.length/3;P.push(mn[0]+(i+x/n)*c,mn[1]+(j+y/n)*c,mn[2]+(k+z/n)*c)}
  const I=[];const quad=(a,b,d,e,f)=>{if(a<0||b<0||d<0||e<0)return;if(f)I.push(a,b,d,a,d,e);else I.push(a,d,b,a,e,d)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=k*nxy+j*nx+i,v=F[s]<0;if(v!==(F[s+1]<0))quad(id[s-nx-nxy],id[s-nxy],id[s],id[s-nx],v);if(v!==(F[s+nx]<0))quad(id[s-1-nxy],id[s-1],id[s],id[s-nxy],v);if(v!==(F[s+nxy]<0))quad(id[s-1-nx],id[s-nx],id[s],id[s-1],v)}
  if(o.still)drop(I,P,o.still);
  const n=P.length/3,Nn=new Float32Array(n*3),pos=new Float32Array(P),e=c*.6;const cellL=(x,y,z)=>BL.get((((z-mn[2])/c|0)/B|0)*1e6+(((y-mn[1])/c|0)/B|0)*1e3+(((x-mn[0])/c|0)/B|0))||prims;let lp=prims;const f=(x,y,z)=>field(lp,x,y,z,o.disp);
  const col=o.color?new Float32Array(n*3):null,si=new Uint16Array(n*4),sw=new Float32Array(n*4),bones=o.bones;
  for(let i=0;i<n;i++){let x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];lp=cellL(x,y,z);let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e);const l=S(gx*gx+gy*gy+gz*gz)||1;gx/=l;gy/=l;gz/=l;
    const d=Math.max(-c*.5,Math.min(c*.5,f(x,y,z)));x-=gx*d;y-=gy*d;z-=gz*d;pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;Nn[i*3]=gx;Nn[i*3+1]=gy;Nn[i*3+2]=gz;
    if(col){const q=o.color(x,y,z,gx,gy,gz);col[i*3]=q[0];col[i*3+1]=q[1];col[i*3+2]=q[2]}
    if(bones){const W=new Map();let m=1e9;for(const p of lp){if(p.sub||p.cut||p.bone==null)continue;const q=dist(p,x,y,z);
        if(p.bone2){let t=0;const a=p.a,b=p.b,bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2];t=((x-a[0])*bx+(y-a[1])*by+(z-a[2])*bz)/(bx*bx+by*by+bz*bz);t=t<0?0:t>1?1:t;t=t*t*(3-2*t);W.set(p.bone,Math.min(W.get(p.bone)??1e9,q+t*.12));W.set(p.bone2,Math.min(W.get(p.bone2)??1e9,q+(1-t)*.12));m=Math.min(m,q+Math.min(t,1-t)*.12)}
        else{W.set(p.bone,Math.min(W.get(p.bone)??1e9,q));m=Math.min(m,q)}}
      const a=[...W].map(([b,q])=>[b,Math.exp(-(q-m)/(o.soft||.022))]).sort((u,v)=>v[1]-u[1]).slice(0,4);let s=0;for(const q of a)s+=q[1];a.forEach((q,k)=>{si[i*4+k]=bones.indexOf(q[0]);sw[i*4+k]=q[1]/s})}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(Nn,3));if(col)g.setAttribute('color',new THREE.BufferAttribute(col,3));
  if(bones){g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4))}g.setIndex(I);return g}
