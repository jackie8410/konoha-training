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

const roleGlow=(fx,hero)=>hero==='guy'?fx.mint:hero==='kakashi'?fx.ice:fx.gold;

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
  const glow=roleGlow(fx,s.hero),skillGlow=s.hero==='guy'?fx.mint:fx.ice;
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
