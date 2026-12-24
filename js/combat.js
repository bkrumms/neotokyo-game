'use strict';

var _projId = 0;

// Art keys identify the gun even when several share one item base. Speeds
// are projectile travel in logic pixels/sec. The equipped item sets cadence.
var GUN_EFFECTS = {
  'weapon/6':  { color: '#ffe39c', speed: 485, radius: 4, tip: 'Fires a fast single round.' },
  'weapon/1':  { color: '#a6ef53', speed: 365, radius: 5, bounces: 1, tip: 'Bounces off one wall.' },
  'weapon/4':  { color: '#77dfff', speed: 420, radius: 5, stun: 0.42, tip: 'Briefly stuns the target.' },
  'weapon/11': { color: '#ffac56', speed: 550, radius: 6, impulse: 28, tip: 'Knocks the target back.' },
  'weapon/7':  { color: '#fff4c7', speed: 630, radius: 4, pierce: 1, tip: 'Pierces up to two enemies in a line.' },
  'weapon/10': { color: '#48e7ff', speed: 390, radius: 6, splash: 44, tip: 'Splashes plasma onto nearby enemies.' },
  'weapon/13': { color: '#ffc866', speed: 545, radius: 3, rounds: 5, burst: 0.28, spread: 0.08,
    tip: 'Splits damage across five rapid shots. You can aim during the burst.' },
  'weapon/14': { color: '#ffba89', speed: 470, radius: 3, rounds: 7, spread: 0.52, power: 1.45,
    tip: 'Fires seven pellets in a fan. Land them all for 145% damage.' },
  'weapon/12': { color: '#ff8736', speed: 300, radius: 7, splash: 92, impulse: 24,
    tip: 'Explodes on impact and knocks enemies away from the blast.' },
  'weapon/18': { color: '#ffa341', speed: 350, radius: 8, splash: 98, impulse: -50,
    tip: 'Pulls nearby enemies toward the impact.' },
  'weapon/22': { color: '#84ff5e', speed: 255, radius: 10, splash: 118, tip: 'Fires a slow orb with a wide blast.' },
  'weapon/24': { color: '#ff64aa', speed: 510, radius: 6, pierce: 2, tip: 'Pierces up to three enemies in a line.' },
};

function fireGun(player, spawnProjectile) {
  var attack = player.attack;
  var art = attack.weapon?.art;
  AudioFX.laser(art, 0);
  if (typeof spawnProjectile !== 'function') return;
  var gun = GUN_EFFECTS[art] || {};
  var speed = gun.speed || CONFIG.DEFAULT_PROJ_SPEED;
  var perks = attack.capstones;
  var baseRounds = gun.rounds || 1;
  var rounds = baseRounds + (perks.scatter ? 3 : 0);
  var burst = gun.burst ? Math.min(player.swingDur * 0.75, gun.burst / attack.rate) : 0;
  var spreadAngle = (gun.spread || 0) * attack.spreadFactor;
  var aim = attack.miss ? (Math.random() - 0.5) * 0.6 : 0;
  var total = Math.round(attack.power * (gun.power || 1) * rounds / baseRounds);
  var splash = gun.splash || 0;
  if (perks.demolition) splash = splash ? splash * 1.35 : 48;
  splash *= attack.blastFactor;
  // Include the path from the player's centre to the muzzle in collision tests.
  var muzzle = 18;
  for (var i = 0; i < rounds + (perks.twinShot ? 1 : 0); i++) {
    var followUp = i === rounds;
    var spread = burst ? Math.random() - 0.5 : rounds > 1 ? i / (rounds - 1) - 0.5 : 0;
    var offset = aim + spreadAngle * spread;
    var ang = player.facingAngle + offset;
    // Round cumulative shares so the whole burst adds up, even at low levels.
    var damage = followUp ? Math.round(total * 0.6) : Math.round(total * (i + 1) / rounds) - Math.round(total * i / rounds);
    var delay = followUp ? Math.min(0.09, player.swingDur * 0.3) : burst ? burst * i / (rounds - 1) : 0;
    spawnProjectile({
      art: art, owner: 'player', x: player.x, y: player.y, muzzle: muzzle,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      damage: damage, onDamage: attack.onDamage, accuracy: attack.accuracy, crit: attack.crit, critMultiplier: attack.critMultiplier,
      life: attack.range ? (attack.range - muzzle) / speed : CONFIG.DEFAULT_PROJ_LIFE,
      radius: gun.radius || CONFIG.DEFAULT_PROJ_RADIUS,
      pierce: (gun.pierce || 0) + (perks.piercing ? 2 : 0), color: gun.color || '#00e6e6',
      splash: splash, delay: delay, round: i, attack: delay ? attack : null, offset: offset,
    });
  }
}

