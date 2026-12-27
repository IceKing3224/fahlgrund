// Aufgaben: Haupthandlung und Bitten, die man in alten Inschriften findet
import {PLACES,LANDS} from './terrain.js';
import {ITEMS} from './items.js';
import {FOLK} from './leben.js';
const P=k=>()=>PLACES[k],n=(g,k)=>g.got[k]||0,m=(g,...k)=>k.some(x=>g.made[x]||g.count(x))?1:0,s=(g,k)=>g.stat[k]||0,f=(g,k)=>g.flags[k]?1:0;
/** Erst zum Pass, dann zum Ort dahinter. */
const over=(l,k)=>g=>{const L=LANDS[l],Q=L.pass;if(l==='glut'&&g.pos.x>300&&g.pos.x<370)return{x:g.pos.x<343||Math.abs(g.pos.z-18)>4?345:374,z:18,name:'Felsbrücke'};if(g.flags['l_'+l]&&Math.hypot(g.pos.x-L.x,g.pos.z-L.z)<L.r+45)return k?PLACES[k]:L;const d=Q.map(q=>Math.hypot(q[0]-g.pos.x,q[1]-g.pos.z)),i=d[0]<18?1:d[1]<d[0]?2:0;return{x:Q[i][0],z:Q[i][1],name:'Pass'}};
/** need: Ziele [Text, Stand, Soll]; to: Ort für den Kompass */
export const QUESTS=[
 {t:'Erwachen',d:'Sammle Äste, Steine und Flachs rund um die Kapelle.',need:g=>[['Holz',n(g,'wood'),5],['Stein',n(g,'stone'),4],['Flachsfaser',n(g,'fiber'),4]]},
 {t:'Das erste Werkzeug',d:'Öffne den Beutel mit Tab und fertige eine Steinaxt.',need:g=>[['Steinaxt gefertigt',m(g,'axe'),1]]},
 {t:'Schwarzes Holz',d:'Fälle Bäume mit der Axt.',need:g=>[['Bäume gefällt',s(g,'trees'),3]]},
 {t:'Ein Funke Hoffnung',d:'Öffne den Baumodus mit B und errichte ein Lagerfeuer.',need:g=>[['Lagerfeuer gebaut',g.built.fire||0,1]]},
 {t:'Die Jagd',d:'Schleiche dich mit Strg an und erlege ein Tier, am besten mit dem Bogen. Bogen und Pfeile kannst du fertigen.',need:g=>[['Tiere erlegt',s(g,'kills'),1],['Rohes Fleisch',n(g,'meat'),1]]},
 {t:'Warm und satt',d:'Brate Fleisch am Lagerfeuer.',need:g=>[['Fleisch gebraten',g.made.cooked||0,1]]},
 {t:'Vier Wände',d:'Baue dir eine Zuflucht für die Nacht.',need:g=>[['Fundamente',g.built.foundation||0,4],['Wände',(g.built.wall||0)+(g.built.window||0)+(g.built.door||0),6],['Dächer',g.built.roof||0,2]]},
 {t:'Handwerk',d:'Errichte eine Werkbank und baue eine Steinpicke.',need:g=>[['Werkbank',g.built.bench||0,1],['Steinpicke',m(g,'pick'),1]]},
 {t:'In den Fahl',d:'Steig ins Nebeltal im Norden hinab und brich dort Eisen. Bleib nicht zu lange im Fahl.',to:P('tree'),need:g=>[['Fahl betreten',f(g,'fahl'),1],['Eisenerz',n(g,'iron'),5]]},
 {t:'Klinge gegen die Nacht',d:'Schmiede an der Werkbank eine Eisenklinge.',need:g=>[['Eisenklinge',g.made.blade||0,1]]},
 {t:'Die Glut entfachen',d:'Nimm die Glut vom Altar der Kapelle und trage sie zur Toten Esche. Etwas hält dort Wache.',to:g=>f(g,'glut')?PLACES.tree:PLACES.chapel,need:g=>[['Glut aufgenommen',f(g,'glut')||f(g,'ash'),1],['Esche entfacht',f(g,'ash'),1]]},
 {t:'Feuer und Amboss',d:'Der Fahl weicht, doch nachts kehrt er zurück. Lagerfeuer halten ihn fern. Baue eine Schmiede und fertige Werkzeug aus Eisen.',need:g=>[['Schmiede',g.built.forge||0,1],['Eisenaxt',m(g,'axe2'),1],['Eisenpicke',m(g,'pick2'),1]]},
 {t:'Gerüstet',d:'Lege Kopf-, Brust- und Beinschutz an. Leichte Sätze machen leise, schwere halten mehr aus.',need:g=>[['Teile angelegt',Object.values(g.gear).filter(Boolean).length,3]]},
 {t:'Die Gruft der Wächter',d:'Unter dem Gräberfeld hält ein Fürst seine letzte Wache. Beende sie.',to:P('graves'),need:g=>[['Gruft betreten',f(g,'z_gruft'),1],['Gruftfürst besiegt',s(g,'b_gruft'),1]]},
 {t:'Der Weg nach Westen',d:'Ein Pass führt durch das Gebirge ins Faulmoor. Dort wächst härteres Holz.',to:over('moor'),need:g=>[['Faulmoor erreicht',f(g,'l_moor'),1],['Moorholz',n(g,'bogwood'),6],['Sumpferz',n(g,'bronze'),8]]},
 {t:'Moorbronze',d:'Schmiede aus dem Sumpferz eine neue Picke und eine Waffe.',need:g=>[['Moorbronzepicke',m(g,'pick3'),1],['Waffe aus dem Moor',m(g,'blade3','bow3','axe3'),1]]},
 {t:'Die Moormutter',d:'Im Versunkenen Tempel schlägt ein Herz, das längst stillstehen sollte.',to:over('moor','tempel'),need:g=>[['Moormutter besiegt',s(g,'b_moor'),1]]},
 {t:'Gegen die Kälte',d:'Im Norden wartet der Frostkamm. Nähe dir Wolfspelze an der Werkbank und braue am Feuer einen Wärmetrank für den Notfall.',need:g=>[['Teile aus Wolfspelz',g.guardOf('warm')>=.6?2:['head','chest','legs'].filter(k=>g.got['r2l_'+k]).length,2],['Wärmetrank',g.got.warm||0,1]]},
 {t:'Der Frostkamm',d:'Überquere den Nordpass. Feuer und Pelze halten dich am Leben.',to:over('frost'),need:g=>[['Frostkamm erreicht',f(g,'l_frost'),1],['Frostholz',n(g,'frostwood'),6],['Firnerz',n(g,'firn'),8]]},
 {t:'Firnstahl',d:'Schmiede Picke und Waffe aus Firnstahl.',need:g=>[['Firnstahlpicke',m(g,'pick4'),1],['Waffe aus Firnstahl',m(g,'blade4','bow4','axe4'),1]]},
 {t:'Der Firnkönig',d:'Tief im Eisschlund sitzt einer, der den Winter nicht enden lässt.',to:over('frost','eisschlund'),need:g=>[['Firnkönig besiegt',s(g,'b_frost'),1]]},
 {t:'Die Glutöde',d:'Hinter dem Ostpass brennt die Erde. Schuppenrüstung oder Kühlsalbe schützen vor der Hitze.',to:over('glut'),need:g=>[['Glutöde erreicht',f(g,'l_glut'),1],['Gluterz',n(g,'glut'),10],['Obsidian',n(g,'obsidian'),4]]},
 {t:'Glutstahl',d:'Schmiede eine Waffe und ein Rüstungsteil, die dem Feuer standhalten.',need:g=>[['Waffe aus Glutstahl',m(g,'blade5','bow5','axe5'),1],['Glutrüstung oder Salamanderhaut',Object.values(g.gear).some(x=>x&&x[1]==='5')?1:0,1]]},
 {t:'Der Aschenfürst',d:'In der Glutschmiede steht der, der den Fahl entfesselt hat.',to:over('glut','schmiede'),need:g=>[['Aschenfürst besiegt',s(g,'b_glut'),1]]},
 {t:'Herr der Randmark',d:'Vier Throne stehen leer, und der Fahl fürchtet deine Glut. Diese Lande gehören nun dir.',need:()=>[]}];
