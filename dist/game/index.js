import {newRun,step,cancelCharge} from './engine.js?v=4';
import {drawScene,makeArt,fighterSprite} from './art.js?v=4';
import {gameSound} from './sound.js?v=4';

const cssUrl=new URL('./game.css?v=4',import.meta.url).href;
if(![...document.styleSheets].some(sheet=>sheet.href===cssUrl)){
  const link=document.createElement('link');link.rel='stylesheet';link.href=cssUrl;document.head.append(link);
}

const paths={
  bell:'<path d="M7 16.5c2-2.5 1-7 5-8s5.7 2.9 6.2 5.5l1.7 2.5q-6.3 3.5-13 .8z"/><path d="M10.7 9c-2.4-5.1 3.6-7.3 4.2-2.3M12 19.4q1.7 2 3.3-.2"/>',
  scroll:'<path d="M6 7h12v11H6M5 5h3v14H5zM17 5h3v14h-3zM12 7v11"/>',
  seal:'<path d="M19.5 14.3a8.2 8.2 0 1 1-.8-6.7c1.7 3 .3 6.5-2.2 7.8-2.9 1.6-6.8.1-7.2-2.9-.4-2.6 2-4.3 4.1-3.6 2 .7 2.2 2.6 1.3 3.5"/>',
  watch:'<circle cx="12" cy="13.5" r="7.3"/><path d="M12 10v4l2.6 1.6M9.5 3.5h5M12 4v2M17 7l1.8-1.8"/>',
  pause:'<path d="M8 5.5v13M16 5.5v13" stroke-width="3.4"/>',
  run:'<path d="m8 20 4-6 3 2 3 4M6 12l3-4 3.8-.8 2 3.4 4 .5M9 16l3.5-7.6"/><circle cx="14.4" cy="4.5" r="1.6"/>',
  jump:'<path d="m5 13 7-7 7 7M12 7v12"/>',
  left:'<path d="m15.5 5-7 7 7 7"/>',right:'<path d="m8.5 5 7 7-7 7"/>',
  play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  return:'<path d="M9 6 4 11l5 5M5 11h10a4 4 0 0 1 4 4v2"/>',
  restart:'<path d="M5 9a7.6 7.6 0 1 1-.3 6M4.5 4.8v4.8h4.8"/>',
  flag:'<path d="M5 21V4m0 1.5c4-3.8 9 3.5 14-.6l-2 4.6 2 4.3c-4.8 3.6-9-3.1-14 .5"/>',
  leaf:'<path d="M5 15.8 2 19h6c7 2 14-4.7 9.5-10.3-2.9-3.9-9.1-1.5-9.5 2.7-.3 2.8 2.9 4.6 4.9 2.9 1.1-1.1.7-2.6-.5-3M16.6 7.2l4-4.3"/>',
  volume:'<path d="m3 10 4 0 5-4v12l-5-4H3zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  mute:'<path d="m3 10 4 0 5-4v12l-5-4H3zM16 9l5 6m0-6-5 6"/>'
};
const ico=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
const timer=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const keyActions={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyJ:'cast',KeyK:'cast'};
const artCache=new Map();

export function missionArt(mission) {
  if(!artCache.has(mission))artCache.set(mission,makeArt(mission));
  return artCache.get(mission);
}

