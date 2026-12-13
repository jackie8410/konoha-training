import {fighterFor,DIFFICULTIES} from '../roster.js?v=4';
import {gameSound} from './sound.js?v=4';
import {arenaArt,paintDuel} from './duel-art.js?v=4';

const WORLD=760,TIME=75;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rank=n=>clamp(Number(n)|0,0,3);
const moveToward=(a,b,n)=>a<b?Math.min(b,a+n):Math.max(b,a-n);
const styles={
  naruto:{reach:415,specialCost:29,cool:2.75,wind:.24,active:.18,end:.27,distance:157,
    hint:'拉开距离，让螺旋丸追上对手。'},
  kakashi:{reach:244,specialCost:28,cool:2.64,wind:.25,active:.24,end:.28,distance:89,
    hint:'在中距离发动雷切，冲到对手身边接体术。'},
  guy:{reach:178,specialCost:24,cool:2.35,wind:.2,active:.48,end:.22,distance:66,
    hint:'靠近对手再踢出旋风，可以连续命中三次。'},
  minato:{reach:325,specialCost:31,cool:3.15,wind:.25,active:.33,end:.20,distance:125,
    hint:'飞雷神能闪到对手两侧，连打两次。'},
  hashirama:{reach:325,specialCost:29,cool:2.90,wind:.25,active:.32,end:.23,distance:158,
    hint:'让树根缠住地面上的对手，趁机上前连击。'},
  wukong:{reach:290,specialCost:27,cool:2.75,wind:.18,active:.53,end:.16,distance:112,
    hint:'乘云跃起，落地时的冲击波能击中身边的对手。'},
  nezha:{reach:348,specialCost:28,cool:2.90,wind:.21,active:.19,end:.21,distance:142,
    hint:'火轮会飞回身边，移动接住它，争取两次命中。'},
  erlang:{reach:478,specialCost:30,cool:3.00,wind:.34,active:.20,end:.29,distance:190,
    hint:'天眼神光射程远，等对手落地再施展。'}
};
const cpuProfiles=[
  {hp:108,damage:.68,pace:115,think:.38,normalTell:.44,skillTell:.84,rest:.83},
  {hp:133,damage:.90,pace:148,think:.28,normalTell:.32,skillTell:.66,rest:.48},
  {hp:156,damage:1.09,pace:177,think:.20,normalTell:.24,skillTell:.48,rest:.29}
];
const neutral=()=>({left:false,right:false,jump:false,attack:false,skill:false,guard:false});

function actor(id,cpu,build,profile) {
  const meta=fighterFor(id),gear=cpu?0:rank(build?.gear),power=cpu?0:rank(build?.power);
  const maxHp=cpu?profile.hp:115+gear*14,maxEnergy=100+gear*7;
  return {id:meta.id,meta,cpu,gear,power,hp:maxHp,maxHp,energy:maxEnergy,maxEnergy,
    x:cpu?532:223,y:0,vx:0,vy:0,face:cpu?-1:1,ground:true,stride:0,
    action:null,guard:false,guardLock:0,shield:0,stun:0,rooted:0,flash:0,cool:0,specialCool:0,
    aura:0,dashTrace:[],traceTick:0,hitCount:0,blocks:0,chain:0,chainTime:0};
}

export function createDuel(hero,opponent,difficulty,build={}) {
  const level=rank(difficulty)>2?2:rank(difficulty),profile=cpuProfiles[level];
  return {fighters:[actor(hero,false,build,profile),actor(opponent,true,{},profile)],level,profile,
    time:0,elapsed:0,intro:1.12,shots:[],fx:[],shake:0,grade:0,outcome:null,
    bot:{think:.24,goal:0,rest:1.05,guard:0,retreat:0,turn:0,counter:0,seed:1847+level*31},
    call:null};
}

