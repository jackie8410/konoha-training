import {levelFor, floorAt} from './levels.js?v=4';
import {fighterFor} from '../roster.js?v=4';

const runSpeed=265, gravity=1190;
const approach=(n,target,amount)=>n<target?Math.min(target,n+amount):Math.max(target,n-amount);
const bounded=(value,min,max)=>Math.max(min,Math.min(max,value));

const techniques={
  naruto:{speed:515,range:324,bigSpeed:630,bigRange:635,colors:['#9dfff3','#fff2a1','#c8fff0'],pace:1,jump:1},
  kakashi:{speed:880,range:368,bigSpeed:1060,bigRange:607,colors:['#d8dcff','#8dd8ff','#fafaff'],pace:1.045,jump:1.015,dash:[19,45],chargedPierce:1},
  guy:{speed:455,range:146,bigSpeed:565,bigRange:279,colors:['#c5ffab','#f4ffb9','#62e0a7'],pace:1.085,jump:1.045,dash:[27,62]},
  minato:{speed:935,range:283,bigSpeed:1210,bigRange:550,colors:['#fffce5','#ffc62e','#fff698'],pace:1.09,jump:1.01,dash:[30,79]},
  hashirama:{speed:465,range:339,bigSpeed:560,bigRange:585,colors:['#64fbc2','#d9ff8e','#b5f4bd'],pace:1,jump:1.01,chargedPierce:1},
  wukong:{speed:580,range:300,bigSpeed:705,bigRange:567,colors:['#ffe481','#ff9d65','#fff7c6'],pace:1.035,jump:1.065},
  nezha:{speed:640,range:305,bigSpeed:744,bigRange:532,colors:['#ff756c','#ffd883','#fff3de'],pace:1.075,jump:1.035,chargedPierce:1},
  erlang:{speed:1015,range:395,bigSpeed:1230,bigRange:669,colors:['#a6ccff','#dec2ff','#fff6ff'],pace:1.015,jump:1.015,chargedPierce:2}
};
const tier=value=>bounded(Math.floor(Number(value)||0),0,3);

export function newRun(mission,hero='naruto',build={}) {
  const fighter=fighterFor(hero), techniquesForHero=techniques[fighter.id];
  const base=levelFor(mission);
  const level=base.type==='seal'?{...base,intro:'面向发光的封印，使用'+fighter.skill+'点亮它！'}:base;
  return {
    mission,level,hero:fighter.id,fighter,technique:techniquesForHero,
    power:tier(build?.power),gear:tier(build?.gear),clock:0,elapsed:0,camera:0,flag:-1,collected:0,broken:0,falls:0,
    player:{x:70,y:0,vx:0,vy:0,face:1,jumps:0,onGround:true,coyote:.12,stride:0,cast:0,flash:0,squash:0},
    items:level.items.map(([x,y])=>({x,y,got:false})),
    dummies:level.training.map(x=>({x,broken:false})),shots:[],particles:[],
    cooldown:0,respawning:0,shake:0,result:null,echo:null,lunge:0,lungeDirection:1,castBuffer:0,
    charge:0,castHeld:0,castArmed:false,wasCasting:false,awakened:false,
    cloak:0,castFlare:0,lighting:.62,manifestations:[],impacts:[],
    surfaces:[...level.ground,...level.ledges],dust:0
  };
}

function burst(s,x,y,kind,count,colors,size=4) {
  for(let i=0;i<count;i++){
    const angle=2*Math.PI*i/count+(Math.random()-.5)*.38;
    const speed=35+Math.random()*83, life=.26+Math.random()*.38;
    s.particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed+15,life,max:life,
      type:kind,color:colors[i%colors.length],size:size*(.55+Math.random()*.75),spin:(Math.random()-.5)*13});
  }
}

function ring(s,x,y,color,size) {
  s.particles.push({x,y,vx:0,vy:0,life:.34,max:.34,type:'ring',color,size,spin:0});
}

function collect(s,item,onEvent) {
  item.got=true;s.collected++;
  const aqua=s.level.type==='seal';
  burst(s,item.x,item.y,'star',12,aqua?['#afffed','#68d8e5','#f7ffdf']:['#fff3ad','#edb13e','#fff8db'],5.3);
  ring(s,item.x,item.y,aqua?'#b3ffea':'#fff0ad',18);
  onEvent('pickup');
}

const chargeStart=.22, minimumRelease=.43, fullHold=.86;

export function cancelCharge(s,keepBuffer=false) {
  s.charge=0;s.castHeld=0;s.castArmed=false;s.wasCasting=false;
  if(!keepBuffer)s.castBuffer=0;
}

