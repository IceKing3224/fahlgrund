// Fertigkeiten, gerettete Überlebende und Felder
import {V,clamp,damp,angDiff} from './core.js';
import {buildHumanoid,DEFAULT_LOOK} from './humanoid.js';
import {ITEMS} from './items.js';
import {PIECES} from './build.js';
import {PLACES} from './terrain.js';
// ---- Fertigkeiten
export const BRANCH=['Kampf','Jagd','Überleben'];
/** g: Zweig, m: höchster Rang; end: Abschluss, der fünf Punkte im Zweig verlangt. */
export const SKILLS={
 hieb:{g:0,m:3,n:'Schwere Hand',d:'Nahkampf richtet 7 % mehr Schaden an.'},schild:{g:0,m:3,n:'Fester Stand',d:'Blocken kostet 15 % weniger Ausdauer.'},blut:{g:0,m:3,n:'Blutzoll',d:'Fällt ein Feind in deiner Nähe, heilst du 4 Leben.'},rausch:{g:0,m:1,end:1,n:'Kampfrausch',d:'Nach jedem gefallenen Feind triffst du acht Sekunden lang ein Viertel härter.'},
 hand:{g:1,m:3,n:'Ruhige Hand',d:'Pfeile richten 10 % mehr Schaden an.'},leise:{g:1,m:3,n:'Leiser Tritt',d:'Feinde und Tiere bemerken dich 12 % später.'},griff:{g:1,m:3,n:'Kundiger Griff',d:'Beim Sammeln und Ausnehmen findest du öfter etwas zusätzlich.'},blatt:{g:1,m:1,end:1,n:'Blattschuss',d:'Voll gespannte Schüsse treffen ein Drittel härter.'},
 zaeh:{g:2,m:3,n:'Zäh',d:'8 Leben mehr.'},atem:{g:2,m:3,n:'Tiefer Atem',d:'Du hältst länger im Fahl durch.'},wetter:{g:2,m:3,n:'Wetterfest',d:'Kälte und Hitze setzen dir weniger zu.'},genug:{g:2,m:3,n:'Genügsam',d:'Hunger kommt langsamer, und Rennen kostet weniger Ausdauer.'},zweit:{g:2,m:1,end:1,n:'Zweiter Atem',d:'Alle fünf Minuten überlebst du einen tödlichen Treffer.'}};
const need=l=>60+20*l;
export const level=xp=>{let l=0;while(xp>=need(l)){xp-=need(l);l++}return{l,xp,n:need(l)}};
// ---- Überlebende
export const FOLK={
 ilse:{wo:'am Ende der Wurzelhöhle',n:'Ilse',r:'Kräuterfrau',z:['wurzel',1,-83],look:{form:'f',origin:'kraeuter',hair:'braid',hairColor:'#8a8278',skin:'#d3a686',build:.35,statur:.4,c1:'#3a4632',c2:'#5a5344'},give:{bandage:1},hi:['Der Wald hat mehr Heilkraut, als du denkst.','Schlaf ruhig. Verbände liegen bereit.']},
 enna:{wo:'in Morrweiler im Faulmoor',n:'Enna',r:'Weberin',p:['morrweiler',.6,1.4],look:{form:'f',hair:'back',hairColor:'#3a2a20',skin:'#b98d72',build:.45,statur:.5,c1:'#4c2f2a',c2:'#33292a'},give:{},hi:['Aus Schilf lässt sich fast alles flechten.','Deine Felder brauchen nur etwas Pflege. Ich kümmere mich.']},
 jorun:{wo:'im Erfrorenen Lager im Frostkamm',n:'Jorun',r:'Jägerin',p:['firnlager',2.6,1.6],look:{form:'f',hair:'tail',hairColor:'#c9b68e',skin:'#e3bfa4',build:.5,statur:.6,c1:'#5e4a34',c2:'#46342a',paint:'band'},give:{cooked:2},hi:['Leg den Pfeil erst auf, wenn du den Atem ruhig hast.','Heute früh war etwas in der Falle.']},
 bero:{wo:'im Verbrannten Dorf in der Glutöde',n:'Bero',r:'Schmied',p:['aschendorf',.4,1],look:{form:'m',hair:'none',beard:'full',hairColor:'#2a2220',skin:'#9a6e54',build:.9,statur:.9,c1:'#33292a',c2:'#1f1e20'},give:{},hi:['Kaputte Wände richte ich, sobald es hell wird.','Guter Stahl singt, wenn man ihn schlägt.']}};
