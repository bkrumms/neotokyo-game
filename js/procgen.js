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

// The advance is measured from this Citizen's command post, not a fixed ending.
// A field report describes something the player can actually see on this floor.
function floorStory(d, campaign) {
  const target = campaign?.depth || 35;
  const distance = target-d;
  const pursuit = !campaign?.sealed && distance>0;
  const advance = Math.min(1,Math.max(0,(d-2)/(target-3)));
  const story = { advance, pursuit, mode:'mixed', layout:null, title:'', report:'', roster:null };
  const sector = (mode,layout,title,report,roster) => {
    if (campaign?.sealed && mode==='uaec') report='The command link is down. An isolated UAEC squad still holds this floor.';
    return Object.assign(story,{mode,layout,title,report,roster});
  };
  if (d>5 && d%5===0) {
    story.report = d===30 && pursuit ? 'A stolen Citizen ID just pinged on floor '+target+'.' :
      'A Gatekeeper still holds the stairwell. Break its seal.';
    return story;
  }
  if (pursuit && distance<=2) return sector('uaec','gates', 'Forward Command',
    distance===1 ? 'The command lift is live. Voss is one floor below.' :
      'The UAEC have cut the civilian feeds. Two floors to Voss.',
    ['uaec_guard','uaec_probe','uaec_bulwark','uaec_probe','uaec_marksman','uaec_scout']);
  switch(d) {
    case 1: story.report='The street lights are still on. Something has eaten the cables.'; break;
    case 2: story.report='A UAEC scout is mapping the way up to the city.'; break;
    case 3: return sector('brood','nest','Mite Nursery','The missing cable runs end here. The whole nest is moving.',
      ['data_mite']);
    case 4: story.report='Scouts are tagging access points for a second team.'; break;
    case 5: return sector('uaec','array','Listening Post','The scouts have a relay. They’re copying Citizen IDs.',
      ['uaec_scout','uaec_scout','uaec_probe']);
    case 6: story.report='The last song from the club is still playing on a loop.'; break;
    case 7: return sector('echo','array','Echo Chamber','A swarm of Mantas is broadcasting the same stolen voice.',
      ['relay_manta','pixel_wraith','relay_manta']);
    case 9: return sector('brood','nest','Glass Nursery','Citrine eggs have split the server racks. Watch for leaping Widows.',
      ['prism_widow','data_mite','data_mite']);
    case 11: story.report='The first heavy boots. The scouts have handed off their maps.';break;
    case 12: return sector('uaec','gates','Customs Lock','A Vanguard squad is clearing a route for the convoy.',
      ['uaec_guard','uaec_probe','uaec_scout','uaec_probe']);
    case 14: return sector('brood','nest','Cold Storage','Something broke the pods from inside. The UAEC abandoned this wing.',
      ['static_crawler','prism_widow','prism_widow']);
    case 16: story.report='Shield teams are taking the junctions. Circle around them.';break;
    case 17: return sector('uaec','gates','Shield Line','The UAEC have sealed the main aisle. Take a side passage.',
      ['uaec_bulwark','uaec_guard','uaec_probe','uaec_scout','uaec_probe']);
    case 19: return sector('echo','array','Ghost Registry','The names in this archive belong to people who never entered the Rift.',
      ['pixel_wraith','relay_manta','pixel_wraith','corrupted_sentinel']);
    case 21: story.report='The scouts have marked firing lanes for UAEC marksmen.';break;
    case 23: return sector('uaec','gallery','Overwatch Gallery','Rifle teams have the long lanes. Cross behind the blast screens.',
      ['uaec_marksman','uaec_guard','uaec_probe','uaec_scout']);
    case 26: return sector('echo','nest','Broken Foundry','The Rift is fighting back. Its guardians have overrun the foundry.',
      ['corrupted_sentinel','pixel_wraith','prism_widow','static_crawler']);
    case 28: return sector('uaec','gallery','Convoy Yard','The convoy is carrying empty armor and hundreds of stolen IDs.',
      ['uaec_bulwark','uaec_probe','uaec_marksman','uaec_guard','uaec_scout']);
    default:
      if (pursuit && distance<=6) story.report='The next convoy is bound for the surface. Follow its beacons.';
      else if (d>target && d%6===1) return sector('echo','array','Afterimage','The relay has lost its operator. A phantom fleet answers instead.',
        ['relay_manta','pixel_wraith','static_crawler']);
  }
  if (!pursuit && d<=target && d!==1 && story.report) story.report='The command link has gone dark. Stragglers still patrol this route.';
  return story;
}

