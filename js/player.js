'use strict';

/**
 * Fate-style character: STR/DEX/VIT/MAG/LCK, gear-gated by stats,
 * attack rate/power/accuracy come primarily from equipped weapon.
 */
function Player(x, y) {
  this.x = x;
  this.y = y;
  this.radius = CONFIG.PLAYER_RADIUS;
  this.baseSpeed = CONFIG.PLAYER_SPEED;

  this.level = 1;
  this.xp = 0;
  this.xpNext = xpToNext(1);
  this.unspent = 0;

  this.str = CONFIG.START_STR;
  this.dex = CONFIG.START_DEX;
  this.vit = CONFIG.START_VIT;
  this.mag = CONFIG.START_MAG;
  this.lck = CONFIG.START_LCK;

  this.equipment = { weapon: null, armor: null, pants: null, helm: null, accessory: null };
  this.inventory = [];

  this.hp = 1;
  this.maxHp = 1;
  this.iFrames = 0;
  this.dead = false;

  this.facingAngle = Math.PI * 0.25;
  this.moving = false;

  this.castT = 99;
  this.attackHitSet = new Set();
  this.resetAttack();
  this.recallScrolls = 1;
  this.potions = 2; // health potions (Angie's specialty)
  this.pranaVials = 1;
  this.signalMaps = 0;
  this.aura = false;
  this.name = 'Citizen';
  this.appearance = defaultAppearance();
  this.mana = 0;
  this.maxMana = 0;
  this.spellCd = 0;

  this.recompute();
  this.hp = this.maxHp;
  this.mana = this.maxMana;
}

function defaultAppearance() {
  return { skin: 1, hair: 1, hairColor: 0, outfit: 0, pet: 'hound' };
}

Player.prototype.recompute = function () {
  var eq = this.equipment;
  // Swapping weapons cancels a pending strike, but still costs the rest of its cycle.
  if (this.attack && this.attack.weapon !== eq.weapon) {
    this.attack = null;
    this.attackHeld = false;
  }
  var bonus = { str: 0, dex: 0, vit: 0, mag: 0, lck: 0, armor: 0, hp: 0 };

  Object.keys(eq).forEach(function (slot) {
    var it = eq[slot];
    if (!it || !it.identified) return;
    bonus.str += it.str || 0;
    bonus.dex += it.dex || 0;
    bonus.vit += it.vit || 0;
    bonus.mag += it.mag || 0;
    bonus.lck += it.lck || 0;
    bonus.armor += it.armor || 0;
    bonus.hp += it.hp || 0;
  });

  this.totalStr = this.str + bonus.str;
  this.totalDex = this.dex + bonus.dex;
  this.totalVit = this.vit + bonus.vit;
  this.totalMag = this.mag + bonus.mag;
  this.totalLck = this.lck + bonus.lck;

  this.armor = bonus.armor + Math.floor(this.totalVit * CONFIG.DEF_PER_VIT);
  this.maxHp = CONFIG.HP_BASE + Math.floor(this.totalVit * CONFIG.HP_PER_VIT) + bonus.hp + (this.level - 1) * 3;
  if (this.hp > this.maxHp) this.hp = this.maxHp;

  this.speed = this.baseSpeed * (1 + this.totalDex * 0.004);

  this.maxMana = CONFIG.MANA_BASE + Math.floor(this.totalMag * CONFIG.MANA_PER_MAG);
  if (this.mana > this.maxMana) this.mana = this.maxMana;

  // Weapon profile
  var w = eq.weapon && eq.weapon.identified ? eq.weapon : null;
  if (w && itemMeetsReqs(w, { str: this.totalStr, dex: this.totalDex, vit: this.totalVit, mag: this.totalMag })) {
    this.wpn = {
      power: w.power + Math.floor(this.totalStr * CONFIG.ATK_PER_STR * (w.kind === 'melee' ? 1 : 0.35)),
      speed: w.speed,
      comboLength: CONFIG.SWORD_STYLES[w.art] ? 5 : 3,
      accuracy: Math.min(99, w.accuracy + this.totalDex * CONFIG.ACC_PER_DEX * 0.15),
      range: w.range || (w.kind === 'ranged' ? 300 : CONFIG.FIST_RANGE),
      kind: w.kind || 'melee',
      arc: CONFIG.FIST_ARC * (w.kind === 'melee' ? (w.power > 30 ? 0.85 : 1) : 0.5),
    };
    // MAG weapons
    if (w.kind === 'ranged' && (w.req && w.req.mag > 0 || w.baseId === 'arc')) {
      this.wpn.power = w.power + Math.floor(this.totalMag * CONFIG.MAG_PER_MAG);
    }
  } else {
    // fists or unmet reqs → fists
    this.wpn = {
      power: CONFIG.FIST_POWER + Math.floor(this.totalStr * 0.5),
      speed: CONFIG.FIST_SPEED,
      accuracy: CONFIG.FIST_ACCURACY + this.totalDex * 0.2,
      range: CONFIG.FIST_RANGE,
      kind: 'melee',
      arc: CONFIG.FIST_ARC,
    };
  }

  this.critChance = Math.min(40, this.totalLck * CONFIG.CRIT_PER_LCK);
  this.dodge = Math.min(35, this.totalDex * CONFIG.DODGE_PER_DEX);
};

