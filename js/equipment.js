'use strict';

/**
 * Fate-style loot: weapons have power / attackSpeed / accuracy.
 * Heavier weapons = more power, lower speed. Gear has stat requirements.
 */

var ITEM_UID = 1;

var WEAPON_BASES = [
  // Melee — power ↑ speed ↓
  { id: 'knife', name: 'Wire Knife', slot: 'weapon', kind: 'melee', power: 8, speed: 1.55, accuracy: 92, range: 34, str: 0, dex: 0, mag: 0, value: 8, minD: 1 },
  { id: 'saber', name: 'Street Saber', slot: 'weapon', kind: 'melee', power: 12, speed: 1.25, accuracy: 88, range: 40, str: 8, dex: 0, mag: 0, value: 18, minD: 1 },
  { id: 'blade', name: 'Mono Blade', slot: 'weapon', kind: 'melee', power: 18, speed: 1.05, accuracy: 84, range: 44, str: 14, dex: 6, mag: 0, value: 40, minD: 3 },
  { id: 'cleaver', name: 'Chrome Cleaver', slot: 'weapon', kind: 'melee', power: 26, speed: 0.78, accuracy: 76, range: 46, str: 22, dex: 0, mag: 0, value: 70, minD: 6 },
  { id: 'greatsword', name: 'Null Greatsword', slot: 'weapon', kind: 'melee', power: 38, speed: 0.58, accuracy: 70, range: 50, str: 32, dex: 0, mag: 0, value: 140, minD: 11 },
  { id: 'colossus', name: 'Citadel Colossus', slot: 'weapon', kind: 'melee', power: 52, speed: 0.45, accuracy: 64, range: 54, str: 44, dex: 0, mag: 0, value: 260, minD: 16 },
  // Ranged
  { id: 'pistol', name: 'Ion Pistol', slot: 'weapon', kind: 'ranged', power: 10, speed: 1.35, accuracy: 90, range: 280, str: 0, dex: 8, mag: 0, value: 20, minD: 1 },
  { id: 'rifle', name: 'Pulse Rifle', slot: 'weapon', kind: 'ranged', power: 16, speed: 1.0, accuracy: 86, range: 360, str: 0, dex: 14, mag: 4, value: 45, minD: 4 },
  { id: 'cannon', name: 'Rail Cannon', slot: 'weapon', kind: 'ranged', power: 28, speed: 0.65, accuracy: 78, range: 420, str: 10, dex: 24, mag: 0, value: 110, minD: 9 },
  { id: 'arc', name: 'Prana Arc', slot: 'weapon', kind: 'ranged', power: 22, speed: 0.9, accuracy: 82, range: 340, str: 0, dex: 12, mag: 18, value: 95, minD: 8 },
];

var ARMOR_BASES = [
  { id: 'rags', name: 'Street Rags', slot: 'armor', armor: 2, hp: 5, str: 0, dex: 0, vit: 0, value: 6, minD: 1 },
  { id: 'vest', name: 'Mesh Vest', slot: 'armor', armor: 5, hp: 12, str: 6, dex: 0, vit: 8, value: 28, minD: 2 },
  { id: 'coat', name: 'Rift Coat', slot: 'armor', armor: 9, hp: 20, str: 12, dex: 8, vit: 14, value: 65, minD: 5 },
  { id: 'plate', name: 'Citadel Plate', slot: 'armor', armor: 16, hp: 35, str: 24, dex: 0, vit: 22, value: 150, minD: 10 },
  { id: 'aegis', name: 'Null Aegis', slot: 'armor', armor: 24, hp: 50, str: 36, dex: 0, vit: 30, value: 280, minD: 15 },
];

var PANTS_BASES = [
  { id: 'slacks', name: 'Street Pants', slot: 'pants', armor: 1, hp: 2, value: 5, minD: 1 },
  { id: 'cargos', name: 'Field Pants', slot: 'pants', armor: 2, hp: 5, vit: 7, value: 16, minD: 2 },
  { id: 'trousers', name: 'Rift Trousers', slot: 'pants', armor: 3, hp: 8, dex: 8, vit: 10, value: 34, minD: 5 },
  { id: 'guards', name: 'Leg Guards', slot: 'pants', armor: 5, hp: 12, str: 16, vit: 14, value: 72, minD: 10 },
  { id: 'greaves', name: 'Heavy Greaves', slot: 'pants', armor: 8, hp: 16, str: 24, vit: 22, value: 135, minD: 15 },
];