function botRandom(bot) {
  bot.seed=(Math.imul(bot.seed,1664525)+1013904223)>>>0;return bot.seed/4294967296;
}
function effect(s,kind,x,y,face,id,power=0,life=.40) {
  const fx={kind,x,y,face,id,power,age:0,life,seed:(s.time*23.3+x*.23)%9,air:false};
  s.fx.push(fx);
  return fx;
}
function say(s,text,opponent,duration) {
  if(!opponent && s.call?.opponent && s.call.until>s.time)return;
  s.call={text,opponent,until:s.time+duration};
}
function jump(s,p,emit){
  if(!p.ground||p.stun>0||p.rooted>0||p.action||p.guard)return;
  p.vy=390;p.ground=false;effect(s,'dust',p.x,1,p.face,p.id,0,.25);emit('jump');
}
function begin(s,p,kind,emit){
  if(p.action||p.stun>.01||p.cool>.001||p.guard||p.hp<=0)return false;
  const skill=kind==='skill',data=styles[p.id],cost=skill?data.specialCost:7;
  if(p.energy<cost||(skill&&p.specialCool>0))return false;
  const enemy=s.fighters[p.cpu?0:1];p.face=enemy.x>=p.x?1:-1;
  p.energy-=cost;p.guard=false;
  const pre=skill?(p.cpu?s.profile.skillTell:data.wind):(p.cpu?s.profile.normalTell:.085);
  p.action={kind,age:0,pre,span:skill?data.active:.12,recovery:skill?data.end:.20,
    face:p.face,launched:false,hit:false,pulses:0};
  if(skill){
    p.specialCool=data.cool;p.aura=.88;
    const range=data.reach+p.power*14;
    p.action.mark=clamp(enemy.x,p.x-range,p.x+range);
    p.action.range=range;
    if(p.cpu)say(s,p.meta.skill+' · 按住格挡',true,pre);
    else say(s,p.meta.shortName+' · '+p.meta.skill,false,.82);
    emit('chargeStart');
  }
  return true;
}
function hit(s,owner,target,base,kind,face,emit) {
  if(target.hp<=0)return false;
  const guarded=target.guard&&target.energy>1&&target.stun===0;
  const boosted=kind==='skill'?1+owner.power*.145:1+owner.power*.035;
  const damage=Math.max(1,Math.round(base*boosted*(owner.cpu?s.profile.damage:1)*(guarded?.12:1)));
  target.hp=Math.max(0,target.hp-damage);
  const feedback=effect(s,'feedback',target.x,target.y+98,face,owner.id,0,.54);
  feedback.text=guarded?'格挡':'−'+damage;
  feedback.guarded=guarded;
  feedback.offset=owner.chain%2;
  if(guarded){
    target.energy=Math.max(0,target.energy-(kind==='skill'?16:8)*(1-target.gear*.10));
    target.shield=.29;target.blocks++;target.vx=face*55;
    if(target.energy<1){target.guard=false;target.guardLock=.66;}
    if(target.cpu && s.level===2 && target.energy>=12){
      // Briefly release guard after a clean block so the opponent can counter between strikes.
      s.bot.counter=.39;
      s.bot.think=.09;
      s.bot.rest=.08;
      s.bot.guard=.08;
    }
    effect(s,'block',target.x-target.face*2,target.y+48,face,target.id,0,.35);
    emit('flag');
  }else{
    owner.hitCount++;owner.chain=owner.chainTime>0?owner.chain+1:1;owner.chainTime=1.1;
    target.flash=.22;target.stun=Math.max(target.stun,kind==='skill'?.17:.12);
    target.vx=face*(kind==='skill'?142:88);
    if(target.action?.kind==='attack'&&target.action.age<target.action.pre && (!target.cpu || s.level===0 || target.action.age<.105))target.action=null;
    if(target.cpu&&s.level>0&&!target.action&&target.energy>15)s.bot.guard=Math.max(s.bot.guard,s.level===2?.53:.27);
    effect(s,kind==='skill'?'burst':'tap',target.x,target.y+52,face,owner.id,owner.power/3,kind==='skill'?.49:.27);
    s.shake=Math.max(s.shake,kind==='skill'?.67:.26);emit(kind==='skill'?'chakraImpact':'wood');
  }
  return !guarded;
}
function near(a,b,range,vertical=84) {return Math.abs(a.x-b.x)<=range && Math.abs(a.y-b.y)<vertical;}

function cast(s,p,enemy,a,emit) {
  emit('chargedCast');
  p.aura=1.1;
  s.shake=Math.max(s.shake,.22);
  if(p.id==='naruto'||p.id==='nezha'){
    const wheel=p.id==='nezha';
    const x=p.x+a.face*35,y=p.y+56,dx=(enemy.x-x)*a.face;
    const speed=(wheel?530:462)+p.power*12;
    const vy=dx>20?clamp((enemy.y+48-y)*speed/dx,-96,96):0;
    s.shots.push({owner:p,hero:p.id,face:a.face,x,y,vy,speed,age:0,life:wheel?2.1:1.1,
      power:.38+p.power*.14,turnX:clamp(p.x+a.face*(a.range+30),6,WORLD-6),returning:false,hit:false});
  }
  if(p.id==='guy'&&p.ground){p.vy=172;p.ground=false;}
  if(p.id==='wukong'){
    p.vy=p.ground?255:145;
    p.ground=false;
    effect(s,'cloud',p.x,p.y,a.face,p.id,p.power,.38);
  }
  if(p.id==='hashirama'){
    effect(s,'grove',a.mark,0,a.face,p.id,p.power,.63);
  }
}

