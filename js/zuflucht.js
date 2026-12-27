// Zuflucht: Glut der Kapelle, nächtliche Überfälle, Schaden an Bauten und Ausbessern
import {V,clamp,lerp} from './core.js';
import {ITEMS} from './items.js';
import {LIFE} from './build.js';
const EDGE=['wall','window','door','gable'],TROPHY=['t_gruft','t_moor','t_frost','t_glut'];
/** Fahlasche, die jede Stufe der Glut verlangt. */
export const FEED=[2,4,6,8];
export const Zuflucht={
  // ---- Glut der Kapelle: jede Trophäe macht sie einmal stärker
  get flame(){return TROPHY.filter(k=>this.flags['g_'+k]).length},
  altar(){const n=this.flame;if(n>=4)return{k:'hint',l:'Die Glut brennt so hell wie nie'};const t=TROPHY.find(k=>!this.flags['g_'+k]&&this.count(k)),c=FEED[n];
    return t&&this.have('essenz')>=c?{k:'opfer',o:t,l:`${ITEMS[t].n} in die Glut legen`,h:1.5}:{k:'hint',l:`Glut, Stufe ${n}`,s:t?`Braucht ${c} Fahlasche`:`Braucht die Trophäe eines Bosses und ${c} Fahlasche`}},
  feed(t){const c=FEED[this.flame];if(this.flags['g_'+t]||!this.count(t)||this.have('essenz')<c)return;this.take(t,1);this.spend('essenz',c);this.flags['g_'+t]=1;this.dress(true);this.hp=this.maxHp;this.glow();this.temperAll();this.snd.play('ember');this.snd.play('stufe');this.shake=.5;const E=this.places.ember;for(let i=0;i<60;i++)this.fx.spawn(V(E.x,E.y,E.z),{life:2,v:V(0,1.5,0),sp:3,s0:.06,s1:.01,c:[4,1.3,.3]});
    this.emit('banner','Die Glut lodert auf','Du hältst länger im Fahl durch und hast 10 Leben mehr');this.emit('quest')},
  /** Größe und Licht des Glutsteins zeigen seine Stufe. */
  glow(){const E=this.places.ember,n=this.flame;E.m.scale.setScalar(1+n*.22);this.fx.drop('ember');this.fx.light(V(E.x,E.y,E.z),10+n*4,0xff5a28,'ember')},
  /** Nach der Toten Esche zieht sich der Fahl tagsüber zurück und steigt mit der Nacht wieder. */
  tide(){if(!this.flags.ash)return;const n=this.atmo.nightF||0;this.fahlLevel=lerp(6.2,9.6,n);if(n>.55&&!this.tideN){this.tideN=true;if(!this.zone&&this.t>5)this.emit('msg','Mit der Nacht steigt der Fahl aus dem Tal.')}else if(n<.2)this.tideN=false},
  /** Ein Lagerfeuer hält den Fahl fern, sobald die Esche brennt. So bleiben alte Häuser im Tal bewohnbar. */
  get hearth(){return !!this.flags.ash&&this.build.list.some(s=>s.t==='fire'&&Math.hypot(s.x-this.pos.x,s.z-this.pos.z)<7)},
  // ---- Überfälle: nur wer ein Lager und Wände hat, wird gefunden
  home(){for(const s of this.build.list)if(s.t==='bed'&&this.players().some(p=>!p.dead&&Math.hypot(p.pos.x-s.x,p.pos.z-s.z)<45)&&this.build.list.filter(q=>EDGE.includes(q.t)&&Math.hypot(q.x-s.x,q.z-s.z)<14).length>=4)return s;return null},
  get nightId(){const h=this.atmo.hour;return this.atmo.day-(h<12?1:0)},
  /** Einmal je Nacht entscheidet sich, ob jemand kommt. */
  raidDue(force){if(this.net?.guest||this.raid)return false;const n=this.nightId,w=this.wd;if(!force&&w.n===n)return false;w.n=n;if(!force&&(this.quest<8||n-(w.last??-9)<2||Math.random()>.5))return false;const b=this.home();if(!b)return false;w.last=n;this.raid={t:0,x:b.x,y:b.y,z:b.z,on:false,a:this.raidWay(b)};this.raidSay(1);return true},
  raidSay(s){const r=this.raid,x=r?Math.round(r.x+Math.cos(r.a)*28):0,z=r?Math.round(r.z+Math.sin(r.a)*28):0;if(this.net?.host)this.net.all({k:'rd',s,x,z});this.raidMsg(s,x,z)},
  /** Richtung, aus der Angreifer das Haus zu Fuß erreichen. */
  raidWay(b){let best=0,m=-1;for(let i=0;i<12;i++){const a=Math.random()*6.283;let n=0;for(const q of[-.4,0,.4])for(const d of[24,29])if(this.raidSpot(b.x+Math.cos(a+q)*d,b.z+Math.sin(a+q)*d))n++;if(n>m){m=n;best=a}}return best},
  raidSpot(x,z){const T=this.ter;return!T.inLake(x,z)&&T.slope(x,z)<=.3&&Math.abs(x)<610&&Math.abs(z)<610&&!this.sol.push(V(x,0,z),.5,T.h(x,z))},
  raidMsg(s,x,z){this.raidAt=s===1?{x,z}:null;if(s===1){this.emit('banner','Etwas nähert sich','Der Kompass zeigt, woher der Angriff kommt');this.snd.play('boss',{vol:.6});if(this.net)this.net.zz=false}else if(s===2){this.stat.raids=(this.stat.raids||0)+1;this.give('essenz',2);this.addXp(40);this.snd.play('stufe');this.emit('banner','Dein Zuhause steht','Die Angreifer sind besiegt');this.emit('quest')}else this.emit('msg','Die Angreifer ziehen sich zurück.')},
  raidSpawn(){const r=this.raid,q=this.quest,L=q<14?['husk']:q<18?['husk','moorleiche']:q<21?['moorleiche','frostw']:['frostw','glutg'],n=clamp(3+Math.floor(q/6)+(this.players().length-1)*2,3,9),a0=r.a;let c=0;
    for(let i=0;i<400&&c<n;i++){const a=a0+(Math.random()-.5)*(1.2+i*.02),d=24+Math.random()*9,x=r.x+Math.cos(a)*d,z=r.z+Math.sin(a)*d;if(!this.raidSpot(x,z))continue;const b=this.spawnBeast(L[c%L.length],x,z);b.raid=b.add=1;b.st='hunt';b.t=1e9;b.cd=1;this.fx.burst(V(x,b.p.y+.6,z),14,{life:1.2,sp:2,v:V(0,1.2,0),s0:.2,s1:.8,a:.4,drag:1,c:[.35,.8,.72],jit:.6});c++}r.on=true;r.n=c},
  raidTick(dt){const h=this.atmo.hour,r=this.raid;if(!r){if((h>21.5||h<3.5)&&this.wd.n!==this.nightId)this.raidDue();return}r.t+=dt;if(!r.on){if(r.t>16)this.raidSpawn();return}
    const L=this.beasts.filter(b=>b.raid&&!b.dead),out=()=>{for(const b of L){b.loot=false;b.dead=.001;b.fall=1}this.raid=null};if(!L.length){this.raid=null;this.raidSay(2)}else if(h>6.2&&h<20||r.t>420||!this.players().some(p=>Math.hypot(p.pos.x-r.x,p.pos.z-r.z)<95)){out();this.raidSay(3)}},
  /** Angreifer am Haus: Wer zu sehen ist, wird bekämpft, sonst trifft es die nächste Wand. */
  siege(b,dt,P,d,to,reach,Z){const K=b.K,y=b.p.y+1.1;if(!Z.dead&&d<13&&Math.abs(P.y-b.p.y)<2.4&&this.sol.ray(V(b.p.x,y,b.p.z),V(Math.sin(to),0,Math.cos(to)),d,false)>d-.35){if(Z===this)this.combat=4;b.pz=null;return this.fight(b,dt,P,d,to,reach,Z)}
    b.pt=(b.pt||0)-dt;let q=b.pz;if(!q||b.pt<0||!this.build.list.includes(q)){b.pt=4;let m=30;q=null;for(const s of this.build.list){if(!LIFE[s.t])continue;const e=this.gap(s,b.p);if(e<m){m=e;q=s}}b.pz=q}
    if(!q)return Z.dead?[0,b.yaw,null]:[K.speed*.8,to,null];const tp=Math.atan2(q.x-b.p.x,q.z-b.p.z);if(this.gap(q,b.p)<K.r+.8){if(b.cd<0){b.cd=1.9+Math.random()*.8;const A=b.at={t:0,wall:tp};this.strikeAs(b,K.acts[0],()=>{A.done=1;if(this.build.list.includes(q))this.hurtPiece(q,K.dmg)})}return[0,tp,null]}return[K.speed*.8,tp,null]},
  /** Abstand eines Punktes zur Grundlinie eines Bauteils. */
  gap(s,p){const c=Math.cos(s.ry),n=Math.sin(s.ry),x=p.x-s.x,z=p.z-s.z;return Math.hypot(Math.max(0,Math.abs(x*c-z*n)-1.2),x*n+z*c,Math.max(0,Math.abs(s.y-p.y)-1.6)*2)},
  // ---- Schaden an Bauten
  hurtPiece(s,n){s.hp=(s.hp??LIFE[s.t])-n;if(s.hp<=0){if(s.t!=='spikes'&&this.pos.distanceTo(V(s.x,s.y,s.z))<40)this.emit('msg',`Ein Bauteil ist zerbrochen: ${this.pieceName(s)}.`);return this.tearDown(s,-1)}if(this.net?.host)this.net.all({k:'ph',i:s.id,h:Math.round(s.hp)});this.pieceHurt(s,1)},
  pieceHurt(s,fx){const k=1-(s.hp??LIFE[s.t])/LIFE[s.t];s.m.rotation.z=k*.075*(s.id%2?1:-1);if(fx){for(let i=0;i<2;i++)this.fx.chips(V(s.x,s.y+.8+i*.5,s.z),'wood');this.sndAt('chop',s,40);this.shake=Math.max(this.shake,.15*clamp(1-this.pos.distanceTo(s.m.position)/14))}},
  /** Beschädigtes Teil in Griffweite. */
  broken(fr,ahead){const f=this.cy+Math.PI;let b=null,m=ahead?2.6:1.9;for(const s of this.build.list)if(s.hp<LIFE[s.t]){const e=this.gap(s,this.pos);if(e<m&&(ahead?[.6,1.2,1.8,2.4].some(d=>this.gap(s,{x:this.pos.x+Math.sin(f)*d,y:this.pos.y,z:this.pos.z+Math.cos(f)*d})<.35):e<.6||fr(s.x,s.z)<1.2)){m=e;b=s}}return b},
  mend(s){if(this.away){if(this.have('wood')){this.spend('wood',1);this.away.to(0,{k:'fx',i:s.id})}return}if(this.have('wood')){this.spend('wood',1);this.mended(s)}},
  mended(s){s.hp=LIFE[s.t];this.pieceHurt(s);this.sndAt('build',s,40);if(this.net?.host)this.net.all({k:'ph',i:s.id,h:s.hp,m:1})},
  /** Dornenwälle verletzen, was sich hineindrängt, und nutzen sich dabei ab. */
  spikes(dt){for(const s of this.build.list)if(s.t==='spikes')for(const b of this.beasts){if(b.dead||Math.abs(b.p.x-s.x)>3||Math.abs(b.p.z-s.z)>3)continue;b.sk=(b.sk||0)-dt;if(b.sk>0||this.gap(s,b.p)>b.K.r+.55)continue;b.sk=.9;b.slow=1;this.embody(b);const at=V(s.x,s.y,s.z);this.hurtFx(b,at,0);if(this.net?.host)this.net.all({k:'hf',i:b.id,s:0,x:s.x,z:s.z});this.wound(b,14,at,0);this.hurtPiece(s,5);if(s.hp<=0)break}}
};
