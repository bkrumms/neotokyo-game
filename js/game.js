// =============================================================================
// NeoTokyo: Depth Protocol — game flow
// Title → Angie's Pub (town) ↔ infinite Rift floors. Gear = power / speed /
// accuracy + stat walls.
// =============================================================================
import { Controller } from './control.js';
import { buildDungeon, buildTown, buildTitle } from './render/world.js';

export const STATE = { TITLE: 'title', CREATE: 'create', TOWN: 'town', RUN: 'run', DEATH: 'death' };

export class Game {
  constructor(view) {
    this.view = view;
    this.ui = null;
    this.state = STATE.TITLE;
    this.control = new Controller();
    this.player = null;
    this.pet = null;
    this.preview = null;
    this.turntable = 0;
    this.floor = null;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.explored = null;
    this.hover = null;
    this.run = { depth: 1, seed: 0, bytes: 0, kills: 0, bossKills: 0, active: false };
    this.spawnProjectile = (opts) => this.projectiles.push(new Projectile(opts));
  }

  get moveMarker() { return this.control.marker; }
  get target() { return this.control.target; }

  /** The character the 3D view should be showing right now. */
  showcase() {
    if (this.state === STATE.CREATE) return this.preview;
    if (this.state === STATE.TITLE && !Meta.hasCharacter()) return this.preview || (this.preview = this.freshHero());
    return this.player;
  }

  bossAlive() {
    return this.state === STATE.RUN && !!this.floor && this.floor.isBossFloor && this.enemies.some((e) => !e.dead && e.isBoss);
  }

  freshHero() {
    const p = new Player(0, 0);
    p.newCharacter();
    return p;
  }

  ensurePlayer() {
    if (!this.player) {
      this.player = new Player(0, 0);
      if (Meta.hasCharacter()) {
        this.player.loadFromSave(Meta.data.character);
        if (this.player.spilled.length) {
          for (const item of this.player.spilled) {
            item.gx = item.gy = item.page = -1;
            Meta.data.stash.push(item);
          }
          Bag.arrangeStash(Meta.data.stash);
          this.spillNotice = this.player.spilled.length;
          this.player.spilled = [];
          Meta.saveCharacter(this.player); // save both together so nothing is duplicated
        }
      } else {
        this.player.newCharacter();
        Meta.saveCharacter(this.player);
      }
    }
    if (!this.pet || this.pet.type !== this.player.appearance.pet) {
      this.pet = new Pet(this.player.appearance.pet);
      this.pet.sync(this.player.level);
      this.pet.restore();
    }
    if (this.player.petName) this.pet.name = this.player.petName;
    return this.player;
  }

  /** Character changes are only written to the save while safe in town. */
  persist() {
    if (this.state === STATE.TOWN) Meta.saveCharacter(this.player);
  }

  toast(msg) {
    if (this.ui) this.ui.toast(msg);
  }

  // ── Screens ───────────────────────────────────────────────────────────────

  toTitle() {
    // reload the last town save, dropping anything unsaved from an unfinished dive
    this.player = null;
    this.pet = null;
    this.preview = null;
    if (Meta.hasCharacter()) this.ensurePlayer();
    this.floor = null;
    this.clearEntities();
    this.state = STATE.TITLE;
    this.view.setLevel(buildTitle());
    if (this.ui) this.ui.onState();
  }

  openCreate() {
    this.preview = this.freshHero();
    this.turntable = 0;
    this.state = STATE.CREATE;
    this.view.snap = false;
    if (this.ui) this.ui.onState();
  }

  cancelCreate() {
    this.preview = null;
    this.state = STATE.TITLE;
    if (this.ui) this.ui.onState();
  }

  finishCreate(name, petName) {
    const appearance = Object.assign({}, this.preview.appearance);
    Meta.reset();
    this.player = this.freshHero();
    this.player.name = name || 'Citizen';
    this.player.appearance = appearance;
    this.player.petName = petName || PET_TYPES[appearance.pet].defaultName;
    this.pet = null;
    this.preview = null;
    Meta.saveCharacter(this.player);
    this.goTown(false);
    this.toast('Welcome to the Citadel edge, ' + this.player.name);
  }

  continueGame() {
    this.ensurePlayer();
    this.goTown(false);
  }

  clearEntities() {
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.control.reset();
    this.hover = null;
    FX.reset();
  }