export function startGame(host,{mission=0,sound=true,hero='naruto',build={},onReward=()=>{},onExit=()=>{},onFinish=()=>{},onSoundChange=()=>{}}={}) {
  mission=Math.max(0,Math.min(2,Number(mission)|0));
  let state=newRun(mission,hero,build), mode='playing', dead=false;
  const fighter=state.fighter;
  fighterSprite(fighter);
  const art=missionArt(mission), audio=gameSound(sound,fighter.id);
  const abort=new AbortController(), listen=(el,event,fn,opts={})=>el.addEventListener(event,fn,{...opts,signal:abort.signal});
  const root=document.createElement('section');
  root.className='kg';root.tabIndex=-1;root.setAttribute('aria-label',state.level.name+'，横版修行游戏');
  root.dataset.hero=fighter.id;
  root.style.setProperty('--fighter-color',fighter.color);
  if(fighter.id!=='naruto')root.style.setProperty('--fighter-cutin','url("'+fighter.card+'")');
  const countIcon=['bell','scroll','seal'][mission];
  const btn=(key,symbol,title)=>'<button type="button" data-control="'+key+'" class="kg-control kg-'+key+'" aria-label="'+title+'">'+ico(symbol)+'<span>'+title+'</span></button>';
  root.innerHTML='<header class="kg-head"><div class="kg-title"><div class="kg-badge"><img src="'+fighter.avatar+'" alt="'+fighter.name+'"></div><div><small>MISSION 0'+(mission+1)+' <i></i> '+state.level.place+'</small><h2>'+state.level.name+'</h2></div></div>'+
    '<div class="kg-chakra" role="meter" aria-label="'+fighter.skill+'蓄力" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span>'+ico('seal')+'<span>蓄力</span></span><div class="kg-chakra-track"><i></i></div></div>'+
    '<div class="kg-stats"><div class="kg-stat kg-items" aria-label="'+state.level.item+'">'+ico(countIcon)+'<b data-count>0</b><span>/ '+state.items.length+'</span></div>'+
    '<div class="kg-stat kg-time" aria-label="修行时间">'+ico('watch')+'<b data-time>0:00</b></div><button type="button" class="kg-pause" aria-label="暂停修行" title="暂停（Esc）">'+ico('pause')+'</button></div>'+
    '<div class="kg-track" role="progressbar" aria-label="关卡进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></header>'+
    '<div class="kg-stage"><canvas aria-label="'+fighter.name+'的修行场景。向右移动，按空格或跳跃键越过缺口，按 J 或忍术键使用'+fighter.skill+'。"></canvas>'+
    '<div class="kg-notice" role="status"><span class="kg-notice-icon">'+ico(countIcon)+'</span><span data-message></span></div>'+
    '<div class="kg-cutin" aria-hidden="true"><b>奥义</b><strong>'+fighter.ultimate+'</strong></div>'+
    '<div class="kg-legend" aria-hidden="true"><span><kbd>←</kbd><kbd>→</kbd>移动</span><span><kbd>空格</kbd>二段跳</span><span><kbd>J</kbd>长按蓄力</span></div>'+
    '<div class="kg-pads"><div class="kg-directions">'+btn('left','left','向左')+btn('right','right','向右')+'</div><div class="kg-actions">'+btn('cast','seal','忍术')+btn('jump','jump','跳跃')+'</div></div></div>'+
    '<div class="kg-shade" hidden><section role="dialog" aria-modal="true" aria-labelledby="kg-pause-title" class="kg-card"><div class="kg-pause-emblem">'+ico('pause')+'</div><small>TRAINING PAUSED</small><h2 id="kg-pause-title">修行暂停</h2>'+
    '<p>准备好后，从这里继续冒险。</p><button type="button" class="kg-primary" data-menu="continue">'+ico('play')+'继续修行</button><div class="kg-row"><button type="button" data-menu="restart">'+ico('restart')+'重新开始</button><button type="button" data-menu="exit">'+ico('return')+'返回大厅</button></div><button type="button" class="kg-sound" data-menu="sound"></button></section></div>';
  host.replaceChildren(root);
  const $=q=>root.querySelector(q), canvas=$('canvas'), c=canvas.getContext('2d',{alpha:false});
  if(!c){root.remove();throw new Error('Canvas 2D is unavailable');}
  const stage=$('.kg-stage'), pauseLayer=$('.kg-shade'), notice=$('.kg-notice'), message=$('[data-message]');
  const count=$('[data-count]'),clock=$('[data-time]'), track=$('.kg-track'), bar=$('.kg-track i');
  const meter=$('.kg-chakra'), chargeBar=$('.kg-chakra-track i'), castButton=$('.kg-cast'), moveLabel=$('.kg-chakra span span');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastCharge=-1, cutinUntil=0;
  if(navigator.maxTouchPoints>0)root.classList.add('kg-has-touch');
  const view={w:800,h:480,floor:350,scale:1,dpr:1};
  let raf=0, previous=0, deltaPool=0, noteUntil=0, lastN=-1,lastSec=-1,lastProgress=-1, finishTimer=0;
  let heldKeys=new Set(), pointers=new Map();
  const input={left:false,right:false,cast:false,jump:0,castTap:false};
  function soundLabel(){
    const b=$('[data-menu="sound"]');b.setAttribute('aria-pressed',String(sound));
    b.innerHTML=ico(sound?'volume':'mute')+'音效'+(sound?'已开':'已关');
  }
  soundLabel();
  function resize(){
    const box=stage.getBoundingClientRect();
    if(box.width<1||box.height<1)return;
    const scale=Math.max(.28,Math.min(box.width/600,box.height/375,1.9));
    const dpr=Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(1600000/(box.width*box.height)));
    Object.assign(view,{w:box.width/scale,h:box.height/scale,scale,dpr});
    view.floor=view.h*(box.width<box.height?.72:.755);
    const width=Math.round(box.width*dpr),height=Math.round(box.height*dpr);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    render();
  }
  function render(){
    // Ease the camera back only for jumps that would clip the hero's head.
    const rise=Math.max(0,state.player.y+140-view.floor);
    const extra=rise<48?rise*rise/96:rise-24;
    const zoom=(view.floor+Math.min(40,extra*.4))/(view.floor+extra);
    const scale=view.scale*view.dpr*zoom;
    c.setTransform(scale,0,0,scale,0,0);
    if(extra===0)return drawScene(c,state,view,art,reduced);
    const frame={...view,w:view.w/zoom,h:view.h/zoom,floor:view.floor+extra};
    const camera=Math.max(0,state.camera-(frame.w-view.w)*.29);
    drawScene(c,{...state,camera},frame,art,reduced);
  }
  function tell(text,seconds=3.1){
    message.textContent=text;notice.classList.add('kg-visible');noteUntil=state.clock+seconds;
  }
  function updateHud(){
    const n=state.collected, sec=Math.floor(state.elapsed);
    if(n!==lastN){count.textContent=String(n);lastN=n;$('.kg-items').setAttribute('aria-label',state.level.item+' '+n+' / '+state.items.length);}
    if(sec!==lastSec){clock.textContent=timer(sec);lastSec=sec;}
    const progress=Math.max(0,Math.min(100,Math.round((state.player.x-70)/(state.level.finish-70)*100)));
    if(progress!==lastProgress){bar.style.transform='scaleX('+progress/100+')';track.setAttribute('aria-valuenow',String(progress));lastProgress=progress;}
    if(state.clock>=noteUntil)notice.classList.remove('kg-visible');
    root.classList.toggle('kg-recharging',state.cooldown>.12);
    const charge=Math.round((state.charge||0)*100);
    const label=charge>0?'蓄力中':state.cooldown>.12?'恢复中':'就绪';
    if(moveLabel.textContent!==label)moveLabel.textContent=label;
    const highJump=state.player.y+110>view.floor-view.h*.27;
    root.classList.toggle('kg-high-jump',highJump);
    root.classList.toggle('kg-near-end',highJump && state.player.x-state.camera>view.w*.52);
    if(charge!==lastCharge){
      lastCharge=charge;
      meter.setAttribute('aria-valuenow',String(charge));
      chargeBar.style.transform='scaleX('+charge/100+')';
      castButton.style.setProperty('--charge-degrees',charge*3.6+'deg');
      root.classList.toggle('kg-charging',charge>0);
    }
    if(cutinUntil && state.clock>=cutinUntil){cutinUntil=0;root.classList.remove('kg-unleashed');}
  }
  function syncInput(){
    const actions=new Set([...heldKeys].map(code=>keyActions[code]).concat([...pointers.values()]));
    for(const action of ['left','right','cast'])input[action]=actions.has(action);
    for(const b of root.querySelectorAll('[data-control]'))b.classList.toggle('kg-held',actions.has(b.dataset.control));
  }
  function clearInput(){
    heldKeys.clear();pointers.clear();input.jump=0;input.castTap=false;cancelCharge(state);audio.cancelCharge();syncInput();
  }
  function trigger(action){
    audio.unlock();
    if(action==='jump')input.jump=.15;
    if(action==='cast')input.castTap=true;
  }
  function pause(){
    if(mode!=='playing'||dead)return;
    mode='paused';previous=0;deltaPool=0;clearInput();audio.pause();pauseLayer.hidden=false;
    root.classList.add('kg-paused');$('[data-menu="continue"]').focus({preventScroll:true});
  }
  function resume(){
    if(mode!=='paused')return;
    mode='playing';previous=0;pauseLayer.hidden=true;root.classList.remove('kg-paused');root.focus({preventScroll:true});
    audio.unlock();
  }
  function restart(){
    state=newRun(mission,fighter.id,build);lastN=lastSec=lastProgress=lastCharge=-1;cutinUntil=0;root.classList.remove('kg-unleashed');
    clearInput();resume();tell(state.level.intro,4.7);updateHud();render();
  }
  function dispose(){
    if(dead)return;
    dead=true;abort.abort();observer?.disconnect();cancelAnimationFrame(raf);clearTimeout(finishTimer);audio.close();root.remove();
  }
  function event(name){
    audio.play(name,state.collected);
    if(name==='pickup'||name==='flag'||name==='wood')onReward(name);
    if(name==='chargedCast'){
      cutinUntil=state.clock+1.08;
      root.classList.add('kg-unleashed');
    }
    if(name==='flag')tell('修行旗已点亮，掉下去会从这里继续。',2.5);
    if(name==='recover')tell(state.flag>=0?'再试一次！已经回到最近的修行旗。':'再试一次！跑到边缘起跳，空中可以再跳一次。',3.5);
    if(name==='pickup'){
      if(!reduced)count.animate?.([{transform:'scale(1.38)'},{transform:'scale(1)'}],{duration:210});
      if(state.collected===state.items.length)tell('全部集齐！向右穿过终点鸟居。',3.2);
    }
    if(name==='finish'){
      mode='won';clearInput();updateHud();tell('修行达成！',3);
      const result={...state.result};finishTimer=setTimeout(()=>{dispose();onFinish(result);},650);
    }
  }
  function frame(now){
    if(dead)return;
    if(mode==='playing'){
      if(previous)deltaPool+=Math.min(.075,Math.max(0,(now-previous)/1000));
      while(deltaPool>=1/120 && mode==='playing'){step(state,input,1/120,view,event);deltaPool-=1/120;}
      updateHud();render();
    }else if(mode==='won'){state.clock+=.014;render();}
    previous=now;raf=requestAnimationFrame(frame);
  }
  listen(window,'keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(mode==='paused'&&e.code==='Tab'){
      const buttons=[...pauseLayer.querySelectorAll('button')];
      if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}
      else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
      return;
    }
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault();if(!e.repeat){mode==='paused'?resume():pause();}return;
    }
    const action=keyActions[e.code];if(!action||mode!=='playing')return;
    if(e.code==='Space' && e.target instanceof HTMLButtonElement && !e.target.dataset.control)return;
    e.preventDefault();if(!e.repeat){heldKeys.add(e.code);trigger(action);syncInput();}
  });
  listen(window,'keyup',e=>{if(!heldKeys.has(e.code))return;e.preventDefault();heldKeys.delete(e.code);syncInput();});
  listen($('.kg-pause'),'click',pause);
  for(const button of root.querySelectorAll('[data-control]')){
    const action=button.dataset.control;
    listen(button,'pointerdown',e=>{
      if(mode!=='playing'||e.button!==0)return;e.preventDefault();button.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId,action);trigger(action);syncInput();
    });
    listen(button,'pointermove',e=>{
      if(!pointers.has(e.pointerId)||!['left','right'].includes(action))return;
      const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-control]')?.dataset.control;
      if(over==='left'||over==='right'){pointers.set(e.pointerId,over);syncInput();}
    });
    const release=e=>{if(pointers.delete(e.pointerId))syncInput();};
    listen(button,'pointerup',release);
    for(const type of ['pointercancel','lostpointercapture'])listen(button,type,e=>{
      if(pointers.get(e.pointerId)==='cast'){cancelCharge(state);audio.cancelCharge();input.castTap=false;}
      release(e);
    });
    listen(button,'click',e=>{
      if(e.detail!==0||mode!=='playing')return;
      trigger(action);
      if(action==='left'||action==='right'){
        pointers.set('assist',action);syncInput();
        setTimeout(()=>{if(dead)return;pointers.delete('assist');syncInput();},140);
      }
    });
  }
  listen(pauseLayer,'click',e=>{
    const action=e.target.closest('[data-menu]')?.dataset.menu;
    if(action==='continue')resume();
    if(action==='restart')restart();
    if(action==='sound'){sound=!sound;audio.setEnabled(sound);soundLabel();onSoundChange(sound);}
    if(action==='exit'){dispose();onExit();}
  });
  listen(root,'contextmenu',e=>e.preventDefault());
  listen(window,'blur',pause);
  listen(document,'visibilitychange',()=>{if(document.hidden)pause();});
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  observer?.observe(stage);listen(window,'resize',resize);
  tell(state.level.intro,4.7);resize();updateHud();root.focus({preventScroll:true});
  audio.unlock();raf=requestAnimationFrame(frame);
  return dispose;
}
