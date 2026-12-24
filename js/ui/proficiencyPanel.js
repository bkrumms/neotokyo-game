import { artUrl } from '../render/weaponArt.js';

const groups = Object.fromEntries(Proficiency.groups.map(g => [g.id, g]));
const colours = {
  melee: '#ffcb82', knives: '#88e3bb', swords: '#ffb26b', twoHanded: '#ff887a', brawling: '#e8acff',
  guns: '#91deff', pistols: '#ffe083', shotguns: '#7ae7e6', rifles: '#82bfff', heavy: '#b5a1ff',
};
const insignia = {
  damage: 'M3 21l6-6m-5-3 8 8M7 13L17 3l4-1-1 5-10 10',
  speed: 'M14 2L4 14h7l-1 8 10-13h-7z',
  accuracy: 'M12 4a8 8 0 1 0 .01 0M12 1v7m0 8v7M1 12h7m8 0h7',
  critical: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  range: 'M2 12h19m-7-7 7 7-7 7M3 6v12',
  arc: 'M2 17Q8 3 22 6 9 9 6 20zM15 14l4 5',
  spread: 'M3 4l12 5m-12 11 12-5M2 12h19m-3-3 3 3-3 3',
  shot: 'M3 8h12l6 4-6 4H3z M13 8v8M2 4h8m-8 16h8',
  execution: 'M12 2l7 5-5 9h-4L5 7z M12 6v6M6 20h12M12 16v6',
  afterimage: 'M2 16Q5 3 21 2 7 6 6 16z M8 19Q11 8 22 8 13 12 12 19z M16 22l6-8-3 8z',
  shockwave: 'M9 2h6v9l-3 5-3-5zM5 11l-3-3m17 3 3-3M6 15l-4 2 10 5 10-5-4-2M4 3l2 4m14-4-2 4',
  leech: 'M12 2C10 6 4 11 5 16a7 7 0 0 0 14 0c1-5-5-10-7-14z M9 15h6m-3-3v6',
  twinShot: 'M3 4h12l6 3-6 3H3z M3 14h12l6 3-6 3H3z M13 4v6m0 4v6',
  scatter: 'M2 10h5v4H2z M10 8l6-4M10 16l6 4M11 12h6 M19 7h2m-1 5h2m-3 5h2',
  piercing: 'M2 12h20l-6-4m6 4-6 4M6 5v14m5-14v14',
  demolition: 'M12 2l2 6 7-4-4 7 5 2-6 2 4 6-8-4-8 4 4-7-6-2 6-2-4-7 6 4z',
};
const symbol = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${insignia[key]}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const label = s => s.effect || Proficiency.describe(s.mods);
const at = ([x,y]) => `left:${x}px;top:${y}px`;
const family = g => g.parent || g.id;
const capacity = g => g.skills.reduce((sum,s)=>sum+s.max,0);
const looks = WEAPON_BASES.flatMap(w => ITEM_LOOKS[w.id].map(look => ({...look, baseId:w.id, kind:w.kind})));

export function weaponClasses(item) {
  return Proficiency.classes(item).map(id=>groups[id].name).join(' · ');
}