function Projectile(opts) {
  this.id = 'p' + (++_projId);
  this.art = opts.art;
  this.gun = GUN_EFFECTS[this.art] || {};
  this.splash = opts.splash ?? this.gun.splash ?? 0;
  this.x = opts.x;
  this.y = opts.y;
  this.vx = opts.vx;
  this.vy = opts.vy;
  this.damage = opts.damage;
  this.onDamage = opts.onDamage;
  this.life = opts.life;
  this.radius = opts.radius || this.gun.radius || CONFIG.DEFAULT_PROJ_RADIUS;
  this.owner = opts.owner || 'player';
  this.origin = { x: this.x, y: this.y };
  this.source = opts.source;
  this.pierce = opts.pierce ?? this.gun.pierce ?? 0;
  this.bounces = this.gun.bounces || 0;
  this.color = opts.color || this.gun.color || '#00e6e6';
  this.muzzle = opts.muzzle || 0;
  this.delay = opts.delay || 0;
  this.round = opts.round;
  this.attack = opts.attack;
  this.offset = opts.offset;
  this.dead = false;
  this.hitSet = new Set();
  this.accuracy = opts.accuracy ?? 100;
  this.crit = opts.crit || 0;
  this.critMultiplier = opts.critMultiplier ?? 1.75;
}

// Move in short, collidable increments. Bosses keep their ground, and
// a pull stops at its centre rather than throwing targets through it.
function gunImpulse(e, floor, dx, dy, amount) {
  var d = Math.hypot(dx, dy);
  if (!d || e.isBoss) return;
  var distance = Math.max(-d, amount);
  var steps = Math.ceil(Math.abs(distance) / 6);
  for (var i = 0; i < steps; i++) {
    var pos = moveWithCollision(floor, e.x, e.y, dx / d * distance / steps, dy / d * distance / steps, e.radius);
    e.x = pos.x;
    e.y = pos.y;
  }
}

// Misses, phased targets and overkill cannot fuel weapon recovery.
function weaponDamage(enemy, amount, art, onDamage, origin) {
  const before = enemy.hp;
  const dealt = enemy.takeDamage(amount, art, origin);
  if (dealt > 0) onDamage?.(Math.min(dealt, before));
  return dealt;
}

function gunDamage(p, e, floor, scale) {
  var crit = Math.random() * 100 < p.crit;
  var damage = Math.max(1, Math.round(p.damage * scale * (crit ? p.critMultiplier : 1)));
  if (!weaponDamage(e, damage, p.art, p.onDamage, p.splash ? p : p.origin)) return;
  if (crit) FX.floatText(e.x, e.y - 22, 'CRIT', '#cfac6a');
  if (e.dead) return;
  if (p.gun.stun) {
    e.stun = p.gun.stun * (e.isBoss ? 0.25 : 1);
    FX.floatText(e.x, e.y - 22, 'STUN', p.color);
    FX.burst(e.x, e.y, p.color, 8);
    AudioFX.impact?.(p.art);
  }
  if (p.gun.impulse) {
    var dx = p.splash ? e.x - p.x : p.vx;
    var dy = p.splash ? e.y - p.y : p.vy;
    gunImpulse(e, floor, dx, dy, p.gun.impulse * scale);
  }
}

