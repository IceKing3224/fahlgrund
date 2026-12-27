// Koop: direkte Verbindung zwischen den Browsern (WebRTC über PeerJS).
// Der Gastgeber führt die Welt: Tiere, Bauten, Truhen und Tageszeit gelten so, wie sein Spiel sie berechnet.
// Mitspieler schicken Wünsche („Teil bauen“, „Tier getroffen“) und bekommen das Ergebnis zurück.
// Zwei Kanäle je Mitspieler: „e“ für Ereignisse (geordnet, sicher), „f“ für laufende Bewegungen.
import * as THREE from 'three';
import {V,clamp,damp,angDiff} from './core.js';
import {NODE} from './flora.js';
import {ITEMS,SETS,SLOTS,model,mount,stow,shift,cleanBox,stack} from './items.js';
import {KINDS,FACTS,kindOf} from './foes.js';
import {FOLK} from './leben.js';
import {PIECES,LIFE} from './build.js';
import {ORIGINS} from './game.js';
import {buildHumanoid,setGear,DEFAULT_LOOK,HAIRS,BEARDS,PAINTS,OUTFITS} from './humanoid.js';

const VER=8,PRE='fahlgrund-koop-',ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',MAX=4,HZ=15;
const ACTS=['swing','swing2','swing3','punch','chop','mine','gather','eat','build'],HOLD=['hammer',...Object.keys(ITEMS).filter(k=>ITEMS[k].hold)];
const wx=x=>num(x,-640,4400);
const cleanGear=q=>{const o={};if(q&&typeof q==='object')for(const k of SLOTS)if(Object.hasOwn(SETS,q[k]))o[k]=q[k];return o};
const num=(x,a=-1e4,b=1e4,d=0)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,a,b):d;
const text=(s,n)=>String(s??'').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,' ').trim().slice(0,n);
const r2=x=>Math.round(x*100)/100;
export const codeOf=s=>{const c=String(s||'').toUpperCase().replace(/^.*#/,'').replace(/[^A-Z0-9]/g,'');return c.length===5?c:null};
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>ABC[x%ABC.length]).join('');

/** Aussehen aus fremder Hand: nur bekannte Felder mit erlaubten Werten. */
export function cleanLook(l){l=l&&typeof l==='object'?l:{};const o={...DEFAULT_LOOK};
  for(const k of['build','statur','face','jaw','cheek','brow','nose','noseW','lips','eyes','ears'])o[k]=num(l[k],0,1,o[k]);
  o.form=l.form==='f'?'f':'m';o.height=num(l.height,.92,1.08,1);for(const k of['scar','hood','cloak'])o[k]=l[k]?1:0;
  for(const k of['skin','eyeColor','hairColor','paintColor','c1','c2'])if(/^#[0-9a-f]{6}$/i.test(l[k]))o[k]=l[k];
  for(const[k,L]of[['hair',HAIRS],['beard',BEARDS],['paint',PAINTS],['outfit',OUTFITS]])if(L.some(x=>x[0]===l[k]))o[k]=l[k];
  if(Object.hasOwn(ORIGINS,l.origin))o.origin=l.origin;o.gear=cleanGear(l.gear);o.name=text(l.name,18)||'Namenlos';return o}
const okPiece=p=>p&&typeof p==='object'&&Object.hasOwn(PIECES,p.t)&&['x','y','z','ry'].every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<1e4)&&(PIECES[p.t].free||['f','i','j','l','e','r'].every(k=>Number.isInteger(p[k])&&Math.abs(p[k])<1e4));
const okFrame=F=>F&&['x','y','z','ry'].every(k=>Number.isFinite(F[k]));

/** Figur eines Mitspielers. */
class Avatar{
  constructor(g,id,look){this.g=g;this.id=id;this.look=cleanLook(look);this.name=this.look.name;this.ch=buildHumanoid(this.look,{detail:.6});this.rig=this.ch.userData.rig;g.scene.add(this.ch);this.pos=g.places.spawn.clone();this.t=this.pos.clone();this.v=V();this.yaw=this.ty=0;this.fl=1;this.pitch=0;this.draw=0;this.hold=null;this.act=-1;this.hp=1;this.tools={};this.rollT=0;this.deadT=0;this.fresh=true;this.seen=performance.now();
    this.rig.foot=run=>{if(this.d<16)g.snd.play(run>.5?'run':'step',{at:this.pos,surf:g.surfAt(this.pos)})}}
  get dead(){return!!(this.fl&16)}get crouching(){return!!(this.fl&2)}get asleep(){return!!(this.fl&32)}get spd(){return this.rig.spd}get origin(){return this.look.origin}
  /** Bewegungsdaten: x,y,z,Blick,vx,vz,Schalter,Neigung,Spannung,Handlungszähler,Handlung,Hand,Leben */
  pose(a){if(!Array.isArray(a))return;const f=num(a[6],0,255)|0;this.t.set(wx(a[0]),num(a[1],-50,300),num(a[2],-640,640));this.ty=num(a[3],-1e5,1e5);this.v.set(num(a[4],-20,20),0,num(a[5],-20,20));if(f&8&&!(this.fl&8))this.rollT=.58;if(f&16&&!(this.fl&16))this.rig.die(-1);else if(!(f&16)&&this.rig.down)this.rig.rise();this.fl=f;this.pitch=num(a[7],-1.5,1.5);this.draw=num(a[8],0,1);const s=num(a[9],0,1e9);if(s!==this.act){if(this.act>=0&&ACTS[a[10]])this.rig.play(ACTS[a[10]],null,1);this.act=s}this.hold=HOLD[a[11]]||null;this.hp=num(a[12],0,1);if(this.fresh){this.pos.copy(this.t);this.yaw=this.ty;this.fresh=false}this.seen=performance.now()}
  equip(id){if(this.tool===id)return;for(const k in this.tools)this.tools[k].visible=false;this.g.fx.drop(this);this.torch=null;this.tool=id;if(!id)return;let t=this.tools[id];if(!t)t=this.tools[id]=mount(this.ch,id);t.visible=true;if(id==='torch')this.torch=this.g.fx.fire(V(),.34,this,{int:26,smoke:0})}
  update(dt){const g=this.g,P=this.pos,ch=this.ch,old=performance.now()-this.seen>600;if(!old){this.t.x+=this.v.x*dt;this.t.z+=this.v.z*dt}
    if(P.distanceTo(this.t)>7)P.copy(this.t);else for(const k of['x','y','z'])P[k]=damp(P[k],this.t[k],13,dt);
    const dy=angDiff(this.yaw,this.ty);this.yaw+=dy*(1-Math.exp(-13*dt));this.d=Math.hypot(P.x-g.pos.x,P.z-g.pos.z);ch.visible=this.d<130;this.equip(this.hold);ch.position.copy(P);ch.rotation.y=this.yaw;if(!ch.visible){if(this.torch)this.torch.on=false;return}
    const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),hs=old?0:Math.hypot(this.v.x,this.v.z),gr=!!(this.fl&1),aim=!!(this.fl&4);
    const gh=(x,z)=>g.sol.ground(P.x+x*cy+z*sy,P.z-x*sy+z*cy,P.y)-P.y;
    this.rig.update(dt,{speed:hs/this.look.height,vel:{x:this.v.x*cy-this.v.z*sy,z:this.v.x*sy+this.v.z*cy},grounded:gr||this.rollT>0,vy:this.v.y,crouch:this.crouching?1:0,tuck:this.rollT>0?1:0,block:this.fl&64?1:0,guard:this.fl&128?1:0,bow:aim?1:0,draw:this.draw,pitch:this.pitch,turn:dy*4,hold:ITEMS[this.tool]?.tool==='bow'?'bow':this.tool,gh:gr&&this.d<35?gh:null,look:0});
    if(this.torch){this.torch.on=true;this.tools.torch.userData.tip.getWorldPosition(this.torch.p)}
    g.fx.trail(this,this.rig.cutting&&this.tool&&this.d<40?this.tools[this.tool]:null);if(ITEMS[this.tool]?.tool==='bow'){const u=this.tools[this.tool].userData,d=this.rig.bow>.7?this.draw:0,q=u.string.geometry.attributes.position;q.setZ(1,-.10-.47*d);q.needsUpdate=true;u.arrow.visible=this.draw>0;u.arrow.position.z=-.10-.47*d}
    ch.rotation.order='YXZ';if(this.rollT>0){this.rollT-=dt;const k=clamp(1-this.rollT/.58),q=k*Math.PI*2;ch.rotation.x=q;ch.position.y+=(1-Math.cos(q))*.45;ch.position.x-=sy*Math.sin(q)*.5;ch.position.z-=cy*Math.sin(q)*.5}
    else ch.rotation.x=0}
  remove(){this.g.fx.drop(this);this.g.scene.remove(this.ch);this.ch.traverse(o=>{if(o.isSkinnedMesh)o.geometry.dispose()})}}

