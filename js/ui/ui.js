// Fate-style interface: ornate bottom bar, pet frame, target banner, side
// windows (character left, pack right), vendors, title and character creation.
import { ICONS } from './art.js';
import { Minimap } from './minimap.js';
import { GRID } from '../render/guestList.js';
import { acceptQuest, resolveQuest, kinds, objective as jobText, tally, done } from '../quests.js';
import { circuitPanel } from './circuitPanel.js';
import { bonusPanel } from './bonusPanel.js';
import { proficiencyPanel, weaponClasses } from './proficiencyPanel.js';
import { Inventory, itemImg } from './inventory.js';
import { gearComparison } from './gearCompare.js';
import { chipTip, socketPanel } from './sockets.js';
import { shopPanel, offerTip } from './vendor.js';
import { itemIcon, heroPortrait, petPortrait } from '../render/icons.js';
import { hasModel } from '../render/models.js';
import { SKINS, HAIR_COLORS, OUTFITS, HAIR_STYLES, HAIR_NAMES } from '../render/hero.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const HELP_SEEN_KEY = CONFIG.SAVE_KEY + '_help_seen';
const STAT_INFO = {
  str: ['Strength', 'Melee damage and heavy weapons'],
  dex: ['Dexterity', 'Accuracy, dodge, speed and guns'],
  vit: ['Vitality', 'Integrity and armour'],
  mag: ['Prana', 'Prana pool, Prana Burst and arc weapons'],
  lck: ['Luck', 'Critical hits, loot and marked enemies'],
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
    this.offers = [];
    this.mapTimer = 0;
    this.deathTimer = 0;
    // A browser preference, independent of character saves and dive rollback.
    this.helpSeen = false;
    try { this.helpSeen = localStorage.getItem(HELP_SEEN_KEY) === '1'; } catch { /* Session only. */ }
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
        <button id="mission" data-act="toggle:journal" data-tip="Mission journal (J)"><b>Stop the UAEC <kbd>J</kbd></b><span id="objective"></span><span id="pub-progress"></span></button>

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
    this.offers = [];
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
    this.abandonId=null;
    this.inv.release();
    this.left = null;
    this.right = false;
    this.center = null;
    this.hideTip();
    this.refresh();
  }

  open(name, arg) {
    this.hideTip();
    if (name === 'help' && !this.helpSeen) {
      this.helpSeen = true;
      try { localStorage.setItem(HELP_SEEN_KEY, '1'); } catch { /* Session only. */ }
    }
    if (name === 'proficiency') {
      this.selectedSkill = null;
    }
    if (name === 'inventory') this.right = true;
    else if (['character', 'journal', 'pet', 'stash', 'vendor', 'sockets', 'enchant'].includes(name)) {
      this.left = name;
      this.center = null;
      if (['stash','vendor','sockets','enchant'].includes(name)) this.right = true;
      if (name === 'enchant') this.enchantItem = this.enchantResult = null;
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
      if (['vendor','stash','sockets','enchant'].includes(this.left)) this.left = null;
    } else if (this.left === name) {
      if (['vendor','stash','enchant'].includes(name)) this.right = false;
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
    for (const name of ['inventory', 'character', 'circuit', 'proficiency', 'bonuses', 'journal', 'map', 'help']) if (key(name)) this.toggle(name);
    const use = key('use');
    if (this.center === 'dialog' && (use || confirm)) this.act('trade');
    else if (use && !this.blocking()) g.interactNearest();
    if (key('potion')) { g.useSlot(1); this.refresh(); }
    for (let n = 1; n <= 6; n++) if (key('slot' + n)) { g.useSlot(n); this.refresh(); }
    if (key('recall') && !this.blocking()) g.tryRecall();
    if (key('debug')) FLAGS.DEBUG = !FLAGS.DEBUG;
  }

  // ── Clicks ────────────────────────────────────────────────────────────────

  act(action, button, event) {
    const g = this.game;
    const [verb, a, b] = action.split(':');
    switch (verb) {
      case 'toggle': this.toggle(a); return;
      case 'close': this.closeAll(); return;
      case 'closeleft': this.toggle(this.left); return;
      case 'closeright': this.toggle('inventory'); return;
      case 'zoom': g.view.zoom = Math.max(0.68, Math.min(1.4, g.view.zoom + Number(a) * 0.12)); return;
      case 'slot': g.useSlot(Number(a)); break;
      case 'cross': this.toggle(g.player?.unspent ? 'character' : g.player?.weaponPoints ? 'proficiency' : g.player?.circuitPoints ? 'circuit' : 'help'); return;
      case 'skill': this.selectedSkill = a; break;
      case 'train':
      case 'untrain': g.changeWeaponSkill(a, verb === 'untrain'); break;
      case 'node': this.circuitSelection = a; break;
      case 'allocate':
      case 'refund': g.changePassive(a, verb === 'refund'); break;
      case 'page': this.inv.page = Number(a); break;
      case 'terminal':
        if (g.state !== 'town') return;
        if (this.left === 'stash' && !this.center && a === 'menu') this.closeAll();
        else if (this.center !== 'terminal') return;
        if (a === 'stash') return this.open('stash');
        if (a === 'report' && !Meta.data.campaign.reported) {
          Meta.data.campaign.reported = true;
          Meta.save();
        }
        return this.open('terminal', a);
      case 'install':
        if (this.left === 'sockets') g.installChip(this.socketItem, this.findItem(a));
        break;
      case 'eject':
        if (this.left === 'sockets') g.ejectChip(this.socketItem, Number(a));
        break;
      case 'enchant':
        if (this.left !== 'enchant' || this.center || event?.detail > 1) return;
        this.enchantResult = g.enchant(this.enchantItem);
        this.hideTip();
        break;
      case 'buy': {
        if (this.left !== 'vendor' || this.arg.shop !== a || this.inv.held) return;
        const offer = this.offers.find(o=>o.index === Number(b));
        if (!offer) return;
        const rect = button?.getBoundingClientRect();
        const result = g.buy(offer);
        this.hideTip();
        this.refresh();
        if (result?.item && offer.tag === 'GAMBLE' && rect) {
          this.showShopTip(this.itemTip(result.item,'bag'), rect.top + rect.height / 2);
        }
        return;
      }
      case 'stat': g.spendStat(a); break;
      case 'collect':
      case 'abandon':
        if(this.left!=='journal'||this.center)return;
        if(verb==='abandon'&&this.abandonId!==a){
          this.abandonId=a;
          break;
        }
        if(event?.detail>1)return;
        this.abandonId=null;
        resolveQuest(g,a,verb==='abandon');
        break;
      case 'trade': {
        const npc = this.arg;
        if(npc?.offer){
          if(this.center!=='dialog')return;
          if(acceptQuest(g,npc))this.closeAll();
          else this.open('journal');
          return;
        }
        this.center = null;
        this.open(npc.service || 'vendor', npc);
        return;
      }
      case 'continue': g.continueGame(); return;
      case 'replayintro': if (g.state === 'town') g.playIntro(); return;
      case 'retire': g.beginRetirement(); return;
      case 'extract': if (g.freeReturn) g.tryRecall(); return;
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
    return null;
  }

  // ── Windows ───────────────────────────────────────────────────────────────

  refresh() {
    const left = this.el('winleft'), right = this.el('winright'), center = this.el('wincenter');
    if (!left) return;
    const full = ['circuit', 'proficiency', 'bonuses'].includes(this.center);
    left.hidden = !this.left || full;
    right.hidden = !this.right || full;
    center.hidden = !this.center;
    if (!left.hidden) left.innerHTML = this.left === 'stash' ? this.inv.stashWindow() : this['w_' + this.left]();
    if (!right.hidden) right.innerHTML = this.inv.packWindow();
    if (this.center) {
      center.className = this.center === 'dialog' ? 'low' : 'dim';
      center.innerHTML = this['w_' + this.center]();
    }
    this.inv.follow();
  }

  frame(title, body, close = 'close', cls = '') {
    return `<div class="panel ${cls}"><header><span>${esc(title)}</span>${close ? `<button class="x" data-act="${close}">✕</button>` : ''}</header><div class="body">${body}</div></div>`;
  }

  w_bonuses() {
    return this.frame('Gear & Passive Bonuses', bonusPanel(this.game.player), 'toggle:bonuses', 'bonus-panel');
  }

  w_sockets() {
    return this.frame('Chip Sockets', socketPanel(this), 'closeleft', 'socket-panel');
  }

  w_enchant() {
    const item = this.enchantItem, result = this.enchantResult;
    const npc = this.arg;
    const panel = body => this.frame(esc(npc.name) + ' · Enchanter',
      `<div class="terminal-link">Gear terminal <b>${item ? 'Linked' : 'Online'}</b></div>${body}`,
      'closeleft', 'enchanter');
    if (!item) return panel(`<div class="enchant-intro"><img class="face" src="${npc.portrait}" alt="${esc(npc.name)}">
      <h3>Choose an item</h3>
      <p>Click identified gear to link it to the terminal and see the fee. Seize can identify unknown items.</p></div>`);
    const offer = Enchant.quote(item, this.game.player.level);
    const rarity = Rarity.of(item);
    const host = `<div class="socket-host" data-uid="${item.uid}">${itemImg(item)}<div>
      <small>${rarity} · ${item.chips?.length || 0} / ${Chips.capacity(item)} sockets filled</small>
      <b style="color:${Rarity.colors[rarity]}">${esc(item.name)}</b></div></div>`;
    const line = e => `<div class="${e.value < 0 ? 'loss' : 'gain'}">${esc(effectText(e))}</div>`;
    const messages = {socket:'Added one chip socket.', unchanged:'No change this time.', wipe:'All enchantments erased.'};
    const last = result ? `<div role="status" class="enchant-result" data-kind="${result.kind}">
      <small>Last attempt · ${result.fee} Bytes spent</small>
      ${result.mods ? result.mods.map(line).join('') : messages[result.kind]}</div>` : '';
    if (!offer) return panel(host + last + '<p>This item cannot be enchanted further.</p>');
    const { fee } = offer;
    const current = itemEffects(item).filter(e => !e.chip && (!e.flat || e.value < 0));
    const gold = Meta.data.gold;
    return panel(`${host}
      <h3>Current enchantments${current.length ? ' · ' + current.length : ''}</h3>
      <div class="enchant-list">${current.map(line).join('') || 'None'}</div>
      <p class="enchant-warning">Enchanting is a gamble. Each attempt costs Bytes and cannot be undone.</p>
      <button class="plate" data-act="enchant" ${gold < fee ? 'disabled' : ''}>Enchant · ${fee} Bytes</button>
      <div class="enchant-wallet">${gold < fee ? `Need ${fee-gold} more Bytes` : `Balance · ${gold} Bytes`}</div>
      ${last}`);
  }

  w_proficiency() {
    const g = this.game;
    const body = proficiencyPanel(g.player, g.state === 'town', this.selectedSkill);
    return this.frame('Weapon Proficiency', body, 'toggle:proficiency', 'proficiency');
  }

  w_circuit() {
    const g = this.game, town = g.state === 'town';
    const body = circuitPanel(g.player, town ? 1 : g.run.depth, town, this.circuitSelection, g.floor?.isBossFloor);
    return this.frame('Passive Circuit', body, 'toggle:circuit', 'circuit');
  }

  w_character() {
    const p = this.game.player;
    p.recompute();
    const stats = Object.entries(STAT_INFO).map(([key, [name, desc]]) => {
      const total = p['total' + key[0].toUpperCase() + key.slice(1)];
      const bonus = total - p[key];
      return `<li><div><b>${name}</b><small>${desc}</small></div><span>${total}${bonus ? `<em class="${bonus<0?'penalty':''}">${signedFlat(bonus)}</em>` : ''}</span>${p.unspent > 0 ? `<button class="plus" data-act="stat:${key}">+</button>` : ''}</li>`;
    }).join('');
    const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    return this.frame(p.name, `
      <div class="who"><img src="${heroPortrait(p)}" alt=""><div><b>Level ${p.level} Citizen</b><span>Experience ${p.xp} / ${p.xpNext}</span><div class="gauge xp"><i style="width:${(100 * p.xp) / p.xpNext}%"></i></div></div></div>
      ${p.unspent > 0 ? `<p class="points">${p.unspent} stat point${p.unspent > 1 ? 's' : ''} to spend</p>` : ''}
      <button class="circuit-link" data-act="toggle:circuit">Passive Circuit (P) <b>${p.circuitPoints} available</b></button>
      <button class="circuit-link weapon-link" data-act="toggle:proficiency">Weapon Proficiency (K) <b>${p.weaponPoints} available</b></button>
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

  w_terminal() {
    const {depth, sealed} = Meta.data.campaign;
    const report = this.arg === 'report';
    const message = sealed
      ? `You stopped Commander Voss on <b>floor ${depth}</b>. His troops never reached Neo Tokyo. The channel’s quiet again.`
      : `UAEC troops are trying to make their way through the Rift to Neo Tokyo. They’ve been spotted on <b>floor ${depth}</b>. Stop Commander Voss before his troops reach the city.`;
    return this.frame('Citizen Terminal', `
      <div class="comms">
        <div class="comms-photo"><img src="assets/portraits/outer-3685.png" alt="Firestorm"></div>
        <div><small>Outer Citizen #3685</small><h3>Firestorm</h3>
          <p>${report ? message : sealed ? 'Your stash is online. I’ve got the final report on Voss.' : 'Your stash is online. I’ve also got a report on UAEC movements in the Rift.'}</p>
        </div>
      </div>
      <div class="comms-actions">
        <button data-act="terminal:stash">Store equipment</button>
        ${report ? '<button data-act="terminal:menu">Back to menu</button>' : '<button data-act="terminal:report">View UAEC report</button>'}
      </div>`, 'close', 'citizen-terminal');
  }

  visitorDialog(n){
    const q=n.offer,index=n.guestIndex;
    const sheet=Math.floor(index/(GRID*GRID));
    const xy=[index%GRID,Math.floor(index/GRID)%GRID].map(v=>100*v/(GRID-1)+'%').join(' ');
    const active=Meta.data.quests.active.find(job=>job.kind===q.kind);
    const request={
      hunt:'Monsters keep cutting our supply line. Clear a route for my crew.',
      boss:'My last scout barely escaped. I need someone to finish the job.',
      find:'I lost a data cartridge in the Rift. Look for its gold signal and bring it back.'
    }[q.kind];
    return `<div class="panel talk visitor">
      <div class="face" style="background:url(assets/portraits/guests/${sheet}.png) ${xy} / ${GRID*100}% ${GRID*100}%"></div>
      <div class="words"><h3>${esc(n.name)} <small>${esc(kinds[q.kind])}</small></h3>
      <p>“${request}”</p>
      <p class="job-goal">Floor ${q.floor} · ${esc(jobText(q))}</p>
      <p>${q.bytes} Bytes and ${q.xp} XP · Claim in town from your Journal.</p>
      ${q.taken?'<p>You already took this job.</p>':active?'<p>Finish or abandon your current '+kinds[q.kind].toLowerCase()+' first.</p>':''}
      <div class="choices"><button class="plate" data-act="trade">${active||q.taken?'Open Journal':'Accept quest'}</button>
      <button class="plate" data-act="close">Leave</button></div></div></div>`;
  }

  pubJournal(){
    const inTown=this.game.state==='town';
    const {active,paid}=Meta.data.quests || {active:[],paid:0};
    return `<section class="pub-jobs"><h3>Angie’s Pub <small>${paid} completed</small></h3>
      ${active.length?active.map(q=>{
        const ready=done(q);
        return `<div class="job-card">
          <small>Citizen #${esc(q.citizen)} · ${kinds[q.kind]} · Floor ${q.floor}</small>
          <b>${esc(jobText(q))} ${q.kind==='hunt'?'· '+tally(q):''}</b>
          <span>${q.bytes} Bytes · ${q.xp} XP</span>
          ${ready ? inTown?`<button class="plate" data-act="collect:${esc(q.id)}">Claim reward</button>`
            :'<p class="job-goal">Complete · Return to town to claim</p>'
            : inTown?`<button class="abandon" data-act="abandon:${esc(q.id)}">${this.abandonId===q.id?'Confirm abandon':'Abandon'}</button>`
              :this.game.run.depth>q.floor?'<p>Revisit this floor next dive.</p>':''}
        </div>`;
      }).join(''):'<p class="story">Meet the three visiting Citizens at Angie’s. They offer a hunt, a bounty and a recovery quest each time you return from the Rift.</p>'}
    </section>`;
  }

  w_journal() {
    const d = Meta.data;
    const mission = d.campaign, traced = Meta.breachKnown;
    const inBreach = this.game.floor?.isBreach;
    const story = this.game.floor?.story;
    const depth = this.game.state === 'run' ? this.game.run.depth : Math.max(1, d.deepest);
    const floors = [...new Set([...Rarity.riftTiers.map(tier=>Rarity.unlock[tier]),depth,20,30])].sort((a,b)=>a-b);
    const odds = floors.map(floor=>{
      const row = Rarity.odds(floor);
      return `<tr class="${floor===depth?'current':''}"><th>${floor}</th>${Rarity.riftTiers.map(tier=>`<td>${row[tier]?row[tier]+'%':'—'}</td>`).join('')}</tr>`;
    }).join('');
    return this.frame('Journal', `
      ${story?.report ? `<div class="dispatch"><img src="assets/portraits/outer-3685.png" alt="">
        <h3>${esc(story.title||this.game.floor.biome.name)}</h3><small>Firestorm · Floor ${depth}</small>
        <p>${esc(story.report)}</p></div>` : ''}
      ${this.pubJournal()}
      <div class="dispatch">
        <img src="assets/portraits/citizen-3825.png" alt="">
        <h3>Stop the UAEC</h3><small>The Whisperer · Angie’s Pub</small>
        <p>${mission.sealed ? '“Voss is dead. The last UAEC convoy just vanished from the grid. Neo Tokyo is safe. The next round is on me.”'
          : '“I heard a UAEC squad checking in on a dead Citizen’s channel. They’re trying to reach Neo Tokyo through the Rift. Find their garrison and take out their commander.”'}</p>
      </div>
      <ol class="mission-steps">
        <li class="${traced?'done':''}">${mission.reported ? 'Receive Firestorm’s UAEC report' : 'Trace the signal on floor '+CONFIG.TRACE_DEPTH+(traced?'':' or ask Firestorm at the Rift Lab terminal')}</li>
        <li class="${mission.found?'done':''}">Find the UAEC garrison${traced?' · Floor '+mission.depth:' below floor '+CONFIG.TRACE_DEPTH}</li>
        <li class="${mission.sealed?'done':''}">Defeat UAEC Commander Voss</li>
      </ol>
      ${this.game.state==='town'?'<button class="plate retire" data-act="replayintro">Replay intro</button>':''}
      ${mission.sealed ? (this.game.canRetire ? '<button class="plate retire" data-act="retire">Retire &amp; Create a Citizen</button>'
        : '<p class="quest">Return to the district to retire or keep exploring.'+(this.game.freeReturn?' Press T for a free return.':'')+'</p>')
        : inBreach ? '<p class="quest">Follow the gold arrows through the garrison to the command post. Dodge when the red beam locks on.</p>' : ''}
      <dl><dt>Deepest level</dt><dd>${d.deepest}</dd><dt>Dives</dt><dd>${d.dives}</dd><dt>Monsters slain</dt><dd>${d.kills + (this.game.state === 'run' ? this.game.run.kills : 0)}</dd></dl>
      <h3>Equipment drops <small>${this.game.state==='run'?'Current':'Deepest'} floor ${depth}</small></h3>
      <table class="loot-odds"><thead><tr><th>Floor</th>${Rarity.riftTiers.map(tier=>`<th style="color:${Rarity.colors[tier]}">${tier}</th>`).join('')}</tr></thead><tbody>${odds}</tbody></table>
      <p class="story">Rift equipment drops cap at Epic, including boss rewards. With ${this.game.player.totalLck} Luck, ${Circuit.passiveChance(this.game.player,depth)}% of equipment on floor ${depth} carries hidden passives. Take unidentified gear to Seize. Unidentified Epic gear has at least two rolls. Each roll has a ${Circuit.negativeChance*100}% chance to be a penalty.</p>
      ${d.retired.length ? '<h3>Retired Citizens</h3>'+d.retired.map(c=>`<p class="story">${esc(c.name)} · Level ${c.level} · Stopped Voss on floor ${c.depth} in ${c.dives} dives</p>`).join('') : ''}`, 'closeleft', 'journal');
  }

  w_vendor() {
    const shop = this.arg.shop;
    this.offers = this.arg.offers || Town.stock(shop, this.game.player);
    const panel = shopPanel(this.arg, this.offers, this.arg.level || this.game.player.level, this.game.availableBytes);
    const note = shop === 'oracle' ? '<p class="story">Hover over unidentified gear for a quote. Right-click it to pay and reveal its effects.</p>' : '';
    return this.frame(Town.vendorInfo[shop].title, panel + note, 'closeleft');
  }

  w_dialog() {
    const n = this.arg;
    if(n.offer)return this.visitorDialog(n);
    const report = n.id==='angie' && this.game.canRetire;
    const lines = n.id !== 'angie' ? n.lines : report
      ? ['You stopped Voss before he reached the city. You’ve earned a little peace.', 'Ready to retire, or are you heading back down?']
      : [Meta.breachKnown
        ? 'Scouts spotted Voss on floor ' + Meta.data.campaign.depth + '. Expect heavy resistance.'
        : 'UAEC troops are trying to reach the city through the Rift. Ask Firestorm at the Rift Lab terminal, or trace their signal on floor ' + CONFIG.TRACE_DEPTH + '.', 'The Citizens by the booths have work for you. Check your Journal for payment when you get back.'];
    const id = n.citizen && n.name !== 'Citizen #' + n.citizen ? ' · Citizen #' + n.citizen : '';
    return `<div class="panel talk"><img class="face" src="${n.portrait}" alt=""><div class="words">
      <h3>${esc(n.name)} <small>${esc(n.title + id)}</small></h3>${lines.map((l) => `<p>“${esc(l)}”</p>`).join('')}
      <div class="choices"><button class="plate" data-act="trade">${n.service === 'enchant' ? 'Enchant' : 'Trade'}</button>${report?'<button class="plate" data-act="retire">Retire</button>':''}<button class="plate" data-act="close">Farewell</button></div></div></div>`;
  }

  w_help() {
    const rows = [
      ['Left-click', 'Walk, attack, talk, pick up'], ['Hold Shift', 'Sprint while moving'], ['Hold left', 'Move and attack in the Rift'], ['Ctrl + hold left', 'Attack in place toward the cursor'],
      ['Right-click / X', 'Prana Burst'], ['Pack: click / drag', 'Move items around'], ['Pack: right-click', 'Wear, sell or store'], ['W A S D', 'Walk'], ['Space / Z', 'Hold to attack repeatedly'], ['1 or Q', 'Health potion'], ['2', 'Prana vial'],
      ['3 or T', 'Town portal scroll'], ['E', 'Talk / use'], ['I  C  J', 'Pack, character, journal'], ['P', 'Passive Circuit and loot odds'], ['K', 'Weapon Proficiency'], ['G', 'Gear bonuses and penalties'], ['M', 'Map'], ['Mouse wheel', 'Zoom'], ['Esc', 'Close / menu'],
      ['Chip sockets', 'Select gear to install or eject a chip'],
      ['Enchant gear', 'Visit Thrasher in the Rift Lab'],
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
    return this.frame('Leave the Rift?', `<p class="story">This dive is not saved. Everything since you left the district, including loot and experience, will be lost.</p>
      <div class="menu"><button class="plate" data-act="close">Keep Playing</button><button class="plate" data-act="quitnow">Quit Anyway</button></div>`, 'close', 'small');
  }

  w_replace() {
    const c = Meta.data.character;
    if (this.game.retiring) return this.frame('Retire ' + c.name + '?', `
      <p class="story">Your name, level and victory will stay in the Journal. Your next Citizen starts at level 1 with a fresh stash, starter gear and 50 Bytes. Your current gear and Bytes won’t carry over.</p>
      <div class="menu"><button class="plate" data-act="close">Keep Editing</button><button class="plate" data-act="replace">Retire &amp; Start New Game</button></div>`, 'close', 'mid');
    return this.frame('Replace your hero?', `<p class="story">Starting over replaces <b>${esc(c.name || 'Citizen')}</b> (level ${c.level}), along with the stash and Bytes.</p>
      <div class="menu"><button class="plate" data-act="close">Keep My Hero</button><button class="plate" data-act="replace">Start Over</button></div>`, 'close', 'small');
  }

  w_savefailed() {
    return this.frame('Could not save', '<p class="story">Your current Citizen is still active. Check your browser storage and try again.</p>', 'close', 'small');
  }

  w_victory() {
    return this.frame('Neo Tokyo is safe', `
      <div class="dispatch"><img src="assets/portraits/citizen-3825.png" alt="">
        <h3>Commander Voss has fallen</h3><small>Floor ${this.game.run.depth} · Transmission from The Whisperer</small>
        <p>“That channel just went silent. Every stolen Citizen ID is offline. You stopped them before they reached Neo Tokyo.”</p>
      </div>
      <p class="story">You can retire in the district or continue into the Rift. Pick up your loot before leaving. Press T for a free return from this floor.</p>
      <div class="menu"><button class="plate" data-act="close">Stay &amp; Collect Loot</button><button class="plate" data-act="extract">Return to the Rift Lab</button></div>`, 'close', 'mid');
  }

  w_death() {
    const run = this.game.run;
    return this.frame('Signal Lost', `<p class="story">You fell on level ${run.depth} after destroying ${run.kills} corrupted thing${run.kills === 1 ? '' : 's'}.</p>
      <p class="story">Your pack is gone. Your levels, worn gear, stash and Bytes remain.</p>
      <div class="menu"><button class="plate" data-act="wake">Wake in the Rift Lab</button></div>`, null, 'small death');
  }

  // ── Title and character creation ──────────────────────────────────────────

  renderTitle() {
    const title = this.el('title');
    const c = Meta.hasCharacter() ? Meta.data.character : null;
    const soundFocused = document.activeElement === title.querySelector('[data-act="sound"]');
    title.innerHTML = `
      <div class="title-stack">
        <header>
          <img src="assets/neo/monogram.png" alt="" class="title-seal">
          <h1 aria-label="NeoTokyo">
            <svg viewBox="0 0 613 84" fill="currentColor" aria-hidden="true">
              <g transform="translate(14 2) skewX(-9)" fill-rule="evenodd">
                <path d="M0 80V0h19l31 43V0h21v80H52L21 37v43Z"/>
                <path d="M78 0h68l-9 18h-37v13h35v17h-35v14h46l-9 18H78Z"/>
                <path id="title-o" d="M149 15l15-15h57v65l-15 15h-57Zm22 9v38h22l6-6V18h-22Z"/>
                <path d="M228 0h75l-8 19h-22v61h-22V19h-23Z"/>
                <use href="#title-o" x="155"/>
                <path d="M383 0h22v30h6l19-30h25l-26 39 26 41h-26l-18-31h-6v31h-22Z"/>
                <path d="M457 0h25l13 29 15-29h24l-28 51v29h-23V51Z"/>
                <use href="#title-o" x="384"/>
              </g>
            </svg>
          </h1>
          <h2>Depth Protocol</h2>
        </header>
        <nav aria-label="Main menu">
          ${c ? `<button data-act="continue">Continue Game<small>${esc(c.name || 'Citizen')} &nbsp; / &nbsp; Lv. ${c.level}</small></button>` : ''}
          <button data-act="newgame">New Game</button>
          <button data-act="toggle:help">How to Play</button>
        </nav>
      </div>
      <button data-act="sound" aria-pressed="${AudioFX.enabled}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/>
          <path d="${AudioFX.enabled ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6m0-6-6 6'}"/>
        </svg>
        Sound ${AudioFX.enabled ? 'On' : 'Off'}
      </button>`;
    if (soundFocused) title.querySelector('[data-act="sound"]').focus();
    // Let focused menu buttons handle activation before the game key bindings.
    title.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    };
  }

  renderCreate() {
    const a = this.game.preview.appearance;
    const row = (key, label, value) => `<div class="option"><label>${label}</label><button class="arrow" data-act="cycle:${key}:-1">◀</button><span>${value}</span><button class="arrow" data-act="cycle:${key}:1">▶</button></div>`;
    const swatch = (c) => `<i class="swatch" style="background:${c}"></i>`;
    this.el('create').innerHTML = `
      <div class="panel creator"><header><span>${this.game.retiring ? 'Choose Your Successor' : 'New Citizen'}</span></header><div class="body">
        <div class="field"><label for="heroname">Name</label><input id="heroname" maxlength="16" value="${esc(this.createName)}" spellcheck="false" autocomplete="off"></div>
        ${row('skin', 'Skin', swatch(SKINS[a.skin]))}
        ${row('hair', 'Hair', HAIR_NAMES[a.hair])}
        ${row('hairColor', 'Hair colour', swatch(HAIR_COLORS[a.hairColor]))}
        ${row('outfit', 'Clothes', swatch(OUTFITS[a.outfit]))}
        ${row('pet', 'Companion', PET_TYPES[a.pet].name)}
        <div class="field"><label for="petname">Pet name</label><input id="petname" maxlength="14" value="${esc(this.petName)}" placeholder="${PET_TYPES[a.pet].defaultName}" spellcheck="false" autocomplete="off"></div>
        <div class="menu"><button class="plate" data-act="begin">${this.game.retiring?'Review Retirement':'Enter the City'}</button><button class="plate" data-act="back">${this.game.retiring?'Cancel Retirement':'Back'}</button></div>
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
    const t = e.target.closest ? e.target.closest('[data-uid],[data-tip],[data-offer]') : null;
    if (!t) return this.hideTip();
    if (t.hasAttribute('data-offer')) {
      const offer = this.offers.find(o=>o.index === Number(t.dataset.offer));
      if (!offer) return this.hideTip();
      return this.showShopTip(offerTip(offer,this), e.clientY);
    }
    const item = t.dataset.uid ? this.findItem(t.dataset.uid) : null;
    const html = item ? this.itemTip(item, t.dataset.where || '') : t.dataset.tip ? `<p>${esc(t.dataset.tip)}</p>` : '';
    if (!html) return this.hideTip();
    this.dropTip = null;
    this.showTip(html, e.clientX, e.clientY, !!item);
  }

  showShopTip(html, y) {
    this.dropTip = null;
    this.showTip(html, this.el('winleft').getBoundingClientRect().right, y, true);
  }

  updateDropTip() {
    const g = this.game, mouse = Input.mouse;
    const drop = g.hover?.type === 'pickup' ? g.hover.ref : null;
    if (!drop?.item || drop.dead || !mouse.inside || this.mapOpen || this.inv.held || this.blocking()) {
      if (this.dropTip) this.hideTip();
      return;
    }
    // The world is picked every frame, even with a stationary pointer.
    if (this.dropTip?.drop !== drop || this.dropTip.level !== g.player.level) {
      this.dropTip = { drop, level: g.player.level, html: this.itemTip(drop.item, 'ground') };
    }
    const hover = this.dropTip;
    const label = g.view.pickupLabels.find(l => l.ref === drop);
    const labelX = label && Math.round(label.x);
    if (hover.x === mouse.x && hover.y === mouse.y && hover.scale === this.scale && hover.labelX === labelX) return;
    hover.x = mouse.x;
    hover.y = mouse.y;
    hover.scale = this.scale;
    hover.labelX = labelX;
    this.showTip(hover.html, mouse.x, mouse.y, true, label);
  }

  showTip(html, clientX, clientY, gear, label) {
    const tip = this.el('tooltip');
    if (tip._html !== html) {
      tip.innerHTML = html;
      tip._html = html;
      tip.classList.toggle('gear-tip', gear);
    }
    tip.hidden = false;
    const w = window.innerWidth / this.scale, h = window.innerHeight / this.scale;
    const x = clientX / this.scale, y = clientY / this.scale;
    const fit = Math.min(1, (h - 8) / tip.offsetHeight, (w - 8) / tip.offsetWidth);
    const tw = tip.offsetWidth * fit, th = tip.offsetHeight * fit;
    tip.style.transform = fit < 1 ? `scale(${fit})` : '';
    // Keep the drop and its name visible. Prefer the side away from the player.
    const before = label ? Math.min(x, (label.x - label.w / 2) / this.scale) : x;
    const after = label ? Math.max(x, (label.x + label.w / 2) / this.scale) : x;
    const left = after + 18 + tw > w || (label && label.x < window.innerWidth / 2 && before > tw + 18);
    tip.style.left = Math.max(4, Math.min(w - tw - 4, left ? before - tw - 14 : after + 18)) + 'px';
    tip.style.top = Math.max(4, Math.min(h - th - 4, y - th / 2)) + 'px';
  }

  hideTip() {
    this.dropTip = null;
    const tip = this.el('tooltip');
    if (tip) tip.hidden = true;
  }

  itemTip(item, where, price) {
    if (Chips.isChip(item)) return chipTip(item, where, price, this);
    const p = this.game.player;
    const kind = item.slot === 'weapon' ? (item.identified ? (item.kind === 'ranged' ? 'Ranged weapon' : 'Melee weapon') : 'Weapon')
      : { armor: 'Top', pants: 'Pants', helm: 'Headgear', accessory: 'Charm' }[item.slot];
    const size = Bag.size(item);
    const tier = Rarity.info(item);
    const effects = itemEffects(item);
    const total = effects.length ? ` · ${effects.length} effect${effects.length === 1 ? '' : 's'}` : '';
    const lines = [`<h4 style="color:${tier.color}">${esc(item.name)}</h4><small><b style="color:${tier.color}">${tier.name}</b> · ${kind} · ${size.w} × ${size.h}${total}</small>`];
    const atOracle = this.left === 'vendor' && this.arg?.shop === 'oracle';
    if (!item.identified) {
      const cost = Town.identificationCost(item);
      lines.push('<p>Seize can reveal this item’s hidden effects.</p>');
      lines.push(`<p class="identify-fee">Identification <b>${cost.toLocaleString('en-US')} Bytes</b></p>`);
      const shortfall = cost - Meta.data.gold;
      if (atOracle && shortfall > 0) lines.push(`<p class="bad">Need ${shortfall} more ${shortfall === 1 ? 'Byte' : 'Bytes'}</p>`);
    } else {
      const count = tier.count == null ? '' : ' · ' + tier.count + ' of ' + tier.population.toLocaleString('en-US') + ' ' + tier.source;
      if (!item.starter) {
        const source = Rarity.riftTiers.includes(tier.name) ? 'Drops from floor ' + tier.minDepth : 'Unavailable as a Rift drop';
        lines.push(`<small>${source}${count}</small>`);
      }
      if (item.slot === 'weapon') {
        const active = item.uid === p.equipment.weapon?.uid && p.canEquip(item);
        const speed = active ? p.wpn.speed : item.speed;
        const training = Proficiency.bonuses(item, p.weaponRanks, p.level);
        lines.push(`<p class="weapon-classes">${esc(weaponClasses(item))}</p>`);
        lines.push(`${active ? '' : '<div class="compare-label">Base weapon stats</div>'}<p>Damage <b>${active ? p.wpn.power : item.power}</b></p><p>Attacks per second <b>${speed.toFixed(2)}</b>${speed !== item.speed ? ' (' + item.speed.toFixed(2) + ' base)' : ''}</p><p>Time per attack <b>${attackInterval(speed).toFixed(2)} s</b></p><p>Accuracy <b>${active ? +p.wpn.accuracy.toFixed(2) : item.accuracy}%</b></p>`);
        if (Object.values(training).some(Boolean)) lines.push(`<p class="weapon-bonus">${active ? 'Training included' : 'Training if equipped'} · ${esc(Proficiency.describe(training))}</p>`);
        const capstones = Proficiency.capstones(item,p.weaponRanks,p.level);
        for (const id of Object.keys(capstones)) {
          lines.push(`<p class="weapon-classes">◆ ${Proficiency.skills[id].name} · ${Proficiency.skills[id].effect}</p>`);
        }
        const gun = GUN_EFFECTS[item.art];
        if (gun?.tip) {
          const tip = capstones.scatter ? 'Fires ten pellets in a fan.' : capstones.piercing && gun.pierce ?
            'Pierces up to ' + (gun.pierce + 3) + ' enemies in a line.' : gun.tip;
          lines.push(`<p class="good">${esc(tip)}</p>`);
        }
      }
      if (item.slot === 'pants' && item.starter) lines.push('<p>Matching pants from your original outfit. Its bonuses stay on the top.</p>');
      lines.push(modifierList(item, effects));
      const sockets = Chips.capacity(item);
      if (sockets) {
        const used = item.chips?.length || 0;
        lines.push(`<small class="socket-tip">Chip sockets · ${used} / ${sockets} filled</small>`);
      }
      const have = p.statsForReq();
      for (const [k, v] of Object.entries(item.req || {})) if (v) lines.push(`<p class="${have[k] >= v ? '' : 'bad'}">Requires ${v} ${STAT_INFO[k][0]}</p>`);
      const worn = p.equipment[item.slot];
      if (where === 'ground' && worn && worn.uid !== item.uid) lines.push(`<p class="compare">Wearing: ${esc(describe(worn))}</p>`);
    }
    const render = () => {
      const comparison = ['bag','stash','shop'].includes(where) && gearComparison(p,item,esc);
      return comparison ? `<div class="gear-pair"><div>${lines.join('')}</div>${comparison}</div>` : lines.join('');
    };
    if (where === 'shop') {
      const short = price > this.game.availableBytes;
      lines.push(`<footer><span class="${short?'bad':''}">${short?'Not enough Bytes':'Click to buy'}</span><span>${price.toLocaleString('en-US')} Bytes</span></footer>`);
      return render();
    }
    let note = '';
    if (where === 'bag') {
      if (this.left === 'stash') note = 'Right-click to stash';
      else if (this.left === 'vendor') note = item.chips?.length ? 'Eject chips before selling' :
        atOracle && !item.identified ? 'Right-click to identify' : `Right-click to sell for ${Town.sellValue(item)} B`;
      else if (item.identified) note = p.equipBlocker(item) || 'Right-click to wear';
    } else if (where === 'worn') note = 'Right-click to take off';
    else if (where === 'stash') note = 'Right-click to take';
    else if (where === 'ground') note = 'Click to pick up';
    if (this.left === 'enchant' && (where === 'bag' || where === 'worn')) {
      note = item.identified ? 'Click to select for enchanting' : 'Ask Seize to identify it first';
    }
    const value = where === 'bag' && this.left === 'vendor' ? '' :
      item.identified ? item.value + ' B' : 'Sells for ' + Town.sellValue(item) + ' B';
    lines.push(`<footer><span>${esc(note)}</span><span>${value}</span></footer>`);
    return render();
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
    this.updateDropTip();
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
    // Change only the figure so dragging and hovering over stock survive.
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

    const counts = { 1: p.potions, 2: p.pranaVials, 3: g.freeReturn ? '∞' : p.recallScrolls };
    for (const [n, count] of Object.entries(counts)) {
      this.set('hot' + n, count, (v) => {
        const h = this.el('hot' + n);
        h.querySelector('b').textContent = v;
        h.classList.toggle('none', !v);
        if (n === '3') h.dataset.tip = g.freeReturn ? 'Free return to the lab (3 or T)' : 'Town Scroll (3 or T)';
      });
    }

    const cool = Math.round((p.spellCd / p.burstCooldown) * 100);
    this.set('cool', cool, (v) => (this.el('spell').querySelector('i').style.height = Math.min(100, v) + '%'));
    this.set('nomana', p.mana < CONFIG.SPELL_COST, (v) => this.el('spell').classList.toggle('none', v));
    const upgrade = p.unspent ? 'Level Up!' : p.weaponPoints ? 'Skills (K)' : p.circuitPoints ? 'Passives (P)' : '';
    this.set('unspent', upgrade || (this.helpSeen ? '' : 'View Help'), (label) => {
      const cross = this.el('cross');
      cross.hidden = !label;
      cross.classList.toggle('levelup', !!upgrade);
      this.el('crosstext').textContent = label;
    });

    this.text('gold', Math.min(Meta.data.gold, g.availableBytes) + ' Bytes');
    const mission = Meta.data.campaign;
    const objective = mission.sealed ? (g.canRetire ? 'Retirement available' : g.freeReturn ? 'Free return · T' : 'UAEC stopped')
      : g.floor?.isBreach ? 'Defeat Commander Voss'
      : Meta.breachKnown ? 'UAEC spotted · Floor ' + mission.depth
      : 'Trace signal · Floor ' + CONFIG.TRACE_DEPTH;
    this.text('objective', objective);
    const jobs=Meta.data.quests?.active || [];
    const ready=jobs.filter(done).length;
    const task=jobs.find(q=>!done(q) && q.floor===g.run.depth);
    const next=jobs.filter(q=>!done(q) && q.floor>g.run.depth).sort((a,b)=>a.floor-b.floor)[0];
    const hint=g.state==='town' ? (ready?'Claim rewards · '+ready:jobs.length?'Pub quests · '+jobs.length:'Quests at Angie’s')
      :task ? (task.kind==='hunt'?'Hunt · '+tally(task):jobText(task))
      :next?'Next quest · Floor '+next.floor:ready?'Return for rewards':jobs.length?'Revisit next dive':'';
    this.text('pub-progress',hint);
    this.set('sealed', mission.sealed, (done) => this.el('mission').classList.toggle('done', done));
    this.text('carried', g.state === 'run' && g.run.bytes > 0 ? '+' + g.run.bytes + ' carried' : '');
    if (g.state === 'town') {
      const area = Town.areaAt(g.player.x/CONFIG.TILE,g.player.y/CONFIG.TILE);
      this.text('placename', area?.name || 'Skywalk');
      this.text('placesub', 'Citadel Edge');
    } else if (g.floor) {
      this.text('placename', 'Level ' + g.run.depth);
      this.text('placesub', g.floor.story?.title || g.floor.biome.name);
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
      if (e.mark) traits.push(e.mark.reward);
      const tell = ENEMY_DEFS[e.typeId]?.tell;
      if (tell && !e.questId) traits.push(tell);
      if (e.typeId === 'uaec_commander') traits.push('Dodge the targeting beam');
      else if (e.questId) traits.push('Citizen bounty');
      else if (e.isBoss) traits.push('Guardian of the stairs');
      if (e.isElite) traits.push('Elite');
      if (e.canShoot && !tell) traits.push('Fires bolts');
      if (e.canPhase) traits.push('Phases out of reality');
      box.querySelector('.tlevel').textContent = 'level ' + (e.level || g.run.depth);
      box.querySelector('.tbar span').textContent = e.name;
      box.querySelector('.ttraits').textContent = traits.join(' · ');
    });
    const w = Math.round((e.hp / e.maxHp) * 300);
    this.set('thp', e.id + ':' + w, () => (box.querySelector('.tbar i').style.width = (100 * e.hp) / e.maxHp + '%'));
  }
}

const signedFlat = n => (n < 0 ? '−' : '+') + Math.abs(n);

// The comparison and the tooltip use the same signs for flat and percentage rolls.
function effectText({key, value, flat, prefix}) {
  if (prefix) {
    const labels = { power:'weapon damage', speed:'weapon speed', accuracy:'base accuracy', armor:'base armour' };
    return `${signedFlat(value)}% ${labels[key]}`;
  }
  if (!flat) return Circuit.percent(key, value);
  const name = key === 'armor' ? 'armour' : key === 'hp' ? 'Integrity' : STAT_INFO[key][0];
  return signedFlat(value) + ' ' + name;
}

// Keep item effects separate from weapon training and the worn comparison.
function modifierList(item, lines) {
  if (!lines.length) {
    const base = flatItemStats(item).map(effectText).join(' · ');
    return (base ? '<p>Base stats <b>'+esc(base)+'</b></p>' : '') + '<small class="no-mods">No passives</small>';
  }
  const groups = [];
  for (const negative of [false, true]) {
    const entries = lines.filter(line => (line.value < 0) === negative);
    if (!entries.length) continue;
    const rows = entries.map(line => {
      const type = line.prefix ? 'prefix-bonus' : line.flat ? 'flat-bonus' : 'roll';
      const rarity = Circuit.modRarity(line.key);
      const source = line.chip ? esc(line.chip) + ' chip' : line.prefix ? esc(item.prefix) + ' · included' : line.key === 'armor' ? 'Base' :
        `<b style="color:${Rarity.colors[rarity]}">${rarity}</b>`;
      return `<p class="${type}" data-negative="${negative}"><span>${esc(effectText(line))}</span><span>${source}</span></p>`;
    });
    groups.push(`<section class="${negative ? 'penalties' : 'buffs'}"><h5>${negative ? 'Penalties' : 'Buffs'} · ${entries.length}</h5>${rows.join('')}</section>`);
  }
  return `<div class="bonus-list">${groups.join('')}</div>`;
}

/** One-line stat summary for comparisons. */
function describe(item) {
  if (!item.identified) return item.name;
  if (item.slot === 'pants' && item.starter && !item.chips?.length) return item.name + ' · appearance only';
  const bits = [];
  if (item.slot === 'weapon') bits.push(`${item.power} dmg`, `${item.speed.toFixed(2)}/s`, `${item.accuracy}% acc`);
  const effects = itemEffects(item);
  bits.push(...(effects.length ? effects : flatItemStats(item)).filter(line => !line.prefix).map(effectText));
  const req = Object.entries(item.req || {}).filter(([, v]) => v).map(([k, v]) => `${v} ${k.toUpperCase()}`);
  return bits.join(' · ') + (req.length ? ` · needs ${req.join(', ')}` : '');
}
