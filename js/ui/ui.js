// Fate-style interface: ornate bottom bar, pet frame, target banner, side
// windows (character left, pack right), vendors, title and character creation.
import { ICONS } from './art.js';
import { Minimap } from './minimap.js';
import { Inventory, itemImg } from './inventory.js';
import { itemIcon, heroPortrait, petPortrait, itemColor } from '../render/icons.js';
import { hasModel } from '../render/models.js';
import { SKINS, HAIR_COLORS, OUTFITS, HAIR_STYLES, HAIR_NAMES } from '../render/hero.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const STAT_INFO = {
  str: ['Strength', 'Melee damage and heavy weapons'],
  dex: ['Dexterity', 'Accuracy, dodge, speed and guns'],
  vit: ['Vitality', 'Integrity and armour'],
  mag: ['Prana', 'Prana pool, Prana Burst and arc weapons'],
  lck: ['Luck', 'Critical strikes'],
};

export class UI {
  constructor(game, root, canvas) {
    this.game = game;
    this.root = root;
    this.canvas = canvas;
    this.left = null;
    this.right = false;
    this.center = null;
    this.arg = null;
    this.mapOpen = false;
    this.toasts = [];
    this.cache = new Map();
    this.portraitKey = '';
    this.previews = new Map();
    this.mapTimer = 0;
    this.deathTimer = 0;
    this._build();
    this._events();
    this.inv = new Inventory(this);
    this.minimap = new Minimap(this.el('minimap'), this.el('bigmap'));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  el(id) { return this.root.querySelector('#' + id); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.scale = Math.max(0.5, Math.min(1.8, Math.min(w / 1180, h / 730)));
    this.root.style.width = w / this.scale + 'px';
    this.root.style.height = h / this.scale + 'px';
    this.root.style.transform = `scale(${this.scale})`;
  }

  _build() {
    const btn = (act, icon, tip, id = '') => `<button class="slab" ${id ? `id="${id}"` : ''} data-act="${act}" data-tip="${tip}">${ICONS[icon]}</button>`;
    const bar = (id, kind) => `<div class="gauge ${kind}" id="${id}"><i></i><span></span></div>`;
    this.root.innerHTML = `
      <div id="hud" hidden>
        <div id="petframe" class="frame">
          <button class="portrait" data-act="toggle:pet" data-tip="Companion"><img id="petimg" alt=""></button>
          <div class="petside">
            <button class="mini" data-act="toggle:character" data-tip="Character (C)"><img id="faceimg" alt=""></button>
            <button class="mini" data-act="toggle:inventory" data-tip="Pack (I)">${ICONS.inventory}</button>
          </div>
          ${bar('pethp', 'life')}
          <div id="petstate"></div>
        </div>

        <div id="place"><b id="placename"></b><span id="placesub"></span></div>
        <div id="mapframe" class="frame"><canvas id="minimap" width="172" height="124"></canvas></div>

        <div id="target" hidden>
          <div class="tlevel"></div>
          <div class="tbar"><i></i><span></span></div>
          <div class="ttraits"></div>
        </div>
        <div id="announce"><b></b><span></span></div>
        <div id="toasts"></div>

        <div id="bar">
          <div class="plank">
            <div class="group">${btn('toggle:character', 'character', 'Character (C)')}${btn('toggle:inventory', 'inventory', 'Pack and equipment (I)')}${btn('toggle:journal', 'journal', 'Journal (J)')}${btn('toggle:pet', 'pet', 'Companion')}</div>
            <div class="middle">
              <div class="zoom"><button data-act="zoom:-1" data-tip="Zoom in">${ICONS.zoomIn}</button><button data-act="zoom:1" data-tip="Zoom out">${ICONS.zoomOut}</button></div>
              ${bar('xp', 'xp')}
              <div id="lvl"></div>
            </div>
            <div class="group">${btn('toggle:map', 'map', 'Map (M)')}${btn('slot:3', 'portal', 'Town portal (T)')}${btn('toggle:help', 'help', 'Help (H)')}${btn('toggle:menu', 'menu', 'Menu (Esc)')}</div>
          </div>
          <div class="under">
            ${bar('hp', 'life')}
            <div id="hotbar">
              ${[1, 2, 3, 4, 5, 6].map((n) => `<button class="hot" data-act="slot:${n}" id="hot${n}"><em>${n}</em><img alt="" hidden><b></b></button>`).join('')}
            </div>
            ${bar('mana', 'prana')}
          </div>
        </div>

        <button id="cross" data-act="cross"><span class="box">${ICONS.cross}</span><span id="crosstext">View Help</span></button>
        <div id="spell" class="frame" data-tip="Prana Burst: right-click or X">${ICONS.burst}<i></i><em>RMB</em></div>
        <div id="purse">${ICONS.purse}<b id="gold"></b><span id="carried"></span></div>
      </div>
      <canvas id="bigmap" width="760" height="520" hidden></canvas>

      <div id="title" hidden></div>
      <div id="create" hidden></div>
      <div id="winleft" class="window side left" hidden></div>
      <div id="winright" class="window side right" hidden></div>
      <div id="wincenter" hidden></div>
      <div id="held" hidden></div>
      <div id="tooltip" hidden></div>
    `;
    const icons = { 1: 'potion', 2: 'vial', 3: 'scroll' };
    for (const [n, icon] of Object.entries(icons)) {
      const img = this.el('hot' + n).querySelector('img');
      img.src = itemIcon(icon);
      img.className = 'pix';
      img.hidden = false;
    }
    this.el('hot1').dataset.tip = 'Health Potion (1 or Q)';
    this.el('hot2').dataset.tip = 'Prana Vial (2)';
    this.el('hot3').dataset.tip = 'Town Scroll (3 or T)';
  }

  _events() {
    const r = this.root;
    // keep keyboard focus on the game after clicking a button
    r.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
    r.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act]');
      if (t) this.act(t.dataset.act, t, e);
    });
    r.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.inv.context(e);
    });
    r.addEventListener('pointermove', (e) => this.moveTip(e));
    r.addEventListener('pointerleave', () => this.hideTip());
    r.addEventListener('input', (e) => {
      if (e.target.id === 'heroname') this.createName = e.target.value;
      if (e.target.id === 'petname') this.petName = e.target.value;
    });
  }

  blocking() { return !!(this.left || this.right || this.center); }

  // ── State changes ─────────────────────────────────────────────────────────

  onState() {
    const s = this.game.state;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.closeAll();
    this.mapOpen = false;
    this.el('bigmap').hidden = true;
    this.el('bigmap').classList.toggle('pub', s === 'town');
    this.el('hud').hidden = !(s === 'town' || s === 'run' || s === 'death');
    this.el('title').hidden = s !== 'title';
    this.el('create').hidden = s !== 'create';
    this.el('target').hidden = true;
    this.el('toasts').innerHTML = '';
    this.cache.clear();
    this.portraitKey = '';
    this.deathTimer = s === 'death' ? 1.5 : 0;
    if (s === 'title') this.renderTitle();
    if (s === 'create') {
      this.createName = 'Citizen';
      this.petName = '';
      this.renderCreate();
    }
  }

  closeAll() {
    this.inv.release();
    this.left = null;
    this.right = false;
    this.center = null;
    this.hideTip();
    this.refresh();
  }

  open(name, arg) {
    this.hideTip();
    if (name === 'inventory') this.right = true;
    else if (['character', 'journal', 'pet', 'stash', 'vendor'].includes(name)) {
      this.left = name;
      this.center = null;
      if (name === 'stash' || name === 'vendor') this.right = true;
    } else this.center = name;
    this.arg = arg !== undefined ? arg : this.arg;
    AudioFX.ui();
    this.refresh();
  }

  openDialog(npc) { this.open('dialog', npc); }

  toggle(name) {
    if (name === 'map') {
      this.mapOpen = !this.mapOpen;
      this.el('bigmap').hidden = !this.mapOpen;
      this.mapTimer = 0;
      return;
    }
    if (this.game.state === 'death') return;
    this.inv.release();
    const isOpen = name === 'inventory' ? this.right : this.left === name || this.center === name;
    if (!isOpen) {
      if (this.center) this.center = null;
      return this.open(name);
    }
    if (name === 'inventory') {
      this.right = false;
      if (this.left === 'vendor' || this.left === 'stash') this.left = null;
    } else if (this.left === name) {
      if (name === 'vendor' || name === 'stash') this.right = false;
      this.left = null;
    } else this.center = null;
    this.hideTip();
    this.refresh();
  }

  handleKeys() {
    const g = this.game;
    const s = g.state;
    const key = (k) => Input.consume(k);
    const back = key('back'), confirm = key('confirm');
    if (s === 'title' || s === 'create') {
      if (back) {
        if (this.center) this.closeAll();
        else if (s === 'create') g.cancelCreate();
      }
      Input.clearEdges();
      return;
    }
    if (s === 'death') {
      if (confirm && this.center === 'death') g.goTown(false);
      Input.clearEdges();
      return;
    }
    if (this.inv.held) {
      // a click on the world drops the held item; Esc or right-click puts it back
      if (back || key('rightClick')) {
        this.inv.release();
        this.refresh();
        Input.clearEdges();
        return;
      }
      if (key('click')) {
        this.inv.put({ clientX: Input.mouse.x, clientY: Input.mouse.y });
        Input.clearEdges();
        return;
      }
    }
    if (back) {
      if (this.blocking()) this.closeAll();
      else if (this.mapOpen) this.toggle('map');
      else this.open('menu');
    }
    for (const name of ['inventory', 'character', 'journal', 'map', 'help']) if (key(name)) this.toggle(name);
    const use = key('use');
    if (this.center === 'dialog' && (use || confirm)) this.act('trade');
    else if (use && !this.blocking()) g.interactNearest();
    if (key('potion')) { g.useSlot(1); this.refresh(); }
    for (let n = 1; n <= 6; n++) if (key('slot' + n)) { g.useSlot(n); this.refresh(); }
    if (key('recall') && !this.blocking()) g.tryRecall();
    if (key('debug')) FLAGS.DEBUG = !FLAGS.DEBUG;
  }

  // ── Clicks ────────────────────────────────────────────────────────────────

  act(action) {
    const g = this.game;
    const [verb, a, b] = action.split(':');
    switch (verb) {
      case 'toggle': this.toggle(a); return;
      case 'close': this.closeAll(); return;
      case 'closeleft': this.toggle(this.left); return;
      case 'closeright': this.toggle('inventory'); return;
      case 'zoom': g.view.zoom = Math.max(0.68, Math.min(1.4, g.view.zoom + Number(a) * 0.12)); return;
      case 'slot': g.useSlot(Number(a)); break;
      case 'cross': this.toggle(g.player && g.player.unspent > 0 ? 'character' : 'help'); return;
      case 'page': this.inv.page = Number(a); break;
      case 'buy': g.buy(Town.catalogs[a][Number(b)]); break;
      case 'stat': g.spendStat(a); break;
      case 'trade': {
        const npc = this.arg;
        this.center = null;
        this.open('vendor', npc);
        return;
      }
      case 'continue': g.continueGame(); return;
      case 'newgame': g.openCreate(); return;
      case 'back': g.cancelCreate(); return;
      case 'cycle': this.cycle(a, Number(b)); return;
      case 'turn': g.turntable += Number(a) * 0.8; return;
      case 'begin':
        if (Meta.hasCharacter()) this.open('replace');
        else g.finishCreate((this.createName || '').trim(), (this.petName || '').trim());
        return;
      case 'replace': g.finishCreate((this.createName || '').trim(), (this.petName || '').trim()); return;
      case 'sound':
        AudioFX.enabled = !AudioFX.enabled;
        if (g.state === 'title') this.renderTitle();
        break;
      case 'quit':
        if (g.state === 'run') this.open('confirmquit');
        else g.toTitle();
        return;
      case 'quitnow': g.toTitle(); return;
      case 'wake': g.goTown(false); return;
      default: return;
    }
    this.hideTip();
    this.refresh();
  }

  findItem(uid) {
    const p = this.game.player;
    const lists = [p.inventory, Meta.data.stash, Object.values(p.equipment)];
    for (const list of lists) for (const it of list) if (it && it.uid === uid) return it;
    for (const it of this.previews.values()) if (it.uid === uid) return it;
    return null;
  }

  preview(base) {
    if (!this.previews.has(base)) this.previews.set(base, makeItem(base));
    return this.previews.get(base);
  }

  // ── Windows ───────────────────────────────────────────────────────────────

  refresh() {
    const left = this.el('winleft'), right = this.el('winright'), center = this.el('wincenter');
    if (!left) return;
    left.hidden = !this.left;
    right.hidden = !this.right;
    center.hidden = !this.center;
    if (this.left) left.innerHTML = this.left === 'stash' ? this.inv.stashWindow() : this['w_' + this.left]();
    if (this.right) right.innerHTML = this.inv.packWindow();
    if (this.center) {
      center.className = this.center === 'dialog' ? 'low' : 'dim';
      center.innerHTML = this['w_' + this.center]();
    }
    this.inv.follow();
  }

  frame(title, body, close = 'close', cls = '') {
    return `<div class="panel ${cls}"><header><span>${esc(title)}</span>${close ? `<button class="x" data-act="${close}">✕</button>` : ''}</header><div class="body">${body}</div></div>`;
  }

  w_character() {
    const p = this.game.player;
    p.recompute();
    const stats = Object.entries(STAT_INFO).map(([key, [name, desc]]) => {
      const total = p['total' + key[0].toUpperCase() + key.slice(1)];
      const bonus = total - p[key];
      return `<li><div><b>${name}</b><small>${desc}</small></div><span>${total}${bonus ? `<em>+${bonus}</em>` : ''}</span>${p.unspent > 0 ? `<button class="plus" data-act="stat:${key}">+</button>` : ''}</li>`;
    }).join('');
    const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    return this.frame(p.name, `
      <div class="who"><img src="${heroPortrait(p)}" alt=""><div><b>Level ${p.level} Citizen</b><span>Experience ${p.xp} / ${p.xpNext}</span><div class="gauge xp"><i style="width:${(100 * p.xp) / p.xpNext}%"></i></div></div></div>
      ${p.unspent > 0 ? `<p class="points">${p.unspent} stat point${p.unspent > 1 ? 's' : ''} to spend</p>` : ''}
      <ul class="stats">${stats}</ul>
      <dl>${row('Integrity', Math.ceil(p.hp) + ' / ' + p.maxHp)}${row('Prana', Math.floor(p.mana) + ' / ' + p.maxMana)}${row('Damage', p.wpn.power)}${row('Attacks / sec', p.wpn.speed.toFixed(2))}${row('Accuracy', Math.round(p.wpn.accuracy) + '%')}${row('Armour', p.armor)}${row('Critical', p.critChance.toFixed(1) + '%')}${row('Dodge', p.dodge.toFixed(1) + '%')}</dl>`, 'closeleft');
  }

  w_pet() {
    const pet = this.game.pet;
    return this.frame(pet.name, `
      <div class="who"><img src="${petPortrait(pet.type)}" alt=""><div><b>${PET_TYPES[pet.type].name}</b><span>Level ${pet.level}</span></div></div>
      <dl><dt>Integrity</dt><dd>${Math.ceil(pet.hp)} / ${pet.maxHp}</dd><dt>Bite</dt><dd>${pet.damage}</dd><dt>Mood</dt><dd>${pet.fleeing ? 'Fleeing' : pet.fighting ? 'Fighting' : 'Loyal'}</dd></dl>
      <p class="story">${esc(pet.name)} follows you into the Rift and attacks whatever gets close. When badly hurt it flees to recover, then returns. It grows as you level up.</p>`, 'closeleft');
  }

  w_journal() {
    const d = Meta.data;
    return this.frame('Journal', `
      <h3>The Gatekeeper</h3>
      <p class="story">A rift has opened beneath the Citadel's edge. Something called <b>Gatekeeper Null</b> waits on level ${CONFIG.QUEST_BOSS_DEPTH}. Find it and put it down.</p>
      <p class="quest ${d.questBossSlain ? 'done' : ''}">${d.questBossSlain ? '✔ Gatekeeper Null has fallen. The Rift goes on.' : '◇ Defeat Gatekeeper Null'}</p>
      <dl><dt>Deepest level</dt><dd>${d.deepest}</dd><dt>Dives</dt><dd>${d.dives}</dd><dt>Monsters slain</dt><dd>${d.kills + (this.game.state === 'run' ? this.game.run.kills : 0)}</dd></dl>
      <h3>Neo Tokyo</h3>
      <p class="story">While bodies slept in cryopods beneath shuttered speakeasies, minds were uploaded into a city of pure code. The UAEC would see it destroyed, and now something in the Rift is eating at it from below.</p>`, 'closeleft');
  }

  w_vendor() {
    const npc = this.arg;
    const info = Town.vendorInfo[npc.shop];
    const rows = Town.catalogs[npc.shop].map((entry, i) => {
      const gear = entry.tag === 'GEAR' ? this.preview(entry.base) : null;
      const name = gear ? gear.name : entry.name;
      const desc = gear ? describe(gear) : entry.desc;
      const poor = Meta.data.gold < entry.price;
      return `<button class="ware ${gear && gear.slot === 'weapon' ? 'arm' : ''}" data-act="buy:${npc.shop}:${i}" ${gear ? `data-uid="${gear.uid}" data-where="shop"` : ''}>
        ${itemImg(gear || entry.icon)}<span><b>${esc(name)}</b><small>${esc(desc)}</small></span><em class="${poor ? 'poor' : ''}">${entry.price} B</em></button>`;
    }).join('');
    return this.frame(info.title, `<div class="wares">${rows}</div><div class="foot"><span class="gold">${Meta.data.gold} Bytes</span><span>Click to buy</span></div>`, 'closeleft');
  }

  w_dialog() {
    const n = this.arg;
    return `<div class="panel talk"><img class="face" src="assets/portraits/${n.id}.png" alt=""><div class="words">
      <h3>${esc(n.name)} <small>${esc(n.title)}</small></h3>${n.lines.map((l) => `<p>“${esc(l)}”</p>`).join('')}
      <div class="choices"><button class="plate" data-act="trade">Trade</button><button class="plate" data-act="close">Farewell</button></div></div></div>`;
  }

  w_help() {
    const rows = [
      ['Left-click', 'Walk, attack, talk, pick up'], ['Hold left', 'Move and attack in the Rift'], ['Shift + hold left', 'Attack in place toward the cursor'],
      ['Right-click / X', 'Prana Burst'], ['Pack: click / drag', 'Move items around'], ['Pack: right-click', 'Wear, sell or store'], ['W A S D', 'Walk'], ['Space / Z', 'Hold to attack repeatedly'], ['1 or Q', 'Health potion'], ['2', 'Prana vial'],
      ['3 or T', 'Town portal scroll'], ['E', 'Talk / use'], ['I  C  J', 'Pack, character, journal'], ['M', 'Map'], ['Mouse wheel', 'Zoom'], ['Esc', 'Close / menu'],
    ];
    return this.frame('How to Play', `<dl class="keys">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      <p class="story">Walk into a stairwell to descend. Dying loses everything in your pack, but you keep your levels, worn gear, stash and Bytes.</p>`, 'close', 'mid');
  }

  w_menu() {
    return this.frame('Paused', `<div class="menu">
      <button class="plate" data-act="close">Return to Game</button>
      <button class="plate" data-act="toggle:help">How to Play</button>
      <button class="plate" data-act="sound">Sound: ${AudioFX.enabled ? 'On' : 'Off'}</button>
      <button class="plate" data-act="quit">Quit to Title</button></div>`, 'close', 'small');
  }

  w_confirmquit() {
    return this.frame('Leave the Rift?', `<p class="story">This dive is not saved. Everything since you left Angie's, including loot and experience, will be lost.</p>
      <div class="menu"><button class="plate" data-act="close">Keep Playing</button><button class="plate" data-act="quitnow">Quit Anyway</button></div>`, 'close', 'small');
  }

  w_replace() {
    const c = Meta.data.character;
    return this.frame('Replace your hero?', `<p class="story">Starting over replaces <b>${esc(c.name || 'Citizen')}</b> (level ${c.level}), along with the stash and Bytes.</p>
      <div class="menu"><button class="plate" data-act="close">Keep My Hero</button><button class="plate" data-act="replace">Start Over</button></div>`, 'close', 'small');
  }

  w_death() {
    const run = this.game.run;
    return this.frame('Signal Lost', `<p class="story">You fell on level ${run.depth} after destroying ${run.kills} corrupted thing${run.kills === 1 ? '' : 's'}.</p>
      <p class="story">Your pack is gone. Your levels, worn gear, stash and Bytes remain.</p>
      <div class="menu"><button class="plate" data-act="wake">Wake at Angie's</button></div>`, null, 'small death');
  }

  // ── Title and character creation ──────────────────────────────────────────

  renderTitle() {
    const c = Meta.hasCharacter() ? Meta.data.character : null;
    this.el('title').innerHTML = `
      <div class="logo"><div class="gem"></div><h1>NEOTOKYO</h1><h2>Depth Protocol</h2></div>
      <nav>
        ${c ? `<button class="plate big" data-act="continue">Continue Game<small>${esc(c.name || 'Citizen')}, level ${c.level}</small></button>` : ''}
        <button class="plate big" data-act="newgame">New Game</button>
        <button class="plate big" data-act="toggle:help">How to Play</button>
        <button class="plate big" data-act="sound">Sound: ${AudioFX.enabled ? 'On' : 'Off'}</button>
      </nav>`;
  }

  renderCreate() {
    const a = this.game.preview.appearance;
    const row = (key, label, value) => `<div class="option"><label>${label}</label><button class="arrow" data-act="cycle:${key}:-1">◀</button><span>${value}</span><button class="arrow" data-act="cycle:${key}:1">▶</button></div>`;
    const swatch = (c) => `<i class="swatch" style="background:${c}"></i>`;
    this.el('create').innerHTML = `
      <div class="panel creator"><header><span>New Citizen</span></header><div class="body">
        <div class="field"><label for="heroname">Name</label><input id="heroname" maxlength="16" value="${esc(this.createName)}" spellcheck="false" autocomplete="off"></div>
        ${row('skin', 'Skin', swatch(SKINS[a.skin]))}
        ${row('hair', 'Hair', HAIR_NAMES[a.hair])}
        ${row('hairColor', 'Hair colour', swatch(HAIR_COLORS[a.hairColor]))}
        ${row('outfit', 'Clothes', swatch(OUTFITS[a.outfit]))}
        ${row('pet', 'Companion', PET_TYPES[a.pet].name)}
        <div class="field"><label for="petname">Pet name</label><input id="petname" maxlength="14" value="${esc(this.petName)}" placeholder="${PET_TYPES[a.pet].defaultName}" spellcheck="false" autocomplete="off"></div>
        <div class="menu"><button class="plate" data-act="begin">Enter the City</button><button class="plate" data-act="back">Back</button></div>
      </div></div>
      <div class="turner"><button class="arrow" data-act="turn:-1" data-tip="Turn">⟲</button><button class="arrow" data-act="turn:1" data-tip="Turn">⟳</button></div>`;
  }

  cycle(key, step) {
    const a = this.game.preview.appearance;
    if (key === 'pet') {
      const types = Object.keys(PET_TYPES);
      a.pet = types[(types.indexOf(a.pet) + step + types.length) % types.length];
    } else {
      const n = { skin: SKINS.length, hair: HAIR_STYLES.length, hairColor: HAIR_COLORS.length, outfit: OUTFITS.length }[key];
      a[key] = (a[key] + step + n) % n;
    }
    AudioFX.ui();
    this.renderCreate();
  }

  // ── Tooltips ──────────────────────────────────────────────────────────────

  moveTip(e) {
    if (this.inv.held) return this.hideTip();
    const t = e.target.closest ? e.target.closest('[data-uid],[data-tip]') : null;
    const tip = this.el('tooltip');
    if (!t) return this.hideTip();
    const item = t.dataset.uid ? this.findItem(t.dataset.uid) : null;
    const html = item ? this.itemTip(item, t.dataset.where || '') : t.dataset.tip ? `<p>${esc(t.dataset.tip)}</p>` : '';
    if (!html) return this.hideTip();
    if (tip._html !== html) {
      tip.innerHTML = html;
      tip._html = html;
    }
    tip.hidden = false;
    const w = window.innerWidth / this.scale, h = window.innerHeight / this.scale;
    const x = e.clientX / this.scale, y = e.clientY / this.scale;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(4, x + 18 + tw > w ? x - tw - 14 : x + 18) + 'px';
    tip.style.top = Math.max(4, Math.min(h - th - 4, y - th / 2)) + 'px';
  }

  hideTip() {
    const tip = this.el('tooltip');
    if (tip) tip.hidden = true;
  }

  itemTip(item, where) {
    const p = this.game.player;
    const kind = item.slot === 'weapon' ? (item.identified ? (item.kind === 'ranged' ? 'Ranged weapon' : 'Melee weapon') : 'Weapon')
      : { armor: 'Top', pants: 'Pants', helm: 'Headgear', accessory: 'Charm' }[item.slot];
    const size = Bag.size(item);
    const lines = [`<h4 style="color:${itemColor(item)}">${esc(item.name)}</h4><small>${kind} · takes ${size.w} × ${size.h}</small>`];
    if (!item.identified) lines.push('<p class="bad">Unidentified. Nyx can read it.</p>');
    else {
      if (item.slot === 'weapon') lines.push(`<p>Damage <b>${item.power}</b></p><p>Attacks per second <b>${item.speed.toFixed(2)}</b></p><p>Time per attack <b>${attackInterval(item.speed).toFixed(2)} s</b></p><p>Accuracy <b>${item.accuracy}%</b></p>`);
      if (GUN_EFFECTS[item.art]?.tip) lines.push(`<p class="good">${esc(GUN_EFFECTS[item.art].tip)}</p>`);
      if (item.slot === 'pants' && item.starter) lines.push('<p>Matching pants from your original outfit. Its bonuses stay on the top.</p>');
      if (item.armor) lines.push(`<p>Armour <b>${item.armor}</b></p>`);
      if (item.hp) lines.push(`<p class="good">+${item.hp} Integrity</p>`);
      for (const k of Object.keys(STAT_INFO)) if (item[k]) lines.push(`<p class="good">+${item[k]} ${STAT_INFO[k][0]}</p>`);
      const have = p.statsForReq();
      for (const [k, v] of Object.entries(item.req || {})) if (v) lines.push(`<p class="${have[k] >= v ? '' : 'bad'}">Requires ${v} ${STAT_INFO[k][0]}</p>`);
      const worn = p.equipment[item.slot];
      if (worn && worn.uid !== item.uid) lines.push(`<p class="compare">Wearing: ${esc(describe(worn))}</p>`);
    }
    let note = '';
    if (where === 'bag') {
      if (this.left === 'stash') note = 'Right-click to stash';
      else if (this.left === 'vendor') note = this.arg.shop === 'oracle' && !item.identified ? `Right-click to identify (${CONFIG.IDENTIFY_COST} B)` : `Right-click to sell for ${Town.sellValue(item)} B`;
      else if (item.identified) note = p.canEquip(item) ? 'Right-click to wear' : 'Your stats are too low';
    } else if (where === 'worn') note = 'Right-click to take off';
    else if (where === 'stash') note = 'Right-click to take';
    lines.push(`<footer><span>${note}</span><span>${item.value} B</span></footer>`);
    return lines.join('');
  }

  // ── Per-frame HUD ─────────────────────────────────────────────────────────

  toast(msg) {
    const box = this.el('toasts');
    const n = document.createElement('div');
    n.textContent = msg;
    box.appendChild(n);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => n.remove(), 2800);
  }

  announce(title, sub) {
    const a = this.el('announce');
    a.querySelector('b').textContent = title;
    a.querySelector('span').textContent = sub;
    a.classList.remove('show');
    void a.offsetWidth;
    a.classList.add('show');
  }

  /** Touch the DOM only when a value actually changes. */
  set(key, value, apply) {
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    apply(value);
  }

  text(id, value) { this.set(id, value, (v) => (this.el(id).textContent = v)); }

  gauge(id, now, max, label) {
    const ratio = Math.max(0, Math.min(1, now / Math.max(1, max)));
    this.set(id + 'w', Math.round(ratio * 400), () => (this.el(id).firstElementChild.style.width = ratio * 100 + '%'));
    this.set(id + 't', label, (v) => (this.el(id).querySelector('span').textContent = v));
    return ratio;
  }

  update(dt) {
    const g = this.game;
    const cursor = g.hover ? (g.hover.type === 'enemy' ? 'attack' : g.hover.type === 'npc' ? 'talk' : 'use') : '';
    this.set('cursor', cursor, (v) => (this.canvas.dataset.cursor = v));
    if (g.state === 'death') {
      if (this.deathTimer > 0) {
        this.deathTimer -= dt;
        if (this.deathTimer <= 0) this.open('death');
      }
    }
    if (g.state !== 'town' && g.state !== 'run' && g.state !== 'death') return;
    const p = g.player, pet = g.pet;

    // The hem or trousers may finish loading while the pack is already open.
    // Change only the figure so dragging and the shop scroll position survive.
    if (this.right && this.dollKey !== g.view.heroKey) {
      this.dollKey = g.view.heroKey;
      const image = this.el('winright').querySelector('.figure');
      if (image) image.src = this.inv.figureFor(p);
    }
    const { helm, armor, pants } = p.equipment;
    const portraitKey = JSON.stringify([p.appearance, helm?.uid, armor?.uid, pants?.uid, hasModel(helm?.art), hasModel(armor?.art), hasModel(pants?.art)]);
    if (portraitKey !== this.portraitKey) {
      this.portraitKey = portraitKey;
      this.el('faceimg').src = heroPortrait(p);
      this.el('petimg').src = petPortrait(pet.type);
    }

    const hp = this.gauge('hp', p.hp, p.maxHp, `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.set('hpstate', hp > 0.55 ? 'fine' : hp > 0.28 ? 'hurt' : 'dire', (v) => (this.el('hp').dataset.state = v));
    this.gauge('mana', p.mana, p.maxMana, `${Math.floor(p.mana)} / ${p.maxMana}`);
    this.gauge('xp', p.xp, p.xpNext, `${p.xp} / ${p.xpNext}`);
    this.gauge('pethp', pet.hp, pet.maxHp, '');
    this.text('lvl', 'Level ' + p.level);
    this.text('petstate', pet.fleeing ? 'Fleeing' : pet.fighting ? 'Fighting' : pet.name);

    const counts = { 1: p.potions, 2: p.pranaVials, 3: p.recallScrolls };
    for (const [n, count] of Object.entries(counts)) {
      this.set('hot' + n, count, (v) => {
        const h = this.el('hot' + n);
        h.querySelector('b').textContent = v;
        h.classList.toggle('none', !v);
      });
    }

    const cool = Math.round((p.spellCd / CONFIG.SPELL_COOLDOWN) * 100);
    this.set('cool', cool, (v) => (this.el('spell').querySelector('i').style.height = Math.min(100, v) + '%'));
    this.set('nomana', p.mana < CONFIG.SPELL_COST, (v) => this.el('spell').classList.toggle('none', v));
    this.set('unspent', p.unspent > 0, (v) => {
      this.el('cross').classList.toggle('levelup', v);
      this.el('crosstext').textContent = v ? 'Level Up!' : 'View Help';
    });

    this.text('gold', Meta.data.gold + ' B');
    this.text('carried', g.state === 'run' && g.run.bytes ? '+' + g.run.bytes + ' carried' : '');
    if (g.state === 'town') {
      this.text('placename', "Angie's Pub");
      this.text('placesub', 'Citadel Edge');
    } else if (g.floor) {
      this.text('placename', 'Level ' + g.run.depth);
      this.text('placesub', g.floor.biome.name);
    }

    this.updateTarget();
    this.mapTimer -= dt;
    if (this.mapTimer <= 0) {
      this.mapTimer = 0.1;
      this.minimap.draw(g, this.mapOpen);
    }
  }

  updateTarget() {
    const g = this.game;
    let e = null;
    if (g.state === 'run') {
      if (g.hover && g.hover.type === 'enemy') e = g.hover.ref;
      else if (g.target) e = g.target;
      else e = g.enemies.find((x) => x.isBoss && Math.hypot(x.x - g.player.x, x.y - g.player.y) < 420) || null;
    }
    if (e && e.dead) e = null;
    const box = this.el('target');
    box.hidden = !e;
    if (!e) return;
    this.set('tid', e.id, () => {
      const traits = [];
      if (e.isBoss) traits.push('Guardian of the stairs');
      if (e.isElite) traits.push('Elite');
      if (e.canShoot) traits.push('Fires bolts');
      if (e.canPhase) traits.push('Phases out of reality');
      box.querySelector('.tlevel').textContent = 'level ' + (e.level || g.run.depth);
      box.querySelector('.tbar span').textContent = e.name;
      box.querySelector('.ttraits').textContent = traits.join(' · ');
    });
    const w = Math.round((e.hp / e.maxHp) * 300);
    this.set('thp', e.id + ':' + w, () => (box.querySelector('.tbar i').style.width = (100 * e.hp) / e.maxHp + '%'));
  }
}

/** One-line stat summary used in shop lists and comparisons. */
function describe(item) {
  if (!item.identified) return item.name;
  if (item.slot === 'pants' && item.starter) return item.name + ' · appearance only';
  const bits = [];
  if (item.slot === 'weapon') bits.push(`${item.power} dmg`, `${item.speed.toFixed(2)}/s`, `${item.accuracy}% acc`);
  if (item.armor) bits.push(`${item.armor} armour`);
  if (item.hp) bits.push(`+${item.hp} hp`);
  for (const k of Object.keys(STAT_INFO)) if (item[k]) bits.push(`+${item[k]} ${k.toUpperCase()}`);
  const req = Object.entries(item.req || {}).filter(([, v]) => v).map(([k, v]) => `${v} ${k.toUpperCase()}`);
  return bits.join(' · ') + (req.length ? ` · needs ${req.join(', ')}` : '');
}