// Physical impacts always detonate. A bad accuracy roll already deflected
// the launch angle. Apply damage once per enemy, including the direct hit.
function detonate(p, floor, enemies, direct) {
  p.dead = !direct || p.pierce <= 0;
  if (!p.dead) p.pierce--;
  var radius = p.splash;
  var grid = floorGrid(floor);
  FX.blast(p.x, p.y, radius, p.color, p.gun.impulse < 0);
  AudioFX.impact?.(p.art);
  for (var e of enemies) {
    if (e.dead || p.hitSet.has(e.id)) continue;
    var distance = Math.max(0, Math.hypot(e.x - p.x, e.y - p.y) - e.radius);
    if (distance > radius || !Path.lineClear(grid, p.x, p.y, e.x, e.y, 2)) continue;
    gunDamage(p, e, floor, e === direct ? 1 : 1 - 0.75 * distance / radius);
  }
  if (direct) p.hitSet.add(direct.id);
}

function hitEnemy(p, e, floor, enemies, pellets) {
  if (p.splash) return detonate(p, floor, enemies, e);
  p.hitSet.add(e.id);
  var hit = Math.random() * 100 <= p.accuracy;
  if (pellets && p.gun.rounds && !p.gun.burst) {
    // Combine pellets on the same target this tick for one damage number,
    // sound and hit pause. Each pellet still has its own trajectory and roll.
    if (!pellets.has(e)) pellets.set(e, { art: p.art, gun: p.gun, crit: p.crit, critMultiplier: p.critMultiplier, onDamage: p.onDamage, origin: p.origin, damage: 0 });
    if (hit) pellets.get(e).damage += p.damage;
  } else if (hit) {
    gunDamage(p, e, floor, 1);
  } else {
    FX.floatText(e.x, e.y - 12, 'MISS', '#888');
  }
  if (p.pierce > 0) p.pierce--;
  else p.dead = true;
}

Projectile.prototype.update = function (dt, floor, enemies = [], player, pellets) {
  if (this.dead) return;
  if (this.delay > 0) {
    // A queued round follows the wielder until it actually fires.
    if (!player || player.dead || player.attack !== this.attack) {
      this.dead = true;
      return;
    }
    this.delay -= dt;
    if (this.delay > 0) return;
    dt = -this.delay;
    this.delay = 0;
    this.attack = null;
    this.x = this.origin.x = player.x;
    this.y = this.origin.y = player.y;
    this.vx = Math.cos(player.facingAngle + this.offset) * (this.gun.speed || CONFIG.DEFAULT_PROJ_SPEED);
    this.vy = Math.sin(player.facingAngle + this.offset) * (this.gun.speed || CONFIG.DEFAULT_PROJ_SPEED);
    AudioFX.laser(this.art, this.round);
  }

  // Walk the entire path, including the last partial tick and the muzzle.
  // Keeping each step within a radius prevents fast rounds skipping a wall
  // or a small enemy on a slow frame.
  var speed = Math.hypot(this.vx, this.vy) || 1;
  var travel = Math.min(dt, this.life) + this.muzzle / speed;
  this.muzzle = 0;
  this.life -= dt;
  var steps = Math.max(1, Math.ceil(travel * speed / this.radius));
  for (var i = 0; i < steps && !this.dead; i++) {
    var x = this.x + this.vx * travel / steps;
    var y = this.y + this.vy * travel / steps;
    if (circleBlocked(floor, x, y, this.radius)) {
      if (this.splash) return detonate(this, floor, enemies);
      if (this.art) FX.burst(this.x, this.y, this.color, 3);
      if (!this.bounces) {
        this.dead = true;
        return;
      }
      this.bounces--;
      var blockX = circleBlocked(floor, x, this.y, this.radius);
      var blockY = circleBlocked(floor, this.x, y, this.radius);
      if (blockX || !blockY) this.vx *= -1;
      if (blockY || !blockX) this.vy *= -1;
      this.origin.x = this.x;
      this.origin.y = this.y;
      AudioFX.impact?.(this.art);
      continue;
    }
    this.x = x;
    this.y = y;
    if (this.owner === 'player') {
      for (var e of enemies) {
        if (e.dead || this.hitSet.has(e.id)) continue;
        var dx = e.x - x, dy = e.y - y;
        var radius = e.radius + this.radius;
        if (dx * dx + dy * dy > radius * radius) continue;
        hitEnemy(this, e, floor, enemies, pellets);
        if (this.dead) return;
      }
    } else if (this.owner === 'enemy' && player && !player.dead) {
      if (Math.hypot(player.x - x, player.y - y) <= player.radius + this.radius) {
        player.applyDamage(this.damage, this.source);
        this.dead = true;
      }
    }
  }
  if (this.life <= 0 && !this.dead) {
    if (this.splash) detonate(this, floor, enemies);
    else this.dead = true;
  }
};

