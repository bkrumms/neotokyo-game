'use strict';

var _pickupId = 0;

/** Ground entity: heal orb or equipment drop */
function Pickup(x, y, opts) {
  opts = opts || {};
  this.id = 'u' + (++_pickupId);
  this.x = x;
  this.y = y;
  this.kind = opts.kind || (opts.item ? 'item' : 'heal');
  this.item = opts.item || null;
  this.radius = 11;
  this.dead = false;
  this.bob = Math.random() * Math.PI * 2;
  this.bytesValue = 0;
  this.holdoff = !!opts.holdoff; // dropped by the player: wait until they step off
  this.fullWarned = false;
}

Pickup.prototype.update = function (dt, player, onItem, onQuest) {
  if (this.dead || !player || player.dead) return;
  this.bob += dt * 4;
  var dx = player.x - this.x;
  var dy = player.y - this.y;
  if (dx * dx + dy * dy > (this.radius + player.radius) * (this.radius + player.radius)) {
    this.holdoff = false;
    this.fullWarned = false;
    return;
  }
  if (this.holdoff) return;

  if (this.kind === 'heal') {
    this.dead = true;
    player.heal(18 + Math.floor(player.level * 1.5));
    AudioFX.pickup();
    FX.burst(this.x, this.y, '#00ff41', 8);
    FX.floatText(this.x, this.y - 12, 'REPAIR', '#00ff41');
  } else if (this.kind === 'quest' && onQuest?.(this)) {
    this.dead = true;
    AudioFX.pickup();
    FX.burst(this.x, this.y, '#ffd865', 14);
    FX.floatText(this.x, this.y - 12, this.name, '#ffd865');
  } else if (this.kind === 'item' && this.item) {
    if (typeof onItem === 'function') {
      var ok = onItem(this.item);
      if (ok) {
        this.dead = true;
        AudioFX.pickup();
        FX.burst(this.x, this.y, '#cfac6a', 8);
        FX.floatText(this.x, this.y - 12, this.item.identified ? this.item.name : 'ITEM', '#cfac6a');
      } else if (!this.fullWarned) {
        this.fullWarned = true;
        FX.floatText(this.x, this.y - 12, 'NO ROOM', '#ff6a5a');
      }
    }
  } else if (this.kind === 'bytes') {
    this.dead = true;
    this.bytesValue = 6 + Math.floor(Math.random() * 10);
    AudioFX.pickup();
    FX.burst(this.x, this.y, '#00e6e6', 8);
  } else if (this.kind === 'scroll') {
    this.dead = true;
    player.recallScrolls = (player.recallScrolls || 0) + 1;
    AudioFX.pickup();
    FX.floatText(this.x, this.y - 12, 'TOWN SCROLL', '#91b4db');
  }
};

if (typeof window !== 'undefined') window.Pickup = Pickup;
