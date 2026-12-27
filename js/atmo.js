// Atmosphäre: Höhennebel, der Fahl, Himmel, Tag-Nacht-Wechsel, Licht
import * as THREE from 'three';
import {clamp,lerp,smooth,damp,V} from './core.js';
// Ein gemeinsames Float32Array wird von allen Materialien per Referenz gelesen.
export const A=new Float32Array(36);
A.set([0,1,0,0, .4,.45,.5,.012, 1,.8,.6,.02, .3,.42,.42,8.5, 0,0,0,.09, 1,.3,0,0, 0,0,0,0, .3,.36,.42,.8, .4,.45,.5,0]);
for(const k in THREE.ShaderLib)if(THREE.ShaderLib[k].uniforms?.fogColor)THREE.ShaderLib[k].uniforms.uAtmo={value:A};
export const GLSL=`
uniform vec4 uAtmo[9];
float aH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float aN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(aH(i),aH(i+vec2(1,0)),f.x),mix(aH(i+vec2(0,1)),aH(i+vec2(1,1)),f.x),f.y);}
float aF(vec2 p){return aN(p)*.5+aN(p*2.1+3.)*.3+aN(p*4.3+7.)*.2;}
float aG(float t){const float S=3.;return t<0.?0.:t<S?t*t/(2.*S):t-S*.5;}
vec3 fogTint(vec3 rd){float s=max(dot(rd,uAtmo[0].xyz),0.);return uAtmo[1].rgb+uAtmo[2].rgb*(pow(s,5.)*.40+pow(s,40.)*.55);}
vec3 applyFog(vec3 col,vec3 wp){
  vec3 cam=uAtmo[4].xyz,rd=wp-cam;float d=length(rd);rd/=max(d,.001);
  float b=uAtmo[2].w,fy=rd.y*b;fy=abs(fy)<1e-4?1e-4:fy;
  float f=uAtmo[1].w*exp(-b*max(cam.y-18.,-20.))*(1.-exp(-clamp(d*fy,-12.,30.)))/fy;
  float fa=1.-exp(-max(f,0.)*smoothstep(4.,70.,d));
  col=mix(col,fogTint(rd),min(fa,.985));
  float t=uAtmo[0].w,L=uAtmo[3].w;
  if(min(wp.y,cam.y)<L+3.){
    L+=(aF(wp.xz*.035+vec2(t*.025,t*.017))-.5)*7.;
    float t0=L-cam.y,t1=L-wp.y,dy=t1-t0;
    float I=abs(dy)<.05?(aG(t0+.05)-aG(t0-.05))/.1*d:(aG(t1)-aG(t0))/dy*d;
    float m=1.-exp(-I*uAtmo[4].w);
    float sw=aF(wp.xz*.09-vec2(t*.05,t*.03));
    col=mix(col,uAtmo[3].rgb*(.7+.6*sw)+uAtmo[2].rgb*.06*pow(max(dot(rd,uAtmo[0].xyz),0.),4.),m);}
  return col;}`;
const C=THREE.ShaderChunk;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*(mvPosition.xyz-viewMatrix[3].xyz);\n#endif';
C.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFogW;\n'+GLSL+'\n#endif';
C.fog_fragment='#ifdef USE_FOG\ngl_FragColor.rgb=applyFog(gl_FragColor.rgb,vFogW);\n#endif';

