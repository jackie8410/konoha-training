import { newRun, step } from './engine.js?v=4';
import { drawScene, fighterSprite } from './art.js?v=4';
import { missionArt } from './index.js?v=4';
import { gameSound } from './sound.js?v=4';
import { fighterFor } from '../roster.js?v=4';

// The dojo runs the same simulation and renderer as a mission, with one practice target.
function practiceRun(empowered,hero,build) {
  const state = newRun(0,hero,build);
  const ground = [[-150, 1200, 0]];
  state.level = { ...state.level, ground, ledges: [], flags: [], finish: 1160 };
  state.surfaces = ground;
  state.player.x = 114;
  state.items = [];
  const distance=empowered?state.technique.bigRange:state.technique.range;
  const x=state.player.x+Math.min(empowered?404:272,distance*.82+13);
  state.dummies = [{ x, broken: false }];
  if (empowered) state.cooldown=.42;
  return state;
}

export function startDojo(container, sound, {hero='naruto',build={},onHit=()=>{}}={}) {
  const fighter=fighterFor(hero);
  const canvas = container.querySelector('canvas');
  const status = container.querySelector('output');
  const controls = [...container.querySelectorAll('[data-technique]')];
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  const audio = gameSound(sound,fighter.id);
  const art = missionArt(0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  const view = { w:650, h:290, floor:215, scale:1, dpr:1 };
  const input = { left:false, right:false, jump:0, cast:false, castTap:false };
  let state = practiceRun(true,fighter.id,build);
  let frameId = 0, lastFrame = 0, accumulated = 0;
  let empowered = true, castStarted = false, disposed = false, ready = false;
  let finishAt = 3, finished = false, releasedAt = null, credited = false;
  canvas.setAttribute('aria-label',fighter.name+'在木叶训练场向木桩施展'+fighter.skill);
  container.dataset.hero=fighter.id;
  container.style.setProperty('--fighter-color',fighter.color);
  const cutin=container.querySelector('.dojo-cutin');
  if(cutin){
    cutin.textContent=fighter.ultimate;
    if(fighter.id!=='naruto')container.style.setProperty('--fighter-cutin','url("'+fighter.card+'")');
  }

  function render() {
    const pullback=Math.min(.57,320/state.technique.bigSpeed);
    const t = releasedAt === null ? 0 : Math.min(1,(state.clock-releasedAt)/pullback);
    const ease = t*t*(3-2*t);
    const zoom = empowered && !reduced ? 1.04 + .42*(1-ease) : 1;
    const shot = { ...view, w:view.w/zoom, h:view.h/zoom, floor:view.floor/zoom };
    const scale = view.scale * view.dpr * zoom;
    ctx.setTransform(scale,0,0,scale,0,0);
    drawScene(ctx,state,shot,art,reduced);
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    view.scale = width / view.w;
    view.h = height / view.scale;
    view.floor = view.h * .77;
    view.dpr = Math.min(1.7, window.devicePixelRatio || 1);
    const w=Math.round(width*view.dpr),h=Math.round(height*view.dpr);
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    render();
  }
  function cue(name) {
    audio.play(name);
    if (name === 'chargeStart') status.textContent = fighter.shortName+'正在蓄力…';
    if (name === 'chargedCast') {
      releasedAt = state.clock;
      status.textContent = fighter.ultimate+'！';
      container.classList.add('dojo-unleashed');
    }
    if (name === 'wood') {
      if(!credited){credited=true;onHit();}
      status.textContent = '命中木桩！';
      container.classList.remove('dojo-unleashed');
      finishAt = state.clock + (fighter.id==='nezha' ? .92 : empowered ? .42 : .23);
    }
  }
  function frame(time) {
    frameId = 0;
    if (disposed || document.hidden) return;
    if (lastFrame) accumulated += Math.min(.075,(time - lastFrame) / 1000);
    lastFrame = time;
    while (accumulated >= 1/120) {
      if (!castStarted && state.clock >= .24) {
        castStarted = true; input.castTap = true;
      }
      input.cast = castStarted && empowered && state.clock < 1.32;
      step(state,input,1/120,view,cue);
      if(empowered && state.charge>.52 && releasedAt===null)container.classList.add('dojo-unleashed');
      accumulated -= 1/120;
    }
    render();
    finished = state.clock >= finishAt;
    if (!finished) frameId = requestAnimationFrame(frame);
  }
  function replay(full) {
    cancelAnimationFrame(frameId);
    audio.pause(); audio.unlock();
    empowered = full; castStarted = false; lastFrame = 0; accumulated = 0; credited = false;
    finished = false; releasedAt = null; finishAt = full ? 3 : 1.9; container.classList.remove('dojo-unleashed');
    input.cast = false; input.castTap = false;
    state = practiceRun(full,fighter.id,build);
    status.textContent = full ? fighter.ultimate : fighter.skill;
    frameId = requestAnimationFrame(frame);
  }
  for (const button of controls) {
    button.addEventListener('click', () => replay(button.dataset.technique === 'charged'), {signal:events.signal});
  }
  const observer = typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  observer?.observe(canvas.parentElement);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0; audio.pause(); }
    else if (ready && !disposed && !finished && !frameId) { lastFrame = 0; frameId = requestAnimationFrame(frame); }
  }, {signal:events.signal});
  resize();
  const assetNames=fighter.id==='naruto'?['chakra-effects','naruto-chakra-actions','training-props']:['training-props'];
  const sprites = assetNames.map(name => {
    const image = new Image();
    image.src = new URL('../assets/'+name+'.webp',import.meta.url).href;
    return image;
  });
  let timeout;
  const loaded = Promise.allSettled([art.backdrop,art.terrain,fighterSprite(fighter),...sprites].map(image => image.decode()));
  const deadline = new Promise(resolve => { timeout = setTimeout(resolve,2500); });
  Promise.race([loaded,deadline]).then(() => {
    clearTimeout(timeout);
    if (disposed) return;
    ready=true;
    for (const button of controls) button.disabled = false;
    replay(true);
  });
  return () => {
    disposed = true; clearTimeout(timeout); cancelAnimationFrame(frameId);
    observer?.disconnect(); events.abort(); audio.close();
  };
}