// The sigil locks onto the ground during the wind-up. A well-timed jump or sidestep can escape it.
function flashStep(s,p,enemy,a,emit) {
  const side=a.pulses===0?a.face:-a.face;
  const start=p.x;
  p.x=clamp(a.mark-side*60,44,WORLD-44);
  p.vx=0;
  p.face=enemy.x>=p.x?1:-1;
  const streak=effect(s,'blink',p.x,p.y+50,p.face,p.id,p.power,.30);
  streak.start=start;
  a.pulses++;
  if(Math.abs(a.mark-enemy.x)<75 && near(p,enemy,122,67)){
    hit(s,p,enemy,a.pulses===1?12:15,'skill',p.face,emit);
  }
}

function special(s,p,enemy,a,t,emit) {
  if(p.id==='kakashi'){
    p.vx=a.face*(780+p.power*26);
    if(!a.hit && near(p,enemy,71,95)){
      a.hit=true;
      hit(s,p,enemy,28,'skill',a.face,emit);
    }
  }else if(p.id==='guy'){
    p.vx=a.face*(220+p.power*10);
    const pulse=1+Math.floor(t/.17);
    if(a.pulses<pulse&&near(p,enemy,96+p.power*3,105)){
      a.pulses=pulse;
      hit(s,p,enemy,9,'skill',a.face,emit);
    }
  }else if(p.id==='minato'){
    if(a.pulses===0 || (a.pulses===1 && t>=.19))flashStep(s,p,enemy,a,emit);
  }else if(p.id==='hashirama'){
    if(!a.hit && t>=.065 && Math.abs(enemy.x-a.mark)<=76+p.power*5 && enemy.y<49){
      a.hit=true;
      if(hit(s,p,enemy,23,'skill',a.face,emit)){
        enemy.rooted=.74+p.power*.045;
        enemy.vx=0;
      }
    }
  }else if(p.id==='wukong'){
    if(!a.hit){
      const remaining=(a.mark-p.x)*a.face;
      p.vx=a.face*clamp((remaining-48)*12,0,575+p.power*24);
      if(t>=.235)p.vy=Math.min(-295,p.vy);
      if(p.ground || t>=.49){
        a.hit=true;p.vx=0;
        effect(s,'shockwave',p.x,0,a.face,p.id,p.power,.46);
        if(near(p,enemy,111+p.power*4,64)){
          hit(s,p,enemy,27,'skill',enemy.x>=p.x?1:-1,emit);
        }
      }
    }
  }else if(p.id==='erlang'){
    const dx=(enemy.x-p.x)*a.face;
    const beamY=p.y+70-22*dx/a.range;
    if(!a.hit && dx>=0 && dx<a.range && Math.abs(enemy.y+50-beamY)<=38){
      a.hit=true;
      hit(s,p,enemy,24,'skill',a.face,emit);
    }
  }
}

function updateAction(s,p,enemy,dt,emit) {
  const a=p.action;if(!a)return;
  a.age+=dt;
  if(a.age<a.pre)return;
  const t=a.age-a.pre,skill=a.kind==='skill';
  if(!a.launched){
    a.launched=true;
    if(skill)cast(s,p,enemy,a,emit);
    else{p.vx=a.face*185;emit('cast');}
  }
  if(t<a.span){
    if(!skill){
      if(!a.hit && near(p,enemy,96)){a.hit=true;hit(s,p,enemy,8,'attack',a.face,emit);}
    }else special(s,p,enemy,a,t,emit);
  }
  if(t>=a.span+a.recovery){
    p.action=null;p.cool=.19;
    if(p.cpu)s.bot.rest=Math.max(s.bot.rest,s.profile.rest*(skill?1.2:1));
  }
}
function brain(s,dt,emit) {
  const b=s.bot,me=s.fighters[1],op=s.fighters[0],pr=s.profile;
  b.think-=dt;b.rest=Math.max(0,b.rest-dt);b.guard=Math.max(0,b.guard-dt);b.retreat=Math.max(0,b.retreat-dt);
  b.counter=Math.max(0,b.counter-dt);
  const dir=op.x>me.x?1:-1,dist=Math.abs(op.x-me.x);
  if(b.think<=0){
    b.think=pr.think*(.9+botRandom(b)*.22);b.turn++;
    const shot=s.shots.some(projectile=>projectile.owner===op && !projectile.hit && (me.x-projectile.x)*projectile.face>0 && Math.abs(me.x-projectile.x)<165);
    const incoming=op.action?.kind==='skill' && op.action.age<op.action.pre+.08 && dist<styles[op.id].reach;
    const threatened=shot||incoming||(op.action?.age>.10&&dist<152);
    if(s.level>0 && threatened && !me.action && !b.counter && botRandom(b)<(s.level===2?.78:.39)){
      if((shot||incoming)&&s.level===2&&botRandom(b)<.31){me.guard=false;jump(s,me,emit);}
      else b.guard=.26+botRandom(b)*.33;
    }
    const data=styles[me.id];
    if(!me.action&&me.stun<=0&&b.rest<=0&&b.guard<=0){
      me.guard=false;
      const affordable=me.specialCool<=0&&me.energy>=data.specialCost;
      const desire=b.counter>0||dist>=Math.min(data.distance*.78,105)||b.turn%4===1;
      const targetOpen=me.id!=='hashirama'||op.ground||op.vy<0;
      if(affordable && targetOpen && dist<data.reach && desire && botRandom(b)<(.68+s.level*.10)){
        if(begin(s,me,'skill',emit))b.rest=pr.rest;
      }else if(dist<85 && Math.abs(me.y-op.y)<82 && begin(s,me,'attack',emit)){
        b.rest=pr.rest;if(s.level&&b.turn%3===0)b.retreat=.5;
      }
    }
    const comfort=me.specialCool<.45&&s.level?data.distance:66;
    const retreat=b.retreat>0 || (dist<comfort-35 && s.level===2);
    b.goal=dist>comfort+12?dir:retreat?-dir:0;
  }
  return {move:b.goal,guard:b.guard>0};
}

