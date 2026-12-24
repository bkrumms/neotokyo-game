'use strict';

var _enemyId = 0;

// Distances are centre to centre. Each attack fixes its direction when the
// warning begins. Cooldowns run from release and include the recovery time.
const ENEMY_ATTACKS = {
  data_mite:          { kind:'strike', reach:36, halfArc:.98, tell:.33, cooldown:.82, recovery:.34 },
  pixel_wraith:       { kind:'strike', reach:46, halfArc:.91, tell:.38, cooldown:1, recovery:.36 },
  corrupted_sentinel: { kind:'strike', reach:67, halfArc:1.36, tell:.69, cooldown:1.28, recovery:.64 },
  uaec_guard:         { kind:'strike', reach:55, halfArc:1.12, tell:.46, cooldown:.98, recovery:.4 },
  uaec_bulwark:       { kind:'strike', reach:65, halfArc:1.22, tell:.72, cooldown:1.48, recovery:.85 },
  prism_widow:        { kind:'pounce', reach:144, tell:.61, cooldown:1.46, recovery:.68 },
  static_crawler:     { kind:'shot', speed:160, distance:118, strafe:.16, tell:.46, cooldown:1.24, recovery:.41 },
  relay_manta:        { kind:'shot', speed:200, distance:162, strafe:.94, tell:.48, cooldown:1.2, recovery:.2 },
  uaec_probe:         { kind:'shot', speed:228, distance:144, strafe:.35, tell:.53, cooldown:1.18, recovery:.34 },
  uaec_scout:         { kind:'shot', speed:211, distance:110, strafe:.86, tell:.36, cooldown:1.09, recovery:.16 },
  uaec_marksman:      { kind:'shot', speed:420, distance:238, strafe:0, tell:1, cooldown:1.86, recovery:.54 },
};

function Enemy(x, y, roomId, typeId, scale) {
  var def = ENEMY_DEFS[typeId] || ENEMY_DEFS.data_mite;
  this.id = 'e' + (++_enemyId);
  this.typeId = typeId || 'data_mite';
  this.name = def.name;
  this.x = x;
  this.y = y;
  this.roomId = roomId;
  this.radius = def.radius;
  this.maxHp = Math.round(def.hp * (scale || 1));
  this.hp = this.maxHp;
  // Keep early floors forgiving. After the first Gatekeeper, heavy attacks
  // gain enough force to remain a threat against late-game armour.
  const growth = (scale || 1) - 1;
  const late = Math.min(1.08, .36 * Math.max(0, growth - 1.08));
  this.damage = Math.round(def.damage * (1 + .1 * growth + late));
  this.speed = def.speed;
  this.xp = Math.round((def.xp || 10) * (scale || 1));
  // Keep the opening-floor payout. Deeper floors increase each enemy's
  // own bounty, so strong enemies and bosses scale along with the pack.
  this.bytes = Math.round(((def.bytes || 3) + 1) * (1 + .6 * (Math.max(1, scale || 1) - 1)));
  this.color = def.color;
  this.eye = def.eye;
  this.aggro = def.aggro;
  this.dead = false;
  this.flash = 0;
  this.stun = 0;
  this.isBoss = !!def.boss;
  this.isElite = !!def.elite;
  this.canPhase = !!def.phase;
  this.canShoot = !!def.shoot;
  this.phased = false;
  this.phaseTimer = 0.5 + Math.random();
  this.shootCd = 1 + Math.random();
  this.bossPhase = 1;
  this.orbit = Math.random() * Math.PI * 2;
  this.dropDepth = 1;
  this.homeX = this.lastX = x;
  this.homeY = this.lastY = y;
  this.memory = this.repath = 0;
  this.vx = this.vy = 0;
  this.side = this.orbit < Math.PI ? -1 : 1;
  this.facingAngle = this.orbit;
  this.windup = this.recovery = this.attackedAt = 0;
  this.aimLock = null;
  this.braced = false;
  if (!this.isBoss) this.shootCd = (this.shootCd - 1) * .55 + (this.canShoot ? .42 : .08);
}