/** Inschriften: take wird abgegeben, kill zählt ab der Annahme. */
export const SIDE={
 folk:{t:'Verschollene der Randmark',auto:g=>g.quest>=4,need:g=>[...Object.keys(FOLK).filter(k=>!g.folk[k]).slice(0,1).map(k=>[`${FOLK[k].n} finden: ${FOLK[k].wo}`,0,1]),['Überlebende gerettet',Object.keys(g.folk).length,4],['Bei dir eingezogen',Object.values(g.folk).filter(x=>x>0).length,4]],end:'Dein Haus ist wieder ein Dorf'},
 glut:{t:'Nahrung für die Glut',auto:g=>g.flags.ash,need:g=>[['Trophäen in die Glut gelegt',g.flame,4]],end:'Die Glut brennt heller als je zuvor'},
 nacht:{t:'Wenn es dunkel wird',auto:g=>g.quest>=8&&g.built.bed,need:g=>[['Überfall auf dein Haus abgewehrt',s(g,'raids'),1]],give:{iron:6,resin:4},end:'Dein Haus hat die Nacht überstanden'},
 kreis:{at:'stones',t:'Stimmen im Kreis',d:'„Schweigt sie zum Schweigen.“ Erlöse Fahlgänger im Nebeltal oder in der Wurzelhöhle.',kill:['husk',6],nm:'Fahlgänger erlöst',give:{heal:2,iron:6}},
 lager:{at:'camp',t:'Der letzte Vorrat',d:'„Wer nach uns kommt, fülle die Kiste.“ Bringe Essen und Verbände an den Stein im Lager.',take:{cooked:4,bandage:3},give:{hide:8,r1s_head:1}},
 morr:{at:'morrweiler',t:'Die Vermissten von Morrweiler',d:'„Sie kamen aus dem Wasser zurück, aber nicht als unsere.“ Erlöse Moorleichen.',kill:['moorleiche',6],nm:'Moorleichen erlöst',give:{r3l_legs:1,lotus:4}},
 firn:{at:'firnlager',t:'Ein Feuer im Schnee',d:'„Nur ein wenig Wärme.“ Bringe Eisblumen und Harz an den Stein im Erfrorenen Lager.',take:{frostfl:5,resin:4},give:{warm:3,pelt:6}},
 asche:{at:'aschendorf',t:'Die Meute',d:'„Sie waren einmal unsere Hunde.“ Beende das Heulen am Verbrannten Dorf.',kill:['aschenhund',6],nm:'Aschenhunde erlegt',give:{obsidian:8,feast:1}}};
export const sideNeed=(g,k)=>{const S=SIDE[k],b=g.side[k];return S.need?S.need(g):S.kill?[[S.nm,s(g,S.kill[0])-b,S.kill[1]]]:Object.entries(S.take).map(([i,c])=>[ITEMS[i].n,g.count(i),c])};
