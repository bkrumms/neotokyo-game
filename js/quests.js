// Angie's visiting Citizens change on a Rift return. The offer belongs to
// that visit. An accepted copy follows its owner across visits and saves.
import {GUESTS} from './render/guestList.js';

const bounties = [
  ['Silkfang','static_crawler'], ['The Hollow Choir','pixel_wraith'],
  ['Red Circuit','corrupted_sentinel'], ['Spindle','static_crawler'],
  ['Widowbyte','data_mite'], ['The Last Echo','pixel_wraith']
];
const relics = ['Sunrise Archive','Shibuya Vault Key','Founder’s Cipher','Ghost Train Ledger',
  'Memory of District Nine','Citadel Master Tape'];
export const kinds = {hunt:'Monster hunt', boss:'Bounty', find:'Recovery'};
export const done = q => q.progress >= q.goal;
export function objective(q) {
  if(q.kind==='hunt') return 'Slay '+q.goal+' monsters';
  return (q.kind==='boss' ? 'Defeat ' : 'Recover ')+q.target;
}
export const tally = q => q.kind==='hunt' ? q.progress+' / '+q.goal : done(q)?'Complete':'In progress';

function draw(data,old){
  const visit=(old?.visit || 0)+1;
  const rng=mulberry32(data.shopSeed ^ Math.imul(visit,0x971e35a1));
  const excluded=new Set([3825,2224,2957,3887,4000,1,3685,1467,...(old?.offers||[]).map(o=>o.citizen)]);
  const pool=GUESTS.map(row=>row[0]).filter(id=>!excluded.has(id));
  const take=arr=>arr.splice(Math.floor(rng()*arr.length),1)[0];
  const floors=[];
  // Never add an optional boss or recovery objective to a campaign arena.
  for(let d=Math.max(1,Math.floor(data.deepest*(.55+.25*rng())));floors.length<5;d++){
    if(d!==data.campaign.depth && !(d>5 && d%5===0))floors.push(d);
  }
  const pick=arr=>arr[Math.floor(rng()*arr.length)];
  const offers=['hunt','boss','find'].map((kind,i)=>{
    const floor=visit===1 && data.deepest===0 ? [1,3,2][i] : take(floors);
    const previous=old?.offers.find(o=>o.kind===kind);
    const q={id:visit+'-'+kind,citizen:take(pool),floor,kind,goal:1,progress:0};
    if(kind==='hunt')q.goal=Math.min(9,3+Math.floor(floor/3)+Math.floor(2*rng()));
    if(kind==='boss')[q.target,q.monster]=pick(bounties.filter(([name])=>name!==previous?.target));
    if(kind==='find')q.target=pick(relics.filter(name=>name!==previous?.target));
    q.bytes=({hunt:55,boss:105,find:65}[kind]+floor*24);
    q.xp=({hunt:26,boss:45,find:30}[kind]+floor*9);
    return q;
  });
  return {visit,offers,active:old?.active || [],paid:old?.paid || 0};
}

export function seatVisitors(returning){
  const data=Meta.data;
  if(returning || !data.quests)data.quests=draw(data,data.quests);
  for(const n of Town.npcs){
    if(n.slot==null)continue;
    const q=data.quests.offers[n.slot];
    n.offer=q;
    n.citizen=q.citizen;
    n.name='Citizen #'+q.citizen;
    n.title=kinds[q.kind];
    n.guestIndex=GUESTS.findIndex(row=>row[0]===q.citizen);
  }
}

export function acceptQuest(game,npc){
  const jobs=Meta.data.quests,q=npc?.offer;
  if(game.state!=='town'||!q||!jobs.offers.includes(q)||q.taken||
      jobs.active.some(job=>job.kind===q.kind))return false;
  q.taken=true;
  jobs.active.push({...q});
  Meta.save();
  game.toast('Accepted · Floor '+q.floor+' · '+objective(q));
  return true;
}

export function resolveQuest(game,id,abandon=false){
  const jobs=Meta.data.quests;
  const q=jobs?.active.find(job=>job.id===id);
  if(game.state!=='town'||!q)return false;
  if(abandon ? done(q) : !done(q))return false;
  jobs.active.splice(jobs.active.indexOf(q),1);
  if(abandon){
    const current=jobs.offers.find(o=>o.id===id);
    if(current)current.taken=false;
    Meta.save();
    game.toast('Quest abandoned');
    return true;
  }
  jobs.paid++;
  Meta.data.gold+=q.bytes;
  game.player.addXp(q.xp);
  game.pet.sync(game.player.level);
  Meta.saveCharacter(game.player);
  AudioFX.pickup();
  game.toast('Quest paid · +'+q.bytes+' Bytes · +'+q.xp+' XP');
  return true;
}

function advance(game,q){
  if(!q||done(q)||game.state!=='run'||game.run.depth!==q.floor)return false;
  q.progress++;
  Meta.save();
  if(done(q))game.toast('Quest complete · Return to town and claim in the Journal (J)');
  return true;
}
export function questKill(game,e){
  if(!e.dead)return;
  for(const q of Meta.data.quests?.active || []){
    if(q.kind==='hunt'||(q.kind==='boss' && e.questId===q.id))advance(game,q);
  }
}
export function collectQuest(game,u){
  return advance(game,Meta.data.quests?.active.find(q=>q.kind==='find' && q.id===u.questId));
}

export function spawnQuests(game){
  const f=game.floor,T=CONFIG.TILE;
  if(f.isBossFloor)return;
  const middle=f.rooms[Math.floor(f.rooms.length/2)];
  for(const q of Meta.data.quests?.active || []){
    if(q.floor!==f.depth || done(q))continue;
    // Use the inside of a carved room, clear of the shrine and stairs.
    const x=(middle.cx+1.5)*T,y=(middle.cy+.5)*T;
    const spawn=(type,room=middle)=>{
      const e=new Enemy((room.cx-.5)*T,(room.cy+.5)*T,room.id,type,f.scale);
      e.level=e.dropDepth=f.depth;
      game.enemies.push(e);
      return e;
    };
    if(q.kind==='hunt'){
      // Even a short generated floor must have enough monsters for the job.
      while(game.enemies.length<q.goal-q.progress){
        spawn(f.story?.roster?.[0] || 'data_mite',f.rooms[1+game.enemies.length%(f.rooms.length-1)]);
      }
    }else if(q.kind==='boss'){
      // The contract names the target. On a faction-only floor its body
      // belongs to the resident group, even for contracts from an older save.
      const roster=f.story?.roster;
      const boss=spawn(roster && !roster.includes(q.monster) ? roster[0] : q.monster);
      boss.questId=q.id;
      boss.name=q.target;
      boss.isBoss=true;
      boss.shootCd=Math.max(1,boss.shootCd);
      boss.canPhase=false;
      boss.canShoot=true;
      boss.hp=boss.maxHp=Math.round(135*f.scale);
      boss.speed=55;
      boss.damage=11+Math.floor(q.floor*.44);
      boss.radius=19;
      boss.xp=45;
      boss.bytes=18+q.floor;
    }else if(q.kind==='find'){
      const u=new Pickup(x,y,{kind:'quest'});
      u.questId=q.id;
      u.name=q.target;
      game.pickups.push(u);
    }
    game.toast('Floor '+q.floor+' · '+objective(q));
  }
}