Player.prototype.statsForReq = function () {
  return { str: this.totalStr, dex: this.totalDex, vit: this.totalVit, mag: this.totalMag };
};

Player.prototype.canEquip = function (item) {
  if (!item) return false;
  if (!item.identified) return false;
  return itemMeetsReqs(item, this.statsForReq());
};

Player.prototype.equip = function (item) {
  if (!item || !item.identified) return { ok: false, reason: 'Identify first' };
  if (!itemMeetsReqs(item, this.statsForReq())) {
    return { ok: false, reason: 'Stats too low' };
  }
  var slot = item.slot;
  var prev = this.equipment[slot];
  this.equipment[slot] = item;
  var rest = this.inventory.filter(function (i) { return i.uid !== item.uid; });
  if (prev) {
    // the old piece goes back in the pack, into the gap if it fits there
    var gap = Bag.placed(item) && Bag.fits(rest, CONFIG.BAG_COLS, CONFIG.BAG_ROWS, prev, item.gx, item.gy, 0)
      ? { x: item.gx, y: item.gy }
      : Bag.findSpot(rest, CONFIG.BAG_COLS, CONFIG.BAG_ROWS, prev);
    if (!gap) {
      this.equipment[slot] = prev;
      return { ok: false, reason: 'No room in your pack for the old one' };
    }
    Bag.put(rest, prev, gap);
  }
  Bag.forget(item);
  this.inventory = rest;
  this.recompute();
  return { ok: true, prev: prev };
};

Player.prototype.unequip = function (slot) {
  var it = this.equipment[slot];
  if (!it) return null;
  if (!Bag.toPack(this.inventory, it)) return null;
  this.equipment[slot] = null;
  this.recompute();
  return it;
};

Player.prototype.addToInventory = function (item) {
  if (!item) return false;
  Bag.forget(item);
  return Bag.toPack(this.inventory, item);
};

Player.prototype.applyDamage = function (amount) {
  if (this.dead || this.iFrames > 0 || amount <= 0) return 0;
  // dodge
  if (Math.random() * 100 < this.dodge) {
    FX.floatText(this.x, this.y - 18, 'DODGE', '#9ed5e5');
    return 0;
  }
  var reduced = Math.max(1, Math.round(amount - this.armor * 0.35));
  this.hp = Math.max(0, this.hp - reduced);
  this.iFrames = CONFIG.PLAYER_IFRAMES;
  AudioFX.hurt();
  FX.punch(5);
  FX.whiteFlash(0.05, 'rgba(201,61,46,0.3)');
  FX.floatText(this.x, this.y - 16, '-' + reduced, '#c93d2e');
  if (this.hp <= 0) {
    this.hp = 0;
    this.dead = true;
  }
  return reduced;
};

Player.prototype.heal = function (amount) {
  if (this.dead || amount <= 0) return;
  var before = this.hp;
  this.hp = Math.min(this.maxHp, this.hp + amount);
  if (this.hp > before && typeof FX !== 'undefined') {
    FX.floatText(this.x, this.y - 20, '+' + Math.round(this.hp - before), '#00ff41');
  }
};

/** Drink one health potion. Returns true if used. */
Player.prototype.usePotion = function () {
  if (this.dead) return false;
  if ((this.potions || 0) <= 0) return false;
  if (this.hp >= this.maxHp) return false;
  this.potions -= 1;
  var amount = Math.round(this.maxHp * 0.35) + 15;
  this.heal(amount);
  if (typeof AudioFX !== 'undefined') AudioFX.pickup();
  if (typeof FX !== 'undefined') {
    FX.burst(this.x, this.y, '#00ff41', 10);
    FX.floatText(this.x, this.y - 28, 'POTION', '#00ff41');
  }
  return true;
};

