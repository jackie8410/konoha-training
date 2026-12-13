const TAU=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));
let shared;

function imageAsset(name) {
  const image=new Image();image.decoding='async';image.src=new URL('../assets/'+name,import.meta.url).href;return image;
}
function softDisc(stops) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
  const c=canvas.getContext('2d'),g=c.createRadialGradient(80,80,0,80,80,80);
  for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(0,0,160,160);return canvas;
}
export function combatArt() {
  if(shared)return shared;
  let cells,goldActions;
  shared={
    get cells(){return cells??=imageAsset('chakra-effects.webp');},
    get goldActions(){return goldActions??=imageAsset('naruto-chakra-actions.webp');},
    gold:softDisc([[0,'rgba(255,252,188,.98)'],[.15,'rgba(255,206,52,.94)'],[.46,'rgba(255,158,13,.53)'],[.75,'rgba(246,104,18,.2)'],[1,'rgba(236,104,18,0)']]),
    ice:softDisc([[0,'rgba(240,255,255,1)'],[.19,'rgba(129,255,255,.98)'],[.43,'rgba(18,206,255,.78)'],[.7,'rgba(38,124,255,.3)'],[1,'rgba(24,124,250,0)']]),
    mint:softDisc([[0,'rgba(243,255,186,.93)'],[.28,'rgba(153,254,160,.73)'],[.64,'rgba(51,195,134,.28)'],[1,'rgba(36,180,126,0)']]),
    jade:softDisc([[0,'#f3ffca'],[.24,'#85ffd9df'],[.6,'#16d19e80'],[1,'#19917300']]),
    lotus:softDisc([[0,'#fff6d6'],[.26,'#ff9d45e8'],[.63,'#ff365487'],[1,'#d51b4200']]),
    indigo:softDisc([[0,'#f6fcff'],[.23,'#a9baffef'],[.61,'#9743ec8c'],[1,'#6210c200']]),
    mist:softDisc([[0,'rgba(234,255,242,.72)'],[.4,'rgba(211,247,234,.55)'],[1,'rgba(185,235,230,0)']])
  };
  const grade=document.createElement('canvas');grade.width=2;grade.height=96;
  const c=grade.getContext('2d'),g=c.createLinearGradient(0,0,0,96);
  g.addColorStop(0,'rgba(14,19,49,.62)');g.addColorStop(.51,'rgba(23,38,72,.48)');g.addColorStop(1,'rgba(18,38,59,.40)');
  c.fillStyle=g;c.fillRect(0,0,2,96);shared.grade=grade;
  return shared;
}
export function hasImage(image) {return Boolean(image?.complete&&image.naturalWidth);}
function stamp(c,image,x,y,w,h=w){c.drawImage(image,x-w*.5,y-h*.5,w,h);}
export function paintCell(c,fx,index,x,y,w,h=w){
  const sheet=fx.cells;if(!hasImage(sheet))return false;
  const cell=sheet.naturalWidth/4;
  if(index===3){
    if(!fx.spirit){
      const temp=document.createElement('canvas');temp.width=temp.height=320;
      const g=temp.getContext('2d');g.drawImage(sheet,index*cell,0,cell,sheet.naturalHeight,0,0,320,320);
      g.globalCompositeOperation='destination-in';
      const mask=g.createLinearGradient(0,0,67,0);mask.addColorStop(0,'transparent');mask.addColorStop(1,'#fff');g.fillStyle=mask;g.fillRect(0,0,320,320);
      const foot=g.createLinearGradient(0,238,0,320);foot.addColorStop(0,'#fff');foot.addColorStop(1,'transparent');g.fillStyle=foot;g.fillRect(0,0,320,320);fx.spirit=temp;
    }
    stamp(c,fx.spirit,x,y,w,h);return true;
  }
  c.drawImage(sheet,index*cell,0,cell,sheet.naturalHeight,x-w*.5,y-h*.5,w,h);return true;
}
function diamond(c,x,y,len,width,color,angle=0) {
  const dx=Math.cos(angle),dy=Math.sin(angle);c.fillStyle=color;c.beginPath();
  c.moveTo(x+len*dx,y+len*dy);c.lineTo(x-width*dy,y+width*dx);
  c.lineTo(x-len*dx,y-len*dy);c.lineTo(x+width*dy,y-width*dx);c.closePath();c.fill();
}
function ellipse(c,x,y,rx,ry,angle,a,b,color,width) {
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(x,y,Math.max(.05,rx),Math.max(.05,ry),angle,a,b);c.stroke();
}
function ribbon(c,points,color){
  c.beginPath();
  for(let side=0;side<2;side++){
    for(let j=0;j<points.length;j++){
      const i=side?points.length-1-j:j, [x,y,w]=points[i];
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1];
      const norm=(side?-w:w)/(Math.hypot(dx,dy)||1),xx=x-dy*norm,yy=y+dx*norm;
      if(!j&&!side)c.moveTo(xx,yy);else c.lineTo(xx,yy);
    }
  }
  c.closePath();c.fillStyle=color;c.fill();
}
function flame(c,x,y,width,height,t,tilt,alpha){
  c.save();c.translate(x,y);c.globalAlpha*=alpha;
  const bend=Math.sin(t)*width*.7+tilt,wing=Math.cos(t*.68)*width*.58;
  for(let layer=0;layer<3;layer++){
    const w=width*(1-layer*.22),h=height*(1-layer*.16);
    c.fillStyle=['#d66615','#ffb71e','#fff18d'][layer];
    c.beginPath();c.moveTo(-w*.47,0);c.bezierCurveTo(-w,w*-1.4,bend+w*.35,-h*.56,wing+bend*.54,-h);
    c.bezierCurveTo(bend+wing+w*.49,-h*.74,bend+w*.66,-h*.6,w*.38,-h*.3);c.quadraticCurveTo(w*.85,-h*.23,w*.45,0);c.closePath();c.fill();
  }
  c.restore();
}

