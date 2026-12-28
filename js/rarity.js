'use strict';

// Aggregated from the 2026-08-13 Neo Tokyo Item Cache census. Join the 2,132
// unique Citizens in cache_citizen_map.json.map to census.json.tokens by cache
// ID. Count exact catalog.js trait names separately in Weapon [0], Apparel [1]
// and Helm [3]. The full census covers 2,495 unique V1/V2 cache identities.
// Only aggregate counts are shipped. Keys are stable game art IDs, not token IDs.
var Rarity = (function () {
  const citizens = 2132;
  const counts = {
    weapon: {
      0: 110, 1: 107, '2-0': 111, 3: 97, 4: 94, '5-0': 79, 6: 66, 7: 79,
      '9-0': 35, 10: 41, 11: 34, 12: 39, 13: 33, 14: 56, '15-0': 29,
      '16-0': 44, 17: 37, 18: 1, '19-0': 1, '20-0': 1, 21: 1, 22: 1,
      '23-0': 1, 24: 0, '25-0': 1,
    },
    cloth: {
      0: 73, 1: 74, 2: 67, 3: 69, 4: 73, 5: 56, 6: 67, 7: 66, 8: 60,
      9: 74, 10: 73, 11: 84, 12: 80, 13: 80, 14: 61, 15: 60, 16: 58,
      17: 58, 18: 46, 19: 69, 20: 63, 21: 45, 22: 59, 23: 62, 24: 64,
      25: 63, 26: 67, 27: 67, 28: 32, 29: 25, 30: 21, 31: 20, '32-0': 26,
      33: 14, 34: 14, 35: 14, 36: 12, 37: 14, 39: 11, 40: 19, 41: 12,
      42: 15, 50: 1, 51: 1, 52: 1, 53: 1, 55: 0, 56: 1,
    },
    helm: {
      0: 95, 1: 110, 2: 83, 3: 88, 4: 92, 5: 102, 6: 86, 7: 106, 8: 105,
      9: 89, 10: 64, 11: 43, 12: 51, 13: 64, 14: 62, 15: 56, 16: 50,
      17: 48, 18: 53, 19: 65, 20: 35, 21: 40, 22: 32, 23: 41, 24: 33,
      25: 40, 26: 30, 27: 30, 28: 34, 29: 11, 30: 20, 31: 14, 32: 18,
      33: 11, 34: 13, 35: 13, 36: 20, 37: 15, 38: 14, 39: 6, 40: 14,
      41: 17, 42: 16, 43: 18, 45: 16, 46: 11, 47: 22, 50: 1, 51: 1,
      52: 1, 53: 1, 54: 1, 55: 0, 56: 1,
    },
  };
  // Pants share their original Apparel trait. The Metraidish set had no
  // sampled Citizen, but its three traits each occur once in the full census.
  counts.pants = counts.cloth;
  const riftTiers = ['Common', 'Rare', 'Epic'];
  const tiers = [...riftTiers, 'Legendary'];
  const colors = { Common: '#e8e2d2', Rare: '#76bdff', Epic: '#cb92ff', Legendary: '#ffbd52' };
  const unlock = { Common: 1, Rare: 3, Epic: 7, Legendary: 12 };
  // Accessories are game-only, so their progression follows the base items.
  const accessories = { ring: 'Common', charm: 'Common', belt: 'Rare', core: 'Epic', idol: 'Legendary' };

  function countFor(item) {
    if (typeof item?.art !== 'string') return null;
    const [slot, id] = item.art.split('/');
    return Object.hasOwn(counts, slot) && Object.hasOwn(counts[slot], id) ? counts[slot][id] : null;
  }

  function of(item) {
    if (item?.slot === 'chip') return tiers[item.grade-1] || 'Common';
    // Grandfather legacy Legendary affixes without rebuilding the original roll.
    if (item?.prefix === 'Legendary' || item?.legacyLegendary) return 'Legendary';
    const n = countFor(item);
    if (n != null) return n <= 10 ? 'Legendary' : n <= 40 ? 'Epic' : n <= 63 ? 'Rare' : 'Common';
    return Object.hasOwn(accessories, item?.baseId) ? accessories[item.baseId] : 'Common';
  }

  let baseDepths;
  function info(item) {
    const name = of(item);
    const n = countFor(item);
    if (!baseDepths) {
      const bases = [...WEAPON_BASES, ...ARMOR_BASES, ...PANTS_BASES, ...HELM_BASES, ...ACC_BASES];
      baseDepths = new Map(bases.map(b => [b.id, b.minD]));
    }
    return {
      name, color: colors[name], minDepth: Math.max(unlock[name], baseDepths.get(item?.baseId) || 1),
      source: n === null ? 'Game' : n === 0 ? 'Item Caches' : 'Citizens',
      count: n === 0 ? 1 : n,
      population: n === null ? null : n === 0 ? 2495 : citizens,
    };
  }

  // Conditional probabilities given an equipment drop, in percent. Use tenths
  // so the in-game odds and the draw use the same precision at every depth.
  function odds(depth = 1, source = 'rift') {
    const d = Math.max(1, Math.floor(depth));
    const rate = (start, initial, growth, cap) => d < start ? 0 : Math.min(cap, initial + (d - start) * growth);
    const rare = rate(unlock.Rare, 100, 20, 420);
    // Only WhiteCoco can roll Legendary equipment. The Rift keeps that
    // probability in Epic so Common and Rare drops stay at the same rates.
    const premium = rate(unlock.Legendary, 10, 4, 80);
    const legendary = source === 'blackMarket' ? premium : 0;
    const epic = rate(unlock.Epic, 30, 15, 320) + premium - legendary;
    return {
      Common: (1000 - rare - epic - legendary) / 10,
      Rare: rare / 10, Epic: epic / 10, Legendary: legendary / 10,
    };
  }

  return { tiers, riftTiers, colors, unlock, of, info, odds };
})();