  goTown(depositBytes) {
    this.ensurePlayer();
    const returning = this.state === STATE.RUN || this.state === STATE.DEATH;
    const deposit = depositBytes && this.run.bytes > 0 ? this.run.bytes : 0;
    if (deposit) {
      Meta.addGold(deposit);
      this.run.bytes = 0;
    }
    const p = this.player;
    p.dead = false;
    if (p.hp <= 0) p.hp = p.maxHp;
    else p.heal(Math.round(p.maxHp * 0.15));
    p.mana = p.maxMana;
    Meta.saveCharacter(p);

    this.floor = null;
    this.run.active = false;
    this.state = STATE.TOWN;
    this.clearEntities();
    const spot = returning ? Town.riftReturn : Town.spawn;
    p.x = spot.x;
    p.y = spot.y;
    p.facingAngle = returning ? Math.PI * 0.9 : Math.PI * 0.25;
    p.moving = false;
    p.resetAttack();
    p.castT = 99;
    this.pet.restore();
    this.pet.place(Town.grid(), p.x, p.y);
    this.view.setLevel(buildTown(Town));
    AudioFX.ui();
    if (this.ui) {
      this.ui.onState();
      if (deposit) this.toast('Deposited ' + deposit + ' Bytes');
      if (this.spillNotice) {
        this.toast(this.spillNotice + ' item(s) did not fit your new pack: see the stash');
        this.spillNotice = 0;
      }
    }
  }

  startDive() {
    this.ensurePlayer();
    const p = this.player;
    if (this.state === STATE.TOWN) Meta.saveCharacter(p);
    if (p.dead) p.hp = p.maxHp;
    p.dead = false;
    p.recompute();
    p.mana = p.maxMana;
    Meta.data.dives = (Meta.data.dives || 0) + 1;
    Meta.save();
    Object.assign(this.run, { depth: 1, bytes: 0, kills: 0, bossKills: 0, active: true });
    if (!p.recallScrolls) p.recallScrolls = 1; // one free scroll
    this.pet.sync(p.level);
    this.pet.restore();
    this.state = STATE.RUN;
    this.loadFloor(1);
    AudioFX.exit();
  }

  loadFloor(depth) {
    const floor = generateFloor(depth);
    const p = this.player;
    this.clearEntities();
    this.floor = floor;
    this.run.depth = depth;
    this.run.seed = floor.seed;
    if (depth > Meta.data.deepest) {
      Meta.data.deepest = depth;
      Meta.save();
    }
    p.x = floor.spawn.x;
    p.y = floor.spawn.y;
    p.resetAttack();
    p.castT = 99;
    p.iFrames = 0.4;
    this.pet.place(floorGrid(floor), p.x, p.y);

    this.enemies = floor.enemySpawns.map((s) => {
      const e = new Enemy(s.x, s.y, s.roomId, s.typeId, floor.scale);
      e.dropDepth = depth;
      e.level = depth;
      return e;
    });
    for (const g of floor.groundLoot || []) {
      if (g.item) this.pickups.push(new Pickup(g.x, g.y, { kind: 'item', item: g.item }));
      else this.pickups.push(new Pickup(g.x, g.y, { kind: g.kind }));
    }
    if (Math.random() < 0.2) {
      const room = floor.rooms[1] || floor.rooms[0];
      this.pickups.push(new Pickup((room.cx + 0.5) * CONFIG.TILE, (room.cy + 0.5) * CONFIG.TILE, { kind: 'scroll' }));
    }

    this.explored = new Uint8Array(floor.cols * floor.rows);
    if (p.signalMaps > 0) {
      p.signalMaps -= 1;
      this.explored.fill(1);
      this.toast('Signal Map: floor revealed');
    }
    this.reveal();
    this.view.setLevel(buildDungeon(floor));
    if (this.ui) this.ui.onState();
    if (floor.isBossFloor) {
      AudioFX.boss();
      if (this.ui) this.ui.announce('Level ' + depth, 'A Gatekeeper guards the way down');
    } else if (this.ui) this.ui.announce('Level ' + depth, floor.biome.name);
  }

  reveal() {
    const f = this.floor, T = CONFIG.TILE, R = 6;
    const px = Math.floor(this.player.x / T), py = Math.floor(this.player.y / T);
    for (let y = Math.max(0, py - R); y <= Math.min(f.rows - 1, py + R); y++) {
      for (let x = Math.max(0, px - R); x <= Math.min(f.cols - 1, px + R); x++) {
        if ((x - px) * (x - px) + (y - py) * (y - py) <= R * R) this.explored[y * f.cols + x] = 1;
      }
    }
  }

