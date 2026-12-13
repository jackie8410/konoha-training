import {combatArt,hasImage,projectile,impactArt} from './vfx.js?v=2';
import {fighterFor} from '../roster.js?v=3';

const TAU=2*Math.PI;
const palettes={naruto:['#ffce55','#67f4ff','#fff3ad'],kakashi:['#6ba4ff','#9df5ff','#f3fbff'],guy:['#69cf83','#bcff84','#f0ffca']};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const cache=new Map();
function load(src){if(!cache.has(src)){const image=new Image();image.decoding='async';image.src=src;cache.set(src,image);}return cache.get(src);}
export function arenaArt(a,b){
  return {back:load(new URL('../assets/duel-arena.webp',import.meta.url).href),
    fallback:load(new URL('../assets/village-scene.webp',import.meta.url).href),
    actors:Object.fromEntries([a,b].map(id=>[id,load(fighterFor(id).sprite)])),fx:combatArt()};
}
function line(c,points,color,width){
  c.beginPath();c.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function oval(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fill();}
function arc(c,x,y,rx,ry,rot,a,b,color,width){
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),rot,a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function poly(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function diamond(c,x,y,wx,wy,color){poly(c,[[x-wx,y],[x,y-wy],[x+wx,y],[x,y+wy]],color);}
function glow(c,x,y,r,color,ratio=1){c.save();c.translate(x,y);c.scale(1,ratio);const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(95,170,210,0)');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();}
function crescent(c,x,y,r,h,rot,start,span,color,w){
  c.save();c.translate(x,y);c.rotate(rot);const points=[],inner=[];
  for(let i=0;i<=22;i++){
    const u=i/22,a=start+span*u,k=Math.sin(u*Math.PI)*w;
    points.push([Math.cos(a)*(r+k),Math.sin(a)*(h+k*.62)]);inner.unshift([Math.cos(a)*(r-k),Math.sin(a)*(h-k*.62)]);
  }
  poly(c,points.concat(inner),color);c.restore();
}
function bolt(c,x,y,toX,toY,seed,t,strength=1) {
  const pts=[[x,y]],dx=toX-x,dy=toY-y,len=Math.hypot(dx,dy)||1;
  for(let i=1;i<8;i++){
    const u=i/8,jitter=Math.sin(u*Math.PI)*Math.sin(seed*7+i*13+t*10)*7.6*strength;
    pts.push([x+dx*u-dy/len*jitter,y+dy*u+dx/len*jitter]);
  }
  pts.push([toX,toY]);line(c,pts,'#346fb5',4*strength+.3);line(c,pts,'#76ecff',2.5*strength+.2);line(c,pts,'#f1ffff',.95*strength+.2);
}
function cover(c,image,v){
  const scale=Math.max(v.w/image.naturalWidth,v.h/image.naturalHeight);
  const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
  const x=(v.w-w)*.50, y=clamp(v.floor-h*.74,v.h-h,0);
  c.drawImage(image,x,y,w,h);
}
function scene(c,s,v,art,reduced){
  const bg=hasImage(art.back)?art.back:art.fallback;
  if(hasImage(bg))cover(c,bg,v);
  else{
    const sky=c.createLinearGradient(0,0,0,v.h);sky.addColorStop(0,'#688c9c');sky.addColorStop(.64,'#c9b68b');sky.addColorStop(1,'#867a60');c.fillStyle=sky;c.fillRect(0,0,v.w,v.h);
  }
  const veil=c.createLinearGradient(0,0,0,v.h);
  veil.addColorStop(0,'rgba(13,25,40,.16)');veil.addColorStop(.5,'rgba(24,31,36,.03)');veil.addColorStop(1,'rgba(18,28,34,.25)');c.fillStyle=veil;c.fillRect(0,0,v.w,v.h);
  if(s.grade>.02){c.fillStyle='rgba(17,34,65,'+(s.grade*(reduced?.19:.34))+')';c.fillRect(0,0,v.w,v.h);}
  if(!reduced)for(let i=0;i<9;i++){
    const x=(i*119+s.time*(6+i%3)-v.camera*.061)%(v.w+40)-10,y=v.floor*(.13+(i*41%67)/100)+Math.sin(s.time*.88+i)*4;
    c.save();c.translate(x,y);c.rotate(Math.sin(s.time*.9+i));poly(c,[[-3,0],[0,-1],[3,0],[0,1.4]],i%2?'rgba(255,222,136,.65)':'rgba(222,166,84,.64)');c.restore();
  }
}
function sprite(c,p,art,pose,size,bob,lean,alpha=1){
  const normal=art.actors[p.id],gold=p.id==='naruto'&&p.aura>.37&&hasImage(art.fx.goldActions);
  const sheet=gold?art.fx.goldActions:normal;
  c.save();c.globalAlpha*=alpha;c.translate(p.x,-p.y+bob);c.scale(p.face,1);c.rotate(lean);
  if(hasImage(sheet)){
    const sw=sheet.naturalWidth/6,anchor=pose===5?({kakashi:94,guy:84,naruto:128}[p.id]):128;
    c.drawImage(sheet,pose*sw,0,sw,sheet.naturalHeight,-size*anchor/256,-size*250/256,size,size);
  }else{
    oval(c,0,-69,14,17,'#d8aa7f');poly(c,[[-15,-52],[14,-55],[22,-17],[-16,-18]],p.id==='guy'?'#476c49':p.id==='kakashi'?'#526574':'#de843c');
    line(c,[[-8,-19],[-11,-3]],'#33434b',8);line(c,[[7,-20],[13,-3]],'#34444b',8);
  }
  c.restore();
}
function frost(c,p,phase,t,level,reduced){
  const strength=.55+.45*phase;
  c.save();c.translate(p.x,-p.y);c.scale(p.face,1);const x=63,y=-59;
  glow(c,x,y,25+level*2,'rgba(113,217,255,.71)');
  diamond(c,x,y,8+level,6,'#f3ffff');
  for(let i=0;i<(reduced?2:5);i++){
    const a=(reduced?0:t*1.9)+i*TAU/5;
    bolt(c,x,y,x+Math.cos(a)*(19+9*phase+level*2),y+Math.sin(a)*(19+6*phase),i+p.x,reduced?0:t,.62*strength);
  }
  c.restore();
}
function cyclone(c,p,age,t,power,reduced){
  c.save();c.translate(p.x,-p.y-40);c.scale(p.face,1);
  const rad=53+power*3,rot=reduced?0:t*7;
  glow(c,8,0,rad+4,'rgba(144,236,110,.26)',.62);
  for(let j=0;j<(reduced?2:4);j++){
    const a=rot+j*1.68; crescent(c,5,-5+j*6,rad-j*7,19+j*3,-.33,a,3.5,j%2?'#d9ff9c':'#77cc81',2.8-j*.38);
  }
  if(!reduced)for(let k=0;k<6;k++){
    const a=k*TAU/6+t*3,xx=Math.cos(a)*(rad*.94+2),yy=Math.sin(a)*24;
    poly(c,[[xx-4,yy+2],[xx+.5,yy-3],[xx+6,yy-2],[xx+1,yy+2]],'#d6e8a0');
  }
  c.restore();
}
function actorArt(c,s,p,art,reduced){
  const t=s.time,a=p.action,palette=palettes[p.id],run=Math.abs(p.vx)>17&&p.ground&&!a;
  const stage=a?a.age-a.pre:0, active=a&&stage>=0&&stage<a.span;
  const pose=p.guard?4:a?.kind==='skill'?(p.id==='guy'&&stage<0?4:5):a?.kind==='attack'?(stage<0?0:3):!p.ground?4:run?[1,2,3,2][Math.floor(p.stride*2/Math.PI)%4]:0;
  const size=(p.id==='guy'?139:p.id==='kakashi'?138:134),idle=run?-Math.abs(Math.sin(p.stride))*2.3:Math.sin(t*2.5+p.x)*.48;
  const bob=p.guard?3:idle;let lean=p.stun>0?-.105:a?.kind==='attack'&&active?.12:p.guard?-.085:0;
  const shadow=Math.max(9,28-p.y*.12);
  oval(c,p.x,1.7,shadow,5,'rgba(38,39,38,.39)');
  if(p.gear>0||p.aura>.02){
    c.save();c.globalAlpha=.22+p.gear*.1+p.aura*.22;glow(c,p.x,1,38+p.gear*4,palette[0],.21);c.restore();
    if(p.gear>0)for(let i=0;i<p.gear;i++)arc(c,p.x,0,25+i*3,4.1+i*.7,0,.22,2.83,'rgba(255,222,122,.68)',1);
  }
  if(a?.kind==='skill'&&stage<0){
    const f=a.age/a.pre;
    c.save();c.globalAlpha=.27+.48*f;glow(c,p.x,-p.y-55,39+f*19,palette[0],1.17);c.restore();
    if(!reduced)for(let i=0;i<5;i++){
      const angle=t*2+i*TAU/5,r=35+(1-f)*20;
      diamond(c,p.x+Math.cos(angle)*r,-p.y-48+Math.sin(angle)*r*.85,2.3,3.8,palette[1]);
    }
  }
  if(!reduced)for(const tr of p.dashTrace){
    const f=tr.life/.18;sprite(c,{...p,x:tr.x,y:tr.y,face:tr.face},art,pose,size,bob,lean,.32*f);
  }
  if(p.id==='kakashi'&&active&&a.kind==='skill'){
    c.save();c.translate(p.x,-p.y-55);c.scale(p.face,1);
    for(let i=0;i<(reduced?1:4);i++)bolt(c,23,-3,-40-i*14,i*7-13,2+i,reduced?0:t,.7+i*.10);
    c.restore();
  }
  if(p.flash>0 && !reduced)lean-=.05*Math.sin((.22-p.flash)*24);
  sprite(c,p,art,pose,size,bob,lean);
  if(p.guard||p.shield>0){
    c.save();c.translate(p.x,-p.y-45);c.scale(p.face,1);const flash=p.shield/.29;
    glow(c,20,-1,23+flash*17,'rgba(115,226,241,.42)',1.35);
    crescent(c,6,-1,32+flash*4,47,.02,-1.15,2.25,flash>.1?'#f4f9ca':'#a7edf0',2+flash*2);
    c.restore();
  }
  if(a?.kind==='attack'&&active){
    const f=stage/a.span;c.save();c.translate(p.x,-p.y-50);c.scale(p.face,1);
    crescent(c,20,0,37+f*19,27,-.28,-1.15+f*.6,2.06,'#fff2bf',2.3);c.restore();
  }
  if(a?.kind==='skill'){
    if(p.id==='kakashi'&&stage<a.span)frost(c,p,stage<0?a.age/a.pre:1,t,p.power,reduced);
    if(p.id==='guy'&&active)cyclone(c,p,stage,t,p.power,reduced);
  }
  const labelY=-p.y-size*.85-13;
  c.save();c.translate(p.x,labelY);
  if(a&&p.cpu&&stage<0){
    const f=a.age/a.pre;
    oval(c,0,-4,10,10,'#673a29');arc(c,0,-4,10,10,0,-Math.PI/2,-Math.PI/2+TAU*f,'#ffd37e',2.7);
    c.fillStyle='#fff0c1';c.font='900 14px system-ui';c.textAlign='center';c.fillText('!',0,.5);
  }else{poly(c,[[-5,-5],[5,-5],[0,1]],p.cpu?'#ffa68a':'#91eff4');}
  c.restore();
  if(!p.cpu&&p.chain>=2&&p.chainTime>.5){
    c.save();c.translate(p.x-p.face*23,labelY-8);c.rotate(-.06);c.globalAlpha=Math.min(1,(p.chainTime-.5)*3);
    poly(c,[[-23,-13],[17,-13],[23,-2],[16,4],[-23,4]],'#283b42');
    c.fillStyle='#ffde91';c.font='bold 11px system-ui';c.textAlign='center';c.fillText(p.chain+' 连击',-2,0);c.restore();
  }
}
function hitArt(c,e,t,art,reduced){
  const u=clamp(e.age/e.life),f=1-u,colors=palettes[e.id];
  if(e.kind==='burst'&&e.id==='naruto'){impactArt(c,{...e,power:.38+e.power*.36},art.fx,reduced);return;}
  c.save();c.globalAlpha=f;c.translate(e.x,-e.y);c.scale(e.face,1);
  if(e.kind==='dust'){
    for(let i=0;i<4;i++)oval(c,(i-1.5)*(5+u*9),-u*(4+i%2*8),3+u*3,2+u*2,'#d5c7a3');
  }else if(e.kind==='block'){
    arc(c,0,0,15+25*u,17+28*u,-.17,-1.4,1.45,'#d4fff1',2.6*f+1.2);
    diamond(c,0,0,6*f,15*f,'#fff5d7');
  }else{
    const big=e.kind==='burst',r=(big?66:32)*(.45+.61*u);
    glow(c,0,0,r*1.12,big?colors[1]:'rgba(255,214,105,.58)');
    for(let i=0;i<(reduced?4:big?12:7);i++){
      const a=i*TAU/(big?12:7)+e.seed*.23,len=r*(.67+.25*Math.abs(Math.sin(i*8+e.seed))),d=r*(.14+u*.38);
      const dx=Math.cos(a),dy=Math.sin(a);
      poly(c,[[dx*d,dy*d],[dx*len*.64-dy*2.3,dy*len*.64+dx*2.3],[dx*len,dy*len],[dx*len*.56+dy*1.6,dy*len*.56-dx*1.6]],i%2?colors[2]:'#ffdc8b');
    }
    if(big&&e.id==='kakashi')for(let i=0;i<(reduced?2:4);i++){const a=i*TAU/4+e.seed;bolt(c,0,0,Math.cos(a)*r,Math.sin(a)*r,i,reduced?0:t,.77*f+.2);}
    if(big&&e.id==='guy')crescent(c,0,0,r,r*.65,-.35,u*4,4,'#b9f584',3*f+1);
    arc(c,0,0,r,r*.76,-.2,e.seed+u*2,e.seed+u*2+2.8,colors[2],1.4);
  }
  c.restore();
}
export function paintDuel(c,s,v,art,reduced){
  c.lineCap='round';c.lineJoin='round';scene(c,s,v,art,reduced);
  c.save();
  if(!reduced&&s.shake>.03)c.translate(Math.sin(s.time*81)*s.shake*2.6,Math.cos(s.time*79)*s.shake*1.5);
  c.translate(-v.camera,v.floor);
  arc(c,380,4,287,40,0,0,TAU,'rgba(251,224,165,.16)',1.6);
  arc(c,380,4,277,38.5,0,.12,3.18,'rgba(109,91,64,.16)',1);
  const [p,ai]=s.fighters;
  if(!p.action&&ai.action){actorArt(c,s,p,art,reduced);actorArt(c,s,ai,art,reduced);}
  else{actorArt(c,s,ai,art,reduced);actorArt(c,s,p,art,reduced);}
  for(const shot of s.shots)projectile(c,shot,s.time,art.fx,reduced);
  for(const e of s.fx)hitArt(c,e,s.time,art,reduced);
  c.restore();
}