export function cloakStrength(s) {
  const entrance=clamp((1.85-s.clock)/.78);
  return Math.max(.16+(s.power||0)*.055,entrance,clamp(s.cloak/.64),s.charge*.97,clamp(s.castFlare*2.0)*.77);
}

const legendEffects={
  minato:{light:'gold',stroke:'#ffc139',highlight:'#fffac3',symbol:flashSeal},
  hashirama:{light:'jade',stroke:'#55ebac',highlight:'#e6ffbc',symbol:woodDragon},
  wukong:{light:'gold',stroke:'#ffa54e',highlight:'#fff0ab',symbol:cloudCurl},
  nezha:{light:'lotus',stroke:'#ff5966',highlight:'#ffed8c',symbol:fireWheel},
  erlang:{light:'indigo',stroke:'#bd9fff',highlight:'#d9f8ff',symbol:divineEye}
};
function roleGlow(fx,hero) {
  if(hero==='guy')return fx.mint;
  if(hero==='kakashi')return fx.ice;
  return fx[legendEffects[hero]?.light || 'gold'];
}

// Draw each signature at a common radius so it can grow from a palm-sized
// charge to a full projectile and fade into the corresponding impact.
function flashSeal(c,t) {
  for(let i=0;i<3;i++){
    const a=t*3+i*TAU/3;
    windBlade(c,0,0,21,21,0,a,1.6,1.9,'#ffbf20');
    diamond(c,Math.cos(a)*19,Math.sin(a)*19,4,1.6,'#fff59a',a);
  }
  diamond(c,0,0,36,6,'#e88a1b',-.19);
  diamond(c,0,0,32,3,'#fffcce',-.19);
  diamond(c,0,0,27,4,'#fff985',1.38);
  diamond(c,0,0,21,2,'#fff',1.38);
}

function woodDragon(c,t) {
  c.save();c.translate(-2,Math.sin(t*10)*2);
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    ribbon(c,[[-3,-8,3],[-10,-18,2.4],[-18,-19,1.7],[-25,-26,0]],'#f4d48b');
    ribbon(c,[[-11,-18,1.5],[-10,-24,1.2],[-15,-30,0]],'#fdedb1');
    ribbon(c,[[-3,-5,5],[-19,-14,4],[-31,-13,0]],'#8efbaf');
    c.restore();
  }
  c.fillStyle='#125e55';c.strokeStyle='#b6fea6';c.lineWidth=2;
  c.beginPath();c.moveTo(-19,-2);c.lineTo(-9,-15);c.lineTo(8,-10);c.lineTo(13,-4);
  c.lineTo(23,-5);c.lineTo(26,2);c.lineTo(18,8);c.lineTo(3,6);c.lineTo(12,12);
  c.lineTo(-2,16);c.lineTo(-20,8);c.closePath();c.fill();c.stroke();
  diamond(c,4,-5,9,2.8,'#fff895',.19);
  diamond(c,3,-5,2,1,'#ffffff',-.6);
  diamond(c,18,1,2.8,1.2,'#54e2af',-.3);
  ellipse(c,1,-1,19,8,.58,.35,2.3,'#60f4ad',2);
  c.restore();
}

function cloudCurl(c,t) {
  for(const [x,y,r] of [[-21,3,11],[-10,-7,12],[6,-5,15],[16,2,10],[0,6,12]]){
    c.fillStyle='#ffcf66';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    ellipse(c,x,y,r,r,0,-2.8,-.25,'#fffada',2.8);
  }
  const spin=.45*Math.sin(t*7);
  ellipse(c,6,-5,11,10,spin,-2.8,2.5,'#e46d24',2);
  ellipse(c,4,-5,7,6,spin,-2.4,2.9,'#fffbed',2.6);
  ellipse(c,-14,2,8,7,spin,-3.1,1.2,'#fa9232',2.1);
  diamond(c,-5,13,30,2.5,'#fff4ba',-.07);
}

function fireWheel(c,t) {
  c.save();c.rotate(t*6);
  for(let i=0;i<8;i++){
    c.rotate(TAU/8);
    ribbon(c,[[17,0,2.5],[20,8,5],[26,11,2.2],[33,12,0]],'#f5364e');
    ribbon(c,[[16,0,1],[21,6,2.4],[26,10,0]],'#ffdd53');
    ribbon(c,[[3,0,.3],[11,3,1.9],[18,0,.8]],'#ffe582');
  }
  ellipse(c,0,0,17,17,0,0,TAU,'#d72947',6);
  ellipse(c,0,0,17,17,0,0,TAU,'#ffcf40',3.5);
  ellipse(c,0,0,16,16,0,0,TAU,'#fff8dc',1.6);
  c.restore();
}

