'use strict';

/**
 * Persistent character + town stash (Fate-style).
 * Character survives between dives; death loses bag loot from the dive.
 */

var Meta = {
  data: null,

  get breachKnown() {
    const {campaign, deepest} = this.data;
    return deepest >= CONFIG.TRACE_DEPTH || !!(campaign.reported || campaign.found || campaign.sealed);
  },

  defaultData: function () {
    return {
      version: 1,
      gold: 50, // Bytes in town
      deepest: 0,
      dives: 0,
      shopSeed: Math.floor(Math.random() * 0x100000000),
      soldStock: [],
      kills: 0,
      bosses: 0,
      campaign: {
        depth: CONFIG.TRACE_DEPTH + 1 + Math.floor(Math.random() * CONFIG.BREACH_FLOORS),
        reported: false,
        found: false,
        sealed: false,
      },
      retired: [],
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
        const fresh = this.data;
        const mission = parsed.campaign;
        // A legacy Gatekeeper victory never counts as closing the UAEC breach.
        if (!Number.isInteger(mission?.depth) || mission.depth <= CONFIG.TRACE_DEPTH ||
            mission.depth > CONFIG.TRACE_DEPTH + CONFIG.BREACH_FLOORS) {
          parsed.campaign = fresh.campaign;
        } else mission.sealed = mission.sealed === true;
        this.data = Object.assign(fresh, parsed);
        if (!Array.isArray(this.data.retired)) this.data.retired = [];
        if (!Array.isArray(this.data.stash)) this.data.stash = [];
        if (!Array.isArray(this.data.soldStock)) this.data.soldStock = [];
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
      return true;
    } catch (e) {
      console.warn('Meta save failed', e);
      return false;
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
      passives: player.passives.slice(),
      weaponRanks: { ...player.weaponRanks },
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
    };
    return this.save();
  },

  /** Prepare a successor. The first saveCharacter commits the new save in one write. */
  reset: function (retire = false) {
    const old = this.data;
    if (retire && !(old?.character && old.campaign?.sealed)) return false;
    try {
      var raw = localStorage.getItem(CONFIG.SAVE_KEY);
      if (raw) localStorage.setItem(CONFIG.SAVE_KEY + '_prev', raw);
    } catch (e) {
      console.warn('Meta backup failed', e);
      if (retire) return false;
    }
    this.data = this.defaultData();
    this.data.retired = (old?.retired || []).slice();
    if (retire) {
      this.data.retired.unshift({
        name:old.character.name, level:old.character.level, depth:old.campaign.depth,
        deepest:old.deepest, kills:old.kills, dives:old.dives,
      });
    }
    return true;
  },

  hasCharacter: function () {
    return !!(this.data && this.data.character);
  },
};

if (typeof window !== 'undefined') window.Meta = Meta;