function cast(s,onEvent,power=0) {
  const p=s.player;
  s.castBuffer=0;
  p.cast=power?(s.hero==='naruto'?.59:.83):.35;
  s.cooldown=(power?.69:.48)*(1-s.power*.045);s.castFlare=power?.45:.20;
  const style=s.technique;
  const x=p.x+p.face*(s.hero==='guy'?32:39),y=p.y+(s.hero==='guy'?36:52);
  const speed=power?style.bigSpeed*(.88+power*.12):style.speed;
  const range=(power?style.bigRange*(.86+power*.14):style.range)*(1+s.power*.12);
  const lifetime=range/speed;
  let vy=0, target;
  if(s.level.type==='seal') {
    const ahead=s.items.filter(item=>!item.got && (item.x-p.x)*p.face>=-6 && (item.x-x)*p.face<range+5 && Math.abs(item.y-y)<(power?123:88));
    ahead.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
    target=ahead[0];
    if(target)vy=bounded((target.y-y)*speed/Math.max(25,Math.abs(target.x-x)),-speed*.8,speed*.8);
  }
  s.shots.push({x,y,vy,speed,power,hero:s.hero,tier:s.power,face:p.face,life:lifetime,age:0,
    origin:p.x,targetY:target?.y,pierce:(power?style.chargedPierce||0:0)+(s.power>=2?1:0)});
  if(style.dash){
    s.lunge=style.dash[Number(Boolean(power))];
    // A stationary cast at the edge must not push a player off their platform.
    if(p.onGround){
      const surface=s.surfaces.find(([a,b,h])=>h===p.y && p.x>=a-4 && p.x<=b+4);
      if(surface){
        const edge=p.face>0?surface[1]:surface[0];
        s.lunge=Math.min(s.lunge,Math.max(0,(edge-p.x)*p.face-2));
      }
    }
    s.lungeDirection=p.face;
    if(s.hero==='minato' && s.lunge>0){
      s.echo={...p,life:.26,flash:0,cast:0};
      ring(s,p.x,p.y+41,style.colors[0],26);
    }
  }
  burst(s,x,y,'star',(power?13:5)+s.power,style.colors,(power?5:3.3)+s.power*.25);
  if(power){
    s.cloak=2.8;s.shake=Math.max(s.shake,.35+power*.35);
    for(let i=0;i<(s.hero==='naruto'?2:0);i++){
      const life=.48+i*.12;
      s.manifestations.push({...p,x:p.x+p.face*(i===0?-28:25),y:p.y+3+i*9,
        age:0,max:life,side:i===0?-1:1,pose:i===0?1:4,cast:0,flash:0,squash:0});
    }
    for(let i=0;i<3;i++)ring(s,p.x-p.face*(4+i*8),p.y+2+i*2,s.hero==='naruto'?'#ffd874':style.colors[0],16+i*7);
  }
  onEvent(power?'chargedCast':'cast',{power});
}

function castInput(s,input,dt,onEvent) {
  const held=Boolean(input.cast), pressed=Boolean(input.castTap)||(held&&!s.wasCasting);
  input.castTap=false;
  if(pressed && !s.wasCasting){
    if(s.cooldown<=0)cast(s,onEvent);
    else if(s.cooldown<=.12)s.castBuffer=.125;
    s.castArmed=held;s.castHeld=0;s.charge=0;
  }
  if(s.castBuffer>0){
    s.castBuffer=Math.max(0,s.castBuffer-dt);
    if(s.cooldown<=0){cast(s,onEvent);s.castBuffer=0;}
  }
  if(held && s.castArmed){
    const old=s.castHeld;s.castHeld+=dt;
    s.charge=bounded((s.castHeld-chargeStart)/(fullHold-chargeStart),0,1);
    if(old<chargeStart && s.castHeld>=chargeStart)onEvent('chargeStart');
    if(s.charge>0)s.player.cast=Math.max(s.player.cast,.19);
    if(s.castHeld>=fullHold){
      cast(s,onEvent,1);
      s.castArmed=false;s.charge=0;
    }
  }else if(held && !s.castArmed && s.castHeld>=fullHold && s.cooldown<=0){
    cast(s,onEvent);s.cooldown=.7;
  }else if(!held && s.wasCasting){
    if(s.castArmed && s.castHeld>=minimumRelease)cast(s,onEvent,.45+.55*s.charge);
    else if(s.castArmed && s.castHeld>=chargeStart)onEvent('chargeCancel');
    cancelCharge(s,true);
  }
  s.wasCasting=held;
}

