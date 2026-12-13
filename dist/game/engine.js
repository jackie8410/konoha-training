import {levelFor, floorAt} from './levels.js';

const runSpeed=265, gravity=1190;
const approach=(n,target,amount)=>n<target?Math.min(target,n+amount):Math.max(target,n-amount);
const bounded=(value,min,max)=>Math.max(min,Math.min(max,value));

export function newRun(mission) {
  const level=levelFor(mission);
  return {
    mission,level,clock:0,elapsed:0,camera:0,flag:-1,collected:0,broken:0,falls:0,
    player:{x:70,y:0,vx:0,vy:0,face:1,jumps:0,onGround:true,coyote:.12,stride:0,cast:0,flash:0,squash:0},
    items:level.items.map(([x,y])=>({x,y,got:false})),
    dummies:level.training.map(x=>({x,broken:false})),shots:[],particles:[],
    cooldown:0,respawning:0,shake:0,result:null,echo:null,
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

function cast(s,onEvent) {
  const p=s.player;
  p.cast=.38;s.cooldown=.7;
  const x=p.x+p.face*27,y=p.y+44;
  let vy=0;
  if(s.level.type==='seal') {
    const ahead=s.items.filter(item=>!item.got && (item.x-x)*p.face>0 && (item.x-x)*p.face<326 && Math.abs(item.y-y)<88);
    ahead.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
    if(ahead.length)vy=bounded((ahead[0].y-y)*515/Math.max(25,Math.abs(ahead[0].x-x)),-245,245);
  }
  s.shots.push({x,y,vy,face:p.face,life:.63});
  burst(s,x,y,'star',5,['#9dfff3','#c8fff0'],3.3);
  onEvent('cast');
}

function projectiles(s,dt,onEvent) {
  for(const shot of s.shots){
    if(shot.life<=0)continue;
    const old=shot.x;
    shot.x+=shot.face*515*dt;shot.y+=shot.vy*dt;shot.life-=dt;
    const min=Math.min(old,shot.x)-15, max=Math.max(old,shot.x)+15;
    if(s.level.type==='seal'){
      for(const item of s.items){
        if(!item.got && item.x>=min-7 && item.x<=max+7 && Math.abs(item.y-shot.y)<38){
          collect(s,item,onEvent);shot.life=0;break;
        }
      }
    }
    if(shot.life<=0)continue;
    for(const prop of s.dummies){
      const base=floorAt(s.level,prop.x);
      if(prop.broken || prop.x<min-5 || prop.x>max+5 || Math.abs(base+36-shot.y)>37)continue;
      prop.broken=true;s.broken++;s.shake=.5;shot.life=0;
      burst(s,prop.x,base+37,'splinter',14,['#a77c4a','#e3bb79','#826343'],7);
      ring(s,prop.x,base+36,'#adf6eb',21);onEvent('wood');break;
    }
  }
  s.shots=s.shots.filter(shot=>shot.life>0);
}

function recover(s,v,onEvent) {
  s.falls++;
  const p=s.player, x=s.flag<0?70:s.level.flags[s.flag];
  Object.assign(p,{x,y:floorAt(s.level,x),vx:0,vy:0,face:1,jumps:0,onGround:true,coyote:.12,flash:1.1,cast:0});
  s.respawning=.28;s.shots.length=0;s.particles.length=0;s.echo=null;
  s.camera=bounded(x-v.w*.28,0,Math.max(0,s.level.finish+160-v.w));
  ring(s,x,p.y+25,'#e7f1b7',24);onEvent('recover');
}

function motion(s,input,dt,onEvent) {
  const p=s.player;
  const direction=Number(input.right)-Number(input.left);
  p.vx=approach(p.vx,direction*runSpeed,(direction?1750:2100)*dt);
  if(direction)p.face=direction;
  p.coyote=p.onGround?.115:Math.max(0,p.coyote-dt);
  if(input.jump>0){
    input.jump=Math.max(0,input.jump-dt);
    if(p.onGround || p.coyote>0 || p.jumps<2){
      const grounded=p.onGround||p.coyote>0;
      p.jumps=grounded?1:2;p.vy=grounded?458:404;p.onGround=false;p.coyote=0;input.jump=0;
      burst(s,p.x,p.y+4,grounded?'dust':'star',grounded?5:9,grounded?['#d1c7a4','#c2b899']:['#87ded6','#e5fae1'],4.1);
      if(!grounded){
        s.echo={...p,x:p.x-p.face*10,y:p.y-5,life:.34,flash:0,cast:0};
        burst(s,p.x-p.face*8,p.y+15,'dust',8,['#fff1cc','#f1d5a0','#e0e3c0'],6.5);
        ring(s,p.x,p.y+7,'#9be2d8',18);
      }
      onEvent(grounded?'jump':'double');
    }
  }
  if((input.cast||input.castTap) && s.cooldown<=0){cast(s,onEvent);input.castTap=false;}
  else input.castTap=false;
  const previousY=p.y, wasGrounded=p.onGround, previousV=p.vy;
  p.x=bounded(p.x+p.vx*dt,14,s.level.finish+45);p.vy-=gravity*dt;p.y+=p.vy*dt;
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
  if(s.echo){s.echo.life-=dt;s.echo.y-=26*dt;if(s.echo.life<=0)s.echo=null;}
  const p=s.player;
  p.cast=Math.max(0,p.cast-dt);p.flash=Math.max(0,p.flash-dt);p.squash=Math.max(0,p.squash-dt);
  s.cooldown=Math.max(0,s.cooldown-dt);s.shake=Math.max(0,s.shake-dt*2.3);
  if(s.respawning>0)s.respawning-=dt;else motion(s,input,dt,onEvent);
  projectiles(s,dt,onEvent);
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
