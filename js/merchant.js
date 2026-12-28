import { GUESTS } from './render/guestList.js';

// Ktrap travels between two clear points in one room. A separate seed keeps
// the encounter independent of room generation, enemy rolls and player Luck.
export function wanderingMerchant(floor) {
  const rng = mulberry32(floor.seed ^ 0x4b747261);
  if (floor.isBossFloor || rng() >= CONFIG.MERCHANT_CHANCE) return null;
  const T = CONFIG.TILE;
  const busy = new Set([...floor.enemySpawns, ...floor.groundLoot].map(
    p => Math.floor(p.x/T) + floor.cols * Math.floor(p.y/T)));
  const routes = [];
  // Stay off the center line used by quest spawns, shrines and scrolls.
  for (const room of floor.rooms) {
    if (room.kind !== 'combat') continue;
    const {x,y,w,h} = room;
    for (const row of [y+1, y+h-2]) {
      const clear = col => floor.tiles[row][col] === 1 && !busy.has(row*floor.cols+col);
      for (let col=x+1; col<=x+w-4; col++) {
        if (clear(col) && clear(col+1) && clear(col+2)) routes.push([col,row]);
      }
    }
  }
  // On crowded floors the entrance has a clear strip behind the spawn.
  const start = floor.rooms[0];
  const [tx,ty] = routes.length ? routes[Math.floor(rng()*routes.length)] : [start.cx-1,start.cy-1];
  const left = (tx+.5)*T, right = left+2*T;
  return {
    id:'ktrap', citizen:1467, name:'Ktrap', title:'Wandering Merchant', shop:'ktrap',
    guestIndex:GUESTS.findIndex(row=>row[0]===1467),
    portrait:'assets/portraits/citizen-1467.png',
    lines:['I’ve got a few weapons left. Let’s see what you brought down here.',
      'I buy all kinds of gear. You can spend the Bytes you picked up on this dive, too.'],
    x:left, y:(ty+.5)*T, left, right, goal:right, wait:0, discovered:false,
  };
}

export function moveMerchant(n, dt, player, approaching) {
  if (approaching || Math.hypot(player.x-n.x, player.y-n.y) < 2.5*CONFIG.TILE) return;
  if (n.wait>0) { n.wait-=dt; return; }
  const dx=n.goal-n.x;
  n.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*42);
  if (n.x===n.goal) {
    n.goal=n.x===n.left ? n.right : n.left;
    n.wait=2.4;
  }
}