// A common hub splits into two general disciplines. The arcs collect all
// three inner choices, since any two ranks can open the outer paths.
function tree(p,selected) {
  const ranks = p.weaponRanks;
  const paths = [], buttons = [], labels = [];
  const centre = [360,309];
  const path = (a,b,colour,lit) => paths.push(`<path d="M${a.join(' ')}L${b.join(' ')}" stroke="${colour}" opacity="${lit?1:.36}" stroke-width="${lit?2.4:1.6}" ${lit?'':'stroke-dasharray="4 4"'}/>`);
  function button(s,pos) {
    const rank = ranks[s.id] || 0, g = groups[s.group];
    const state = rank ? 'learned' : Proficiency.requirement(s.id,ranks,p.level) ? 'sealed' : 'accessible';
    const glyph = s.effect ? s.id : s.mods.damage && family(g)==='guns' ? 'shot' : Object.keys(s.mods)[0];
    const text = `${g.name} · ${s.name} · Level ${s.minLevel} · ${rank}/${s.max} · ${label(s)}`;
    const dots = Array.from({length:s.max},(_,i)=>`<i class="${i<rank?'lit':''}"></i>`).join('');
    buttons.push(`<button class="talent ${state} ${s.effect?'ultimate':''}" data-act="skill:${s.id}"
      data-tip="${text}" aria-label="${text}" aria-pressed="${selected===s}" style="--ink:${colours[g.id]};${at(pos)}">
      ${symbol(glyph)}${s.effect?'':`<span>${dots}</span>`}</button>`);
  }
  for (const root of ['melee','guns']) {
    const side = root==='melee' ? -1 : 1, tint = colours[root];
    const point = (angle,r) => {
      const a = angle * Math.PI / 180;
      return [360+Math.round(side*r*Math.cos(a)),309+Math.round(.85*r*Math.sin(a))];
    };
    const total = Proficiency.groupSpent(root,ranks);
    const open = total >= Proficiency.required;
    const arc = Array.from({length:65},(_,i)=>point(i*2-64,124));
    paths.push(`<polyline points="${arc.map(pt=>pt.join(',')).join(' ')}" stroke="${tint}" stroke-width="2" opacity="${open?1:.36}"/>`);
    groups[root].skills.forEach((s,i)=>{
      const a = (i-1)*56, pos=point(a,83);
      path(centre,pos,tint,true);
      path(pos,point(a,124),tint,!!ranks[s.id]);
      button(s,pos);
    });
    labels.push(`<button class="discipline" data-act="skill:${groups[root].skills[0].id}" style="--ink:${tint};${at(point(0,207))}">
      ${groups[root].name} <b>${total} / ${capacity(groups[root])}</b></button>`);
    Proficiency.groups.filter(g=>g.parent===root).forEach((g,branch)=>{
      const a = [-63,-22,22,63][branch], colour = colours[g.id];
      let prev=point(a,124);
      g.skills.forEach((s,i)=>{
        const pos=point(a,[161,216,271,331][i]);
        path(prev,pos,colour,!Proficiency.requirement(s.id,ranks,p.level));
        button(s,pos);
        prev=pos;
      });
      const titlePos = [prev[0],prev[1]+Math.sign(a)*41];
      labels.push(`<button class="specialty" data-act="skill:${g.skills[0].id}" style="--ink:${colour};${at(titlePos)}">${g.name}</button>`);
    });
  }
  const rings = [124,161,216,271,331].map(r=>`<ellipse rx="${r}" ry="${r*.85}" cx="360" cy="309"/>`).join('');
  return `<div class="armory">
    <svg viewBox="0 0 720 618" aria-hidden="true" fill="none"><g stroke="#343241" stroke-dasharray="1 5">${rings}</g>${paths.join('')}</svg>
    ${labels.join('')}${buttons.join('')}
    <div class="skill-hub"><b>${p.weaponPoints}</b>${p.weaponPoints===1?'point':'points'}</div>
    <span class="tree-hint">${Proficiency.spent(ranks) ? 'Level '+p.level : 'Start in the centre'}</span>
    <span class="tree-hint lower">◆ &nbsp; Capstone</span>
  </div>`;
}

