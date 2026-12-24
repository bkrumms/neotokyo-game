'use strict';

// Thrasher uses the same affix pool, weights and penalty rolls as dungeon loot.
// Weights are in tenths of a percent. Only the fee is shown before payment.
var Enchant = (function () {
  const wipeRisk = { Common:18, Rare:24, Epic:36, Legendary:48 };
  const priceFactor = { Common:1, Rare:1.3, Epic:1.7, Legendary:2.2 };
  const flat = ['hp','str','dex','vit','mag','lck'];

  function quote(item, level) {
    if (!Chips.capacity(item) || !EQUIPMENT_BASES.has(item.baseId)) return null;
    const rarity = Rarity.of(item);
    const count = (item.mods?.length || 0) + Number(!!item.prefix)
      + flat.filter(key => item[key] < 0).length;
    const available = Circuit.modifierPool(item).length;
    const socket = Chips.capacity(item) < 4 ? 200 : 0;
    if (!available && !socket) return null;
    const wipe = count ? wipeRisk[rarity] : 0;
    const double = available > 1 ? 100 : 0;
    const single = available ? 700 - socket - double : 0;
    const unchanged = 1000 - single - double - socket - wipe;
    const base = EQUIPMENT_BASES.get(item.baseId);
    const fee = Math.ceil((20 + base.value * .3) * priceFactor[rarity]
      * (1 + .06 * (level - 1)) * (1 + .2 * (count + (item.extraSockets || 0))));
    return { fee, odds:{ single, double, socket, unchanged, wipe } };
  }

  function strip(item) {
    item.mods = [];
    for (const key of flat) if (item[key] < 0) item[key] = -item[key];
    item.value = item.valueBeforeEnchant ?? item.value;
    delete item.valueBeforeEnchant;
    if (!item.prefix) return;
    // Older saves predate beforePrefix. Reverse their multipliers as
    // closely as rounding permits. Base speed and accuracy are fixed.
    const base = EQUIPMENT_BASES.get(item.baseId);
    for (const {key, value} of prefixEffects(item)) {
      item[key] = item.beforePrefix?.[key] ?? (key === 'speed' || key === 'accuracy'
        ? base[key] : Math.round(item[key] / (1 + value / 100)));
    }
    const factor = PREFIXES.find(p => p.name === item.prefix)?.value || 1;
    item.value = Math.max(1, Math.round(item.value / factor));
    if (item.prefix === 'Legendary') item.legacyLegendary = true;
    const name = item.trueName || item.name;
    if (name.startsWith(item.prefix + ' ')) item.name = item.trueName = name.slice(item.prefix.length + 1);
    item.prefix = '';
    delete item.beforePrefix;
  }

  function attempt(item, level, balance, rng = Math.random) {
    const offer = quote(item, level);
    if (!offer || balance < offer.fee) return null;
    let roll = Math.floor(rng() * 1000);
    for (const [kind, weight] of Object.entries(offer.odds)) {
      if (roll >= weight) { roll -= weight; continue; }
      const result = { kind, fee:offer.fee };
      if (kind === 'wipe') strip(item);
      if (kind === 'socket') item.extraSockets = (item.extraSockets || 0) + 1;
      if (kind === 'single' || kind === 'double') {
        result.mods = Circuit.drawMods(Circuit.modifierPool(item), level, kind === 'double' ? 2 : 1, rng);
        (item.mods ??= []).push(...result.mods);
        item.valueBeforeEnchant ??= item.value;
        const net = result.mods.reduce((n,m) => n + Math.sign(m.value), 0);
        item.value = Math.max(1, item.value + net * Math.round(offer.fee * .2));
      }
      return result;
    }
  }
  return { quote, attempt };
})();
