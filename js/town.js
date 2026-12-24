'use strict';

/**
 * Citadel Edge. The same rectangles define the walking grid, deck meshes,
 * railings, wayfinding and map. Coordinates in tiles, end edges exclusive.
 */
var Town = {
  cols: 40,
  rows: 26,
  areas: [
    {id:'pub',name:"Angie's Pub",x:5,y:1,w:12,h:8,ink:'#ff679d'},
    {id:'arms',name:'SpaceLlama’s Arms',x:21,y:1,w:7,h:4,ink:'#ffab53',outdoor:true},
    {id:'armor',name:'Shibuya Mall',x:30,y:1,w:7,h:4,ink:'#63caff',outdoor:true},
    {id:'plaza',name:'Citizen Plaza',x:9,y:11,w:8,h:6,ink:'#75d9ff'},
    {id:'lab',name:'Rift Lab',x:20,y:11,w:11,h:7,ink:'#40f2dc'},
    {id:'library',name:'Citizen Library',x:1,y:11,w:6,h:7,ink:'#f5bf7b'},
    {id:'bazaar',name:'Black Market',x:7,y:20,w:9,h:5,ink:'#79e5ac'},
    {id:'market',name:'Market Street',x:18,y:5,w:21,h:4,ink:'#ffbb64',outdoor:true},
    {id:'turn',name:'Market Walk',x:17,y:11,w:3,h:2,ink:'#ffbb64',link:true},
    {id:'approach',name:'Market Walk',x:18,y:9,w:2,h:2,ink:'#ffbb64',link:true},
    {id:'overlook',name:'East Overlook',x:35,y:9,w:4,h:8,ink:'#80baff',outdoor:true},
    {id:'return',name:'Lab Walk',x:31,y:14,w:4,h:3,ink:'#40f2dc',link:true},
    {id:'north',name:'Pub Walk',x:10,y:9,w:3,h:2,ink:'#ff679d',link:true},
    {id:'east',name:'Lab Bridge',x:17,y:13,w:3,h:2,ink:'#40f2dc',link:true},
    {id:'west',name:'Library Walk',x:7,y:13,w:2,h:2,ink:'#f5bf7b',link:true},
    {id:'south',name:'Market Alley',x:10,y:17,w:3,h:3,ink:'#79e5ac',link:true},
  ],
  areaAt: function (tx,ty) {
    return this.areas.find(a => tx>=a.x && tx<a.x+a.w && ty>=a.y && ty<a.y+a.h);
  },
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
      { name: 'Town Scroll', desc: 'A ticket home from the Rift. Hotkey 3.', price: 30, tag: 'RECALL', icon: 'scroll' },
    ],
    arms: [
      { base: 'knife', price: 12, tag: 'GEAR', commonUntil: 8 },
      { base: 'saber', price: 28, tag: 'GEAR', commonUntil: 12 },
      { base: 'pistol', price: 35, tag: 'GEAR' },
      { base: 'blade', price: 80, tag: 'GEAR' },
      { base: 'rifle', price: 95, tag: 'GEAR' },
      { base: 'cannon', price: 160, tag: 'GEAR' },
      { base: 'cleaver', price: 110, tag: 'GEAR' },
      { base: 'arc', price: 190, tag: 'GEAR' },
      { base: 'greatsword', price: 250, tag: 'GEAR' },
      { base: 'colossus', price: 400, tag: 'GEAR' },
    ],
    armor: [
      { base: 'rags', price: 10, tag: 'GEAR', commonUntil: 8 },
      { base: 'slacks', price: 8, tag: 'GEAR', commonUntil: 8 },
      { base: 'band', price: 15, tag: 'GEAR', commonUntil: 8 },
      { base: 'vest', price: 40, tag: 'GEAR' },
      { base: 'cargos', price: 24, tag: 'GEAR' },
      { base: 'visor', price: 45, tag: 'GEAR' },
      { base: 'coat', price: 90, tag: 'GEAR' },
      { base: 'trousers', price: 48, tag: 'GEAR' },
      { base: 'helm', price: 95, tag: 'GEAR' },
      { base: 'plate', price: 180, tag: 'GEAR' },
      { base: 'guards', price: 100, tag: 'GEAR' },
      { base: 'greaves', price: 185, tag: 'GEAR' },
      { base: 'crown', price: 170, tag: 'GEAR' },
      { base: 'aegis', price: 420, tag: 'GEAR' },
    ],
    oracle: [
      { name: 'Byte Blessing', desc: 'A cosmetic glitch aura.', price: 25, tag: 'VANITY', icon: 'orb' },
      { name: 'Signal Map', desc: 'Reveals the whole map of the next floor.', price: 40, tag: 'MAP', icon: 'scroll' },
      { tag: 'CHIP', grade: 1 },
      { tag: 'CHIP', grade: 2 },
      { tag: 'CHIP', grade: 3 },
    ],
    fence: Array.from({length: 9}, () => ({tag: 'GAMBLE'})),
  },

  vendorInfo: {
    angie: { title: 'The Whisperer · Bar', hint: 'Right-click or drag an item over to sell it.' },
    arms: { title: 'SpaceLlama · Weapons', hint: 'Right-click or drag an item over to sell it.' },
    ktrap: { title: 'Ktrap · Weapons', hint: 'Right-click a weapon in your pack or drag it over to sell.' },
    armor: { title: 'Shibuya Mall · Crasher', hint: 'Right-click or drag an item over to sell it.' },
    oracle: { title: 'Seize · Lore Master', hint: 'Right-click unknown gear to identify it. Known gear will sell.' },
    fence: { title: 'WhiteCoco · Black Market', hint: 'Buy a gray item to reveal it. Right-click your gear to sell.' },
  },

  init: function () {
    var T = CONFIG.TILE;
    var cols = this.cols, rows = this.rows;
    const solid = Array.from({length:rows},()=>Array(cols).fill(1));
    for(const {x,y,w,h} of this.areas){
      for(let row=y;row<y+h;row++)solid[row].fill(0,x,x+w);
    }
    this.solidMap = solid;

    const f = [];
    function add(kind,tx,ty,owner) {
      f.push({kind,tx,ty,owner});
      solid[ty][tx] = 1;
    }
    // The shelf row behind the bar is reserved for The Whisperer.
    solid[1].fill(1,5,17);
    for(let x=8;x<=13;x++)add('bar',x,2);
    for(const x of [8,9,12,13])add('stool',x,3);
    for(const x of [7,14])add('hologram',x,2);
    for(const y of [4,5,6,7])add('booth',5,y);
    for(const y of [4,7]){
      add('table',6,y);
      add('chair',7,y);
    }
    add('plant',5,2);
    add('plant',16,2);
    add('table',14,7);
    add('sofa',14,8);
    add('sofa',15,8);
    add('stool',15,7);

    // Two freestanding street stalls. Keep both ends of the lane open.
    for (const [id,x,side] of [['arms',24,-1],['armor',33,1]]) {
      solid[1].fill(1,x-2,x+3);
      add('rack',x+2*side,3,id);
      add('counter',x,4,id);
      add('case',x-side,4,id);
      add('case',x-2*side,3,id);
      for (const k of [-3,3]) add('lamp',x+k,4,id);
    }
    for(const [x,y] of [[18,5],[38,5],[38,16],[35,10]])add('lamp',x,y);
    for(const [x,y] of [[19,5],[37,5],[38,10],[38,14],[35,11]])add('plant',x,y);
    for(const y of [11,12,13])add('bench',38,y);

    // Plaza-facing side wall, south of the two-tile bridge entrance.
    add('terminal',20,16,'enchanter');
    add('chest',25,12);
    for(const x of [20,23,26,30])add('server',x,11);
    for(const x of [27,28,29])add('plinth',x,12);
    add('gate',28,13);
    add('pillar',27,13);
    add('pillar',29,13);

    solid[11].fill(1,1,7);
    for(let y=12;y<18;y++)solid[y][1]=1;
    add('lectern',2,13);
    for(const [x,y] of [[2,16],[3,16],[6,12],[6,17]])add('books',x,y);
    add('chair',3,17);
    for(const [x,y] of [[7,20],[8,20],[7,21],[7,23],[9,21],[8,24],[14,24],[15,23],[15,20],[14,22]])add('case',x,y,'fence');
    for(const [x,y] of [[7,22],[8,21],[15,21],[15,22]])add('locker',x,y);
    add('counter',12,22,'fence');
    add('rack',13,21,'fence');
    add('stock',8,23);
    for(const [x,y] of [[9,11],[9,16],[16,16]])add('beacon',x,y);
    this.furniture = f;

    this.npcs = [
      { id: 'angie', citizen: 3825, name: 'The Whisperer', title: 'Bartender', tx: 10, ty: 1, shop: 'angie',
        lines: ['Keep your voice down. Half this bar is listening.', 'Potions, Prana, a scroll to get you home. What’ll it be?'] },
      { id: 'arms', citizen: 2224, name: 'SpaceLlama', title: 'Arms Dealer', tx: 24, ty: 3, shop: 'arms',
        lines: ['Steel and plasma. Big blades swing slow.', 'Check the effects before you buy. Some hits can restore Integrity.'] },
      { id: 'armor', citizen: 2957, name: 'Crasher', title: 'Armorer', tx: 33, ty: 3, shop: 'armor',
        lines: ['Plate keeps the glitch out of your ribs.', 'Hover over a piece to see every bonus and penalty.'] },
      { id: 'oracle', citizen: 3887, name: 'Seize', title: 'Lore Master', tx: 3, ty: 13, shop: 'oracle',
        lines: ['These books record every maker’s mark in Neo Tokyo. Show me yours and I’ll tell you what it does.', 'Right-click unknown gear to identify it. I also sell chips for your sockets.'] },
      { id: 'fence', citizen: 4000, name: 'WhiteCoco', title: 'Black Market', tx: 12, ty: 21, shop: 'fence',
        lines: ['The seals stay on until you pay. No names, no receipts.', 'Pick a piece. I’ll crack it open and show you what you got.'] },
      { id: 'enchanter', citizen: 1, name: 'Thrasher', title: 'Enchanter', tx: 21, ty: 16, service: 'enchant',
        lines: ['See those traces on the screen? That’s the firmware running through your gear.',
          'I can hack it for you. Once I write the patch, there’s no going back.'] },
    ];
    for(const [slot,[tx,ty]] of [[7,5],[14,5],[9,7]].entries()){
      this.npcs.push({id:'visitor'+slot,slot,tx,ty,name:'Citizen',title:'Quest'});
    }
    this.npcs.forEach(function (n) {
      n.portrait = 'assets/portraits/' + (n.citizen ? 'citizen-' + n.citizen : n.id) + '.png';
      n.x = (n.tx + 0.5) * T;
      n.y = (n.ty + 0.5) * T;
      if (n.id === 'angie') {
        // Stand between the bottle shelves and the bar. Serve across the counter.
        n.y += .32*T;
        n.counter = { x:n.x, y:(n.ty + 1.5)*T };
      }
      const counter = f.find(piece => piece.owner === n.id && piece.kind === 'counter');
      if (counter && (n.id === 'arms' || n.id === 'armor')) {
        n.counter = {x:(counter.tx+.5)*T, y:(counter.ty+.5)*T};
      }
      const terminal = f.find(piece => piece.owner === n.id && piece.kind === 'terminal');
      if (terminal) {
        n.terminal = { x:(terminal.tx + .5)*T, y:(terminal.ty + .5)*T };
        // Stand within reach of the keyboard without blocking the screen.
        n.x -= .13*T;
        n.y += .18*T;
      }
      solid[n.ty][n.tx] = 1;
    });

    const fixture=kind=>{
      const pos=f.find(obj=>obj.kind===kind);
      return {x:(pos.tx+.5)*T,y:(pos.ty+.5)*T};
    };
    this.gate=fixture('gate');
    this.portal={x:this.gate.x,y:this.gate.y+T};
    this.chest=fixture('chest');
    this.spawn={x:13*T,y:14*T};
    this.riftReturn={x:26.5*T,y:15.5*T};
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

  // Preview on a copy so the real item stays hidden until payment succeeds.
  identificationQuote: function (item) {
    if (!item || item.identified) return null;
    const revealed = identifyItem({ ...item });
    const base = itemEffectBand(revealed).fee;
    const multiplier = CONFIG.IDENTIFY_RATES[Rarity.of(revealed)];
    return { base, multiplier, cost: base * multiplier };
  },

  identificationCost: function (item) {
    return Town.identificationQuote(item)?.cost ?? 0;
  },

  // The list price includes the base stats and one roll. Charge for extra
  // positive rolls by rarity and strength. Penalties never increase the bill.
  dealerPrice: function (base, item) {
    const rates = { Common: 10, Rare: 18, Epic: 30, Legendary: 50 };
    const premiums = item.mods.filter(m => m.value > 0).map(({key, value}) =>
      rates[Circuit.modRarity(key)] * value / Circuit.stats[key][3]);
    if (premiums.length < 2) return base;
    // Inspected dealer stock is priced on buffs alone.
    const buffs = itemEffects(item).filter(line => line.value > 0).length;
    const band = CONFIG.EFFECT_BANDS.findLast(b => buffs >= b.min);
    const extra = premiums.reduce((sum, n) => sum + n, 0) - Math.min(...premiums);
    return base + Math.round(extra) + (band.min > 1 ? band.fee : 0);
  },

  // Stable per character and dive. Reopening, reloading or changing equipment
  // must not change a price or let the player reroll a hidden offer.
  stock: function (shop, player, floorSeed) {
    const level = Math.max(1, player.level || 1);
    const seed = Meta.data.shopSeed ^ Math.imul(Meta.data.dives || 0, 0x9e3779b1);
    const travelling = shop === 'ktrap';
    const catalog = travelling ? this.catalogs.arms : this.catalogs[shop];
    const rng = mulberry32(seed ^ (travelling ? floorSeed ^ 1467 : {arms: 17, armor: 31, fence: 53, oracle: 71}[shop]));
    // Keep the price draws independent of loot, including duplicate retries.
    const market = mulberry32(seed ^ 0x564558);
    const vendor = { totalLck: 0, mods: {quality: 0} };
    let offers = [];
    const seen = new Set();
    for (const [index, entry] of catalog.entries()) {
      const key = `${shop}:${index}`;
      const offer = { ...entry, shop, index, key, batch: `${seed}:${level}` };
      if (entry.tag === 'GEAR') {
        const baseId = entry.base;
        const looks = lookList(baseId) || [];
        const choices = looks.filter(({art}) => {
          const tier = Rarity.info({baseId, art});
          // Equipment dealers cap at Epic. WhiteCoco rolls separately.
          if (tier.name === 'Legendary') return false;
          if (entry.commonUntil && tier.name === 'Common' && level > entry.commonUntil) return false;
          return tier.minDepth <= level;
        });
        if (!choices.length) continue;
        const look = choices[Math.floor(rng() * choices.length)];
        const item = makeItem(baseId, looks.indexOf(look));
        const unlock = Rarity.info(item).minDepth;
        offer.gear = item;
        // Prefer recently unlocked gear while rotating older stock.
        offer.priority = unlock + rng() * 10;
      } else if (entry.tag === 'CHIP') {
        const available = Chips.ids.filter(id => !seen.has(id));
        const id = available[Math.floor(rng()*available.length)];
        seen.add(id);
        const grade = Math.min(entry.grade, level >= 15 ? 3 : level >= 6 ? 2 : 1);
        offer.gear = Chips.make(id, grade);
        offer.price = Chips.prices[grade-1];
      } else if (entry.tag === 'GAMBLE') {
        const {minFactor, maxFactor, budgetLimit} = CONFIG.GAMBLE;
        const factor = minFactor + market() * (maxFactor - minFactor);
        const quote = base => Math.round(base.value * factor);
        // Budget offers draw from the lower tiers. More expensive pieces
        // can still roll any unlocked tier. Never price a hidden effect.
        const eligible = (base, tier) => tier === 'Common' || tier === 'Rare' || quote(base) > budgetLimit;
        let item;
        for (let attempt = 0; attempt < 12; attempt++) {
          item = rollLoot(level, rng, level, eligible);
          if (!seen.has(item.art || item.baseId)) break;
        }
        seen.add(item.art || item.baseId);
        // Use the hidden loot pool, including high rolls. Buying reveals
        // this exact roll immediately, with no second fee at Seize.
        item.identified = false;
        item.name = unknownName(item);
        Circuit.rollMods(item, vendor, level, rng);
        offer.gear = item;
        offer.price = quote(EQUIPMENT_BASES.get(item.baseId));
      }
      if (offer.gear) offer.gear.value = Math.min(offer.gear.value, offer.price);
      offers.push(offer);
    }
    // Reserve one of SpaceLlama's six slots for a second roll on half of restocks.
    const repeatWeapon = shop === 'arms' && rng() >= 0.5;
    const limit = { arms: repeatWeapon ? 5 : 6, armor: 10, ktrap: 4 }[shop];
    if (limit && offers.length > limit) {
      offers.sort((a,b) => b.priority - a.priority);
      // Keep at least one of each available weapon family or armour slot.
      const selected = new Map();
      for (const offer of offers) {
        const family = offer.gear.kind || offer.gear.slot;
        if (!selected.has(family)) selected.set(family, offer);
      }
      const keep = new Set(selected.values());
      for (const offer of offers) if (keep.size < limit) keep.add(offer);
      offers = [...keep].sort((a,b) => a.index - b.index);
    }
    if (limit && offers.length) {
      // Roll after selection so each dealer actually displays a multi-roll
      // piece. Keep one inexpensive starter choice at the listed price.
      const basic = offers.reduce((a, b) => a.price < b.price ? a : b);
      let original, variant;
      if (repeatWeapon) {
        original = offers[Math.floor(rng() * offers.length)];
        const index = this.catalogs.arms.length + original.index;
        const look = lookList(original.base).findIndex(l => l.art === original.gear.art);
        const gear = makeItem(original.base, look);
        gear.value = original.gear.value;
        variant = { ...original, index, key: `arms:${index}`, gear };
        offers.push(variant);
      }
      const choices = offers.filter(o => o !== basic);
      const featured = choices[Math.floor(rng() * choices.length)];
      for (const offer of offers) {
        const starter = offer === basic && offer.gear.rarity === 'Common';
        Circuit.rollMods(offer.gear, vendor, level, rng, offer === featured ? 2 : 1, starter ? 1 : 8);
        // The second copy must change at least one stat, even if the rolls
        // happen to pick the same effects in a different order.
        if (offer === variant) {
          const mods = offer.gear.mods;
          if (mods.every(m => original.gear.mods.some(other => other.key === m.key))) {
            mods[0] = Circuit.drawMods(Circuit.modifierPool(original.gear), level, 1, rng)[0];
          }
        }
        offer.price = this.dealerPrice(offer.price, offer.gear);
      }
    }
    // Scale the finished quote once. WhiteCoco's eligibility check and the item's
    // resale value stay tied to the original quote, even at high levels.
    const scale = 1 + (level - 1) * CONFIG.GEAR_PRICE_PER_LEVEL;
    for (const offer of offers) {
      if (offer.tag === 'GEAR' || offer.tag === 'GAMBLE') offer.price = Math.round(offer.price * scale);
    }
    return offers;
  },

  /** Recheck availability and use the shop's own price and roll at checkout. */
  buy: function (request, player) {
    const missing = { ok: false, msg: 'Out of stock' };
    if (!request) return missing;
    const shop = request.shop || Object.keys(this.catalogs).find(s => this.catalogs[s].includes(request));
    if (!Object.hasOwn(this.catalogs, shop)) return missing;
    const index = request.shop ? request.index : this.catalogs[shop].indexOf(request);
    const entry = this.stock(shop, player).find(o => o.index === index);
    if (!entry || (request.shop && entry.batch !== request.batch) ||
        Meta.data.soldStock?.includes(entry.key)) return missing;
    if ((Meta.data.gold || 0) < entry.price) return { ok: false, msg: 'Not enough Bytes' };
    var msg = '';

    switch (entry.tag) {
      case 'CHIP':
      case 'GAMBLE':
      case 'GEAR': {
        if (!player.addToInventory(entry.gear)) return { ok: false, msg: 'No room in your pack for that' };
        if (entry.tag === 'GAMBLE') identifyItem(entry.gear);
        (Meta.data.soldStock ??= []).push(entry.key);
        msg = (entry.tag === 'GAMBLE' ? 'Revealed ' : 'Bought ') + entry.gear.name;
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
          'The UAEC route crosses floor 30. Look for their signal there.',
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
    return { ok: true, msg, item: entry.gear };
  },
};

if (typeof window !== 'undefined') window.Town = Town;
