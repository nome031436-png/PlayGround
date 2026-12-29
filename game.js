(() => {
'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const $ = (id) => document.getElementById(id);
const ui = { menu: $('menu-card'), settings: $('settings-panel'), loadout: $('loadout-panel'), hud: $('game-hud'), timer: $('timer'), timerFill: $('timer-fill'), phase: $('phase-label'), health: $('health-fill'), healthText: $('health-text'), ammo: $('ammo'), score: $('score'), realm: $('realm-name'), crystals: $('crystal-count'), objective: $('objective-chip'), hint: $('bottom-hint'), touch: $('touch-controls'), message: $('center-message'), flash: $('hit-flash') };
const world = { w: 1680, h: 1080 };
const player = { x: 820, y: 545, r: 15, hp: 100, angle: -0.5, speed: 245, ammo: 30, reserve: 90, fire: 0, reload: 0, grenade: 1, invuln: 0 };
let w = 0, h = 0, dpr = 1, last = 0, elapsed = 0, loop = 0, score = 0, running = false, started = false, soundOn = true, audio, quality = 'high';
let enemies = [], bullets = [], particles = [], props = [], grenades = [], crystals = [], keys = {}, pointer = { x: 0, y: 0, down: false, active: false }, stick = { x: 0, y: 0, id: null }, cam = { x: 0, y: 0 }, rumble = 0, fireClock = 0, nextSpawn = 0;
const realms = ['FOREST FRONT', 'NETHER BREACH', 'THE RED END'];
const rand = (a,b) => a + Math.random() * (b-a);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
function resize(){ dpr=Math.min(devicePixelRatio||1,quality==='low'?1:1.5); w=canvas.clientWidth; h=canvas.clientHeight; canvas.width=Math.max(1,Math.floor(w*dpr)); canvas.height=Math.max(1,Math.floor(h*dpr)); ctx.setTransform(dpr,0,0,dpr,0,0); }
window.addEventListener('resize',resize); resize();
function sound(freq=220,duration=.08,type='square',volume=.035){ if(!soundOn || Number($('volume').value)===0) return; try{ audio ||= new (window.AudioContext||window.webkitAudioContext)(); if(audio.state==='suspended') audio.resume(); const o=audio.createOscillator(),g=audio.createGain(); o.type=type;o.frequency.value=freq;g.gain.value=volume*(Number($('volume').value)/65);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration); }catch{} }
const colors = { forest:{ground:'#30452d',grid:'#3c5037',water:'#3b7770',water2:'#77b7a1',rock:'#777a64',leaf:'#385839',trunk:'#51402b',accent:'#c5f14b'}, nether:{ground:'#352525',grid:'#4c302d',water:'#9c3d26',water2:'#ff8245',rock:'#57504e',leaf:'#763c38',trunk:'#392622',accent:'#ff684c'}, end:{ground:'#29283c',grid:'#3b3852',water:'#7764a9',water2:'#e1bcff',rock:'#646176',leaf:'#8a526c',trunk:'#373346',accent:'#ff554c'} };
function realm(){ return realms[Math.floor(loop/3)%3]; }
function zone(){ return ['forest','nether','end'][Math.floor(loop/3)%3]; }
function addProp(x,y,type,size=1){ props.push({x,y,type,size,phase:rand(0,6)}); }
function buildMap(){ props=[]; for(let x=120;x<world.w-100;x+=rand(118,210)){ addProp(x,rand(130,world.h-120),'tree',rand(.8,1.3)); if(Math.random()>.35)addProp(x+rand(-40,50),rand(130,world.h-120),'bush',rand(.6,1)); } for(const b of [[350,330,100,54],[585,740,112,54],[1080,350,112,55],[1310,700,110,56],[800,250,86,42],[830,850,92,42]])addProp(b[0],b[1],'crate',1); addProp(280,775,'rock',1.2);addProp(1400,300,'rock',1.15); }
function spawnEnemy(){ const side=Math.floor(rand(0,4));const x=side===0?rand(0,world.w):side===1?world.w-rand(30,180):rand(0,world.w), y=side===2?rand(0,world.h):side===3?world.h-rand(30,180):rand(0,world.h); enemies.push({x,y,r:14,hp:48,max:48,angle:0,fire:rand(.35,1.5),speed:rand(60,85),phase:rand(0,7),type:zone()==='end'?'wraith':'raider'}); }
function newLoop(){ loop++; elapsed=0; player.hp=Math.min(100,player.hp+20);player.ammo=30;player.invuln=1.3; player.x=820+rand(-80,80);player.y=545+rand(-65,65); bullets=[]; grenades=[]; enemies=[]; nextSpawn=0; for(let i=0;i<Math.min(3+Math.floor(loop/2),8);i++)spawnEnemy(); if(zone()==='end'){crystals=[{x:700,y:390,hp:100},{x:960,y:360,hp:100},{x:840,y:730,hp:100}];}else crystals=[]; ui.realm.textContent=realms[Math.floor(loop/3)%3]; ui.objective.style.display=zone()==='end'?'flex':'none'; ui.objective.hidden=zone()!== 'end'; ui.message.textContent=loop===1?'DEPLOYMENT LIVE':zone()==='end'?'PROTECT THE CRYSTALS':'NEW CONTACTS'; ui.message.hidden=false; setTimeout(()=>ui.message.hidden=true,1200); }
function startGame(){ started=true;running=true;ui.menu.hidden=true;ui.settings.hidden=true;ui.loadout.hidden=true;ui.hud.hidden=false;ui.hint.hidden=false;ui.touch.hidden=false; score=0;loop=0;player.hp=100;player.grenade=1;player.reserve=90;buildMap();newLoop();last=performance.now(); }
function reload(){ if(player.reload>0||player.ammo>=30||player.reserve<=0)return;player.reload=1.05;sound(135,.12,'triangle',.04); }
function throwGrenade(){if(!running||player.grenade<1)return;player.grenade--;const a=player.angle;const aimX=player.x+Math.cos(a)*210,aimY=player.y+Math.sin(a)*210;grenades.push({x:player.x,y:player.y,tx:aimX,ty:aimY,t:0,duration:.48,fuse:1.45,beep:0});sound(360,.07,'sine',.04);}
function emit(x,y,color,n=8,power=120){for(let i=0;i<n;i++){const a=rand(0,Math.PI*2),v=rand(power*.25,power);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.22,.62),max:.62,color,size:rand(2,5)});}}
function shoot(){if(player.reload>0||player.ammo<=0){if(player.ammo<=0)reload();return;}player.ammo--;player.fire=.115;const spread=rand(-.035,.035);const a=player.angle+spread;bullets.push({x:player.x+Math.cos(a)*19,y:player.y+Math.sin(a)*19,vx:Math.cos(a)*770,vy:Math.sin(a)*770,life:.65,owner:'player',damage:26});emit(player.x+Math.cos(a)*22,player.y+Math.sin(a)*22,'#d7ff70',3,45);sound(145+rand(-20,25),.055,'sawtooth',.018);}
function hitPlayer(dmg){if(player.invuln>0)return;player.hp-=dmg;player.invuln=.25;rumble=8;ui.flash.style.opacity='.82';setTimeout(()=>ui.flash.style.opacity='0',110);sound(95,.15,'sawtooth',.04);if(player.hp<=0){player.hp=100;score=Math.max(0,score-2);newLoop();ui.message.textContent='OPERATOR DOWN // REDEPLOY';ui.message.hidden=false;setTimeout(()=>ui.message.hidden=true,950);}}
function explode(g){rumble=13;emit(g.x,g.y,'#ffb34e',32,240);emit(g.x,g.y,'#8eeb40',15,155);sound(48,.45,'sawtooth',.09);for(const e of enemies){const d=Math.hypot(e.x-g.x,e.y-g.y);if(d<155){e.hp-=Math.round(95*(1-d/185));e.x+=((e.x-g.x)/(d||1))*45;if(e.hp<=0)killEnemy(e);}}enemies=enemies.filter(e=>e.hp>0);}
function killEnemy(e){score++;emit(e.x,e.y,zone()==='end'?'#ff6668':'#d6ee87',14,160);sound(540,.08,'triangle',.035);}
function isometricWorld(){
  const z=zone(),c=colors[z],t=performance.now()/1000;
  ctx.fillStyle=c.ground;ctx.fillRect(0,0,w,h);
  // Subtle block-grid ground, scaled to the camera for quick mobile rendering.
  const step=62,ox=((-cam.x*.38)%step+step)%step,oy=((-cam.y*.38)%step+step)%step;
  ctx.lineWidth=1;ctx.strokeStyle=c.grid;ctx.globalAlpha=.35;
  for(let x=ox;x<w;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=oy;y<h;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}ctx.globalAlpha=1;
  // A winding water lane cuts the compact arena in two; shallow banks stay visible.
  ctx.save();ctx.translate(-cam.x,-cam.y);ctx.lineCap='round';
  ctx.lineWidth=120;ctx.strokeStyle=z==='nether'?'#57392f':'#263c31';ctx.beginPath();ctx.moveTo(-60,760);ctx.bezierCurveTo(340,650,450,700,690,540);ctx.bezierCurveTo(950,370,1040,480,1240,335);ctx.bezierCurveTo(1430,200,1550,300,1770,120);ctx.stroke();
  ctx.lineWidth=88;ctx.strokeStyle=c.water;ctx.beginPath();ctx.moveTo(-60,760);ctx.bezierCurveTo(340,650,450,700,690,540);ctx.bezierCurveTo(950,370,1040,480,1240,335);ctx.bezierCurveTo(1430,200,1550,300,1770,120);ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle=c.water2;ctx.globalAlpha=.42;ctx.setLineDash([14,24]);ctx.lineDashOffset=-t*36;ctx.beginPath();ctx.moveTo(-60,760);ctx.bezierCurveTo(340,650,450,700,690,540);ctx.bezierCurveTo(950,370,1040,480,1240,335);ctx.bezierCurveTo(1430,200,1550,300,1770,120);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  // Distant low-poly ridge silhouettes.
  for(let i=0;i<7;i++){const x=i*280-100;const sx=x-cam.x*.28,sy=80+(i%3)*15-cam.y*.24;ctx.fillStyle=z==='forest'?'#25392d':z==='nether'?'#422c2a':'#302d46';ctx.beginPath();ctx.moveTo(sx-90,sy+90);ctx.lineTo(sx+25,sy-55-(i%2)*30);ctx.lineTo(sx+145,sy+90);ctx.closePath();ctx.fill();}
  ctx.restore();
  // Fine drifting motes.
  if(quality==='high')for(let i=0;i<20;i++){const x=(i*173+t*11)%w,y=(i*97+Math.sin(t+i)*11)%h;ctx.fillStyle=i%3?'#d8efad22':'#f6df9a33';ctx.fillRect(x,y,2,2);}
}
function block(x,y,ww,hh,height,color){
  const sx=x-cam.x,sy=y-cam.y;ctx.fillStyle='rgba(0,0,0,.24)';ctx.fillRect(sx-ww/2+5,sy-hh/2+height+6,ww,hh);
  ctx.fillStyle=color;ctx.fillRect(sx-ww/2,sy-hh/2-height,ww,hh);
  ctx.fillStyle='rgba(255,255,255,.13)';ctx.fillRect(sx-ww/2,sy-hh/2-height,ww,4);
  ctx.fillStyle='rgba(0,0,0,.17)';ctx.fillRect(sx-ww/2,sy+hh/2-height-5,ww,5);
  ctx.strokeStyle='rgba(12,18,14,.32)';ctx.strokeRect(sx-ww/2,sy-hh/2-height,ww,hh);
}
function drawProp(p){const x=p.x-cam.x,y=p.y-cam.y,s=p.size,z=zone(),c=colors[z];if(x < -100||x>w+100||y < -120||y>h+100)return;ctx.save();
  if(p.type==='tree'){
    ctx.fillStyle='rgba(0,0,0,.24)';ctx.beginPath();ctx.ellipse(x+9,y+19,29*s,15*s,0,0,Math.PI*2);ctx.fill();
    block(p.x,p.y+5,20*s,20*s,28*s,z==='forest'?'#54432d':'#46312e');
    for(let i=0;i<3;i++){const yy=y-32*s+i*16*s,rad=(32-i*4)*s;ctx.fillStyle=['#27452e','#355937','#41663c'][i];ctx.beginPath();ctx.moveTo(x-rad,yy+13*s);ctx.lineTo(x,yy-22*s);ctx.lineTo(x+rad,yy+13*s);ctx.closePath();ctx.fill();ctx.fillStyle='rgba(198,240,111,.15)';ctx.beginPath();ctx.moveTo(x-rad*.45,yy+2*s);ctx.lineTo(x,yy-22*s);ctx.lineTo(x+rad*.05,yy+6*s);ctx.closePath();ctx.fill();}
  }else if(p.type==='bush'){
    ctx.fillStyle='#1b3024';ctx.beginPath();ctx.ellipse(x,y+7,23*s,13*s,0,0,7);ctx.fill();for(let i=0;i<5;i++){ctx.fillStyle=['#42663b','#527c44','#355938'][i%3];ctx.beginPath();ctx.arc(x+(i-2)*9*s,y+Math.sin(i)*6*s,9*s,0,7);ctx.fill();}
  }else if(p.type==='crate'){block(p.x,p.y,47*s,39*s,22*s,z==='nether'?'#65403a':'#705638');const sx=x-23*s,sy=y-20*s;ctx.strokeStyle='#c19a5f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+46*s,sy+40*s);ctx.moveTo(sx+46*s,sy);ctx.lineTo(sx,sy+40*s);ctx.stroke();}
  else{ctx.fillStyle='#5e6359';ctx.beginPath();ctx.moveTo(x-25*s,y+8*s);ctx.lineTo(x-14*s,y-15*s);ctx.lineTo(x+7*s,y-22*s);ctx.lineTo(x+24*s,y-4*s);ctx.lineTo(x+21*s,y+12*s);ctx.closePath();ctx.fill();ctx.fillStyle='#888b78';ctx.fillRect(x-9*s,y-13*s,12*s,4*s);}
  ctx.restore();}
function drawActor(a,isPlayer=false){const x=a.x-cam.x,y=a.y-cam.y;if(x < -40||x>w+40||y < -40||y>h+40)return;const t=performance.now()/1000,step=Math.sin(t*12+(a.phase||0))*2;ctx.save();ctx.translate(x,y);ctx.rotate(a.angle||0);
  ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(0,12,17,8,0,0,Math.PI*2);ctx.fill();
  // Feet, armored torso, mask, and readable eye/sight accents.
  ctx.fillStyle=isPlayer?'#111916':a.type==='wraith'?'#471f32':'#49372d';ctx.fillRect(-10,-5+step,8,18);ctx.fillRect(3,-5-step,8,18);
  ctx.fillStyle=isPlayer?'#202a26':a.type==='wraith'?'#772c43':'#78513b';ctx.fillRect(-12,-12,24,20);
  ctx.fillStyle=isPlayer?'#151c19':'#302b29';ctx.fillRect(-10,-23,20,15);
  ctx.fillStyle=isPlayer?'#111511':'#2c2524';ctx.beginPath();ctx.arc(0,-24,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=isPlayer?'#b9ff43':'#ff6558';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=9;ctx.fillRect(-6,-26,4,2.4);ctx.fillRect(3,-26,4,2.4);ctx.shadowBlur=0;
  ctx.fillStyle='#101511';ctx.fillRect(2,-7,26,5);ctx.fillStyle=isPlayer?'#aaf23d':'#ff8768';ctx.fillRect(18,-7,8,2);
  if(!isPlayer){ctx.rotate(-(a.angle||0));ctx.fillStyle='#170f12';ctx.fillRect(-15,-40,30,3);ctx.fillStyle='#ff594f';ctx.fillRect(-15,-40,30*clamp(a.hp/a.max,0,1),3);}
  if(isPlayer&&a.invuln>0){ctx.strokeStyle='#c7ff63aa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-4,23,0,Math.PI*2);ctx.stroke();}
  ctx.restore();}
function drawCrystal(c){const x=c.x-cam.x,y=c.y-cam.y;ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(255,70,72,.19)';ctx.beginPath();ctx.ellipse(0,8,29,17,0,0,7);ctx.fill();ctx.fillStyle='#ff545c';ctx.shadowColor='#ff3349';ctx.shadowBlur=17;ctx.beginPath();ctx.moveTo(0,-27);ctx.lineTo(13,-3);ctx.lineTo(8,16);ctx.lineTo(-8,16);ctx.lineTo(-13,-3);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#ffc2ae';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(4,-4);ctx.lineTo(-3,-2);ctx.closePath();ctx.fill();ctx.fillStyle='#1a1519';ctx.fillRect(-17,22,34,3);ctx.fillStyle='#9ce747';ctx.fillRect(-17,22,34*clamp(c.hp/100,0,1),3);ctx.restore();}
function drawScene(){isometricWorld();const shake=rumble?rand(-rumble,rumble):0;ctx.save();ctx.translate(shake,shake*.6);for(const p of props)drawProp(p);for(const c of crystals)drawCrystal(c);for(const e of enemies)drawActor(e);drawActor(player,true);
  for(const g of grenades){const x=g.x-cam.x,y=g.y-cam.y;ctx.fillStyle='#c4ff47';ctx.shadowColor='#a9ff2d';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(x,y,6+Math.sin(g.fuse*18)*1.5,0,7);ctx.fill();ctx.shadowBlur=0;}
  for(const b of bullets){const x=b.x-cam.x,y=b.y-cam.y;ctx.strokeStyle=b.owner==='player'?'#d6ff80':'#ff7864';ctx.lineWidth=2;ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(x-b.vx*.025,y-b.vy*.025);ctx.lineTo(x,y);ctx.stroke();ctx.globalAlpha=1;}
  for(const p of particles){ctx.globalAlpha=clamp(p.life/.6,0,1);ctx.fillStyle=p.color;ctx.fillRect(p.x-cam.x,p.y-cam.y,p.size,p.size);}ctx.globalAlpha=1;
  // Minimal four-corner aim reticle.
  if(running){const ax=pointer.active?pointer.x:w*.64,ay=pointer.active?pointer.y:h*.5;ctx.strokeStyle='#e2f5d6bb';ctx.lineWidth=1;ctx.beginPath();ctx.arc(ax,ay,8,0,Math.PI*2);ctx.moveTo(ax-13,ay);ctx.lineTo(ax-6,ay);ctx.moveTo(ax+6,ay);ctx.lineTo(ax+13,ay);ctx.moveTo(ax,ay-13);ctx.lineTo(ax,ay-6);ctx.moveTo(ax,ay+6);ctx.lineTo(ax,ay+13);ctx.stroke();}
  ctx.restore();
}
function update(dt){
  if(!running)return;elapsed+=dt;player.fire=Math.max(0,player.fire-dt);player.invuln=Math.max(0,player.invuln-dt);rumble=Math.max(0,rumble-dt*24);
  if(elapsed>=10){newLoop();}
  if(player.reload>0){player.reload-=dt;if(player.reload<=0){const load=Math.min(30-player.ammo,player.reserve);player.ammo+=load;player.reserve-=load;sound(300,.09,'triangle',.035);}}
  const moveX=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x,moveY=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+stick.y;
  const norm=Math.hypot(moveX,moveY)||1,sprint=keys.ShiftLeft||keys.ShiftRight?1.32:1;player.x=clamp(player.x+moveX/norm*player.speed*sprint*dt,35,world.w-35);player.y=clamp(player.y+moveY/norm*player.speed*sprint*dt,45,world.h-45);
  if(pointer.active){const px=pointer.x+cam.x,py=pointer.y+cam.y;player.angle=Math.atan2(py-player.y,px-player.x);}else if(enemies.length){const target=enemies[0];player.angle=Math.atan2(target.y-player.y,target.x-player.x);}
  if(pointer.down||keys.Space||keys.KeyF||$('touch-fire').dataset.down==='1'){fireClock-=dt;if(fireClock<=0){shoot();fireClock=.13;}}else fireClock=0;
  cam.x=clamp(player.x-w*.5,0,world.w-w);cam.y=clamp(player.y-h*.5,0,world.h-h);
  nextSpawn-=dt;if(nextSpawn<=0&&enemies.length<6+Math.floor(loop/2)){spawnEnemy();nextSpawn=Math.max(.65,1.8-loop*.025);}
  for(const e of enemies){const dx=player.x-e.x,dy=player.y-e.y,d=Math.hypot(dx,dy)||1;e.angle=Math.atan2(dy,dx);if(d>135){e.x+=dx/d*e.speed*dt;e.y+=dy/d*e.speed*dt;}else{e.x+=Math.cos(e.angle+Math.PI/2)*Math.sin(performance.now()/400+e.phase)*18*dt;e.y+=Math.sin(e.angle+Math.PI/2)*Math.sin(performance.now()/400+e.phase)*18*dt;}e.fire-=dt;if(e.fire<=0&&d<540){e.fire=rand(.8,1.6);const a=Math.atan2(dy,dx)+rand(-.16,.16);bullets.push({x:e.x,y:e.y,vx:Math.cos(a)*390,vy:Math.sin(a)*390,life:1.6,owner:'enemy',damage:7});}}
  for(const b of bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.owner==='player'){for(const e of enemies){if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+3){e.hp-=b.damage;b.life=0;emit(b.x,b.y,'#def789',3,55);if(e.hp<=0)killEnemy(e);break;}}}else if(Math.hypot(player.x-b.x,player.y-b.y)<player.r+3){b.life=0;hitPlayer(b.damage);}}
  bullets=bullets.filter(b=>b.life>0);enemies=enemies.filter(e=>e.hp>0);
  for(const g of grenades){g.t+=dt;g.x+=(g.tx-g.x)*Math.min(1,dt*2.7);g.y+=(g.ty-g.y)*Math.min(1,dt*2.7);g.fuse-=dt;const beepIndex=Math.min(3,Math.floor((1.45-g.fuse)/.48)+1);if(beepIndex>g.beep){g.beep=beepIndex;sound(420+beepIndex*90,.11,'sine',.065);if(beepIndex===3){explode(g);g.fuse=-5;}}}grenades=grenades.filter(g=>g.fuse>0);
  if(zone()==='end')for(const c of crystals){for(const e of enemies){if(Math.hypot(e.x-c.x,e.y-c.y)<45){e.x+=(c.x-e.x)*dt*.7;c.hp-=dt*4;if(c.hp<=0){c.hp=0;}}}if(c.hp<=0)for(const e of enemies)e.hp=Math.min(e.max,e.hp+dt*2);}
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt;}particles=particles.filter(p=>p.life>0);
  ui.timer.textContent=Math.max(0,10-elapsed).toFixed(1);ui.timerFill.style.width=(100*(1-elapsed/10))+'%';ui.phase.textContent=elapsed<2?'SPOT & PUSH':elapsed<6?'GUNFIGHT // COVER':'GRENADE // FINISH';ui.health.style.width=clamp(player.hp,0,100)+'%';ui.healthText.textContent=Math.ceil(player.hp);ui.ammo.textContent=String(player.ammo).padStart(2,'0');ui.score.textContent=String(score).padStart(3,'0');if(crystals.length)ui.crystals.textContent=crystals.filter(c=>c.hp>0).length+' / 3';
}
function frame(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;update(dt);drawScene();requestAnimationFrame(frame);}
requestAnimationFrame(frame);
function pointerPosition(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
canvas.addEventListener('pointermove',e=>{const p=pointerPosition(e);pointer.x=p.x;pointer.y=p.y;pointer.active=true;if(e.pointerType==='touch'&&p.x>w*.45&&running){const dx=p.x-w*.72,dy=p.y-h*.5;player.angle=Math.atan2(dy,dx);}});
canvas.addEventListener('pointerdown',e=>{if(!running)return;canvas.setPointerCapture(e.pointerId);const p=pointerPosition(e);if(e.pointerType==='touch'){if(p.x>w*.45){pointer.down=true;const dx=p.x-w*.72,dy=p.y-h*.5;player.angle=Math.atan2(dy,dx);}}else{pointer.down=true;pointer.active=true;}});
canvas.addEventListener('pointerup',()=>{pointer.down=false;});canvas.addEventListener('pointercancel',()=>{pointer.down=false;});
window.addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='KeyG')throwGrenade();if(e.code==='KeyR')reload();if(e.code==='Escape'&&running){running=false;ui.menu.hidden=false;ui.hud.hidden=true;ui.hint.hidden=true;ui.touch.hidden=true;ui.menu.querySelector('h1').innerHTML='MISSION<br><span>PAUSED.</span>';ui.menu.querySelector('p').textContent='Take a breath. Your next ten seconds are waiting.';}});
window.addEventListener('keyup',e=>{keys[e.code]=false;});
$('play-button').addEventListener('click',()=>{ui.menu.querySelector('h1').innerHTML='THE FOREST<br><span>ISN\'T SAFE.</span>';ui.menu.querySelector('p').textContent='Ten seconds. One squad. Make every shot count.';startGame();});
$('settings-button').addEventListener('click',()=>{ui.settings.hidden=false;ui.menu.hidden=true;});
$('loadout-button').addEventListener('click',()=>{ui.loadout.hidden=false;ui.menu.hidden=true;});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>{ui.settings.hidden=true;ui.loadout.hidden=true;if(!started)ui.menu.hidden=false;}));
$('quality').addEventListener('change',e=>{quality=e.target.value;resize();});
$('sound-toggle').addEventListener('click',e=>{soundOn=!soundOn;e.currentTarget.textContent=soundOn?'♪':'×';});
const zoneEl=$('stick-zone'),knob=$('stick-knob');
function setStick(e){const r=zoneEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=43,d=Math.hypot(dx,dy)||1,m=Math.min(max,d);stick.x=dx/d*m/max;stick.y=dy/d*m/max;knob.style.left=`calc(50% + ${stick.x*36}px)`;knob.style.top=`calc(50% + ${stick.y*36}px)`;}
zoneEl.addEventListener('pointerdown',e=>{e.preventDefault();stick.id=e.pointerId;zoneEl.setPointerCapture(e.pointerId);setStick(e);});zoneEl.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)setStick(e);});function resetStick(){stick.x=0;stick.y=0;stick.id=null;knob.style.left='50%';knob.style.top='50%';}zoneEl.addEventListener('pointerup',resetStick);zoneEl.addEventListener('pointercancel',resetStick);
const fireButton=$('touch-fire');fireButton.addEventListener('pointerdown',e=>{e.preventDefault();fireButton.dataset.down='1';fireButton.setPointerCapture(e.pointerId);});const stopTouchFire=()=>fireButton.dataset.down='0';fireButton.addEventListener('pointerup',stopTouchFire);fireButton.addEventListener('pointercancel',stopTouchFire);$('touch-grenade').addEventListener('pointerdown',e=>{e.preventDefault();throwGrenade();});$('touch-reload').addEventListener('pointerdown',e=>{e.preventDefault();reload();});
// Simple procedural arena clutter and first-time menu ambience.
buildMap();player.angle=-.7;
})();