function impact(s,x,y,shot,onEvent,air=false){
  const {face,power}=shot,life=power?(air?.49:.63):(air?.24:.36);
  if(!air&&shot.pierce>0)shot.pierce--;
  else if(shot.hero==='nezha' && !shot.returning){
    shot.returning=true;
    shot.life=1.15;
    shot.targetY=undefined;
  }
  else {shot.life=0;shot.spent=true;}
  s.impacts.push({x,y,face,power,hero:s.hero,tier:s.power,age:0,life,seed:(s.clock*37+x*.073)%10,air});
  if(!air||power){
    burst(s,x,y,'star',power?13:7,s.technique.colors,power?5:3.8);
    s.shake=Math.max(s.shake,power?(air?.42:1):.34);
    onEvent('chakraImpact',{power,air});
  }
}

function projectiles(s,dt,onEvent) {
  for(const shot of s.shots){
    if(shot.life<=0)continue;
    const old=shot.age===0?shot.origin:shot.x;
    if(shot.returning){
      const dx=s.player.x-shot.x,dy=s.player.y+45-shot.y;
      if(Math.abs(dx)<16 || shot.life<dt){shot.life=0;continue;}
      shot.face=Math.sign(dx);
      shot.vy=bounded(dy*shot.speed/Math.abs(dx),-680,680);
    }
    shot.x+=shot.face*shot.speed*dt;shot.y+=shot.vy*dt;shot.life-=dt;shot.age+=dt;
    if(shot.targetY!==undefined && (shot.targetY-shot.y)*shot.vy<=0){
      shot.y=shot.targetY;shot.vy=0;shot.targetY=undefined;
    }
    const reach=15+s.power*4+(s.hero==='guy'?8:0);
    const min=Math.min(old,shot.x)-reach, max=Math.max(old,shot.x)+reach;
    if(s.level.type==='seal'){
      for(const item of s.items){
        const close=Math.abs(item.x-shot.origin)<64;
        const tolerance=(close?72:38)+shot.power*15+s.power*4;
        if(!item.got && item.x>=min-7 && item.x<=max+7 && Math.abs(item.y-shot.y)<tolerance){
          collect(s,item,onEvent);impact(s,item.x,item.y,shot,onEvent);break;
        }
      }
    }
    if(shot.life<=0){
      if(!shot.spent)impact(s,shot.x,shot.y,shot,onEvent,true);
      continue;
    }
    for(const prop of s.dummies){
      const base=floorAt(s.level,prop.x);
      if(prop.broken || prop.x<min-5 || prop.x>max+5 || Math.abs(base+36-shot.y)>37+shot.power*15+s.power*4)continue;
      prop.broken=true;s.broken++;
      burst(s,prop.x,base+37,'splinter',14,['#a77c4a','#e3bb79','#826343'],7);
      ring(s,prop.x,base+36,'#adf6eb',21);onEvent('wood');impact(s,prop.x,base+37,shot,onEvent);break;
    }
  }
  s.shots=s.shots.filter(shot=>shot.life>0);
}

function recover(s,v,onEvent) {
  s.falls++;
  const p=s.player, x=s.flag<0?70:s.level.flags[s.flag];
  Object.assign(p,{x,y:floorAt(s.level,x),vx:0,vy:0,face:1,jumps:0,onGround:true,coyote:.12,flash:1.1,cast:0});
  s.respawning=.28;s.shots.length=0;s.particles.length=0;s.manifestations.length=0;s.impacts.length=0;s.echo=null;s.cloak=0;s.castFlare=0;s.lunge=0;cancelCharge(s);
  s.camera=bounded(x-v.w*.28,0,Math.max(0,s.level.finish+160-v.w));
  ring(s,x,p.y+25,'#e7f1b7',24);onEvent('recover');
}