function divineEye(c,t) {
  c.save();c.scale(1,.92+.08*Math.cos(7*t));
  c.fillStyle='#432277';c.strokeStyle='#d4cdff';c.lineWidth=2;
  c.beginPath();c.moveTo(-28,0);c.quadraticCurveTo(-1,-25,28,0);
  c.quadraticCurveTo(-1,25,-28,0);c.closePath();c.fill();c.stroke();
  ellipse(c,0,0,9,9,0,0,TAU,'#bc8dff',3);
  diamond(c,0,0,11,4,'#c6faff',Math.PI/2);
  diamond(c,0,0,5,2,'#fff');
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    ribbon(c,[[-27,-4,0],[-8,-16,1.6],[0,-22,2],[8,-16,1.6],[27,-4,0]],'#c8b2ff');
    diamond(c,0,-23,5,2,'#fff',Math.PI/2);
    c.restore();
  }
  c.restore();
}

function legendAura(c,s,fx,reduced,front,style) {
  const p=s.player,t=reduced?0:s.clock,charge=s.charge;
  const strength=cloakStrength(s),size=1+.08*s.power;
  c.save();c.translate(p.x,-p.y);c.scale(p.face,1);
  if(front){
    const brightness=Math.max(charge,clamp(s.castFlare*2.5));
    if(brightness>.02){
      c.translate(34,-52);c.globalAlpha=.5+brightness*.5;
      stamp(c,fx[style.light],0,0,79*size,61*size);
      const k=(.25+brightness*.64)*size;c.scale(k,k);style.symbol(c,t);
    }
  }else{
    c.globalAlpha=.3+.6*strength;
    stamp(c,fx[style.light],0,-12,86*size,42+strength*58);
    if(!reduced && strength>.21){
      for(let i=0;i<3;i++){
        const radius=26+strength*18+i*6, start=t*3+i*TAU/3;
        windBlade(c,-5,-32+i*8,radius,11+i*3,-.36,start,3.3,1.1+strength,i===1?style.highlight:style.stroke);
      }
    }
    if(!p.onGround && (s.hero==='wukong'||s.hero==='nezha')){
      c.globalAlpha=.88;c.translate(2,0);
      const scale=s.hero==='wukong'?.84:.43;
      c.scale(scale,scale);style.symbol(c,t);
    }
  }
  c.restore();
}

function legendShot(c,shot,t,fx,reduced,style){
  const full=shot.power || 0, k=(.66+.65*full)*(1+shot.tier*.08);
  const trail=Math.min(shot.age*shot.speed+10,(95+full*100)*k);
  c.save();c.translate(shot.x,-shot.y);c.scale(shot.face,1);
  c.rotate(-Math.atan2(shot.vy,shot.speed));
  stamp(c,fx[style.light],-trail*.36,0,trail*1.43+50*k,62*k);
  const straight=shot.hero==='minato'||shot.hero==='erlang';
  const wood=shot.hero==='hashirama';
  const turns=reduced?0:t*11;
  for(let i=0;i<(reduced?2:4);i++){
    const pts=[];
    for(let j=0;j<=15;j++){
      const u=j/15;
      const shift=straight ? (i-1.5)*(5+u*4) :
        Math.sin(turns+u*8+i*(wood?.42:1.38))*(11+u*10);
      const width=wood && i===0?12:(i===0?4:1.8);
      pts.push([-u*trail,shift*k,Math.pow(1-u,.7)*width*k]);
    }
    const color=wood && i===0?'#285e46':(i%2?style.highlight:style.stroke);
    ribbon(c,pts,color);
  }
  if(straight)diamond(c,-trail*.38,0,trail*.66,2.1*k,'#fff');
  if(shot.hero==='erlang'){
    for(let i=1;i<=3;i++)ellipse(c,-trail*i*.25,0,5*k,(12+i*3)*k,.17,0,TAU,style.highlight,1.2*k);
  }
  c.scale(k,k);style.symbol(c,reduced?0:t);
  c.restore();
}

function legendImpact(c,hit,u,radius,fx,reduced,style) {
  c.globalAlpha=clamp((1-u)*1.7);
  stamp(c,fx[style.light],0,0,radius*2.3,radius*1.65);
  if(hit.hero==='hashirama'){
    for(let i=-2;i<=2;i++){
      const stretch=radius*(.8-.09*Math.abs(i));
      const x=i*radius*.25;
      ribbon(c,[[x*.6,radius*.37,1],[x,0,stretch*.10],[x*1.2-8,-stretch*.48,stretch*.06],[x*1.42+6,-stretch,0]],'#29795b');
      diamond(c,x*1.42,-stretch*.8,stretch*.27,stretch*.082,style.highlight,i*.39-.55);
    }
  }
  const count=reduced?4:hit.power?12:7;
  for(let i=0;i<count;i++){
    const a=i*TAU/count+hit.seed+(reduced?0:u*.45);
    const distance=radius*(i%2?.62:.95);
    const len=radius*(hit.hero==='minato'?.49:.24);
    const width=radius*(hit.hero==='nezha'?.105:.04);
    diamond(c,Math.cos(a)*distance,Math.sin(a)*distance,len,width,i%2?style.stroke:style.highlight,a);
  }
  const tilt=hit.hero==='erlang'?1.21:-.18;
  ellipse(c,0,0,radius,radius*.51,tilt,0,TAU,style.highlight,2*(1-u)+.5);
  if(hit.power){
    const k=(1-u)*1.2;c.scale(k,k);style.symbol(c,reduced?0:u);
  }
}

