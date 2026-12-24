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
      if (e.questId && !e.dead) { dot(e.x,e.y,'#ffd865',1); continue; }
      if (!e.dead && game.explored[Math.floor(e.y / T) * cols + Math.floor(e.x / T)] && Math.hypot(e.x - p.x, e.y - p.y) < 330) dot(e.x, e.y, '#ff4a3c', e.isBoss ? 1.1 : 0.5);
    }
    for(const u of game.pickups)if(u.questId&&!u.dead)dot(u.x,u.y,'#ffd865',.86);
    if (game.pet) dot(game.pet.x, game.pet.y, '#7dff9a', 0.45);
    const trader=floor.merchant;
    if (trader?.discovered) {
      const x=trader.x/T,y=trader.y/T;
      g.save();
      g.translate(x,y);
      g.fillStyle='#ffd587';
      g.strokeStyle='#392233';
      g.lineWidth=.28;
      g.fillRect(-.96,-.96,1.92,1.92);
      g.strokeRect(-.96,-.96,1.92,1.92);
      if (!solidBack) {
        g.rotate(-Math.PI/4);
        g.font='bold 2.1px "Segoe UI",sans-serif';
        g.textAlign='center';
        g.lineWidth=.65;
        g.strokeText(trader.name,0,-1.8);
        g.fillText(trader.name,0,-1.8);
      }
      g.restore();
    }
    dot(p.x, p.y, '#ffffff', 0.75);
  }

  // Camera-aligned district plan, including both entrances to Market Street.
  pub(g, game, small) {
    const {width,height}=g.canvas, T=CONFIG.TILE;
    const a=width/64, b=height/63;
    const current=Town.areaAt(game.player.x/T,game.player.y/T);
    if(!small){
      g.fillStyle='#070d1def';g.fillRect(0,0,width,height);
      g.fillStyle='#9ce9ff';g.font='bold 17px Consolas, monospace';g.textAlign='left';
      g.fillText('C I T A D E L   E D G E',20,30);
      g.fillStyle='#dedffb';g.font='14px Arial';g.fillText(current?.name || 'Skywalk',20,50);
    }
    g.setTransform(a,b,-a,b,width/2-9*a,height/2-31*b);
    for(const area of Town.areas){
      const {x,y,w,h,ink}=area;
      g.fillStyle=ink+(area===current?'65':area.link?'44':'2e');
      g.fillRect(x,y,w,h);
      g.lineWidth=small ? .27:.105;
      g.strokeStyle=ink;g.strokeRect(x,y,w,h);
    }
    for(const {tx,ty} of Town.furniture){
      g.fillStyle='#0a0e21bb';g.fillRect(tx,ty,1,1);
    }
    const pin=(p,ink,r,label,offset=-12)=>{
      const x=p.x/T,y=p.y/T;
      g.beginPath();
      if(label)g.rect(x-r,y-r,r*2,r*2);else g.arc(x,y,r,0,2*Math.PI);
      g.fillStyle=ink;g.fill();g.strokeStyle='#101322';g.lineWidth=small ? .24:.12;g.stroke();
      if(small||!label)return;
      const pt=g.getTransform().transformPoint({x,y});
      g.save();g.resetTransform();
      g.font='bold 14px Arial';g.textAlign='center';g.lineJoin='round';
      g.strokeStyle='#070e20';g.lineWidth=5;
      g.strokeText(label,pt.x,pt.y+offset);g.fillText(label,pt.x,pt.y+offset);
      g.restore();
    };
    for(const n of Town.npcs){
      const room=Town.areaAt(n.tx,n.ty);
      if(n.offer){pin(n,'#95f3cf',.32);continue;}
      const names={angie:"Angie’s Pub · Quests",oracle:'Seize · Lore Master',fence:'WhiteCoco · Black Market',
        enchanter:'Thrasher',arms:'Weapons',armor:'Shibuya Mall · Armor'};
      pin(n,room.ink,.53,names[n.id]);
    }
    pin(Town.chest,'#8feadf',.48,'Terminal');
    pin(Town.portal,'#6eefff',.55,'Rift Door',24);
    if(game.pet)pin(game.pet,'#98ffbe',.34);
    pin(game.player,'#fff',.62);
    if(!small){
      g.resetTransform();g.fillStyle='#c1d1ec';g.font='14px Arial';g.textAlign='left';
      g.fillText('Hold Shift to sprint  ·  Meet visiting Citizens at Angie’s for quests',20,height-18);
    }
  }
}
