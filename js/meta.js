'use strict';

/**
 * Persistent character + town stash (Fate-style).
 * Character survives between dives; death loses bag loot from the dive.
 */

var Meta = {
  data: null,

  defaultData: function () {
    return {
      version: 1,
      gold: 50, // Bytes in town
      deepest: 0,
      dives: 0,
      kills: 0,
      bosses: 0,
      questBossSlain: false,
      character: null, // serialized player town state
      stash: [],
    };
  },

  load: function () {
    this.data = this.defaultData();
    try {
      var raw = localStorage.getItem(CONFIG.SAVE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) {
        this.data = Object.assign(this.defaultData(), parsed);
        if (!Array.isArray(this.data.stash)) this.data.stash = [];
        ensureUniqueUids(this.data.stash);
        this.data.stash.forEach(ensureLook);
        Bag.arrangeStash(this.data.stash);
      }
    } catch (e) {
      console.warn('Meta load failed', e);
    }
  },

  save: function () {
    try {
      localStorage.setItem(CONFIG.SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('Meta save failed', e);
    }
  },

  addGold: function (n) {
    this.data.gold = Math.max(0, (this.data.gold || 0) + (n | 0));
    this.save();
  },

  spendGold: function (n) {
    if ((this.data.gold || 0) < n) return false;
    this.data.gold -= n;
    this.save();
    return true;
  },

  /** Save character snapshot while in town (levels, stats, equip, inventory). */
  saveCharacter: function (player) {
    if (!player) return;
    this.data.character = {
      level: player.level,
      xp: player.xp,
      str: player.str,
      dex: player.dex,
      vit: player.vit,
      mag: player.mag,
      lck: player.lck,
      unspent: player.unspent,
      hp: player.hp,
      equipment: {
        weapon: serializeItem(player.equipment.weapon),
        armor: serializeItem(player.equipment.armor),
        pants: serializeItem(player.equipment.pants),
        helm: serializeItem(player.equipment.helm),
        accessory: serializeItem(player.equipment.accessory),
      },
      inventory: serializeItems(player.inventory),
      potions: player.potions || 0,
      recallScrolls: player.recallScrolls || 0,
      pranaVials: player.pranaVials || 0,
      signalMaps: player.signalMaps || 0,
      aura: !!player.aura,
      name: player.name,
      petName: player.petName || null,
      appearance: player.appearance,
      questBossSlain: this.data.questBossSlain,
    };
    this.save();
  },

  /** Start over with a new hero. The previous save is kept under a "_prev" key. */
  reset: function () {
    try {
      var raw = localStorage.getItem(CONFIG.SAVE_KEY);
      if (raw) localStorage.setItem(CONFIG.SAVE_KEY + '_prev', raw);
    } catch (e) {
      console.warn('Meta backup failed', e);
    }
    this.data = this.defaultData();
    this.save();
  },

  hasCharacter: function () {
    return !!(this.data && this.data.character);
  },
};

if (typeof window !== 'undefined') window.Meta = Meta;