Enemy.prototype.takeDamage = function (amount, weaponArt, origin) {
  if (this.dead || amount <= 0) return 0;
  if (this.phased) {
    FX.floatText(this.x, this.y - 12, 'PHASE', '#7866e4');
    return 0;
  }
  if (origin) {
    // An ambushed patrol investigates the point of fire, even from beyond
    // visual range. Frontal shots hit the shield only while it is raised.
    if (!this.memory) this._remember(origin);
    if (this.braced && !this.stun) {
      const dx = origin.x - this.x, dy = origin.y - this.y;
      if (dx * Math.cos(this.facingAngle) + dy * Math.sin(this.facingAngle) > .47 * Math.hypot(dx, dy)) {
        amount = Math.max(1, Math.round(amount * .35));
        FX.floatText(this.x, this.y - 42, 'GUARD', '#ffc847');
      }
    }
  }
  this.hp -= amount;
  this.flash = 0.1;
  AudioFX.hit(weaponArt);
  FX.burst(this.x, this.y, this.color, this.isBoss ? 10 : 5);
  FX.floatText(this.x, this.y - this.radius - 8, Math.round(amount), '#e0dbe7');
  FX.stop(0.025);
  if (this.hp <= 0) {
    this.hp = 0;
    this.dead = true;
    AudioFX.kill();
    FX.burst(this.x, this.y, this.color, this.isBoss ? 28 : 12);
    if (this.isBoss) {
      AudioFX.boss();
      FX.punch(12);
      FX.whiteFlash(0.12, 'rgba(201,61,46,0.35)');
    }
  } else if (this.isBoss) {
    var ratio = this.hp / this.maxHp;
    if (ratio < 0.66 && this.bossPhase < 2) {
      this.bossPhase = 2;
      this.speed *= 1.12;
      FX.floatText(this.x, this.y - 30, 'PHASE 2', '#c93d2e');
    }
    if (ratio < 0.33 && this.bossPhase < 3) {
      this.bossPhase = 3;
      this.speed *= 1.12;
      this.damage += 4;
      FX.floatText(this.x, this.y - 30, 'PHASE 3', '#c93d2e');
    }
  }
  return amount;
};

Enemy.prototype._remember = function (point) {
  this.memory = 3.5;
  this.lastX = point.x;
  this.lastY = point.y;
};

Enemy.prototype._look = function (angle, dt) {
  const delta = angle - this.facingAngle;
  const turn = (this.typeId === 'uaec_bulwark' ? 2.6 : 9) * dt;
  this.facingAngle += Math.max(-turn, Math.min(turn, Math.atan2(Math.sin(delta), Math.cos(delta))));
};

// Use the same grid and smooth waypoints as click-to-move. Enemies only
// request a route for a blocked walk, and reuse it while the goal is nearby.
Enemy.prototype._route = function (grid, x, y) {
  // Finish rounding a corner before abandoning a detour. An exact tangent
  // would alternate between direct pursuit and a waypoint in a crowd.
  const moved = this.route && Math.hypot(x-this.goalX, y-this.goalY) > 22;
  if ((!this.route || this.route.length <= 1 || moved) && Path.lineClear(grid, this.x, this.y, x, y, this.radius)) {
    this.route = null;
    return {x, y};
  }
  if (!this.route || this.repath <= 0 && (!this.route.length || moved)) {
    this.goalX = x;
    this.goalY = y;
    this.repath = .35;
    this.route = Path.find(grid, this.x, this.y, x, y, this.radius) || [];
  }
  while (this.route.length) {
    const p = this.route[0];
    if (Math.hypot(p.x-this.x, p.y-this.y) > 4) return p;
    this.route.shift();
  }
  return {x, y};
};

// Keep a lane through a group. Steer past the leading body before contact,
// then remove the inward component of velocity as the gap closes. In single
// file corridors this also lets the rear ranks wait without pushing the front.
Enemy.prototype._move = function (dt, floor, enemies, dx, dy, speed, narrow, player) {
  const scale = speed / Math.max(1, Math.hypot(dx, dy));
  const blend = 1 - Math.exp(-16 * dt);
  let vx = this.vx + (dx * scale - this.vx) * blend;
  let vy = this.vy + (dy * scale - this.vy) * blend;
  if (enemies && !this.phased) {
    for (const other of enemies) {
      if (other === this || other.dead || other.phased) continue;
      const gap = this.radius + other.radius + 3;
      const ox = this.x - other.x, oy = this.y - other.y;
      if (ox*ox + oy*oy > (gap+16)*(gap+16)) continue;
      const d = Math.hypot(ox, oy);
      const nx = d ? ox/d : (this.id < other.id ? -1 : 1), ny = d ? oy/d : 0;
      const closing = -nx*vx - ny*vy;
      const avoid = Math.max(0, closing + Math.min(speed, (gap-d)*9));
      const slip = !narrow && !this.route ? this.side * .54 * Math.max(0, Math.min(closing, avoid)) : 0;
      vx += nx * avoid - ny * slip;
      vy += ny * avoid + nx * slip;
    }
  }
  if (player && !this.phased) {
    const ox = this.x - player.x, oy = this.y - player.y;
    const d = Math.hypot(ox, oy) || 1;
    const gap = d - this.radius - player.radius;
    const stop = Math.max(0, -(ox*vx + oy*vy)/d - Math.max(0, gap/dt));
    vx += ox/d * stop;
    vy += oy/d * stop;
  }
  const step = dt * Math.min(1, speed / (Math.hypot(vx, vy) || 1));
  const pos = moveWithCollision(floor, this.x, this.y, vx * step, vy * step, this.radius);
  this.vx = (pos.x - this.x) / dt;
  this.vy = (pos.y - this.y) / dt;
  this.x = pos.x;
  this.y = pos.y;
};