const CROP={flaxbed:{n:'Flachs',give:{fiber:8}},berrybed:{n:'Beeren',give:{berry:8}}};
export const Leben={
  // ---- Fertigkeiten
  sk(k){return this.skills[k]||0},
  get points(){return level(this.xp).l-Object.values(this.skills).reduce((a,b)=>a+b,0)},
  spentIn(g){return Object.keys(this.skills).reduce((a,k)=>a+(SKILLS[k]?.g===g?this.skills[k]:0),0)},
  addXp(n){const a=level(this.xp).l;this.xp+=n;const b=level(this.xp).l;if(b>a){this.snd.play('stufe');this.emit('banner',`Stufe ${b}`,'Ein Punkt für deine Fertigkeiten');this.emit('msg','Neuer Fertigkeitspunkt. Du findest ihn im Beutel unter „Können“.')}},
  canLearn(k){const S=SKILLS[k];return!!S&&this.points>0&&this.sk(k)<S.m&&(!S.end||this.spentIn(S.g)>=5)},
  learn(k){if(!this.canLearn(k)){this.snd.play('no');return}this.skills[k]=this.sk(k)+1;this.snd.play('anlegen');this.dress(true);this.emit('inv')},
  unlearn(){this.skills={};this.snd.play('anlegen');this.dress(true);this.hp=Math.min(this.hp,this.maxHp);this.emit('inv')},
  /** Ein Feind ist gefallen; alle in der Nähe lernen daraus. */
  foeDown(K,b){const x=b?.p?.x??b?.x,z=b?.p?.z;if(x===undefined||(x>700)!==(this.pos.x>700)||Math.abs(x-this.pos.x)>(K.boss?120:60)||z!==undefined&&Math.abs(z-this.pos.z)>(K.boss?120:60)||this.dead)return;this.addXp(K.boss?120:clamp(Math.round(K.hp/12)+4,5,34));if(z!==undefined&&Math.hypot(x-this.pos.x,z-this.pos.z)<12){if(this.sk('blut'))this.hp=Math.min(this.maxHp,this.hp+4*this.sk('blut'));if(this.sk('rausch'))this.rageT=8}},
  /** Schadensfaktor aus Fertigkeiten und Tränken. */
  might(bow,k){return(1+(bow?.1*this.sk('hand'):.07*this.sk('hieb')))*(this.rageT>0?1.25:1)*(this.powT>0?1.2:1)*(this.edgeT>0?1.15:1)*(bow&&k>.97&&this.sk('blatt')?1.33:1)},
  second(){if(!this.sk('zweit')||this.secT>0)return false;this.secT=300;this.hp=this.maxHp*.35;this.iv=1.5;this.snd.play('ember');this.emit('banner','Zweiter Atem','Steh wieder auf');this.emit('stats');return true},
  buffs(dt){this.rageT-=dt;this.secT-=dt;for(const k of['powT','edgeT'])if(this[k]>0&&(this[k]-=dt)<=0)this.emit('msg',k==='powT'?'Der Krafttrunk lässt nach.':'Deine Klinge ist wieder stumpfer.')},
  // ---- Überlebende: folk[k] fehlt = noch gefangen, −1 = gerettet, sonst Kennung des eigenen Lagers
  folkPos(k){const F=FOLK[k],h=this.folk[k],b=h>0&&this.build.list.find(s=>s.id===h);if(b)return this.beside([b.x,b.y,b.z]);if(h){const c=PLACES.chapel,i=Object.keys(FOLK).indexOf(k),x=c.x-1.6+i*1.1,z=c.z+3.4;return V(x,this.sol.ground(x,z,99),z)}
    if(F.z){const Z=this.zones.list.find(Z=>Z.id===F.z[0]),x=Z.X+F.z[1],z=F.z[2];return V(x,this.ter.h(x,z),z)}const p=PLACES[F.p[0]],x=p.x+F.p[1],z=p.z+F.p[2];return V(x,this.sol.ground(x,z,this.ter.h(x,z)+.5),z)},
  folkReset(){for(const n of this.npcs||[])if(n.ch)this.scene.remove(n.ch);this.npcs=Object.keys(FOLK).map(k=>({k,F:FOLK[k],p:null,home:0,yaw:0,ch:null,s:Math.random()*9}))},
  folkTick(dt){const P=this.pos;this.ajar();this.folkT=(this.folkT||0)-dt;if(this.folkT<0){this.folkT=1.5;if(!this.net?.guest)this.folkHomes();for(const n of this.npcs){const h=this.folk[n.k]||0;if(!n.p||n.home!==h||h>0){const q=this.folkPos(n.k);if(!n.p||!n.b||n.b.distanceTo(q)>.05){n.b=q;n.p=q.clone();n.way=null;n.slot=null;n.yaw=Math.atan2(P.x-q.x,P.z-q.z)}n.home=h}}}
    for(const n of this.npcs){if(!n.p)continue;const d=Math.hypot(n.p.x-P.x,n.p.z-P.z),on=d<60&&(n.p.x>700)===(P.x>700);if(!on){if(n.ch)n.ch.visible=false;if(n.way){n.way=null;n.p.copy(n.b)}n.slot=null;continue}if(!n.ch){n.ch=buildHumanoid({...DEFAULT_LOOK,...n.F.look,name:n.F.n},{detail:.6});n.rig=n.ch.userData.rig;this.scene.add(n.ch)}
      n.ch.visible=true;const sp=n.home>0?this.stroll(n,dt,d):0,to=Math.atan2(P.x-n.p.x,P.z-n.p.z),dy=angDiff(n.yaw,sp?n.dir:d<7&&!n.low?to:n.face??n.yaw);n.yaw+=dy*(1-Math.exp(-(sp?7:3)*dt));n.ch.position.copy(n.p);n.ch.rotation.y=n.yaw;n.rig.update(dt,{speed:sp,vel:{x:0,z:sp},grounded:true,vy:0,crouch:n.home&&!(n.low&&!sp)?0:.85,tuck:0,block:0,guard:0,bow:0,draw:0,pitch:0,turn:dy,hold:null,gh:null,look:d<7?clamp(angDiff(n.yaw,to),-1,1)*.7:0});
      if(!n.home&&d<26&&!n.told){n.told=1;this.emit('msg','Jemand ruft leise um Hilfe.')}}},
  // Tagesablauf: tagsüber umhergehen, abends am Feuer, nachts und beim Überfall am eigenen Lager
  stroll(n,dt,d){const h=this.atmo.hour,c=this.raidAt||this.raid,hide=!!c&&Math.hypot(c.x-n.b.x,c.z-n.b.z)<60,mode=hide?'haus':h>=22||h<5.5?'nacht':h>=17.5?'feuer':'tag',slot=mode==='tag'||mode==='feuer'?mode+Math.floor(this.clock*(mode==='tag'?3:.5)):mode;
    if(n.slot!==slot){n.slot=slot;n.low=mode==='haus';n.face=undefined;const i=this.npcs.indexOf(n),R=k=>{const s=Math.sin((Math.floor(this.clock*3)+k*7.13+i*31.7)*12.9898)*43758.5453;return s-Math.floor(s)},T=[];
      if(mode==='feuer'){const f=this.build.list.filter(s=>s.t==='fire'&&Math.hypot(s.x-n.b.x,s.z-n.b.z)<18).sort((a,b)=>Math.hypot(a.x-n.b.x,a.z-n.b.z)-Math.hypot(b.x-n.b.x,b.z-n.b.z))[0];if(f)for(let k=0;k<8;k++){const a=(i+k*4)/4*1.571+Math.floor(k/4)*.7;T.push([f.x+Math.cos(a)*1.45,f.z+Math.sin(a)*1.45,f])}}
      else if(mode==='tag')for(let k=0;k<7;k++){const a=R(k)*6.283,r=(1.5+R(k+20)*6)*(1-k*.09);T.push([n.b.x+Math.cos(a)*r,n.b.z+Math.sin(a)*r])}
      T.push([n.b.x,n.b.z]);n.way=null;for(const[x,z,f]of T){const w=this.route(n.p,x,z,n.b);if(!w)continue;n.way=w;if(f){n.low=true;n.face=Math.atan2(f.x-x,f.z-z)}break}if(!n.way&&(hide||n.p.distanceTo(n.b)>9))n.p.copy(n.b)}
    if(!n.way?.length||d<2.3&&!hide)return 0;const q=n.way[0],ex=q.x-n.p.x,ez=q.z-n.p.z,e=Math.hypot(ex,ez),v=hide?3:1.15;if(e<.12){n.way.shift();return n.way.length?v:0}n.dir=Math.atan2(ex,ez);const s=Math.min(e,v*dt);n.p.x+=ex/e*s;n.p.z+=ez/e*s;n.p.y=damp(n.p.y,this.sol.ground(n.p.x,n.p.z,n.p.y+.4),12,dt);
    return v},
  /** Freie gerade Strecke für jemanden zu Fuß; liefert die Bodenhöhe am Ende oder null. */
  stretch(a,x,z){const l=Math.hypot(x-a.x,z-a.z),n=Math.max(1,Math.ceil(l/.3)),dx=(x-a.x)/n,dz=(z-a.z)/n,G=(i,y)=>this.sol.ground(a.x+dx*i,a.z+dz*i,y+.38);let y=a.y;for(let i=1;i<=n;i++){const w=V(a.x+dx*i,0,a.z+dz*i),g=G(i,y);if(Math.abs(g-y)>1||this.ter.inLake(w.x,w.z)||this.sol.push(w,.24,Math.max(g,y,i<n?G(i+1,g):g)+.02))return null;y=g}return y},
  /** Weg von a nach (x,z), wenn nötig durch Türen. */
  route(a,x,z,b){const D=this.build.list.filter(s=>s.t==='door'&&Math.hypot(s.x-b.x,s.z-b.z)<14).slice(0,6);for(const s of D)s.aj=1;const N=[];for(const s of D)for(const k of[-.8,.8])N.push([s.x+Math.sin(s.ry)*k,s.z+Math.cos(s.ry)*k]);for(let k=0;k<8;k++)N.push([b.x+Math.cos(k*.785)*6.5,b.z+Math.sin(k*.785)*6.5]);N.push([x,z]);
    const seen=new Set(),q=[{p:V(a.x,this.sol.ground(a.x,a.z,a.y+.1),a.z),w:[]}];let out=null;while(q.length&&!out){const c=q.shift();for(let i=N.length-1;i>=0;i--){if(seen.has(i))continue;const y=this.stretch(c.p,N[i][0],N[i][1]);if(y===null)continue;seen.add(i);const p=V(N[i][0],y,N[i][1]),w=[...c.w,p];if(i===N.length-1){out=w;break}q.push({p,w})}}for(const s of D)s.aj=0;return out},
  /** Türen stehen offen, solange jemand hindurchgeht. */
  ajar(){for(const s of this.build.list)if(s.t==='door'){const o=this.npcs.some(n=>n.home>0&&n.way?.length&&n.ch?.visible&&Math.hypot(n.p.x-s.x,n.p.z-s.z)<1.3)?1:0;if(o!==s.aj){s.aj=o;if(!s.open)this.sndAt('tuer',s,16)}}},
  /** Jeder Gerettete sucht sich ein freies Lager unter einem Dach. */
  folkHomes(){const B=this.build.list,free=b=>this.covered([b.x,b.y,b.z])&&!(this.bedPos&&Math.hypot(this.bedPos[0]-b.x,this.bedPos[2]-b.z)<.3);let ch=false;for(const k in this.folk){const h=this.folk[k],own=h>0&&B.find(b=>b.id===h&&b.t==='bed');if(own&&free(own))continue;const u=Object.values(this.folk),b=B.find(b=>b.t==='bed'&&!u.includes(b.id)&&free(b)),n=b?b.id:-1;if(n===h)continue;this.folk[k]=n;ch=true;if(b)this.emit('msg',`${FOLK[k].n} ist bei dir eingezogen.`)}if(ch)this.folkNew()},
  folkNew(){if(this.net?.host)this.net.all({k:'fk',f:this.folk});this.emit('inv');this.emit('quest')},
  freed(k){if(this.folk[k]||!FOLK[k])return;this.folk[k]=-1;this.folkNew();this.folkSay(k);if(this.net?.host)this.net.all({k:'fr',n:k})},
  folkSay(k){this.snd.play('stufe');this.addXp(60);this.emit('banner',`${FOLK[k].n} ist frei`,`${FOLK[k].r}, sucht ein Zuhause`)},
  folkTarget(fr){const P=this.pos;for(const n of this.npcs){if(!n.p||Math.hypot(n.p.x-P.x,n.p.z-P.z)>2.2||Math.abs(n.p.y-P.y)>2||fr(n.p.x,n.p.z)>1.2)continue;if(!n.home)return this.beasts.some(b=>!b.dead&&b.K.hum&&Math.hypot(b.p.x-n.p.x,b.p.z-n.p.z)<17&&(b.p.x>700)===(P.x>700))?{k:'hint',l:n.F.n,s:'Besiege erst die Feinde in der Nähe'}:{k:'free',o:n.k,l:`${n.F.n} befreien`,h:2};return n.home>0?{k:'npc',o:n,l:`Mit ${n.F.n} handeln`}:{k:'hint',l:n.F.n,s:'Braucht ein eigenes Lager unter einem Dach'}}return null},
  /** Wohnt k hier in der Nähe? */
  folkNear(k){const n=this.npcs?.find(n=>n.k===k);return!!n?.p&&n.home>0&&Math.hypot(n.p.x-this.pos.x,n.p.z-this.pos.z)<4.5},
  folkMorning(){const near=k=>{const n=this.npcs.find(n=>n.k===k);return n?.p&&n.home>0&&Math.hypot(n.p.x-this.pos.x,n.p.z-this.pos.z)<40};for(const k in FOLK)if(near(k))for(const i in FOLK[k].give)this.give(i,FOLK[k].give[i]);if(near('bero')&&!this.net?.guest)for(const s of this.build.list)if(s.hp)this.mended(s)},
  // ---- Felder
  get clock(){return this.atmo.day*24+this.atmo.hour},
  ripe(s){return clamp((this.clock-(s.t0??0))/(this.folk.enna>0?14:20))},
  cropTarget(fr){let b=null,m=2.1;for(const s of this.build.list){if(!CROP[s.t])continue;const d=Math.hypot(s.x-this.pos.x,s.z-this.pos.z);if(d<m&&Math.abs(s.y-this.pos.y)<1.5&&(d<1.3||fr(s.x,s.z)<1.2)){m=d;b=s}}if(!b)return null;const r=this.ripe(b);return r>=1?{k:'crop',o:b,l:`${CROP[b.t].n} ernten`,h:.6}:{k:'hint',l:PIECES[b.t].n,s:`Wächst noch, ${Math.floor(r*100)} %`}},
  crop(s){if(this.ripe(s)<1)return;if(!this.room(CROP[s.t].give)){this.full();return}if(this.away)return this.away.to(0,{k:'fh',i:s.id});this.reap(s);this.cropGive(s.t)},
  reap(s){s.t0=+this.clock.toFixed(2);if(this.net?.host)this.net.all({k:'ft',i:s.id,t:s.t0})},
  cropGive(t){const G=CROP[t]?.give;for(const k in G)this.give(k,G[k]+(Math.random()<.2*this.sk('griff')?2:0));this.snd.play('pick');this.addXp(3);this.emit('quest')},
  fieldTick(dt){this.fieldT=(this.fieldT||0)-dt;if(this.fieldT>0)return;this.fieldT=.5;for(const s of this.build.list){const c=CROP[s.t]&&s.m.userData.crop;if(!c)continue;const r=.12+.88*this.ripe(s);if(Math.abs(c.scale.y-r)>.004)c.scale.set(.5+.5*r,r,.5+.5*r);if(c.userData.fruit)c.userData.fruit.visible=r>.8}}
};