var HELM_BASES = [
  { id: 'band', name: 'Signal Band', slot: 'helm', armor: 1, hp: 0, mag: 0, dex: 0, value: 8, minD: 1 },
  { id: 'visor', name: 'Neon Visor', slot: 'helm', armor: 3, hp: 4, mag: 0, dex: 8, value: 25, minD: 2 },
  { id: 'helm', name: 'Rift Helm', slot: 'helm', armor: 6, hp: 10, mag: 0, str: 12, vit: 10, value: 55, minD: 5 },
  { id: 'crown', name: 'Crown of Bytes', slot: 'helm', armor: 8, hp: 8, mag: 16, dex: 10, value: 120, minD: 10 },
];

var ACC_BASES = [
  { id: 'ring', name: 'Byte Ring', slot: 'accessory', lck: 3, value: 20, minD: 1 },
  { id: 'charm', name: 'Swift Charm', slot: 'accessory', dex: 4, value: 30, minD: 3 },
  { id: 'belt', name: 'Power Belt', slot: 'accessory', str: 5, value: 35, minD: 4 },
  { id: 'core', name: 'Prana Core', slot: 'accessory', mag: 6, value: 50, minD: 6 },
  { id: 'idol', name: 'Luck Idol', slot: 'accessory', lck: 8, value: 90, minD: 11 },
];

var PREFIXES = [
  { name: 'Cracked', mult: { power: 0.85, armor: 0.85 }, value: 0.6, w: 8 },
  { name: 'Worn', mult: { power: 0.92, armor: 0.92 }, value: 0.75, w: 10 },
  { name: '', mult: {}, value: 1, w: 20 },
  { name: 'Sharp', mult: { power: 1.12, accuracy: 1.05 }, value: 1.3, w: 8 },
  { name: 'Swift', mult: { speed: 1.15, power: 0.95 }, value: 1.25, w: 7 },
  { name: 'Balanced', mult: { accuracy: 1.1, speed: 1.05 }, value: 1.35, w: 6 },
  { name: 'Heavy', mult: { power: 1.2, speed: 0.85 }, value: 1.3, w: 6 },
  { name: 'Precise', mult: { accuracy: 1.18 }, value: 1.4, w: 5 },
  { name: 'Overclocked', mult: { power: 1.15, speed: 1.1 }, value: 1.6, w: 3 },
  { name: 'Legendary', mult: { power: 1.35, speed: 1.1, accuracy: 1.1, armor: 1.3 }, value: 2.4, w: 1 },
];

// Unique across page loads: saved items must never share an id with new ones.
function _uid() {
  return 'i' + Date.now().toString(36) + '-' + (ITEM_UID++) + '-' + Math.floor(Math.random() * 1e6).toString(36);
}

/** Give any duplicated/missing ids (older saves) a fresh one. */
function ensureUniqueUids(items) {
  var seen = {};
  (items || []).forEach(function (it) {
    if (!it) return;
    if (!it.uid || seen[it.uid]) it.uid = _uid();
    seen[it.uid] = true;
  });
}

/** A plain, identified item of a known base (vendor stock). */
function makeItem(baseId, lookIndex) {
  var all = WEAPON_BASES.concat(ARMOR_BASES, PANTS_BASES, HELM_BASES, ACC_BASES);
  for (var i = 0; i < all.length; i++) {
    if (all[i].id === baseId) {
      var item = _applyPrefix(all[i], PREFIXES[2], 1, function () { return 0.5; });
      var looks = lookList(baseId);
      if (looks) applyLook(item, looks[(lookIndex || 0) % looks.length]);
      item.identified = true;
      item.name = item.trueName;
      return item;
    }
  }
  return null;
}

function _pickWeighted(list, rng) {
  var total = 0;
  for (var i = 0; i < list.length; i++) total += list[i].w || 1;
  var roll = rng() * total;
  for (var j = 0; j < list.length; j++) {
    roll -= list[j].w || 1;
    if (roll <= 0) return list[j];
  }
  return list[list.length - 1];
}

function _pickBase(bases, depth, rng) {
  var eligible = bases.filter(function (b) { return (b.minD || 1) <= depth; });
  if (!eligible.length) eligible = bases.slice(0, 1);
  // Prefer higher minD slightly as depth grows
  var weights = eligible.map(function (b) {
    return { b: b, w: 1 + Math.max(0, depth - (b.minD || 1)) };
  });
  var total = 0;
  for (var i = 0; i < weights.length; i++) total += weights[i].w;
  var roll = rng() * total;
  for (var j = 0; j < weights.length; j++) {
    roll -= weights[j].w;
    if (roll <= 0) return weights[j].b;
  }
  return eligible[eligible.length - 1];
}

