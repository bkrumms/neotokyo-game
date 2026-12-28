'use strict';

// One vocabulary for passive nodes, loot rolls, combat and the character sheet.
// All chances are expressed in percentage points until the actual random roll.
var Circuit = (function () {
  // Label, upper limit, base roll range, modifier rarity, lower limit.
  // Modifier rarity is independent of the item's Citizen trait rarity.
  const stats = {
    luck:      ['Luck', 50, 1, 4, 'Epic', -50],
    find:      ['item drop chance', 32, 2, 5, 'Rare', -32],
    extra:     ['extra item on a drop', 50, 3, 7, 'Legendary', 0],
    quality:   ['extra modifier chance', 50, 3, 8, 'Epic', -50],
    bytes:     ['Bytes from enemies', 150, 7, 16, 'Common', -75],
    jackpot:   ['double Bytes chance', 45, 2, 6, 'Legendary', 0],
    marked:    ['marked encounter chance', 50, 3, 7, 'Epic', -50],
    xp:        ['experience from kills', 65, 3, 8, 'Rare', -65],
    strength:  ['Strength', 80, 5, 12, 'Common', -50],
    defence:   ['armour', 100, 6, 15, 'Common', -60],
    life:      ['maximum Integrity', 75, 3, 8, 'Common', -50],
    block:     ['block chance', 25, 1, 3, 'Legendary', 0],
    attack:    ['attack speed', 60, 3, 7, 'Epic', -25],
    melee:     ['melee speed', 60, 4, 9, 'Rare', -25],
    fire:      ['fire rate', 60, 4, 9, 'Rare', -25],
    power:     ['melee damage', 95, 5, 10, 'Common', -50],
    shot:      ['ranged damage', 95, 5, 10, 'Common', -50],
    critical:  ['critical chance', 22, 1, 3, 'Epic', -22],
    movement:  ['movement speed', 30, 2, 5, 'Rare', -30],
    evade:     ['dodge chance', 18, 1, 3, 'Epic', -18],
    accuracy:  ['accuracy', 18, 1, 3, 'Rare', -18],
    reach:     ['weapon range', 40, 3, 7, 'Rare', -30],
    arc:       ['melee swing arc', 40, 4, 8, 'Rare', -30],
    focus:     ['shot grouping', 35, 4, 9, 'Epic', -35],
    blast:     ['blast radius', 40, 4, 9, 'Epic', -30],
    critPower: ['critical damage', 45, 5, 12, 'Legendary', -35],
    mana:      ['maximum Prana', 75, 4, 9, 'Common', -40],
    regen:     ['Prana regeneration', 90, 6, 13, 'Rare', -60],
    spell:     ['Burst damage', 80, 5, 11, 'Rare', -50],
    radius:    ['Burst radius', 50, 3, 7, 'Epic', -30],
    recovery:  ['Burst recharge speed', 50, 3, 7, 'Legendary', -40],
    drainLife: ['weapon damage as Integrity', 12, 1, 3, 'Legendary', -12],
    drainMana: ['weapon damage as Prana', 15, 1, 4, 'Epic', -15],
    reflect:   ['damage reflected', 60, 6, 12, 'Epic', 0],
    guard:     ['damage reduction', 30, 2, 4, 'Legendary', -30],
  };
  const flatRarity = { str:'Common', vit:'Common', hp:'Common', dex:'Rare', mag:'Rare', lck:'Epic' };
  const weights = { Common:12, Rare:6, Epic:3, Legendary:1 };
  const negativeChance = 0.10;
  function modRarity(key) {
    if (Object.hasOwn(stats,key)) return stats[key][4];
    return Object.hasOwn(flatRarity,key) ? flatRarity[key] : 'Common';
  }
  // A separate draw for each line, once at creation. A penalty has the
  // same magnitude and rarity as its positive counterpart.
  function rollSign(value, rng = Math.random) {
    return value > 0 && rng() < negativeChance ? -value : value;
  }
  const branches = [
    ['Fortune','#6ce6ac',[
      ['Lucky Break',{luck:5}], ['Scavenger',{find:5}],
      ['Second Draw',{extra:12}], ['Fine Print',{quality:15}],
      ['Treasure Hunter',{luck:8,find:5,extra:8}]]],
    ['Salvage','#ffc266',[
      ['Scrapper',{bytes:18}], ['Payday',{jackpot:6}],
      ['Bounty Hunter',{marked:15}], ['Fast Learner',{xp:15}],
      ['Motherlode',{bytes:30,jackpot:10}]]],
    ['Arsenal','#ff9077',[
      ['Quick Draw',{fire:10}], ['Charged Rounds',{shot:12}],
      ['Burst Fire',{fire:14}], ['Sharpshooter',{critical:4}],
      ['Deadeye',{shot:20,fire:9}]]],
    ['Tempo','#69dfff',[
      ['Quick Hands',{attack:7}], ['Footwork',{movement:6}],
      ['Sidestep',{evade:5}], ['Instinct',{critical:4}],
      ['Overdrive',{attack:14,movement:5}]]],
    ['Might','#d5a1ff',[
      ['Heavy Lifting',{strength:12}], ['Follow Through',{power:13}],
      ['Flurry',{melee:15}], ['Conditioning',{strength:15,life:5}],
      ['Titan',{strength:18,power:16}]]],
    ['Guard','#8aaaff',[
      ['Reinforcement',{defence:18}], ['Endurance',{life:9}],
      ['Deflection',{block:6}], ['Plating',{defence:25}],
      ['Fortress',{defence:20,life:12,block:4}]]],
  ];
  const nodes = {};
  const paths = [[],[0],[1],[1],[2,3]];
  const levels = [1,4,10,10,18];
  branches.forEach(([name,color,list],branch)=>{
    const id = index => name.toLowerCase()+index;
    list.forEach(([title,mods],i)=>{
      nodes[id(i)] = {id:id(i),title,branch,color,mods,index:i,minLevel:levels[i],parents:paths[i].map(id)};
    });
  });

  function budget(level) {
    return Math.min(Object.keys(nodes).length,Math.max(0,Math.floor(level)));
  }
  function connected(node, ids, level=Infinity) {
    return level>=node.minLevel && (!node.parents.length || node.parents.some(id=>ids.includes(id)));
  }
  // Allocations are saved in purchase order. Validate duplicate, stale and
  // over-budget entries, including saves from before the circuit existed.
  function restore(ids,level) {
    const active=[];
    if(!Array.isArray(ids))return active;
    // A later purchase can keep a fork connected after refunding the old path.
    const valid=[...new Set(ids.filter(id=>typeof id==='string' && Object.hasOwn(nodes,id)))];
    while(active.length<budget(level)) {
      const next=valid.find(id=>!active.includes(id) && connected(nodes[id],active,level));
      if(!next)break;
      active.push(next);
    }
    return active;
  }
  function canRefund(id,ids) {
    const remain=ids.filter(key=>key!==id);
    return ids.includes(id) && remain.every(key=>connected(nodes[key],remain));
  }
  // Totals are rebuilt from original rolls every time. Equipping, loading
  // and spending a point never mutate the rolled values on a weapon.
  function contributions(ids, equipment) {
    const out={};
    for(const key of Object.keys(stats)) out[key]=0;
    const add=(key,n)=>{
      if(typeof key==='string' && Object.hasOwn(stats,key) && Number.isFinite(n))out[key]+=n;
    };
    for(const id of ids) for(const [key,n] of Object.entries(nodes[id].mods))add(key,n);
    for(const item of Object.values(equipment)) {
      if(!item?.identified) continue;
      if(Array.isArray(item.mods)) for(const roll of item.mods) {
        if(roll)add(roll.key,roll.value);
      }
      if(item.chips?.length) for(const roll of Chips.effects(item)) add(roll.key,roll.value);
    }
    return out;
  }
  function totals(ids, equipment) {
    const out = contributions(ids,equipment);
    // Only clamp after adding every signed roll. Otherwise the equip order
    // could change the result of an overcapped bonus paired with a penalty.
    for (const key of Object.keys(stats)) {
      out[key] = Math.max(stats[key][5], Math.min(stats[key][1], out[key]));
    }
    return out;
  }
  const percent=(key,n)=>(n<0?'−':'+')+Math.abs(n)+(key==='luck'?'':'%')+' '+stats[key][0];
  const bonus = (base, amount) => Math.round(base*(100+amount)/100);
  const rate = (mods,kind) => 1+(mods.attack+(kind==='ranged'?mods.fire:mods.melee))/100;
  const chance = (rng,pct) => pct>0 && rng()*100<pct;
  const dropChance = (p,depth) => Math.max(0,Math.min(85,22+Math.min(20,depth)+p.mods.find+Math.min(15,p.totalLck*.2)));
  // Percent per piece of dungeon equipment, independent of the chance to
  // find equipment and of the number of effects on a successful roll.
  function passiveChance(p,depth) {
    const luck=Math.max(0,p.totalLck);
    return Math.min(8,(5+Math.max(0,depth-1)+luck)/10);
  }
  const encounterChance = p => Math.max(0,Math.min(80,22+p.mods.marked+Math.min(10,p.totalLck*.15)));
  const qualityChance = (p,depth) => Math.max(0,Math.min(90,12+Math.min(depth,25)+p.mods.quality+Math.min(20,p.totalLck*.35)));

  // Every non-weapon can draw from the full stat list. Give each slot an
  // affinity without making a rarer stat outweigh a more common one.
  const favoured = {
    melee: ['power','melee','attack','critical','strength','arc','reach','drainLife'],
    ranged: ['shot','fire','attack','critical','find','accuracy','focus','blast','drainMana'],
    armor: ['life','defence','strength','block','power','drainLife','reflect','guard'],
    pants: ['movement','evade','melee','fire','life'],
    helm: ['luck','quality','critical','shot','find','marked','mana','spell','drainMana'],
    accessory: ['bytes','extra','xp','jackpot','attack','luck','quality','regen','recovery'],
  };
  const pools = {};
  for (const [slot, preferred] of Object.entries(favoured)) {
    pools[slot] = Object.keys(stats)
      .filter(key => slot !== 'ranged' || !['melee','power','arc'].includes(key))
      .filter(key => slot !== 'melee' || !['fire','shot','focus','blast'].includes(key))
      .map(key => ({ key, w:weights[modRarity(key)] * (preferred.includes(key) ? 1.5 : 1) }));
  }
  function modifierPool(item) {
    const slot = item.slot==='weapon' ? item.kind : item.slot;
    if (!Object.hasOwn(pools,slot)) return [];
    // A Luck Idol already has a flat Luck roll. Keep each stat distinct.
    const gun = globalThis.GUN_EFFECTS?.[item.art];
    return pools[slot].filter(({key}) => {
      if (item.mods?.some(mod => mod.key === key)) return false;
      if (key==='luck' && item.lck) return false;
      if (slot==='ranged' && key==='focus') return !!gun?.spread;
      if (slot==='ranged' && key==='blast') return !!gun?.splash;
      return true;
    });
  }
  function rollMods(item,p,depth,rng=Math.random,minimum=1,maximum=item?.identified===false?10:3) {
    if (!item || item.mods || item.starter) return item;
    const pool = modifierPool(item);
    if (!pool.length) return item;
    const quality=qualityChance(p,depth);
    const second=chance(rng,quality);
    const rarity=Rarity.of(item);
    const guaranteed=rarity==='Legendary'?3:rarity==='Epic'||item.prefix==='Overclocked'?2:1;
    let count=Math.max(minimum,guaranteed+Number(second));
    if(count===2 && chance(rng,Math.min(30,depth*.7+p.totalLck*.12)))count++;
    count=Math.min(3,maximum,count);
    // Visible dealer stock can opt into extended rolls too. Set the entire
    // roll at creation, so neither purchase nor identification changes it.
    if(maximum>3 && (rarity==='Epic' || rarity==='Legendary')) {
      const more=(rarity==='Legendary'?54:42)+quality/4;
      while(count<maximum && chance(rng,more)) count++;
    }
    // The mods array also marks the item as already rolled. Flat bonus
    // lines are independent, but damage, armour and requirements stay intact.
    for (const key of Object.keys(flatRarity)) {
      if (item[key] > 0) item[key] = rollSign(item[key],rng);
    }
    item.mods=drawMods(pool,depth,count,rng);
    return item;
  }
  function drawMods(pool,depth,count,rng) {
    const mods=[];
    const tier=Math.min(3,1+Math.floor(Math.max(0,depth-1)/7));
    for(let i=0;i<count && pool.length;i++){
      const selected = _pickWeighted(pool,rng);
      pool.splice(pool.indexOf(selected),1);
      const key = selected.key;
      const [, ,lo,hi]=stats[key];
      const value=lo+Math.floor(rng()*(hi-lo+1)) + Math.round((tier-1)*lo*.5);
      mods.push({key,value:rollSign(value,rng)});
    }
    return mods;
  }

  const encounters=[
    {name:'Hoarder',reward:'Triple Bytes',color:'#ffd066',hp:1.4},
    {name:'Courier',reward:'Guaranteed gear · 2+ modifiers if unidentified',color:'#65f0b6',speed:1.23},
    {name:'Overseer',reward:'Double experience and guaranteed gear',color:'#d4a0ff',damage:1.25},
  ];
  function mark(enemies,p,rng) {
    const pool=enemies.filter(e=>!e.isBoss && !e.mark);
    if(!pool.length || !chance(rng,encounterChance(p)))return null;
    const enemy=pool[Math.floor(rng()*pool.length)];
    const mark=encounters[Math.floor(rng()*encounters.length)];
    enemy.mark=mark;
    enemy.name=mark.name+' '+enemy.name;
    enemy.hp=enemy.maxHp=Math.round(enemy.maxHp*(mark.hp||1));
    enemy.damage=Math.round(enemy.damage*(mark.damage||1));
    enemy.speed*=mark.speed||1;
    return enemy;
  }

  function rewards(enemy,p,depth,rng) {
    const mark=enemy.mark?.name;
    const jackpot=chance(rng,p.mods.jackpot);
    const raw=enemy.bytes*(100+p.mods.bytes)/100;
    // Fractional Bytes get a proportional roll, so even small bonuses
    // work on the cheapest enemies without rounding every kill upwards.
    const bytes=(Math.floor(raw)+Number(chance(rng,(raw%1)*100)))*(jackpot?2:1)*(mark==='Hoarder'?3:1);
    const xp=bonus(enemy.xp,p.mods.xp)*(mark==='Overseer'?2:1);
    const depths=enemy.isBoss?[depth+2,depth+1]:[];
    if(!enemy.isBoss && (mark==='Courier'||mark==='Overseer'||chance(rng,dropChance(p,depth)))) depths.push(depth);
    const extra=depths.length>0 && chance(rng,p.mods.extra);
    if(extra)depths.push(depth);
    const items=depths.map(d=>rollLoot(d,rng,depth,p,{minimum:mark==='Courier'?2:1}));
    return {bytes,xp,items,jackpot,extra,heal:!items.length && chance(rng,15)};
  }
  return {stats,branches,nodes,budget,connected,restore,canRefund,totals,percent,bonus,rate,
    modRarity,negativeChance,rollSign,contributions,
    dropChance,passiveChance,qualityChance,encounterChance,rollMods,modifierPool,drawMods,mark,rewards};
})();
