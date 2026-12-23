'use strict';

/**
 * Grid pathfinding for click-to-move.
 * grid = { cols, rows, solid(tx, ty), blocked(x, y, radius) } in logic pixels.
 */
var Path = {
  /** True if a circle can slide in a straight line between two points. */
  lineClear: function (grid, x0, y0, x1, y1, radius) {
    var d = Math.hypot(x1 - x0, y1 - y0);
    var steps = Math.max(1, Math.ceil(d / 8));
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      if (grid.blocked(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius)) return false;
    }
    return true;
  },

  /** Closest open tile to (tx, ty), searching outward in rings. */
  nearestOpen: function (grid, tx, ty, maxRing) {
    if (!grid.solid(tx, ty)) return { tx: tx, ty: ty };
    for (var r = 1; r <= (maxRing || 4); r++) {
      var best = null, bestD = 1e9;
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (grid.solid(tx + dx, ty + dy)) continue;
          var d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = { tx: tx + dx, ty: ty + dy }; }
        }
      }
      if (best) return best;
    }
    return null;
  },

  /** A* over tiles. Returns a list of waypoints, or null if unreachable. */
  find: function (grid, sx, sy, gx, gy, radius) {
    var T = CONFIG.TILE;
    if (!grid.blocked(gx, gy, radius) && this.lineClear(grid, sx, sy, gx, gy, radius)) {
      return [{ x: gx, y: gy }];
    }
    var start = this.nearestOpen(grid, Math.floor(sx / T), Math.floor(sy / T), 2);
    var goal = this.nearestOpen(grid, Math.floor(gx / T), Math.floor(gy / T), 4);
    if (!start || !goal) return null;

    var cols = grid.cols;
    var key = function (x, y) { return y * cols + x; };
    var open = [{ x: start.tx, y: start.ty, g: 0, f: 0 }];
    var came = {};
    var cost = {};
    var closed = {};
    cost[key(start.tx, start.ty)] = 0;
    var dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    var found = false;

    while (open.length) {
      var bi = 0;
      for (var i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      var cur = open[bi];
      open[bi] = open[open.length - 1];
      open.pop();
      var ck = key(cur.x, cur.y);
      if (closed[ck]) continue;
      closed[ck] = true;
      if (cur.x === goal.tx && cur.y === goal.ty) { found = true; break; }
      for (var d = 0; d < dirs.length; d++) {
        var nx = cur.x + dirs[d][0], ny = cur.y + dirs[d][1];
        if (grid.solid(nx, ny)) continue;
        // no cutting across wall corners
        if (dirs[d][0] && dirs[d][1] && (grid.solid(cur.x + dirs[d][0], cur.y) || grid.solid(cur.x, cur.y + dirs[d][1]))) continue;
        var nk = key(nx, ny);
        var g = cur.g + dirs[d][2];
        if (cost[nk] != null && cost[nk] <= g) continue;
        cost[nk] = g;
        came[nk] = ck;
        var hx = Math.abs(nx - goal.tx), hy = Math.abs(ny - goal.ty);
        open.push({ x: nx, y: ny, g: g, f: g + Math.max(hx, hy) + 0.414 * Math.min(hx, hy) });
      }
    }
    if (!found) return null;

    var pts = [];
    var k = key(goal.tx, goal.ty);
    var sk = key(start.tx, start.ty);
    while (k !== sk) {
      pts.push({ x: ((k % cols) + 0.5) * T, y: (Math.floor(k / cols) + 0.5) * T });
      k = came[k];
    }
    pts.reverse();
    if (!grid.blocked(gx, gy, radius)) {
      if (pts.length) pts[pts.length - 1] = { x: gx, y: gy };
      else pts.push({ x: gx, y: gy });
    }
    return this.smooth(grid, sx, sy, pts, radius);
  },

  /** Drop waypoints that can be skipped with a straight walk. */
  smooth: function (grid, sx, sy, pts, radius) {
    var out = [];
    var ax = sx, ay = sy, i = 0;
    while (i < pts.length) {
      var j = pts.length - 1;
      while (j > i && !this.lineClear(grid, ax, ay, pts[j].x, pts[j].y, radius)) j--;
      out.push(pts[j]);
      ax = pts[j].x;
      ay = pts[j].y;
      i = j + 1;
    }
    return out;
  },
};

/** Adapt a dungeon floor to the grid interface. */
function floorGrid(floor) {
  return {
    cols: floor.cols,
    rows: floor.rows,
    solid: function (tx, ty) { return isSolidTile(floor, tx, ty); },
    blocked: function (x, y, r) { return circleBlocked(floor, x, y, r); },
  };
}

if (typeof window !== 'undefined') {
  window.Path = Path;
  window.floorGrid = floorGrid;
}