function shockwave(origin, attack, enemies, grid) {
  const radius = 76;
  FX.nova(origin.x, origin.y, radius, '#ffc675');
  FX.punch(4);
  for (const e of enemies) {
    if (e === origin || e.dead || Math.hypot(e.x - origin.x, e.y - origin.y) > radius + e.radius) continue;
    if (grid && !Path.lineClear(grid, origin.x, origin.y, e.x, e.y, 3)) continue;
    weaponDamage(e, Math.round(attack.power * 0.4), attack.weapon?.art, attack.onDamage, origin);
  }
}

function resolveMelee(player, enemies, grid) {
  if (!player.isMeleeActive()) return 0;
  var hits = 0;
  var attack = player.attack;
  var range = attack.range;
  var halfArc = attack.arc / 2;
  var face = player.facingAngle;

  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.dead || player.attackHitSet.has(e.id)) continue;
    var dx = e.x - player.x;
    var dy = e.y - player.y;
    var dist = Math.hypot(dx, dy);
    if (dist > range + e.radius) continue;

    var ang = Math.atan2(dy, dx);
    var delta = ang - face;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    if (Math.abs(delta) > halfArc) continue;
    if (grid && !Path.lineClear(grid, player.x, player.y, e.x, e.y, 3)) continue;

    player.attackHitSet.add(e.id);

    // Show misses only when a target actually intersects the swing.
    if (attack.miss || Math.random() * 100 > attack.accuracy) {
      FX.floatText(e.x, e.y - 12, 'MISS', '#888');
      continue;
    }

    var dmg = attack.power;
    var execute = attack.capstones.execution && e.hp * 100 <= e.maxHp * 35;
    var isCrit = execute || Math.random() * 100 < attack.crit;
    if (isCrit) dmg = Math.round(dmg * attack.critMultiplier);
    var dealt = weaponDamage(e, dmg, attack.weapon?.art, attack.onDamage, player);
    if (dealt > 0) {
      if (isCrit) FX.floatText(e.x, e.y - 22, execute ? 'EXECUTE' : 'CRIT', '#cfac6a');
      if (!attack.landed) {
        attack.landed = true;
        if (attack.capstones.leech) player.heal(Math.round(player.maxHp * 0.03));
        if (attack.capstones.shockwave) shockwave(e, attack, enemies, grid);
      }
      hits++;
    }
  }
  return hits;
}

function updateProjectiles(projectiles, dt, floor, enemies, player) {
  if (!projectiles.length) return;
  var pellets = new Map();
  for (var p of projectiles) p.update(dt, floor, enemies, player, pellets);
  for (var [e, volley] of pellets) {
    if (e.dead) continue;
    if (volley.damage) gunDamage(volley, e, floor, 1);
    else FX.floatText(e.x, e.y - 12, 'MISS', '#888');
  }
  for (var k = projectiles.length - 1; k >= 0; k--) {
    if (projectiles[k].dead) projectiles.splice(k, 1);
  }
}

function resolveContact(player, enemies) {
  // A strike resolves once on its impact frame, after player interrupts.
  // Never carry a hit across invulnerability or deal ambient overlap damage.
  for (const e of enemies) {
    const hit = e.pendingHit ?? e.touches(player);
    e.pendingHit = false;
    if (hit && !e.dead && !e.phased && !e.stun && !player.dead && !player.iFrames) player.applyDamage(e.damage, e);
  }
}

if (typeof window !== 'undefined') {
  window.Projectile = Projectile;
  window.resolveMelee = resolveMelee;
  window.updateProjectiles = updateProjectiles;
  window.resolveContact = resolveContact;
}