  // ── Actions (mouse, hotkeys and UI buttons all come through here) ──────────

  interact(target) {
    if (this.state === STATE.TOWN) {
      if (target.type === 'npc') this.ui.openDialog(target.ref);
      else if (target.type === 'chest') this.ui.open('stash');
      else if (target.type === 'portal') this.startDive();
    } else if (this.state === STATE.RUN && target.type === 'shrine') this.shrineRecall();
  }

  interactNearest() {
    const p = this.player;
    const near = (o, r) => Math.hypot(o.x - p.x, o.y - p.y) <= r;
    if (this.state === STATE.TOWN) {
      const npc = Town.npcs.filter((n) => near(n, 78)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (npc) this.interact({ type: 'npc', ref: npc });
      else if (near(Town.chest, 74)) this.interact({ type: 'chest' });
      else if (near(Town.portal, 70)) this.interact({ type: 'portal' });
    } else if (this.state === STATE.RUN && this.floor.shrine && near(this.floor.shrine, 60)) this.shrineRecall();
  }

  useSlot(n) {
    const p = this.player;
    if (this.state !== STATE.RUN && this.state !== STATE.TOWN) return;
    if (n === 1) {
      if (!p.usePotion()) this.toast(p.potions <= 0 ? 'No potions. Angie sells them.' : 'Your Integrity is already full');
    } else if (n === 2) {
      if (!p.useVial()) this.toast(p.pranaVials <= 0 ? 'No Prana vials. Angie sells them.' : 'Your Prana is already full');
    } else if (n === 3) {
      if (this.state === STATE.RUN) this.tryRecall();
      else this.toast('You are already in town');
    } else return;
    this.persist();
  }

  tryRecall() {
    if (this.state !== STATE.RUN) return false;
    const p = this.player;
    if (p.recallScrolls > 0) {
      p.recallScrolls -= 1;
      this.goTown(true);
      return true;
    }
    const s = this.floor.shrine;
    if (s && Math.hypot(p.x - s.x, p.y - s.y) < 60) return this.shrineRecall();
    this.toast('No town scroll');
    return false;
  }

  shrineRecall() {
    const cost = CONFIG.RECALL_COST;
    if (this.run.bytes >= cost) this.run.bytes -= cost;
    else if (!Meta.spendGold(cost)) {
      this.toast('The shrine wants ' + cost + ' Bytes');
      return false;
    }
    this.goTown(true);
    this.toast('Shrine recall');
    return true;
  }

  equip(item) {
    if (!item.identified) return this.toast('Identify it first (see Nyx)');
    const res = this.player.equip(item);
    if (!res.ok) return this.toast(res.reason);
    AudioFX.pickup();
    this.persist();
    return true;
  }

  unequip(slot) {
    if (!this.player.equipment[slot]) return;
    if (!this.player.unequip(slot)) return this.toast('No room in your pack');
    AudioFX.ui();
    this.persist();
    return true;
  }

  removeFromPack(item) {
    return Bag.remove(this.player.inventory, item);
  }

  /** The container an item currently sits in: 'bag', 'stash', a worn slot, or null. */
  whereIs(item) {
    if (this.player.inventory.includes(item)) return 'bag';
    if (Meta.data.stash.includes(item)) return 'stash';
    return Object.keys(this.player.equipment).find((s) => this.player.equipment[s] === item) || null;
  }

  /** Take an item out of wherever it is. Callers must put it somewhere else. */
  detach(item) {
    const from = this.whereIs(item);
    if (from === 'bag') Bag.remove(this.player.inventory, item);
    else if (from === 'stash') Bag.remove(Meta.data.stash, item);
    else if (from) {
      this.player.equipment[from] = null;
      this.player.recompute();
    }
    return from;
  }

  /**
   * Drag-and-drop onto a grid cell. Moves the item, or swaps with exactly one
   * item underneath (returned so it can be picked up). Returns false if blocked.
   */
  placeAt(item, where, x, y, page = 0) {
    const stash = where === 'stash';
    if (stash && this.state !== STATE.TOWN) return false;
    const list = stash ? Meta.data.stash : this.player.inventory;
    const cols = stash ? CONFIG.STASH_COLS : CONFIG.BAG_COLS;
    const rows = stash ? CONFIG.STASH_ROWS : CONFIG.BAG_ROWS;
    if (!Bag.inBounds(cols, rows, item, x, y)) return false;
    const under = Bag.blockers(list, item, x, y, page);
    if (under.length > 1) return false;
    this.detach(item);
    const other = under[0] || null;
    Bag.put(list, item, { x, y, page });
    if (other) {
      // the displaced item is now in hand; park it where the held one was if it can't stay
      Bag.remove(list, other);
      Bag.forget(other);
      other.gx = other.gy = other.page = -1;
      list.push(other);
    }
    AudioFX.ui();
    this.persist();
    return other || true;
  }

  /** Give unplaced items (just displaced by a swap) a home. */
  settle() {
    for (const item of this.player.inventory.filter((i) => !Bag.placed(i))) {
      Bag.remove(this.player.inventory, item);
      Bag.forget(item);
      if (Bag.toPack(this.player.inventory, item)) continue;
      if (this.state === STATE.RUN) this.pickups.push(new Pickup(this.player.x, this.player.y, { kind: 'item', item, holdoff: true }));
      else {
        item.gx = item.gy = item.page = -1;
        Meta.data.stash.push(item);
      }
    }
    Bag.arrangeStash(Meta.data.stash);
    this.persist();
  }

  drop(item) {
    if (this.state !== STATE.RUN) return this.toast('Sell or stash it while in town');
    if (!this.detach(item)) return;
    Bag.forget(item);
    this.pickups.push(new Pickup(this.player.x, this.player.y, { kind: 'item', item, holdoff: true }));
    AudioFX.ui();
    return true;
  }

  sell(item) {
    if (this.state !== STATE.TOWN || !this.detach(item)) return;
    const value = Town.sellValue(item);
    Meta.addGold(value);
    AudioFX.pickup();
    this.toast('Sold for ' + value + ' Bytes');
    this.persist();
    return true;
  }

  identify(item) {
    if (item.identified) return;
    if (!Meta.spendGold(CONFIG.IDENTIFY_COST)) return this.toast('Need ' + CONFIG.IDENTIFY_COST + ' Bytes');
    identifyItem(item);
    AudioFX.pickup();
    this.toast('It is a ' + item.name + '!');
    this.persist();
    return true;
  }

  stash(item, page) {
    const spot = Bag.findSpot(Meta.data.stash, CONFIG.STASH_COLS, CONFIG.STASH_ROWS, item, CONFIG.STASH_PAGES, page);
    if (!spot) return this.toast('The stash is full');
    this.detach(item);
    Bag.put(Meta.data.stash, item, spot);
    AudioFX.ui();
    this.persist();
    return true;
  }

  unstash(item) {
    const spot = Bag.findSpot(this.player.inventory, CONFIG.BAG_COLS, CONFIG.BAG_ROWS, item);
    if (!spot) return this.toast('No room in your pack');
    Bag.remove(Meta.data.stash, item);
    Bag.put(this.player.inventory, item, spot);
    Bag.arrangeStash(Meta.data.stash);
    AudioFX.ui();
    this.persist();
    return true;
  }

  buy(entry) {
    const res = Town.buy(entry, this.player);
    this.toast(res.msg);
    if (res.ok) AudioFX.pickup();
  }

  spendStat(stat) {
    if (!this.player.spendStat(stat)) return;
    AudioFX.ui();
    this.persist();
  }

  // ── Simulation ────────────────────────────────────────────────────────────

  handleEnemyDeath(e) {
    const run = this.run;
    run.bytes += e.bytes;
    run.kills += 1;
    const level = this.player.level;
    this.player.addXp(e.xp);
    if (this.player.level > level) this.pet.sync(this.player.level);
    const drop = (x, opts) => this.pickups.push(new Pickup(x, e.y, opts));
    if (e.isBoss) {
      run.bossKills += 1;
      if (run.depth >= CONFIG.QUEST_BOSS_DEPTH) {
        Meta.data.questBossSlain = true;
        Meta.save();
        if (this.ui) this.ui.announce('Quest Complete', 'Gatekeeper Null has fallen');
      }
      drop(e.x, { kind: 'item', item: rollLoot(run.depth + 2, Math.random) });
      drop(e.x + 20, { kind: 'item', item: rollLoot(run.depth + 1, Math.random) });
    } else if (Math.random() < 0.22 + Math.min(0.2, run.depth * 0.01)) {
      drop(e.x, { kind: 'item', item: rollLoot(run.depth, Math.random) });
    } else if (Math.random() < 0.15) drop(e.x, { kind: 'heal' });
  }

  checkStairs() {
    const f = this.floor, p = this.player;
    const d = Math.hypot(p.x - f.stairs.x, p.y - f.stairs.y);
    if (d >= 32) {
      this.sealWarned = false;
      return;
    }
    if (this.bossAlive()) {
      if (!this.sealWarned) this.toast('Defeat the Gatekeeper first');
      this.sealWarned = true;
      return;
    }
    AudioFX.exit();
    this.loadFloor(this.run.depth + 1);
  }

  updateTown(dt) {
    const p = this.player;
    const grid = Town.grid();
    const intent = this.control.update(dt, this, grid);
    if (this.state !== STATE.TOWN) return; // an interaction changed the scene
    p.tick(dt);
    p.moving = intent.mx !== 0 || intent.my !== 0;
    if (p.moving) {
      const len = Math.hypot(intent.mx, intent.my);
      const step = Math.min(p.speed * dt, intent.maxStep != null ? intent.maxStep : 1e9);
      const next = Town.move(p.x, p.y, (intent.mx / len) * step, (intent.my / len) * step, p.radius);
      p.x = next.x;
      p.y = next.y;
      p.facingAngle = Math.atan2(intent.my, intent.mx);
    }
    this.pet.update(dt, grid, p, []);
  }

  updateRun(dt) {
    const p = this.player;
    const floor = this.floor;
    const grid = floorGrid(floor);
    const intent = this.control.update(dt, this, grid);
    if (this.state !== STATE.RUN || this.floor !== floor) return;

    p.update(dt, intent, floor, this.spawnProjectile, this.enemies);
    this.pet.update(dt, grid, p, this.enemies);
    for (const e of this.enemies) e.update(dt, floor, p, this.spawnProjectile);
    for (const u of this.pickups) u.update(dt, p, (item) => p.addToInventory(item));

    resolveMelee(p, this.enemies, grid);
    updateProjectiles(this.projectiles, dt, floor, this.enemies, p);
    resolveContact(p, this.enemies);

    for (let k = this.enemies.length - 1; k >= 0; k--) {
      if (this.enemies[k].dead) {
        const e = this.enemies[k];
        this.enemies.splice(k, 1);
        this.handleEnemyDeath(e);
      }
    }
    this.pickups = this.pickups.filter((u) => !u.dead);

    if (p.dead) {
      p.inventory = []; // the dive bag is lost
      Meta.addGold(this.run.bytes);
      this.run.bytes = 0;
      Meta.saveCharacter(p);
      Meta.data.kills += this.run.kills;
      Meta.save();
      p.moving = false;
      this.state = STATE.DEATH;
      this.control.reset();
      this.hover = null;
      if (this.ui) this.ui.onState();
      return;
    }

    this.reveal();
    this.checkStairs();
  }

  update(dt) {
    if (this.ui) this.ui.handleKeys();
    const live = this.state === STATE.TOWN || this.state === STATE.RUN;
    const blocked = this.ui && this.ui.blocking();

    if (live && !blocked) {
      const m = Input.mouse;
      this.hover = m.inside ? this.view.pick(this, m.x, m.y) : null;
      if (Input.consume('zoomIn')) this.view.zoom = Math.max(0.68, this.view.zoom - 0.08);
      if (Input.consume('zoomOut')) this.view.zoom = Math.min(1.4, this.view.zoom + 0.08);
      if (FX.hitstop > 0) {
        // Impact pauses movement, but shouldn't slow the equipped weapon's beat.
        if (this.state === STATE.RUN) this.player.swingT += dt;
        FX.update(dt);
      } else {
        if (this.state === STATE.TOWN) this.updateTown(dt);
        else this.updateRun(dt);
        FX.update(dt);
      }
    } else {
      // paused behind a window, or on a menu screen
      this.hover = null;
      if (this.player) {
        this.player.moving = false;
        this.player.attackHeld = false;
      }
      if (this.pet) this.pet.moving = false;
      Input.consume('click');
      Input.consume('attackKey');
      Input.consume('rightClick');
      Input.consume('cast');
      this.control.reset();
      if (this.state === STATE.DEATH) {
        this.player.tick(dt);
        FX.update(dt);
      } else if (this.state === STATE.TOWN) FX.update(dt);
    }
  }
}
