'use strict';

/**
 * Fate-style grid storage. Every item covers a rectangle of cells; its top-left
 * cell is item.gx / item.gy (and item.page in the multi-page stash).
 * A list may also hold "unplaced" items (page -1) that are waiting for room,
 * so nothing is ever lost when saves are converted.
 */
var ITEM_SIZES = {
  // weapons [width, height]
  knife: [1, 2], saber: [1, 3], blade: [1, 3], cleaver: [2, 3], greatsword: [2, 4], colossus: [2, 4],
  pistol: [1, 2], rifle: [2, 3], cannon: [2, 4], arc: [1, 3],
  // armour and helms take four cells
  rags: [2, 2], vest: [2, 2], coat: [2, 2], plate: [2, 2], aegis: [2, 2],
  band: [2, 2], visor: [2, 2], helm: [2, 2], crown: [2, 2],
  // charms
  ring: [1, 1], charm: [1, 1], belt: [2, 1], core: [1, 1], idol: [1, 1],
};

var SLOT_SIZES = { weapon: [1, 3], armor: [2, 2], pants: [2, 2], helm: [2, 2], accessory: [1, 1], chip: [1, 1] };

var Bag = {
  size: function (item) {
    var s = ITEM_SIZES[item.baseId] || SLOT_SIZES[item.slot] || [1, 1];
    return { w: s[0], h: s[1] };
  },

  placed: function (item) {
    return item.gx >= 0 && item.gy >= 0 && !(item.page < 0);
  },

  /** Items (other than `item` itself) overlapping where `item` would sit. */
  blockers: function (list, item, x, y, page) {
    var s = this.size(item);
    var self = this;
    return list.filter(function (o) {
      if (o === item || !self.placed(o) || (o.page || 0) !== (page || 0)) return false;
      var t = self.size(o);
      return x < o.gx + t.w && o.gx < x + s.w && y < o.gy + t.h && o.gy < y + s.h;
    });
  },

  inBounds: function (cols, rows, item, x, y) {
    var s = this.size(item);
    return x >= 0 && y >= 0 && x + s.w <= cols && y + s.h <= rows;
  },

  fits: function (list, cols, rows, item, x, y, page) {
    return this.inBounds(cols, rows, item, x, y) && this.blockers(list, item, x, y, page).length === 0;
  },

  /** First free position, filling from the left column by column. */
  findSpot: function (list, cols, rows, item, pages, startPage) {
    pages = pages || 1;
    for (var i = 0; i < pages; i++) {
      var page = ((startPage || 0) + i) % pages;
      for (var x = 0; x < cols; x++) {
        for (var y = 0; y < rows; y++) {
          if (this.fits(list, cols, rows, item, x, y, page)) return { x: x, y: y, page: page };
        }
      }
    }
    return null;
  },

  /** Move an item to a spot, adding it to the list if needed. */
  put: function (list, item, spot) {
    item.gx = spot.x;
    item.gy = spot.y;
    item.page = spot.page || 0;
    if (list.indexOf(item) < 0) list.push(item);
  },

  add: function (list, cols, rows, item, pages, startPage) {
    var spot = this.findSpot(list, cols, rows, item, pages, startPage);
    if (!spot) return false;
    this.put(list, item, spot);
    return true;
  },

  remove: function (list, item) {
    var i = list.indexOf(item);
    if (i < 0) return false;
    list.splice(i, 1);
    return true;
  },

  forget: function (item) {
    delete item.gx;
    delete item.gy;
    delete item.page;
  },

  /**
   * Keep every valid saved position, then find room for the rest (big items
   * first). Returns the items that do not fit; they are removed from the list.
   */
  arrange: function (list, cols, rows, pages) {
    var self = this;
    var all = list.splice(0, list.length);
    var loose = [];
    all.forEach(function (it) {
      if (self.placed(it) && (it.page || 0) < (pages || 1) && self.fits(list, cols, rows, it, it.gx, it.gy, it.page || 0)) list.push(it);
      else loose.push(it);
    });
    loose.sort(function (a, b) {
      var p = self.size(a), q = self.size(b);
      return q.w * q.h - p.w * p.h;
    });
    return loose.filter(function (it) {
      self.forget(it);
      return !self.add(list, cols, rows, it, pages);
    });
  },

  used: function (list) {
    var self = this;
    return list.reduce(function (n, it) {
      if (!self.placed(it)) return n;
      var s = self.size(it);
      return n + s.w * s.h;
    }, 0);
  },

  // ── The two containers the game uses ──────────────────────────────────

  toPack: function (list, item) {
    return this.add(list, CONFIG.BAG_COLS, CONFIG.BAG_ROWS, item);
  },

  toStash: function (list, item, page) {
    return this.add(list, CONFIG.STASH_COLS, CONFIG.STASH_ROWS, item, CONFIG.STASH_PAGES, page);
  },

  /** Lay out the stash; whatever cannot fit is kept as unplaced. */
  arrangeStash: function (list) {
    var left = this.arrange(list, CONFIG.STASH_COLS, CONFIG.STASH_ROWS, CONFIG.STASH_PAGES);
    left.forEach(function (it) {
      it.gx = -1;
      it.gy = -1;
      it.page = -1;
      list.push(it);
    });
    return left;
  },
};

if (typeof window !== 'undefined') {
  window.Bag = Bag;
  window.ITEM_SIZES = ITEM_SIZES;
}