Enemy.prototype._cancel = function () {
  // Boss cooldowns include the warning itself. An interrupted volley must
  // repeat the entire warning once the boss regains its target.
  if (this.windup && this.isBoss) this.shootCd = Math.max(1, this.shootCd);
  this.windup = 0;
  this.aimLock = null;
  this.braced = false;
  this.pouncing = false;
};

Enemy.prototype.update = function (dt, floor, player, fire, enemies) {
  if (this.dead || dt <= 0) return;
  this.pendingHit = false;
  this.flash = Math.max(0, this.flash - dt);
  this.braced = false;
  if (this.stun > 0 || !player || player.dead) {
    this._cancel();
    this.vx = this.vy = 0;
    this.stun = Math.max(0, this.stun - dt);
    return;
  }

  this.repath -= dt;
  this.recovery = Math.max(0, this.recovery - dt);
  const dx = player.x - this.x, dy = player.y - this.y;
  const dist = Math.hypot(dx, dy);
  const range = this.questId ? 360 : Math.min(this.aggro, 390);
  const grid = floorGrid(floor);
  const radius = this.isBoss ? 6 : this.canShoot ? 5 : 3;
  const sees = dist <= range && Path.lineClear(grid, this.x, this.y, player.x, player.y, radius);
  if (sees) {
    if (!this.memory && enemies && this.typeId === 'uaec_scout') {
      // Radio once, on acquisition. An alert gives a location, never a
      // firing solution or a chain reaction through the whole dungeon.
      for (const ally of enemies) {
        if (ally === this || ally.isBoss || ally.dead || ally.memory || !ally.typeId.startsWith('uaec_')) continue;
        if (Math.hypot(ally.x-this.x, ally.y-this.y) < 260) ally._remember(player);
      }
      FX.floatText(this.x, this.y - 32, 'ALERT', this.color);
    }
    this._remember(player);
  } else {
    this.memory = Math.max(0, this.memory - dt);
  }

  if (this.pouncing) return this._pounce(dt, floor, player, enemies);
  if (this.canPhase && !this.windup && !this.recovery) {
    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      this.phased = !this.phased;
      this.phaseTimer = this.phased ? .4 : 1.5 + Math.random();
      if (this.phased) this.side *= -1;
    }
  }
  if (this.windup && (this.attackKind === 'shot' || this.attackKind === 'volley') && !sees) {
    this._cancel();
    if (!this.isBoss) this.shootCd = .3;
  }
  if (!sees && !this.windup) {
    const x = this.memory ? this.lastX : this.homeX, y = this.memory ? this.lastY : this.homeY;
    if (this.recovery || Math.hypot(x-this.x, y-this.y) < 5) {
      this.vx = this.vy = 0;
      return;
    }
    const goal = this._route(grid, x, y);
    const mx = goal.x - this.x, my = goal.y - this.y;
    this._look(Math.atan2(my, mx), dt);
    this._move(dt, floor, enemies, mx, my, this.speed * (this.memory ? 1 : .68));
    return;
  }

  this.shootCd -= dt;
  if (this.isBoss) return this._boss(dt, floor, player, fire, enemies, dx, dy, dist);
  const attack = ENEMY_ATTACKS[this.typeId] || ENEMY_ATTACKS.data_mite;
  const angle = Math.atan2(dy, dx);
  if (this.windup) {
    this.windup = Math.min(1, this.windup + dt / attack.tell);
    if (this.windup >= 1) this._release(attack, grid, sees, angle, dist, fire);
    return;
  }
  if (this.recovery) {
    this.vx = this.vy = 0;
    return;
  }

  this._look(angle, dt);
  this.braced = this.typeId === 'uaec_bulwark';
  const shot = attack.kind === 'shot';
  const ready = shot ? typeof fire === 'function' : dist <= attack.reach - 4;
  const nx = dist ? dx / dist : 1, ny = dist ? dy / dist : 0;
  // The player can hug a wall that a larger body cannot reach. Route only
  // as far as contact, including the end of a Widow's committed jump.
  const contact = this.radius + player.radius;
  const walk = Math.max(0, dist - contact);
  const gx = this.x + nx * walk, gy = this.y + ny * walk;
  // Seek a free landing lane instead of jumping into the front rank.
  const crowded = attack.kind === 'pounce' && ready && enemies?.some(other => {
    if (other === this || other.dead || other.phased) return false;
    const ox = other.x - this.x, oy = other.y - this.y;
    const along = Math.max(0, Math.min(walk, ox*nx + oy*ny));
    return Math.hypot(ox-along*nx, oy-along*ny) < this.radius + other.radius;
  });
  if (!this.phased && this.shootCd <= 0 && ready && !crowded && Math.cos(angle - this.facingAngle) > .95 &&
      (attack.kind !== 'pounce' || Path.lineClear(grid, this.x, this.y, gx, gy, this.radius))) {
    this.aimLock = this.facingAngle = angle;
    this.windup = .001;
    this.attackKind = attack.kind;
    // Keep the announced Manta lanes fixed. Fold the vanes and shoot
    // down the centre in a corridor too narrow for the paired bolts.
    if (this.typeId === 'relay_manta') {
      this.lanes = [-24,24].filter(offset => {
        const x=this.x-ny*offset, y=this.y+nx*offset;
        return Path.lineClear(grid,this.x,this.y,x,y,4) &&
          Path.lineClear(grid,x,y,x+dx,y+dy,4);
      });
      if (!this.lanes.length) this.lanes.push(0);
    }
    this.reach = attack.reach || this.aggro;
    this.halfArc = attack.halfArc;
    this.braced = false;
    this.vx = this.vy = 0;
    return;
  }

  let forward = 1, side = 0;
  if (shot) {
    forward = Math.max(-.85, Math.min(1, (dist - attack.distance) / 52));
    side = this.side * attack.strafe;
    if (this.typeId === 'uaec_scout' && this.shootCd > .64 && this.attackedAt) {
      // Break away after firing before working back around the flank.
      forward = -.5;
    }
  } else if (this.phased) {
    forward = dist > 92 ? .7 : -.25;
    side = this.side;
  } else if (crowded) {
    forward = .4;
  } else if (dist < attack.reach - 5) {
    forward = Math.max(-1, Math.min(1, (dist - this.radius - player.radius - 2) / 14));
  } else if (this.typeId === 'data_mite' || this.typeId === 'uaec_guard') {
    side = this.side * .24;
  }
  const narrow = grid.blocked(this.x, this.y, this.radius + 12);
  if (narrow && forward > 0) side = 0;
  const route = forward > 0 && this._route(grid, gx, gy);
  if (route && this.route) {
    this._move(dt, floor, enemies, route.x - this.x, route.y - this.y, this.speed, narrow, player);
  } else {
    this._move(dt, floor, enemies, nx*forward - ny*side, ny*forward + nx*side,
      this.speed * (this.phased ? 1.55 : 1), narrow, player);
  }
};