let lib=null;const loadLib=()=>lib||(lib=new Promise((ok,no)=>{if(window.Peer)return ok(window.Peer);const s=document.createElement('script');s.src='vendor/peerjs.min.js';s.onload=()=>window.Peer?ok(window.Peer):no(Error('lib'));s.onerror=()=>{lib=null;no(Error('lib'))};document.head.append(s)}));
const WHY={'peer-unavailable':'Unter diesem Code ist gerade keine Welt offen. Prüfe den Code und ob dein Gastgeber im Spiel ist.','browser-incompatible':'Dieser Browser unterstützt keine direkten Verbindungen. Nimm einen aktuellen Chrome, Edge oder Firefox.',lib:'Die Verbindungstechnik ließ sich nicht laden. Lade die Seite neu.',time:'Es kam keine Verbindung zustande. Firmen- und Schulnetze blockieren so etwas oft. Versucht es in einem anderen Netz.',ver:'Ihr habt verschiedene Versionen des Spiels offen. Ladet beide die Seite neu.',full:'Diese Welt ist voll. Es passen vier Spieler hinein.',lost:'Die Verbindung zum Gastgeber ist abgerissen.',bye:'Der Gastgeber hat die Welt geschlossen.'};
const why=e=>WHY[e]||'Der Vermittlungsdienst ist nicht erreichbar. Versuche es in einer Minute noch einmal.';