// Zwei Schattenkarten für die Sonne: nah gestochen scharf, fern bis zum Waldrand. Das zweite Licht trägt nur seine Karte bei.
C.lights_fragment_begin=C.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )',`#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( RE_Direct )
  {getDirectionalLightInfo(directionalLights[0],directLight);
  if(directLight.visible&&receiveShadow){vec2 e=abs(vDirectionalShadowCoord[0].xy-.5)*2.;float f=smoothstep(.80,.97,max(e.x,e.y)),s=1.;
    if(f<1.)s=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
    if(f>0.)s=mix(s,getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowIntensity,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]),f);
    directLight.color*=s;}
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`);
// Rauschen der weichen Schatten wandert je Bild; die zeitliche Glättung mittelt es weg
C.shadowmap_pars_fragment=C.shadowmap_pars_fragment.replaceAll('interleavedGradientNoise( gl_FragCoord.xy )','interleavedGradientNoise( gl_FragCoord.xy+FJ )').replace('#ifdef USE_SHADOWMAP','#ifdef USE_FOG\n#define FJ uAtmo[6].w*5.588\n#else\n#define FJ 0.\n#endif\n#ifdef USE_SHADOWMAP');
// Himmel spiegelt sich in allen Oberflächen, je glatter, desto klarer
C.lights_fragment_maps+=`
#if defined( USE_FOG ) && defined( RE_IndirectSpecular ) && defined( STANDARD )
  {vec3 r=transformDirectionByInverseViewMatrix(reflect(-geometryViewDir,geometryNormal),viewMatrix);float ro=material.roughness,s=max(dot(r,uAtmo[0].xyz),0.);
  vec3 sk=mix(uAtmo[8].rgb*.35,mix(uAtmo[8].rgb,uAtmo[7].rgb,sqrt(max(r.y,0.))),smoothstep(-.12-.6*ro,.10+.6*ro,r.y));
  sk+=uAtmo[2].rgb*pow(s,mix(40.,3.,ro))*.6;radiance+=sk*uAtmo[7].w;}
#endif`;

const col=h=>new THREE.Color(h);
// Stimmungen über den Tag (t in Stunden)
const KEYS=[
 {t:0,  zen:'#0a121e',hor:'#1c2c3a',sun:'#7f9cc4',sunI:1.7,amb:'#56708f',gnd:'#1a1a1c',ambI:.95,sc:'#22405a',den:.0085},
 {t:4.6,zen:'#0d1625',hor:'#27394a',sun:'#7f9cc4',sunI:1.4,amb:'#56708f',gnd:'#1a1a1c',ambI:.95,sc:'#22405a',den:.010},
 {t:6.2,zen:'#3a4a60',hor:'#8d7a72',sun:'#ffac72',sunI:1.5,amb:'#7a86a0',gnd:'#3a302a',ambI:.95,sc:'#a05a34',den:.0105},
 {t:9,  zen:'#4b6178',hor:'#84908f',sun:'#ffead2',sunI:2.5,amb:'#94a6b8',gnd:'#5c5244',ambI:1.15,sc:'#8a6844',den:.0078},
 {t:14, zen:'#4c6176',hor:'#87908d',sun:'#ffeedb',sunI:2.7,amb:'#98a8b4',gnd:'#5c5244',ambI:1.15,sc:'#7c6448',den:.0066},
 {t:17.5,zen:'#46566c',hor:'#8c8078',sun:'#ffc080',sunI:2.6,amb:'#8c94a8',gnd:'#483a2e',ambI:1.05,sc:'#8a5632',den:.0082},
 {t:19.4,zen:'#2b3448',hor:'#625154',sun:'#ff7c48',sunI:1.5,amb:'#6c7490',gnd:'#32282a',ambI:.9,sc:'#6b3a28',den:.010},
 {t:21, zen:'#0f1826',hor:'#26323f',sun:'#7f9cc4',sunI:1.4,amb:'#56708f',gnd:'#1a1a1c',ambI:.95,sc:'#22405a',den:.0095},
 {t:24, zen:'#0a121e',hor:'#1c2c3a',sun:'#7f9cc4',sunI:1.7,amb:'#56708f',gnd:'#1a1a1c',ambI:.95,sc:'#22405a',den:.0085}
].map(k=>{for(const c of['zen','hor','sun','amb','gnd','sc'])k[c]=col(k[c]);return k});