function _applyPrefix(base, prefix, depth, rng) {
  var item = {
    uid: _uid(),
    baseId: base.id,
    slot: base.slot,
    kind: base.kind || null,
    identified: rng() > 0.35 || depth <= 2, // deeper = more unidentified
    cursed: false,
    req: {
      str: base.str || 0,
      dex: base.dex || 0,
      vit: base.vit || 0,
      mag: base.mag || 0,
    },
    // raw rolled stats
    power: base.power || 0,
    speed: base.speed || 0,
    accuracy: base.accuracy || 0,
    range: base.range || 0,
    armor: base.armor || 0,
    hp: base.hp || 0,
    str: base.strBonus || 0,
    dex: base.dexBonus || 0,
    vit: base.vitBonus || 0,
    mag: base.magBonus || 0,
    lck: base.lck || 0,
    value: base.value || 10,
    prefix: prefix.name || '',
    depth: depth,
  };

  // Accessory flat stats from base
  if (base.slot === 'accessory') {
    item.str = base.str || 0;
    item.dex = base.dex || 0;
    item.vit = base.vit || 0;
    item.mag = base.mag || 0;
    item.lck = base.lck || 0;
    item.req = { str: 0, dex: 0, vit: 0, mag: 0 };
  }

  // Depth bonus
  var depthBonus = 1 + (depth - 1) * 0.04;
  if (item.power) item.power = Math.round(item.power * depthBonus * (0.92 + rng() * 0.16));
  if (item.armor) item.armor = Math.round(item.armor * depthBonus * (0.92 + rng() * 0.16));
  if (item.hp) item.hp = Math.round(item.hp * depthBonus);

  var m = prefix.mult || {};
  if (m.power && item.power) item.power = Math.round(item.power * m.power);
  if (m.speed && item.speed) item.speed = Math.round(item.speed * m.speed * 100) / 100;
  if (m.accuracy && item.accuracy) item.accuracy = Math.min(99, Math.round(item.accuracy * m.accuracy));
  if (m.armor && item.armor) item.armor = Math.round(item.armor * m.armor);

  // Stat walls scale slightly with power
  if (item.slot === 'weapon' && item.kind === 'melee' && item.req.str > 0) {
    item.req.str = Math.round(item.req.str * (0.9 + depth * 0.02));
  }
  if (item.slot === 'weapon' && item.kind === 'ranged' && item.req.dex > 0) {
    item.req.dex = Math.round(item.req.dex * (0.9 + depth * 0.02));
  }

  item.value = Math.max(1, Math.round((base.value || 10) * (prefix.value || 1) * depthBonus * (0.8 + rng() * 0.5)));

  item.trueName = (prefix.name ? prefix.name + ' ' : '') + base.name;
  item.name = item.identified ? item.trueName : unknownName(item);
  var looks = lookList(item.baseId);
  if (looks) applyLook(item, looks[Math.floor(rng() * looks.length) % looks.length]);

  return item;
}

function unknownName(item) {
  return 'Unidentified ' + ({ weapon: 'Weapon', armor: 'Armor', pants: 'Pants', helm: 'Helm' }[item.slot] || 'Charm');
}

function lookList(baseId) {
  return typeof ITEM_LOOKS !== 'undefined' ? ITEM_LOOKS[baseId] : null;
}

/** Give an item its NeoTokyo art and matching name. */
function applyLook(item, look) {
  item.art = look.art;
  item.trueName = (item.prefix ? item.prefix + ' ' : '') + look.name;
  if (item.identified) item.name = item.trueName;
}