export class Net{
  constructor(g){this.g=g;g.net=this;this.role=null;this.av=new Map();this.cons=new Map();this.id=0;this.on_={};this.acc=0;this.n=0;this.actN=0;this.actK=0;this.zz=false}
  on(e,f){this.on_[e]=f}emit(e,...a){this.on_[e]?.(...a)}
  get active(){return!!this.role&&this.live}get host(){return this.role==='host'}get guest(){return this.role==='guest'}
  get mates(){return[...this.av.values()]}
  // ---- Verbindung
  async peer(id){const P=await loadLib().catch(()=>{throw'lib'});return new Promise((ok,no)=>{const p=id?new P(id,window.FAHL_PEER||{}):new P(window.FAHL_PEER||{});let done=false;const to=setTimeout(()=>{if(!done){done=true;p.destroy();no('server')}},15000);p.on('open',()=>{if(!done){done=true;clearTimeout(to);ok(p)}});p.on('error',e=>{if(!done){done=true;clearTimeout(to);p.destroy();no(e.type)}else if(this.p===p)this.emit('perr',e.type)})})}
  /** Eigene Welt öffnen. Der Code bleibt möglichst gleich, damit alte Einladungen weiter gelten. */
  async open(code){if(this.role)return this.code;const tk=this.tk={};this.role='host';this.live=true;this.id=0;try{for(let i=0;;i++){const c=(i<2&&codeOf(code))||newCode();try{const p=await this.peer(PRE+c);if(this.tk!==tk){p.destroy();return null}this.p=p;this.code=c;break}catch(e){if(e!=='unavailable-id'||i>5||this.tk!==tk)throw e;if(i===0&&code)await new Promise(r=>setTimeout(r,1500))}}}catch(e){if(this.tk===tk)this.leave(true);throw why(e)}
    this.p.on('connection',c=>this.accept(c));this.keep();this.emit('change');return this.code}
  keep(){const p=this.p;p.on('disconnected',()=>{const again=(w=1000)=>{if(this.p!==p||p.destroyed||!p.disconnected)return;try{p.reconnect()}catch{}setTimeout(()=>again(Math.min(30000,w*2)),w)};again()})}
  /** Einer Welt beitreten. Löst mit der Begrüßung des Gastgebers auf; danach folgt enter(). */
  async join(code){this.leave(true);const tk=this.tk={};this.role='guest';this.live=false;this.code=code;this.q=[];const stop=e=>{if(this.tk===tk)this.leave(true);throw why(e)};let p;try{p=await this.peer()}catch(e){return stop(e)}if(this.tk!==tk){p.destroy();throw null}this.p=p;this.keep();
    return new Promise((ok,no)=>{let done=false;const fail=e=>{if(done)return;done=true;clearTimeout(to);if(this.tk===tk)this.leave(true);no(why(e))};const to=setTimeout(()=>fail('time'),25000);this.on('perr',t=>{if(['peer-unavailable','browser-incompatible'].includes(t))fail(t)});
      const k=this.mk(p.connect(PRE+code,{label:'e',reliable:true,serialization:'json'}));k.f=p.connect(PRE+code,{label:'f',reliable:false,serialization:'json'});this.cons.set(0,k);this.wire(k,0);this.wireF(k,0);
      this.hello=m=>{if(done)return;if(m.v!==VER)return fail('ver');if(m.full)return fail('full');done=true;clearTimeout(to);this.id=num(m.id,1,MAX-1,1)|0;ok({wid:text(m.wid,40),name:text(m.name,18)})};this.cut=fail})}
  /** Mit fertiger Figur eintreten. Löst mit dem Zustand der Welt auf. */
  enter(look){return new Promise((ok,no)=>{this.world=ok;this.cut=e=>no(why(e));this.buf=[];this.to(0,{k:'in',look})})}
  mk(e){return{e,f:null,last:performance.now(),fn:0}}
  wire(k,id){k.e.on('data',m=>{k.last=performance.now();if(m&&typeof m==='object')this.recv(m,id,k)});k.e.on('close',()=>this.lost(id,k));k.e.on('error',()=>{})}
  wireF(k,id){k.f.on('data',m=>{k.last=performance.now();if(m&&typeof m==='object')this.fast(m,id,k)});k.f.on('error',()=>{})}
  accept(c){if(c.label==='f'){const go=()=>{for(const[id,k]of this.cons)if(k.e.peer===c.peer&&!k.f){k.f=c;this.wireF(k,id);return true}};if(!go()){let n=0;const t=setInterval(()=>{if(go()||++n>40)clearInterval(t)},250)}return}
    if(c.label!=='e')return c.close();c.on('open',()=>{let id=1;while(this.cons.has(id))id++;if(!this.host||id>=MAX){c.send({k:'hi',v:VER,full:1});setTimeout(()=>c.close(),1500);return}const k=this.mk(c);this.cons.set(id,k);this.wire(k,id);c.send({k:'hi',v:VER,id,wid:this.g.wid,name:this.g.look.name})})}
  to(id,m){const k=this.cons.get(id);if(k?.e.open)try{k.e.send(m)}catch{}}
  /** Ereignis an alle Eingetretenen, optional ohne einen. */
  all(m,not){for(const[id,k]of this.cons)if(id!==not&&(this.guest||k.in))this.to(id,m)}
  /** Ereignis, das alle anderen erreichen soll: Mitspieler schicken es dem Gastgeber, der es weitergibt. */
  tell(m){if(this.active)this.all(m)}
  lost(id,k){if(this.cons.get(id)!==k)return;if(this.guest){const c=this.cut;if(!this.live&&c){this.cut=null;c('lost');this.leave(true)}else this.gone('lost');return}
    this.cons.delete(id);try{k.e.close();k.f?.close()}catch{}this.drop(id);this.all({k:'pl',id})}
  gone(e){if(!this.role)return;const live=this.live;this.leave(true);if(live)this.emit('gone',why(e))}
  drop(id){const a=this.av.get(id);if(!a)return;this.g.emit('msg',a.name+' hat die Welt verlassen.');a.remove();this.av.delete(id);this.emit('change')}
  leave(quiet){const was=this.role;this.tk=null;if(was==='host')this.all({k:'bye'});for(const a of this.av.values())a.remove();this.av.clear();const p=this.p,cs=[...this.cons.values()];this.p=null;this.cons.clear();this.role=null;this.live=false;this.zz=false;this.q=null;if(p)setTimeout(()=>{for(const k of cs)try{k.e.close();k.f?.close()}catch{}p.destroy()},was==='host'?300:0);if(was)this.emit('change');if(!quiet&&was)this.emit('left')}
  // ---- Laufende Zustände
  me(){const g=this.g,r=g.rig,a=r.act;if(a&&a!==this.la){this.actN++;this.actK=Math.max(0,ACTS.indexOf(a.n))}this.la=a;const aim=r.bow>.3&&ITEMS[g.held]?.tool==='bow';const f=(g.gr?1:0)|(g.crouching?2:0)|(aim?4:0)|(g.rollT>0?8:0)|(g.dead?16:0)|(this.zz?32:0)|(g.blk?64:0)|(g.combat>0?128:0);return[r2(g.pos.x),r2(g.pos.y),r2(g.pos.z),r2(g.yaw),r2(g.vel.x),r2(g.vel.z),f,r2(aim?-g.cp:-g.cp*.35),r2(g.drawT||0),this.actN,this.actK,HOLD.indexOf(g.tool),r2(g.hp/g.maxHp)]}
  /** Tiere in der Nähe eines Mitspielers; weiter entfernte braucht er nicht zu kennen. */
  herd(P){return this.g.beasts.filter(b=>Math.abs(b.p.x-P.x)<125&&Math.abs(b.p.z-P.z)<125).map(b=>{const s=b.ma==null?0:angDiff(b.yaw,b.ma)>0?32:64;return[b.id,KINDS.indexOf(b.kind),Math.round(b.p.x*20),Math.round(b.p.z*20),Math.round(angDiff(0,b.yaw)*50),Math.round(b.sp*10),(b.dead?1:0)|(b.loot?2:0)|(b.st==='hunt'?4:0)|(b.st==='idle'&&!b.dst&&b.alert<.2&&b.kind!=='wolf'?8:0)|(b.alert>.2?16:0)|s,b.an||0,b.tg??-1,b.ak||0,b.K.boss?Math.ceil(b.hp/b.max*200):0]})}
  send(k,id,m){const c=k.f?.open?k.f:k.e;if(!c.open||(c.dataChannel?.bufferedAmount||0)>60000)return;try{c.send(m)}catch{}}
  /** Je Bildtakt: Figuren bewegen, Zustände verschicken, Verbindungen prüfen. */
  tick(dt){if(!this.active)return;const g=this.g,now=performance.now();for(const a of this.av.values())a.update(dt);this.acc+=dt;if(this.acc<1/HZ)return;this.acc=Math.min(this.acc-1/HZ,1/HZ);this.n++;
    if(this.zz&&(g.dead||g.combat>0||Math.hypot(g.vel.x,g.vel.z)>1))this.zz=false;
    if(this.host){if(this.cons.size){const P=[[0,this.me()]];for(const a of this.av.values())if(!a.fresh)P.push([a.id,a.raw]);const m={n:this.n,p:P,t:[g.atmo.day,Math.round(g.atmo.hour*1e3)/1e3,r2(g.atmo.rainTarget)],z:this.zc||0};for(const[id,k]of this.cons)if(k.in){const a=this.av.get(id);if(this.n%2===0&&a)m.b=this.herd(a.pos);this.send(k,id,m)}}
      const pl=[{asleep:this.zz,dead:g.dead},...this.av.values()];this.zc=pl.filter(a=>a.asleep).length;if(this.zc&&pl.every(a=>a.asleep||a.dead)&&g.raidDue()){this.zz=false;for(const a of this.av.values())a.fl&=~32}else if(this.zc&&!g.raid&&pl.every(a=>a.asleep||a.dead)){this.zz=false;for(const a of this.av.values())a.fl&=~32;this.all({k:'mo'});g.emit('sleep')}}
    else{const k=this.cons.get(0);if(k)this.send(k,0,{n:this.n,p:this.me()})}
    for(const[id,k]of[...this.cons])if(now-k.last>(k.in||this.guest?14000:120000)){if(this.guest)return this.gone('lost');this.lost(id,k)}}
  fast(m,id,k){if(num(m.n,0,1e12)<=k.fn)return;k.fn=m.n;const g=this.g;if(this.host){const a=this.av.get(id);if(a&&Array.isArray(m.p)&&m.p.length<20){a.pose(m.p);a.raw=m.p}return}
    if(!this.live)return;if(Array.isArray(m.p))for(const x of m.p.slice(0,MAX))if(Array.isArray(x)&&x[0]!==this.id)this.av.get(x[0])?.pose(x[1]);
    if(Array.isArray(m.t)){const at=g.atmo;at.day=num(m.t[0],1,1e6,1)|0;const h=num(m.t[1],0,24,12),d=h-at.hour;at.hour=Math.abs(d)>.12?h:clamp(at.hour+d*.1,0,23.999);at.rainTarget=num(m.t[2],0,1);at.weatherT=99}
    this.zc=num(m.z,0,MAX);if(Array.isArray(m.b))this.flock(m.b.slice(0,120))}
  flock(L){const g=this.g,seen=new Set();for(const b of L){if(!Array.isArray(b))continue;const[id,ki,x,z,yaw,sp,f,an,tg,ak,hp]=b.map(q=>num(q,-1e9,1e9));if(!KINDS[ki])continue;seen.add(id);const X=wx(x/20),Z=num(z/20,-640,640);let o=g.beasts.find(q=>q.id===id);if(!o){if(f&1&&!(f&2))continue;o=g.spawnBeast(KINDS[ki],X,Z);o.id=id;o.yaw=yaw/50;o.an=an;if(f&1)o.dead=2}
      o.T=[X,Z,yaw/50,clamp(sp/10,0,15)];o.fl=f;o.tg=tg;if(o.K.boss)o.hp=o.max*clamp(hp/200);if(f&1&&!o.dead){g.embody(o);o.dead=.001;o.side=Math.random()<.5?1:-1}if(o.loot&&!(f&2)){o.loot=false;o.lt=Math.max(o.dead,.001)}
      if(f&4&&o.st!=='hunt')g.sndAt(o.K.snd||'deer',o.p,40);o.st=f&4?'hunt':'idle';if(an!==o.an){o.an=an;if(o.rig&&!o.dead){if(o.K.hum)o.rig.play(FACTS[ak]||'claw');else o.rig.attack();g.sndAt(ak===5?'boss':o.K.snd,o.p,40)}}}
    for(const o of g.beasts)if(!seen.has(o.id)){g.scene.remove(o.g);o.gone=true}}
  /** Tier beim Mitspieler: folgt den Daten des Gastgebers. */
  follow(b,dt){const g=this.g,P=g.pos;if(b.dead)return g.deadBeast(b,dt);const T=b.T;if(!T)return;const d=Math.hypot(P.x-b.p.x,P.z-b.p.z);if(d<105)g.embody(b);b.ma=b.fl&96?T[2]+(b.fl&32?1.6:-1.6):null;const m=b.ma??T[2];T[0]+=Math.sin(m)*T[3]*dt;T[1]+=Math.cos(m)*T[3]*dt;if(Math.hypot(T[0]-b.p.x,T[1]-b.p.z)>8){b.p.x=T[0];b.p.z=T[1];b.p.y=g.ter.h(T[0],T[1])}b.p.x=damp(b.p.x,T[0],9,dt);b.p.z=damp(b.p.z,T[1],9,dt);const dy=angDiff(b.yaw,T[2]);b.yaw+=dy*(1-Math.exp(-9*dt));b.sp=T[3];b.alert=b.fl&16?1:0;if(b.tg===this.id&&b.st==='hunt')g.combat=4;if(b.g)g.poseBeast(b,dt,d,dy,b.fl&8?1:0,b.fl&20?clamp(angDiff(b.yaw,Math.atan2(P.x-b.p.x,P.z-b.p.z)),-1,1):0)}
  // ---- Ereignisse
  who(id){return id===this.id?this.g.look.name:this.av.get(id)?.name||'Jemand'}
  add(id,look,quiet){this.av.get(id)?.remove();const a=new Avatar(this.g,id,look);this.av.set(id,a);if(!quiet)this.g.emit('banner',a.name,'betritt die Welt');this.emit('change')}
  recv(m,id,k){if(this.guest&&!this.live){
      if(m.k==='hi')return this.hello?.(m);if(m.k==='bye'){const c=this.cut;this.cut=null;c?.('bye');return this.leave(true)}
      if(m.k==='w'&&this.buf){if(this.buf.length<4000)this.buf.push(String(m.d));if(m.e){const s=this.buf.join('');this.buf=null;let w;try{w=this.cleanWorld(JSON.parse(s))}catch{this.cut?.('ver');return this.leave(true)}this.world?.(w)}return}
      if(this.q&&this.q.length<20000)this.q.push(m);return}
    if(this.host&&!k.in){if(m.k==='in')this.enterGuest(m,id,k);return}
    try{this[(this.host?'h_':'g_')+m.k]?.(m,id)}catch(e){console.warn('Koop-Nachricht verworfen',e)}}
  /** Mitspieler: Welt ist aufgebaut, ab jetzt Ereignisse anwenden. */
  start(){this.live=true;this.cut=null;const q=this.q;this.q=[];for(const m of q)this.recv(m,0);this.emit('change')}
  enterGuest(m,id,k){const g=this.g,w={...g.saveWorld(),ps:[[0,g.look],...this.mates.map(a=>[a.id,a.look])]},s=JSON.stringify(w);for(let i=0;i<s.length;i+=3000)this.to(id,{k:'w',d:s.slice(i,i+3000),e:i+3000>=s.length?1:0});k.in=true;this.add(id,m.look);this.all({k:'pj',id,look:this.av.get(id).look},id)}
  cleanWorld(w){const o={nn:num(w.nn,0,1e6)|0,day:num(w.day,1,1e6,1)|0,hour:num(w.hour,0,23.99,8),gone:[],frames:[],pieces:[],opened:[],ash:w.ash?1:0,folk:this.cleanFolk(w.folk),ps:[]};for(const x of w.gone||[])if(Array.isArray(x))o.gone.push([num(x[0])|0,num(x[1],0,1e5,900)]);for(const F of w.frames||[])o.frames.push(okFrame(F)?{x:F.x,y:F.y,z:F.z,ry:F.ry}:{x:0,y:-99,z:0,ry:0});for(const p of(w.pieces||[]).slice(0,6000))if(okPiece(p)&&Number.isInteger(p.id))o.pieces.push(p);for(const c of w.opened||[])o.opened.push(String(c));for(const x of(w.ps||[]).slice(0,MAX))if(Array.isArray(x)&&Number.isInteger(x[0]))o.ps.push(x);return o}
  // Welt: Pflanzen und Steine
  nodeHit(n){this.tell({k:'nh',i:n.id})}
  nodeGone(n,t,dir){this.tell({k:'ng',i:n.id,t,d:dir==null?null:r2(dir)})}
  nh(m){const g=this.g,n=g.flora.nodes[m.i];if(!n?.alive)return;const K=NODE[n.kind];n.hp=Math.max(1,n.hp-1);n.shake=1;if(Math.hypot(n.x-g.pos.x,n.z-g.pos.z)<35){g.fx.chips(V(n.x,n.y+(K.tree?1.1:.5),n.z),K.tree?'wood':'stone');g.sndAt(K.tree?'chop':'mine',n,35)}}
  ng(m){const g=this.g,n=g.flora.nodes[m.i];if(!n?.alive)return;g.gone(n,num(m.t,0,5000,900));const K=NODE[n.kind];if(K.tree){g.stat.trees=(g.stat.trees||0)+1;g.fell(n,num(m.d,-10,10));g.emit('quest')}else if(!K.hand){g.fx.burst(V(n.x,n.y+.5,n.z),16,{life:1,sp:3,v:V(0,1.5,0),g:7,s0:.1,s1:.03,c:[.24,.23,.22],jit:.5});g.sndAt('break',n,40)}}
  h_nh(m,id){this.nh(m);this.all(m,id)}g_nh(m){this.nh(m)}
  h_ng(m,id){this.ng(m);this.all(m,id)}g_ng(m){this.ng(m)}
  g_nr(m){const n=this.g.flora.nodes[m.i];if(n){n.alive=true;n.hp=NODE[n.kind].hp||1;this.g.flora.dirty=true}}
  // Tiere
  h_hb(m,id){const g=this.g,b=g.beasts.find(b=>b.id===m.i),a=this.av.get(id);if(!b||b.dead||!a)return;const d=num(m.d,0,420),s=m.s?1:0,x=a.pos.x,z=a.pos.z;g.embody(b);g.hurtFx(b,a.pos,s);this.all({k:'hf',i:b.id,s,x:r2(x),z:r2(z)},id);g.wound(b,d,a.pos,s)}
  g_hf(m){const b=this.g.beasts.find(b=>b.id===m.i);if(b?.g)this.g.hurtFx(b,{x:num(m.x),z:num(m.z)},m.s?1:0)}
  g_kl(m){if(KINDS.includes(m.t))this.g.killed(m.t,{x:num(m.x),z:num(m.z,-1e5,1e5)})}
  g_bi(m){this.g.damage(num(m.d,0,120),{x:num(m.x),z:num(m.z)},num(m.i,1,1e9,1))}
  // Parade: der Angreifer taumelt
  h_py(m){const b=this.g.beasts.find(b=>b.id===m.i);if(b&&!b.dead){this.g.stagger(b,b.K.boss?.9:1.7);this.all({k:'st',i:b.id})}}
  g_st(m){const b=this.g.beasts.find(b=>b.id===m.i);if(b?.g&&!b.dead)this.g.stagger(b,.5)}
  g_mk(m){if(!Array.isArray(m.l)||this.g.marks.length>200)return;const L=m.l.slice(0,60).filter(a=>Array.isArray(a)&&a.length===4).map(a=>[wx(a[0]),num(a[1],-640,640),num(a[2],.3,8,1),num(a[3],.2,6,1)]);this.g.mark(L,/^#[0-9a-f]{6}$/i.test(m.c)?m.c:'#ff6a40',num(m.d,0,120),true)}
  gw(m,id){const a=this.av.get(id);if(a){a.look.gear=cleanGear(m.g);setGear(a.ch,a.look.gear)}}
  h_gw(m,id){this.gw(m,id);this.all({k:'gw',g:cleanGear(m.g),by:id},id)}g_gw(m){this.gw(m,m.by|0)}
  h_lo(m,id){const b=this.g.beasts.find(b=>b.id===m.i);if(!b?.dead||!b.loot)return;b.loot=false;b.lt=b.dead;this.to(id,{k:'lt',t:KINDS.indexOf(b.kind)})}
  g_lt(m){const k=KINDS[m.t];if(k&&kindOf(k))this.g.spoils(k)}
  arrow(o,v,k){this.tell({k:'ar',o:o.toArray().map(r2),v:v.toArray().map(r2),s:r2(k)})}
  ar(m){if(!Array.isArray(m.o)||!Array.isArray(m.v))return;const g=this.g,o=V(...m.o.slice(0,3).map(x=>num(x))),v=V(...m.v.slice(0,3).map(x=>num(x,-60,60)));if(g.arrows.length>60)return;const q=model('arrow1');q.position.copy(o);g.scene.add(q);g.arrows.push({m:q,v,t:0,k:0,ghost:1});g.sndAt('bow',o,30)}
  h_ar(m,id){this.ar(m);this.all(m,id)}g_ar(m){this.ar(m)}
  // Bauen
  build(c){const o={t:c.t};for(const k of['neu','free','x','y','z','ry','f','i','j','l','e','r'])if(c[k]!==undefined)o[k]=c[k];this.to(0,{k:'bp',c:o})}
  h_bp(m,id){const g=this.g,B=g.build,a=this.av.get(id);let c=m.c,ok=a&&c&&Object.hasOwn(PIECES,c.t);if(ok){const d=PIECES[c.t],o={t:c.t};if(d.free){Object.assign(o,{free:1,x:c.x,y:c.y,z:c.z,ry:c.ry})}else if(c.neu&&c.t==='foundation')Object.assign(o,{neu:1,x:c.x,y:c.y,z:c.z,ry:c.ry,i:0,j:0,l:0,e:0,r:0});else Object.assign(o,{f:c.f,i:c.i,j:c.j,l:c.l,e:c.e,r:c.r});
      if(!d.free&&!o.neu){ok=[o.f,o.i,o.j,o.l,o.e,o.r].every(Number.isInteger)&&o.l>=0&&o.l<4&&!!B.frames[o.f]&&B.ok(o);if(ok)Object.assign(o,B.world(o))}ok=ok&&[o.x,o.y,o.z,o.ry].every(Number.isFinite)&&Math.hypot(o.x-a.pos.x,o.z-a.pos.z)<18&&(!o.neu||B.fits(o));if(ok)return g.putPiece(o,id)}
    this.to(id,{k:'bn',t:c?.t})}
  placed(s,neu,by){this.all({k:'bs',s:{...s},F:neu?this.g.build.frames[s.f]:undefined,by})}
  g_bs(m){const g=this.g,s=m.s;if(!okPiece(s)||!Number.isInteger(s.id))return;if(m.F&&okFrame(m.F)&&s.f>=0&&s.f<=g.build.frames.length+50){while(g.build.frames.length<s.f)g.build.frames.push({x:0,y:-99,z:0,ry:0});g.build.frames[s.f]={...m.F}}if(!PIECES[s.t].free&&!g.build.frames[s.f])return;g.putPiece({...s,free:PIECES[s.t].free},m.by)}
  g_bn(m){const g=this.g;if(!Object.hasOwn(PIECES,m.t))return;for(const k in PIECES[m.t].in)g.give(k,PIECES[m.t].in[k],true);g.snd.play('no');g.emit('msg','Hier war schon jemand schneller. Du bekommst das Material zurück.')}
  h_br(m,id){const s=this.g.build.list.find(s=>s.id===m.i),a=this.av.get(id);if(s&&!s.box?.some(Boolean)&&a&&Math.hypot(s.x-a.pos.x,s.z-a.pos.z)<14)this.g.tearDown(s,id)}
  g_bx(m){if(!Array.isArray(m.l))return;const L=m.l.map(i=>this.g.build.list.find(s=>s.id===i)).filter(Boolean);for(const s of L)this.g.build.remove(s);this.g.rubble(L,m.by)}
  door(s){this.tell({k:'dr',i:s.id,o:s.open?1:0})}
  dr(m){const s=this.g.build.list.find(s=>s.id===m.i&&s.t==='door');if(s){s.open=!!m.o;this.g.sndAt('tuer',s,25)}}
  h_dr(m,id){this.dr(m);this.all(m,id)}g_dr(m){this.dr(m)}
  // Gebaute Truhen: hinein, heraus, verschieben, vernichten. Was nicht passt, geht zurück.
  boxOf(m,id){const a=this.av.get(id),s=this.g.build.list.find(s=>s.id===m.i&&s.t==='chest');return a&&s&&Math.hypot(s.x-a.pos.x,s.z-a.pos.z)<8?s:null}
  h_xi(m,id){if(!Object.hasOwn(ITEMS,m.id)||!Number.isInteger(m.n)||m.n<1)return;const s=this.boxOf(m,id),n=Math.min(m.n,stack(m.id)),r=s?stow(s.box,m.id,n,num(m.at,-1,99,-1)|0):n;if(r)this.to(id,{k:'xr',id:m.id,n:r});if(s&&r<n)this.g.boxNew(s)}
  part(m,id){const s=this.boxOf(m,id),q=Number.isInteger(m.j)&&s?.box[m.j];if(!q||q.id!==m.id||!Number.isInteger(m.n)||m.n<1)return 0;const n=Math.min(m.n,q.n);q.n-=n;if(!q.n)s.box[m.j]=null;this.g.boxNew(s);return n}
  h_xo(m,id){const n=this.part(m,id);if(n)this.to(id,{k:'xg',i:m.i,id:m.id,n,at:num(m.at,-1,99,-1)|0})}
  h_xd(m,id){this.part(m,id)}
  h_xm(m,id){const s=this.boxOf(m,id);if(!s||![m.a,m.b].every(x=>Number.isInteger(x)&&x>=0&&x<s.box.length))return;shift(s.box,m.a,m.b);this.g.boxNew(s)}
  g_xb(m){const s=this.g.build.list.find(s=>s.id===m.i&&s.t==='chest');if(s){s.box=cleanBox(m.b);this.g.emit('inv')}}
  g_xr(m){if(!Object.hasOwn(ITEMS,m.id))return;stow(this.g.inv,m.id,num(m.n,1,60,1)|0);this.g.emit('inv');this.g.emit('msg','Die Truhe ist voll.')}
  g_xg(m){if(!Object.hasOwn(ITEMS,m.id))return;const r=stow(this.g.inv,m.id,num(m.n,1,60,1)|0,num(m.at,-1,99,-1)|0);if(r)this.to(0,{k:'xi',i:m.i,id:m.id,n:r,at:-1});this.g.emit('inv')}
  // Gerettete und Felder
  cleanFolk(f){const o={};for(const k in FOLK)if(f&&Object.hasOwn(f,k)&&Number.isInteger(f[k])&&f[k])o[k]=f[k];return o}
  g_fk(m){this.g.folk=this.cleanFolk(m.f);this.g.emit('inv');this.g.emit('quest')}
  g_fr(m){if(Object.hasOwn(FOLK,m.n))this.g.folkSay(m.n)}
  h_fr(m,id){const n=this.g.npcs.find(n=>n.k===m.n),a=this.av.get(id);if(n?.p&&a&&a.pos.distanceTo(n.p)<6)this.g.freed(m.n)}
  field(i){return this.g.build.list.find(s=>s.id===i&&s.t0!==undefined)}
  g_ft(m){const s=this.field(m.i);if(s){s.t0=num(m.t,0,1e8);this.g.fieldT=0}}
  h_fh(m,id){const s=this.field(m.i),a=this.av.get(id);if(s&&a&&Math.hypot(s.x-a.pos.x,s.z-a.pos.z)<6&&this.g.ripe(s)>=1){this.g.reap(s);this.to(id,{k:'fy',t:s.t})}}
  g_fy(m){this.g.cropGive(m.t)}
  // Überfälle und beschädigte Bauten
  g_nt(){this.g.emit('msg','Etwas folgt dir durch die Dunkelheit.')}
  g_rd(m){if([1,2,3].includes(m.s))this.g.raidMsg(m.s,num(m.x),num(m.z))}
  g_ph(m){const s=this.g.build.list.find(s=>s.id===m.i);if(s&&LIFE[s.t]){s.hp=num(m.h,1,LIFE[s.t],LIFE[s.t]);this.g.pieceHurt(s,!m.m)}}
  h_fx(m,id){const s=this.g.build.list.find(s=>s.id===m.i),a=this.av.get(id);if(s&&a&&LIFE[s.t]&&Math.hypot(s.x-a.pos.x,s.z-a.pos.z)<16)this.g.mended(s)}
  // Truhen, Esche, Schlaf
  h_ch(m,id){this.chest(m.i,id)}
  chest(i,by){const c=this.g.places.chests.find(c=>c.id===i);if(!c||c.open)return;this.all({k:'co',i,by});this.g.openChest(c,by===this.id)}
  g_co(m){const c=this.g.places.chests.find(c=>c.id===m.i);if(c&&!c.open)this.g.openChest(c,m.by===this.id)}
  ash(){if(this.guest)this.to(0,{k:'as'});else this.h_as()}
  h_as(){if(this.g.flags.ash)return;this.g.kindle();this.all({k:'as'})}g_as(){if(!this.g.flags.ash)this.g.kindle()}
  sleep(){if(!this.av.size)return this.g.emit('sleep');this.zz=true;this.g.emit('msg','Du legst dich hin. Der Morgen kommt, sobald alle schlafen.')}
  g_mo(){this.zz=false;this.g.emit('sleep')}
  // Mitspieler
  g_pj(m){if(Number.isInteger(m.id)&&m.id!==this.id&&m.id>=0&&m.id<MAX)this.add(m.id,m.look)}
  g_pl(m){this.drop(m.id)}
  g_bye(){this.gone('bye')}
  /** An einen bestimmten Mitspieler, notfalls über den Gastgeber. */
  mail(to,m){if(to===this.id)return;if(this.host)this.to(to,{...m,by:this.id});else this.to(0,{k:'ml',to,m})}
  h_ml(m,id){const x=m.m;if(!x||!['rv','gi'].includes(x.k))return;const q={...x,by:id};if(m.to===0)this['g_'+x.k](q);else if(this.cons.get(m.to)?.in)this.to(m.to,q)}
  g_rv(m){this.g.revived(this.who(m.by))}
  gift(to,id,n){this.mail(to,{k:'gi',id,n})}
  g_gi(m){const g=this.g;if(!Object.hasOwn(ITEMS,m.id))return;const n=num(m.n,1,60,1)|0,got=g.give(m.id,n,false,true);if(m.r){g.emit('msg',this.who(m.by)+' hat keinen Platz mehr.');return}g.emit('msg',`${this.who(m.by)} gibt dir ${got}× ${ITEMS[m.id].n}.`);if(got<n)this.mail(m.by,{k:'gi',id:m.id,n:n-got,r:1})}
  chat(s){s=text(s,140);if(!s||!this.active)return;this.all({k:'c',s,by:this.id});this.emit('chat',this.g.look.name,s)}
  h_c(m,id){const s=text(m.s,140),k=this.cons.get(id),now=performance.now();if(!s||now-(k.ct||-1e9)<300)return;k.ct=now;this.all({k:'c',s,by:id},id);this.emit('chat',this.who(id),s)}
  g_c(m){const s=text(m.s,140);if(s)this.emit('chat',this.who(m.by),s)}
}