function advanceFighter(s,p,enemy,movement,guard,dt,emit) {
  for(const key of ['specialCool','cool','stun','rooted','flash','shield','guardLock','aura','chainTime'])p[key]=Math.max(0,p[key]-dt);
  p.guard=Boolean(guard)&&!p.action&&p.ground&&p.stun===0&&p.guardLock===0&&p.energy>1;
  p.energy=clamp(p.energy+dt*(p.guard?-(4.6-p.gear*.5):p.action?6:16+p.gear*1.4),0,p.maxEnergy);
  if(p.energy<=1&&p.guard){p.guard=false;p.guardLock=.7;}
  if(!p.action&&p.stun<=0){
    p.face=enemy.x>=p.x?1:-1;
    const speed=(p.cpu?s.profile.pace:211)*(p.id==='guy'||p.id==='minato'?1.08:1);
    p.vx=moveToward(p.vx,movement*speed*(p.guard?.24:1),dt*1350);
  }else p.vx=moveToward(p.vx,0,dt*(p.stun>0?450:840));
  updateAction(s,p,enemy,dt,emit);
  if(p.rooted>0 && p.ground && !p.action)p.vx=0;
  p.x=clamp(p.x+p.vx*dt,44,WORLD-44);
  if(!p.ground){
    p.y+=p.vy*dt;p.vy-=1020*dt;
    if(p.y<=0){p.y=0;p.vy=0;p.ground=true;effect(s,'dust',p.x,2,p.face,p.id,0,.24);}
  }
  p.stride+=Math.abs(p.vx)*dt*.071;
  p.traceTick-=dt;
  if(p.action?.launched&&p.action.kind==='skill'&&Math.abs(p.vx)>100&&p.traceTick<=0){
    p.dashTrace.push({x:p.x,y:p.y,face:p.face,life:.18});p.traceTick=.055;
  }
  for(const tr of p.dashTrace)tr.life-=dt;
  p.dashTrace=p.dashTrace.filter(tr=>tr.life>0);
}
function finish(s){
  const [p,cpu]=s.fighters,won=cpu.hp<=0||(p.hp>0&&p.hp/p.maxHp>=cpu.hp/cpu.maxHp);
  s.outcome={won,hits:p.hitCount,time:Math.max(1,Math.round(s.elapsed)),
    score:Math.round((won?480+s.level*200:75)+p.hitCount*22+p.blocks*8+100*p.hp/p.maxHp)};
}

function advanceShot(s,shot,dt,emit) {
  const target=s.fighters[shot.owner.cpu?0:1],old=shot.x;
  const wheel=shot.hero==='nezha';
  if(shot.returning){
    const dx=shot.owner.x-shot.x;
    if(Math.abs(dx)<=12||dx*shot.face<=0){shot.life=0;return;}
    shot.vy=clamp((shot.owner.y+55-shot.y)*shot.speed/Math.abs(dx),-275,275);
  }
  shot.x+=shot.face*shot.speed*dt;
  shot.y+=shot.vy*dt;
  shot.age+=dt;shot.life-=dt;
  if(!shot.hit && target.x>=Math.min(old,shot.x)-31 && target.x<=Math.max(old,shot.x)+31 && Math.abs(shot.y-target.y-50)<46){
    shot.hit=true;
    if(!wheel)shot.life=0;
    hit(s,shot.owner,target,wheel?14:25,'skill',shot.face,emit);
  }
  if(wheel && !shot.returning && (shot.x-shot.turnX)*shot.face>=0){
    shot.returning=true;
    shot.face*=-1;
    shot.hit=false;
  }
}

