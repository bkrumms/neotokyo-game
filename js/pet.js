'use strict';

/**
 * Fate-style companion: follows you, bites whatever is nearby, and flees
 * (instead of dying) when badly hurt, rejoining once it has recovered.
 */
var PET_TYPES = {
  hound: { name: 'Cyber Hound', defaultName: 'Skoot' },
  cat: { name: 'Byte Cat', defaultName: 'Pixel' },
  drake: { name: 'Glitch Drake', defaultName: 'Ember' },
};

function Pet(type) {
  this.type = PET_TYPES[type] ? type : 'hound';
  this.name = PET_TYPES[this.type].defaultName;
  this.x = 0;
  this.y = 0;
  this.radius = 11;
  this.level = 1;
  this.maxHp = 50;
  this.hp = 50;
  this.damage = 6;
  this.fleeing = false;
  this.fighting = false;
  this.moving = false;
  this.facingAngle = 0;
  this.swingT = 99;
  this.biteCd = 0;
  this.hurtCd = 0;
  this.path = null;
  this.repathT = 0;
}

Pet.prototype.sync = function (level) {
  var ratio = this.hp / Math.max(1, this.maxHp);
  this.level = level;
  this.maxHp = 44 + level * 11;
  this.damage = Math.round(3 + level * 1.6);
  this.hp = Math.min(this.maxHp, this.maxHp * ratio);
};

Pet.prototype.place = function (grid, x, y) {
  var spots = [[-30, 24], [24, -30], [-30, 0], [0, 30], [30, 0], [0, -30], [0, 0]];
  for (var i = 0; i < spots.length; i++) {
    this.x = x + spots[i][0];
    this.y = y + spots[i][1];
    if (!grid || !grid.blocked(this.x, this.y, this.radius)) break;
  }
  this.path = null;
};

Pet.prototype.restore = function () {
  this.hp = this.maxHp;
  this.fleeing = false;
};

Pet.prototype._walk = function (dt, grid, tx, ty, speed) {
  var dx = tx - this.x, dy = ty - this.y;
  var d = Math.hypot(dx, dy);
  if (d < 3) return;
  this.repathT -= dt;
  if (Path.lineClear(grid, this.x, this.y, tx, ty, this.radius)) {
    this.path = null;
  } else {
    if (!this.path || this.repathT <= 0) {
      this.path = Path.find(grid, this.x, this.y, tx, ty, this.radius);
      this.repathT = 0.5;
    }
    if (this.path && this.path.length) {
      if (Math.hypot(this.path[0].x - this.x, this.path[0].y - this.y) < 6 && this.path.length > 1) this.path.shift();
      dx = this.path[0].x - this.x;
      dy = this.path[0].y - this.y;
      d = Math.hypot(dx, dy) || 1;
    }
  }
  var step = Math.min(d, speed * dt);
  var nx = this.x + (dx / d) * step, ny = this.y + (dy / d) * step;
  var moved = false;
  if (!grid.blocked(nx, this.y, this.radius)) { this.x = nx; moved = true; }
  if (!grid.blocked(this.x, ny, this.radius)) { this.y = ny; moved = true; }
  if (moved) {
    this.moving = true;
    this.facingAngle = Math.atan2(dy, dx);
  }
};

Pet.prototype.update = function (dt, grid, player, enemies) {
  this.moving = false;
  this.fighting = false;
  this.swingT += dt;
  if (this.biteCd > 0) this.biteCd -= dt;
  if (this.hurtCd > 0) this.hurtCd -= dt;

  var dp = Math.hypot(player.x - this.x, player.y - this.y);
  if (dp > 430) this.place(grid, player.x, player.y);

  // Enemies touching the pet hurt it
  if (!this.fleeing && this.hurtCd <= 0) {
    for (var i = 0; i < enemies.length; i++) {
      var h = enemies[i];
      if (h.dead || h.phased) continue;
      if (Math.hypot(h.x - this.x, h.y - this.y) <= h.radius + this.radius + 2) {
        var hit = Math.max(1, Math.round(h.damage * 0.55));
        this.hp -= hit;
        this.hurtCd = 0.9;
        FX.floatText(this.x, this.y, '-' + hit, '#ff9a6a');
        if (this.hp <= 0) {
          this.hp = 0;
          this.fleeing = true;
          FX.floatText(this.x, this.y, this.name + ' is fleeing!', '#ffd27a');
        }
        break;
      }
    }
  }

  var target = null;
  if (!this.fleeing) {
    var best = 150;
    for (var j = 0; j < enemies.length; j++) {
      var e = enemies[j];
      if (e.dead || e.phased) continue;
      var near = Math.hypot(e.x - player.x, e.y - player.y);
      if (near < best && Path.lineClear(grid, this.x, this.y, e.x, e.y, 4)) { best = near; target = e; }
    }
  }

  var speed = player.speed * 1.12;
  if (target) {
    this.fighting = true;
    var reach = target.radius + this.radius + 6;
    var d = Math.hypot(target.x - this.x, target.y - this.y);
    if (d > reach) this._walk(dt, grid, target.x, target.y, speed);
    else {
      this.facingAngle = Math.atan2(target.y - this.y, target.x - this.x);
      if (this.biteCd <= 0) {
        this.biteCd = 1.15;
        this.swingT = 0;
        target.takeDamage(this.damage);
      }
    }
  } else if (dp > 52) {
    var back = player.facingAngle + Math.PI + 0.7;
    var fx = player.x + Math.cos(back) * 38, fy = player.y + Math.sin(back) * 38;
    if (grid.blocked(fx, fy, this.radius)) { fx = player.x; fy = player.y; }
    if (player.sprinting) speed *= CONFIG.SPRINT_MULTIPLIER;
    this._walk(dt, grid, fx, fy, dp > 150 ? speed * 1.25 : speed * 0.95);
  }

  var regen = this.fleeing ? 0.07 : this.fighting ? 0 : 0.025;
  this.hp = Math.min(this.maxHp, this.hp + this.maxHp * regen * dt);
  if (this.fleeing && this.hp >= this.maxHp * 0.6) {
    this.fleeing = false;
    FX.floatText(this.x, this.y, this.name + ' is back!', '#9dffa8');
  }
};

if (typeof window !== 'undefined') {
  window.Pet = Pet;
  window.PET_TYPES = PET_TYPES;
}
