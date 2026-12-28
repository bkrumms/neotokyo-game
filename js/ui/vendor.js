import { CELL, itemImg } from './inventory.js';
import { socketPips } from './sockets.js';
import { itemBackground, itemColor } from '../render/icons.js';

const slotNames = {weapon:'weapon', armor:'top', pants:'pants', helm:'headgear', accessory:'charm'};
const badges = { POTION3:'×3', HEAL_FULL:'Full', COMBO:'Meal', LORE:'?', RECALL:'Town' };
const fmt = n => n.toLocaleString('en-US');

function nameFor(offer) {
  if (offer.tag === 'GAMBLE') return 'Mystery ' + slotNames[offer.gear.slot];
  return offer.gear?.name || offer.name;
}

// CSS grid places each offer independently of the draggable pack. An empty
// slot stays put after purchase so a second click can't buy a different item.
const sold = offer => offer.sold || Meta.data.soldStock.includes(offer.key);

function offerTile(offer, balance) {
  const {gear, tag, price, shop, index} = offer;
  const size = gear && tag !== 'CHIP' ? Bag.size(gear) : {w:2, h:2};
  const cells = `grid-column:span ${size.w};grid-row:span ${size.h}`;
  if (sold(offer)) return `<span style="${cells}" aria-hidden="true"></span>`;

  const mystery = tag === 'GAMBLE';
  const visible = gear && !mystery;
  const tint = visible ? `--item-bg:${itemBackground(gear)};--rare:${itemColor(gear)}` : '';
  const count = visible ? itemEffects(gear).length : 0;
  const badge = visible ? count : mystery ? '?' : badges[tag];
  const rarity = visible ? `data-rarity="${Rarity.of(gear)}"` : '';
  const effects = count ? `, ${count} effect${count === 1 ? '' : 's'}` : '';
  const label = nameFor(offer).replaceAll('&','&amp;').replaceAll('"','&quot;') + effects;
  return `<button class="item stock-item${mystery?' mystery':''}${price>balance?' poor':''}${size.h===1?' tiny':''}"
    style="${cells};${tint}" data-where="shop" data-offer="${index}" ${rarity} data-act="buy:${shop}:${index}"
    aria-label="${label}, ${fmt(price)} Bytes">
    ${itemImg(gear || offer.icon)}${visible ? socketPips(gear) : ''}${badge ? `<small>${badge}</small>` : ''}
    <em>${price}</em></button>`;
}

export function shopPanel(npc, offers, level, balance) {
  const shop = npc.shop;
  const limited = offers.some(o=>o.tag === 'GEAR' || o.tag === 'GAMBLE');
  const left = offers.filter(o=>!sold(o)).length;
  const heading = limited ? `Level ${level} stock` : shop === 'oracle' ? 'Chips & identification' : 'Supplies';
  const info = shop === 'ktrap' ? 'Buys all equipment. Balance includes carried Bytes.' :
    limited ? 'Fresh stock after each dive.' : shop === 'oracle' ? 'Drag a chip onto gear to install it.' : 'Potions, tonics and Town Scrolls.';
  const grid = offers.map(o=>offerTile(o,balance)).join('');
  const cols = CONFIG.BAG_COLS;
  return `<div class="shop-intro"><img src="${npc.portrait}" alt="">
    <div><b>${heading}</b><span>${info}</span></div></div>
    <div class="stock-caption"><span>${left ? 'Available · '+left : 'Sold out'}</span><span>Prices in Bytes</span></div>
    <div class="bag stock-grid" style="width:${CELL*cols}px;grid-template-columns:repeat(${cols},${CELL}px);grid-auto-rows:${CELL}px">${grid}</div>
    <div class="foot"><span class="gold">${fmt(balance)} Bytes</span><span>${left ? 'Click to buy' : shop === 'ktrap' ? 'Still buying gear' : 'Return after a dive'}</span></div>
    ${shop === 'fence' ? '<p class="story">Buy a gray item to reveal its rarity, buffs and penalties. The price includes identification.</p>' : limited ? effectGuide() : ''}`;
}

function effectGuide() {
  const bands = CONFIG.EFFECT_BANDS.map((band,i,bands)=>{
    const next = bands[i+1];
    const range = next ? `${band.min}–${next.min-1}` : `${band.min}+`;
    return `<div><i style="background:${band.color}"></i>${range}</div>`;
  });
  return `<div class="effect-guide"><h3>Effects per item</h3>
    <div>${bands.join('')}</div>
    <p class="story">The corner number counts buffs and penalties. Hover to compare with your gear before buying.</p></div>`;
}

export function offerTip(offer, ui) {
  const {gear, tag, price} = offer;
  if (tag === 'GEAR' || tag === 'CHIP') return ui.itemTip(gear,'shop',price);
  const desc = tag === 'GAMBLE'
    ? 'Rarity, buffs and penalties are hidden until purchase. No identification fee.'
    : offer.desc;
  const size = gear ? Bag.size(gear) : null;
  const space = size ? `<small>Pack space · ${size.w} × ${size.h}</small>` : '';
  const short = price > Meta.data.gold;
  return `<h4>${nameFor(offer)}</h4>${space}<p>${desc}</p>
    <footer><span class="${short?'bad':''}">${short?'Not enough Bytes':'Click to buy'}</span><span>${fmt(price)} Bytes</span></footer>`;
}