export function stepDuel(s,input,dt,emit=()=>{}) {
  if(s.outcome)return;dt=clamp(dt,0,.025);s.time+=dt;
  if(s.intro>0){s.intro-=dt;return;}
  s.elapsed+=dt;
  const [p,cpu]=s.fighters;
  p.guard=Boolean(input.guard)&&!p.action&&p.energy>1&&p.guardLock<=0;
  if(input.jump){jump(s,p,emit);input.jump=false;}
  if(input.skill)begin(s,p,'skill',emit);
  if(input.attack)begin(s,p,'attack',emit);
  const ai=brain(s,dt,emit);
  advanceFighter(s,p,cpu,Number(input.right)-Number(input.left),input.guard,dt,emit);
  advanceFighter(s,cpu,p,ai.move,ai.guard,dt,emit);
  const dx=cpu.x-p.x;
  if(Math.abs(dx)<58&&Math.abs(cpu.y-p.y)<69){
    const sign=dx===0?1:Math.sign(dx),n=(58-Math.abs(dx))*.5;
    p.x=clamp(p.x-sign*n,44,WORLD-44);cpu.x=clamp(cpu.x+sign*n,44,WORLD-44);
  }
  for(const shot of s.shots)advanceShot(s,shot,dt,emit);
  s.shots=s.shots.filter(q=>q.life>0&&q.x>-20&&q.x<WORLD+20);
  for(const e of s.fx)e.age+=dt;
  s.fx=s.fx.filter(e=>e.age<e.life);s.shake=Math.max(0,s.shake-dt*2);
  const target=Math.max(p.aura,cpu.aura);
  s.grade+=(clamp(target,0,1)-s.grade)*(1-Math.exp(-dt*4));
  if(!p.hp||!cpu.hp||s.elapsed>=TIME)finish(s);
}

const icons={
  left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',jump:'<path d="m5 12 7-7 7 7M12 5v14"/>',
  skill:'<path d="M19.4 14.3a8 8 0 1 1-.9-7c1.7 3.1.3 6.7-2.3 8-3.1 1.5-6.8-.4-6.9-3.3-.2-2.5 2.4-4 4.3-3 1.6.8 1.7 2.6.9 3.4"/>',
  attack:'<path d="m4 18 5-5m-2 7 5-5M7 11l3-5c1-2 3-1 3 0l1-2c1-1 3 0 2 2 2-1 3 0 2 2 2-.6 3 1 2 3l-3 6-5 2-5-5z"/>',
  guard:'<path d="m12 3 8 3v6c0 4.2-4.4 7.7-8 9-3.6-1.3-8-4.8-8-9V6zM8 12l2.6 2.7 5.5-5.8"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3.2"/>',play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  sound:'<path d="M3 10h4l5-4v12l-5-4H3zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute:'<path d="M3 10h4l5-4v12l-5-4H3zM16 9l5 6m0-6-5 6"/>'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyJ:'attack',KeyK:'skill',KeyL:'guard',ShiftLeft:'guard',ShiftRight:'guard'};
function loadStyles(){
  const href=new URL('./duel.css?v=4',import.meta.url).href;
  if(![...document.querySelectorAll('link[rel="stylesheet"]')].some(link=>link.href===href)){
    const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);
  }
}
function panel(p){
  return '<div class="kd-fighter '+(p.cpu?'kd-rival':'kd-player')+'" style="--tone:'+p.meta.color+'"><div class="kd-face"><img src="'+p.meta.avatar+'" alt=""></div><div class="kd-vitals"><div class="kd-name"><b>'+p.meta.shortName+'</b><small>'+(p.cpu?'对手':'玩家')+'</small></div><div class="kd-hp" role="progressbar" aria-label="'+p.meta.shortName+'体力" aria-valuemin="0" aria-valuemax="'+p.maxHp+'"><i></i></div><div class="kd-energy" role="progressbar" aria-label="'+p.meta.shortName+'查克拉" aria-valuemin="0" aria-valuemax="'+p.maxEnergy+'"><i></i></div><div class="kd-numbers"><span data-health></span><span data-energy></span><span data-energy-short aria-hidden="true"></span></div></div></div>';
}
function statNodes(box){
  return {hp:box.querySelector('.kd-hp'),energy:box.querySelector('.kd-energy'),hpBar:box.querySelector('.kd-hp i'),energyBar:box.querySelector('.kd-energy i'),
    healthText:box.querySelector('[data-health]'),energyText:box.querySelector('[data-energy]'),shortEnergy:box.querySelector('[data-energy-short]'),lastHp:-1,lastEnergy:-1};
}
function control(action,label){return '<button type="button" class="kd-key kd-'+action+'" data-duel-key="'+action+'" aria-label="'+label+'">'+icon(action)+'<span>'+label+'</span></button>';}