Enemy.prototype._release = function (attack, grid, sees, angle, dist, fire) {
  const aim = this.aimLock;
  this.shootCd = attack.cooldown;
  this.recovery = attack.recovery;
  this.attackedAt++;
  if (attack.kind === 'strike') {
    this.pendingHit = sees && dist <= this.reach && Math.cos(angle - aim) >= Math.cos(this.halfArc);
  } else if (attack.kind === 'pounce') {
    this.pouncing = true;
    this.travel = this.reach - this.radius - CONFIG.PLAYER_RADIUS;
    this.recovery = 0;
  } else if (fire) {
    const nx = Math.cos(aim), ny = Math.sin(aim);
    const paired = this.typeId === 'relay_manta';
    const damage = this.typeId === 'uaec_marksman' ? this.damage : Math.max(5, this.damage - 2);
    for (const offset of this.lanes || [0]) {
      const x = this.x - ny * offset, y = this.y + nx * offset;
      fire({ x, y, vx:nx*attack.speed, vy:ny*attack.speed, damage,
        life:(this.aggro + 88) / attack.speed, radius:paired ? 4 : 5, owner:'enemy', source:this, color:this.color });
    }
    if (this.typeId !== 'relay_manta') this.side *= -1;
  }
  this.aimLock = null;
  this.windup = 0;
};

