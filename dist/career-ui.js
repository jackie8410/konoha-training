import {FIGHTERS, DIFFICULTIES, fighterFor} from './roster.js?v=3';
import {COSTS, REWARDS} from './progress.js?v=3';

export const uiIcon=(name, cls='')=>`<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const coin=()=>uiIcon('coin');
const heroes=Object.values(FIGHTERS);

export function squadMarkup(active) {
  return heroes.map(f=>`<button class="squad-card" data-fighter="${f.id}" aria-pressed="${active===f.id}" style="--fighter-ink:${f.ink};--fighter-color:${f.color}">
    <img src="${f.card}" alt=""><span class="squad-copy"><strong>${f.name}</strong><small>${f.style} · ${f.skill}</small></span>
    <span class="squad-pick">${active===f.id ? uiIcon('check')+'出战中' : '选择'}</span></button>`).join('');
}

function portraits(list,chosen,dataName) {
  return `<div class="fighter-tabs" role="group" aria-label="忍者选择">${list.map(f=>`<button ${dataName}="${f.id}" aria-pressed="${f.id===chosen}" style="--fighter-ink:${f.ink}"><img src="${f.avatar}" alt=""><span>${f.shortName}</span></button>`).join('')}</div>`;
}
function upgradeCard(f,kind,profile) {
  const rank=profile.builds[f.id][kind], price=COSTS[kind][rank], capped=price===undefined;
  const skill=kind==='power';
  const stat=level=>skill?`+${12*level}%`:String(115+14*level);
  const statLabel=skill?'闯关射程加成':'对练体力';
  let label='已满级';
  if(!capped) label=profile.wallet<price ? `还差 ${price-profile.wallet} 积分` : `花 ${price} 积分升级`;
  return `<article class="upgrade-card"><div class="upgrade-title"><span class="upgrade-symbol">${uiIcon(skill?'swirl':'gear')}</span><div><small>${skill?'专属技能':'专属装备'}</small><h3>${skill?f.skill:f.gearName}</h3></div><b>Lv.${rank}</b></div>
    <div class="rank-track" aria-label="等级 ${rank}，最高 3 级">${[1,2,3].map(i=>`<i class="${i<=rank?'filled':''}"></i>`).join('')}</div>
    <p>${skill?'强化招式的威力与光效，修行时能打到更远的目标。':'提高对练时的体力和格挡效率，闯关时跳得更高。'}</p>
    <div class="upgrade-stat"><small>${statLabel}</small><b>${stat(rank)}${capped?'':' → '+stat(rank+1)}</b></div>
    <div class="upgrade-price">${capped?'已完成全部强化':`下一级 <strong>Lv.${rank+1}</strong> <span>${coin()} ${price}</span>`}</div>
    <button class="btn ${capped||profile.wallet<price?'secondary':'primary'}" data-buy="${kind}" data-rank="${rank}" ${capped||profile.wallet<price?'disabled':''}>${label}</button></article>`;
}
export function workshopMarkup(profile,id,message='') {
  const f=fighterFor(id);
  return `<div class="workshop" style="--fighter-ink:${f.ink}">
    <div class="account-band"><span>${coin()} 可用积分</span><strong data-balance>${profile.wallet}</strong></div>
    ${portraits(heroes,id,'data-shop-hero')}
    <div class="upgrade-grid">${upgradeCard(f,'power',profile)}${upgradeCard(f,'gear',profile)}</div>
    ${message?`<p class="shop-message" role="status">${uiIcon('check')}${message}</p>`:''}
    <details class="earning-guide"><summary>怎样获得积分？</summary><div><p>试放命中木桩 +${REWARDS.practice} 分。关卡收集 +${REWARDS.pickup} 分，点亮旗子或击破木桩各 +3 分，通关另得 16–24 分。</p><p>对战练习完整打一场即可得分。入门、进阶、高手三档胜出分别得 30、50、75 分，未胜分别得 10、15、20 分。</p>${profile.earned.legacy?`<p>旧版通关记录已补发 ${profile.earned.legacy} 分。</p>`:''}</div></details>
    <div class="dialog-actions"><button class="btn secondary" data-action="records">积分记录</button><button class="btn primary" data-action="arena">${uiIcon('duel')}去对战赚分</button></div></div>`;
}
export function arenaMarkup(profile,rivalId,level) {
  const f=fighterFor(profile.hero), rival=fighterFor(rivalId), diff=DIFFICULTIES[level];
  return `<div class="arena-setup">
    <div class="versus-banner"><div class="versus-player" style="--aura:${f.color}"><img src="${f.avatar}" alt=""><small>出战</small><strong>${f.name}</strong></div>
      <em>VS</em><div class="versus-player" style="--aura:${rival.color}"><img src="${rival.avatar}" alt=""><small>陪练 NPC</small><strong>${rival.name}</strong></div></div>
    <div class="match-field"><h3>出战忍者</h3>${portraits(heroes,f.id,'data-arena-hero')}</div>
    <div class="match-field"><h3>陪练对手</h3>${portraits(heroes.filter(n=>n.id!==f.id),rival.id,'data-opponent')}</div>
    <div class="match-field"><h3>试炼难度</h3><div class="difficulty-tabs" role="group" aria-label="选择难度">${DIFFICULTIES.map((d,i)=>`<button data-difficulty="${i}" aria-pressed="${i===level}">${d.name}</button>`).join('')}</div></div>
    <p class="match-hint">${diff.description}</p>
    <div class="match-reward">${coin()}<strong>胜出 +${diff.win}</strong><span>未胜 +${diff.loss} 积分</span></div>
    <div class="dialog-actions"><button class="btn primary" data-action="fight">${uiIcon('duel')}开始对练</button></div></div>`;
}
export function careerSummary(profile) {
  const e=profile.earned, total=Object.values(e).reduce((sum,n)=>sum+n,0);
  return `<div class="account-band"><span>${coin()} 可用积分</span><strong data-balance>${profile.wallet}</strong></div>
    <div class="earn-ledger"><span>累计获得 <b>${total}</b></span><span>已用于强化 <b>${profile.spent}</b></span></div>
    <p class="earn-sources">闯关 ${e.mission} · 对练 ${e.duel} · 试放 ${e.practice}${e.legacy?' · 旧档补发 '+e.legacy:''}</p>
    <div class="fight-history">${DIFFICULTIES.map((d,i)=>`<span><b>${d.name}</b><small>${profile.fights[i].won} 胜 / ${profile.fights[i].played} 场</small></span>`).join('')}</div>`;
}
