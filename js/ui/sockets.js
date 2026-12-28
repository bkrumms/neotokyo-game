import { itemIcon } from '../render/icons.js';

const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const color = chip => Chips.types[chip.baseId].color;
const image = item => `<img alt="" draggable="false" src="${itemIcon(item)}">`;
function bonus(chip, slot) {
  const {key,value} = Chips.effect(chip,slot);
  return Circuit.percent(key,value);
}

export function socketPips(item) {
  const n = Chips.capacity(item);
  if (!n) return '';
  const dots = Array.from({length:n}, (_,i)=>{
    const chip = item.chips?.[i];
    return Chips.isChip(chip) ? `<i style="--chip:${color(chip)}"></i>` : '<i></i>';
  });
  return `<span class="socket-pips" aria-label="${item.chips?.length || 0} of ${n} sockets filled">${dots.join('')}</span>`;
}

export function chipTip(chip, where, price, ui) {
  const shop = where === 'shop', vendor = ui.left === 'vendor';
  const hint = shop ? (price > Meta.data.gold ? 'Not enough Bytes' : 'Click to buy')
    : where === 'ground' ? 'Click to pick up' : where === 'stash' ? 'Right-click to take'
      : ui.game.tradingInRift ? 'Ktrap doesn’t buy loose chips'
      : vendor ? 'Right-click to sell' : 'Open Sockets to install or eject';
  return `<h4 style="color:${color(chip)}">${esc(chip.name)}</h4>
    <small>${Rarity.of(chip)} · Removable chip · 1 × 1</small>
    <div class="chip-effects"><p><b>Weapon</b> ${bonus(chip,'weapon')}</p>
    <p><b>Other gear</b> ${bonus(chip,'armor')}</p></div>
    <p>Drag onto identified gear. One chip of each type per piece.</p>
    <footer><span>${hint}</span><span>${shop ? price : chip.value} Bytes</span></footer>`;
}

export function socketPanel(ui) {
  const p = ui.game.player;
  const gear = [...Object.values(p.equipment),...p.inventory].filter(Chips.capacity);
  if (!gear.includes(ui.socketItem)) ui.socketItem = gear[0];
  const host = ui.socketItem;
  if (!host) return '<p>Equip or carry an identified item to install chips.</p>';
  const capacity = Chips.capacity(host);
  const chips = p.inventory.filter(Chips.isChip);
  const mode = host.slot === 'weapon' ? 'Weapon' : 'Other gear';
  const row = (chip, i) => {
    if (!chip) return `<div class="chip-row empty"><i></i>Empty socket ${i+1}</div>`;
    const installed = i !== undefined;
    const reason = installed ? '' : Chips.blocker(host,chip);
    const verb = installed ? 'Eject' : reason ? 'Blocked' : 'Install';
    const action = installed ? 'eject:'+i : 'install:'+chip.uid;
    return `<button class="chip-row" style="--chip:${color(chip)}" data-act="${action}"
      ${reason ? 'disabled' : ''}>${image(chip)}
      <span><b>${esc(chip.name)}</b><small>${reason || bonus(chip,host.slot)}</small></span>
      <strong>${verb}</strong></button>`;
  };
  return `<p class="chip-help">Select gear in your pack or on your character. Each chip adapts to the selected piece.</p>
    <div class="socket-host">${image(host)}<div><small>${mode} · ${p.equipment[host.slot] === host ? 'Equipped' : 'In pack'}</small>
    <b style="color:${Rarity.colors[Rarity.of(host)]}">${esc(host.name)}</b></div></div>
    <h3>Installed <span>${host.chips?.length || 0} / ${capacity}</span></h3>
    ${Array.from({length:capacity},(_,i)=>row(host.chips?.[i],i)).join('')}
    <h3>Chips in pack <span>${chips.length}</span></h3>
    <div class="chip-tray">${chips.map(chip=>row(chip)).join('') || '<p>Buy chips from Seize or find them in the Rift. Every boss drops one.</p>'}</div>
    <p class="chip-help">Ejecting is free and needs one empty pack square.</p>`;
}
