'use strict';

/**
 * Angie's Pub — the town. Layout, collision, vendors and shop rules.
 * The 3D view builds the room from this data (render/world.js).
 */
var Town = {
  cols: 22,
  rows: 14,
  solidMap: null,
  furniture: [],
  npcs: [],
  portal: null,
  gate: null,
  chest: null,
  spawn: null,
  riftReturn: null,

  catalogs: {
    angie: [
      { name: 'Health Potion', desc: 'Restores about 35% Integrity. Hotkey 1.', price: 20, tag: 'POTION', icon: 'potion' },
      { name: 'Health Potion x3', desc: 'Three flasks for a deep dive.', price: 50, tag: 'POTION3', icon: 'potion' },
      { name: 'Prana Vial', desc: 'Restores about half your Prana. Hotkey 2.', price: 18, tag: 'VIAL', icon: 'vial' },
      { name: 'Mega Tonic', desc: 'Full repair, drunk here at the bar.', price: 35, tag: 'HEAL_FULL', icon: 'potion' },
      { name: 'House Special', desc: 'Light heal now, one potion to go.', price: 28, tag: 'COMBO', icon: 'potion' },
      { name: 'Rumor', desc: 'What waits in the deep Rift…', price: 5, tag: 'LORE', icon: 'scroll' },
    ],
    arms: [
      { base: 'knife', price: 12, tag: 'GEAR' },
      { base: 'saber', price: 28, tag: 'GEAR' },
      { base: 'pistol', price: 35, tag: 'GEAR' },
      { base: 'blade', price: 80, tag: 'GEAR' },
      { base: 'rifle', price: 95, tag: 'GEAR' },
      { base: 'cannon', price: 160, tag: 'GEAR' },
    ],
    armor: [
      { base: 'rags', price: 10, tag: 'GEAR' },
      { base: 'slacks', price: 8, tag: 'GEAR' },
      { base: 'band', price: 15, tag: 'GEAR' },
      { base: 'vest', price: 40, tag: 'GEAR' },
      { base: 'cargos', price: 24, tag: 'GEAR' },
      { base: 'visor', price: 45, tag: 'GEAR' },
      { base: 'coat', price: 90, tag: 'GEAR' },
      { base: 'trousers', price: 48, tag: 'GEAR' },
      { base: 'helm', price: 95, tag: 'GEAR' },
      { base: 'plate', price: 180, tag: 'GEAR' },
      { base: 'guards', price: 100, tag: 'GEAR' },
      { base: 'greaves', price: 185, tag: 'GEAR' },
    ],
    oracle: [
      { name: 'Byte Blessing', desc: 'A cosmetic glitch aura.', price: 25, tag: 'VANITY', icon: 'orb' },
      { name: 'Signal Map', desc: 'Reveals the whole map of the next floor.', price: 40, tag: 'MAP', icon: 'scroll' },
    ],
    fence: [
      { name: 'Town Scroll', desc: 'A ticket home from the Rift. Hotkey 3.', price: 30, tag: 'RECALL', icon: 'scroll' },
      { name: 'Mystery Chip', desc: 'Unidentified gear. Could be anything.', price: 50, tag: 'GAMBLE', icon: 'orb' },
    ],
  },

  vendorInfo: {
    angie: { title: "Angie's Bar", hint: 'Right-click or drag an item over to sell it.' },
    arms: { title: "Kade's Arms", hint: 'Right-click or drag an item over to sell it.' },
    armor: { title: "Rook's Armor", hint: 'Right-click or drag an item over to sell it.' },
    oracle: { title: "Nyx's Readings", hint: 'Right-click unknown gear to identify it (15 B). Others are sold.' },
    fence: { title: "Vex the Fixer", hint: 'Right-click or drag an item over to sell it.' },
  },

  init: function () {
    var T = CONFIG.TILE;
    var cols = this.cols, rows = this.rows;
    var solid = [];
    for (var y = 0; y < rows; y++) {
      solid[y] = [];
      for (var x = 0; x < cols; x++) solid[y][x] = y <= 1 || x === 0 || x === cols - 1 || y === rows - 1 ? 1 : 0;
    }
    this.solidMap = solid;

    var f = [];
    // Counters, seats and display pieces share one footprint with pathfinding.
    var add = function (kind, tx, ty, owner) {
      f.push({ kind: kind, tx: tx, ty: ty, owner: owner });
      solid[ty][tx] = 1;
    };
    for (var i = 5; i <= 14; i++) add('bar', i, 2);
    [6, 8, 12, 14].forEach(function (x) { add('stool', x, 3); });
    // Window seats and a music corner on the west side.
    [4, 5, 6, 7].forEach(function (y) { add('booth', 1, y); });
    [4, 6].forEach(function (y) {
      add('table', 2, y);
      add('chair', 3, y);
    });
    add('jukebox', 1, 10);
    add('speaker', 1, 9);
    add('speaker', 1, 11);
    add('plant', 1, 2);
    add('luckyCat', 3, 2);
    add('plant', 1, 12);
    add('plant', 20, 12);
    add('cherry', 6, 4);
    add('cherry', 14, 4);
    add('cherry', 19, 11);
    // Keep a wide east-west lane for the Rift and a clear central aisle.
    [8, 12].forEach(function (x) {
      add('table', x, 11);
      add('sofa', x, 12);
      add('sofa', x + 1, 12);
      add('stool', x + 1, 11);
    });
    add('rack', 5, 8, 'arms');
    add('counter', 6, 9, 'arms');
    add('rack', 14, 8, 'armor');
    add('counter', 13, 9, 'armor');
    add('counter', 17, 11, 'fence');
    add('rack', 16, 10, 'fence');
    add('oracle', 15, 3);
    add('plant', 16, 2);
    add('chest', 19, 2);
    // The raised base keeps the walkable path in front of the arch.
    [18, 19, 20].forEach(function (x) { add('plinth', x, 5); });
    add('gate', 19, 6);
    add('pillar', 18, 6);
    add('pillar', 20, 6);
    this.furniture = f;

    this.npcs = [
      { id: 'angie', name: 'Angie', title: 'Bartender', tx: 10, ty: 3, shop: 'angie',
        lines: ["Name's Angie. Health potions are my specialty.", 'Stock up, then take the Rift Door on the east side.'] },
      { id: 'arms', name: 'Kade', title: 'Arms Dealer', tx: 6, ty: 8, shop: 'arms',
        lines: ['Steel and plasma. Big blades swing slow.', 'Your stats gate the good gear.'] },
      { id: 'armor', name: 'Rook', title: 'Armorer', tx: 13, ty: 8, shop: 'armor',
        lines: ['Plate keeps the glitch out of your ribs.', 'Get stronger. Wear better.'] },
      { id: 'oracle', name: 'Nyx', title: 'Oracle', tx: 16, ty: 3, shop: 'oracle',
        lines: ['Unidentified code bites. I translate.', 'Fifteen Bytes a read.'] },
      { id: 'fence', name: 'Vex', title: 'Fixer', tx: 17, ty: 10, shop: 'fence',
        lines: ['Loot in. Liquidity out.', 'Scrolls, chips, silence.'] },
    ];
    this.npcs.forEach(function (n) {
      n.x = (n.tx + 0.5) * T;
      n.y = (n.ty + 0.5) * T;
      solid[n.ty][n.tx] = 1;
    });

    this.gate = { x: 19.5 * T, y: 6.5 * T };
    this.portal = { x: this.gate.x, y: this.gate.y + T };
    this.chest = { x: 19.5 * T, y: 2.5 * T };
    this.spawn = { x: 10.5 * T, y: 7 * T };
    this.riftReturn = { x: 17.8 * T, y: 7.4 * T };
  },

  isSolid: function (tx, ty) {
    if (ty < 0 || ty >= this.rows || tx < 0 || tx >= this.cols) return true;
    return this.solidMap[ty][tx] === 1;
  },

  blocked: function (cx, cy, radius) {
    var T = CONFIG.TILE;
    for (var ty = Math.floor((cy - radius) / T); ty <= Math.floor((cy + radius) / T); ty++) {
      for (var tx = Math.floor((cx - radius) / T); tx <= Math.floor((cx + radius) / T); tx++) {
        if (!this.isSolid(tx, ty)) continue;
        var nx = Math.max(tx * T, Math.min(cx, (tx + 1) * T));
        var ny = Math.max(ty * T, Math.min(cy, (ty + 1) * T));
        if ((cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < radius * radius) return true;
      }
    }
    return false;
  },

  grid: function () {
    var self = this;
    return {
      cols: this.cols,
      rows: this.rows,
      solid: function (tx, ty) { return self.isSolid(tx, ty); },
      blocked: function (x, y, r) { return self.blocked(x, y, r); },
    };
  },

  move: function (x, y, dx, dy, radius) {
    if (!this.blocked(x + dx, y, radius)) x += dx;
    if (!this.blocked(x, y + dy, radius)) y += dy;
    return { x: x, y: y };
  },

  sellValue: function (item) {
    if (!item) return 0;
    return item.identified ? (item.value || 1) : Math.max(1, Math.floor((item.value || 5) * 0.25));
  },

  /** Buy a catalog entry. Money is only taken if the purchase succeeds. */
  buy: function (entry, player) {
    if ((Meta.data.gold || 0) < entry.price) return { ok: false, msg: 'Not enough Bytes' };
    var msg = '';

    switch (entry.tag) {
      case 'GEAR': {
        var gear = makeItem(entry.base);
        if (!gear) return { ok: false, msg: 'Out of stock' };
        if (!player.addToInventory(gear)) return { ok: false, msg: 'No room in your pack for that' };
        msg = 'Bought ' + gear.name;
        break;
      }
      case 'GAMBLE': {
        var chip = rollLoot(Math.max(2, (Meta.data.deepest || 0) + 2), Math.random);
        chip.identified = false;
        chip.name = unknownName(chip);
        if (!player.addToInventory(chip)) return { ok: false, msg: 'No room in your pack for that' };
        msg = 'The chip unpacks into… ' + chip.name;
        break;
      }
      case 'POTION': player.potions += 1; msg = 'Health Potion +1'; break;
      case 'POTION3': player.potions += 3; msg = 'Health Potions +3'; break;
      case 'VIAL': player.pranaVials += 1; msg = 'Prana Vial +1'; break;
      case 'HEAL_FULL':
        if (player.hp >= player.maxHp) return { ok: false, msg: 'You are already whole' };
        player.heal(player.maxHp);
        msg = 'Mega Tonic: fully restored';
        break;
      case 'COMBO': player.heal(25); player.potions += 1; msg = 'House Special: healed, +1 potion'; break;
      case 'RECALL': player.recallScrolls += 1; msg = 'Town Scroll +1'; break;
      case 'VANITY':
        if (player.aura) return { ok: false, msg: 'You already shimmer' };
        player.aura = true;
        msg = 'A glitch aura settles on you';
        break;
      case 'MAP': player.signalMaps += 1; msg = 'Signal Map stored for your next floor'; break;
      case 'LORE': {
        var rumors = [
          'Gatekeeper Null stirs near floor 20…',
          'Heavy blades need Strength. Guns want Dexterity.',
          'Blue shrines will send you home, for a fee.',
          'The UAEC has probes nosing around the deeper floors.',
        ];
        msg = rumors[Math.floor(Math.random() * rumors.length)];
        break;
      }
      default: return { ok: false, msg: 'Not for sale' };
    }
    Meta.spendGold(entry.price);
    Meta.saveCharacter(player);
    return { ok: true, msg: msg };
  },
};

if (typeof window !== 'undefined') window.Town = Town;
