// Compare character totals, so the removal of the old gear, stat caps,
// weapon training, chips and interactions with other slots all count.
export function gearComparison(player, item, esc) {
  const worn = player.equipment[item.slot];
  if (!item.identified || worn?.uid === item.uid) return '';
  const after = player.previewEquipment(item);
  if (!after) return '';
  const weapon = item.slot === 'weapon';
  const rows = [];
  let changed = false;
  const round = n => Math.round(n * 100) / 100;
  function row(label, before, next, unit = '', always = false) {
    const a = round(before), b = round(next), diff = round(b - a);
    if (!always && !diff) return;
    if (diff) changed = true;
    const tone = diff > 0 ? 'good' : diff < 0 ? 'bad' : '';
    const delta = diff ? (diff > 0 ? '+' : '−') + Math.abs(diff) + unit : '—';
    rows.push(`<tr><th>${label}</th><td>${a}${unit}</td><td>${b}${unit}</td><td class="${tone}">${delta}</td></tr>`);
  }
  const a = player.wpn, b = after.wpn;
  row('Armour', player.armor, after.armor, '', !weapon && item.slot !== 'accessory');
  row('Max Integrity', player.maxHp, after.maxHp);
  row('Damage', a.power, b.power, '', weapon);
  row('Attacks / sec', 1 / attackInterval(a.speed), 1 / attackInterval(b.speed), '', weapon);
  row('Accuracy', a.accuracy, b.accuracy, '%', weapon);
  row('Range', a.range, b.range, '', weapon);
  row('Critical hit', player.critChance, after.critChance, '%');
  row('Dodge', player.dodge, after.dodge, '%');
  row('Strength', player.totalStr, after.totalStr);
  row('Dexterity', player.totalDex, after.totalDex);
  row('Vitality', player.totalVit, after.totalVit);
  row('Prana', player.totalMag, after.totalMag);
  row('Max Prana', player.maxMana, after.maxMana);
  row('Burst damage', player.burstDamage, after.burstDamage);
  row('Luck', player.totalLck, after.totalLck);
  row('Chip sockets', Chips.capacity(worn), Chips.capacity(item));

  const mods = [];
  for (const key of Object.keys(Circuit.stats)) {
    const delta = after.mods[key] - player.mods[key];
    if (!delta) continue;
    mods.push(`<li class="${delta > 0 ? 'good' : 'bad'}">${esc(Circuit.percent(key,delta))}</li>`);
  }
  const blocker = player.equipBlocker(item);
  const name = worn?.name || (weapon ? 'Bare hands' : 'Empty slot');
  const color = worn ? Rarity.info(worn).color : '#c9bba9';
  return `<section class="gear-compare">
    <div class="compare-label">Currently equipped</div>
    <h4 style="color:${color}">${esc(name)}</h4>
    ${blocker ? '<p class="bad">Preview only · '+esc(blocker)+'</p>' : ''}
    ${rows.length ? '<table><thead><tr><th>Character</th><th>Now</th><th>After</th><th>Change</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>' : ''}
    ${mods.length ? '<div class="compare-label">Modifier changes</div><ul>'+mods.join('')+'</ul>' : ''}
    ${!changed && !mods.length ? '<p>No stat change</p>' : ''}
  </section>`;
}