function motion(s,input,dt,onEvent) {
  const p=s.player;
  const direction=Number(Boolean(input.right))-Number(Boolean(input.left));
  p.vx=approach(p.vx,direction*runSpeed*s.technique.pace*(1+.025*s.gear),(direction?1750:2100)*(1+.11*s.gear)*dt);
  if(direction)p.face=direction;
  p.coyote=p.onGround?.115+s.gear*.012:Math.max(0,p.coyote-dt);
  if(input.jump>0){
    input.jump=Math.max(0,input.jump-dt);
    if(p.onGround || p.coyote>0 || p.jumps<2){
      const grounded=p.onGround||p.coyote>0;
      p.jumps=grounded?1:2;p.vy=(grounded?458:404)*s.technique.jump*(1+.035*s.gear);p.onGround=false;p.coyote=0;input.jump=0;
      burst(s,p.x,p.y+4,grounded?'dust':'star',grounded?5:9,grounded?['#d1c7a4','#c2b899']:s.technique.colors,4.1);
      if(!grounded){
        s.echo={...p,x:p.x-p.face*10,y:p.y-5,life:.34,flash:0,cast:0};
        burst(s,p.x-p.face*8,p.y+15,'dust',8,['#fff1cc','#f1d5a0','#e0e3c0'],6.5);
        ring(s,p.x,p.y+7,s.technique.colors[0],18);
      }
      onEvent(grounded?'jump':'double');
    }
  }
  castInput(s,input,dt,onEvent);
  const previousY=p.y, wasGrounded=p.onGround, previousV=p.vy;
  const stride=Math.min(s.lunge,dt*(s.hero==='minato'?1240:520));
  s.lunge-=stride;
  p.x=bounded(p.x+p.vx*dt+s.lungeDirection*stride,14,s.level.finish+45);p.vy-=gravity*dt;p.y+=p.vy*dt;
  p.onGround=false;
  if(p.vy<=0){
    let surface=-Infinity;
    for(const [x0,x1,h] of s.surfaces) {
      if(p.x<x0-4||p.x>x1+4||previousY<h-.005||p.y>h)continue;
      surface=Math.max(surface,h);
    }
    if(surface>-Infinity) {
      p.y=surface;p.vy=0;p.jumps=0;p.onGround=true;p.coyote=.115;
      if(!wasGrounded && previousV<-245){
        p.squash=.14;
        burst(s,p.x,p.y+2,'dust',5,['#c4bd9d','#e4d8b5'],3.4);
        onEvent('land');
      }
    }
  }
  p.stride+=Math.abs(p.vx)*dt*.075;
  s.dust-=dt;
  if(p.onGround && Math.abs(p.vx)>130 && s.dust<=0){
    s.dust=.14;
    const life=.25+Math.random()*.14;s.particles.push({x:p.x-p.face*7,y:p.y+2,vx:-p.face*(14+Math.random()*14),vy:10,life,max:life,type:'dust',color:'#d3c8a7',size:3.4,spin:0});
  }
}

export function step(s,input,dt,v,onEvent=()=>{}) {
  if(s.result)return;
  dt=Math.max(0,Math.min(.025,dt));s.clock+=dt;s.elapsed+=dt;
  if(!s.awakened){s.awakened=true;onEvent('awakening');}
  s.cloak=Math.max(0,s.cloak-dt);s.castFlare=Math.max(0,s.castFlare-dt);
  s.manifestations=s.manifestations.filter(e=>e.age<e.max);
  for(const manifest of s.manifestations){manifest.age+=dt;}
  s.impacts=s.impacts.filter(e=>e.age<e.life);
  for(const hit of s.impacts){hit.age+=dt;}
  if(s.echo){s.echo.life-=dt;s.echo.y-=26*dt;if(s.echo.life<=0)s.echo=null;}
  const p=s.player;
  p.cast=Math.max(0,p.cast-dt);p.flash=Math.max(0,p.flash-dt);p.squash=Math.max(0,p.squash-dt);
  s.cooldown=Math.max(0,s.cooldown-dt);s.shake=Math.max(0,s.shake-dt*2.3);
  if(s.respawning>0)s.respawning-=dt;else motion(s,input,dt,onEvent);
  projectiles(s,dt,onEvent);
  const impactLight=s.impacts.reduce((light,hit)=>Math.max(light,(1-hit.age/hit.life)*hit.power),0);
  const targetLight=Math.max(bounded((1.65-s.clock)/.84,0,.62),s.charge*.94,bounded(s.cloak/1.05,0,.85),impactLight);
  s.lighting+=(targetLight-s.lighting)*(1-Math.exp(-dt*(targetLight>s.lighting?8:3.4)));
  if(s.level.type!=='seal'){
    for(const item of s.items){
      if(!item.got && Math.abs(item.x-p.x)<26 && Math.abs(item.y-(p.y+37))<36)collect(s,item,onEvent);
    }
  }
  s.particles=s.particles.filter(q=>q.life>0);
  for(const q of s.particles){
    q.life-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;
    if(q.type==='splinter')q.vy-=220*dt;
    else if(q.type==='star')q.vy-=95*dt;
  }
  const next=s.flag+1;
  if(next<s.level.flags.length && p.x>=s.level.flags[next] && p.y>=-2){
    s.flag=next;onEvent('flag');
  }
  if(p.y < -112){recover(s,v,onEvent);input.jump=0;}
  const cameraTarget=bounded(p.x-v.w*.29,0,Math.max(0,s.level.finish+160-v.w));
  s.camera+=(cameraTarget-s.camera)*(1-Math.exp(-dt*6.5));
  if(p.x>=s.level.finish && p.y>=-2){
    const ratio=s.collected/s.items.length;
    const stars=ratio===1?3:(ratio>=.5?2:1);
    const time=Math.max(1,Math.round(s.elapsed));
    s.result={score:400+s.collected*100+s.broken*35+stars*100,time,stars,collected:s.collected};
    onEvent('finish',s.result);
  }
}