/** Items from older saves get a look picked from their id, so it stays put. */
function ensureLook(item) {
  if (!item) return item;
  if (item.starter && item.slot === 'armor') {
    applyLook(item, { art: 'cloth/0', name: 'Citizen Harness' });
    return item;
  }
  var looks = lookList(item.baseId);
  if (!looks) return item;
  var current = looks.find(function (l) { return l.art === item.art; });
  if (current) {
    // Refresh the display name on existing gear without rerolling it or identifying it.
    applyLook(item, current);
    return item;
  }
  var hash = 0;
  var id = String(item.uid);
  for (var i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  applyLook(item, looks[hash % looks.length]);
  return item;
}

/** Roll a random item appropriate for dungeon depth. */
function rollLoot(depth, rng) {
  rng = rng || Math.random;
  if (typeof rng !== 'function') rng = Math.random;
  var roll = rng();
  var bases;
  if (roll < 0.42) bases = WEAPON_BASES;
  else if (roll < 0.60) bases = ARMOR_BASES;
  else if (roll < 0.72) bases = PANTS_BASES;
  else if (roll < 0.9) bases = HELM_BASES;
  else bases = ACC_BASES;

  var base = _pickBase(bases, depth, rng);
  var prefix = _pickWeighted(PREFIXES, rng);
  // Legendary only deeper
  if (prefix.name === 'Legendary' && depth < 8) {
    prefix = PREFIXES[2];
  }
  return _applyPrefix(base, prefix, depth, rng);
}

// The speed stat is attacks per second. Use the same interval for play and tooltips.
function attackInterval(speed) {
  return 1 / Math.max(0.25, speed);
}

function starterWeapon() {
  return _applyPrefix(WEAPON_BASES[1], PREFIXES[2], 1, function () { return 0.4; });
}

function starterArmor() {
  var shirt = _applyPrefix(ARMOR_BASES[0], PREFIXES[2], 1, function () { return 0.4; });
  shirt.starter = true; // keeps the clothes colour chosen at character creation
  return ensureLook(shirt);
}

// Old outfits retain their rolled stats on the top. Grant only the matching
// appearance below the belt, without duplicating stats, value or affixes.
function matchingPants(top) {
  if (!top || !top.identified || !top.art) return null;
  var art = top.art.replace('cloth/', 'pants/');
  for (var base of PANTS_BASES) {
    var looks = lookList(base.id);
    var index = looks ? looks.findIndex(function (look) { return look.art === art; }) : -1;
    if (index < 0) continue;
    var pants = makeItem(base.id, index);
    pants.armor = pants.hp = 0;
    pants.value = 1;
    pants.req = {};
    pants.starter = true;
    return pants;
  }
  return null;
}

function itemMeetsReqs(item, stats) {
  if (!item || !item.req) return true;
  var r = item.req;
  return (
    (stats.str || 0) >= (r.str || 0) &&
    (stats.dex || 0) >= (r.dex || 0) &&
    (stats.vit || 0) >= (r.vit || 0) &&
    (stats.mag || 0) >= (r.mag || 0)
  );
}

function identifyItem(item) {
  if (!item || item.identified) return item;
  item.identified = true;
  item.name = item.trueName;
  return item;
}

function itemSummary(item) {
  if (!item) return '—';
  if (!item.identified) return item.name + '  [??]';
  if (item.slot === 'weapon') {
    return item.name + '  PWR ' + item.power + '  SPD ' + item.speed.toFixed(2) + '  ACC ' + item.accuracy +
      (item.req && (item.req.str || item.req.dex) ? '  Req S' + (item.req.str || 0) + '/D' + (item.req.dex || 0) : '');
  }
  if (item.slot === 'armor' || item.slot === 'pants' || item.slot === 'helm') {
    return item.name + '  ARM ' + item.armor + (item.hp ? '  HP+' + item.hp : '') +
      (item.req && (item.req.str || item.req.vit) ? '  Req S' + (item.req.str || 0) + '/V' + (item.req.vit || 0) : '');
  }
  return item.name + (item.str ? ' STR+' + item.str : '') + (item.dex ? ' DEX+' + item.dex : '') +
    (item.mag ? ' MAG+' + item.mag : '') + (item.lck ? ' LCK+' + item.lck : '');
}

function serializeItem(item) {
  if (!item) return null;
  return JSON.parse(JSON.stringify(item));
}

function serializeItems(arr) {
  return (arr || []).map(serializeItem);
}

if (typeof window !== 'undefined') {
  window.rollLoot = rollLoot;
  window.starterWeapon = starterWeapon;
  window.starterArmor = starterArmor;
  window.makeItem = makeItem;
  window.ensureLook = ensureLook;
  window.unknownName = unknownName;
  window.ensureUniqueUids = ensureUniqueUids;
  window.itemMeetsReqs = itemMeetsReqs;
  window.identifyItem = identifyItem;
  window.itemSummary = itemSummary;
  window.serializeItem = serializeItem;
  window.serializeItems = serializeItems;
}