// The spider lands on its original bearing. A dodge can carry the player
// completely behind it. Small substeps also stop a fast lunge at a wall.
Enemy.prototype._pounce = function (dt, floor, player, enemies) {
  let remaining = Math.min(this.travel, 380 * dt);
  const x = this.x, y = this.y;
  const ux = Math.cos(this.facingAngle), uy = Math.sin(this.facingAngle);
  while (true) {
    const dx = player.x-this.x, dy = player.y-this.y;
    const gap = Math.hypot(dx, dy) - this.radius - player.radius;
    if (gap <= 0 && ux*dx + uy*dy >= 0) {
      this.pendingHit = true;
      this.travel = 0;
      break;
    }
    if (remaining <= 0) break;
    const step = Math.min(remaining, 5, Math.max(.25, gap));
    const nx = this.x + ux * step, ny = this.y + uy * step;
    if (circleBlocked(floor, nx, ny, this.radius) || enemies?.some(e =>
      e !== this && !e.dead && !e.phased && Math.hypot(nx-e.x, ny-e.y) < this.radius + e.radius)) {
      this.travel = 0;
      break;
    }
    this.x = nx;
    this.y = ny;
    this.travel -= step;
    remaining -= step;
  }
  this.vx = (this.x - x) / dt;
  this.vy = (this.y - y) / dt;
  if (this.travel <= 0) {
    this.pouncing = false;
    this.recovery = ENEMY_ATTACKS.prism_widow.recovery;
  }
};

// Freeze the pattern at lock, so a phase change during a tell cannot add
// surprise shots. The floor display reads this same array until release.
Enemy.prototype._volley = function (voss, phase) {
  const rays=[];
  const shot=(a,speed,loss,life,radius,color)=>rays.push({a,speed,loss,life,radius,color});
  if (voss) {
    for (let i=-phase; i<=phase; i++) shot(this.aimLock + i*.205,235,0,2,7,'#ff533e');
    if (phase>1) for(let i=0;i<phase*4;i++)
      shot(this.aimLock + Math.PI*(i+.5)/(phase*2),125,6,2.6,5,'#ffb74d');
  } else {
    const count=4+phase*2;
    for(let i=0;i<count;i++) shot(Math.PI*2*i/count+this.orbit,145,4,2.5,6,'#c93d2e');
  }
  return rays;
};

// Bounties and Gatekeepers warn before a radial volley. Voss keeps his
// phase-dependent fan and additional staggered ring on the locked bearing.
Enemy.prototype._boss = function (dt, floor, player, fire, enemies, dx, dy, dist) {
  const voss = this.typeId === 'uaec_commander';
  const tell = voss ? .68 : .5;
  const phase = this.bossPhase;
  if (this.shootCd <= tell && fire) {
    this.attackKind = 'volley';
    this.windup = Math.max(.001, Math.min(1, 1 - this.shootCd / tell));
    if (this.aimLock == null) {
      this.aimLock = this.facingAngle = Math.atan2(dy, dx);
      this.volley = this._volley(voss, phase);
    }
    this.vx = this.vy = 0;
    if (this.shootCd > 0) return;
    this.attackedAt++;
    for (const {a,speed,loss,life,radius,color} of this.volley) {
      fire({x:this.x, y:this.y, vx:Math.cos(a)*speed, vy:Math.sin(a)*speed,
        damage:this.damage-loss, life, radius, color, owner:'enemy', source:this});
    }
    if (voss) {
      this.shootCd = 2.4 - phase*.27;
    } else {
      this.orbit += .25;
      this.shootCd = phase === 3 ? 1 : 1.5;
    }
    this._cancel();
    FX.punch(3);
    return;
  }
  this._look(Math.atan2(dy, dx), dt);
  const contact = this.radius + player.radius;
  if (!voss && dist <= contact) {
    this.vx = this.vy = 0;
    return;
  }
  const forward = voss && dist < 95 ? (dist-70) / 25 : 1;
  const side = voss && dist < 150 ? .65 : 0;
  const d = dist || 1;
  this._move(dt, floor, enemies, (dx*forward-dy*side)/d, (dy*forward+dx*side)/d, this.speed);
};

Enemy.prototype.touches = function (player) {
  if (this.dead || this.phased || this.stun > 0) return false;
  var dx = player.x - this.x;
  var dy = player.y - this.y;
  var r = this.radius + player.radius;
  return dx * dx + dy * dy <= r * r;
};

if (typeof window !== 'undefined') window.Enemy = Enemy;
