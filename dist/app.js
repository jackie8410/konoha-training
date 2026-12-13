import {FIGHTERS, DIFFICULTIES, fighterFor} from './roster.js?v=4';
import {openProgress, REWARDS, missionBonus} from './progress.js?v=4';
import {uiIcon as icon, squadMarkup, workshopMarkup, arenaMarkup, careerSummary} from './career-ui.js?v=4';

const missions = [
  { name: '森林铃铛', image: 'forest', category: '收集修行', difficulty: '入门', icon: 'bell', color: '#547447', description: '穿过林间树梢，收集金色铃铛。', objective: '沿路收集 8 个铃铛，向右跑到终点。高处的铃铛可以用二段跳够到。' },
  { name: '屋顶卷轴', image: 'village', category: '身法修行', difficulty: '进阶', icon: 'scroll', color: '#a05b38', description: '跃过木叶屋顶，找回散落的卷轴。', objective: '在屋顶之间跳跃，寻找 9 份卷轴。跳到半空，再按一次跳跃，就能越过宽一些的间隔。' },
  { name: '瀑布试炼', image: 'waterfall', category: '忍术修行', difficulty: '挑战', icon: 'swirl', color: '#39777a', description: '施展专属招式，点亮瀑布前的封印。', objective: '靠近并面向沿途的 8 枚封印，用你的专属招式点亮它们，再向右跑到终点。' }
];
const $ = (selector) => document.querySelector(selector);
const img = (mission) => `./assets/${mission.image}.webp`;
const panel = $('#panel');
const content = $('#panel-content');
const host = $('#game-host');
const storeKey = 'konoha-arcade-v1';
let data;
let persistent = true;
try {
  const saved = localStorage.getItem(storeKey);
  try { data = JSON.parse(saved) || {}; } catch { data = {}; }
} catch { persistent = false; data = {}; }
if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
let sound = data.sound !== false;
const limit = (value, min, max) => Math.max(min, Math.min(Number(value) || 0, max));
const records = missions.map((_, index) => {
  const row = data.records?.[index];
  if (!row || typeof row !== 'object' || !Number.isFinite(row.time) || !row.runs) return null;
  return { score: limit(row.score, 0, 9999999), stars: limit(row.stars, 0, 3), time: limit(row.time, 0, 999999), runs: limit(row.runs, 1, 999999) };
});
const career = await openProgress(records);
let lastHero = null;
function syncPlayer(profile) {
  document.querySelectorAll('[data-balance]').forEach(el=>el.textContent=profile.wallet);
  if(lastHero===profile.hero)return;
  lastHero=profile.hero;
  const f=fighterFor(profile.hero), banner=$('.hero');
  banner.dataset.fighter=f.id;
  banner.style.setProperty('--hero-color',f.color);
  const art=$('.hero-art');
  art.alt=f.name+'施展'+f.skill;
  art.src=f.heroArt;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    art.decode().then(()=>{
      if(lastHero===f.id)art.animate([{opacity:.6,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:300,easing:'ease-out'});
    }).catch(()=>{});
  }
  $('#banner-name').textContent=f.name; $('#banner-mode').textContent=f.mode;
  $('#hero-title').innerHTML=f.title[0]+'<br><em>'+f.title[1]+'</em>';
  $('.hero-copy p').textContent=f.description;
  $('.avatar img').src=f.avatar; $('.player-name').textContent=f.name;
  $('.player').setAttribute('aria-label','查看修行记录和积分');
  const squad=$('#squad-grid');
  if(!squad.childElementCount)squad.innerHTML=squadMarkup(f.id);
  for(const button of squad.children)button.setAttribute('aria-pressed',String(button.dataset.fighter===f.id));
}
function save() {
  try { localStorage.setItem(storeKey, JSON.stringify({ sound, records })); }
  catch { persistent = false; }
}
function formatTime(seconds) {
  const value = Math.max(0, Math.round(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
function stars(count) {
  return `<span class="stars" role="img" aria-label="${count} 颗星，共 3 颗">${[1, 2, 3].map(i => icon('star', i <= count ? 'earned' : '')).join('')}</span>`;
}
function renderLobby() {
  const completed = records.filter(Boolean).length;
  $('#progress').textContent = `${completed} / 3`;
  document.querySelectorAll('.progress-sticks i').forEach((el, i) => el.classList.toggle('done', i < completed));
  $('#mission-grid').innerHTML = missions.map((m, i) => `
    <button class="mission-card" data-mission="${i}" style="--mission-color:${m.color}" aria-label="任务 ${i+1}，${m.name}，${m.difficulty}，查看任务">
      <div class="mission-image"><img src="${img(m)}" alt="" width="900" height="360"><span class="mission-index">MISSION 0${i+1}</span>${records[i]?stars(records[i].stars):''}</div>
      <div class="mission-body">
        <div class="mission-meta">
          <span class="mission-category">${icon(m.icon)}${m.category}</span>
          <span class="mission-difficulty"><span class="difficulty-bars" aria-hidden="true">${[0,1,2].map(n => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</span>${m.difficulty}</span>
        </div>
        <div class="mission-name"><span>${m.name}</span><span class="round-play">${icon(records[i] ? 'check' : 'play')}</span></div>
        <p class="mission-summary">${m.description}</p>
      </div>
    </button>`).join('');
}
function renderSound() {
  const label = sound ? '关闭音效' : '开启音效';
  const button = $('#sound');
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', String(sound));
  button.title = label;
  button.innerHTML = icon(sound ? 'volume' : 'mute');
}
let toastTimer;
function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1900);
}
$('#sound').addEventListener('click', () => {
  sound = !sound;
  renderSound(); save();
  notify(sound ? '游戏音效已开启' : '游戏音效已关闭');
});

let guideMode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
let selected = 0;
let running = false;
let lastLauncher = null;
let lobbyScroll = 0;
let closeDojo = null;
let panelMode = '', shopHero = career.state.hero, rivalId = career.state.hero==='kakashi'?'naruto':'kakashi', difficulty = 0;
function stopDojo() {
  closeDojo?.();
  closeDojo = null;
  panel.classList.remove('showcase');
}
function openPanel(title, eyebrow, body,mode='') {
  const previousScroll=panel.open && mode && mode===panelMode ? panel.scrollTop : 0;
  stopDojo();
  panelMode=mode;
  panel.classList.toggle('wide-panel',mode==='shop'||mode==='arena');
  content.innerHTML = `<div class="dialog-top"><div><div class="panel-eyebrow">${eyebrow}</div><h2 id="panel-title">${title}</h2></div><button class="close-button" data-action="close" aria-label="关闭">${icon('cross')}</button></div><div class="dialog-body">${body}</div>`;
  if (!panel.open) panel.showModal();
  panel.scrollTop = previousScroll;
}
function guide() {
  const f=fighterFor(career.state.hero);
  const tab = (val, symbol, label) => `<button data-guide="${val}" aria-pressed="${guideMode === val}">${icon(symbol)}${label}</button>`;
  const rows = guideMode === 'keys'
    ? [['左右移动', '<kbd>←</kbd> <kbd>→</kbd> 或 <kbd>A</kbd> <kbd>D</kbd>'], ['跳跃', '<kbd>空格</kbd> 或 <kbd>↑</kbd>，空中再按可二段跳'], [f.skill, '闯关时轻点 <kbd>J</kbd>，按住约一秒释放奥义'], ['对战练习','<kbd>J</kbd> 体术　<kbd>K</kbd> 忍术　<kbd>L</kbd> 格挡'], ['暂停', '按 <kbd>Esc</kbd> 或点暂停按钮']]
    : [['左右移动', '按住屏幕左下方的方向键'], ['跳跃', '点跳跃，空中再点一次可二段跳'], [f.skill,'闯关时轻点忍术键，按住约一秒释放奥义'], ['对战练习','点体术近身攻击，点忍术施展专属招式，按住格挡减伤'], ['暂停', '点游戏画面的暂停按钮']];
  openPanel('忍者手册', 'FIELD GUIDE', `<div class="guide-tabs" role="group" aria-label="选择操作方式">${tab('keys', 'keyboard', '键盘')}${tab('touch','phone','触屏')}</div>
    <div>${rows.map(([name, how]) => `<div class="guide-row"><strong>${name}</strong><span>${how}</span></div>`).join('')}</div>
    <div class="objective"><strong>星星怎么拿？</strong>　跑到终点得一星，收集至少一半得两星，全部收齐得三星。掉下去可以从最近的旗子继续。</div>
    <div class="objective"><strong>胜印怎么拿？</strong>　用${f.shortName}打赢一位新对手，就能盖一枚胜印。每位角色能收集 7 枚，点大厅头像可以查看。</div>
    <div class="dialog-actions"><button class="btn primary" data-action="close">记住了</button></div>`);
}
async function showcase() {
  const f=fighterFor(career.state.hero),build={...career.state.builds[f.id]};
  openPanel('忍术试放', 'NINJUTSU', `<div data-dojo><div class="dojo-frame"><canvas aria-label="${f.name}在木叶训练场试放${f.skill}"></canvas><div class="dojo-cutin" aria-hidden="true">${f.ultimate}</div><output aria-live="polite">正在凝聚查克拉…</output></div>
    <div class="dojo-controls"><button class="btn secondary" data-technique="quick" disabled>${icon('swirl')}${f.skill}</button><button class="btn primary" data-technique="charged" disabled>${icon('play')}${f.ultimate}</button></div>
    <p class="dojo-note">${f.name} · 技能 Lv.${build.power}。命中木桩可获 ${REWARDS.practice} 积分。<span data-dojo-points role="status"></span></p></div>`,'dojo');
  panel.classList.add('showcase');
  const dojo = content.querySelector('[data-dojo]');
  try {
    const { startDojo } = await import('./game/dojo.js?v=4');
    let practiceEarned=0;
    if (panel.open && dojo.isConnected) closeDojo = startDojo(dojo,sound,{
      hero:f.id, build, onHit:async()=>{
        await career.earn('practice',REWARDS.practice); practiceEarned+=REWARDS.practice;
        if(dojo.isConnected)dojo.querySelector('[data-dojo-points]').textContent='本次 +'+practiceEarned+' 积分';
      }
    });
  } catch {
    if (panel.open && dojo.isConnected) openPanel('忍术试放', 'NINJUTSU', '<p>忍术画面暂时未能载入。</p><div class="dialog-actions"><button class="btn primary" data-action="showcase">重新载入</button></div>');
  }
}
function showRecords() {
  const done = records.filter(Boolean).length;
  openPanel('修行记录', 'TRAINING LOG', `${careerSummary(career.state)}<p>已完成 <strong>${done} / 3</strong> 项修行${persistent&&career.durable ? '，记录保存在此浏览器。' : '，部分记录仅在当前页面保留。'}</p>
    ${missions.map((m, i) => {
      const r = records[i];
      return `<div class="record-row"><img class="record-thumb" src="${img(m)}" alt=""><div class="record-copy"><strong>${m.name}</strong><small>${r ? `最高 ${r.score} 分 · 最快 ${formatTime(r.time)} · ${r.runs} 次完成` : '等待第一次出发'}</small></div>${stars(r?.stars || 0)}</div>`;
    }).join('')}
    <div class="dialog-actions"><button class="btn secondary" data-action="close">返回大厅</button><button class="btn primary" data-action="shop">前往强化工坊</button></div>`,'records');
}
function showMission(index) {
  selected = index;
  const m = missions[index];
  openPanel(m.name, `MISSION 0${index+1} / 03`, `<img class="dialog-banner" src="${img(m)}" alt=""><p>${m.description}</p>
    <div class="objective" style="--mission-color:${m.color}"><strong>三星目标</strong>　${m.objective}<br>跑到终点就能过关，也可以回来再挑战三星。</div>
    <div class="mission-loadout">${icon('leaf')}${fighterFor(career.state.hero).name} 出战 <span>${icon('coin')}通关 +16–24</span></div>
    <div class="dialog-actions"><button class="btn primary" data-action="enter">${icon('play')}进入任务</button></div>`);
}
function leaveGame() {
  host.hidden = true;
  host.replaceChildren();
  $('#lobby').hidden = false;
  document.body.classList.remove('playing');
  running = false;
  window.scrollTo(0, lobbyScroll);
  (lastLauncher?.isConnected ? lastLauncher : $('[data-action="start"]')).focus({ preventScroll:true });
}
function beginGame() {
  if(running)return false;
  lobbyScroll=window.scrollY;running=true;
  if(panel.open)panel.close();
  return true;
}
function revealGame() {
  $('#lobby').hidden=true;host.hidden=false;document.body.classList.add('playing');
}
function setSound(enabled){sound=enabled;renderSound();save();}
function resultGrant(points){
  return `<div class="result-grant">${icon('coin')}本次获得 <b>+${points}</b> 积分<span>余额 ${career.state.wallet}</span></div>`;
}
async function finish(result,f,sessionEarned) {
  const score = Math.round(limit(result.score, 0, 9999999));
  const earned = Math.round(limit(result.stars, 0, 3));
  const time = limit(result.time, 0, 999999);
  const r = records[selected];
  records[selected] = { stars: Math.max(r?.stars || 0, earned), score: Math.max(r?.score || 0, score), time: r ? Math.min(r.time, time) : time, runs: (r?.runs || 0) + 1 };
  save();
  const bonus=missionBonus(earned);
  await career.earn('mission',bonus);
  renderLobby(); leaveGame();
  openPanel('修行达成！', `MISSION 0${selected+1} COMPLETE`, `<p>${f.name}顺利完成了「${missions[selected].name}」！</p><div class="result-stars">${stars(earned)}</div>
    <div class="scoreboard"><div><b>${score}</b><small>本次得分</small></div><div><b>${Math.round(limit(result.collected,0,99))}</b><small>${selected === 2 ? '点亮封印' : '收集物品'}</small></div><div><b>${formatTime(time)}</b><small>完成时间</small></div></div>
    ${resultGrant(sessionEarned+bonus)}
    <div class="dialog-actions"><button class="btn secondary" data-action="shop">前往强化</button><button class="btn secondary" data-action="enter">再试一次</button><button class="btn primary" data-action="${selected < 2 ? 'next' : 'records'}">${selected < 2 ? '下一项修行' : '查看记录'}</button></div>`);
}
async function launch(index) {
  if (!beginGame()) return;
  selected = index;
  const f=fighterFor(career.state.hero),build={...career.state.builds[f.id]};
  let sessionEarned=0,ended=false, badgeTimer=0;
  try {
    const { startGame } = await import('./game/index.js?v=4');
    revealGame();
    const badge=document.createElement('div');badge.className='field-points';badge.setAttribute('aria-live','polite');
    startGame(host, {
      mission:index, sound, hero:f.id, build, onSoundChange:setSound,
      onExit:()=>{ended=true;clearTimeout(badgeTimer);leaveGame();if(sessionEarned)notify('修行积分已保留　+'+sessionEarned);},
      onFinish:result=>{if(ended)return;ended=true;clearTimeout(badgeTimer);finish(result,f,sessionEarned);},
      onReward:kind=>{
        if(ended||!['pickup','flag','wood'].includes(kind))return;
        const points=REWARDS[kind];sessionEarned+=points;career.earn('mission',points);
        badge.innerHTML=icon('coin')+'+'+points+' 积分';badge.classList.add('visible');
        clearTimeout(badgeTimer);badgeTimer=setTimeout(()=>badge.classList.remove('visible'),1100);
      }
    });
    host.append(badge);
  } catch (error) {
    console.error('游戏加载失败', error);
    leaveGame();
    openPanel('加载遇到问题', 'MISSION', '<p>请检查网络连接，再试一次。</p><div class="dialog-actions"><button class="btn secondary" data-action="close">返回大厅</button><button class="btn primary" data-action="enter">重新加载</button></div>');
  }
}
function showShop(id=career.state.hero,message='') {
  shopHero=fighterFor(id).id;
  openPanel('强化工坊','UPGRADES',workshopMarkup(career.state,shopHero,message),'shop');
}
function showArena() {
  const hero=career.state.hero;
  if(rivalId===hero)rivalId=Object.keys(FIGHTERS).find(id=>id!==hero);
  openPanel('对战练习','TRAINING ARENA',arenaMarkup(career.state,rivalId,difficulty),'arena');
}
function pickRival(){
  const {hero,victories}=career.state;
  const options=Object.keys(FIGHTERS).filter(id=>id!==hero && id!==rivalId);
  const remaining=options.filter(id=>!victories[hero].includes(id));
  const pool=remaining.length?remaining:options;
  rivalId=pool[Math.floor(Math.random()*pool.length)];
  showArena();
}
async function fight() {
  if(!beginGame())return;
  const f=fighterFor(career.state.hero),opponent=fighterFor(rivalId),level=difficulty,build={...career.state.builds[f.id]};
  let ended=false;
  try{
    const {startDuel}=await import('./game/duel.js?v=4');
    revealGame();
    startDuel(host,{hero:f.id,opponent:opponent.id,difficulty:level,build,sound,onSoundChange:setSound,
      onExit:()=>{ended=true;leaveGame();showArena();},
      onFinish:async result=>{
        if(ended)return;ended=true;
        const won=Boolean(result.won);
        const {reward,firstWin,count}=await career.settleFight(level,won,f.id,opponent.id);
        leaveGame();
        openPanel(won?'对练胜出！':'试炼完成','SPARRING RESULT',`<div class="result-fighters"><img src="${f.avatar}" alt=""><strong>${f.name}</strong><i>VS</i><strong>${opponent.name}</strong><img src="${opponent.avatar}" alt=""></div>
          <p>${won?'你在':'你完成了'}${DIFFICULTIES[level].name}试炼${won?'中胜出！':'，下一场再试试格挡后的反击。'}</p>
          <div class="scoreboard"><div><b>${wholeStat(result.hits)}</b><small>有效命中</small></div><div><b>${wholeStat(result.score)}</b><small>对练得分</small></div><div><b>${formatTime(wholeStat(result.time))}</b><small>用时</small></div></div>
          ${resultGrant(reward)}
          ${firstWin?`<div class="new-stamp"><b>胜</b><span>${f.shortName}赢得${opponent.shortName}的胜印！</span><strong>${count} / ${Object.keys(FIGHTERS).length-1}</strong></div>`:''}
          <div class="dialog-actions result-actions"><button class="btn secondary" data-action="arena">换个对手</button><button class="btn secondary" data-action="shop">兑换强化</button><button class="btn primary" data-action="rematch" data-hero="${f.id}" data-rival="${opponent.id}">再来一场</button></div>`,'results');
      }
    });
  } catch(error){
    console.error('对练场加载失败',error);leaveGame();
    openPanel('练习场暂未载入','TRAINING ARENA','<p>请检查连接，再次进入练习场。</p><div class="dialog-actions"><button class="btn primary" data-action="arena">重新进入</button></div>');
  }
}
const wholeStat=n=>Math.round(limit(n,0,999999));
document.addEventListener('click', async event => {
  const el = event.target.closest('button, a.brand');
  if (!el || (!el.closest('#lobby') && !el.closest('#panel'))) return;
  if (el.closest('#lobby')) lastLauncher = el;
  if(el.dataset.fighter || el.dataset.arenaHero){
    const id=el.dataset.fighter||el.dataset.arenaHero;
    await career.select(id);
    if(el.dataset.arenaHero && panel.open && panelMode==='arena'){
      content.querySelector(`[data-arena-hero="${id}"]`)?.focus({preventScroll:true});
    }else if(el.dataset.fighter){document.querySelector(`button[data-fighter="${id}"]`)?.focus({preventScroll:true});}
    return;
  }
  if(el.dataset.challenge){
    await career.select(el.dataset.challenge);
    if(panel.open && panelMode==='records'){
      rivalId=null;
      pickRival();
    }
    return;
  }
  if(el.dataset.shopHero){showShop(el.dataset.shopHero);content.querySelector(`[data-shop-hero="${shopHero}"]`).focus({preventScroll:true});return;}
  if(el.dataset.opponent){rivalId=fighterFor(el.dataset.opponent).id;showArena();content.querySelector(`[data-opponent="${rivalId}"]`).focus({preventScroll:true});return;}
  if(el.dataset.difficulty!==undefined){difficulty=Math.round(limit(el.dataset.difficulty,0,2));showArena();content.querySelector(`[data-difficulty="${difficulty}"]`).focus({preventScroll:true});return;}
  if(el.dataset.buy){
    const id=shopHero,kind=el.dataset.buy,rank=Number(el.dataset.rank);el.disabled=true;
    const result=await career.upgrade(id,kind,rank);
    if(panel.open && panelMode==='shop' && shopHero===id){
      const f=fighterFor(id),name=kind==='power'?f.skill:f.gearName;
      showShop(id,result==='ok'?`${f.shortName}的${name}已升至 Lv.${rank+1}，下次出战自动生效。`:'积分或等级已更新，请查看当前状态。');
    }
    return;
  }
  if (el.dataset.mission !== undefined) return showMission(Number(el.dataset.mission));
  if (el.dataset.guide) {
    guideMode = el.dataset.guide;
    guide();
    content.querySelector(`[data-guide="${guideMode}"]`).focus();
    return;
  }
  switch (el.dataset.action) {
    case 'home': window.scrollTo({ top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); break;
    case 'guide': guide(); break;
    case 'showcase': showcase(); break;
    case 'arena':
      if(panelMode==='shop' && panel.open && shopHero!==career.state.hero){
        await career.select(shopHero);
        if(!panel.open||panelMode!=='shop')return;
      }
      showArena(); break;
    case 'shuffle': pickRival();content.querySelector('[data-action="shuffle"]').focus({preventScroll:true});break;
    case 'rematch':
      if(career.state.hero!==el.dataset.hero)await career.select(el.dataset.hero);
      if(!panel.open || panelMode!=='results')return;
      rivalId=el.dataset.rival;fight();break;
    case 'fight': fight(); break;
    case 'shop': showShop(); break;
    case 'records': showRecords(); break;
    case 'close': panel.close(); break;
    case 'start': { const next = records.findIndex(r => !r); launch(next < 0 ? 0 : next); break; }
    case 'enter': launch(selected); break;
    case 'next': launch(Math.min(2, selected + 1)); break;
  }
});
panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const box = panel.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) panel.close();
});
panel.addEventListener('close', () => {
  if (!panel.open) { stopDojo(); panelMode='';content.replaceChildren(); }
  if (!panel.open && ['#jutsu','#arena','#shop'].includes(location.hash)) history.replaceState(null,'',location.pathname+location.search);
  if (!running && !panel.open && lastLauncher?.isConnected) lastLauncher.focus({ preventScroll:true });
});
renderLobby();
renderSound();
syncPlayer(career.state);
career.listen(profile=>{
  const fighterChanged=lastHero!==profile.hero;
  syncPlayer(profile);
  if(panel.open && panelMode==='shop')showShop(shopHero);
  if(panel.open && panelMode==='arena' && fighterChanged)showArena();
});
function openLinkedTechnique() {
  if(running)return;
  const links={'#jutsu':['showcase',showcase],'#arena':['arena',showArena],'#shop':['shop',showShop]};
  const link=links[location.hash];if(!link)return;
  lastLauncher=document.querySelector(`[data-action="${link[0]}"]`);
  link[1]();
}
window.addEventListener('hashchange',openLinkedTechnique);
openLinkedTechnique();
