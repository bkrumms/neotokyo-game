// Corner minimap and full-screen automap, turned to match the camera.
export class Minimap {
  constructor(small, big) {
    this.small = small;
    this.big = big;
  }

  draw(game, bigOpen) {
    this.paint(this.small, game, 4.4, true);
    if (bigOpen) this.paint(this.big, game, 6.2, false);
  }

  paint(canvas, game, k, solidBack) {
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (solidBack) {
      g.fillStyle = '#0b0a12';
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (game.state === 'town') return this.pub(g, game, solidBack);
    const floor = game.floor;
    if (!floor) return;
    const p = game.player;
    const T = CONFIG.TILE;
    const px = p.x / T, py = p.y / T;
    const c = k * Math.SQRT1_2;
    // same 45° turn as the camera, centred on the player
    g.setTransform(c, c, -c, c, canvas.width / 2 - (px - py) * c, canvas.height / 2 - (px + py) * c);

    const cols = floor.cols, rows = floor.rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!game.explored[y * cols + x]) continue;
        const id = floor.tiles[y * cols + x];
        if (id === 0) continue;
        g.fillStyle = id === 2 ? '#3ff4ff' : id === 3 ? '#9ab8ff' : id === 4 ? '#5a4c40' : '#9a8468';
        const big = id === 2 || id === 3 ? 0.45 : 0;
        g.fillRect(x - big, y - big, 1.06 + big * 2, 1.06 + big * 2);
      }
    }
    const dot = (x, y, color, r = 0.62) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x / T, y / T, r, 0, Math.PI * 2);
      g.fill();
    };
    for (const e of game.enemies) {
      if (!e.dead && game.explored[Math.floor(e.y / T) * cols + Math.floor(e.x / T)] && Math.hypot(e.x - p.x, e.y - p.y) < 330) dot(e.x, e.y, '#ff4a3c', e.isBoss ? 1.1 : 0.5);
    }
    if (game.pet) dot(game.pet.x, game.pet.y, '#7dff9a', 0.45);
    dot(p.x, p.y, '#ffffff', 0.75);
  }

  // Keep the whole pub visible, even from the far side of the room.
  pub(g, game, small) {
    const { width, height } = g.canvas, T = CONFIG.TILE;
    const a = width / 36, b = height / 36;
    const point = p => [p.x / T, p.y / T];
    const sx = Town.spawn.x / T, sy = Town.spawn.y / T;
    g.setTransform(a, b, -a, b, width/2 - 4*a, height/2 - 18*b);
    g.fillStyle = '#523344';
    g.fillRect(1, 1, Town.cols-2, Town.rows-2);
    g.strokeStyle = '#ca9460';
    g.lineWidth = .24;
    g.strokeRect(1, 1, Town.cols-2, Town.rows-2);
    g.fillStyle = '#9f4955';
    g.fillRect(sx-1.25, sy, 2.5, 13-sy);
    g.fillStyle = '#5d606f';
    g.fillRect(sx, sy-.63, 9, 1.26);
    g.fillStyle = '#172138';
    for (const f of Town.furniture) g.fillRect(f.tx, f.ty, 1.03, 1.03);
    g.beginPath();
    g.arc(sx, sy, 2.32, 0, 2*Math.PI);
    g.fillStyle = '#16516a';
    g.fill();
    g.stroke();
    const pin = (p, color, name, r) => {
      const [x, y] = point(p);
      g.fillStyle = color;
      g.strokeStyle = '#171324';
      g.lineWidth = small ? .2 : .13;
      g.beginPath();
      if (name) g.rect(x-r, y-r, 2*r, 2*r);
      else g.arc(x, y, r, 0, 2*Math.PI);
      g.fill();
      g.stroke();
      if (small || !name) return;
      g.save();
      const pt = g.getTransform().transformPoint({ x, y });
      g.resetTransform();
      g.textAlign = 'center';
      g.font = 'bold 16px Georgia,serif';
      g.lineJoin = 'round';
      g.lineWidth = 5;
      g.strokeText(name, pt.x, pt.y - 17);
      g.fillText(name, pt.x, pt.y - 17);
      g.restore();
    };
    for (const n of Town.npcs) pin(n, '#ffd081', n.title, .44);
    pin(Town.chest, '#ffa572', 'Stash', .45);
    pin(Town.portal, '#43faff', 'Rift Door', .58);
    if (game.pet) pin(game.pet, '#95ffba', '', .36);
    pin(game.player, '#ffffff', '', .64);
  }
}