Player.prototype.addXp = function (amount) {
  if (amount <= 0) return;
  this.xp += amount;
  var leveled = false;
  while (this.xp >= this.xpNext) {
    this.xp -= this.xpNext;
    this.level += 1;
    this.unspent += CONFIG.STAT_POINTS_PER_LEVEL;
    this.xpNext = xpToNext(this.level);
    this.recompute();
    this.hp = Math.min(this.maxHp, this.hp + 8);
    leveled = true;
    AudioFX.ui();
    FX.floatText(this.x, this.y - 28, 'LEVEL ' + this.level, '#cfac6a');
    FX.burst(this.x, this.y, '#cfac6a', 14);
  }
  return leveled;
};

Player.prototype.spendStat = function (stat) {
  if (this.unspent <= 0) return false;
  if (['str', 'dex', 'vit', 'mag', 'lck'].indexOf(stat) < 0) return false;
  this[stat] += 1;
  this.unspent -= 1;
  var ratio = this.hp / Math.max(1, this.maxHp);
  this.recompute();
  // keep relative hp on vit up
  if (stat === 'vit') this.hp = Math.min(this.maxHp, Math.max(1, Math.round(this.maxHp * ratio)));
  return true;
};

Player.prototype.loadFromSave = function (data) {
  if (!data) return;
  this.level = data.level || 1;
  this.xp = data.xp || 0;
  this.xpNext = xpToNext(this.level);
  this.str = data.str != null ? data.str : CONFIG.START_STR;
  this.dex = data.dex != null ? data.dex : CONFIG.START_DEX;
  this.vit = data.vit != null ? data.vit : CONFIG.START_VIT;
  this.mag = data.mag != null ? data.mag : CONFIG.START_MAG;
  this.lck = data.lck != null ? data.lck : CONFIG.START_LCK;
  this.unspent = data.unspent || 0;
  this.equipment = {
    weapon: data.equipment && data.equipment.weapon,
    armor: data.equipment && data.equipment.armor,
    pants: data.equipment?.pants || null,
    helm: data.equipment && data.equipment.helm,
    accessory: data.equipment && data.equipment.accessory,
  };
  this.inventory = Array.isArray(data.inventory) ? data.inventory.slice() : [];
  this.potions = data.potions != null ? data.potions : 2;
  this.recallScrolls = data.recallScrolls != null ? data.recallScrolls : 1;
  this.pranaVials = data.pranaVials != null ? data.pranaVials : 1;
  this.signalMaps = data.signalMaps || 0;
  this.aura = !!data.aura;
  this.name = data.name || 'Citizen';
  this.petName = data.petName || null;
  this.appearance = Object.assign(defaultAppearance(), data.appearance || {});
  var worn = Object.values(this.equipment);
  ensureUniqueUids(worn.concat(this.inventory));
  worn.concat(this.inventory).forEach(ensureLook);
  if (data.equipment && !('pants' in data.equipment)) {
    this.equipment.pants = matchingPants(this.equipment.armor);
  }
  // older saves had a plain list: lay it out, and send any overflow to the stash
  this.spilled = Bag.arrange(this.inventory, CONFIG.BAG_COLS, CONFIG.BAG_ROWS);
  this.recompute();
  this.hp = data.hp != null ? Math.min(data.hp, this.maxHp) : this.maxHp;
  this.mana = this.maxMana;
  this.dead = false;
};

Player.prototype.newCharacter = function () {
  this.level = 1;
  this.xp = 0;
  this.xpNext = xpToNext(1);
  this.unspent = 0;
  this.str = CONFIG.START_STR;
  this.dex = CONFIG.START_DEX;
  this.vit = CONFIG.START_VIT;
  this.mag = CONFIG.START_MAG;
  this.lck = CONFIG.START_LCK;
  this.equipment = {
    weapon: starterWeapon(),
    armor: starterArmor(),
    pants: makeItem('slacks'),
    helm: null,
    accessory: null,
  };
  this.inventory = [];
  this.recallScrolls = 1;
  this.potions = 2;
  this.pranaVials = 1;
  this.signalMaps = 0;
  this.aura = false;
  this.recompute();
  this.hp = this.maxHp;
  this.mana = this.maxMana;
  this.dead = false;
};

Player.prototype.resetAttack = function () {
  this.swingT = 99;
  this.swingDur = 0;
  this.swingStep = 0;
  this.attackHeld = false;
  this.attackHitSet.clear();
  this.attack = null;
};

// One clock for cadence, animation and damage. A completed cycle has no active pose.
Object.defineProperty(Player.prototype, 'attackCd', {
  get: function () { return Math.max(0, this.swingDur - this.swingT); },
});