// Authored spatial beats with mirrored approaches. Loops always let melee
// builds get around the edge of an emplacement instead of crossing every lane.
function carveSector(tiles,layout,rng) {
  const mirror = rng()<.5, flip = rng()<.5;
  const layoutRooms = {
    nest: [[6,14],[14,6],[26,6],[19,14],[14,22],[26,22],[34,14]],
    array: [[5,14],[15,14],[15,5],[25,14],[15,23],[25,23],[34,14],[25,5]],
    gallery: [[5,14],[5,5],[20,5],[20,14],[5,23],[20,23],[34,23],[34,14],[34,5]],
    gates: [[5,14],[14,14],[14,5],[20,14],[14,23],[26,23],[26,5],[26,14],[35,14]],
  };
  const links = {
    nest:[[0,1],[1,2],[0,4],[4,5],[1,3],[4,3],[3,2],[3,5],[2,6],[5,6]],
    array:[[0,1],[1,2],[1,3],[1,4],[4,5],[2,7],[7,3],[3,5],[5,6],[6,7]],
    gallery:[[0,1],[0,4],[1,2],[2,8],[4,5],[5,6],[2,3],[3,5],[3,7],[6,7],[7,8]],
    gates:[[0,1],[1,2],[2,6],[1,4],[4,5],[1,3],[3,7],[6,7],[5,7],[7,8]],
  };
  const rooms=layoutRooms[layout].map(([cx,cy],id)=>{
    if(mirror)cx=tiles[0].length-1-cx;
    if(flip)cy=tiles.length-1-cy;
    const w=layout==='gates' && id===3 ? 5 : 7;
    const h=w;
    const room={id,cx,cy,w,h,x:cx-(w>>1),y:cy-(h>>1),kind:'combat'};
    carveRoom(tiles,room);
    if (layout==='nest') for(const sx of [-1,1]) for(const sy of [-1,1]) tiles[cy+sy*3][cx+sx*3]=0;
    return room;
  });
  for(const [i,j] of links[layout]){
    const a=rooms[i],b=rooms[j],length=Math.max(Math.abs(a.cx-b.cx),Math.abs(a.cy-b.cy));
    const r=layout==='nest'?1:(i+j)%2;
    for(let k=0;k<=length;k++){
      const x=Math.round(a.cx+(b.cx-a.cx)*k/length),y=Math.round(a.cy+(b.cy-a.cy)*k/length);
      for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++)tiles[y+v][x+u]=1;
    }
  }
  return rooms;
}


/**
 * Infinite-depth floor. The active UAEC breach takes priority over a regular boss.
 * Tiles: 0 wall, 1 floor, 2 stairs down, 3 town portal shrine (rare), 4 solid prop
 */
