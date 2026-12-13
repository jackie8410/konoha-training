import { newRun, step } from './engine.js?v=2';
import { drawScene } from './art.js?v=2';
import { missionArt } from './index.js?v=2';
import { gameSound } from './sound.js?v=2';

// The dojo runs the same simulation and renderer as a mission, with one practice target.
function practiceRun(empowered) {
  const state = newRun(0);
  const ground = [[-150, 1200, 0]];
  state.level = { ...state.level, ground, ledges: [], flags: [], finish: 1160 };
  state.surfaces = ground;
  state.player.x = 114;
  state.items = [];
  state.dummies = [{ x: empowered ? 515 : 377, broken: false }];
  return state;
}

export function startDojo(container, sound) {
  const canvas = container.querySelector('canvas');
  const status = container.querySelector('output');
  const controls = [...container.querySelectorAll('[data-technique]')];
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  const audio = gameSound(sound);
  const art = missionArt(0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  const view = { w:650, h:290, floor:215, scale:1, dpr:1 };
  const input = { left:false, right:false, jump:0, cast:false, castTap:false };
  let state = practiceRun(true);
  let frameId = 0, lastFrame = 0, accumulated = 0;
  let empowered = true, castStarted = false, disposed = false;
  let finishAt = 3, finished = false, releasedAt = null;

  function render() {
    const t = releasedAt === null ? 0 : Math.min(1,(state.clock-releasedAt)/.57);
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
    canvas.width = Math.round(width * view.dpr);
    canvas.height = Math.round(height * view.dpr);
    render();
  }
  function cue(name) {
    audio.play(name);
    if (name === 'chargeStart') status.textContent = '查克拉聚集中';
    if (name === 'chargedCast') {
      releasedAt = state.clock;
      status.textContent = '大玉螺旋丸！';
      container.classList.add('dojo-unleashed');
    }
    if (name === 'wood') {
      status.textContent = '命中木桩！';
      container.classList.remove('dojo-unleashed');
      finishAt = state.clock + (empowered ? .19 : .12);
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
      accumulated -= 1/120;
    }
    render();
    finished = state.clock >= finishAt;
    if (!finished) frameId = requestAnimationFrame(frame);
  }
  function replay(full) {
    cancelAnimationFrame(frameId);
    audio.pause(); audio.unlock();
    empowered = full; castStarted = false; lastFrame = 0; accumulated = 0;
    finished = false; releasedAt = null; finishAt = full ? 3 : 1.9; container.classList.remove('dojo-unleashed');
    input.cast = false; input.castTap = false;
    state = practiceRun(full);
    status.textContent = full ? '大玉螺旋丸' : '螺旋丸';
    frameId = requestAnimationFrame(frame);
  }
  for (const button of controls) {
    button.addEventListener('click', () => replay(button.dataset.technique === 'charged'), {signal:events.signal});
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0; audio.pause(); }
    else if (!disposed && !finished) { lastFrame = 0; frameId = requestAnimationFrame(frame); }
  }, {signal:events.signal});
  resize();
  const sprites = ['chakra-effects','naruto-chakra-actions','naruto-actions','training-props'].map(name => {
    const image = new Image();
    image.src = new URL('../assets/'+name+'.webp',import.meta.url).href;
    return image;
  });
  let timeout;
  const loaded = Promise.allSettled([art.backdrop,art.terrain,...sprites].map(image => image.decode()));
  const deadline = new Promise(resolve => { timeout = setTimeout(resolve,2500); });
  Promise.race([loaded,deadline]).then(() => {
    clearTimeout(timeout);
    if (disposed) return;
    for (const button of controls) button.disabled = false;
    replay(true);
  });
  return () => {
    disposed = true; clearTimeout(timeout); cancelAnimationFrame(frameId);
    observer.disconnect(); events.abort(); audio.close();
  };
}
