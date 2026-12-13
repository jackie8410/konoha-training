import {floorAt} from './levels.js';
import {combatArt,hasImage,paintCell,cloakStrength,weather,reactiveLight,auraBehind,auraFront,manifestation,projectile,impactArt} from './vfx.js?v=3';
import {fighterFor} from '../roster.js?v=3';

const TAU = Math.PI * 2;
const ink = '#26353a';
const tileWidth = 1280;
const tileHeight = 480;
const mod = (value, size) => ((value % size) + size) % size;
let propAtlas;
const fighterAtlases=new Map();

export function fighterSprite(fighter){
  if(!fighterAtlases.has(fighter.id)){
    const sprite=new Image();
    sprite.decoding='async';sprite.src=fighter.sprite;
    fighterAtlases.set(fighter.id,sprite);
  }
  return fighterAtlases.get(fighter.id);
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function line(c, x, y, xx, yy, color, width = 1) {
  c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x,y); c.lineTo(xx,yy); c.stroke();
}

function polygon(c, points, fill, stroke, width = 1.5) {
  c.beginPath();
  for (let i=0;i<points.length;i+=2) i ? c.lineTo(points[i],points[i+1]) : c.moveTo(points[i],points[i+1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}

function oval(c, x, y, rx, ry, fill, stroke, width = 1.5, angle = 0) {
  c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,TAU);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}

function arc(c, x, y, radius, a, b, color, width) {
  c.beginPath(); c.arc(x,y,radius,a,b); c.strokeStyle=color; c.lineWidth=width; c.stroke();
}

function cloud(c, x, y, s, color) {
  c.save(); c.translate(x,y); c.scale(s,s); c.fillStyle=color;
  c.beginPath(); c.moveTo(-91,6); c.bezierCurveTo(-82,2,-71,4,-65,1);
  c.bezierCurveTo(-72,-5,-53,-9,-45,-7); c.bezierCurveTo(-46,-19,-22,-23,-13,-17);
  c.bezierCurveTo(3,-37,30,-28,34,-13); c.bezierCurveTo(52,-19,65,-5,62,-3);
  c.bezierCurveTo(78,-5,92,2,98,5); c.bezierCurveTo(66,10,-57,12,-91,6); c.fill();
  c.fillRect(31,14,43,2); c.fillRect(-71,14,25,1.8); c.restore();
}

function mountainY(x, h, a, phase) {
  const t=x/tileWidth*TAU;
  return h-Math.abs(Math.sin(t*2+phase)*.64+Math.sin(t*5+phase*.3)*.24+Math.sin(11*t+phase)*.12)*a;
}

function mountain(c, h, a, phase, fill, shade) {
  const points=[0,tileHeight];
  for(let x=0;x<=tileWidth;x+=8) points.push(x,mountainY(x,h,a,phase));
  points.push(tileWidth,tileHeight);
  polygon(c,points,fill);
  for(let x=0;x<tileWidth;x+=13) {
    const yy=mountainY(x,h,a,phase);
    const delta=mountainY(x+7,h,a,phase)-yy;
    if(delta>1.4) polygon(c,[x,yy+1,x+8,yy+delta,x+22,yy+40,x+14,yy+29],shade);
  }
}

function pine(c,x,y,s,color) {
  c.fillStyle=color; c.fillRect(x-1.6*s,y-26*s,3.2*s,26*s);
  polygon(c,[x,y-73*s,x-10*s,y-54*s,x-6*s,y-55*s,x-16*s,y-40*s,x-11*s,y-41*s,x-22*s,y-20*s,x+21*s,y-20*s,x+12*s,y-39*s,x+16*s,y-38*s,x+8*s,y-56*s,x+11*s,y-53*s],color);
}

function canopy(c,x,y,s,palette,seed=1) {
  const rnd=random(seed);
  c.save(); c.translate(x,y); c.scale(s,s);
  c.strokeStyle=palette[0]; c.lineWidth=5; c.beginPath(); c.moveTo(-1,0); c.quadraticCurveTo(4,-38,-4,-78); c.stroke();
  line(c,0,-36,-17,-59,palette[0],3); line(c,1,-46,18,-66,palette[0],3);
  const clusters=[[-16,-58,21],[13,-64,24],[-4,-77,25],[-22,-68,10],[18,-81,11],[-6,-88,14]];
  for(const [cx,cy,r] of clusters) {
    oval(c,cx,cy,r,r*.7,palette[1]);
    oval(c,cx-r*.14,cy-r*.2,r*.84,r*.52,palette[2]);
  }
  for(let i=0;i<19;i++) {
    const xx=(rnd()-.5)*63, yy=-59-rnd()*30;
    if(Math.abs(xx)>24 && yy<-78)continue;
    line(c,xx,yy,xx+3+rnd()*4,yy-2,palette[3],1.4);
  }
  c.restore();
}

function roof(c,x,y,width,height,roofColor,wallColor,edgeColor) {
  c.fillStyle=wallColor; c.fillRect(x-width*.37,y-height*.53,width*.74,height*.54);
  c.fillStyle=edgeColor;
  const n=Math.max(2,Math.floor(width/14));
  for(let i=0;i<n;i++)c.fillRect(x-width*.31+i*width*.63/n,y-height*.36,Math.max(2.5,width*.31/n),height*.17);
  polygon(c,[x-width*.55,y-height*.56,x-width*.34,y-height*.69,x-width*.22,y-height,x+width*.22,y-height,x+width*.35,y-height*.72,x+width*.56,y-height*.55,x+width*.52,y-height*.5,x-width*.51,y-height*.5],roofColor);
  line(c,x-width*.48,y-height*.53,x+width*.49,y-height*.53,edgeColor,2);
  for(let i=-2;i<=2;i++)line(c,x+i*width*.07,y-height*.93,x+i*width*.14,y-height*.61,edgeColor,.85);
}

function cliff(c,x,y,s,dark,light) {
  polygon(c,[x-50*s,y+64*s,x-48*s,y+8*s,x-30*s,y-12*s,x-4*s,y-18*s,x+27*s,y-12*s,x+46*s,y+5*s,x+53*s,y+65*s],dark);
  polygon(c,[x-47*s,y+10*s,x-31*s,y-11*s,x-4*s,y-17*s,x+24*s,y-11*s,x+7*s,y+1*s,x-8*s,y+8*s,x-14*s,y+3*s],light);
  for(let j=0;j<3;j++){const xx=x+(j-1)*19*s;line(c,xx,y+8*s,xx-8*s,y+48*s,light,1.5*s);}
}

function makeTile(paint) {
  const canvas=document.createElement('canvas');
  canvas.width=tileWidth; canvas.height=tileHeight;
  const c=canvas.getContext('2d'); c.lineJoin='round'; c.lineCap='round'; paint(c); return canvas;
}

export function makeArt(mission) {
  const palettes = [
    ['#9ec4ae','#8ab39e','#79a991','#6d9c81','#547d6c','#5f9072','#77a47b','#96b580'],
    ['#ceb79b','#c0aa95','#baaa91','#a79578','#6c8275','#7e9681','#9cab82','#bdc592'],
    ['#a6c7bd','#94b6af','#84a9a2','#729995','#587f76','#6d998a','#88ac96','#a5baa0']
  ][mission];
  const mountains=makeTile(c=>{
    mountain(c,265,130,.8,palettes[0],palettes[1]);
    mountain(c,309,108,4.3,palettes[2],palettes[3]);
  });
  const mid=makeTile(c=>{
    const rnd=random(238+mission);
    if(mission===0) {
      for(let x=-20;x<1320;x+=9){const y=337+15*Math.sin(x/tileWidth*TAU*3);pine(c,x,y,.5+rnd()*.64,palettes[4]);}
      polygon(c,[0,332,240,310,490,332,740,302,966,330,1280,332,1280,480,0,480],palettes[4]);
      for(let x=-18;x<1305;x+=28)canopy(c,x,385+13*Math.sin(x*.018),.65+rnd()*.43,[palettes[4],palettes[5],palettes[6],palettes[7]],x+62);
    }else if(mission===1) {
      for(let x=0;x<tileWidth;x+=24){const h=45+rnd()*48;roof(c,x,351+rnd()*10,45+rnd()*31,h,'#a58e78','#d5b793','#a0917f');}
      for(let x=-15;x<1325;x+=55) {
        const y=388+rnd()*11;
        if(rnd()>.29)roof(c,x,y,70+rnd()*54,63+rnd()*67,'#829793','#dac4a0','#75918b');
        else canopy(c,x,y,.72+rnd()*.28,[palettes[4],palettes[5],palettes[6],palettes[7]],x+73);
      }
      roof(c,640,315,75,58,'#a87863','#e1caa5','#a08c76');
      roof(c,640,285,57,48,'#ad7e68','#ebcfa4','#9f8a70');
      roof(c,640,259,37,37,'#a37b66','#dfbf9a','#a08b76');
      line(c,640,223,640,190,'#958575',2);
    }else{
      for(let x=-17;x<1310;x+=29) {
        const yy=269+22*Math.sin(x/tileWidth*TAU*4)+rnd()*8;
        cliff(c,x,yy,1.35+rnd()*.45,'#6e9088','#8eaa98'); pine(c,x,yy-10,.4+rnd()*.5,'#738f7c');
        if(rnd()>.62){
          const w=8+rnd()*26;
          polygon(c,[x,yy+1,x+w,yy+2,x+w+10,401,x-5,401],'#b3d8c5');
          line(c,x+w*.56,yy+10,x+w*.62,384,'#d3e4ce',2.2);
        }
      }
      for(let x=-20;x<1300;x+=46)cliff(c,x,364+rnd()*16,1.1+rnd()*.5,'#62887f','#89ab96');
    }
  });
  const near=makeTile(c=>{
    const rnd=random(198+mission);
    if(mission===0){
      for(let x=-25;x<1320;x+=46)canopy(c,x,461+rnd()*18,.77+rnd()*.6,['#395d52','#4d7660','#6c946e','#91ad7c'],x+48);
      for(let x=20;x<tileWidth;x+=180) {
        c.save(); c.translate(x,475); const s=.8+rnd()*.6; c.scale(s,s);
        polygon(c,[-9,0,-3,-63,-21,-114,-10,-95,1,-78,9,-132,10,-81,30,-110,13,-65,11,0],'#4b6a53');
        c.restore();
      }
    }else if(mission===1){
      for(let x=-5;x<1330;x+=91){
        if(rnd()>.24)roof(c,x,470+rnd()*14,103+rnd()*55,82+rnd()*86,'#677e7d','#c9a781','#536c6e');
        else canopy(c,x,480,1.2+rnd()*.4,['#596e5b','#69896a','#83a077','#a2ae81'],x+12);
      }
      c.strokeStyle='#74837a'; c.lineWidth=1.6; c.beginPath(); c.moveTo(0,343);
      for(let x=0;x<=1280;x+=160) {c.quadraticCurveTo(x+80,378,x+160,343);line(c,x,331,x,430,'#74837a',3);c.moveTo(x+160,343);}c.stroke();
    }else{
      for(let x=-25;x<1310;x+=35){const yy=456+rnd()*15;cliff(c,x,yy,.8+rnd()*.85,'#527b70','#759b83');if(rnd()<.73)canopy(c,x+5,yy,.43+rnd()*.7,['#4d7568','#598172','#719785','#91ae92'],x+84);}
    }
  });
  const theme=['forest','village','waterfall'][mission],backdrop=new Image(),terrain=new Image();
  backdrop.src = new URL('../assets/'+theme+'-scene.webp',import.meta.url).href;
  terrain.src = new URL('../assets/'+theme+'-ground.webp',import.meta.url).href;
  if(!propAtlas){propAtlas=new Image();propAtlas.src=new URL('../assets/training-props.webp',import.meta.url).href;}
  return {mountains,mid,near,backdrop,terrain,texture:earthTexture(mission),fx:combatArt()};
}

function tiled(c, canvas, view, camera, floor, parallax, yOffset = 0) {
  const start=-mod(camera*parallax,tileWidth);
  for(let x=start;x<view.w;x+=tileWidth)c.drawImage(canvas,x,floor-tileHeight+yOffset,tileWidth,tileHeight);
}

function skyScene(c,s,v,art) {
  const lvl=s.level, m=s.mission, floor=v.floor, camera=s.camera, time=s.clock;
  const sunY=Math.max(72,Math.min(floor-213,v.h*.25));
  if(!art.backdrop.complete || !art.backdrop.naturalWidth) {
  const sky=c.createLinearGradient(0,0,0,Math.max(floor+60,80));
  sky.addColorStop(0,lvl.sky[0]); sky.addColorStop(.61,lvl.sky[1]); sky.addColorStop(1,lvl.sky[2]); c.fillStyle=sky; c.fillRect(0,0,v.w,v.h);
  const sunX=v.w*.76-camera*.014, sz=m===1?39:32;
  const glow=c.createRadialGradient(sunX,sunY,sz*.56,sunX,sunY,sz*2.9);
  glow.addColorStop(0,'rgba(255,237,172,.68)');glow.addColorStop(1,'rgba(255,239,167,0)');c.fillStyle=glow;c.fillRect(sunX-sz*3,sunY-sz*3,sz*6,sz*6);
  oval(c,sunX,sunY,sz,sz,m===1?'#ffe4a8':'#f6edbf');
  for(let i=0;i<Math.ceil(v.w/250)+2;i++){
    const x=i*265-mod(camera*.074+time*.8,265*5)-170;
    const idx=Math.floor((camera*.074+time*.8)/(265*5))*5+i;
    const y=Math.max(50,floor-365)+Math.sin(idx*3.62)*37;
    cloud(c,x,y,.6+((idx%3+3)%3)*.18,'rgba(255,250,224,.65)');
  }
  tiled(c,art.mountains,v,camera,floor,.12,8);
  tiled(c,art.mid,v,camera,floor,.25,5);
  tiled(c,art.near,v,camera,floor,.43,30);
  }else{
    const source=art.backdrop, aspect=source.naturalWidth/source.naturalHeight;
    const w=Math.max(v.w*1.32,(floor+99)*aspect),h=w/aspect;
    const excess=w-v.w,travel=Math.min(excess,v.w*.35);
    const pan=Math.min(1,Math.max(0,camera/Math.max(1,lvl.finish+160-v.w)));
    const offset=(excess-travel)*.49+travel*pan;
    c.drawImage(source,-offset,floor+98-h,w,h);
  }
  if(m!==1){
    const waterY=floor+89;
    const pool=c.createLinearGradient(0,waterY,0,Math.max(waterY+80,v.h));
    pool.addColorStop(0,m===0?'#9fb6a0':'#99d0bd');pool.addColorStop(.13,m===0?'#739b8e':'#61a9a4');pool.addColorStop(1,m===0?'#476f68':'#467d7d');
    c.fillStyle=pool;c.fillRect(0,waterY,v.w,Math.max(0,v.h-waterY));
    for(let row=0;waterY+row*27<v.h;row++){
      for(let j=0;j<Math.ceil(v.w/68)+1;j++){
        const x=j*71-mod(camera*.36+time*(2.1+row*.08)+row*34,71),y=waterY+row*27+Math.sin(row*4+j*1.7)*5;
        line(c,x,y,x+11+Math.sin(j*9.1+row)*7,y,'rgba(207,232,196,.31)',1.3);
      }
    }
    for(let i=0;i<Math.ceil(v.w/36)+3;i++){
      const x=i*49-mod(camera*.5+time*5,49)-12, y=waterY+9+Math.sin(i*7.3)*7;
      line(c,x,y,x+12+(i%3)*5,y,'rgba(226,247,213,.55)',1.8);
    }
  }else{
    if(v.h>floor+98){c.fillStyle='#c6ab88';c.fillRect(0,floor+97,v.w,v.h-floor-96);}
    const haze=c.createLinearGradient(0,floor-15,0,floor+130);
    haze.addColorStop(0,'rgba(231,198,158,0)');haze.addColorStop(1,'#c6ab88');c.fillStyle=haze;c.fillRect(0,floor-15,v.w,Math.max(0,v.h-floor+15));
  }
  for(let i=0;i<4;i++){
    const x=mod(v.w*.12+i*15+time*2.8-camera*.047,v.w+70)-33;
    const y=Math.max(38,sunY-13)+Math.sin(i*2)*7;
    c.beginPath();c.moveTo(x-3.5,y-1);c.quadraticCurveTo(x-1,y+Math.sin(time*3+i)*2,x,y+1.2);c.quadraticCurveTo(x+1.5,y-1.6,x+4,y-1.8);
    c.strokeStyle='rgba(53,81,77,.64)';c.lineWidth=1.1;c.stroke();
  }
}

function earthTexture(m) {
  if(m===1)return null;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=320;
  const c=canvas.getContext('2d'), rnd=random(714+m*21);
  c.lineCap='round';c.lineJoin='round';
  const stone=m===0?['#827b5d','#726b51','#69664f','#96896a','#a29471']:['#71837d','#627672','#5c6d6b','#879990','#a0ada1'];
  c.fillStyle=m===0?'#625e47':'#556b68';c.fillRect(0,0,512,320);
  // Offset strata and chipped faces follow the cliff shelf, with fine ink hatching.
  for(let row=0;row<6;row++){
    let x=-48-(row%2)*29, y=row*48-6;
    while(x<515){
      const w=34+rnd()*58, h=30+rnd()*28, cy=y+rnd()*17;
      const outline=[x,cy+8,x+w*.19,cy-2,x+w*.66,cy-5,x+w,cy+9,x+w*.83,cy+h*.76,x+w*.57,cy+h,x+w*.11,cy+h*.86,x-4,cy+h*.48];
      polygon(c,outline,stone[Math.floor(rnd()*3)],m===0?'#514f3e':'#485d5c',1.2);
      polygon(c,[x,cy+8,x+w*.19,cy-2,x+w*.66,cy-5,x+w*.81,cy+1,x+w*.49,cy+2,x+w*.28,cy+5,x+w*.09,cy+12],stone[3]);
      polygon(c,[x+w*.57,cy+h,x+w*.74,cy+h*.60,x+w,cy+9,x+w*.83,cy+h*.76],m===0?'#5d5845':'#4d6260');
      for(let j=0;j<5;j++){const xx=x+8+rnd()*w*.61,yy=cy+h*(.18+rnd()*.49);line(c,xx,yy,xx+3+rnd()*9,yy-2-rnd()*4,'rgba(42,47,36,.20)',.8);}
      if(rnd()>.44){const xx=x+w*.5;line(c,xx,cy+3,xx-4,cy+12,stone[1],1.2);line(c,xx-4,cy+12,xx-2,cy+17,stone[1],1);}
      x+=w-2;
    }
  }
  for(let i=0;i<4500;i++){
    const x=rnd()*512,y=rnd()*320;
    line(c,x,y,x+rnd()*4,y-rnd()*2,rnd()>.47?'rgba(34,40,29,.14)':'rgba(225,209,158,.12)',.6+rnd()*.8);
  }
  for(let i=0;i<24;i++){
    const x=rnd()*512,y=rnd()*70,s=rnd()*.8+.3;
    c.strokeStyle=m===0?'#8c7750':'#9caa8b';c.lineWidth=1.2;
    c.beginPath();c.moveTo(x,0);c.quadraticCurveTo(x-6*s,y*.4,x+3*s,y*.67);c.quadraticCurveTo(x+3*s,y*.8,x-4*s,y+4);c.stroke();
  }
  const fade=c.createLinearGradient(0,90,0,320);fade.addColorStop(0,'rgba(48,49,35,0)');fade.addColorStop(1,'rgba(40,47,35,.3)');
  c.fillStyle=fade;c.fillRect(0,90,512,230);return canvas;
}

function ground(c,s,v,art) {
  const lvl=s.level, m=s.mission, left=s.camera-15, right=s.camera+v.w+15;
  const deep=v.h-v.floor+80;
  const painted=art.terrain.complete && art.terrain.naturalWidth>0;
  for(const [a,b,h] of lvl.ground){
    if(b<left||a>right)continue;
    const x0=Math.max(a,left), x1=Math.min(b,right), y=-h;
    c.save();c.beginPath();c.rect(a,y,b-a,deep+h);c.clip();
    if(painted){
      const img=art.terrain,w=512,ht=w*img.naturalHeight/img.naturalWidth;
      const base=['#383e31','#715039','#344b4a'][m];
      c.fillStyle=base;c.fillRect(x0,y+ht-1,x1-x0,Math.max(0,deep+h-ht+2));
      for(let i=Math.floor(x0/w);i<=Math.floor(x1/w);i++){
        const flipped=Math.abs(i%2)===1;
        c.save();c.translate(i*w+(flipped?w:0),y);c.scale(flipped?-1:1,1);
        c.drawImage(img,0,0,w+.4,ht+.3);
        if(deep+h>ht+1){
          const extension=deep+h-ht, slice=2;
          c.drawImage(img,0,img.naturalHeight-slice,img.naturalWidth,slice,0,ht,w+.4,Math.min(100,extension)+1);
          const fade=c.createLinearGradient(0,Math.max(0,ht-10),0,ht+Math.min(99,extension));
          fade.addColorStop(0,'rgba(40,48,37,0)');fade.addColorStop(1,base);c.fillStyle=fade;c.fillRect(0,ht-10,w+.4,Math.min(100,extension)+12);
        }
        c.restore();
      }
      c.fillStyle='rgba(36,43,31,.21)';c.fillRect(a,y+2,3,Math.max(0,deep+h-2));c.fillRect(b-4,y+3,4,Math.max(0,deep+h-3));
    }else if(m===1){
      c.fillStyle='#d1a37f';c.fillRect(x0,y+37,x1-x0,deep+h);
      for(let i=Math.floor(x0/62);i<=Math.ceil(x1/62);i++) {
        const x=i*62;
        c.fillStyle='#aa765d';c.fillRect(x,y+39,5,deep+h);
        c.fillStyle='#645754';c.fillRect(x+12,y+61,38,46);
        c.fillStyle='#99aaa1';c.fillRect(x+15,y+64,30,37);
        line(c,x+30,y+64,x+30,y+102,'#73665a',2);line(c,x+15,y+81,x+45,y+81,'#73665a',2);
        line(c,x+10,y+108,x+52,y+108,'#8f6e5c',3.4);
      }
      c.fillStyle='#475e64';c.fillRect(x0,y+2,x1-x0,36);
      for(let i=Math.floor(x0/16)-1;i<=Math.ceil(x1/16);i++){
        const x=i*16;polygon(c,[x+8,y,x+23,y,x+13,y+27,x-3,y+27],'#65868a','#49646b',1);
        line(c,x+8,y+3,x-1,y+25,'#91a9a4',1.5);oval(c,x+4,y+30,7,3.7,'#526d72','#3f555d',.9);
      }
      c.fillStyle='#b7c1a9';c.fillRect(x0,y,x1-x0,3);
    }else{
      c.fillStyle=lvl.groundSide;c.fillRect(x0,y,x1-x0,deep+h);
      for(let i=Math.floor(x0/512);i<=Math.ceil(x1/512);i++){
        c.drawImage(art.texture,i*512,y+7);
        if(deep+h>327)c.drawImage(art.texture,i*512,y+327);
      }
      c.fillStyle=lvl.groundTop;c.fillRect(x0,y,x1-x0,14);
      c.fillStyle=lvl.turf;c.fillRect(x0,y,x1-x0,4.5);
      for(let i=Math.floor(x0/15);i<Math.ceil(x1/15)+1;i++){
        const x=i*15, d=3+Math.sin(i*13.4)*3;
        polygon(c,[x-3,y+5,x+2+d,y+9+d,x+12,y+3],lvl.groundTop);
        if(i%3!==0){
          const l=5+Math.abs(Math.sin(i*5.3))*13;
          polygon(c,[x-2,y+3,x+5,y+2,x+2,y+8,x+5,y+l,x+2,y+l+2,x-1,y+l-5,x-2,y+9],m===0?'#738849':'#779d82');
          line(c,x,y+5,x+2,y+l-1,m===0?'#91a765':'#91b397',1.1);
        }
      }
    }
    if(!painted){
    const under=c.createLinearGradient(0,y+90,0,Math.max(y+105,deep));
    under.addColorStop(0,'rgba(32,51,49,0)');under.addColorStop(1,m===1?'rgba(70,56,60,.27)':'rgba(35,58,56,.53)');c.fillStyle=under;c.fillRect(x0,y+90,x1-x0,deep);
    }
    c.restore();
    if(m!==1&&!painted){
      for(let i=Math.ceil(Math.max(a+12,left)/29);i*29<Math.min(b-3,right);i++){
        const x=i*29, size=1+Math.sin(i*8.1)*.3;
        polygon(c,[x-5,y,x-7*size,y-4*size,x-2,y-1,x,y-7*size,x+1,y-1,x+6,y-4,x+4,y],i%2?lvl.turf:lvl.groundTop);
        if(i%9===0){oval(c,x+8,y-3,2,2,m===0?'#f2d19a':'#c0d5a8');line(c,x+7,y,x+8,y-2,lvl.turf,1);}
      }
    }
    line(c,a,y+3,a,Math.min(deep,y+84),lvl.ink,2);line(c,b,y+3,b,Math.min(deep,y+86),lvl.ink,2);
  }
  for(const [a,b,h] of lvl.ledges){
    if(b<left||a>right)continue;
    const y=-h;
    if(m===0){
      polygon(c,[a-3,y+1,a+6,y-2,b-4,y-2,b+3,y+2,b-2,y+13,a+6,y+14],'#806649','#524d3b',2.2);
      line(c,a+5,y+1,b-2,y,'#bed084',3);line(c,a+12,y+9,b-12,y+8,'#ac895f',1.5);
      for(const x of [a+14,b-14]){line(c,x,y-1,x+2,y+13,'#d7b67b',3);line(c,x+4,y-1,x+6,y+13,'#a68a59',1.2);}
      polygon(c,[a+24,y+14,a+38,y+14,a+20,y+29],'#685c43');polygon(c,[b-36,y+14,b-24,y+14,b-18,y+25],'#685c43');
    }else if(m===1){
      polygon(c,[a-8,y+2,a+2,y-2,b-2,y-2,b+8,y+2,b-6,y+12,a+5,y+12],'#607b80','#384e55',2);
      line(c,a-2,y,b+2,y,'#b1bba4',2.5);
      for(let x=a+8;x<b;x+=14)line(c,x,y+2,x-5,y+10,'#475e65',1.6);
      polygon(c,[a+18,y+12,a+33,y+12,a+16,y+28],'#816859');polygon(c,[b-33,y+12,b-19,y+12,b-14,y+27],'#816859');
    }else{
      polygon(c,[a-3,y+2,a+6,y-2,b-8,y-2,b+3,y+3,b-7,y+15,b-32,y+25,a+16,y+20],'#718f81','#405d5e',2);
      polygon(c,[a,y+2,a+7,y-3,b-8,y-3,b+2,y+2,b-20,y+7,a+13,y+6],'#a3bfa1');
      line(c,a+31,y+8,a+23,y+17,'#4f716c',1.6);line(c,b-18,y+7,b-27,y+17,'#4f716c',1.4);
    }
    if(painted){
      const img=art.terrain, span=b-a, src=Math.min(img.naturalWidth*.62,span*3.2), from=mod(a*.93,img.naturalWidth-src);
      const depth=m===2?19:11;
      c.save();c.beginPath();c.moveTo(a-2,y);c.lineTo(b+2,y);c.lineTo(b-5,y+depth*.68);c.lineTo(b-19,y+depth);c.lineTo(a+7,y+depth*.88);c.closePath();c.clip();
      c.drawImage(img,from,0,src,Math.min(img.naturalHeight,depth*3.5),a-2,y,span+4,depth);c.restore();
      if(m===0){for(const x of [a+12,b-14]){line(c,x,y,x+2,y+12,'#ccb688',1.9);line(c,x+3,y,x+5,y+12,'#b6a279',1.2);}}
    }
  }
}

function leafMark(c,x,y,size,color) {
  c.save();c.translate(x,y);c.scale(size,size);c.strokeStyle=color;c.lineWidth=1.3;c.beginPath();
  c.moveTo(-4,1);c.lineTo(-7,4);c.lineTo(-1.8,3.8);
  c.bezierCurveTo(4,5.5,6,-1,2.5,-3);c.bezierCurveTo(-1,-5,-4,-1,-2,1.1);
  c.bezierCurveTo(.1,3,2.9,.7,1,-.7);c.moveTo(2.2,-3);c.lineTo(5.7,-5);c.stroke();c.restore();
}

function leg(c,x,y,a,lift,far) {
  c.save(); c.translate(x,y);c.rotate(a);
  const boot=far?'#283339':'#344249', pants=far?'#c75d30':'#eb8038';
  polygon(c,[-5,-2,5,-2,6,9,3.7,19,-3.8,19,-6,10],pants,ink,1.8);
  c.translate(0,17);c.rotate(-lift);
  polygon(c,[-4,-2,4,-1,3.6,10,10.5,12,11.3,15,9.5,17,-4.3,16,-5,12],boot,ink,1.7);
  line(c,-3,12,5,12,'#71909b',1.4);line(c,-3.7,15.3,10.1,15.3,'#9cac9d',1.4);c.restore();
}

function arm(c,x,y,a,far) {
  c.save();c.translate(x,y);c.rotate(a);
  polygon(c,[-5,-2,-2,-5,4,-5,6,0,4,11,-3,13,-5,9],far?'#a64e28':'#ef8536',ink,1.8);
  polygon(c,[-3,9,4,8,5,18,-2.5,19,-4,16],far?'#28353a':'#36434a',ink,1.6);
  oval(c,1,21,4.5,5.2,'#f1ae71',ink,1.5,-.18);
  line(c,1,22,3,23,'#c48659',.8);c.restore();
}

function naruto(c,p,t) {
  const speed=Math.abs(p.vx), running=p.onGround && speed>15, air=!p.onGround;
  const phase=p.stride, cycle=Math.sin(phase);
  const bob=running ? -Math.abs(Math.cos(phase))*2.7 : (air?0:Math.sin(t*2.7)*.7);
  c.save();c.translate(p.x,-p.y);c.scale(p.face,1);
  if(p.flash>0 && Math.floor(p.flash*12)%2===1)c.globalAlpha=.74;
  c.translate(0,bob);
  // The legs alternate independently while the scarf stays in the slipstream.
  leg(c,-3,-27,air?.6:(running?cycle*.83:.12),air?.81:(running?Math.max(0,-cycle)*1.1:.12),true);
  leg(c,3,-28,air?-.63:(running?-cycle*.84:-.08),air?.15:(running?Math.max(0,cycle)*1.12:.05),false);
  c.translate(0,-30);c.rotate(air?.12:running?.23:.035);
  const wind=running?1:air?.76:.39, flutter=Math.sin(phase*1.6+t*4)*2.4;
  polygon(c,[-12,-30,-19,-29,-24-15*wind,-25+flutter,-34-11*wind,-26+flutter,-24-12*wind,-29+flutter,-19,-33],'#3c4952',ink,1.25);
  polygon(c,[-12,-31,-21,-31,-27-12*wind,-36-flutter*.5,-22-6*wind,-35,-16,-34],'#26333d',ink,1.15);
  arm(c,-5,-15,air?1.73:running?1.65+.19*cycle:.26,true);
  polygon(c,[-6,-23,6,-23,10,-14,11,-1,6,5,-8,5,-12,1,-10,-12],'#ef812f',ink,2.3);
  polygon(c,[-6,-23,6,-23,10,-15,5,-11,2,-12,-8,-10,-11,-13],'#34414a',ink,1.5);
  polygon(c,[-11,-5,-6,-5,-6,3,-10,2],'#bf572a');
  line(c,4,-15,4.8,2,'#f6c270',1.4);line(c,5.6,-15,6.3,2,'#733e2c',.85);
  line(c,-8,2,7,2,'#a6522f',1.2);
  polygon(c,[-12,-1,-7,-2,-6,5,-11,7,-14,5],'#a78661',ink,1.3);
  line(c,-13,2,-8,1,'#d9b47e',1.1);
  arm(c,4,-15,p.cast>.15?-1.35:(air?1.17:running?1.44-.2*cycle:-.11),false);
  c.translate(.7,-19);c.rotate(running?-.12:-.035);
  // Spiked silhouette, steel forehead protector and cheek marks remain visible at phone size.
  polygon(c,[-14,-7,-18,-5,-17,-11,-23,-12,-18,-17,-23,-21,-15,-23,-20,-30,-10,-28,-9,-35,-3,-30,3,-37,5,-30,14,-35,14,-29,22,-28,17,-23,24,-22,18,-17,21,-13,15,-10,13,-2,-7,1],'#f4b62f',ink,2);
  polygon(c,[-18,-20,-13,-21,-16,-26,-7,-24,-7,-30,0,-26,4,-32,7,-26,13,-30,13,-26,18,-26,13,-21],'#ffdf58');
  c.fillStyle='#f7b477';c.strokeStyle=ink;c.lineWidth=1.8;c.beginPath();
  c.moveTo(-12,-18);c.bezierCurveTo(-8,-22,8,-23,15,-18);c.bezierCurveTo(17,-15,16,-12,17,-9);c.lineTo(20,-7.5);c.lineTo(17,-5.6);c.bezierCurveTo(17,-.5,10,5.7,3,5.8);c.bezierCurveTo(-3,5.7,-9,2,-11,-4);c.quadraticCurveTo(-17,-2,-17,-8);c.quadraticCurveTo(-17,-12,-12,-10);c.closePath();c.fill();c.stroke();
  polygon(c,[-12,-12,-9,-13,-9,-3,-12,-5],'#df925e');
  line(c,-14,-8,-11.5,-7,'#bc8058',1.1);
  polygon(c,[-16,-19,-9,-23,11,-23,18,-20,17,-13,10,-14,-8,-13,-14,-10],'#303d48',ink,1.5);
  polygon(c,[-2,-21,13,-21,15,-19,15,-15,-2,-15,-4,-17],'#bdced0',ink,1);
  line(c,-1,-20,12,-20,'#f2e8ce',.8);oval(c,-1.5,-17.7,.6,.6,ink);oval(c,13,-17.7,.6,.6,ink);
  leafMark(c,6.5,-17.7,.45,'#36464b');
  polygon(c,[-11,-22,-9,-17,-5,-21,-4,-18,0,-22,2,-23],'#ffd34d');
  if(t%3.87<.11 && !air){line(c,7,-9.4,13,-9.2,ink,1.6);}
  else{
    oval(c,10,-9.1,3.8,3.1,'#fff0d8',ink,.95);
    oval(c,11,-8.9,1.8,2.6,'#5bafc7');oval(c,11.4,-9.1,.8,1.6,'#273b4a');
    oval(c,11.5,-10.2,.57,.57,'#fff6d8');
  }
  line(c,6,-12.3,13,-11.8,'#845837',1.5);line(c,10,.6,14,-.2,'#744d41',1);
  for(let i=0;i<3;i++)line(c,-3.8,-5+i*2.8,1.8,-3.6+i*2,ink,1.1);
  c.restore();
}

function standbyFighter(c,p,hero){
  const mask=hero==='kakashi',skin='#ebbb89',green=mask?'#758369':'#3e824f';
  c.save();c.translate(p.x,-p.y);c.scale(p.face,1);
  line(c,-4,-32,-11,-4,mask?'#334453':'#435e40',10);line(c,4,-32,11,-5,green,10);
  line(c,-11,-4,-6,-3,'#303637',5);line(c,11,-4,17,-3,'#303637',5);
  polygon(c,[-9,-63,7,-64,12,-35,3,-27,-10,-31,-14,-46],green,ink,2);
  line(c,7,-55,19,-46,green,7);line(c,19,-46,27,-47,skin,5);
  oval(c,1,-72,12,13,skin,ink,1.8);
  if(mask){
    polygon(c,[-11,-71,-17,-83,-10,-83,-15,-94,-6,-89,-5,-100,1,-91,10,-96,8,-88,16,-85,10,-77],'#d7e3e5',ink);
    polygon(c,[-12,-74,12,-77,11,-71,-11,-68],'#39516a',ink);
    polygon(c,[-10,-68,13,-70,10,-61,0,-58,-9,-62],'#384851',ink);
  }else{
    oval(c,0,-78,14,10,'#263b32',ink);
    line(c,-5,-72,2,-70,ink,3.6);line(c,6,-70,11,-71,ink,3.4);
    line(c,-9,-14,-11,-6,'#e99254',8);line(c,9,-14,11,-6,'#e99254',8);
  }
  c.restore();
}

function drawNinja(c,p,t,options={}) {
  const fx=options.fx, gold=options.gold||0;
  const fighter=options.fighter||fighterFor('naruto'), isNaruto=fighter.id==='naruto';
  const atlas=fighterSprite(fighter),normalReady=hasImage(atlas),goldReady=isNaruto&&hasImage(fx?.goldActions);
  if(!normalReady && !goldReady && (!isNaruto||!hasImage(fx?.cells))){
    if(isNaruto)naruto(c,p,t);else standbyFighter(c,p,fighter.id);
    return false;
  }
  const running=p.onGround&&Math.abs(p.vx)>22;
  const phase=p.stride;
  let pose=0;
  if(p.cast>.12)pose=5;
  else if(!p.onGround)pose=4;
  else if(running)pose=[1,2,3,2][Math.floor(phase*2/Math.PI)%4];
  if(options.pose!==undefined)pose=options.pose;
  const land=p.squash||0;
  const rise=p.onGround?0:Math.max(0,Math.min(1,p.vy/450));
  const bob=running?-Math.abs(Math.sin(phase))*2.1:p.onGround?Math.sin(t*2.4)*.5:0;
  const sx=1+land*.29-rise*.021, sy=1-land*.36+rise*.035;
  const size=106*(options.scale||1);
  c.save();c.translate(p.x,-p.y+bob+.9);c.scale(p.face*sx,sy);
  if(p.flash>0 && Math.floor(p.flash*12)%2===1)c.globalAlpha*=.73;
  if(isNaruto && options.awakePose && hasImage(fx?.cells)){
    const sz=size*.99;
    paintCell(c,fx,2,0,sz*(.5-482/512),sz);
  }else{
    const sprite=(sheet,alpha)=>{
      const sw=sheet.naturalWidth/6;
      c.save();c.globalAlpha*=alpha;
      c.drawImage(sheet,pose*sw,0,sw,sheet.naturalHeight,-size*.5,-size*250/256,size,size);
      c.restore();
    };
    if(normalReady&&(!goldReady||gold<.99))sprite(atlas,1);
    if(goldReady && (gold>.025||!normalReady))sprite(fx.goldActions,normalReady?gold:1);
    if(!normalReady&&!goldReady)paintCell(c,fx,2,0,size*(.5-482/512),size);
  }
  c.restore();return true;
}

function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

function sparkle(c,x,y,r,color) {
  polygon(c,[x,y-r,x+r*.23,y-r*.22,x+r,y,x+r*.23,y+r*.22,x,y+r,x-r*.23,y+r*.22,x-r,y,x-r*.23,y-r*.22],color);
}

function collectible(c,item,kind,t) {
  const bob=kind==='seal'?Math.sin(t*2+item.x)*1.2:Math.sin(t*3.3+item.x*.012)*3.2;
  c.save();c.translate(item.x,-item.y+bob); const bright=kind==='bell'?'#ffe792':kind==='scroll'?'#ffdda2':'#aaf9e9';
  glow(c,0,0,28+Math.sin(t*4+item.x)*2,kind==='seal'?'rgba(75,242,222,.48)':'rgba(255,227,114,.45)');
  if(propAtlas?.complete && propAtlas.naturalWidth>0){
    const index=kind==='bell'?0:(kind==='scroll'?1:2),cell=propAtlas.naturalWidth/4,sz=41;
    c.save();
    c.rotate(kind==='seal'?Math.sin(t*1.25+item.x)*.17:Math.sin(t*2+item.x*.11)*.08);
    c.drawImage(propAtlas,index*cell,0,cell,propAtlas.naturalHeight,-sz*.5,-sz*.5,sz,sz);c.restore();
    if(kind==='seal'){
      const angle=t*1.35+item.x;sparkle(c,Math.cos(angle)*16,Math.sin(angle)*15,2.6,'#c0fff2');
    }
  }else if(kind==='bell') {
    c.rotate(Math.sin(t*2+item.x*.11)*.12);
    oval(c,0,-11,3.8,4.9,null,'#614737',2.2);
    oval(c,0,-12,2.6,3.9,null,'#f8d77d',1.4);
    c.fillStyle='#6d4832';c.strokeStyle='#493a2d';c.lineWidth=1.7;c.beginPath();
    c.moveTo(-10,6);c.bezierCurveTo(-8,2,-9,-9,-1,-10);c.bezierCurveTo(8,-11,9,1,10,5);c.lineTo(12,8);c.quadraticCurveTo(0,13,-12,8);c.closePath();c.fill();c.stroke();
    c.fillStyle='#edb64e';c.beginPath();c.moveTo(-9,5);c.quadraticCurveTo(-7,-8,-1,-8);c.quadraticCurveTo(6,-8,6,5);c.closePath();c.fill();
    line(c,-9,6,9,6.2,'#ffe885',2.2);oval(c,0,11,2.2,2.2,'#e7a23d','#6d4930',.8);line(c,-4,-4,-5,1.4,'#fff1ab',1.9);
  }else if(kind==='scroll') {
    c.rotate(-.28+Math.sin(t*2+item.x)*.04);
    polygon(c,[-12,-8,12,-8,12,8,-12,8],'#f7d28d','#604933',1.8);
    for(const x of [-12,11]){c.fillStyle='#883e35';c.fillRect(x-1.5,-10,4.4,20);line(c,x-1.6,-10,x+3,-10,'#493b32',1.4);line(c,x-1.6,10,x+3,10,'#493b32',1.4);}
    polygon(c,[-3,-9,4,-9,4,8,-3,8],'#b4573e','#754331',.9);oval(c,.6,-.3,2.7,2.6,'#e4a450');
    line(c,-8,-5,-5,-5,'#fff2bb',1.4);line(c,6,-5,8,-5,'#fff2bb',1.4);
  }else{
    c.rotate(t*.22);
    polygon(c,[0,-17,13,-11,17,2,10,14,-3,17,-15,8,-15,-7],'#436d70','#c8f5ce',2.1);
    oval(c,0,0,11.4,11.4,'#3c9d9c','#9cf4de',1.5);
    arc(c,0,0,7.3,-2.9,1.6,'#c2fff1',1.9);
    arc(c,-.5,.1,3.8,.65,5.3,'#c2fff1',1.6);
    for(let i=0;i<3;i++){const a=i*TAU/3+t*.8;sparkle(c,Math.cos(a)*15.5,Math.sin(a)*15.5,2.1,'#d7fff0');}
  }
  if(kind!=='seal'){
    const a=t*1.8+item.x*.08;sparkle(c,Math.cos(a)*15,-5+Math.sin(a)*11,2.3+Math.sin(a)*.6,bright);
  }
  c.restore();
}

function dummy(c,x,base,broken) {
  c.save();c.translate(x,-base);
  if(!broken && propAtlas?.complete && propAtlas.naturalWidth>0){
    const cell=propAtlas.naturalWidth/4,sz=73;
    c.drawImage(propAtlas,3*cell,0,cell,propAtlas.naturalHeight,-sz*.5,-sz*.96,sz,sz);c.restore();return;
  }
  polygon(c,[-6,0,-5,-20,4,-20,5,0],'#7e6043','#453e33',1.4);
  if(!broken){
    polygon(c,[-8,-12,-10,-38,-7,-53,8,-52,10,-37,7,-12],'#bd965d','#564936',1.7);
    oval(c,0,-51,7.6,2.9,'#d8b785','#62513a',1);line(c,-5,-37,6,-38,'#8c6e4a',1);
    for(let i=0;i<3;i++)line(c,-9,-21+i*2.4,8,-23+i*2.4,'#d6c18b',1.7);
    oval(c,0,-36,5,5,'#f4d49b','#a25d43',1.3);oval(c,0,-36,2,2,'#be704e');
  }else polygon(c,[-7,-13,-8,-22,-4,-19,-1,-25,2,-20,5,-23,8,-19,6,-13],'#ae915d','#574e37',1.4);
  c.restore();
}

function flag(c,x,base,checked,t) {
  c.save();c.translate(x,-base);
  line(c,0,0,0,-74,'#5c5741',3.5);line(c,-.8,-71,-.8,-3,'#cfb47b',1.25);
  oval(c,0,-75,2.8,3.1,'#d5a65b','#6b5d42',.9);
  const flap=Math.sin(t*4+x)*1.8;
  polygon(c,[1,-71,26,-69+flap,22,-51+flap,15,-55,1,-56],checked?'#e98646':'#f1dba6','#746a53',1.1);
  leafMark(c,13,-62+flap*.45,.72,checked?'#fff3c6':'#71816a');c.restore();
}

function gate(c,x,base,t) {
  c.save();c.translate(x,-base);
  oval(c,0,0,65,5,'rgba(47,54,43,.23)');
  for(const sign of [-1,1]){
    const cx=sign*42;
    polygon(c,[cx-5,0,cx-3,-111,cx+4,-111,cx+6,0],'#bb583c','#583f32',2.4);
    line(c,cx-1.8,-102,cx-.9,-8,'#df8961',2.4);polygon(c,[cx-7,0,cx-6,-11,cx+6,-11,cx+8,0],'#4b4c42','#443f35',1);
  }
  polygon(c,[-61,-92,61,-92,59,-85,-59,-85],'#bd5e40','#6b4936',1.9);
  polygon(c,[-66,-113,-36,-109,36,-109,66,-113,63,-104,37,-101,-37,-101,-63,-104],'#b85539','#593f34',2);
  polygon(c,[-70,-119,-37,-113,37,-113,70,-119,65,-112,37,-107,-37,-107,-66,-112],'#36484a','#423d34',1.7);
  polygon(c,[-8,-105,8,-105,8,-89,-8,-89],'#765b3d','#e9c278',1.7);leafMark(c,0,-96,.79,'#f1d389');
  c.strokeStyle='#e0c28b';c.lineWidth=1.8;c.beginPath();c.moveTo(-41,-86);c.quadraticCurveTo(0,-68,42,-86);c.stroke();
  for(let i=-1;i<=1;i++){const xx=i*23;c.save();c.translate(xx,-77-Math.abs(i)*2);c.rotate(Math.sin(t*2+i)*.09);polygon(c,[-2,0,3,0,2,5,4,5,0,11,0,7,-3,7],'#f4eac7');c.restore();}
  c.restore();
}

function foreground(c,s,v) {
  const m=s.mission;
  for(let i=0;i<Math.min(13,Math.ceil(v.w/91));i++){
    const xx=mod(i*151-s.camera*.39-s.clock*(7+i%4),v.w+80)-40;
    const yy=mod(i*79+s.clock*(3+i%3),Math.max(20,v.floor-42))+5;
    const sway=Math.sin(s.clock*1.7+i);
    c.save();c.translate(xx,yy);c.rotate(sway*.7+i);
    if(m===2)oval(c,0,0,1.8+Math.abs(sway),.6,'rgba(224,250,231,.66)');
    else polygon(c,[-4,0,0,-1.6,4,0,0,1.8],m===0?'rgba(242,195,78,.79)':'rgba(245,204,131,.74)');
    c.restore();
  }
}

export function drawScene(c,s,v,art,reduced) {
  c.lineJoin='round';c.lineCap='round';
  skyScene(c,s,v,art);
  weather(c,s,v,art.fx,reduced);
  c.save();
  if(!reduced && s.shake>0)c.translate(Math.sin(s.clock*85)*s.shake*2,Math.cos(s.clock*93)*s.shake*1.4);
  c.translate(-s.camera,v.floor);
  const visible=x=>x>s.camera-130 && x<s.camera+v.w+130;
  for(let i=0;i<s.level.flags.length;i++){const x=s.level.flags[i];if(visible(x))flag(c,x,floorAt(s.level,x),i<=s.flag,s.clock);}
  if(visible(s.level.finish))gate(c,s.level.finish,floorAt(s.level,s.level.finish),s.clock);
  ground(c,s,v,art);
  reactiveLight(c,s,v,art.fx,reduced);
  for(const prop of s.dummies)if(visible(prop.x))dummy(c,prop.x,floorAt(s.level,prop.x),prop.broken);
  for(const item of s.items)if(!item.got && visible(item.x))collectible(c,item,s.level.type,s.clock);
  const p=s.player, floor=floorAt(s.level,p.x);
  if(floor!==null && p.y>=floor-1) {
    const alt=p.y-floor;oval(c,p.x,-floor+1,Math.max(6,15-alt*.04),2.8,'rgba(35,48,39,.28)');
  }
  const strength=cloakStrength(s),gold=Math.max(0,(strength-.19)/.81);
  auraBehind(c,s,v,art.fx,reduced,floor);
  for(const clone of s.manifestations)manifestation(c,s,clone,art.fx,drawNinja,reduced);
  if(s.echo && !reduced){
    c.save();c.globalAlpha=Math.min(.58,s.echo.life*1.7);drawNinja(c,s.echo,s.clock,{fx:art.fx,gold:.91,fighter:s.fighter});c.restore();
  }
  const awakePose=p.onGround && Math.abs(p.vx)<25 && s.clock<.7 && p.cast<.04;
  drawNinja(c,p,s.clock,{fx:art.fx,gold,awakePose,fighter:s.fighter});
  auraFront(c,s,art.fx,reduced);
  for(const shot of s.shots)if(visible(shot.x))projectile(c,shot,s.clock,art.fx,reduced);
  for(const hit of s.impacts)if(visible(hit.x))impactArt(c,hit,art.fx,reduced);
  for(const q of s.particles){
    const f=Math.max(0,Math.min(1,q.life/q.max));
    c.globalAlpha=f;
    if(q.type==='ring'){
      oval(c,q.x,-q.y,q.size*(1.6-f)+1,q.size*(1.6-f)*.66+.3,null,q.color,1.6+f);
    }else if(q.type==='star')sparkle(c,q.x,-q.y,q.size*(.3+f*.7),q.color);
    else if(q.type==='dust')oval(c,q.x,-q.y,Math.max(.5,q.size*(1.4-f*.55)),Math.max(.5,q.size*.59),q.color);
    else{c.save();c.translate(q.x,-q.y);c.rotate(q.spin*(q.max-q.life));c.fillStyle=q.color;c.fillRect(-q.size*.5,-q.size*.24,q.size,q.size*.48);c.restore();}
  }
  c.globalAlpha=1;c.restore();
  if(!reduced)foreground(c,s,v);
}
