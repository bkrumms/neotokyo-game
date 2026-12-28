// Each stat has its own small engraved glyph. The same mark follows that
// stat across branches, even where it appears as a secondary effect.
const glyph = {
  luck: 'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M4 4l2 2m12 12 2 2',
  find: 'M10 3a7 7 0 1 0 .01 0M15 15l6 6M7 10h6m-3-3v6',
  extra: 'M2 10l6-7 6 7-6 7zM10 14l6-7 6 7-6 7z',
  quality: 'M2 9l5-6h10l5 6-10 12z M2 9h20M12 3L8 9l4 12 4-12z',
  bytes: 'M6 4h8a4 4 0 0 1 0 8H6h9a4 4 0 0 1 0 8H6M8 4v16M11 2v2m3-2v2m-3 16v2m3-2v2',
  jackpot: 'M3 6l5 5 4-8 4 8 5-5-3 11H6z M6 20h12',
  marked: 'M12 2l9 7-9 13L3 9zM9 10l3-3 3 3-3 4z',
  xp: 'M4 13l8-8 8 8m-16 6 8-8 8 8',
  strength: 'M4 7v10M7 4v16M17 4v16M20 7v10M2 12h20',
  defence:'M12 2l8 3v7q0 5-8 10-8-5-8-10V5z M12 6v11',
  block: 'M12 2l8 3v7q0 5-8 10-8-5-8-10V5zM8 12l3 3 5-6',
  life: 'M12 21L4 13C-2 6 7 0 12 7c5-7 14-1 8 6zM9 12h6m-3-3v6',
  attack: 'M14 2L4 14h7l-1 8 10-13h-7z',
  melee: 'M4 6l6 6-6 6m9-12 6 6-6 6',
  fire: 'M4 8h11l6 4-6 4H4z M13 8v8M2 4h8m-8 16h8',
  power: 'M3 21l6-6m-5-3 8 8M7 13L17 3l4-1-1 5-10 10',
  shot: 'M12 4a8 8 0 1 0 .01 0M12 1v7m0 8v7M1 12h7m8 0h7',
  critical: 'M3 3l7 4 2-5 2 6 7-4-4 7 5 2-6 2 4 6-8-4-8 4 4-7-6-2 6-2z',
  movement: 'M2 12h11m-6-5h6M6 17h7m1-13 8 8-8 8',
  evade: 'M3 12q9-14 18 0-9 14-18 0z M12 9a3 3 0 1 0 .01 0M3 21L21 3',
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph[key]}" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const polar = (branch, radius, offset=0) => {
  const a = branch * Math.PI / 3 - Math.PI / 2 + offset;
  return [Math.round(300 + Math.cos(a)*radius), Math.round(300 + Math.sin(a)*radius)];
};
const at = ([x,y]) => `left:${x}px;top:${y}px`;
const position = n => polar(n.branch, [77,135,193,193,238][n.index], [0,0,-.226,.226,0][n.index]);
const pct = v => parseFloat(v.toFixed(1)) + '%';

function wheel(p, selection) {
  const owned = id => p.passives.includes(id);
  const paths = [54,106,164,217,269].map(r=>`<circle cx="300" cy="300" r="${r}" />`);
  const labels = Circuit.branches.map(([name,color],i) => {
    paths.push(`<path d="M300 300L${polar(i,263,.524).join(' ')}" />`);
    const label = polar(i,282,[0,-.17,.17,0,-.17,.17][i]);
    return `<span class="branch" style="color:${color};${at(label)}">${name}</span>`;
  });
  const buttons = Object.values(Circuit.nodes).map(n=>{
    const active = owned(n.id), linked = Circuit.connected(n,p.passives,p.level);
    const pos = position(n);
    for (const src of n.parents.length ? n.parents : [null]) {
      const point = src ? position(Circuit.nodes[src]) : [300,300];
      const lit = p.level>=n.minLevel && (!src || owned(src));
      paths.push(`<path d="M${point.join(' ')}L${pos.join(' ')}" stroke="${n.color}" stroke-width="${active&&lit?3:2}" opacity="${lit?1:.32}" ${active&&lit?'':'stroke-dasharray="4 4"'} />`);
    }
    const text = [n.title,'Level '+n.minLevel,...Object.entries(n.mods).map(([k,v])=>Circuit.percent(k,v))].join(' · ');
    const state = active ? 'on' : linked ? 'ready' : 'locked';
    return `<button class="socket ${state} ${n.index===4?'core':''}" style="--ink:${n.color};${at(pos)}"
      data-act="node:${n.id}" aria-pressed="${n===selection}" aria-label="${text}" data-tip="${text}">
      ${icon(Object.keys(n.mods)[0])}${active?'<i>✓</i>':''}</button>`;
  });
  return `<div class="wheel">
    <svg viewBox="0 0 600 600" aria-hidden="true"><g stroke="#403b3b" fill="none">${paths.join('')}</g></svg>
    ${labels.join('')}${buttons.join('')}
    <div class="hub"><b>${p.circuitPoints}</b>${p.circuitPoints===1?'point':'points'}</div>
  </div>`;
}

function signed(n,unit='%') {
  return (n<0?'−':'+')+Math.abs(n)+unit;
}