/** Timers and regeneration; runs in town and in the Rift. */
Player.prototype.tick = function (dt) {
  if (this.iFrames > 0) this.iFrames = Math.max(0, this.iFrames - dt);
  if (this.spellCd > 0) this.spellCd = Math.max(0, this.spellCd - dt);
  this.swingT += dt;
  // Hit stop can carry the clock past the first active frame. Sound the
  // stroke once, and let a cancelled wind-up stay silent.
  if (this.isMeleeActive() && !this.attack.sounded) {
    this.attack.sounded = true;
    AudioFX.slash(this.attack.weapon?.art, this.swingStep, this.swingDur);
  }
  this.castT += dt;
  if (!this.dead) this.mana = Math.min(this.maxMana, this.mana + CONFIG.MANA_REGEN * dt);
};

/**
 * intent: { mx, my } world-space move direction, { aim } facing angle or null,
 * { attack }, { cast } booleans. Built from mouse/keyboard by control.js.
 */
Player.prototype.update = function (dt, intent, floor, spawnProjectile, enemies) {
  this.tick(dt);
  if (this.dead) return;

  var mx = intent.mx || 0;
  var my = intent.my || 0;
  this.moving = mx !== 0 || my !== 0;
  if (this.moving) {
    var len = Math.hypot(mx, my) || 1;
    mx /= len;
    my /= len;
    var dist = this.speed * dt;
    if (intent.maxStep != null) dist = Math.min(dist, intent.maxStep);
    var pos = moveWithCollision(floor, this.x, this.y, mx * dist, my * dist, this.radius);
    this.x = pos.x;
    this.y = pos.y;
    this.facingAngle = Math.atan2(my, mx);
  }
  if (intent.aim != null) this.facingAngle = intent.aim;

  // Attack rate comes from weapon speed
  if (intent.attack) this.tryAttack(spawnProjectile);
  else this.attackHeld = false;
  if (intent.cast) this.castBurst(enemies || []);
};

/** Prana Burst: a ring of energy around the player, powered by MAG. */
Player.prototype.castBurst = function (enemies) {
  if (this.dead || this.spellCd > 0) return false;
  if (this.mana < CONFIG.SPELL_COST) {
    this.spellCd = 0.5;
    FX.floatText(this.x, this.y - 24, 'Not enough Prana', '#a58bff');
    return false;
  }
  this.mana -= CONFIG.SPELL_COST;
  this.spellCd = CONFIG.SPELL_COOLDOWN;
  this.castT = 0;
  var dmg = Math.round(8 + this.totalMag * CONFIG.MAG_PER_MAG * 1.4 + this.level * 1.5);
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead) continue;
    if (Math.hypot(e.x - this.x, e.y - this.y) <= CONFIG.SPELL_RADIUS + e.radius) e.takeDamage(dmg);
  }
  AudioFX.skill();
  FX.nova(this.x, this.y, CONFIG.SPELL_RADIUS, '#8f7bff');
  return true;
};

/** Drink one Prana vial. */
Player.prototype.useVial = function () {
  if (this.dead || (this.pranaVials || 0) <= 0 || this.mana >= this.maxMana) return false;
  this.pranaVials -= 1;
  this.mana = Math.min(this.maxMana, this.mana + Math.round(this.maxMana * 0.5) + 10);
  AudioFX.pickup();
  FX.burst(this.x, this.y, '#8f7bff', 10);
  FX.floatText(this.x, this.y - 24, 'PRANA', '#a58bff');
  return true;
};

Player.prototype.tryAttack = function (spawnProjectile) {
  if (this.dead || this.attackCd > 1e-9) return;
  var w = this.wpn;
  // Carry the fraction of the frame past the last beat, never idle time.
  this.swingT = this.attackHeld ? Math.max(0, this.swingT - this.swingDur) : 0;
  this.swingDur = attackInterval(w.speed);
  this.swingStep = this.attackHeld && this.attack.kind === 'melee' && w.kind === 'melee'
    ? (this.swingStep + 1) % (w.comboLength || 3) : 0;
  this.attackHeld = true;
  this.attackHitSet.clear();
  this.attack = {
    ...w,
    weapon: this.equipment.weapon,
    crit: this.critChance,
    miss: Math.random() * 100 > w.accuracy,
  };

  if (w.kind === 'ranged') {
    fireGun(this, spawnProjectile);
  }
};

Player.prototype.isMeleeActive = function () {
  return !this.dead && this.attack?.kind === 'melee' && this.swingT >= this.swingDur * CONFIG.MELEE_START &&
    this.swingT < this.swingDur * CONFIG.MELEE_END;
};

if (typeof window !== 'undefined') {
  window.Player = Player;
  window.defaultAppearance = defaultAppearance;
}
