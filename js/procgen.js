'use strict';

function mulberry32(seed) {
  var t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    var r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Infinite-depth floor. The active UAEC breach takes priority over a regular boss.
 * Tiles: 0 wall, 1 floor, 2 stairs down, 3 town portal shrine (rare), 4 solid prop
 */
function generateFloor(depth, seed, campaign) {
  if (seed == null) seed = (Math.random() * 0xffffffff) >>> 0;
  if (campaign && !campaign.sealed && depth === campaign.depth && depth > CONFIG.TRACE_DEPTH) {
    return generateBreach(depth, seed);
  }
  var rng = mulberry32(seed);
  var cols = CONFIG.MAP_COLS + Math.min(12, Math.floor(depth / 4));
  var rows = CONFIG.MAP_ROWS + Math.min(10, Math.floor(depth / 5));
  var tiles = [];
  for (var y = 0; y < rows; y++) {
    tiles[y] = [];
    for (var x = 0; x < cols; x++) tiles[y][x] = 0;
  }

  var isBoss = depth > 5 && depth % 5 === 0;
  var targetRooms = isBoss ? 5 : 5 + Math.min(6, Math.floor(depth / 3));

  var rooms = [];
  for (var attempt = 0; attempt < 140 && rooms.length < targetRooms; attempt++) {
    var w = CONFIG.ROOM_MIN + Math.floor(rng() * (CONFIG.ROOM_MAX - CONFIG.ROOM_MIN + 1));
    var h = CONFIG.ROOM_MIN + Math.floor(rng() * (CONFIG.ROOM_MAX - CONFIG.ROOM_MIN + 1));
    var rx = 1 + Math.floor(rng() * (cols - w - 2));
    var ry = 1 + Math.floor(rng() * (rows - h - 2));
    var candidate = {
      x: rx, y: ry, w: w, h: h,
      cx: rx + (w >> 1), cy: ry + (h >> 1),
      id: rooms.length,
      kind: 'combat',
    };
    var ok = true;
    for (var i = 0; i < rooms.length; i++) {
      if (rectsOverlap(candidate, rooms[i], 2)) { ok = false; break; }
    }
    if (!ok) continue;
    carveRoom(tiles, candidate);
    rooms.push(candidate);
  }
  if (rooms.length < 3) return generateFloor(depth, (seed + 17) >>> 0);

  rooms[0].kind = 'start';
  rooms[rooms.length - 1].kind = isBoss ? 'boss' : 'stairs';
  if (rooms.length > 3) rooms[Math.floor(rooms.length / 2)].kind = 'elite';

  for (var c = 1; c < rooms.length; c++) carveCorridor(tiles, rooms[c - 1], rooms[c], rng);
  if (rooms.length > 4) carveCorridor(tiles, rooms[1], rooms[rooms.length - 2], rng);

  var start = rooms[0];
  var end = rooms[rooms.length - 1];
  var spawn = { x: (start.cx + 0.5) * CONFIG.TILE, y: (start.cy + 0.5) * CONFIG.TILE };
  var stairs = { x: (end.cx + 0.5) * CONFIG.TILE, y: (end.cy + 0.5) * CONFIG.TILE };
  tiles[end.cy][end.cx] = 2;

  // Rare town shrine in a mid room
  var shrine = null;
  if (rooms.length > 2 && rng() < 0.35) {
    var mid = rooms[1 + Math.floor(rng() * (rooms.length - 2))];
    tiles[mid.cy][mid.cx] = 3;
    shrine = { x: (mid.cx + 0.5) * CONFIG.TILE, y: (mid.cy + 0.5) * CONFIG.TILE };
  }

  var scale = depthScale(depth);
  var enemySpawns = [];
  var groundLoot = [];

  for (var ri = 1; ri < rooms.length; ri++) {
    var room = rooms[ri];
    if (room.kind === 'boss') {
      enemySpawns.push({
        x: (room.cx + 0.5) * CONFIG.TILE,
        y: (room.cy + 0.5) * CONFIG.TILE,
        roomId: room.id,
        typeId: 'gatekeeper_null',
      });
      for (var a = 0; a < 2; a++) {
        var ap = randomFloorInRoom(room, rng, tiles, end);
        if (ap) enemySpawns.push({ x: ap.x, y: ap.y, roomId: room.id, typeId: 'data_mite' });
      }
      continue;
    }

    var base = room.kind === 'elite' ? 1 : 2;
    var count = base + Math.floor(rng() * (2 + Math.floor(depth / 4)));
    for (var n = 0; n < count; n++) {
      var p = randomFloorInRoom(room, rng, tiles, end);
      if (!p) continue;
      enemySpawns.push({
        x: p.x, y: p.y, roomId: room.id,
        typeId: pickEnemyType(depth, room.kind === 'elite', rng),
      });
    }

    // Ground loot piles
    if (rng() < 0.4 + Math.min(0.3, depth * 0.02)) {
      var lp = randomFloorInRoom(room, rng, tiles, end);
      if (lp) groundLoot.push({ x: lp.x, y: lp.y, item: rollLoot(depth, rng) });
    }
    if (rng() < 0.35) {
      var hp = randomFloorInRoom(room, rng, tiles, end);
      if (hp) groundLoot.push({ x: hp.x, y: hp.y, kind: 'heal' });
    }
  }

  // Starter heal near spawn
  groundLoot.push({ x: spawn.x + CONFIG.TILE, y: spawn.y, kind: 'heal' });

  var props = placeCornerProps(tiles, rooms, rng, enemySpawns.concat(groundLoot));

  return {
    cols: cols,
    rows: rows,
    tiles: tiles,
    rooms: rooms,
    spawn: spawn,
    stairs: stairs,
    exit: stairs, // alias for older code
    shrine: shrine,
    enemySpawns: enemySpawns,
    groundLoot: groundLoot,
    props: props,
    seed: seed,
    depth: depth,
    isBossFloor: isBoss,
    scale: scale,
    biome: biomeForDepth(depth),
  };
}

// A fortified horseshoe. The two rows never touch, so the insertion point
// cannot accidentally open directly onto the command post.
function generateBreach(depth, seed) {
  const rng = mulberry32(seed), T = CONFIG.TILE;
  const cols = 49, rows = 30;
  const tiles = Array.from({length:rows}, () => Array(cols).fill(0));
  const at = (x,y) => ({x:(x+.5)*T, y:(y+.5)*T});
  const rooms = [[5,6,7,7],[16,6,9,9],[28,6,9,9],[41,6,9,9],
    [41,21,9,9],[29,21,9,9],[12,21,15,13]].map(([cx,cy,w,h],id) => {
    const room = {cx,cy,w,h,x:cx-(w>>1),y:cy-(h>>1),id,kind:id===0?'start':id===6?'boss':'combat'};
    carveRoom(tiles,room);
    return room;
  });
  for (let i=1;i<rooms.length;i++) {
    const a=rooms[i-1], b=rooms[i];
    for (let x=Math.min(a.cx,b.cx)-1;x<=Math.max(a.cx,b.cx)+1;x++)
      for (let y=Math.min(a.cy,b.cy)-1;y<=Math.max(a.cy,b.cy)+1;y++) tiles[y][x]=1;
  }
  const spawn=at(5,6), stairs=at(9,21);
  tiles[21][9]=2;
  const enemySpawns=[], groundLoot=[];
  for (const room of rooms.slice(1)) {
    const {cx,cy,id}=room, command=room.kind==='boss';
    // Vanguard pairs in front of staggered firing lines, with space between squads.
    const slots=command ? [[4,-3],[4,3],[2,-4],[2,4],[-3,3],[-3,-3]] :
      [[-3,-1],[-3,2],[-1,-3],[-1,0],[-1,3],[1,-2],[1,1],[3,-3],[3,0],[3,3]];
    const flip=rng()<.5 ? -1 : 1;
    slots.forEach(([x,y],i)=>{
      const point=id===4 ? at(cx+y*flip,cy+x) : at(cx+(id===5?-x:x),cy+y*flip);
      enemySpawns.push({...point,roomId:id,typeId:i<2 || i===5 ? 'uaec_guard':'uaec_probe'});
    });
    if (command) enemySpawns.push({...at(cx,cy),roomId:id,typeId:'uaec_commander'});
    else groundLoot.push({...at(cx,cy),kind:'heal'});
  }
  const props=placeCornerProps(tiles,rooms,rng,enemySpawns.concat(groundLoot));
  return {cols,rows,tiles,rooms,spawn,stairs,exit:stairs,shrine:null,enemySpawns,groundLoot,props,
    seed,depth,isBossFloor:true,isBreach:true,scale:depthScale(depth),
    biome:{...biomeForDepth(depth),id:'breach',name:'UAEC Infiltration Point'}};
}

function pickEnemyType(depth, eliteRoom, rng) {
  if (eliteRoom) return 'corrupted_sentinel';
  var pool = [['data_mite', ENEMY_DEFS.data_mite.weight]];
  if (depth >= 2) pool.push(['pixel_wraith', ENEMY_DEFS.pixel_wraith.weight]);
  if (depth >= 3) pool.push(['static_crawler', ENEMY_DEFS.static_crawler.weight]);
  if (depth >= 4) pool.push(['uaec_probe', ENEMY_DEFS.uaec_probe.weight]);
  if (depth >= 7) pool.push(['corrupted_sentinel', 1]);
  var total = 0;
  for (var i = 0; i < pool.length; i++) total += pool[i][1];
  var roll = rng() * total;
  for (var j = 0; j < pool.length; j++) {
    roll -= pool[j][1];
    if (roll <= 0) return pool[j][0];
  }
  return 'data_mite';
}

function randomFloorInRoom(room, rng, tiles, end) {
  for (var tries = 0; tries < 24; tries++) {
    var tx = room.x + 1 + Math.floor(rng() * Math.max(1, room.w - 2));
    var ty = room.y + 1 + Math.floor(rng() * Math.max(1, room.h - 2));
    if (tiles[ty][tx] !== 1) continue;
    if (end && tx === end.cx && ty === end.cy) continue;
    return { x: (tx + 0.5) * CONFIG.TILE, y: (ty + 0.5) * CONFIG.TILE, tx: tx, ty: ty };
  }
  return null;
}

/**
 * Barrels, crates and pillars in room corners. Only corners walled on both
 * outer sides are used, so a prop can never close off a corridor.
 */
function placeCornerProps(tiles, rooms, rng, occupants) {
  var taken = {};
  occupants.forEach(function (o) {
    taken[Math.floor(o.x / CONFIG.TILE) + ',' + Math.floor(o.y / CONFIG.TILE)] = true;
  });
  var props = [];
  var kinds = ['barrel', 'crate', 'pillar', 'barrel', 'crate', 'crystal'];
  rooms.forEach(function (room) {
    var corners = [
      [room.x, room.y, -1, -1],
      [room.x + room.w - 1, room.y, 1, -1],
      [room.x, room.y + room.h - 1, -1, 1],
      [room.x + room.w - 1, room.y + room.h - 1, 1, 1],
    ];
    corners.forEach(function (c) {
      var x = c[0], y = c[1];
      if (rng() > 0.55 || taken[x + ',' + y] || tiles[y][x] !== 1) return;
      if (tiles[y][x + c[2]] !== 0 || tiles[y + c[3]][x] !== 0) return;
      tiles[y][x] = 4;
      props.push({ tx: x, ty: y, kind: kinds[Math.floor(rng() * kinds.length)] });
    });
  });
  return props;
}

function rectsOverlap(a, b, pad) {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function carveRoom(tiles, room) {
  for (var y = room.y; y < room.y + room.h; y++) {
    for (var x = room.x; x < room.x + room.w; x++) tiles[y][x] = 1;
  }
}

function carveCorridor(tiles, a, b, rng) {
  var x = a.cx, y = a.cy, tx = b.cx, ty = b.cy;
  if (rng() < 0.5) {
    while (x !== tx) { tiles[y][x] = 1; x += x < tx ? 1 : -1; }
    while (y !== ty) { tiles[y][x] = 1; y += y < ty ? 1 : -1; }
  } else {
    while (y !== ty) { tiles[y][x] = 1; y += y < ty ? 1 : -1; }
    while (x !== tx) { tiles[y][x] = 1; x += x < tx ? 1 : -1; }
  }
  tiles[ty][tx] = 1;
}

function isSolidTile(floor, tx, ty) {
  if (ty < 0 || ty >= floor.rows || tx < 0 || tx >= floor.cols) return true;
  var id = floor.tiles[ty][tx];
  return id === 0 || id === 4;
}

function moveWithCollision(floor, x, y, dx, dy, radius) {
  var nx = x + dx, ny = y + dy;
  if (!circleBlocked(floor, nx, y, radius)) x = nx;
  if (!circleBlocked(floor, x, ny, radius)) y = ny;
  return { x: x, y: y };
}

function circleBlocked(floor, cx, cy, radius) {
  var t = CONFIG.TILE;
  var minTx = Math.floor((cx - radius) / t);
  var maxTx = Math.floor((cx + radius) / t);
  var minTy = Math.floor((cy - radius) / t);
  var maxTy = Math.floor((cy + radius) / t);
  for (var ty = minTy; ty <= maxTy; ty++) {
    for (var tx = minTx; tx <= maxTx; tx++) {
      if (!isSolidTile(floor, tx, ty)) continue;
      var left = tx * t, top = ty * t;
      var nearestX = Math.max(left, Math.min(cx, left + t));
      var nearestY = Math.max(top, Math.min(cy, top + t));
      var ddx = cx - nearestX, ddy = cy - nearestY;
      if (ddx * ddx + ddy * ddy < radius * radius) return true;
    }
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.generateFloor = generateFloor;
  window.isSolidTile = isSolidTile;
  window.moveWithCollision = moveWithCollision;
}