function inspect(p,n,town) {
  const owned = p.passives.includes(n.id);
  const linked = Circuit.connected(n,p.passives,p.level);
  const blocker = owned && (town ? p.refundBlocker(n.id) : 'Refund in town');
  const refund = owned && !blocker;
  const spend = !owned && linked && p.circuitPoints > 0;
  let action = spend ? 'Spend 1 point' : 'No points available';
  if (owned) action = blocker || 'Refund 1 point';
  else if (p.level<n.minLevel) action = 'Requires level '+n.minLevel;
  else if (!linked) action = 'Requires ' + n.parents.map(id=>Circuit.nodes[id].title).join(' or ');
  const next = Circuit.totals(owned ? p.passives.filter(id=>id!==n.id) : [...p.passives,n.id],p.equipment);
  const lines = Object.entries(n.mods).map(([key,value])=>{
    const unit = key==='luck'?'':'%';
    const delta = p.mods[key]===next[key] ? 'Unchanged' : `${signed(p.mods[key],unit)} → ${signed(next[key],unit)}`;
    return `<p>${Circuit.percent(key,value)}<span>${owned&&!refund?'Active':delta}</span></p>`;
  });
  return `<section class="node-info" style="--ink:${n.color}">
    <small>${Circuit.branches[n.branch][0]} · Lv ${n.minLevel} · ${owned?'Active':!linked?'Locked':'Open'}${refund?'<span>On refund</span>':!owned?'<span>With point</span>':''}</small>
    <h2>${n.title}</h2><div>${lines.join('')}</div>
    <button data-act="${owned?'refund':'allocate'}:${n.id}" ${refund||spend?'':'disabled'}>${action}</button>
    </section>`;
}

function summary(p,depth,bossFloor) {
  const m = p.mods;
  const t = p.wpn.training, ranged = p.wpn.kind === 'ranged';
  const odds = Rarity.odds(depth);
  const rows = list => `<dl>${list.map(([name,value,tip])=>`<dt data-tip="${tip}">${name}</dt><dd>${value}</dd>`).join('')}</dl>`;
  return `<h3>Loot · Floor ${depth} <small data-tip="Luck raises critical chance, gear drops, hidden passives and marked encounters.">Luck ${p.totalLck}</small></h3>${rows([
    ['Item drop',pct(Circuit.dropChance(p,depth)), 'Chance per regular enemy. Gatekeepers always drop two items.'],
    ['Extra item',pct(m.extra), 'Chance to add one item when gear drops.'],
    ['Hidden passives',pct(Circuit.passiveChance(p,depth)), 'Chance per piece of dungeon gear. Luck and floor depth raise it up to 8%. Seize identifies these items.'],
    ['Extra modifier',pct(Circuit.qualityChance(p,depth)), 'Bonus roll chance on equipment that already has hidden passives.'],
    ['Bytes per kill',signed(m.bytes), 'Added before jackpot and Hoarder rewards.'],
    ['Double Bytes',pct(m.jackpot), 'Each kill can pay twice the usual amount.'],
    ['Marked encounter',bossFloor ? 'Boss floor' : pct(Circuit.encounterChance(p)), 'Rolled on entry to each non-boss floor. Find a Hoarder, Courier or Overseer.'],
    ['Experience per kill',signed(m.xp), 'Added before Overseer rewards.'],
  ])}
  <div class="tier-odds" data-tip="Gear odds on floor ${depth}. Rift drops never exceed Epic. Open the Journal (J) for deeper floors.">${Rarity.riftTiers.map(tier=>`<span style="color:${Rarity.colors[tier]}">${tier}<b>${pct(odds[tier])}</b></span>`).join('')}</div>
  <h3>Combat <small>${p.wpn.speed.toFixed(2)} attacks/sec</small></h3>${rows([
    ['Strength / Armour',signed(m.strength)+' / '+signed(m.defence),'Current Strength '+p.totalStr+' · Armour '+p.armor],
    ['Melee / Fire rate',signed(m.attack+m.melee+(ranged?0:t.speed))+' / '+signed(m.attack+m.fire+(ranged?t.speed:0)),'Includes general attack speed and training for the equipped weapon.'],
    ['Melee / Ranged damage',signed(m.power+(ranged?0:t.damage))+' / '+signed(m.shot+(ranged?t.damage:0)),'Current damage '+p.wpn.power+' · '+attackInterval(p.wpn.speed).toFixed(2)+' seconds per attack'],
    ['Critical / Dodge / Block',[p.critChance,p.dodge,m.block].map(pct).join(' / '),'Block rolls after dodge and prevents the whole hit.'],
    ['Integrity / Movement',signed(m.life)+' / '+signed(m.movement),'Maximum Integrity '+p.maxHp+' · Movement '+p.speed.toFixed(0)],
  ])}`;
}

export function circuitPanel(p,depth,town,id,bossFloor) {
  const n = Circuit.nodes[id] || Circuit.nodes.fortune0;
  return `${wheel(p,n)}<aside>${inspect(p,n,town)}${summary(p,depth,bossFloor)}
    <div class="circuit-note">Start at the centre. Earn one point per level through level 30. Refund freely in town.</div>
  </aside>`;
}