// Forked, angular strokes for lightning and broad, tapered brush arcs for kicks.
function lightning(c,x0,y0,x1,y1,bend,phase,width=2){
  const dx=x1-x0,dy=y1-y0,len=Math.max(1,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len;
  const pts=[];
  for(let i=0;i<=7;i++){
    const u=i/7,offset=Math.sin(Math.PI*u)*(i%2?-1:1)*bend*(.65+.35*Math.sin(phase+i*3.7));
    pts.push([x0+dx*u+nx*offset,y0+dy*u+ny*offset,Math.sin(Math.PI*u)*width+.18]);
  }
  ribbon(c,pts,'#4083d7');
  ribbon(c,pts.map(([x,y,w])=>[x,y,w*.55]),'#a8efff');
  ribbon(c,pts.map(([x,y,w])=>[x,y,w*.21]),'#fffaff');
  const [bx,by]=pts[3];
  c.strokeStyle='#c0f2ff';c.lineWidth=Math.max(.7,width*.32);
  c.beginPath();c.moveTo(bx,by);c.lineTo(bx+dx*.15+nx*bend,by+dy*.15+ny*bend);c.lineTo(bx+dx*.29+nx*bend*.5,by+dy*.29+ny*bend*.5);c.stroke();
}

function windBlade(c,x,y,rx,ry,tilt,start,sweep,width,color){
  const pts=[],cos=Math.cos(tilt),sin=Math.sin(tilt);
  for(let i=0;i<=19;i++){
    const u=i/19,theta=start+sweep*u,px=rx*Math.cos(theta),py=ry*Math.sin(theta);
    pts.push([x+cos*px-sin*py,y+sin*px+cos*py,Math.pow(Math.sin(Math.PI*u),.75)*width]);
  }
  ribbon(c,pts,color);
}

function roleAura(c,s,fx,reduced,front){
  const style=legendEffects[s.hero];
  if(style)return legendAura(c,s,fx,reduced,front,style);
  const p=s.player,lightningStyle=s.hero==='kakashi',a=cloakStrength(s),q=s.charge;
  const t=reduced?0:s.clock,phase=Math.floor(t*7)*.57,size=1+(s.power||0)*.08;
  c.save();c.translate(p.x,-p.y);c.scale(p.face,1);
  if(!front){
    c.globalAlpha=.23+a*.46;
    stamp(c,roleGlow(fx,s.hero),0,0,(68+44*a)*size,11+8*a);
    if(a>.27&&!reduced){
      if(lightningStyle){
        for(let i=0;i<3;i++)lightning(c,-11-i*4,-9-i*5,-17+i*10,-50-a*25-i*6,4+a*3,phase+i,1.5);
      }else{
        for(let i=0;i<3;i++)windBlade(c,-4,-33+i*10,(43+12*a)*size,8+i*2,-.29,t*3.4+i*2,3.9,1.3+a,'#a7f8a6');
      }
    }
  }else if(q>.02||s.castFlare>.035){
    const energy=Math.max(q,Math.min(1,s.castFlare*2.5));
    c.globalAlpha=.46+energy*.53;
    if(lightningStyle){
      const x=34,y=-48;
      stamp(c,fx.ice,x,y,(33+energy*32)*size,(16+energy*19)*size);
      for(let i=0;i<(reduced?3:6);i++){
        const theta=(i-2.6)*.64+.19*Math.sin(phase+i),r=(14+energy*28)*(i%2?.8:1)*size;
        lightning(c,x,y,x+Math.cos(theta)*r,y+Math.sin(theta)*r,3.3+energy*2.5,phase+i,1.7+energy*1.3);
      }
    }else{
      for(let i=0;i<(reduced?2:4);i++){
        const r=(37+energy*19-i*3)*size;
        windBlade(c,7,-28,r,r*(.45+i*.055),-.65,t*6+i*1.84,3.9,1.7+energy*2.2,i%2?'#e8ffae':'#69e5a1');
      }
    }
  }
  c.restore();
}

export function reactiveLight(c,s,v,fx,reduced) {
  const tone=reduced?s.lighting*.49:s.lighting;
  if(tone>.012){
    c.save();c.globalAlpha=clamp(tone);c.drawImage(fx.grade,s.camera-3,-v.floor-3,v.w+6,v.h+6);c.restore();
  }
  function onSurface(x,alt,radius,weight,stampImage){
    if(weight<.01||x<s.camera-radius||x>s.camera+v.w+radius)return;
    let surface=null;
    for(const seg of s.surfaces){
      if(x>=seg[0]&&x<=seg[1]&&seg[2]<=alt+1&&(!surface||seg[2]>surface[2]))surface=seg;
    }
    if(!surface)return;
    const [a,b,h]=surface,d=alt-h;
    if(d>163)return;
    const spread=radius*(1+d/230),w=weight*(1-d/191);
    c.save();c.beginPath();c.rect(a,-h-2,b-a,40);c.clip();c.globalAlpha=Math.max(0,w);
    c.globalCompositeOperation='screen';
    stamp(c,stampImage,x,-h+2,spread*2,Math.min(72,spread*.63));
    c.globalAlpha*=.76;stamp(c,stampImage,x,-h,spread*1.31,7+spread*.046);c.restore();
  }
  const p=s.player,a=cloakStrength(s);
  const glow=roleGlow(fx,s.hero),skillGlow=s.hero==='naruto'?fx.ice:glow;
  onSurface(p.x,p.y,43+a*52,.17+a*.6,glow);
  if(s.charge>.045)onSurface(p.x+p.face*32,p.y+45,57+s.charge*32,s.charge*.74,skillGlow);
  for(const shot of s.shots)onSurface(shot.x,shot.y,43+shot.power*65,.50+shot.power*.38,skillGlow);
  for(const hit of s.impacts){
    const u=clamp(hit.age/hit.life);
    onSurface(hit.x,hit.y,(50+hit.power*96)*(.6+.53*u),(1-u)*(.4+hit.power*.5),u<.52?skillGlow:glow);
  }
}

export function weather(c,s,v,fx,reduced){
  const t=reduced?0:s.clock,ph=s.camera, floor=v.floor;
  c.save();
  if(s.mission===0){
    // Shafts are behind all walkable surfaces and curve with the grove's light.
    for(let i=0;i<3;i++){
      const x=v.w*(.12+i*.31)-ph*.018+Math.sin(t*.21+i)*10, end=x-v.w*.18;
      const light=c.createLinearGradient(x,0,end,floor*.88);
      light.addColorStop(0,'rgba(255,247,180,.18)');light.addColorStop(.6,'rgba(255,243,171,.085)');light.addColorStop(1,'rgba(255,235,154,0)');
      c.fillStyle=light;c.beginPath();c.moveTo(x-6,-2);c.lineTo(x+10+i*4,-2);c.lineTo(end+26+i*5,floor*.88);c.lineTo(end-9,floor*.88);c.closePath();c.fill();
    }
    if(!reduced)for(let i=0;i<10;i++){
      const x=((i*101-ph*.045+t*(1+i%3))%(v.w+40)+v.w+40)%(v.w+40)-18;
      const y=(.23+((i*37)%57)/100)*floor+Math.sin(t*.81+i)*8;
      c.globalAlpha=.36+Math.sin(t*1.2+i)*.22;
      diamond(c,x,y,1.6+i%2,.8,'#fff5b9',.7);
    }
  }else if(s.mission===1){
    for(let i=0;i<3;i++){
      const x=(.25+i*.36)*v.w-ph*.026, y=floor*(.38+.053*((i+1)%3));
      c.globalAlpha=.085;stamp(c,fx.gold,x,y,140+i*33,13+i*9);
      c.globalAlpha=.42;diamond(c,x,y,4,.65,'#fff4c5',-.04);
    }
  }else{
    for(let i=0;i<4;i++){
      const x=((i*.34*v.w+Math.sin(t*.24+i)*22-ph*.062+v.w)%(v.w+130))-35;
      const y=floor-11-i%2*28+Math.sin(t*.4+i)*3;
      c.globalAlpha=.13+(i%2)*.07;stamp(c,fx.mist,x,y,146+i*17,24+i*6);
    }
  }
  c.restore();
}

export function auraBehind(c,s,v,fx,reduced,floor) {
  if(s.hero!=='naruto')return roleAura(c,s,fx,reduced,false);
  const p=s.player,t=reduced?0:s.clock,a=cloakStrength(s),charge=s.charge;
  const entrance=clamp((1.65-s.clock)/.74), summoning=Math.max(entrance,charge*.83,clamp((s.cloak-1.79)*1.25));
  c.save();c.translate(p.x,-p.y);c.scale(p.face,1);
  if(floor!==null){
    const alt=p.y-floor;
    if(alt>=-.1&&alt<100){
      c.save();c.translate(0,alt-.1);c.globalAlpha=(.22+a*.44)*(1-alt/130);
      stamp(c,fx.gold,0,0,61+a*65,10+a*11);
      if(a>.36){
        const rot=t*.92,sz=17+a*10;
        ellipse(c,0,0,sz,sz*.18,0,0,TAU,'#ffd269',.99);
        for(let k=0;k<4;k++)ellipse(c,0,0,sz+5,sz*.22,0,rot+k*TAU/4,rot+k*TAU/4+.39,'#fff1a1',1.5);
      }
      c.restore();
    }
  }
  if(summoning>.07&&!reduced){
    c.save();c.globalAlpha=summoning*.67;
    const sz=132+summoning*30,home=p.x-p.face*(38+summoning*6);
    const worldX=Math.max(s.camera+sz*.43,Math.min(s.camera+v.w-sz*.43,home));
    const bx=(worldX-p.x)*p.face,by=-110-Math.sin(t*1.8)*2;
    stamp(c,fx.gold,bx,by,sz*1.03,sz*.83);
    paintCell(c,fx,3,bx,by,sz,sz);
    c.restore();
  }
  c.save();c.globalAlpha=.16+a*.52;stamp(c,fx.gold,-4,-49,66+a*42,100+a*27);c.restore();
  if(reduced){c.restore();return;}
  const movement=Math.min(1,Math.abs(p.vx)/240);
  // Broad embers stay close to the silhouette. Long, tapered ribbons stream behind it.
  for(let k=0;k<4;k++){
    const side=k%2?1:-1, y=-19-k*5, x=side*(9+k*2.1);
    flame(c,x,y,6.2+a*3,30+k*8+a*20,t*(2.7+k*.13)+k*2,-movement*(11+k*4)-3,.19+a*.47);
  }
  const ribbons=a>.32?3:2;
  for(let k=0;k<ribbons;k++){
    const pts=[], tip=25+movement*45+a*27+k*8;
    for(let j=0;j<=14;j++){
      const u=j/14,wiggle=Math.sin(u*6.5-t*3.25+k*2.1);
      pts.push([-5-tip*u,-36-k*9+Math.sin(u*Math.PI)*9+(5+k*2.6)*wiggle*u-(10+k*3)*u*u,(1-u)*(.6+a*(2.9-k*.4))]);
    }
    c.save();c.globalAlpha=.22+a*.57;
    ribbon(c,pts,'#e0781a');ribbon(c,pts.map(([x,y,w])=>[x,y-.65,w*.52]),k%2?'#fff49b':'#ffd440');c.restore();
  }
  if(a>.26)for(let k=0;k<7;k++){
    const u=(t*(.60+k%2*.14)+k*.171)%1;
    const x=(k%2?1:-1)*(13+u*14)+Math.sin(k+t*2+u*3)*4-movement*u*13,y=-10-u*(78+k%3*9);
    c.globalAlpha=a*(1-u)*.86;diamond(c,x,y,2.1+u,.7,'#fff09b',-1.16+k*.08);
  }
  c.restore();
}

export function manifestation(c,s,clone,fx,drawNinja,reduced) {
  if(reduced)return;
  const u=clamp(clone.age/clone.max),fade=(1-u)*.79,adj=1-Math.pow(1-u,2);
  const x=clone.x+clone.side*clone.face*adj*(clone.side>0?48:55), y=clone.y+Math.sin(u*Math.PI)*(clone.side>0?19:7);
  c.save();c.globalAlpha=fade;
  stamp(c,fx.gold,x,-y-44,56,99);
  drawNinja(c,{...clone,x,y},s.clock,{gold:1,pose:clone.pose,scale:.89,fx});
  c.globalAlpha=fade*.64;
  for(let k=0;k<3;k++)diamond(c,x-clone.face*(12+k*9+adj*11),-y-22-k*14,9+u*6,1,'#ffc84b',-.17*clone.face);
  c.restore();
}

function sphere(c,fx,r,time,power,reduced) {
  const t=reduced?0:time;
  stamp(c,fx.ice,0,0,r*4.1);
  c.save();c.rotate(t*.65);const drawn=paintCell(c,fx,0,0,0,r*2.48);c.restore();
  if(!drawn){
    const g=c.createRadialGradient(r*.15,-r*.2,0,0,0,r);
    g.addColorStop(0,'#ffffff');g.addColorStop(.24,'#b6ffff');g.addColorStop(.55,'#16dbef');g.addColorStop(.84,'#087abe');g.addColorStop(1,'#134662');
    c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
    for(let k=0;k<3;k++)ellipse(c,0,0,r*(.72+k*.07),r*(.26+k*.04),t*1.24+k*1.2,-2.7,2.4,'#dffeff',1.3);
  }
  for(let k=0;k<(power?3:2);k++){
    const a=t*(k%2?-3.2:3.5)+k*2;
    ellipse(c,0,0,r*(1.06+k*.11),r*(.48+k*.055),a*.25+k, a,a+2.45,k===1?'#027fac':'#d6ffff',Math.max(.8,r*.055));
  }
}

function handPoint(p) {return {x:p.x+p.face*40,y:-p.y-52};}
export function auraFront(c,s,fx,reduced) {
  if(s.hero!=='naruto')return roleAura(c,s,fx,reduced,true);
  const p=s.player,q=s.charge, t=reduced?0:s.clock,flare=s.castFlare;
  if(q>.025){
    const hand=handPoint(p),r=8+q*19;c.save();c.translate(hand.x,hand.y);c.scale(p.face,1);
    for(let k=0;k<(reduced?2:5);k++){
      const pts=[],a=t*(k%2?-2.8:2.1)+k*TAU/5;
      for(let j=0;j<=16;j++){
        const u=j/16,rad=(1-u)*(22+q*28+k%2*6)+r*.54,phi=a+u*(2.8+k*.13);
        pts.push([Math.cos(phi)*rad,Math.sin(phi)*rad*.76,.2+Math.sin(u*Math.PI)*(1.2+q*.9)]);
      }
      c.save();c.globalAlpha=.42+q*.45;ribbon(c,pts,k%2?'#ffdc63':'#9cffff');c.restore();
    }
    sphere(c,fx,r,t,q>.5,reduced);c.restore();
  }else if(flare>.03){
    const h=handPoint(p);c.save();c.translate(h.x,h.y);c.scale(p.face,1);
    c.globalAlpha=clamp(flare*3.1);stamp(c,fx.ice,0,0,42,30);
    if(flare>.20 && !reduced)diamond(c,2,0,17*flare*1.9,1.8,'#ffed9a',-.13);
    c.restore();
  }
}

export function projectile(c,shot,t,fx,reduced) {
  const style=legendEffects[shot.hero];
  if(style)return legendShot(c,shot,t,fx,reduced,style);
  const power=shot.power||0,r=(power?18+power*16:10.5)*(1+(shot.tier||0)*.07);
  if(shot.hero==='kakashi'||shot.hero==='guy'){
    const grow=Math.min(1,.30+shot.age*9),phase=reduced?0:Math.floor(t*8)*.81;
    c.save();c.translate(shot.x,-shot.y);c.scale(shot.face,1);c.rotate(-Math.atan2(shot.vy,shot.speed));
    if(shot.hero==='kakashi'){
      const length=Math.min(shot.age*shot.speed+16,(power?141:75)*(1+(shot.tier||0)*.07));
      c.globalAlpha=.63;stamp(c,fx.ice,-length*.43,0,length*1.3,14+power*15);c.globalAlpha=1;
      const count=reduced?2:power?5:3;
      for(let i=0;i<count;i++){
        const offset=(i-(count-1)*.5)*(power?7:4);
        lightning(c,-length*(1-i*.065),offset*.8,6+i*2,-offset*.3,4+grow*5+power*4,phase+i*2,2+power*1.9);
      }
      diamond(c,8,0,9+power*6,1.7,'#efffff');
    }else{
      const sz=(19+power*20)*(1+(shot.tier||0)*.08)*grow;
      c.globalAlpha=.34;stamp(c,fx.mint,-5,0,sz*2.5,sz*1.15);c.globalAlpha=1;
      for(let i=0;i<(reduced?2:4);i++){
        const theta=(reduced?.3:t*7)+i*1.56;
        windBlade(c,-6-i*1.5,1,sz*(1+i*.075),sz*.76,-.57,theta,4.3,sz*(i===0?.16:.068),['#80ef9e','#eeffb5','#328b68','#fff9bb'][i]);
      }
    }
    c.restore();return;
  }
  const trail=Math.min(shot.age*shot.speed, power?113+power*18:54);
  c.save();c.translate(shot.x,-shot.y);c.scale(shot.face,1);c.rotate(-Math.atan2(shot.vy,shot.speed));
  if(trail>2){
    c.save();c.globalAlpha=power?.62:.33;
    stamp(c,fx.ice,-trail*.43,0,trail*1.34,r*(power?1.81:1.28));
    c.restore();
    const palette=power?['#176487','#12caf1','#ffd954','#ddffff']:['#137ea1','#4de3ee','#ceffff'];
    for(let k=0;k<(reduced?2:palette.length);k++){
      const pts=[];
      for(let j=0;j<=17;j++){
        const u=j/17, phase=u*8.4+(reduced?0:t*16)+k*1.92;
        const wave=k===0?0:Math.sin(phase)*r*(.21+u*.56)*(1-u*.43);
        pts.push([-u*(trail*(1-k*.033)+r*.16),wave+(k===0?0:Math.sin(k*3)*u*r*.42),(1-u)**.68*(k===0?r*.83:k===1?r*.32:r*.11)]);
      }
      const gradient=c.createLinearGradient(-trail,0,0,0);
      gradient.addColorStop(0,'rgba(58,170,203,0)');gradient.addColorStop(.3,palette[k]);gradient.addColorStop(1,k===0?'#217cae':k===2&&power?'#fff4a3':'#d5ffff');
      c.save();c.globalAlpha=k===0?.51:.94;ribbon(c,pts,gradient);c.restore();
    }
    if(power&&!reduced){
      for(let j=0;j<6;j++){
        const pts=[],phase=t*(10+j*.41)+j*1.18;
        for(let k=0;k<=16;k++){
          const u=k/16,body=(1-u)**.7;
          pts.push([-r*.50-trail*u*.86,(Math.sin(u*10+phase)*(.28+u*.39)+(j%2?-.25:.25))*r*body,body*(j%3===0?1.17:.65)]);
        }
        c.save();c.globalAlpha=.66;ribbon(c,pts,j%3===0?'#fff1a6':'#d6ffff');c.restore();
      }
      for(let k=0;k<5;k++){
        const u=((t*2.5+k*.19)%1);
        const x=-trail*(.23+u*.72),y=Math.sin(t*4+k*4+u)*r*(.7+u*.47);
        c.save();c.globalAlpha=(1-u)*.89;diamond(c,x,y,4+u*5,.75,k%2?'#e2ffff':'#ffdc75',-.03);c.restore();
      }
    }
  }
  sphere(c,fx,r,t,power,reduced);
  if(power){
    const a=reduced?.42:t*5;
    ellipse(c,0,0,r*1.32,r*.68,-.62,a,a+2.6,'#ffe16a',1.7);
    ellipse(c,0,0,r*1.42,r*.77,-.62,a+3.1,a+4.8,'#fff8b5',1.1);
  }
  c.restore();
}

export function impactArt(c,hit,fx,reduced) {
  const u=clamp(hit.age/hit.life),w=hit.power||0,base=w?66+w*36:(hit.air?15:27);
  const radius=base*(.32+.75*(1-(1-u)**3))*(1+(hit.tier||0)*.065),fade=clamp((1-u)*2);
  c.save();c.translate(hit.x,-hit.y);c.scale(hit.face,1);
  const style=legendEffects[hit.hero];
  if(style){
    legendImpact(c,hit,u,radius,fx,reduced,style);
    c.restore();return;
  }
  if(hit.hero==='kakashi'||hit.hero==='guy'){
    c.globalAlpha=fade;
    if(hit.hero==='kakashi'){
      stamp(c,fx.ice,0,0,radius*1.7,radius*.78);
      for(let i=0;i<(reduced?4:w?10:7);i++){
        const angle=i*2.399+hit.seed,reach=radius*(.75+.24*Math.sin(i+hit.seed));
        lightning(c,Math.cos(angle)*radius*.2,Math.sin(angle)*radius*.2,Math.cos(angle)*reach,Math.sin(angle)*reach,4+w*4,hit.seed+i,2+w);
      }
    }else{
      for(let i=0;i<(reduced?2:5);i++){
        const a=i*1.3+hit.seed+u*1.7;
        windBlade(c,0,0,radius*(.65+i*.072),radius*(.42+i*.052),-.30,a,3.6,Math.max(1,radius*.048),i%2?'#efffb3':'#88e99c');
      }
      for(let i=0;i<(reduced?0:5);i++){
        const a=i*1.28+hit.seed;
        diamond(c,Math.cos(a)*radius*.86,Math.sin(a)*radius*.72,5+w*4,1.4,'#d7f38e',a+.37);
      }
    }
    c.restore();return;
  }
  if(reduced){
    c.globalAlpha=fade*.73;paintCell(c,fx,1,0,0,radius*1.65);
    stamp(c,fx.ice,0,0,radius*1.46);c.restore();return;
  }
  const rays=w?12:7;
  c.save();c.globalAlpha=fade;
  stamp(c,w?fx.gold:fx.ice,0,0,radius*(w?2.42:2.2),radius*1.87);
  for(let i=0;i<rays;i++){
    const a=i*TAU/rays+Math.sin(i*7+hit.seed)*.17,dx=Math.cos(a),dy=Math.sin(a);
    const far=radius*(.66+.44*Math.abs(Math.sin(i*5.2+hit.seed)))*(1+u*.25),back=radius*(.13+u*.38);
    const thick=radius*(.025+.027*(i%3))*(1-u*.67);
    const pts=[[dx*back,dy*back,.2],[dx*radius*.51-dy*thick,dy*radius*.51+dx*thick,thick],[dx*far,dy*far,0]];
    ribbon(c,pts,i%3===0?'#214452':i%3===1?'#ffcf46':'#9ef7ff');
    if(w&&i%3===0)ribbon(c,pts.map(([x,y,z])=>[x+dx*1.4,y+dy*1.4,z*.31]),'#ffeaa5');
  }
  c.save();c.rotate(hit.seed*.46+u*.48);
  const painted=paintCell(c,fx,1,0,0,radius*(w?1.86:1.62));c.restore();
  if(!painted)stamp(c,fx.ice,0,0,radius*1.54);
  c.restore();
  c.globalAlpha=(1-u)*.94;
  const a=hit.seed+u*2.8;
  ellipse(c,0,0,radius*1.01,radius*.68,-.34,a,a+2.7,'#e6ffff',1.2+w*1.3);
  ellipse(c,0,0,radius*1.08,radius*.73,-.34,a+3.3,a+5.1,'#ffd968',1.25);
  if(w){
    for(let k=0;k<3;k++){
      const pts=[],start=hit.seed*.45+k*TAU/3+u*.93;
      for(let j=0;j<=19;j++){
        const q=j/19,angle=start+q*(1.1+u*.9),r=radius*(.72+q*.29+u*.20);
        pts.push([Math.cos(angle)*r,Math.sin(angle)*r*.88,Math.sin(q*Math.PI)*(1-u*.55)*(1.1+w*1.35)]);
      }
      ribbon(c,pts,k===1?'#fff5b2':'#ffbd41');
    }
    c.globalAlpha=fade*(1-u)*.81;stamp(c,fx.ice,0,0,radius*.92);
    c.globalAlpha=fade*.81;diamond(c,0,0,radius*.22*(1-u),1.4,'#f0ffff',-.58);
  }
  if(u<.28){c.globalAlpha=(.28-u)*1.5;stamp(c,fx.ice,0,0,radius*1.7);}
  c.restore();
}