function inspect(p,town,s) {
  const ranks = p.weaponRanks, g = groups[s.group], rank = ranks[s.id] || 0;
  const locked = Proficiency.requirement(s.id,ranks,p.level);
  const status = s.effect ? 'Capstone' : g.parent ? 'Tier '+(1+g.skills.indexOf(s)) : 'General';
  const generalSpent = Proficiency.groupSpent(family(g),ranks);
  const earlier = g.skills.slice(0,g.skills.indexOf(s)).reduce((n,key)=>n+(ranks[key.id]||0),0);
  const gate = (name,n,total) => `<span class="${n>=total?'met':''}">${name} ${Math.min(n,total)}/${total}</span>`;
  const gates = `<span class="${p.level>=s.minLevel?'met':'missing'}">Lv ${s.minLevel}</span>` +
    (g.parent ? gate(groups[g.parent].name,generalSpent,s.general)+(s.prior ? gate(g.name,earlier,s.prior) : '')
    : `<span>${Proficiency.required} general ranks open specialties</span>`);
  const refund = town && Proficiency.canRefund(s.id,ranks);
  const allow = Proficiency.canTrain(s.id,ranks,p.level);
  const reason = locked || (rank===s.max?'Mastered':allow?'Train for 1 point':'No points available');
  const note = !town ? 'Refund ranks in town' : rank && !refund ? 'Refund dependent skills first' : 'Refund one rank for free';
  const statusLine = !g.parent ? 'All '+(g.id==='guns'?'guns':'melee weapons') : g.name;
  const scope = looks.filter(w=>Proficiency.classes(w).includes(g.id)).map(w=>w.name);
  if (g.id==='brawling'||g.id==='melee')scope.unshift('Bare fists');
  const matches = Proficiency.classes(p.canEquip(p.equipment.weapon) ? p.equipment.weapon : null).includes(g.id);
  const preview = s.effect ? (matches ? 'Matches equipped weapon' : 'Requires a matching weapon')
    : rank ? 'Current · '+Proficiency.describe(s.mods,rank) : 'Max · '+Proficiency.describe(s.mods,s.max);
  return `<section class="training" style="--ink:${colours[g.id]}">
    <div class="skill-kicker">${g.name} · ${status}<span>${rank} / ${s.max}</span></div>
    <h2>${s.name}</h2>
    <div class="skill-effect">${label(s)}${s.effect?'':' per rank'}</div>
    <div class="skill-total">${preview}</div>
    <div class="skill-gates">${gates}</div>
    <div class="skill-actions">
      <button class="train" data-act="train:${s.id}" ${allow?'':'disabled'}>${reason}</button>
      <button data-act="untrain:${s.id}" data-tip="${note}" ${refund?'':'disabled'}>Refund</button>
    </div>
    <div class="skill-scope" data-tip="${scope.join(' · ')}">${statusLine} · ${scope.length} ${scope.length===1?'match':'matches'}</div>
  </section>`;
}

function loadout(p) {
  const item = p.canEquip(p.equipment.weapon) ? p.equipment.weapon : null;
  const perks = Object.keys(p.wpn.capstones).map(id=>Proficiency.skills[id].name);
  const summary = Proficiency.describe(p.wpn.training);
  const icon = looks.some(w=>w.art===item?.art) ? `<img src="${artUrl(item.art)}" alt="">` : symbol('leech');
  const name = item?.name || 'Bare fists';
  return `<section class="skill-loadout">
    <div class="skill-kicker">Equipped weapon</div>
    <div class="in-hand"><div>${icon}</div><section><b>${name.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</b>
      <span>${weaponClasses(item)}</span></section></div>
    <div class="trained-stats">${summary || 'No training bonuses for this weapon yet.'}</div>
    ${perks.length?`<div class="mastered">◆ ${perks.join(' · ')}</div>`:''}
    <div class="weapon-readout"><span>Damage <b>${p.wpn.power}</b></span><span>Attacks/s <b>${p.wpn.speed.toFixed(2)}</b></span><span>Critical <b>${+p.critChance.toFixed(1)}%</b></span></div>
  </section>`;
}

export function proficiencyPanel(p,town,id) {
  const chosen=Proficiency.skills[id] || groups[p.wpn.kind==='ranged'?'guns':'melee'].skills[0];
  return `${tree(p,chosen)}<aside>${inspect(p,town,chosen)}${loadout(p)}
    <p>Tier levels · ${Proficiency.tierLevels.join(' / ')}. Earn ${Proficiency.perLevel} points per level from level 2. Refund freely in town.</p></aside>`;
}
