// Klang: berechnete Geräusche, Musikstücke je Ort und Lage, Umgebung und Raumhall
import {clamp} from './core.js';
const FX='snd/fx',MUS='snd/',pick=a=>a[Math.random()*a.length|0];
// Lautstärke je Geräusch, Streuung der Tonhöhe, Anteil Hall
const MIX={ui:[.5,0,0],hover:[.35,0,0],auf:[.6,0,0],zu:[.6,0,0],no:[.6,0,0],quest:[.9,0,0],stufe:[1,0,0],entdeckt:[.9,0,0],death:[1,0,.2],ember:[1,0,.2],pick:[.7,.08,0],swing:[.55,.1,.05],chop:[.85,.07,.35],mine:[.7,.05,.4],fall:[1,.05,.4],howl:[.5,.05,.6],vogel:[.35,.06,.5],kraehe:[.35,.06,.5],eule:[.4,.03,.5],tropf:[.4,.2,.9],boss:[1,.04,.5],beben:[1,.05,.4]};
const ALT={growl:'growl',step:0,run:0,splash:'s_wasser'};
export class Sound{
  constructor(){this.vol=.7;this.mus=.7;this.ctx=null;this.buf={};this.tracks=new Map();this.cur=null;this.rest=0;this.hold=0;this.surf='gras';this.form='m';this.L={x:0,z:0,yaw:0};this.last={}}
  start(){if(this.ctx){this.ctx.resume?.();return}try{const C=this.ctx=new(window.AudioContext||window.webkitAudioContext)(),G=(v,to)=>{const g=C.createGain();g.gain.value=v;g.connect(to);return g};
      const lim=C.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;lim.knee.value=8;lim.attack.value=.004;lim.release.value=.22;lim.connect(C.destination);this.master=G(this.vol,lim);this.sfx=G(1,this.master);this.amb=G(.9,this.master);this.music=G(this.mus,this.master);
      const ir=C.createBuffer(2,C.sampleRate*2.8,C.sampleRate);for(let c=0;c<2;c++){const q=ir.getChannelData(c);let l=0;for(let i=0;i<q.length;i++){const f=i/q.length;l+=(Math.random()*2-1-l)*(.75-.62*f);q[i]=l*Math.exp(-6.5*f)*Math.min(1,i/900)*.6}}
      const rv=C.createConvolver();rv.buffer=ir;this.rev=G(.55,rv);this.wet=G(.5,this.sfx);rv.connect(this.wet);this.load()}catch(e){console.warn('Kein Ton:',e);this.ctx=null}}
  async load(){const C=this.ctx;try{const[idx,raw]=await Promise.all([fetch(FX+'.json').then(r=>r.json()),fetch(FX+'.flac').then(r=>r.arrayBuffer())]);const all=await C.decodeAudioData(raw),src=all.getChannelData(0);
      for(const k in idx)this.buf[k]=idx[k].map(([t,d])=>{const n=Math.max(1,d*all.sampleRate|0),b=C.createBuffer(1,n,all.sampleRate),o=t*all.sampleRate|0;b.copyToChannel(src.subarray(o,o+n),0);return b});
      this.loops={};for(const k of['wind','regen','feuer','wasser','grillen','froesche','hoehle','lava','sturm']){if(!this.buf[k])continue;const s=C.createBufferSource(),g=C.createGain();s.buffer=this.buf[k][0];s.loop=true;g.gain.value=0;s.connect(g);g.connect(this.amb);s.start(0,Math.random()*8);this.loops[k]=g}}catch(e){console.warn('Geräusche fehlen',e)}}
  setVol(v,m=this.mus){this.vol=v;this.mus=m;if(this.master){const t=this.ctx.currentTime;this.master.gain.setTargetAtTime(v,t,.05);this.music.gain.setTargetAtTime(m,t,.05)}}
  /** n: Name; o.at: Ort in der Welt, sonst mittig; o.vol, o.rate, o.dl (Verzögerung) */
  play(n,o={}){const C=this.ctx;if(!C)return;let v=1;if(n==='step'||n==='run'){v=n==='run'?.75:.42;n='s_'+(o.surf||this.surf)}else if(n==='hurt')n='hurt_'+(o.form||this.form);else if(n==='husk'&&!this.buf.husk)return;n=ALT[n]||n;const L=this.buf[n];if(!L)return;
    const M=MIX[n]||[.8,.07,.12];let i=Math.random()*L.length|0;if(L.length>1&&i===this.last[n])i=(i+1)%L.length;this.last[n]=i;const s=C.createBufferSource(),g=C.createGain(),t=C.currentTime+(o.dl||0);s.buffer=L[i];s.playbackRate.value=(o.rate||1)*(1+(Math.random()*2-1)*M[1]);v*=M[0]*(o.vol??1);let out=s,pan=0;
    if(o.at){const dx=o.at.x-this.L.x,dz=o.at.z-this.L.z,d=Math.hypot(dx,dz);v*=1/(1+(d/9)**2*.9);if(v<.004)return;pan=clamp((dx*Math.cos(this.L.yaw)-dz*Math.sin(this.L.yaw))/Math.max(d,2.5),-1,1)*.8;if(d>8){const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=Math.max(700,14000*Math.exp(-d/26));out.connect(f);out=f}}
    g.gain.value=v;out.connect(g);if(pan&&C.createStereoPanner){const p=C.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(this.sfx)}else g.connect(this.sfx);const w=M[2]+(this.cave||0)*.7;if(w>.01){const q=C.createGain();q.gain.value=w;g.connect(q);q.connect(this.rev)}s.start(t);return s}
  // ---- Musik: ein Stück spielt, danach darf die Landschaft allein klingen
  async fetchTrack(k){if(this.tracks.has(k))return this.tracks.get(k);const p=fetch(MUS+k+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>this.ctx.decodeAudioData(b));this.tracks.set(k,p);p.catch(()=>this.tracks.delete(k));if(this.tracks.size>4)for(const q of this.tracks.keys())if(q!==k&&q!==this.cur?.k){this.tracks.delete(q);break}return p}
  async to(k,fade=2.5){if(this.want===k)return;this.want=k;const C=this.ctx,old=this.cur;this.cur=null;if(old){const t=C.currentTime;old.g.gain.cancelScheduledValues(t);old.g.gain.setValueAtTime(old.g.gain.value,t);old.g.gain.linearRampToValueAtTime(0,t+fade);old.s.stop(t+fade+.1)}if(!k)return;let b;try{b=await this.fetchTrack(k)}catch{return}if(this.want!==k)return;
    const s=C.createBufferSource(),g=C.createGain(),t=C.currentTime;s.buffer=b;s.loop=true;s.loopStart=.5;s.loopEnd=b.duration-.5;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+(LOUD.has(k)?.5:fade*1.2));s.connect(g);g.connect(this.music);s.start(t,.5);this.cur={k,s,g,end:t+b.duration-1}}
  tick(dt,s){const C=this.ctx;if(!C)return;const n=C.currentTime;if(s.cam)this.L=s.cam;this.cave=s.cave?1:0;const l=this.loops;
    if(l){const S=(k,v,q=.8)=>l[k]?.gain.setTargetAtTime(v,n,q),o=s.cave?0:1;S('wind',o*(.10+.16*s.wind+.22*s.high)*(s.bio==='frost'?.6:1));S('sturm',o*(s.bio==='frost'?.10+.16*s.wind:0));S('regen',o*.42*s.rain);S('feuer',.55*s.fire,.3);S('wasser',o*.5*(s.water||0));S('grillen',o*(s.night&&!s.rain&&s.bio==='wald'&&!s.fahl?.10:0),2);S('froesche',o*(s.bio==='moor'?s.night?.30:.12:0),2);S('hoehle',s.cave?.5:s.fahl?.22:0);S('lava',s.lava||0)}
    if(!s.menu&&!s.cave&&this.buf.vogel){if(s.bio==='wald'&&!s.night&&!s.fahl&&s.rain<.3&&Math.random()<dt*.22)this.far('vogel');if(s.bio==='moor'&&Math.random()<dt*.05)this.far('kraehe');if(s.night&&!s.fahl&&s.bio!=='glut'){if(Math.random()<dt*.02)this.far('eule');if(Math.random()<dt*.014)this.far('howl',55)}}
    if(s.cave&&Math.random()<dt*.35)this.far('tropf',7);
    let k=s.track;if(k===undefined)k=s.menu?'titel':s.boss?'boss':s.danger?'kampf':s.cave?'tiefe':s.fahl?'fahl':s.bio!=='wald'?s.bio:s.night?'nacht':'wald';
    if(LOUD.has(k)){this.hold=5;this.rest=0}else if(this.hold>0&&LOUD.has(this.want)){this.hold-=dt;k=this.want}
    if(this.rest>0){this.rest-=dt;if(!LOUD.has(k)&&k!=='titel'&&k===this.lastK)return void this.to(null,4)}
    if(this.cur&&this.cur.k===k&&!LOUD.has(k)&&k!=='titel'&&n>this.cur.end-5){this.rest=35+Math.random()*50;this.lastK=k;return}
    if(k!==this.lastK)this.rest=0;this.lastK=k;this.to(k,LOUD.has(this.want)?3.5:LOUD.has(k)?1.2:4)}
  far(k,r=22){const a=Math.random()*6.28,d=r*(.4+Math.random()*.6);this.play(k,{at:{x:this.L.x+Math.cos(a)*d,z:this.L.z+Math.sin(a)*d}})}
}
const LOUD=new Set(['kampf','boss']);
