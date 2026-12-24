// Click to walk. In the Rift, holding the button also attacks while closing in.

const DIAG = Math.SQRT1_2;
const REACH = { npc: 56, chest: 62, portal: 34, shrine: 50, pickup: 4, stairs: 4 };
const GROUND_HOLD = 0.12; // Let a quick click on the floor remain a move order.

export class Controller {
  constructor() {
    this.reset();
  }

  reset() {
    this.cmd = null;
    this.stuck = 0;
    this.last = null;
    this.attackDelay = null;
  }

  get marker() {
    return this.cmd && this.cmd.type === 'move' ? this.cmd : null;
  }

  get target() {
    return this.cmd && this.cmd.type === 'attack' ? this.cmd.enemy : null;
  }

  update(dt, game, grid) {
    const intent = { mx: 0, my: 0, aim: null, attack: false, cast: false };
    const p = game.player;
    const m = Input.mouse;
    const inRun = game.state === 'run';
    const hover = game.hover;
    const ground = m.inside ? game.view.ground(m.x, m.y) : null;
    const clicked = Input.consume('click');
    const attackPressed = Input.consume('attackKey');

    if (clicked) {
      this.attackDelay = null;
      if (inRun && m.ctrl) {
        this.cmd = null;
        this.attackDelay = 0;
      } else if (inRun && hover && hover.type === 'enemy') {
        this.cmd = { type: 'attack', enemy: hover.ref, repath: 0 };
        this.attackDelay = 0;
      } else if (hover) {
        if (hover.type === 'pickup') hover.ref.holdoff = false;
        this.cmd = { type: 'use', hover, repath: 0 };
      } else if (ground) {
        this.cmd = { type: 'move', x: ground.x, y: ground.y, follow: true, dirty: true, repath: 0 };
        if (inRun) this.attackDelay = GROUND_HOLD;
      }
      this.stuck = 0;
    } else if (!m.leftHeld) {
      this.attackDelay = null;
      if (this.target) this.cmd = null;
      if (this.marker) this.cmd.follow = false;
    } else if (this.marker && this.cmd.follow && ground) {
      if (Math.hypot(ground.x - this.cmd.x, ground.y - this.cmd.y) > 6) {
        this.cmd.x = ground.x;
        this.cmd.y = ground.y;
        this.cmd.dirty = true;
      }
    }

    if (this.target && (this.target.dead || !game.enemies.includes(this.target))) this.cmd = null;
    if (inRun && this.attackDelay != null) {
      if (m.ctrl) this.cmd = null;
      else if (!this.target && hover?.type === 'enemy' && !hover.ref.dead) {
        this.cmd = { type: 'attack', enemy: hover.ref, repath: 0 };
      }
      this.attackDelay = m.ctrl || this.target ? 0 : Math.max(0, this.attackDelay - dt);
    }

    // keyboard movement is screen-relative and cancels any click order
    const ix = (Input.right ? 1 : 0) - (Input.left ? 1 : 0);
    const iy = (Input.down ? 1 : 0) - (Input.up ? 1 : 0);
    if (ix || iy) {
      this.cmd = null;
      intent.mx = (ix + iy) * DIAG;
      intent.my = (iy - ix) * DIAG;
    }

    if (this.cmd) this.follow(dt, game, grid, intent);
    intent.sprint = m.shift && (intent.mx !== 0 || intent.my !== 0);

    // Attack independently of pathfinding, even when the target dies or is out of reach.
    if (inRun && this.attackDelay === 0) {
      intent.attack = true;
      const aim = this.target || ground;
      if (aim && Math.hypot(aim.x - p.x, aim.y - p.y) > 1) intent.aim = Math.atan2(aim.y - p.y, aim.x - p.x);
    } else if (inRun && (Input.attackKey || attackPressed)) {
      intent.attack = true;
      if (!ix && !iy) {
        const near = this.nearest(game, p.wpn.kind === 'ranged' ? p.wpn.range : p.wpn.range + 40);
        if (near) intent.aim = Math.atan2(near.y - p.y, near.x - p.x);
      }
    }

    const right = Input.consume('rightClick');
    const key = Input.consume('cast');
    if (inRun && (right || key || m.rightHeld)) {
      if (right || key || p.mana >= CONFIG.SPELL_COST) intent.cast = true;
    }
    return intent;
  }

  nearest(game, range) {
    let best = null, bd = range;
    for (const e of game.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - game.player.x, e.y - game.player.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  follow(dt, game, grid, intent) {
    const p = game.player;
    const c = this.cmd;
    c.repath -= dt;

    if (c.type === 'attack') {
      const e = c.enemy;
      // Reach only controls when to stop walking.
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      const ranged = p.wpn.kind === 'ranged';
      const reach = ranged ? Math.min(p.wpn.range * 0.8, 290) : p.wpn.range * 0.82 + e.radius * 0.8;
      if (d <= reach && Path.lineClear(grid, p.x, p.y, e.x, e.y, 3)) {
        this.stuck = 0;
        return;
      }
      if (c.repath <= 0) { c.path = Path.find(grid, p.x, p.y, e.x, e.y, p.radius); c.repath = 0.22; }
      this.steer(dt, p, intent);
      return;
    }

    if (c.type === 'use') {
      const h = c.hover;
      const target = h.type === 'pickup' ? h.ref : h;
      if (h.type === 'pickup' && h.ref.dead) { this.cmd = null; return; }
      const d = Math.hypot(target.x - p.x, target.y - p.y);
      if (d <= REACH[h.type]) {
        this.cmd = null;
        p.facingAngle = Math.atan2(target.y - p.y, target.x - p.x);
        game.interact(h);
        return;
      }
      if (c.repath <= 0 || !c.path) { c.path = Path.find(grid, p.x, p.y, target.x, target.y, p.radius); c.repath = 0.6; }
      if (!this.steer(dt, p, intent)) {
        // solid fixtures can only be approached: interact from as close as we got
        this.cmd = null;
        if (d <= REACH[h.type] + 36) game.interact(h);
      }
      return;
    }

    if (c.dirty && (c.repath <= 0 || !c.path)) {
      c.path = Path.find(grid, p.x, p.y, c.x, c.y, p.radius);
      c.dirty = false;
      c.repath = 0.1;
    }
    if (!this.steer(dt, p, intent) && !c.follow) this.cmd = null;
  }

  /** Walk along the current path. Returns false when there is nowhere left to go. */
  steer(dt, p, intent) {
    const c = this.cmd;
    if (!c.path) return false;
    while (c.path.length && Math.hypot(c.path[0].x - p.x, c.path[0].y - p.y) < 3) c.path.shift();
    if (!c.path.length) return false;
    const wp = c.path[0];
    const d = Math.hypot(wp.x - p.x, wp.y - p.y);
    intent.mx = (wp.x - p.x) / d;
    intent.my = (wp.y - p.y) / d;
    // A sprint can cross a corner waypoint in a single frame.
    intent.maxStep = d;
    // give up if something keeps us from moving
    const moved = this.last ? Math.hypot(p.x - this.last.x, p.y - this.last.y) : 9;
    this.stuck = moved < p.speed * dt * 0.2 ? this.stuck + dt : 0;
    this.last = { x: p.x, y: p.y };
    if (this.stuck > 0.45) {
      this.stuck = 0;
      c.path = null;
      return false;
    }
    return true;
  }
}