export function startDuel(host,{hero='naruto',opponent='kakashi',difficulty=0,build={},sound=true,onFinish=()=>{},onExit=()=>{},onSoundChange=()=>{}}={}) {
  loadStyles();
  let s=createDuel(hero,opponent,difficulty,build), ending=false, paused=false, dead=false;
  const [heroFoe,opFoe]=s.fighters,audio=gameSound(sound);
  let art=null,loading=true;
  const abort=new AbortController(),listen=(el,name,fn,options={})=>el.addEventListener(name,fn,{...options,signal:abort.signal});
  const root=document.createElement('section');root.className='kd kd-loading';root.tabIndex=-1;
  root.setAttribute('aria-label',heroFoe.meta.shortName+'对战'+opFoe.meta.shortName+'，木叶切磋场');
  root.innerHTML='<header class="kd-head">'+panel(heroFoe)+'<div class="kd-clock"><small>切磋场</small><b data-clock role="timer" aria-label="剩余秒数">75</b><span>'+DIFFICULTIES[s.level].name+'</span></div>'+panel(opFoe)+'<button type="button" class="kd-pause" aria-label="暂停切磋">'+icon('pause')+'</button></header>'+
    '<div class="kd-stage"><canvas aria-label="木叶忍者切磋场。使用方向键移动，J 体术，K 忍术，L 格挡，空格跳跃。"></canvas><div class="kd-event" role="status" hidden></div>'+
    '<div class="kd-center" aria-live="polite"><small>KONOHA DOJO</small><b>正在进入练习场…</b></div>'+
    '<div class="kd-retry" hidden><button type="button" data-reload>重新载入</button><button type="button" data-back>返回选人</button></div>'+
    '<div class="kd-skillbox"><span>'+icon('skill')+'<b>'+heroFoe.meta.skill+'</b></span><small data-ready>就绪</small></div>'+
    '<div class="kd-legend" aria-hidden="true"><span><kbd>← →</kbd> 移动</span><span><kbd>空格</kbd> 跳跃</span><span><kbd>J</kbd> 体术</span><span><kbd>K</kbd> 忍术</span><span><kbd>L</kbd> 格挡</span></div>'+
    '<div class="kd-pads"><div class="kd-dpad">'+control('left','向左')+control('right','向右')+'</div><div class="kd-actpad">'+control('guard','格挡')+control('jump','跳跃')+control('skill','忍术')+control('attack','体术')+'</div></div></div>'+
    '<div class="kd-shade" hidden><section role="dialog" aria-modal="true" aria-labelledby="kd-title" class="kd-dialog"><small>SPARRING PAUSED</small><h2 id="kd-title">切磋暂停</h2><p>'+heroFoe.meta.name+'　对阵　'+opFoe.meta.name+'</p><p class="kd-hint">'+styles[heroFoe.id].hint+'</p><button type="button" data-duel-menu="continue">'+icon('play')+'继续切磋</button><div><button type="button" data-duel-menu="restart">重新切磋</button><button type="button" data-duel-menu="exit">返回选人</button></div><button type="button" data-duel-menu="sound"></button></section></div>';
  host.replaceChildren(root);
  if(navigator.maxTouchPoints>0)root.classList.add('kd-touch');
  const $=q=>root.querySelector(q),stage=$('.kd-stage'), canvas=$('canvas'), c=canvas.getContext('2d',{alpha:false});
  if(!c){root.remove();throw new Error('Canvas 2D unavailable');}
  const clock=$('[data-clock]'),ready=$('[data-ready]'),call=$('.kd-event'),center=$('.kd-center'),pauseLayer=$('.kd-shade');
  const skillButton=$('.kd-skill'), skillLabel=skillButton.querySelector('span');
  const hud=[statNodes($('.kd-player')),statNodes($('.kd-rival'))];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view={w:760,h:390,floor:280,camera:0,scale:1,dpr:1,width:760,height:390,span:570};
  const keys=new Set(),pointers=new Map(),holds=neutral(),input=neutral(),taps={jump:0,attack:0,skill:0};
  let raf=0,previous=0,acc=0,timer=0,watch=null,lastCall='',lastSec=-1,lastReady='';
  function soundLabel(){const b=$('[data-duel-menu="sound"]');b.innerHTML=icon(sound?'sound':'mute')+'音效'+(sound?'已开':'已关');b.setAttribute('aria-pressed',String(sound));}
  function sync(){
    const current=new Set([...keys].map(code=>keyMap[code]).concat([...pointers.values()]));
    for(const key of Object.keys(holds))holds[key]=current.has(key);
    for(const b of root.querySelectorAll('[data-duel-key]'))b.classList.toggle('kd-held',current.has(b.dataset.duelKey));
  }
  function clear(){keys.clear();pointers.clear();taps.jump=taps.attack=taps.skill=0;sync();}
  function trigger(key){
    audio.unlock();
    if(Object.hasOwn(taps,key))taps[key]=.17;
  }
  function emit(name){audio.play(name);}
  function viewport(snap=false){
    const w=view.width,h=view.height,portrait=w<h*.92,[p,ai]=s.fighters;
    const separation=Math.abs(p.x-ai.x);
    const target=portrait?clamp(separation+234,450,760):760;
    view.span=snap?target:view.span+(target-view.span)*.105;
    view.span=Math.max(view.span,Math.min(WORLD,separation+130));
    view.scale=Math.min(w/view.span,h/290,2.25);
    view.w=w/view.scale;view.h=h/view.scale;
    if(view.w>=WORLD)view.camera=(WORLD-view.w)*.5;
    else{
      const middle=(p.x+ai.x-view.w)*.5;
      const eased=snap||reduced?middle:view.camera+(middle-view.camera)*.19;
      const min=Math.max(0,Math.max(p.x,ai.x)+43-view.w);
      const max=Math.min(WORLD-view.w,Math.min(p.x,ai.x)-43);
      view.camera=clamp(eased,min,max);
    }
    view.floor=view.h*(portrait?.722:.773);
  }
  function draw(){
    if(loading)return;
    c.setTransform(view.scale*view.dpr,0,0,view.scale*view.dpr,0,0);
    paintDuel(c,s,view,art,reduced);
  }
  function resize(){
    const r=stage.getBoundingClientRect();if(r.width<1||r.height<1)return;
    Object.assign(view,{width:r.width,height:r.height,dpr:Math.min(1.5,devicePixelRatio||1,Math.sqrt(1550000/(r.width*r.height)))});
    canvas.width=Math.round(r.width*view.dpr);canvas.height=Math.round(r.height*view.dpr);viewport(true);draw();
  }
  function bars(){
    for(let j=0;j<2;j++){
      const p=s.fighters[j],row=hud[j],hp=Math.ceil(p.hp),energy=Math.floor(p.energy);
      if(row.lastHp!==hp){row.hpBar.style.transform='scaleX('+hp/p.maxHp+')';row.hp.setAttribute('aria-valuenow',String(hp));row.healthText.textContent='体力 '+hp+'/'+p.maxHp;row.lastHp=hp;}
      if(row.lastEnergy!==energy){row.energyBar.style.transform='scaleX('+energy/p.maxEnergy+')';row.energy.setAttribute('aria-valuenow',String(energy));row.energyText.textContent='查克拉 '+energy;row.shortEnergy.textContent='气 '+energy;row.lastEnergy=energy;}
    }
    const sec=Math.max(0,Math.ceil(TIME-s.elapsed));
    if(sec!==lastSec){clock.textContent=sec;lastSec=sec;clock.classList.toggle('kd-low',sec<11);}
    const p=s.fighters[0],data=styles[p.id];
    const seconds=Math.ceil(p.specialCool*10)/10;
    const cool=seconds>0?seconds.toFixed(1)+'s':p.energy<data.specialCost?'恢复中':'就绪';
    if(cool!==lastReady){
      ready.textContent=cool;
      lastReady=cool;
      root.classList.toggle('kd-cooling',cool!=='就绪');
      skillLabel.textContent=cool==='就绪'?'忍术':cool;
      skillButton.style.setProperty('--recharged',Math.round(360*(1-p.specialCool/data.cool))+'deg');
    }
    const text=s.call&&s.call.until>s.time?s.call.text:'';
    if(text!==lastCall){lastCall=text;call.hidden=!text;call.textContent=text;call.classList.toggle('kd-threat',Boolean(s.call?.opponent));}
    if(!ending){
      center.hidden=s.intro<=0 && s.elapsed>.35;
      if(!center.hidden)center.querySelector('b').textContent=s.intro>0?'切磋准备':'开始！';
    }
  }
  function dispose(){
    if(dead)return;dead=true;abort.abort();watch?.disconnect();cancelAnimationFrame(raf);clearTimeout(timer);audio.close();root.remove();
  }
  function done(){
    if(ending)return;ending=true;clear();const result={...s.outcome};
    center.hidden=false;center.querySelector('small').textContent='KONOHA DOJO';center.querySelector('b').textContent=result.won?'切磋获胜！':'切磋结束';
    call.hidden=true;audio.play(result.won?'finish':'recover');timer=setTimeout(()=>{dispose();onFinish(result);},850);
  }
  function frame(now){
    if(dead)return;
    if(!paused&&!ending){
      if(previous)acc+=Math.min(.085,Math.max(0,(now-previous)/1000));
      while(acc>=1/120&&!s.outcome){
        Object.assign(input,holds);input.jump=taps.jump>0;input.attack=holds.attack||taps.attack>0;input.skill=holds.skill||taps.skill>0;
        stepDuel(s,input,1/120,emit);
        if(s.elapsed>0){
          taps.jump=0;
          taps.attack=Math.max(0,taps.attack-1/120);
          taps.skill=Math.max(0,taps.skill-1/120);
        }
        acc-=1/120;
      }
      viewport();bars();draw();if(s.outcome)done();
    }
    previous=now;raf=requestAnimationFrame(frame);
  }
  function pause(){
    if(loading||paused||ending||dead)return;paused=true;clear();previous=0;acc=0;audio.pause();pauseLayer.hidden=false;root.classList.add('kd-paused');$('[data-duel-menu="continue"]').focus({preventScroll:true});
  }
  function resume(){if(!paused||ending)return;paused=false;previous=0;pauseLayer.hidden=true;root.classList.remove('kd-paused');root.focus({preventScroll:true});audio.unlock();}
  function restart(){
    s=createDuel(hero,opponent,difficulty,build);lastCall='';call.hidden=true;lastSec=-1;lastReady='';clear();resume();viewport(true);bars();draw();audio.play('awakening');
  }
  listen($('.kd-pause'),'click',pause);
  listen(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(loading){
      if(e.code==='Escape'){dispose();onExit();}
      return;
    }
    if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)paused?resume():pause();return;}
    if(paused&&e.code==='Tab'){
      const options=[...pauseLayer.querySelectorAll('button')],first=options[0],last=options.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      return;
    }
    const key=keyMap[e.code];if(!key||paused||ending)return;
    if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&!e.target.dataset.duelKey)return;
    e.preventDefault();if(!e.repeat){keys.add(e.code);trigger(key);sync();}
  });
  listen(window,'keyup',e=>{if(keys.delete(e.code)){e.preventDefault();sync();}});
  for(const b of root.querySelectorAll('[data-duel-key]')){
    const key=b.dataset.duelKey;
    listen(b,'pointerdown',e=>{if(paused||ending||e.button!==0)return;e.preventDefault();b.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,key);trigger(key);sync();});
    listen(b,'pointermove',e=>{
      if(!pointers.has(e.pointerId)||!['left','right'].includes(key))return;
      const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-duel-key]')?.dataset.duelKey;
      if(over==='left'||over==='right'){pointers.set(e.pointerId,over);sync();}
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(b,type,e=>{if(pointers.delete(e.pointerId))sync();});
    listen(b,'click',e=>{
      if(e.detail||paused||ending)return;trigger(key);
      if(['left','right','guard'].includes(key)){
        pointers.set('assist',key);sync();setTimeout(()=>{if(!dead){pointers.delete('assist');sync();}},180);
      }
    });
  }
  listen(pauseLayer,'click',e=>{
    const action=e.target.closest('[data-duel-menu]')?.dataset.duelMenu;
    if(action==='continue')resume();
    if(action==='restart')restart();
    if(action==='sound'){sound=!sound;audio.setEnabled(sound);soundLabel();onSoundChange(sound);}
    if(action==='exit'){dispose();onExit();}
  });
  listen(window,'resize',resize);listen(window,'blur',pause);
  listen(document,'visibilitychange',()=>{if(document.hidden)pause();});listen(root,'contextmenu',e=>e.preventDefault());
  watch=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;watch?.observe(stage);
  async function enterArena(){
    $('.kd-retry').hidden=true;
    center.querySelector('b').textContent='正在进入练习场…';
    art=arenaArt(heroFoe.id,opFoe.id);
    try{
      const timeout=new Promise((_,reject)=>{timer=setTimeout(reject,12000);});
      await Promise.race([art.ready,timeout]);
    }catch{
      if(dead)return;
      center.querySelector('b').textContent='练习场暂未载入';
      $('.kd-retry').hidden=false;
      $('[data-reload]').focus({preventScroll:true});
      return;
    }finally{clearTimeout(timer);}
    if(dead)return;
    loading=false;
    root.classList.remove('kd-loading');
    bars();resize();root.focus({preventScroll:true});
    if(document.hidden)pause();
    else audio.play('awakening');
    raf=requestAnimationFrame(frame);
  }
  listen($('[data-reload]'),'click',enterArena);
  listen($('[data-back]'),'click',()=>{dispose();onExit();});
  soundLabel();resize();root.focus({preventScroll:true});audio.unlock();enterArena();
  return dispose;
}
