// Values in the first two columns are signed sums. Only the combined
// modifier is capped, so a negative line can offset an overcapped one.
const groups = [
  ['Fortune & rewards', ['luck','find','extra','quality','bytes','jackpot','marked','xp']],
  ['Survival', ['strength','defence','life','evade','block','movement','drainLife','guard','reflect']],
  ['Weapons', ['power','shot','attack','melee','fire','critical','critPower','accuracy','reach','arc','focus','blast']],
  ['Prana', ['mana','regen','spell','radius','recovery','drainMana']],
];

export function bonusPanel(p) {
  const gear = Circuit.contributions([],p.equipment);
  const passive = Circuit.contributions(p.passives,{});
  const special = {
    focus: 'Tightens the spread of shotguns and burst fire.',
    blast: 'Applies to explosive gun impacts.',
    arc: 'Changes the angle covered by melee swings.',
    critPower: 'Changes the damage multiplier on a critical hit.',
    recovery: 'Faster recharge shortens the time between Prana Bursts.',
    drainLife: 'Weapon hits restore a share of damage dealt as Integrity. Negative rolls drain it down to 1.',
    drainMana: 'Weapon hits restore a share of damage dealt as Prana. Negative rolls drain it down to 0.',
    guard: 'Reduces incoming damage after armour. A negative total increases damage taken.',
    reflect: 'Returns a share of Integrity lost to the attacker. Blocked and dodged hits return nothing.',
  };
  function row(key) {
    const [label,upper,,,tier,lower]=Circuit.stats[key];
    const unit = key==='luck'?'':'%';
    const text = value => (value<0?'−':value>0?'+':'') + Math.abs(value) + unit;
    const cell = value => `<td class="${value<0?'penalty':value>0?'positive':''}">${value?text(value):'—'}</td>`;
    const active = gear[key] || passive[key];
    const tip = [special[key], 'Net range '+text(lower)+' to '+text(upper)].filter(Boolean).join(' ');
    return `<tr class="${active?'contributing':''}" data-tip="${tip}" data-stat="${key}">
      <th>${label[0].toUpperCase()+label.slice(1)}</th><td style="color:${Rarity.colors[tier]}">${tier}</td>
      ${cell(gear[key])}${cell(passive[key])}${cell(p.mods[key])}</tr>`;
  }
  function section([title,keys]) {
    return `<table><thead><tr><th>${title}</th><th>Rarity</th><th>Gear</th><th>Passive</th><th>Net</th></tr></thead>
      <tbody>${keys.map(row).join('')}</tbody></table>`;
  }
  const equipped = Object.values(p.equipment).filter(it=>it?.identified);
  const flat = [['str','STR'],['dex','DEX'],['vit','VIT'],['mag','MAG'],['lck','Luck'],['hp','Integrity']];
  const extras = flat.map(([key,name])=>{
    const n = equipped.reduce((sum,it)=>sum+(it[key]||0),0);
    return `<span>${name} <b class="${n<0?'penalty':''}">${n<0?'−':n>0?'+':''}${Math.abs(n)}</b></span>`;
  });
  return `<div class="bonus-head"><b>Flat bonuses</b>${extras.join('')}</div>
    <div class="bonus-columns"><div>${groups.slice(0,2).map(section).join('')}</div>
    <div>${groups.slice(2).map(section).join('')}</div></div>
    <footer>Each bonus has its own rarity and a ${Circuit.negativeChance*100}% chance to be negative. Net values include caps. View weapon training separately with K.</footer>`;
}