function generateFloor(depth, seed, campaign, player) {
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

  const story=floorStory(depth,campaign);
  var rooms = story.layout ? carveSector(tiles,story.layout,rng) : [];
  for (var attempt = 0; !story.layout && attempt < 140 && rooms.length < targetRooms; attempt++) {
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
  if (rooms.length < 3) return generateFloor(depth, (seed + 17) >>> 0, campaign, player);

  if (!story.layout) {
    // Connect each room to its nearest predecessor. The outer branches get
    // a return loop. Keep an exit away from the arrival chamber.
    const distance=r=>Math.hypot(r.cx-rooms[0].cx,r.cy-rooms[0].cy);
    rooms.sort((a,b)=>distance(a)-distance(b));
    rooms.forEach((room,i)=>{
      room.id=i;
      if (!i) return;
      const cost=q=>Math.abs(q.cx-room.cx)+Math.abs(q.cy-room.cy);
      const parent=rooms.slice(0,i).reduce((a,b)=>cost(a)<cost(b)?a:b);
      carveCorridor(tiles,parent,room,rng);
    });
    if (rooms.length>4) carveCorridor(tiles,rooms[1],rooms[rooms.length-2],rng);
  }
  rooms[0].kind = 'start';
  rooms[rooms.length - 1].kind = isBoss ? 'boss' : 'stairs';
  if (rooms.length > 3) rooms[Math.floor(rooms.length / 2)].kind = 'elite';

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
  const rosterRng=mulberry32(seed ^ 0x1171ea);
  const reserved=new Set();
  // A couple of offsets in the central room are reserved for pub quests.
  const middle=rooms[Math.floor(rooms.length/2)];
  for(const dx of [-1,1])reserved.add(middle.cy*cols+middle.cx+dx);
  reserved.add(rooms[1].cy*cols+rooms[1].cx);
  const barriers=[];
  if (story.layout==='gallery'||story.layout==='gates') {
    for (const room of rooms.slice(1,-1)) {
      for (const s of [-1,1]) {
        // Stagger the gallery screens inside the room. This breaks a long
        // sight line and leaves a walkable tile behind each piece of cover.
        const gallery=story.layout==='gallery';
        const tx=room.cx+s*((room.w>>1)-(gallery?1:0));
        const ty=room.cy+(room.id%2?1:-1)*(gallery?(s>0?0:1):1);
        tiles[ty][tx]=4;
        barriers.push({tx,ty,kind:'barricade'});
      }
    }
  }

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
        var ap = randomFloorInRoom(room, rng, tiles, end, reserved);
        if (ap) enemySpawns.push({ x: ap.x, y: ap.y, roomId: room.id, typeId: 'data_mite' });
      }
      continue;
    }

    var base = room.kind === 'elite' ? 1 : 2;
    var count = base + Math.floor(rng() * (2 + Math.min(5,Math.floor(depth / 4))));
    if (story.roster) count=Math.min(count,depth<10?3:5);
    for (var n = 0; n < count; n++) {
      var p = randomFloorInRoom(room, rng, tiles, end, reserved);
      if (!p) continue;
      enemySpawns.push({
        x: p.x, y: p.y, roomId: room.id,
        typeId: pickEnemyType(depth, room.kind === 'elite', rosterRng,story,ri,n),
      });
    }

    // Ground loot piles
    if (rng() < 0.4 + Math.min(0.3, depth * 0.02)) {
      var lp = randomFloorInRoom(room, rng, tiles, end, reserved);
      // Variable-length passive rolls must never move later spawns or props.
      if (lp) {
        const modRng=mulberry32(seed ^ 0x563a9ac7 ^ (lp.ty*cols+lp.tx));
        groundLoot.push({ x: lp.x, y: lp.y, item: rollLoot(depth,rng,depth,player,{modRng}) });
      }
    }
    if (rng() < 0.35) {
      var hp = randomFloorInRoom(room, rng, tiles, end, reserved);
      if (hp) groundLoot.push({ x: hp.x, y: hp.y, kind: 'heal' });
    }
  }

  // Starter heal near spawn
  groundLoot.push({ x: spawn.x + CONFIG.TILE, y: spawn.y, kind: 'heal' });

  var props = barriers.concat(placeCornerProps(tiles, rooms, rng, enemySpawns.concat(groundLoot)));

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
    story,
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
      const unit = command ? ['guard','guard','probe','probe','bulwark','marksman'] :
        ['bulwark','guard','scout','probe','probe','guard','marksman','probe','scout','probe'];
      enemySpawns.push({...point,roomId:id,typeId:'uaec_'+unit[i]});
    });
    if (command) enemySpawns.push({...at(cx,cy),roomId:id,typeId:'uaec_commander'});
    else groundLoot.push({...at(cx,cy),kind:'heal'});
  }
  const props=placeCornerProps(tiles,rooms,rng,enemySpawns.concat(groundLoot));
  return {cols,rows,tiles,rooms,spawn,stairs,exit:stairs,shrine:null,enemySpawns,groundLoot,props,
    seed,depth,isBossFloor:true,isBreach:true,scale:depthScale(depth),
    biome:{...biomeForDepth(depth),id:'breach',name:'UAEC Garrison'}};
}

function pickEnemyType(depth, eliteRoom, rng, story=floorStory(depth), ri=0, slot=0) {
  if (story.roster) return story.roster[(ri-1+slot+story.roster.length)%story.roster.length];
  if (depth===2 && ri===1 && slot===0) return 'uaec_scout';
  if (depth===16 && ri===1 && slot===0) return 'uaec_bulwark';
  if (depth>=4 && (ri===1 && slot===0 || rng()<.04+.76*story.advance)) {
    if (depth<5) return 'uaec_scout';
    if (depth>=21 && slot===0 && (depth===21 || rng()<.33)) return 'uaec_marksman';
    if (depth>=16 && slot===1 && (depth===16 || rng()<.52)) return 'uaec_bulwark';
    if (depth>=11 && (depth===11 && !slot || rng()<.35)) return 'uaec_guard';
    return rng()<.69?'uaec_probe':'uaec_scout';
  }
  if (depth>=6 && eliteRoom && !slot) return 'corrupted_sentinel';
  var pool = [['data_mite', ENEMY_DEFS.data_mite.weight]];
  if (depth >= 2) pool.push(['pixel_wraith', ENEMY_DEFS.pixel_wraith.weight]);
  if (depth >= 3) pool.push(['static_crawler', ENEMY_DEFS.static_crawler.weight]);
  if (depth >= 6) pool.push(['relay_manta', ENEMY_DEFS.relay_manta.weight]);
  if (depth >= 8) pool.push(['prism_widow', ENEMY_DEFS.prism_widow.weight]);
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

function randomFloorInRoom(room, rng, tiles, end, reserved) {
  for (var tries = 0; tries < 24; tries++) {
    var tx = room.x + 1 + Math.floor(rng() * Math.max(1, room.w - 2));
    var ty = room.y + 1 + Math.floor(rng() * Math.max(1, room.h - 2));
    if (tiles[ty][tx] !== 1) continue;
    if (end && tx === end.cx && ty === end.cy) continue;
    const key=ty*tiles[0].length+tx;
    if (reserved?.has(key)) continue;
    reserved?.add(key);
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
