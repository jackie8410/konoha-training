import {FIGHTERS, DIFFICULTIES} from './roster.js?v=4';

export const COSTS = { power:[25,55,95], gear:[20,45,80] };
export const REWARDS = { practice:2, pickup:2, flag:3, wood:3 };
export const missionBonus = stars => 12 + 4 * stars;
const key = 'konoha-career';
const whole = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const cap = rank => Math.min(3,whole(rank));

function startingProfile(records) {
  const carry = records.reduce((sum,row) => sum + (row ? missionBonus(row.stars) : 0),0);
  return {
    hero:'naruto', wallet:carry, spent:0,
    earned:{legacy:carry, practice:0, mission:0, duel:0},
    builds:Object.fromEntries(Object.keys(FIGHTERS).map(id=>[id,{power:0,gear:0}])),
    victories:Object.fromEntries(Object.keys(FIGHTERS).map(id=>[id,[]])),
    fights:DIFFICULTIES.map(()=>({played:0,won:0}))
  };
}
function restore(raw,records) {
  const fresh = startingProfile(records);
  if (!raw || typeof raw !== 'object') return fresh;
  fresh.hero = Object.hasOwn(FIGHTERS,raw.hero) ? raw.hero : 'naruto';
  fresh.wallet = whole(raw.wallet); fresh.spent = whole(raw.spent);
  for (const field of Object.keys(fresh.earned)) fresh.earned[field] = whole(raw.earned?.[field]);
  for (const id of Object.keys(FIGHTERS)) {
    for (const kind of Object.keys(COSTS)) fresh.builds[id][kind] = cap(raw.builds?.[id]?.[kind]);
    const opponents=raw.victories?.[id];
    if (Array.isArray(opponents)) {
      fresh.victories[id]=Object.keys(FIGHTERS).filter(other=>other!==id && opponents.includes(other));
    }
  }
  fresh.fights = fresh.fights.map((_,i)=>{
    const played = whole(raw.fights?.[i]?.played);
    return {played,won:Math.min(played,whole(raw.fights?.[i]?.won))};
  });
  return fresh;
}
function database() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(key,1);
    request.onupgradeneeded = () => request.result.createObjectStore('profiles');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Profile storage busy'));
  });
}

// Reading and changing the wallet in one IndexedDB transaction prevents two tabs spending the same points.
export async function openProgress(records) {
  let db = null, state = startingProfile(records), onUpdate = () => {};
  let memoryOnly = false, initialized = false, previous = Promise.resolve();
  try { db = await database(); } catch { /* Browser-local fallback also works in restricted browsing modes. */ }
  let channel;
  try { channel = new BroadcastChannel(key); } catch { /* A single tab can still save and play. */ }
  function apply(change) {
    if (db) return new Promise((resolve,reject)=>{
      const tx=db.transaction('profiles',change?'readwrite':'readonly'), store=tx.objectStore('profiles');
      const req=store.get('player');
      let next, result;
      req.onsuccess=()=>{
        next=restore(req.result,records);
        result=change?.(next);
        if(change)store.put(next,'player');
      };
      tx.oncomplete=()=>{ state=next;resolve(result); };
      tx.onabort=()=>reject(tx.error || new Error('Profile transaction interrupted'));
    });
    const local = ()=>{
      let next=state;
      if (!memoryOnly) {
        try { next=restore(JSON.parse(localStorage.getItem(key)),records); }
        catch { memoryOnly=true; }
      }
      const result=change?.(next);
      if(change && !memoryOnly) {
        try { localStorage.setItem(key,JSON.stringify(next)); } catch { memoryOnly=true; }
      }
      state=next; return result;
    };
    return navigator.locks ? navigator.locks.request(key,local) : Promise.resolve(local());
  }
  function queue(change,announce=true) {
    const next = previous.then(async()=>{
      let result;
      try { result=await apply(change); }
      catch(error) {
        if(!db)throw error;
        db.close(); db=null;
        if(initialized)memoryOnly=true;
        result=await apply(change);
      }
      initialized=true;
      onUpdate(state);
      if(change && announce) channel?.postMessage('changed');
      return result;
    });
    previous=next.catch(()=>{});
    return next;
  }
  // Materialize the old-save credit once, even if two windows are opened together.
  await queue(()=>{},false);
  if(channel) channel.onmessage=()=>queue(null,false).catch(()=>{});
  const credit=(p,source,n)=>{p.wallet+=n;p.earned[source]+=n;return n;};
  return {
    get state(){return state;},
    get durable(){return !memoryOnly;},
    listen(callback){onUpdate=callback;},
    select(id){return queue(p=>{if(Object.hasOwn(FIGHTERS,id))p.hero=id;});},
    earn(source,amount){
      if(!['practice','mission'].includes(source) || !whole(amount))return Promise.resolve(0);
      return queue(p=>credit(p,source,amount));
    },
    settleFight(index,won,hero,rival) {
      return queue(p=>{
        p.fights[index].played++;
        if(won)p.fights[index].won++;
        const victories=p.victories[hero];
        const firstWin=won && hero!==rival && !victories.includes(rival);
        if(firstWin)victories.push(rival);
        const reward=credit(p,'duel',won?DIFFICULTIES[index].win:DIFFICULTIES[index].loss);
        return {reward,firstWin,count:victories.length};
      });
    },
    upgrade(id,kind,expectedRank){
      return queue(p=>{
        const build=p.builds[id], costs=COSTS[kind];
        if(!build || !costs || build[kind]!==expectedRank)return 'changed';
        const price=costs[expectedRank];
        if(price===undefined)return 'max';
        if(p.wallet<price)return 'short';
        p.wallet-=price;p.spent+=price;build[kind]++;
        return 'ok';
      });
    }
  };
}
