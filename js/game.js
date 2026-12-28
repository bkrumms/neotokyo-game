// =============================================================================
// NeoTokyo: Depth Protocol — game flow
// Title → Citadel Edge (town) ↔ infinite Rift floors. Gear = power / speed /
// accuracy + stat walls.
// =============================================================================
import { Controller } from './control.js';
import { seatVisitors, spawnQuests, questKill, collectQuest, done } from './quests.js';
import { buildDungeon, buildTown, buildTitle } from './render/world.js';
import { RiftIntro } from './render/intro.js';
import { wanderingMerchant, moveMerchant } from './merchant.js';

export const STATE = { TITLE: 'title', CREATE: 'create', INTRO: 'intro', TOWN: 'town', RUN: 'run', DEATH: 'death' };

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

  // During a dive, run.bytes is the net change to the town balance. Spending
  // beyond carried loot must roll back with the pack if the dive is abandoned.
  get availableBytes() {
    return Meta.data.gold + (this.state === STATE.RUN ? this.run.bytes : 0);
  }

  get tradingInRift() {
    const n = this.floor?.merchant;
    return this.state === STATE.RUN && !!n && this.ui?.left === 'vendor' && this.ui.arg === n;
  }

  /** The character the 3D view should be showing right now. */
  showcase() {
    if (this.state === STATE.CREATE) return this.preview;
    if (this.state === STATE.TITLE && !Meta.hasCharacter()) return this.preview || (this.preview = this.freshHero());
    return this.player;
  }

  bossAlive() {
    return this.state === STATE.RUN && !!this.floor && this.floor.isBossFloor && this.enemies.some((e) => !e.dead && e.isBoss);
  }

  get canRetire() {
    return this.state === STATE.TOWN && !!Meta.data.campaign.sealed;
  }

  get freeReturn() {
    return this.state === STATE.RUN && !!this.floor?.isBreach && Meta.data.campaign.sealed;
  }

  get sealMessage() {
    return this.floor?.isBreach ? 'Defeat Commander Voss' : 'Defeat the Gatekeeper';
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
        const saved = Meta.data.character;
        const returned = Math.max(0, Proficiency.spent(saved.weaponRanks) - Proficiency.spent(this.player.weaponRanks))
          + Math.max(0, (saved.passives?.length || 0) - this.player.passives.length);
        if (returned) this.returnedPoints = returned;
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

  changePassive(id, refund) {
    if (this.state !== STATE.TOWN && (refund || this.state !== STATE.RUN)) return false;
    const changed = refund ? this.player.refundPassive(id) : this.player.allocatePassive(id);
    if (changed) {
      AudioFX.ui();
      this.persist();
    }
    return changed;
  }

  changeWeaponSkill(id, refund) {
    if (this.state !== STATE.TOWN && this.state !== STATE.RUN) return false;
    if (refund && this.state !== STATE.TOWN) return false;
    if (!this.player.changeWeaponSkill(id, refund)) return false;
    AudioFX.ui();
    this.persist();
    return true;
  }

  toast(msg) {
    if (this.ui) this.ui.toast(msg);
  }

  // ── Screens ───────────────────────────────────────────────────────────────

  toTitle() {
    this.retiring = false;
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

  beginRetirement() {
    if (!this.canRetire) return;
    this.persist();
    this.toTitle();
    this.openCreate(true);
  }

  openCreate(retiring = false) {
    this.retiring = retiring && Meta.data.campaign.sealed;
    this.preview = this.freshHero();
    this.turntable = 0;
    this.state = STATE.CREATE;
    this.view.snap = false;
    if (this.ui) this.ui.onState();
  }

  cancelCreate() {
    this.preview = null;
    if (this.retiring) {
      this.retiring = false;
      return this.goTown(false);
    }
    this.state = STATE.TITLE;
    if (this.ui) this.ui.onState();
  }

  finishCreate(name, petName) {
    const appearance = Object.assign({}, this.preview.appearance);
    const retiring = this.retiring;
    const previous = Meta.data;
    if (!Meta.reset(retiring)) return this.ui?.open('savefailed');
    const next = this.freshHero();
    next.name = name || 'Citizen';
    next.appearance = appearance;
    next.petName = petName || PET_TYPES[appearance.pet].defaultName;
    // The incoming call also records the coordinates if the player skips it.
    Meta.data.campaign.reported = true;
    if (!Meta.saveCharacter(next)) {
      Meta.data = previous;
      return this.ui?.open('savefailed');
    }
    this.retiring = false;
    this.player = next;
    this.pet = null;
    this.preview = null;
    this.playIntro();
  }

  playIntro() {
    if (this.state !== STATE.CREATE && this.state !== STATE.TOWN) return;
    this.replaying = this.state === STATE.TOWN;
    if (this.replaying && !Meta.breachKnown) {
      // Citizens created before the intro can receive the same briefing.
      Meta.data.campaign.reported = true;
      Meta.save();
    }
    this.state = STATE.INTRO;
    Input.releaseAll();
    this.control.reset();
    this.hover = null;
    this.ui.onState();
    this.intro = new RiftIntro(this.player, Meta.data.campaign.depth);
  }

  endIntro() {
    if (!this.intro) return;
    this.intro.dispose();
    this.intro = null;
    Input.releaseAll();
    if (this.replaying) {
      this.state = STATE.TOWN;
      this.ui.onState();
    } else {
      this.goTown(false);
      this.toast('Firestorm’s report is in your Journal (J).');
    }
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
    if (this.state === STATE.RUN) {
      Meta.data.kills += this.run.kills;
      Meta.data.bosses += this.run.bossKills;
    }
    const returning = this.state === STATE.RUN || this.state === STATE.DEATH;
    seatVisitors(returning);
    const deposit = depositBytes ? this.run.bytes : 0;
    if (deposit) {
      Meta.data.gold += deposit;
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
    p.sprinting = p.moving = false;
    p.resetAttack();
    p.castT = 99;
    this.pet.restore();
    this.pet.place(Town.grid(), p.x, p.y);
    this.view.setLevel(buildTown(Town));
    AudioFX.ui();
    if (this.ui) {
      this.ui.onState();
      if (deposit > 0) this.toast('Deposited ' + deposit + ' Bytes');
      if (returning) this.toast(Meta.data.quests.active.some(done)
        ? 'Quest rewards ready · Open the Journal (J)' : 'New Citizens at Angie’s · Quests available');
      if (this.returnedPoints) {
        this.toast('Level requirements changed. Returned ' + this.returnedPoints + ' point(s) to your skill trees.');
        this.returnedPoints = 0;
      }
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
    Meta.data.soldStock = [];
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
    const p = this.player;
    const floor = generateFloor(depth, undefined, Meta.data.campaign, p);
    this.clearEntities();
    this.floor = floor;
    floor.merchant = wanderingMerchant(floor);
    this.sealWarned = false;
    this.waitForStairExit = false;
    this.run.depth = depth;
    this.run.seed = floor.seed;
    if (depth > Meta.data.deepest || floor.isBreach && !Meta.data.campaign.found) {
      Meta.data.deepest = Math.max(depth, Meta.data.deepest);
      if (floor.isBreach) Meta.data.campaign.found = true;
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
    // Use a separate stream so Luck cannot change the layout or enemy spawns.
    const rng = mulberry32(floor.seed ^ 0x7359fa21);
    const marked = floor.isBossFloor ? null : Circuit.mark(this.enemies, p, rng);
    spawnQuests(this);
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
    if (floor.isBreach) {
      AudioFX.boss();
      this.ui?.announce('UAEC Garrison · Floor ' + depth, 'Stop Commander Voss before his troops reach Neo Tokyo');
    } else if (floor.isBossFloor) {
      AudioFX.boss();
      const traced = depth === CONFIG.TRACE_DEPTH && !Meta.data.campaign.sealed;
      this.ui?.announce('Level ' + depth, traced ? 'UAEC troops spotted on floor ' + Meta.data.campaign.depth : 'A Gatekeeper guards the way down');
    } else if (this.ui) {
      const story=floor.story;
      this.ui.announce((story.title ? 'Floor '+depth+' · '+story.title : 'Level '+depth),story.report || floor.biome.name);
      if (marked) this.toast(marked.mark.name + ' spotted · ' + marked.mark.reward);
    }
  }

  reveal() {
    const f = this.floor, T = CONFIG.TILE, R = 6;
    const px = Math.floor(this.player.x / T), py = Math.floor(this.player.y / T);
    for (let y = Math.max(0, py - R); y <= Math.min(f.rows - 1, py + R); y++) {
      for (let x = Math.max(0, px - R); x <= Math.min(f.cols - 1, px + R); x++) {
        if ((x - px) * (x - px) + (y - py) * (y - py) <= R * R) this.explored[y * f.cols + x] = 1;
      }
    }
    const n = f.merchant;
    if (n && !n.discovered && this.explored[Math.floor(n.y/T)*f.cols+Math.floor(n.x/T)]) {
      n.discovered = true;
      this.toast('Ktrap · Wandering merchant marked on your map');
    }
  }

  // ── Actions (mouse, hotkeys and UI buttons all come through here) ──────────

  interact(target) {
    if (this.state === STATE.TOWN) {
      if (target.type === 'npc') this.ui.openDialog(target.ref);
      else if (target.type === 'chest') this.ui.open('terminal', 'menu');
      else if (target.type === 'portal') this.startDive();
    } else if (this.state === STATE.RUN) {
      const n = this.floor.merchant;
      if (target.type === 'shrine') this.shrineRecall();
      else if (target.type === 'npc' && n && target.ref === n &&
          Math.hypot(n.x-this.player.x,n.y-this.player.y) <= 78 &&
          Path.lineClear(floorGrid(this.floor),this.player.x,this.player.y,n.x,n.y,2)) {
        this.control.reset();
        if (!n.offers) {
          n.level = this.player.level;
          n.offers = Town.stock(n.shop, this.player, this.floor.seed);
        }
        this.ui.openDialog(n);
      }
    }
  }

  interactNearest() {
    const p = this.player;
    const near = (o, r) => Math.hypot(o.x - p.x, o.y - p.y) <= r;
    if (this.state === STATE.TOWN) {
      const distance = n => {
        const station = n.counter || n.terminal;
        return Math.min(Math.hypot(n.x-p.x,n.y-p.y),
          station ? Math.hypot(station.x-p.x,station.y-p.y) : Infinity);
      };
      const npc = Town.npcs.filter(n => distance(n) <= 78).sort((a,b) => distance(a)-distance(b))[0];
      if (npc) this.interact({ type: 'npc', ref: npc });
      else if (near(Town.chest, 74)) this.interact({ type: 'chest' });
      else if (near(Town.portal, 70)) this.interact({ type: 'portal' });
    } else if (this.state === STATE.RUN) {
      const { merchant, shrine } = this.floor;
      if (merchant && near(merchant, 78)) this.interact({ type: 'npc', ref: merchant });
      else if (shrine && near(shrine, 60)) this.shrineRecall();
    }
  }

  useSlot(n) {
    const p = this.player;
    if (this.state !== STATE.RUN && this.state !== STATE.TOWN) return;
    if (n === 1) {
      if (!p.usePotion()) this.toast(p.potions <= 0 ? 'No potions. See The Whisperer at the bar.' : 'Your Integrity is already full');
    } else if (n === 2) {
      if (!p.useVial()) this.toast(p.pranaVials <= 0 ? 'No Prana vials. See The Whisperer at the bar.' : 'Your Prana is already full');
    } else if (n === 3) {
      if (this.state === STATE.RUN) this.tryRecall();
      else this.toast('You are already in town');
    } else return;
    this.persist();
  }

  tryRecall() {
    if (this.state !== STATE.RUN) return false;
    if (this.freeReturn) {
      this.goTown(true);
      return true;
    }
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
    if (this.availableBytes < cost) {
      this.toast('The shrine wants ' + cost + ' Bytes');
      return false;
    }
    this.run.bytes -= cost;
    this.goTown(true);
    this.toast('Shrine recall');
    return true;
  }

  equip(item) {
    if (!item.identified) return this.toast('Identify it first (see Seize)');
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
    if (item?.chips?.length) return this.toast('Eject the chips in Sockets before selling');
    if (this.tradingInRift) {
      if (!Object.hasOwn(this.player.equipment, item?.slot)) return this.toast('Ktrap doesn’t buy loose chips');
      if (this.whereIs(item) !== 'bag') return this.toast('Put the equipment in your pack first');
    } else if (this.state !== STATE.TOWN) return;
    if (!this.detach(item)) return;
    const value = Town.sellValue(item);
    if (this.tradingInRift) this.run.bytes += value;
    else Meta.addGold(value);
    AudioFX.pickup();
    this.toast('Sold for ' + value + ' Bytes');
    this.persist();
    return true;
  }

  installChip(item, chip) {
    if (!item || !chip || !this.whereIs(item) || !this.whereIs(chip)) return false;
    if (this.state !== STATE.TOWN && (this.state !== STATE.RUN ||
        this.whereIs(item) === 'stash' || this.whereIs(chip) === 'stash')) return false;
    const reason = Chips.blocker(item, chip);
    if (reason) { this.toast(reason); return false; }
    this.detach(chip);
    Bag.forget(chip);
    (item.chips ??= []).push(chip);
    this.player.recompute();
    this.persist();
    AudioFX.ui();
    this.toast(chip.name + ' installed in ' + item.name);
    return true;
  }

  ejectChip(item, index) {
    if (!item || !this.whereIs(item) || !Number.isInteger(index) ||
        (this.state !== STATE.TOWN && (this.state !== STATE.RUN || this.whereIs(item) === 'stash'))) return false;
    const chip = item.chips?.[index];
    if (!Chips.isChip(chip)) return false;
    if (!this.player.addToInventory(chip)) { this.toast('Free one square in your pack first'); return false; }
    item.chips.splice(index,1);
    this.player.recompute();
    this.persist();
    AudioFX.ui();
    this.toast(chip.name + ' returned to pack');
    return true;
  }

  enchant(item) {
    if (this.state !== STATE.TOWN || !item) return;
    const where = this.whereIs(item);
    if (!where || where === 'stash') return;
    const result = Enchant.attempt(item, this.player.level, Meta.data.gold);
    if (!result) return;
    Meta.data.gold -= result.fee;
    this.player.recompute();
    this.persist();
    AudioFX.pickup();
    return result;
  }

  identify(item) {
    if (this.state !== STATE.TOWN || !item || item.identified || this.whereIs(item) !== 'bag') return;
    const cost = Town.identificationCost(item);
    if (!Meta.spendGold(cost)) return this.toast('Identification costs ' + cost + ' Bytes. You have ' + Meta.data.gold + '.');
    identifyItem(item);
    AudioFX.pickup();
    this.persist();
    this.toast(item.name + ' · Identified for ' + cost + ' Bytes');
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
    let res;
    if (this.tradingInRift) {
      if (!this.floor.merchant.offers.includes(entry) || entry.sold) res = {ok:false, msg:'Out of stock'};
      else if (this.availableBytes < entry.price) res = {ok:false, msg:'Not enough Bytes'};
      else if (!this.player.addToInventory(entry.gear)) res = {ok:false, msg:'No room in your pack for that'};
      else {
        entry.sold = true;
        this.run.bytes -= entry.price;
        res = {ok:true, item:entry.gear, msg:'Bought '+entry.gear.name};
      }
    } else if (this.state === STATE.TOWN) res = Town.buy(entry, this.player);
    else return;
    this.toast(res.msg);
    if (res.ok) AudioFX.pickup();
    return res;
  }

  spendStat(stat) {
    if (!this.player.spendStat(stat)) return;
    AudioFX.ui();
    this.persist();
  }

  // ── Simulation ────────────────────────────────────────────────────────────

  handleEnemyDeath(e) {
    const run = this.run;
    questKill(this,e);
    const reward = Circuit.rewards(e, this.player, run.depth, Math.random);
    run.bytes += reward.bytes;
    run.kills += 1;
    const level = this.player.level;
    this.player.addXp(reward.xp);
    if (this.player.level > level) this.pet.sync(this.player.level);
    const drop = (x, opts) => this.pickups.push(new Pickup(x, e.y, opts));
    if (e.isBoss) {
      run.bossKills += 1;
      if (e.typeId === 'uaec_commander' && e.dead && this.floor?.isBreach &&
          run.depth === Meta.data.campaign.depth && !Meta.data.campaign.sealed) {
        Meta.data.campaign.sealed = true;
        Meta.save();
        run.victory = true;
      }
    }
    reward.items.forEach((item, i) => drop(e.x + [0, 20, -20][i], { kind: 'item', item }));
    const chip = Chips.drop(e, run.depth);
    if (chip) drop(e.x, { kind: 'item', item: chip });
    if (reward.heal) drop(e.x, { kind: 'heal' });
    if (e.mark || reward.jackpot) {
      const label = (reward.jackpot ? 'Jackpot · ' : '') + '+' + reward.bytes + ' Bytes · +' + reward.xp + ' XP';
      FX.floatText(e.x, e.y - 22, label, e.mark?.color || '#ffd066');
    }
    if (reward.extra) FX.floatText(e.x, e.y - 22, 'Extra item', '#6ce6ac');
  }

  checkStairs() {
    const f = this.floor, p = this.player;
    const d = Math.hypot(p.x - f.stairs.x, p.y - f.stairs.y);
    if (d >= 32) {
      this.sealWarned = false;
      this.waitForStairExit = false;
      return;
    }
    if (this.waitForStairExit) return;
    if (this.bossAlive()) {
      if (!this.sealWarned) this.toast(this.sealMessage + ' first');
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
    p.move(dt, intent);
    this.pet.update(dt, grid, p, []);
  }

  updateRun(dt) {
    const p = this.player;
    const floor = this.floor;
    const grid = floorGrid(floor);
    const intent = this.control.update(dt, this, grid);
    if (this.state !== STATE.RUN || this.floor !== floor || this.ui?.blocking()) return;
    if (floor.merchant) moveMerchant(floor.merchant, dt, p, this.control.cmd?.hover?.ref === floor.merchant);

    p.update(dt, intent, floor, this.spawnProjectile, this.enemies);
    this.pet.update(dt, grid, p, this.enemies);
    for (const e of this.enemies) e.update(dt, floor, p, this.spawnProjectile, this.enemies);
    for (const u of this.pickups) u.update(dt, p, (item) => p.addToInventory(item), pickup => collectQuest(this,pickup));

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

    if (this.run.victory) {
      this.run.victory = false;
      // The remaining units retreat. Do not pay out kills or drops for them.
      this.enemies = [];
      this.projectiles = [];
      this.control.reset();
      this.hover = null;
      this.waitForStairExit = true;
      this.reveal();
      if (!p.dead) {
        this.ui?.open('victory');
        return;
      }
    }
    if (p.dead) {
      p.inventory = []; // the dive bag is lost
      Meta.data.gold += this.run.bytes;
      this.run.bytes = 0;
      Meta.saveCharacter(p);
      Meta.data.kills += this.run.kills;
      Meta.data.bosses += this.run.bossKills;
      Meta.save();
      p.sprinting = p.moving = false;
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
    if (this.intro) {
      if (this.intro.update()) this.endIntro();
      return;
    }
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
        this.player.sprinting = this.player.moving = false;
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
