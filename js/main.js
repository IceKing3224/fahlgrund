// Start, Bildschleife, Eingabe, Spielstand
import * as THREE from 'three';
import {loadTextures,V,clamp,damp,lerp} from './core.js';
import {Atmosphere,A} from './atmo.js';
import {Post} from './post.js';
import {Terrain,Grass} from './terrain.js';
import {Flora} from './flora.js';
import {FX} from './fx.js';
import {Sound} from './audio.js';
import {Solids,Builder,buildPlaces,pieceModel,PIECES} from './build.js';
import {renderIcons,RECIPES} from './items.js';
import {Game} from './game.js';
import {Zones} from './zones.js';
import {Net,codeOf} from './net.js';
import {UI} from './ui.js';
import {buildHumanoid,DEFAULT_LOOK} from './humanoid.js';
const $=q=>document.querySelector(q),KEY='fahlgrund.save.v1',GAST='fahlgrund.gast.v1.',SET='fahlgrund.settings.v1';
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const coarse=matchMedia('(pointer:coarse)').matches;
const settings={q:coarse?'low':'mid',auto:true,vol:.7,mus:.7,sens:1,fov:62,...store.get(SET)};
const prog=(f,t)=>{$('#loadbar').style.width=f*100+'%';if(t)$('#loadtxt').textContent=t};const pause=()=>new Promise(r=>setTimeout(r,20));
async function boot(){
  const cv=$('#view');let r;try{r=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'})}catch(e){$('#loadtxt').textContent='Dein Browser stellt kein WebGL 2 bereit. Bitte aktiviere die Hardwarebeschleunigung oder nutze einen aktuellen Browser.';return}
  r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.info.autoReset=false;
  prog(.05,'Moos, Rinde und Stein …');await loadTextures(f=>prog(.05+f*.35));await pause();
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(settings.fov,1,.1,2200),atmo=new Atmosphere(scene),post=new Post(r);
  prog(.45,'Berge heben sich …');await pause();const ter=new Terrain();scene.add(ter.group);prog(.58,'Wälder wachsen …');await pause();
  const fg=new THREE.Group();scene.add(fg);const flora=new Flora(ter,fg,{near:46,far:330});const sol=new Solids(ter,flora),build=new Builder(scene,ter,sol);prog(.68,'Mauern zerfallen …');await pause();const places=buildPlaces(scene,ter,sol);
  let grass=null;const fx=new FX(scene),zones=new Zones(ter,scene,sol,flora,places,fx),snd=new Sound();prog(.8,'Werkzeuge werden geschmiedet …');await pause();renderIcons(r,Object.fromEntries(Object.keys(PIECES).map(k=>['p_'+k,()=>pieceModel(k)])));
  atmo.landAt=(x,z)=>x>700?null:[ter.land(x,z,0),ter.land(x,z,1),ter.land(x,z,2)];const g=new Game({scene,atmo,post,ter,flora,sol,build,places,fx,snd,zones});const net=new Net(g);prog(.9,'Etwas rührt sich im Nebel …');await pause();
  let look={...DEFAULT_LOOK,...(store.get(KEY)?.look||{})};g.setLook(look);
  // scale: innere Auflösung im Verhältnis zum Bildschirm, wird bei 'auto' laufend an die Leistung angepasst
  const Q={low:{scale:.7,ao:false,rays:false,sh:1024,fsh:1024,shr:26,grass:12000,gr:28,near:28,far:220,pr:1},mid:{scale:.75,ao:true,rays:true,steps:12,sh:2048,fsh:2048,shr:32,grass:42000,gr:44,near:40,far:330,pr:1.5},high:{scale:.9,ao:true,rays:true,steps:20,sh:4096,fsh:4096,shr:40,grass:90000,gr:58,near:60,far:460,pr:2}};let curQ=null;
  /** Hält die Bildrate, indem nur die innere Auflösung wandert. Der Median übergeht einzelne Ruckler, etwa beim Laden. */
  const dyn={s:0,top:1,t:[],skip:240};function adapt(raw){if(dyn.skip-->0)return;dyn.t.push(raw);if(dyn.t.length<90)return;const L=dyn.t.sort((a,b)=>a-b),fps=1/L[45];dyn.t=[];const s=post.q.scale;let n=s;
    if(fps<54){n=Math.max(.5,s-(fps<40?.2:.1));dyn.top=Math.min(dyn.top,s);dyn.back=20}else if(fps>58&&s<Math.min(1,dyn.top-.09))n=s+.1;else if(--dyn.back<0){dyn.top=1.1;dyn.back=20}
    n=Math.round(n*20)/20;if(n!==s){dyn.s=n;post.scale(n);dyn.skip=40}}
  function resize(){const q=Q[settings.q],w=innerWidth,h=innerHeight,p=Math.min(devicePixelRatio||1,q.pr);r.setPixelRatio(p);r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();Object.assign(post.q,{ao:q.ao,rays:q.rays,steps:q.steps||12,scale:dyn.s||q.scale});post.resize(w*p|0,h*p|0)}
  function apply(){const q=Q[settings.q];g.sens=settings.sens;g.baseFov=settings.fov;snd.setVol(settings.vol,settings.mus);if(curQ!==settings.q){curQ=settings.q;dyn.s=0;dyn.top=1;if(grass){scene.remove(grass.mesh);grass.mesh.geometry.dispose()}grass=new Grass(ter,q.grass,q.gr);scene.add(grass.mesh);for(const k in flora.types){const t=flora.types[k];t.n0??=t.near;t.f0??=t.far;t.near=t.f0?q.near:t.n0*Math.min(1,q.near/44);t.far=t.f0?Math.min(t.f0,k[0]==='r'?q.far*.7:q.far):0}flora.dirty=true;const s=atmo.sun.shadow;s.map?.dispose();s.map=null;s.mapSize.set(q.sh,q.sh);atmo.setShadowRange(q.shr);{const f=atmo.far.shadow;f.map?.dispose();f.map=null;f.mapSize.set(q.fsh,q.fsh);f.needsUpdate=true}resize()}store.set(SET,settings)}
  // ---- Spielstand: Browser, zusätzlich Konto-Speicher, falls verfügbar
  let guestWorld=false,want=null; // guestWorld: die geladene Welt gehört einem Gastgeber und darf den eigenen Spielstand nie überschreiben
  let cloud=null,saveObj=store.get(KEY);
  const save=()=>{if(!g.pos||!['play','ui','pause'].includes(g.state)||g.dead)return;if(net.guest){if(net.live)store.set(GAST+net.wid,g.saveChar());return}if(guestWorld)return;saveObj=g.save();store.set(KEY,saveObj);cloud?.set({json:JSON.stringify(saveObj),time:saveObj.time}).catch(()=>{})};
  (async()=>{try{const u=await window.claude?.use?.('user'),d=await window.claude?.use?.('db');if(!u||!d)return;const id=await u.id();if(!id)return;const doc=d.doc('data/users/'+id+'/saves/main');const s=await doc.get();if(s.exists){const c=JSON.parse(s.data().json);if(!saveObj||c.time>saveObj.time){saveObj=c;if(g.state==='menu')ui.show('menu'),$('#mc').classList.remove('hide')}}cloud=doc}catch(e){console.warn('Kontospeicher nicht verfügbar')}})();
  const lock=()=>{if(ui.touch)return;try{const p=cv.requestPointerLock?.();p?.catch?.(()=>{})}catch{}};const unlock=()=>{if(document.pointerLockElement)document.exitPointerLock()};
  let ea=0,ez=1,eyaw=.35,edit={d:3.4,y:1.0,x:.55},eb=0;
  const inside=()=>!!window.claude?.use,playing=()=>['play','ui','pause'].includes(g.state);
  const api={settings,apply,save,unlock,cam,
    // ---- Koop
    get online(){return!inside()&&'RTCPeerConnection'in window},hasSave:()=>!!saveObj,link:()=>location.href.replace(/#.*$/,'')+'#'+net.code,
    async host(){if(!playing()){want='host';ui.show('coop',false);return saveObj?api.cont():api.editor()}ui.koop('Deine Welt wird geöffnet …',true);try{await net.open(g.code);g.code=net.code;save();ui.koop('')}catch(e){ui.koop(e||'')}},
    unhost(){if(net.guest){ui.show('coop',false);ui.show('pause',false);save();net.leave(true);api.title();return}net.leave(true);ui.koop('Die Welt ist wieder nur für dich offen.')},
    async join(c){const code=codeOf(c);if(!code)return ui.koop('Der Code hat fünf Zeichen.');save();if(playing()){ui.show('pause',false);api.title();ui.openCoop('',code)}ui.koop('Verbinde …',true);try{const h=await net.join(code);net.wid=h.wid;const old=h.wid&&store.get(GAST+h.wid);ui.koop('');ui.show('coop',false);if(old?.look){look={...DEFAULT_LOOK,...old.look};api.enter(old)}else{want='join';api.editor();$('#ego').textContent='Beitreten'}}catch(e){ui.koop(e||'')}},
    async enter(old){snd.start();ui.fade.style.opacity=1;let w;try{w=await net.enter(look)}catch(e){ui.fade.style.opacity=0;api.title();ui.openCoop(e,net.code);return}
      const s=old?{...old}:{neu:1,look};Object.assign(s,{day:w.day,hour:w.hour,gone:w.gone,nn:w.nn,v:2,frames:w.frames,pieces:w.pieces,opened:w.opened,folk:w.folk,flags:{...(old?.flags||{})},wid:net.wid});delete s.flags.ash;if(w.ash)s.flags.ash=1;guestWorld=true;ui.show('edit',false);g.setLook(look);g.start(s);for(const[id,l]of w.ps)net.g_pj({id,look:l});net.start();api.go();ui.say('Gemeinsame Welt','Die Glut brennt für euch alle.')},
    revived(){if(g.state==='pause')return;g.state='play';lock()},
    title(){want=null;net.leave(true);$('#ego').textContent='Erwachen';for(const b of g.beasts)scene.remove(b.g);g.beasts=[];g.state='menu';g.zone=null;atmo.zone=null;zones.show(null);post.cold=post.heat=0;unlock();build.sel=null;ui.pieceBar();build.ghost(null);for(const k of['hud','edit','dead','pause'])ui.show(k,false);ui.show('menu');$('#mc small').textContent=saveObj?`${saveObj.look?.name||''}, Tag ${saveObj.day||1}`:'';ui.tc?.classList.add('hide');$('#mc').classList.toggle('hide',!saveObj);g.ch.visible=false},
    editor(){g.state='editor';ui.show('menu',false);ui.show('edit');g.ch.visible=true;ui.openEdit(look);snd.start();g.equipModel(null)},
    look(l,full,live){look=l;eb=full?2:Math.max(eb,1);api.live=live},
    editView(t){edit=t==='face'||t==='hair'?{d:1.05,y:1.66,x:.16}:{d:3.5,y:.98,x:.55}},
    begin(l){look={...l};if(want==='join'){want=null;if(!net.role)return api.title(),ui.openCoop('Die Verbindung zum Gastgeber ist abgerissen.',net.code);lock();return api.enter()}guestWorld=false;ui.show('edit',false);snd.start();ui.fade.style.opacity=1;setTimeout(()=>{g.setLook(look);g.start();api.go();ui.say('Erwachen','Die Kapelle ist kalt. Sammle, was du findest.')},700);lock()},
    cont(){if(!saveObj)return;guestWorld=false;snd.start();lock();ui.fade.style.opacity=1;setTimeout(()=>{look={...DEFAULT_LOOK,...saveObj.look};g.setLook(look);g.start(saveObj);api.go()},500)},
    go(){g.state='play';g.sy=null;g.ch.visible=true;ui.show('menu',false);ui.show('hud');ui.tc?.classList.remove('hide');ui.hot();ui.quest();ui.fade.style.opacity=0;save();if(want==='host'){want=null;api.panel('coop');api.host()}},
    resume(){if(g.state==='ui'||g.state==='pause'){g.state='play';ui.pick=null;lock()}},
    /** Vom Handwerk direkt zum Aufstellen im Baumodus. */
    place(t){ui.close();if(g.zone)return g.emit('msg','Hier unten kannst du nicht bauen.');build.sel=api.lastP=t;ui.pieceBar()},
    panel(k,box=null){if(g.dead||!['play','ui'].includes(g.state))return;if(k==='pause'){api.pauseGame();return}const o=ui.openWin;if(o===k){if(k==='coop')return;ui.close();return}if(o)ui.show(o,false);snd.play('auf');g.state='ui';g.mouse.l=g.mouse.r=false;unlock();ui.show(k);if(k==='coop')ui.openCoop();if(k==='inv'){ui.setBox(box);ui.desc(-1)}else if(k==='map')ui.drawMap()},
    pauseGame(){if(g.state!=='play'&&g.state!=='ui')return;for(const k of['coop','inv','map','help'])ui.show(k,false);g.state='pause';g.keys={};g.mouse.l=g.mouse.r=false;unlock();$('#pr').textContent='Weiterspielen';$('#pause h2').textContent=net.active?'Menü':'Pause';ui.pause.classList.remove('solo');for(const k of['ps','pt','pk','ph'])$('#'+k).classList.remove('hide');ui.show('pause');save()},
    toggleBuild(){if(!g.playing)return;if(g.zone&&!build.sel){g.emit('msg','Hier unten kannst du nicht bauen.');return}build.sel=build.sel?null:(api.lastP||'foundation');if(build.sel)g.mouse.l=false;ui.pieceBar();snd.play('ui')},
    respawn(){g.respawnMe();g.state='play';lock()}};
  net.on('gone',t=>{const c=net.code;if(playing()&&guestWorld&&g.pos&&!g.dead)store.set(GAST+net.wid,g.saveChar());api.title();ui.openCoop(t,c)});
  const ui=new UI(g,api);apply();
  // ---- Eingabe
  const keys=g.keys;addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.target.type==='text'){if(e.code!=='Escape')return;e.target.blur()}const k=e.code;if(['Tab','Space','AltLeft','ArrowUp','ArrowDown'].includes(k)&&g.state!=='menu'&&g.state!=='editor')e.preventDefault();if(e.ctrlKey&&['KeyS','KeyD','KeyE','KeyB','KeyF'].includes(k)&&g.state==='play')e.preventDefault();if(e.repeat)return;
    if(k==='Escape'){if(ui.cancel())return;if(ui.openWin==='coop')ui.show('coop',false),g.state==='ui'&&api.resume();else if(ui.openWin&&ui.openWin!=='pause')ui.close();else if(ui.openWin==='pause'){ui.show('pause',false);api.resume()}else if(build.sel)api.toggleBuild();else api.pauseGame();return}
    if(g.state!=='play'&&g.state!=='ui')return;if(k==='Tab'||k==='KeyI')return api.panel('inv');if(k==='KeyM')return api.panel('map');if(k==='KeyK'){ui.rt='f';return api.panel('inv')}if(g.state==='ui')return;if((k==='Enter'||k==='NumpadEnter')&&net.active){e.preventDefault();return ui.talk(true)}g.keys[k]=true;
    if(k==='KeyB')api.toggleBuild();if(k==='KeyQ'||k==='AltLeft')g.wantRoll=true;if(k==='KeyP')api.pauseGame();if(build.sel){if(k==='KeyR')build.rot++;if(k==='KeyX'){build.sel=build.sel==='remove'?(api.lastP||'foundation'):'remove';ui.pieceBar()}}const n=/^Digit([1-8])$/.exec(k);if(n){if(build.sel){build.sel=Object.keys(PIECES)[n[1]-1];api.lastP=build.sel;ui.pieceBar()}else g.select(n[1]-1)}});
  addEventListener('keyup',e=>{g.keys[e.code]=false});addEventListener('blur',()=>{for(const k in g.keys)g.keys[k]=false;g.mouse.l=g.mouse.r=false});addEventListener('contextmenu',e=>e.preventDefault());
  let drag=null,lk=false;const looks=(dx,dy,k)=>{const f=k*g.sens*(g.rig?.bow>.4?.6:1);g.cy-=dx*f;g.cp=clamp(g.cp-dy*f,-1.25,1.05)};
  cv.addEventListener('pointerdown',e=>{if(g.state==='editor'){drag={x:e.clientX,y:e.clientY,id:e.pointerId};return}if(g.state!=='play'||g.dead)return;if(e.pointerType==='touch'){drag={x:e.clientX,y:e.clientY,id:e.pointerId};return}if(!document.pointerLockElement){lock();drag={x:e.clientX,y:e.clientY,id:e.pointerId}}if(e.button===0){if(build.sel)g.placePiece();else g.mouse.l=true}if(e.button===2)g.mouse.r=true});
  addEventListener('pointerup',e=>{if(e.button===0)g.mouse.l=false;if(e.button===2)g.mouse.r=false;if(drag?.id===e.pointerId)drag=null});
  addEventListener('pointermove',e=>{if(document.pointerLockElement&&g.state==='play'){if(Math.abs(e.movementX)<400&&Math.abs(e.movementY)<400)looks(e.movementX,e.movementY,.0021);return}if(g.state==='play'&&e.pointerType==='mouse'&&!document.pointerLockElement&&e.target===cv){if(lk&&!drag)looks(e.movementX,e.movementY,.003);}if(drag&&drag.id===e.pointerId){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(g.state==='editor')eyaw+=dx*.009;else if(g.state==='play')looks(dx,dy,.0052)}});
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&g.state==='play'&&!g.dead&&api.was)api.pauseGame();api.was=!!document.pointerLockElement});let lt=0;document.addEventListener('pointerlockerror',()=>{lk=true;clearTimeout(lt);lt=setTimeout(()=>{if(g.state==='play'&&!g.dead&&!document.pointerLockElement)lock()},1350)}); // Kurz nach Esc sperrt der Browser die Maus noch nicht wieder, daher ein zweiter Versuch
  // Ohne Mausbindung folgt die Sicht der Mausbewegung
  addEventListener('wheel',e=>{const d=Math.sign(e.deltaY);if(g.state==='editor'&&e.target===cv)ez=clamp(ez*(1+d*.08),.6,1.5);if(g.state!=='play')return;if(build.sel){const K=Object.keys(PIECES);build.sel=K[(K.indexOf(build.sel)+d+K.length)%K.length];api.lastP=build.sel;ui.pieceBar();snd.play('ui')}else if(e.shiftKey)g.zoom=clamp((g.zoom||4.1)+d*.4,2.2,6.5);else{g.slot=(g.slot+d+8)%8;g.emit('inv')}},{passive:true});
  addEventListener('resize',resize);addEventListener('pagehide',()=>{save();net.leave(true)});document.addEventListener('visibilitychange',()=>{if(document.hidden){save();if(g.state==='play')api.pauseGame()}});setInterval(()=>{if(g.state==='play')save()},45000);window.claude?.hot?.snapshot?.(()=>{save();return{}});
  // Im Hintergrund hält der Browser die Bildschleife an. Damit die gemeinsame Welt weiterläuft, gibt dann ein Worker den Takt.
  try{const wk=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'],{type:'text/javascript'})));let lt=0;wk.onmessage=()=>{const n=performance.now(),d=Math.min(.2,(n-lt)/1000);lt=n;if(!document.hidden||!net.active||window.__stop)return;for(let r=d;r>.001;r-=.05)g.update(Math.min(.05,r));if(net.host){atmo.hour+=d/50;if(atmo.hour>=24){atmo.hour-=24;atmo.day++}}last=n}}catch{}
  // ---- Szenen für Titel und Editor
  const stage=places.spawn.clone();const fill=fx.light(V(stage.x-1.6,stage.y+2.1,stage.z+2.6),15,0xffdcc0,'stage'),rim=fx.light(V(stage.x+1.8,stage.y+2.4,stage.z-2),8,0x9cc8d4,'stage');fill.on=rim.on=false;
  function scenes(dt,t){fill.on=rim.on=g.state==='editor';places.ember.m.visible=g.state!=='editor';for(const s of fx.src)if(s.owner==='ember')s.on=g.state!=='editor';if(g.state==='menu'){atmo.hour=19.15;atmo.rainTarget=0;const a=Math.sin(t*.035)*.16;cam.fov=48;cam.position.set(-18,ter.h(-18,-88)+7.5,-88);cam.rotation.order='YXZ';cam.rotation.set(.055+Math.sin(t*.05)*.01,-.62+a,0)}
    else if(g.state==='editor'){atmo.hour=damp(atmo.hour,18.4,3,dt);if(eb){const full=eb===2;api.et=(api.et||0)-dt;if(api.et<=0||!full){const f=!full;if(f)buildHumanoid(look,{onlyHead:g.ch,detail:api.live?.6:1});else{const l=g.ch;g.setLook(look);l.traverse(o=>{if(o.isSkinnedMesh)o.geometry.dispose()})}eb=0;api.et=full?.25:0;if(api.live&&f){api.live=false}}}
      g.ch.position.copy(stage);g.ch.rotation.set(0,eyaw,0);g.rig.update(dt,{speed:0,grounded:true,look:clamp(-eyaw,-.8,.8)*.5});const e=edit;api.ed=damp(api.ed||e.d,e.d,5,dt);api.ey=damp(api.ey||e.y,e.y,5,dt);api.ex=damp(api.ex??e.x,e.x,5,dt);const por=cam.aspect<.9,D=api.ed*ez*(por?1.45:1);cam.fov=34;cam.rotation.order='YXZ';cam.rotation.set(-.03,0,0);cam.position.set(stage.x-(por?0:api.ex*ez),stage.y+api.ey*look.height+.03*D-(por?.30*D*.55:0),stage.z+D)}
    cam.updateProjectionMatrix();cam.updateMatrixWorld()}
  const fz={n:0,t:0};cv.addEventListener('webglcontextlost',()=>{save();ui.say('Die Grafik wurde unterbrochen','Lade die Seite neu, falls das Bild stehen bleibt.')});
  let last=performance.now(),tt=0;
  function frame(now,fixed){const raw=(now-last)/1000;last=now;const dt=fixed||Math.min(.1,Math.max(.001,raw));tt+=dt;const co=net.active&&g.state==='pause',sim=g.state==='play'||g.state==='ui'||co;
    if(g.state!=='pause'||co){g.update(dt);if(sim||g.dead){fill.on=rim.on=false;places.ember.m.visible=true;for(const s of fx.src)if(s.owner==='ember')s.on=true;g.camera(dt,cam)}else scenes(dt,tt)}
    const f=sim||g.state==='pause'?V(g.pos.x,g.pos.y+1,g.pos.z).addScaledVector(V(-Math.sin(g.cy),0,-Math.cos(g.cy)),atmo.range*.45):g.state==='editor'?stage.clone():V(0,0,-1).applyQuaternion(cam.quaternion).multiplyScalar(26).add(cam.position);
    const inn=g.zone?0:clamp((A[15]+1-cam.position.y)/3)*(ter.inLake(cam.position.x,cam.position.z)?0:1);atmo.inFahl=damp(atmo.inFahl,inn,1.5,dt);post.fahl=atmo.inFahl;post.low=damp(post.low,g.dead?1:sim&&g.hp<25?.5:0,2,dt);
    if(g.state!=='pause'||co){atmo.update(dt,f,cam,sim);ter.updateWater(atmo,dt,post.last);fx.update(dt,cam,post.main.height)}
    places.ember.m.rotation.y=tt*.5;places.ember.m.position.y=places.ember.y+Math.sin(tt*1.3)*.06;if(grass)grass.mesh.visible=!g.zone;flora.update(sim?g.pos:cam.position);grass.u.pl.value.copy(sim||g.state==='editor'?g.ch.position:cam.position);
    let fire=0;for(const s of fx.src)if(s.f&&s.on&&s.dd<12)fire=Math.max(fire,1-s.dd/12);const lk=ter.lakeDist?.(cam.position.x,cam.position.z)??99;snd.tick(dt,{wind:A[20],high:clamp((cam.position.y-30)/30),rain:atmo.rain,fire,water:clamp(1-lk/26),danger:g.combat>0&&sim&&!g.dead,fahl:atmo.inFahl>.5,night:atmo.nightF>.7,menu:!sim&&g.state!=='pause',bio:g.bio||'wald',cave:!!g.zone,boss:!!g.bossOn,lava:g.lavaNear||0,cam:{x:cam.position.x,z:cam.position.z,yaw:cam.rotation.y}});
    r.info.reset();post.render(scene,cam,atmo,dt,sim||g.state==='editor'?g.ch.position:null);if(sim)ui.tick();
    if(settings.fps&&raw<.5){fz.n++;fz.t+=raw;if(fz.t>.5){$('#fps').textContent=`${Math.round(fz.n/fz.t)} Bilder/s, Auflösung ${Math.round(post.q.scale*r.getPixelRatio()/(devicePixelRatio||1)*100)} %`;fz.n=fz.t=0}}
    if(!fixed&&settings.auto&&sim&&raw<.5)adapt(raw)}
  addEventListener('pointerdown',()=>snd.start(),{once:true});addEventListener('keydown',()=>snd.start(),{once:true});
  api.title();const loop=t=>{if(!window.__stop)frame(t);requestAnimationFrame(loop)};window.__t={rec:RECIPES,net,g,api,ui,frame,atmo,cam,r,post,settings,ter,fx,build,flora,places,zones};
  prog(.96,'Licht fällt ins Tal …');await pause();try{await r.compileAsync(scene,cam)}catch{}prog(1,'');requestAnimationFrame(loop);await pause();const ld=$('#load');if(ld){ld.style.opacity=0;setTimeout(()=>ld.remove(),1300)};const inv=codeOf(/^#[A-Za-z0-9]{5}$/.test(location.hash)?location.hash:'');if(inv)ui.openCoop('Du wurdest eingeladen. Drücke auf „Beitreten“.',inv);window.ready=1}
boot().catch(e=>{console.error(e);$('#loadtxt').textContent='Beim Laden ist etwas schiefgegangen: '+e.message});