const FAR=150,TMP=new THREE.Color();
export class Atmosphere{
  constructor(scene){this.scene=scene;this.hour=16.6;this.day=1;this.time=0;this.rain=0;this.rainTarget=0;this.weatherT=90;this.inFahl=0;this.w=[0,0,0];this.zone=null;this.nightF=0;
    scene.fog=new THREE.FogExp2(0x888888,.01);
    this.sun=new THREE.DirectionalLight(0xffffff,2);this.sun.castShadow=true;const s=this.sun.shadow;s.mapSize.set(2048,2048);s.camera.near=1;s.camera.far=260;s.bias=-.0004;s.normalBias=.04;s.radius=2;this.far=new THREE.DirectionalLight(0,1);this.far.castShadow=true;{const f=this.far.shadow,c=f.camera;f.mapSize.set(2048,2048);f.autoUpdate=false;f.needsUpdate=true;f.bias=-.0008;f.normalBias=.35;f.radius=1.6;c.near=1;c.far=520;c.left=c.bottom=-FAR;c.right=c.top=FAR;c.updateProjectionMatrix()}this.farT=0;this.farP=V(1e9,0,0);this.setShadowRange(48);
    this.hemi=new THREE.HemisphereLight(0xffffff,0x444444,1);scene.add(this.sun,this.sun.target,this.far,this.far.target,this.hemi);
    this.sunDir=V(0,1,0);this.lightDir=V(0,1,0);
    this.u={uAtmo:{value:A},zen:{value:col('#445')},hor:{value:col('#889')},moonDir:{value:V(0,1,0)},night:{value:0},cover:{value:.5}};
    const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:this.u,
      vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader:`varying vec3 d;uniform vec3 zen,hor,moonDir;uniform float night,cover;${GLSL}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*aN(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
      void main(){vec3 r=normalize(d);float t=uAtmo[0].w,y=max(r.y,0.);
        vec3 c=mix(hor,zen,pow(y,.45));
        vec3 ft=fogTint(r);
        float s=max(dot(r,uAtmo[0].xyz),0.);
        float sunUp=1.-night;
        c+=uAtmo[2].rgb*(pow(s,8.)*.35+pow(s,64.)*.5)*(.4+.6*sunUp);
        float star=0.;
        if(night>.01){vec2 q=r.xz/(r.y+.6)*70.;vec2 i=floor(q);float h=aH(i);vec2 o=vec2(aH(i+7.),aH(i+13.))-.5;float ds=length(fract(q)-.5-o*.7);
          star=smoothstep(.09,.0,ds)*step(.86,h)*(.6+.4*sin(t*2.+h*90.))*h*night;
          c+=vec3(.8,.9,1.)*star*1.4*smoothstep(.02,.3,r.y);
          // Fahles Polarlicht
          float au=fb(vec2(r.x*3./(y+.35)+t*.01,r.z*1.2/(y+.35)));float band=smoothstep(.52,.72,au)*smoothstep(.08,.35,r.y)*smoothstep(.95,.4,r.y);c+=vec3(.05,.2,.17)*band*night*.75;}
        // Zerbrochener Mond
        {vec3 M=normalize(moonDir),X=normalize(cross(vec3(.3,1.,.1),M)),Y=cross(M,X);vec2 p=vec2(dot(r,X),dot(r,Y))/.085;
         if(dot(r,M)>.9){float R=length(p),n=fb(p*2.6+4.),e=0.;
          float edge=p.x*.8+p.y*.55-.38+(n-.5)*.75;
          float disc=smoothstep(1.,.97,R)*smoothstep(.03,-.02,edge);
          for(int k=0;k<14;k++){float f=float(k);vec2 o=vec2(.62+.13*f*.62+.18*sin(f*5.1),.42+.52*sin(f*2.3)*(.4+f*.07)+f*.02);vec2 w=p-o;float a=atan(w.y,w.x);float rr=(.17-.0085*f)*(.8+.14*sin(a*3.+f)+.1*sin(a*5.+f*2.));e=max(e,smoothstep(rr,rr-.03,length(w)));}
          float li=max(disc,e*.85);float sh=.55+.45*smoothstep(1.,-.6,dot(p,vec2(.5,-.4)));
          vec3 mc=mix(vec3(.62,.72,.8),vec3(.9,.92,.9),n)*(.55+.7*fb(p*3.5))*sh;
          c=mix(c,mc*(.35+1.1*night),li*(.28+.72*night));
          c+=vec3(.25,.4,.5)*exp(-R*1.5)*.45*night;}}
        // Wolken
        vec2 q=r.xz/(y+.13)*.55;float n1=fb(q+t*.006),n2=fb(q*2.2-t*.009+n1*1.6);
        float cl=smoothstep(1.-cover-.18,1.-cover+.42,n1*.62+n2*.42);
        float li=smoothstep(.25,.9,n2);
        vec3 cc=mix(hor*1.1,zen*.55,cl*.75)*(.62+.55*li)+uAtmo[2].rgb*(pow(s,4.)*.55*(1.1-cl)+pow(s,18.)*.5)*(.3+.7*sunUp);
        c=mix(c,cc,cl*smoothstep(0.,.16,r.y)*.94);
        c=mix(c,ft,pow(1.-smoothstep(-.02,.24,r.y),1.6));
        gl_FragColor=vec4(c,1.);}`});
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(10,48,24),m);this.dome.frustumCulled=false;this.dome.renderOrder=-10;scene.add(this.dome)}
  setShadowRange(r){const c=this.sun.shadow.camera;c.left=c.bottom=-r;c.right=c.top=r;c.updateProjectionMatrix();this.range=r}
  get night(){return this.nightF}
  update(dt,focus,cam,advance=true){this.time+=dt;
    if(advance){this.hour+=dt/50; // ein Tag dauert 20 Minuten
      if(this.hour>=24){this.hour-=24;this.day++}
      this.weatherT-=dt;if(this.weatherT<0){this.rainTarget=this.rainTarget?0:(Math.random()<.5?.6+Math.random()*.4:0);this.weatherT=90+Math.random()*180}}
    this.rain=damp(this.rain,this.rainTarget,.15,dt);
    const h=this.hour;let i=0;while(KEYS[i+1].t<h)i++;const a=KEYS[i],b=KEYS[i+1],f=smooth(0,1,(h-a.t)/(b.t-a.t));
    const mix=k=>a[k].clone().lerp(b[k],f),n=k=>lerp(a[k],b[k],f),R=this.rain,F=this.inFahl;
    this.nightF=h<12?1-smooth(4.6,6.6,h):smooth(19.2,21,h);
    // Sonnenbahn 5:30–20:00, danach Mondlicht
    const hs=Math.round(h*250)/250,sa=(hs-5.5)/14.5*Math.PI,isDay=h>5.4&&h<20.2;
    this.sunDir.set(Math.cos(sa)*.9,Math.max(Math.sin(sa)*.62,-.1)+.06,-.52).normalize();
    const md=V(-.42,.42,-.8).normalize();this.u.moonDir.value.copy(md);
    const ld=isDay?this.sunDir:md,sw=isDay?smooth(5.4,6.4,h)*(1-smooth(19.3,20.2,h)):Math.max(smooth(20.2,21.2,h),h<6?1-smooth(4.6,5.4,h):0);
    this.lightDir.copy(ld);const W=this.w,Z=this.zone;{const t=this.landAt?.(cam.position.x,cam.position.z);if(t)for(let i=0;i<3;i++)W[i]=damp(W[i],Z?0:t[i],1.1,dt)}
    const dim=(1-.55*R)*(1-.6*F);
    this.sun.color.copy(mix('sun'));this.sun.intensity=n('sunI')*(.08+.92*sw)*dim*1.25;
    this.hemi.color.copy(mix('amb')).lerp(new THREE.Color(.42,.6,.58),F*.6);this.hemi.groundColor.copy(mix('gnd'));this.hemi.intensity=n('ambI')*(1-.15*R)*3.7;
    const fogC=mix('hor').multiplyScalar(lerp(.82,.6,R)),sc=mix('sc').multiplyScalar(sw*(1-.75*R));
    this.u.zen.value.copy(mix('zen')).multiplyScalar(1-.35*R);this.u.hor.value.copy(mix('hor')).multiplyScalar(1-.3*R);this.u.night.value=this.nightF;this.u.cover.value=damp(this.u.cover.value,lerp(.50,.85,R),.3,dt);
    // Stimmung der äußeren Lande
    let den=n('den')*(.8+1.2*R);if(W[0]+W[1]+W[2]>.01){const T=(c,h,a)=>{const l=c.r*.3+c.g*.55+c.b*.15;return c.lerp(TMP.setRGB(h[0]*l,h[1]*l,h[2]*l),a)};
      for(const[i,fog,zen,sun,s0,am]of[[0,[.95,1.06,.76],[.97,1.05,.86],[1.05,1.02,.80],.88,1],[1,[1.02,1.10,1.26],[.90,1.04,1.30],[1.0,1.02,1.12],1.0,1.06],[2,[1.25,.74,.55],[1.1,.70,.62],[1.25,.86,.62],.62,.80]]){const w=W[i];if(w<.01)continue;T(fogC,fog,w*.8);T(this.u.hor.value,fog,w*.8);T(this.u.zen.value,zen,w*.8);T(this.sun.color,sun,w*.7);T(this.hemi.color,fog,w*.5);this.sun.intensity*=lerp(1,s0,w);this.hemi.intensity*=lerp(1,am,w);if(i===2)fogC.multiplyScalar(lerp(1,.62,w)),this.u.hor.value.multiplyScalar(lerp(1,.62,w)),this.hemi.groundColor.lerp(TMP.setRGB(.42,.13,.05),w*.7)}
      den*=1+W[0]*.55+W[1]*(.1+1.1*R)+W[2]*.45;this.u.cover.value=lerp(this.u.cover.value,.78,W[2]*.02)}
    if(Z){this.sun.intensity=0;sc.setRGB(0,0,0);fogC.set(Z.fog);den=Z.den;this.u.hor.value.set(Z.fog).multiplyScalar(1.6);this.u.zen.value.set(Z.fog);this.hemi.color.set(Z.amb);this.hemi.groundColor.set(Z.gnd||Z.amb);this.hemi.intensity=Z.ambI}
    this.dome.visible=!Z;this.sun.shadow.autoUpdate=!Z;if(Z)for(const l of[this.sun,this.far])if(!l.shadow.map)l.shadow.needsUpdate=true; // ohne Schattenbild könnte die Grafikkarte nichts zeichnen
    const day=1-this.nightF;
    A[0]=ld.x;A[1]=ld.y;A[2]=ld.z;A[3]=this.time;A[4]=fogC.r;A[5]=fogC.g;A[6]=fogC.b;A[7]=den;
    A[8]=sc.r;A[9]=sc.g;A[10]=sc.b;A[11]=.028;A[12]=lerp(.035,.15,day);A[13]=lerp(.085,.225,day);A[14]=lerp(.09,.21,day);
    A[16]=cam.position.x;A[17]=cam.position.y;A[18]=cam.position.z;A[19]=.075;
    const gust=.7+.3*Math.sin(this.time*.31)+.25*Math.sin(this.time*.83+1);A[20]=gust*(1+R);A[21]=.35*gust*(1+R);if(Z)A[20]=A[21]=0;A[22]=Z?0:R*(1-W[1]);A[35]=Z?Z.motes||0:W[1]>.5?1+R:W[2]>.5?-1:0;A[23]=this.nightF;
    A[24]=focus.x;A[25]=focus.y;A[26]=focus.z;const z=this.u.zen.value,o=this.u.hor.value;A[28]=z.r;A[29]=z.g;A[30]=z.b;A[31]=.85;A[32]=o.r;A[33]=o.g;A[34]=o.b;
    // Schattenkamera rastet auf Texel ein, damit Schatten nicht flimmern
    const place=(L,range,dist,at)=>{const tx=range*2/L.shadow.mapSize.x;const p=at.clone(),q=new THREE.Matrix4().lookAt(ld,V(),V(0,1,0)),qi=q.clone().invert();p.applyMatrix4(qi);p.x=Math.round(p.x/tx)*tx;p.y=Math.round(p.y/tx)*tx;p.applyMatrix4(q);
    L.target.position.copy(p);L.position.copy(p).addScaledVector(ld,dist);L.target.updateMatrixWorld()};place(this.sun,this.range,130,focus);
    // Ferne Schatten ändern sich langsam und werden nur gelegentlich neu gezeichnet
    this.farT-=dt;if(this.farT<0||!this.farD||this.farP.distanceToSquared(cam.position)>144||this.farD.dot(ld)<.9998){this.farT=1.5;if(Z)return;this.farP.copy(cam.position);(this.farD??=V()).copy(ld);place(this.far,FAR,260,cam.position);this.far.shadow.needsUpdate=true}this.dome.position.copy(cam.position)}
}
