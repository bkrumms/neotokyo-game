// The Fate-style pack: a grid where items take up real space, a paper doll and
// the stash. Click an item to pick it up and click again to put it down (or
// drag it). Right-click does the obvious thing: wear, sell, store, take off.
import { itemIcon, heroFigure, itemColor, itemBackground } from '../render/icons.js';
import { heroSpec } from '../render/hero.js';
import { socketPips } from './sockets.js';

export const CELL = 32;
const SLOTS = [['helm', 'Helm'], ['armor', 'Top'], ['pants', 'Pants'], ['weapon', 'Weapon'], ['accessory', 'Charm']];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function itemImg(desc) {
  const url = itemIcon(desc);
  return `<img class="${url.startsWith('data:') ? 'pix' : 'art'}" src="${url}" alt="" draggable="false">`;
}

export class Inventory {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.held = null; // the item on the cursor; it stays in its list until placed
    this.page = 0;
    this.pickedAt = null;
    this.mouse = { clientX: 0, clientY: 0 };
    this.figureKey = '';
    this.figure = '';
    ui.root.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointermove', (e) => {
      this.mouse = { clientX: e.clientX, clientY: e.clientY };
      if (this.held) this.follow();
    });
  }

  // ── Holding and placing ───────────────────────────────────────────────────

  down(e) {
    if (e.button !== 0) return;
    this.mouse = { clientX: e.clientX, clientY: e.clientY };
    if (this.held) return this.put(this.mouse);
    const node = e.target.closest('.item[data-uid]');
    if (!node || node.dataset.where === 'shop') return;
    const item = this.ui.findItem(node.dataset.uid);
    if (!item) return;
    if (this.ui.left === 'enchant') return this.selectEnchant(item);
    if (this.ui.left === 'sockets') {
      if (Chips.isChip(item)) this.game.installChip(this.ui.socketItem,item);
      else if (Chips.capacity(item)) this.ui.socketItem = item;
      else this.ui.toast('Identify the gear first');
      this.ui.hideTip();
      this.ui.refresh();
      return;
    }
    this.held = item;
    this.pickedAt = { ...this.mouse };
    this.ui.hideTip();
    AudioFX.ui();
    this.ui.refresh();
  }

  up(e) {
    const from = this.pickedAt;
    this.pickedAt = null;
    // a real drag drops on release; a plain click keeps the item on the cursor
    if (this.held && from && e.button === 0 && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 8) {
      this.put({ clientX: e.clientX, clientY: e.clientY });
    }
  }

  targetAt(point) {
    const el = document.elementFromPoint(point.clientX, point.clientY);
    if (!el) return { type: 'none' };
    const item = this.held;
    if (Chips.isChip(item)) {
      const tile = el.closest('.item[data-uid]');
      const host = tile && this.ui.findItem(tile.dataset.uid);
      if (host && !Chips.isChip(host)) return {type:'socket', el:tile, host, ok:!Chips.blocker(host,item)};
    }
    const grid = el.closest('[data-grid]');
    if (grid) {
      const where = grid.dataset.grid;
      const stash = where === 'stash';
      const cols = stash ? CONFIG.STASH_COLS : CONFIG.BAG_COLS;
      const rows = stash ? CONFIG.STASH_ROWS : CONFIG.BAG_ROWS;
      const rect = grid.getBoundingClientRect();
      const cell = rect.width / cols;
      const { w, h } = Bag.size(item);
      const x = clamp(Math.round((point.clientX - rect.left) / cell - w / 2), 0, cols - w);
      const y = clamp(Math.round((point.clientY - rect.top) / cell - h / 2), 0, rows - h);
      const page = Number(grid.dataset.page);
      const list = stash ? Meta.data.stash : this.game.player.inventory;
      return { type: 'grid', grid, where, page, x, y, ok: Bag.blockers(list, item, x, y, page).length <= 1 };
    }
    const slot = el.closest('[data-slot]');
    if (slot) return { type: 'slot', el: slot, slot: slot.dataset.slot, ok: item.slot === slot.dataset.slot };
    if (this.ui.left === 'vendor' && el.closest('#winleft')) return { type: 'vendor' };
    if (el === this.ui.canvas) return { type: 'world' };
    return { type: 'none' };
  }

  put(point) {
    const item = this.held;
    const g = this.game;
    const target = this.targetAt(point);
    let next = null;
    if (target.type === 'socket') {
      if (g.installChip(target.host, item)) this.ui.socketItem = target.host;
    } else if (target.type === 'grid') {
      const result = g.placeAt(item, target.where, target.x, target.y, target.page);
      if (result === false) return;
      if (result !== true) next = result; // swapped: now holding what was underneath
    } else if (target.type === 'slot') {
      if (!target.ok) return this.ui.toast("That doesn't go there");
      if (g.whereIs(item) !== target.slot && !this.wear(item)) return;
    } else if (target.type === 'vendor') {
      if (this.ui.arg.shop === 'oracle' && !item.identified) g.identify(item);
      else g.sell(item);
    } else if (target.type === 'world') {
      if (g.state === 'run') g.drop(item);
    } else return;
    this.held = next;
    this.pickedAt = null;
    if (!next) g.settle();
    this.ui.refresh();
  }

  wear(item) {
    const g = this.game;
    if (Chips.isChip(item)) {
      this.ui.open('sockets');
      return false;
    }
    if (!item.identified) {
      this.ui.toast('Identify it first (see Seize)');
      return false;
    }
    if (g.whereIs(item) === 'stash' && !g.unstash(item)) return false;
    return !!g.equip(item);
  }

  /** Let go without moving anything. */
  release() {
    if (!this.held) return false;
    this.held = null;
    this.pickedAt = null;
    if (this.game.state === 'town' || this.game.state === 'run') this.game.settle();
    this.follow();
    return true;
  }

  /** Right-click. Returns true if it was handled. */
  selectEnchant(item) {
    this.ui.hideTip();
    this.ui.enchantItem = Chips.capacity(item) ? item : null;
    this.ui.enchantResult = null;
    if (!this.ui.enchantItem) this.ui.toast(Chips.isChip(item) ? 'Choose gear to enchant' : 'Ask Seize to identify this first');
    this.ui.refresh();
    return true;
  }

  context(e) {
    if (this.release()) {
      this.ui.refresh();
      return true;
    }
    const node = e.target.closest('.item[data-uid]');
    if (!node) return false;
    const item = this.ui.findItem(node.dataset.uid);
    const where = node.dataset.where;
    const g = this.game;
    if (!item || where === 'shop') return true;
    if (this.ui.left === 'enchant') return this.selectEnchant(item);
    const reading = this.ui.left === 'vendor' && this.ui.arg.shop === 'oracle' && !item.identified;
    if (where === 'worn') g.unequip(item.slot);
    else if (where === 'stash') g.unstash(item);
    else if (reading) g.identify(item);
    else if (this.ui.left === 'vendor') g.sell(item);
    else if (this.ui.left === 'stash') g.stash(item, this.page);
    else if (e.shiftKey && g.state === 'run') g.drop(item);
    else this.wear(item);
    this.ui.hideTip();
    this.ui.refresh();
    if (reading) this.ui.moveTip(e);
    return true;
  }

  /** Move the picture on the cursor and light up where it would land. */
  follow() {
    const ghost = this.ui.el('held');
    if (this.ui.left !== 'sockets' && this.ui.left !== 'enchant') {
      for (const tile of this.ui.root.querySelectorAll('.chip-target')) tile.classList.remove('chip-target','bad');
    }
    for (const aim of this.ui.root.querySelectorAll('.aim')) aim.hidden = true;
    for (const slot of this.ui.root.querySelectorAll('.slot')) slot.classList.remove('ok', 'bad');
    ghost.hidden = !this.held;
    if (!this.held) return;
    const s = Bag.size(this.held);
    const unknown = !this.held.identified;
    if (ghost.dataset.uid !== this.held.uid || ghost.classList.contains('unknown') !== unknown) {
      ghost.dataset.uid = this.held.uid;
      ghost.style.setProperty('--item-bg', itemBackground(this.held));
      ghost.innerHTML = itemImg(this.held);
      ghost.classList.toggle('unknown', unknown);
    }
    const k = this.ui.scale;
    ghost.style.width = s.w * CELL + 'px';
    ghost.style.height = s.h * CELL + 'px';
    ghost.style.left = this.mouse.clientX / k - (s.w * CELL) / 2 + 'px';
    ghost.style.top = this.mouse.clientY / k - (s.h * CELL) / 2 + 'px';
    const t = this.targetAt(this.mouse);
    if (t.type === 'grid') {
      const aim = t.grid.querySelector('.aim');
      aim.hidden = false;
      aim.className = 'aim ' + (t.ok ? 'ok' : 'bad');
      Object.assign(aim.style, { left: t.x * CELL + 'px', top: t.y * CELL + 'px', width: s.w * CELL + 'px', height: s.h * CELL + 'px' });
    } else if (t.type === 'slot') t.el.classList.add(t.ok ? 'ok' : 'bad');
    else if (t.type === 'socket') {
      t.el.classList.add('chip-target');
      if (!t.ok) t.el.classList.add('bad');
    }
  }

  // ── Windows ───────────────────────────────────────────────────────────────

  tile(item, where, style = '') {
    const p = this.game.player;
    const cant = item.identified && !Chips.isChip(item) && !p.canEquip(item);
    const selected = this.ui.left === 'sockets' && this.ui.socketItem === item
      || this.ui.left === 'enchant' && this.ui.enchantItem === item;
    const cls = [cant ? 'cant' : '', item.identified ? '' : 'unknown', this.held === item ? 'lifted' : '', selected ? 'chip-target' : ''].join(' ');
    return `<button class="item ${cls}" style="--rare:${itemColor(item)};--item-bg:${itemBackground(item)};${style}" data-rarity="${Rarity.of(item)}" data-where="${where}" data-uid="${item.uid}">${itemImg(item)}${socketPips(item)}</button>`;
  }

  grid(where, list, cols, rows, page) {
    const items = list.filter((it) => Bag.placed(it) && (it.page || 0) === page).map((it) => {
      const s = Bag.size(it);
      return this.tile(it, where, `left:${it.gx * CELL}px;top:${it.gy * CELL}px;width:${s.w * CELL}px;height:${s.h * CELL}px`);
    });
    return `<div class="bag" data-grid="${where}" data-page="${page}" style="width:${cols * CELL}px;height:${rows * CELL}px">${items.join('')}<i class="aim" hidden></i></div>`;
  }

  figureFor(p) {
    const key = JSON.stringify(heroSpec(p));
    if (key !== this.figureKey) {
      this.figureKey = key;
      this.figure = heroFigure(p);
    }
    return this.figure;
  }

  packWindow() {
    const g = this.game, p = g.player, ui = this.ui;
    const worn = SLOTS.map(([slot, label]) => `<div class="slot slot-${slot}" data-slot="${slot}">${p.equipment[slot] ? this.tile(p.equipment[slot], 'worn') : `<small>${label}</small>`}</div>`).join('');
    const hint = ui.left === 'sockets' ? 'Click gear to select it. Click a chip to install it.'
      : ui.left === 'enchant' ? 'Click identified gear to see the fee.'
      : ui.left === 'vendor' ? Town.vendorInfo[ui.arg.shop].hint
      : ui.left === 'stash' ? 'Right-click or drag to move between pack and stash.'
        : g.state === 'run' ? 'Right-click to wear. Drag outside to drop.' : 'Click to pick up. Right-click to wear.';
    return ui.frame('Pack & Equipment', `
      <div class="doll"><img class="figure" src="${this.figureFor(p)}" alt="" draggable="false">${worn}</div>
      ${this.grid('bag', p.inventory, CONFIG.BAG_COLS, CONFIG.BAG_ROWS, 0)}
      <div class="pack-links">
        <button class="circuit-link" data-act="toggle:bonuses" data-tip="Item backgrounds count buffs and penalties. Green 1–3 · Blue 4–6 · Purple 7–9 · Yellow 10+">Gear bonuses <b>G</b></button>
        <button class="circuit-link" data-act="toggle:sockets" data-tip="Install and eject chips. You can also drag a chip onto identified gear.">Chip sockets <b>▣</b></button>
      </div>
      <div class="foot"><span class="gold">${g.availableBytes.toLocaleString('en-US')} Bytes</span><span>Space ${Bag.used(p.inventory)} / ${CONFIG.BAG_COLS * CONFIG.BAG_ROWS}</span></div>
      <p class="hint">${hint}</p>`, 'closeright');
  }

  stashWindow() {
    const stash = Meta.data.stash;
    const tabs = Array.from({ length: CONFIG.STASH_PAGES }, (_, i) => `<button class="tab ${i === this.page ? 'on' : ''}" data-act="page:${i}">${['I', 'II', 'III', 'IV', 'V'][i]}</button>`).join('');
    const waiting = stash.filter((it) => it.page < 0 && it !== this.held);
    return this.ui.frame('Stash', `
      <div class="tabs">${tabs}</div>
      ${this.grid('stash', stash, CONFIG.STASH_COLS, CONFIG.STASH_ROWS, this.page)}
      ${waiting.length ? `<p class="hint">${waiting.length} waiting for room:</p><div class="waiting">${waiting.slice(0, 16).map((it) => this.tile(it, 'stash')).join('')}</div>` : ''}
      <button class="circuit-link" data-act="terminal:menu">Back to terminal <b>Firestorm</b></button>
      <p class="hint">The stash survives death.</p>`, 'closeleft');
  }
}
