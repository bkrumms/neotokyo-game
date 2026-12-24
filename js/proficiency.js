'use strict';

// Ranks belong to the character. Only the groups of the weapon actually used
// contribute to an attack, so changing gear never consumes or moves a rank.
var Proficiency = (function () {
  const required = 2;
  const perLevel = 2;
  const groups = [];
  const skills = {};
  const byGroup = {};
  const earlierRanks = [0, 2, 4, 8];
  // Character level is a separate requirement from ranks already trained.
  const tierLevels = [5, 10, 15, 25];

  function group(id, name, parent, lines) {
    const list = lines.map(([key, title, max, mods, effect], index) => {
      const skill = { id: key, name: title, group: id, max, mods };
      skill.minLevel = parent ? tierLevels[index] : 2;
      skill.general = parent ? (effect ? 4 : required) : 0;
      skill.prior = parent ? earlierRanks[index] : 0;
      if (effect) skill.effect = effect;
      skills[key] = skill;
      return skill;
    });
    byGroup[id] = { id, name, parent, skills: list };
    groups.push(byGroup[id]);
  }

  // Each entry specifies the effect of one rank. Accuracy and critical chance
  // add percentage points. Spread reduces the angle of the whole pellet fan.
  group('melee', 'Melee', null, [
    ['meleePower', 'Striking Power', 5, { damage: 3 }],
    ['meleeSpeed', 'Fast Hands', 5, { speed: 2 }],
    ['meleeForm', 'Footwork', 3, { accuracy: 1, range: 2 }],
  ]);
  group('knives', 'Knives', 'melee', [
    ['knifeSpeed', 'Rapid Stabs', 4, { speed: 4 }],
    ['knifeCrit', 'Vital Points', 4, { critical: 2 }],
    ['knifeLunge', 'Deep Lunge', 3, { damage: 4, range: 3 }],
    ['execution', 'Execution', 1, {}, 'Knife hits always crit against targets at or below 35% health.'],
  ]);
  group('swords', 'Swords', 'melee', [
    ['swordPower', 'Keen Edge', 5, { damage: 3 }],
    ['swordArc', 'Sweeping Cut', 4, { arc: 5 }],
    ['swordDraw', 'Quick Draw', 3, { speed: 2, critical: 1 }],
    ['afterimage', 'Afterimage', 1, {}, 'Every fifth swing deals 60% more damage in a 50% wider arc.'],
  ]);
  group('twoHanded', 'Two-handed', 'melee', [
    ['heavySwing', 'Crushing Blow', 4, { damage: 5 }],
    ['heavyBalance', 'Counterweight', 4, { speed: 3 }],
    ['heavyReach', 'Long Sweep', 3, { range: 3, arc: 3 }],
    ['shockwave', 'Shockwave', 1, {}, 'The first hit of each swing deals 40% damage to other nearby enemies.'],
  ]);
  group('brawling', 'Brawling', 'melee', [
    ['brawlPower', 'Heavy Hands', 4, { damage: 5 }],
    ['brawlFlurry', 'Flurry', 3, { speed: 4 }],
    ['brawlHook', 'Wide Hook', 4, { arc: 4, critical: 1 }],
    ['leech', 'Leech', 1, {}, 'The first hit of each attack restores 3% of maximum Integrity.'],
  ]);
  group('guns', 'Guns', null, [
    ['gunPower', 'Hot Loads', 5, { damage: 3 }],
    ['gunSpeed', 'Trigger Control', 5, { speed: 2 }],
    ['gunAim', 'Steady Aim', 4, { accuracy: 1, range: 2 }],
  ]);
  group('pistols', 'Pistols', 'guns', [
    ['pistolSpeed', 'Double Tap', 4, { speed: 4 }],
    ['pistolCrit', 'Dead Centre', 3, { critical: 2 }],
    ['pistolPower', 'Magnum Loads', 3, { damage: 5 }],
    ['twinShot', 'Twin Shot', 1, {}, 'Each shot fires a second round for 60% damage.'],
  ]);
  group('shotguns', 'Shotguns', 'guns', [
    ['choke', 'Tight Choke', 5, { spread: 7 }],
    ['buckshot', 'Buckshot', 4, { damage: 5 }],
    ['pump', 'Pump Action', 3, { speed: 4 }],
    ['scatter', 'Scatter', 1, {}, 'Fire three extra pellets per shot at full pellet damage.'],
  ]);
  group('rifles', 'Rifles', 'guns', [
    ['rifleRange', 'Long Barrel', 4, { range: 6 }],
    ['rifleFocus', 'Sight Picture', 4, { accuracy: 1, critical: 1 }],
    ['riflePower', 'Match Rounds', 4, { damage: 4 }],
    ['piercing', 'Piercing', 1, {}, 'Rifle rounds pierce two additional enemies.'],
  ]);
  group('heavy', 'Heavy guns', 'guns', [
    ['heavyPower', 'Heavy Payload', 4, { damage: 4, splash: 5 }],
    ['heavyCycle', 'Quick Cycle', 4, { speed: 3 }],
    ['heavyAim', 'Stabiliser', 3, { accuracy: 2, range: 3 }],
    ['demolition', 'Demolition', 1, {}, 'Blast radius grows by 35%. Solid rounds create a small blast on impact.'],
  ]);

  // Base IDs determine item rolls, but several very different models share
  // one base. The two-handed flags match the support grips in the game GLBs.
  const specialties = {
    'weapon/0': ['knives'],
    'weapon/2-0': ['brawling'], // improvised club
    'weapon/3': ['brawling'],
    'weapon/5-0': ['swords'],
    'weapon/9-0': ['swords'],
    'weapon/15-0': ['twoHanded'], // Charge Blade is an axe
    'weapon/16-0': ['swords'],
    'weapon/17': ['brawling'], // Golden Sock
    'weapon/19-0': ['swords', 'twoHanded'],
    'weapon/20-0': ['swords'],
    'weapon/21': ['swords'],
    'weapon/23-0': ['swords', 'twoHanded'],
    'weapon/25-0': ['swords'],
    'weapon/1': ['pistols'],
    'weapon/4': ['pistols'],
    'weapon/6': ['pistols'],
    'weapon/11': ['pistols'],
    'weapon/7': ['rifles'],
    'weapon/10': ['rifles'],
    'weapon/14': ['shotguns'],
    'weapon/12': ['heavy'],
    'weapon/13': ['heavy'],
    'weapon/18': ['heavy'],
    'weapon/22': ['heavy'],
    'weapon/24': ['heavy'],
  };
  const baseClasses = {
    knife: ['knives'], saber: ['swords'], blade: ['swords'], cleaver: ['twoHanded'],
    greatsword: ['swords', 'twoHanded'], colossus: ['twoHanded'],
    pistol: ['pistols'], rifle: ['rifles'], cannon: ['heavy'], arc: ['heavy'],
  };

  function classes(weapon) {
    if (!weapon) return ['melee', 'brawling'];
    if (weapon.slot && weapon.slot !== 'weapon') return [];
    const base = weapon.baseId || weapon.id;
    const list = Object.hasOwn(specialties, weapon.art) ? specialties[weapon.art]
      : Object.hasOwn(baseClasses, base) ? baseClasses[base] : null;
    if (list) return [byGroup[list[0]].parent, ...list];
    return [weapon.kind === 'ranged' ? 'guns' : 'melee'];
  }

  const lines = Object.values(skills);
  const capacity = lines.reduce((sum, line) => sum + line.max, 0);
  function budget(level) {
    if (!Number.isFinite(level)) return 0;
    return Math.min(capacity, Math.max(0, Math.floor(level) - 1) * perLevel);
  }
  function rank(skill, ranks) {
    const value = ranks && Object.hasOwn(ranks, skill.id) ? ranks[skill.id] : 0;
    return Number.isInteger(value) && value > 0 ? Math.min(value, skill.max) : 0;
  }
  function spent(ranks) {
    return lines.reduce((n, line) => n + rank(line, ranks), 0);
  }
  function groupSpent(id, ranks) {
    if (!Object.hasOwn(byGroup, id)) return 0;
    return byGroup[id].skills.reduce((n, line) => n + rank(line, ranks), 0);
  }
  function missing(g, count) {
    return 'Train ' + count + ' more rank' + (count === 1 ? '' : 's') + ' in ' + g.name;
  }
  function requirement(id, ranks, level = Infinity) {
    if (!Object.hasOwn(skills, id)) return 'Unknown skill';
    const line = skills[id];
    const g = byGroup[line.group];
    if (level < line.minLevel) return 'Requires level ' + line.minLevel;
    if (!g.parent) return '';
    const need = line.general - groupSpent(g.parent, ranks);
    if (need > 0) return missing(byGroup[g.parent], need);
    // Only ranks closer to the centre can open a skill. Its own ranks and
    // those farther out cannot pay for its prerequisite after a refund.
    let earlier = 0;
    for (const previous of g.skills) {
      if (previous === line) break;
      if (earlier >= previous.prior) earlier += rank(previous, ranks);
    }
    return earlier < line.prior ? missing(g, line.prior - earlier) : '';
  }
  function canTrain(id, ranks, level) {
    if (!Object.hasOwn(skills, id)) return false;
    const line = skills[id];
    return rank(line, ranks) < line.max && spent(ranks) < budget(level) && !requirement(id, ranks, level);
  }
  function canRefund(id, ranks) {
    if (!Object.hasOwn(skills, id) || !rank(skills[id], ranks)) return false;
    const remaining = { ...ranks, [id]: ranks[id] - 1 };
    return lines.every(line => !rank(line, remaining) || !requirement(line.id, remaining));
  }
  function restore(raw, level) {
    const ranks = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ranks;
    let left = budget(level);
    // Visit every prerequisite before its children regardless of save order.
    for (const line of lines) {
      if (requirement(line.id, ranks, level)) continue;
      const count = Math.min(left, rank(line, raw));
      if (count) ranks[line.id] = count;
      left -= count;
    }
    return ranks;
  }

  function bonuses(weapon, ranks, level) {
    const result = { damage: 0, speed: 0, accuracy: 0, critical: 0, range: 0, arc: 0, spread: 0, splash: 0 };
    for (const id of classes(weapon)) {
      const g = byGroup[id];
      for (const line of g.skills) {
        const count = rank(line, ranks);
        if (!count || line.effect || requirement(line.id, ranks, level)) continue;
        for (const [key, value] of Object.entries(line.mods)) result[key] += count * value;
      }
    }
    // Heavy Payload cannot turn solid projectiles into explosives.
    if (result.splash && !globalThis.GUN_EFFECTS?.[weapon.art]?.splash) result.splash = 0;
    return result;
  }

  function capstones(weapon, ranks, level) {
    const result = {};
    for (const id of classes(weapon)) {
      const line = byGroup[id].skills.find(s => s.effect);
      if (line && rank(line, ranks) && !requirement(line.id, ranks, level)) result[line.id] = true;
    }
    return result;
  }

  const labels = { damage: 'damage', speed: 'attack speed', accuracy: 'accuracy', critical: 'critical chance',
    range: 'range', arc: 'swing arc', spread: 'spread', splash: 'blast radius' };
  function describe(mods, rank = 1) {
    return Object.entries(mods).filter(([, value]) => value)
      .map(([key, value]) => (key === 'spread' ? '−' : '+') + (value * rank) + '% ' + labels[key]).join(' · ');
  }

  return { groups, skills, required, perLevel, tierLevels, classes, budget, spent, groupSpent, requirement, canTrain, canRefund,
    restore, bonuses, capstones, describe };
})();
