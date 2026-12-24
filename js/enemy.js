'use strict';

var _enemyId = 0;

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
  this.damage = Math.round(def.damage * (0.9 + 0.1 * (scale || 1)));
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
}

Enemy.prototype.takeDamage = function (amount, weaponArt) {
  if (this.dead || amount <= 0) return 0;
  if (this.phased) {
    FX.floatText(this.x, this.y - 12, 'PHASE', '#7866e4');
    return 0;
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

Enemy.prototype.update = function (dt, floor, player, spawnProjectile) {
  if (this.dead) return;
  if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
  if (this.stun > 0) {
    this.stun = Math.max(0, this.stun - dt);
    return;
  }

  if (this.canPhase) {
    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      this.phased = !this.phased;
      this.phaseTimer = this.phased ? 0.4 : 1.5 + Math.random();
    }
  }

  if (!player || player.dead) return;

  if (this.isBoss) {
    if (this.questId && Math.hypot(this.x-player.x,this.y-player.y)>360) return;
    if (this.typeId === 'uaec_commander') return this._command(dt, floor, player, spawnProjectile);
    this._updateBoss(dt, floor, player, spawnProjectile);
    return;
  }

  var dx = player.x - this.x;
  var dy = player.y - this.y;
  var dist = Math.hypot(dx, dy);

  if (this.canShoot) {
    this.shootCd -= dt;
    if (dist < this.aggro && this.shootCd <= 0 && typeof spawnProjectile === 'function') {
      this.shootCd = 1.7;
      this.attackedAt = (this.attackedAt || 0) + 1;
      var ang = Math.atan2(dy, dx);
      spawnProjectile({
        x: this.x, y: this.y,
        vx: Math.cos(ang) * 155, vy: Math.sin(ang) * 155,
        damage: Math.max(5, this.damage - 2),
        life: 2.2, radius: 5, owner: 'enemy', source: this, color: this.color,
      });
    }
    if (dist < 110 && dist > 1) {
      var nx = -dx / dist;
      var ny = -dy / dist;
      var pos = moveWithCollision(floor, this.x, this.y, nx * this.speed * dt, ny * this.speed * dt, this.radius);
      this.x = pos.x;
      this.y = pos.y;
      return;
    }
  }

  if (dist < this.aggro && dist > 4 && !this.phased) {
    var sx = dx / dist;
    var sy = dy / dist;
    if (this.isElite) {
      this.orbit += dt * 2;
      sx += Math.cos(this.orbit) * 0.3;
      sy += Math.sin(this.orbit) * 0.3;
    }
    var p2 = moveWithCollision(floor, this.x, this.y, sx * this.speed * dt, sy * this.speed * dt, this.radius);
    this.x = p2.x;
    this.y = p2.y;
  }
};

// Voss locks onto a position before firing. Moving during the windup dodges
// the centre burst. Later volleys widen and send a second wave between shots.
Enemy.prototype._command = function (dt, floor, player, fire) {
  const dx=player.x-this.x, dy=player.y-this.y, dist=Math.hypot(dx,dy)||1;
  if (dist>this.aggro || !Path.lineClear(floorGrid(floor),this.x,this.y,player.x,player.y,5)) {
    this.aimLock=null;
    return;
  }
  this.shootCd-=dt;
  const phase=this.bossPhase;
  if (this.shootCd<=.68 && this.aimLock==null) this.aimLock=Math.atan2(dy,dx);
  if (this.aimLock!=null) {
    if (this.shootCd>0 || !fire) return;
    this.attackedAt=(this.attackedAt||0)+1;
    for (let i=-phase; i<=phase; i++) {
      const angle=this.aimLock+i*.205;
      fire({x:this.x,y:this.y,vx:Math.cos(angle)*235,vy:Math.sin(angle)*235,
        damage:this.damage,life:2,radius:7,owner:'enemy',source:this,color:'#ff533e'});
    }
    if (phase>1) {
      for(let i=0;i<phase*4;i++) {
        const angle=this.aimLock+Math.PI*(i+.5)/(phase*2);
        fire({x:this.x,y:this.y,vx:Math.cos(angle)*125,vy:Math.sin(angle)*125,
          damage:this.damage-6,life:2.6,radius:5,owner:'enemy',source:this,color:'#ffb74d'});
      }
    }
    this.shootCd=2.4-phase*.27;
    this.aimLock=null;
    FX.punch(3);
    return;
  }
  const stride=this.speed*dt/dist, strafe=dist<150 ? .65 : 0;
  const pos=moveWithCollision(floor,this.x,this.y,(dx-dy*strafe)*stride,(dy+dx*strafe)*stride,this.radius);
  this.x=pos.x;
  this.y=pos.y;
};

Enemy.prototype._updateBoss = function (dt, floor, player, spawnProjectile) {
  this.shootCd -= dt;
  var dx = player.x - this.x;
  var dy = player.y - this.y;
  var dist = Math.hypot(dx, dy) || 1;

  if (this.shootCd <= 0 && typeof spawnProjectile === 'function') {
    this.shootCd = this.bossPhase === 3 ? 1.0 : 1.5;
    this.attackedAt = (this.attackedAt || 0) + 1;
    var n = 4 + this.bossPhase * 2;
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + this.orbit;
      spawnProjectile({
        x: this.x, y: this.y,
        vx: Math.cos(a) * 145, vy: Math.sin(a) * 145,
        damage: this.damage - 4, life: 2.5, radius: 6,
        owner: 'enemy', source: this, color: '#c93d2e',
      });
    }
    this.orbit += 0.25;
    FX.punch(3);
  }

  // Keep a bounty's silhouette readable once it reaches melee range.
  if (this.questId && dist <= this.radius + player.radius) return;
  var nx = dx / dist;
  var ny = dy / dist;
  var pos = moveWithCollision(floor, this.x, this.y, nx * this.speed * dt, ny * this.speed * dt, this.radius);
  this.x = pos.x;
  this.y = pos.y;
};

Enemy.prototype.touches = function (player) {
  if (this.dead || this.phased || this.stun > 0) return false;
  var dx = player.x - this.x;
  var dy = player.y - this.y;
  var r = this.radius + player.radius;
  return dx * dx + dy * dy <= r * r;
};

if (typeof window !== 'undefined') window.Enemy = Enemy;
