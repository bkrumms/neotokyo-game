// Paint the pub deck as a single texture to avoid flicker at grazing angles.
import * as THREE from 'three';
import { itemIcon } from './icons.js';

const tau = Math.PI*2;
function canvas(w,h) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
function texture(g) {
  const map=new THREE.CanvasTexture(g.canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function ring(g,x,y,r,ink,w=1) {
  g.beginPath();
  g.arc(x,y,r,0,tau);
  if(w){ g.strokeStyle=ink; g.lineWidth=w; g.stroke(); }
  else { g.fillStyle=ink; g.fill(); }
}
function trace(g,points,ink,width=0) {
  g.beginPath();
  for(const [x,y] of points)g.lineTo(x,y);
  if(width){g.lineWidth=width;g.strokeStyle=ink;g.stroke()}
  else {g.closePath();g.fillStyle=ink;g.fill()}
}
function bloom(g,x,y,r,ink,amount) {
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,ink);
  light.addColorStop(1,ink+'00');
  g.globalAlpha=amount;
  g.fillStyle=light;
  g.fillRect(x-r,y-r,2*r,2*r);
  g.globalAlpha=1;
}

// Inlaid upload pad.
function uploadPad(g,x,z) {
  g.save();
  g.translate(x,z);g.rotate(-Math.PI/4);
  ring(g,0,0,4.86,'#090e22',0);
  for(const [r,c,w] of [[4.82,'#7386a0',.045],[4.64,'#3f4261',.25],[4.44,'#87f2ff',.044],
    [3.8,'#4465a9',.032],[3.67,'#1f325a',.18],[3.45,'#6eb5ef',.04]])
    ring(g,0,0,r,c,w);
  bloom(g,0,0,3.53,'#195a88',.78);
  for(let i=0;i<96;i++){
    g.save();g.rotate(tau*i/96);
    const major=i%8===0;
    g.fillStyle=major?'#e2fcff':'#657fa3';
    g.fillRect(-.026,4.53,.052,major ? .24 : .095);
    if(major){
      g.beginPath();g.arc(0,0,4.64,-.19,.19);
      g.lineWidth=.128;g.strokeStyle=i%24?'#45dfff':'#f365c2';g.stroke();
      trace(g,[[-.24,3.5],[0,3.24],[.24,3.5]],'#648db5',.032);
      for(let j=-1;j<=1;j++)ring(g,j*.081,3.65,.022,'#95ceff',0);
    }
    g.restore();
  }
  for(const side of [-1,1]){
    for(let j=-3;j<=3;j++){
      g.save();g.rotate(side*Math.PI/2+j*.069);
      g.fillStyle=j%2?'#4267a6':'#97ecf6';g.fillRect(-.056,3.94,.112,.31);
      g.restore();
    }
    for(const y of [-1,1]){
      const path=[[side*.9,1.78*y],[1.78*side,1.78*y],[2.31*side,1.25*y],[2.8*side,1.25*y]];
      trace(g,path,'#429db5',.032);
      ring(g,2.8*side,1.25*y,.06,'#78f3ff',.025);
    }
  }
  ring(g,0,0,2.82,'#72d1ff',.038);
  g.restore();
}

let deck;
export function pubFloor(town) {
  const w=town.cols*2,h=town.rows*2;
  if(!deck){
    const scale=48,g=canvas(w*scale,h*scale);
    g.scale(scale,scale);
    let seed=147;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    function strip(x,y,w,h,ink){
      g.fillStyle=ink;g.fillRect(x,y,w,h);
    }
    function border(w,h,p,ink,weight){
      const a=w-p,b=h-p,k=.48;
      trace(g,[[p+k,p],[a-k,p],[a,p+k],[a,b-k],[a-k,b],[p+k,b],[p,b-k],[p,p+k],[p+k,p]],ink,weight);
    }
    function plate(x,z,w,h,ink){
      g.save();g.translate(x-w/2,z-h/2);
      strip(0,0,w,h,'#0d1025');strip(.1,.1,w-.2,h-.2,ink+'25');
      border(w,h,.16,ink+'bc',.042);border(w,h,.26,ink+'78',.024);
      for(let i=0;i<6;i++)strip(w/2-.4+i*.16,.1,.08,.17,ink);
      g.restore();
    }
    // All balconies and skywalks use the same footprint as the movement grid.
    for(const a of town.areas){
      const w=a.w*2,h=a.h*2,c=a.ink;
      g.save();g.translate(a.x*2,a.y*2);
      g.beginPath();g.rect(0,0,w,h);g.clip();
      strip(0,0,w,h,'#090e20');
      const colors={pub:'#3b2738',arms:'#553534',armor:'#21466a',market:'#333750',overlook:'#253b55',lab:'#1b3747',library:'#2b1b20',
        plaza:'#252c48',bazaar:'#192f34'};
      for(let j=0;j<h;j+=2)for(let i=0;i<w;i+=2){
        const panel=g.createLinearGradient(i,j,i+2,j+2);
        panel.addColorStop(0,colors[a.id]||'#28354a');
        panel.addColorStop(1,'#171929');
        strip(i+.02,j+.02,1.96,1.96,panel);
        trace(g,[[i+.035,j+1.96],[i+.035,j+.035],[i+1.96,j+.035]],'#98a6cb55',.026);
        for(const k of [.15,1.85])ring(g,i+k,j+k,.036,'#07091a',0);
        if(a.outdoor||a.id==='lab'){
          for(let v=0;v<4;v++)strip(i+.22+v*.19,j+1.62,.1,.17,'#080d20');
        }
      }
      border(w,h,.12,c+'99',.065);border(w,h,.28,'#90aaff55',.03);
      if(a.link){
        const side=!['north','south','turn','approach'].includes(a.id);
        const l=side?w:h,b=side?h:w;
        g.save();g.translate(w/2,h/2);
        if(!side)g.rotate(Math.PI/2);
        for(let x=-l/2;x<l/2;x+=.24)strip(x,-b/2+.16,.058,b-.32,'#06061e99');
        for(const s of [-1,1]){
          strip(-l/2,s*(b/2-.38),l,.056,c);
          for(let i=0;i<l;i+=.47)strip(-l/2+i,s*(b/2-.63),.22,.074,c+'aa');
        }
        g.restore();
      }else if(a.id==='plaza'){
        for(const s of [-1,1]){
          for(const dir of [0,Math.PI/2]){
            g.save();g.translate(8,6);g.rotate(dir);
            for(const u of [-1,1]){
              trace(g,[[u*3,s*2.2],[u*4.65,s*2.2],[u*5.55,s*3.1],[u*8,s*3.1]],'#6b81ab',.055);
              ring(g,u*5.55,s*3.1,.115,'#93ddff',.043);
            }
            g.restore();
          }
        }
        g.save();g.translate(8,6);g.scale(.87,.87);uploadPad(g,0,0);g.restore();
      }else if(a.id==='pub'){
        // Narrow dark boards and a woven runner keep the pub distinct from the street.
        for(let j=0;j<h;j+=.52)for(let i=-rand()*4;i<w;i+=4.7){
          strip(i,j,4.68,.497,rand()<.5?'#452937':'#3a2738');
          strip(i,j,4.64,.024,'#ad726c66');
          for(let v=0;v<7;v++)strip(i+rand()*2,j+rand()*.47,rand()*2.4,.017,'#18121a66');
        }
        plate(12,4.9,16.7,5.5,c);plate(3,10,5.48,10.8,'#b34985');
        plate(19.7,13.1,6.45,5.26,'#b34985');
        for(const k of [3.1,3.28])ring(g,11,11,k,'#ba707e',.049);
        for(let i=0;i<24;i++)ring(g,11+3.19*Math.cos(i*tau/24),11+3.19*Math.sin(i*tau/24),.055,'#eda478',0);
      }else if(a.id==='arms'||a.id==='armor'){
        plate(w/2,h/2,12.23,7.24,c);
        for(let j=0;j<26;j++)trace(g,[[2.5+j*.34,7.59],[2.7+j*.34,7.94]],c,.11);
      }else if(a.id==='market'){
        // A dashed service lane with crosswalks at either end and a
        // loading strip in each shop's color on the north sidewalk.
        strip(0,2.38,w,3.41,'#0a1122bc');
        for(const y of [2.42,5.69]){
          strip(0,y,w,.058,'#bbd4ea');
          for(let j=0;j<w;j+=.66)strip(j,y+.13,.38,.036,'#94acd4');
        }
        for(let j=0;j<w;j+=1.43)strip(j,4.05,.82,.102,'#ffb758');
        for(const x of [3.18,w-4.35]){
          for(let j=0;j<7;j++)strip(x,2.54+.45*j,1.11,.23,'#e3e8f6');
        }
        for(const [x,ink] of [[13,c],[31,'#84d5ff']]){
          for(const edge of [.35,1.82])strip(x-4.83,edge,9.66,.07,ink);
          for(let k=0;k<22;k++)strip(x-4.4+k*.41,.69,.09,.73,'#101729');
        }
      }else if(a.id==='overlook'){
        for(let i=0;i<5;i++){
          const y=.89+2.28*i;
          trace(g,[[1.95,y],[2.36,y+.41],[5.44,y+.41],[5.85,y]],'#72b9d4',.073);
        }
        for(const x of [1.42,5.97])strip(x,.34,.06,9.22,'#98aecc');
        for(const r of [2,2.14])ring(g,3.79,12.78,r,'#4ddbd4',.073);
      }else if(a.id==='lab'){
        plate(2.64,11,4.96,5.66,c);plate(11,3,4,4.52,'#7ba8ff');
        for(let i=0;i<4;i++){
          const y=9+.19*i;
          trace(g,[[5.12,y],[13,y],[15.37,y-2.37],[17,y-2.37]],i===1?c:'#568599',.054);
        }
      }else if(a.id==='library'){
        for(let j=0;j<h;j+=.57)for(let i=-rand()*3;i<w;i+=3.68){
          strip(i,j,3.65,.548,rand()<.5?'#633b34':'#523438');
          strip(i,j,3.65,.026,'#ba906788');
        }
        plate(6.87,7.76,9.1,10.4,'#b84d47');
        g.save();g.translate(2.32,2.56);
        for(const v of [.48,.61,1.02])border(9.1,10.4,v,'#e1af6a',.04);
        for(let i=0;i<16;i++)for(const y of [.82,9.58])ring(g,1.18+i*.45,y,.096,'#cb8a61',.052);
        for(let i=0;i<19;i++)for(const x of [.82,8.28])ring(g,x,1.15+i*.45,.096,'#cb8a61',.05);
        g.restore();
      }else if(a.id==='bazaar'){
        for(const x of [.8,13.7]){
          plate(x+1.86,5,3.71,8.94,'#bd693c');
          for(let j=0;j<25;j++)strip(x+.14,.85+j*.34,3.42,.081,'#687b76');
        }
        for(const x of [5.25,12.75])for(let j=0;j<18;j++)strip(x,.38+.52*j,.101,.31,'#c39a5c');
        plate(10.91,4.41,5.64,5.11,'#507568');
      }
      bloom(g,w*.48,h*.12,Math.min(w,h)*.69,c,.13);
      g.restore();
    }
    for(const f of town.furniture){
      const x=f.tx*2+1,z=f.ty*2+1;
      bloom(g,x,z,f.kind==='stool' ? .62 : 1.54,'#050612',.87);
    }
    for(const n of town.npcs)bloom(g,n.x/24,n.y/24,.94,'#050610',.89);
    deck=new THREE.MeshStandardMaterial({map:texture(g),alphaTest:.45,roughness:.57,metalness:.12});
    deck.userData.shared=true;
  }
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),deck);
  plane.rotation.x=-Math.PI/2;plane.position.set(w/2,0,h/2);plane.receiveShadow=true;
  // Mount the same NT mark as the booth projectors on the plaza inlay.
  const stamp=canvas(512,432),nt=panel(stamp,4.29,3.62);
  nt.name='Citizen Plaza · NT';
  nt.material.transparent=true;
  nt.material.depthWrite=false;
  nt.position.set(town.spawn.x/CONFIG.PX_PER_UNIT-w/2,h/2-town.spawn.y/CONFIG.PX_PER_UNIT,.014);
  nt.rotation.z=Math.PI/4;
  paintArtwork(nt,'monogram',image=>{
    stamp.drawImage(image,30,30,452,372);
    stamp.globalCompositeOperation='source-in';
    stamp.fillStyle='#b5f8ff';
    stamp.fillRect(0,0,512,432);
    stamp.globalCompositeOperation='destination-over';
    stamp.shadowColor='#00dcff';stamp.shadowBlur=20;
    stamp.drawImage(image,30,30,452,372);
  });
  plane.add(nt);
  return plane;
}

export function fascia(label,sub,w,ink){
  const g=canvas(768,168);
  g.fillStyle='#090e1d';g.fillRect(0,0,768,168);
  bloom(g,384,94,378,ink,.19);
  g.textAlign='center';g.fillStyle='#effaff';g.shadowColor=ink;g.shadowBlur=14;
  g.font='italic 900 85px Arial, sans-serif';g.fillText(label,384,94,690);
  g.fillStyle=ink;g.font='bold 32px Consolas, monospace';g.fillText(sub,384,144,676);
  for(const s of [12,746])g.fillRect(s,14,8,140);
  return panel(g,w,w*168/768);
}


function panel(g,w,h) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:texture(g),toneMapped:false}));
  return mesh;
}

// A small live workstation display. The image is the selected inventory
// item, so hovering an offer can never reveal a future roll.
export function terminalDisplay() {
  const g=canvas(320,180), screen=panel(g,1.78,1);
  const cyan='#66ffde', blue='#23b1ce', amber='#ffbc65';
  let previous, selected, icon, tick=-1, pulse=-1;
  function update(t,item,result) {
    const frame=Math.floor(t*8);
    if(frame===tick && item===selected && result===previous)return;
    if(item!==selected) {
      selected=item;
      icon=item ? new Image() : null;
      if(icon) icon.src=itemIcon(item);
    }
    if(result && previous!==result) pulse=t+1.15;
    previous=result;
    tick=frame;
    const active=result && t<pulse;
    const accent=active ? amber : cyan;
    g.fillStyle='#041321';g.fillRect(0,0,320,180);
    for(let i=0;i<16;i++){
      g.fillStyle='#12354a';
      g.fillRect(6+i*10,28,1,137);g.fillRect(6,28+i*9,150,1);
    }
    bloom(g,80,96,86,'#0cc2ac',.42);
    g.fillStyle=accent;g.fillRect(0,0,320,21);
    g.fillStyle='#041321';g.font='bold 15px monospace';
    g.fillText('NT / GEAR LINK',8,16);
    g.fillText(active?'WRITE':item?'LINKED':'STANDBY',242,16);
    ring(g,81,96,58,blue,1.5);
    for(const s of [-1,1])for(const v of [-1,1]){
      const x=81+s*68,y=96+v*63;
      trace(g,[[x-15*s,y],[x,y],[x,y-15*v]],accent,3);
    }
    if(icon?.naturalWidth){
      const scale=112/Math.max(icon.naturalWidth,icon.naturalHeight);
      const w=icon.naturalWidth*scale,h=icon.naturalHeight*scale;
      g.drawImage(icon,81-w/2,96-h/2,w,h);
    }else{
      // A blade schematic on the idle screen.
      trace(g,[[51,117],[111,48],[136,40],[126,65],[62,127]],cyan,4);
      trace(g,[[28,150],[125,52]],cyan,4);
      trace(g,[[39,103],[75,138]],amber,7);
    }
    g.fillStyle=accent;g.fillRect(9,32+(frame*6)%126,144,2);
    g.fillStyle='#e1fffa';g.font='bold 14px monospace';
    g.fillText(item ? item.name.toUpperCase() : 'THRASHER / 01',164,42,149);
    for(let row=0;row<9;row++){
      let x=164;
      for(let i=0;i<4;i++){
        const w=8+(row*23+i*17+Math.floor(frame/3)*7)%27;
        g.fillStyle=i===0 ? amber : (row+i)%3 ? blue : cyan;
        g.fillRect(x,53+row*10,w,4);x+=w+5;
      }
    }
    for(let i=0;i<15;i++){
      const h=5+19*(.5+.5*Math.sin(i*6.9+t*5));
      g.fillStyle=accent;g.fillRect(164+10*i,168-h,7,h);
    }
    screen.material.map.needsUpdate=true;
  }
  return { screen, update };
}


// Paint the local Drive artwork into the existing sign and window textures.
// The mesh stays in place while the image decodes, including on slower loads.
function paintArtwork(mesh, name, draw, folder='neo') {
  const map = mesh.material.map;
  new THREE.ImageLoader().load('assets/' + folder + '/' + name + '.png', image => {
    draw(image);
    map.needsUpdate = true;
  });
  return mesh;
}

export function citizenDisplay() {
  const g=canvas(512,320);
  g.fillStyle='#071227';g.fillRect(0,0,512,320);
  bloom(g,350,150,314,'#107096',.45);
  g.fillStyle='#78ffed';g.fillRect(12,12,194,194);
  g.font='bold 46px Arial';g.fillStyle='white';g.fillText('Firestorm',224,85);
  g.font='bold 23px Consolas, monospace';g.fillStyle='#93e9ff';g.fillText('OUTER CITIZEN #3685',224,40);
  for(let i=0;i<25;i++){
    const h=5+Math.sin(i*.47)**6*57;
    g.fillStyle=i%4?'#5cefcf':'#189baa';g.fillRect(225+i*11,154-h/2,7,h);
  }
  g.fillStyle='#14485e';g.fillRect(12,222,229,81);
  g.fillStyle='#3d306c';g.fillRect(250,222,249,81);
  g.fillStyle='#b1fff2';g.font='bold 35px Arial';g.fillText('STASH',66,276);
  g.fillStyle='#f8dfff';g.fillText('INTEL',326,276);
  return paintArtwork(panel(g,2.24,1.4),'outer-3685',image=>g.drawImage(image,16,16,186,186),'portraits');
}

export function clubScreen(name,w,h) {
  const g=canvas(512,Math.round(512*h/w)), height=g.canvas.height;
  g.fillStyle='#0e1229';g.fillRect(0,0,512,height);
  return paintArtwork(panel(g,w,h),name,image=>{
    g.drawImage(image,0,0,512,height);
    g.fillStyle='#1a07332b';
    for(let i=0;i<height;i+=8)g.fillRect(0,i,512,2);
  });
}

// Keep the full square portrait intact. The caption has its own fascia.
export function guestFrame(ink) {
  const g=canvas(384,448),mesh=panel(g,2.91,3.395);
  g.fillStyle='#101933';g.fillRect(0,0,384,448);
  g.textAlign='center';g.font='bold 39px Consolas, monospace';
  g.fillStyle=ink;g.fillText('UPLOADING',192,236);
  return {mesh,show(id,image,tile,grid){
    const size=image.width/grid;
    g.drawImage(image,(tile%grid)*size,Math.floor(tile/grid)*size,size,size,0,0,384,384);
    g.fillStyle='#17153822';
    for(let y=0;y<384;y+=7)g.fillRect(0,y,384,2);
    g.fillStyle='#0c1024';g.fillRect(0,384,384,64);
    g.fillStyle=ink;g.fillRect(0,384,384,4);g.fillText('CITIZEN #'+id,192,430);
    mesh.name='Citizen #'+id;
    mesh.material.map.needsUpdate=true;
  }};
}

export function barMarquee() {
  const g=canvas(1024,256);
  g.fillStyle='#140d22';g.fillRect(0,0,1024,256);
  bloom(g,570,126,447,'#bb0b58',.48);
  bloom(g,132,136,156,'#0874ce',.67);
  g.lineJoin=g.lineCap='round';
  g.textAlign='center';g.textBaseline='middle';
  function lettering(text,font,y,col) {
    g.font=font;g.shadowColor=col;
    for(const blur of [46,23,10]){
      g.shadowBlur=blur;g.strokeStyle=col;g.lineWidth=6;
      g.strokeText(text,562,y,605);
    }
    g.fillStyle='#ffe4bf';g.fillText(text,562,y,605);
  }
  lettering("ANGIE’S",'italic 900 150px Arial Black, sans-serif',103,'#ff317a');
  lettering('P  U  B','bold 54px Arial, sans-serif',209,'#24decf');
  function tube(points,col) {
    g.shadowColor=col;g.shadowBlur=15;
    trace(g,points,col,7);
    trace(g,points,'#ffede2',2);
  }
  for(const i of [244,672])tube([[i,206],[i+205,206]],'#26dacb');
  for(let j=0;j<4;j++)tube([[880,56+j*28],[991-j*18,56+j*28],[980-j*18,68+j*28],[880,68+j*28]],'#9952ff');
  return paintArtwork(panel(g,8.45,2.08),'angie',image=>{
    g.shadowColor='#35eafc';g.shadowBlur=18;
    for(let i=0;i<3;i++)g.drawImage(image,-31,-10,332,267);
  });
}

// A continuous cityscape across the three lounge panes. The opposite
// windows look towards the central spire from two different distances.
export function cityPane(w,h,seed) {
  const g=canvas(1024,512);
  const lounge=seed>=193 && seed<=195;
  g.fillStyle='#171931';g.fillRect(0,0,1024,512);
  return paintArtwork(panel(g,w,h),lounge?'cityscape':'skyline',image=>{
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const sw=image.width*(lounge ? 1/3 : seed===151 ? 1 : .55);
    const sh=sw*h/w;
    const sx=lounge ? (195-seed)*sw : 0, sy=image.height*(lounge ? .57 : seed===151 ? .09 : .52);
    g.drawImage(image,sx,sy,sw,sh,0,0,1024,512);
    g.fillStyle='#100f3766';g.fillRect(0,0,1024,512);
    for(let i=0;i<590;i++){
      const x=rand()*1024,y=rand()*512;
      g.fillStyle=i%5?'#a0cce024':'#ebfbff66';
      g.fillRect(x,y,rand()*2,rand()**4*66+1.5);
    }
    for(const x of [158,677]){
      trace(g,[[x,0],[x+88,0],[x-73,512],[x-161,512]],'#b4eaff14');
      trace(g,[[x+108,0],[x+121,0],[x-40,512],[x-53,512]],'#b4eaff17');
    }
    bloom(g,790,337,254,'#20f5ff',.30);
    bloom(g,102,458,292,'#ff64a6',.44);
  });
}

// The booth projectors evoke the translucent patrons in Nightclub.png.
// Bake the light cone and scan lines into the same surface as the mark.
export function tableProjection(level,x,z,angie) {
  const g=canvas(256,384);
  const hologram=panel(g,1.18,1.77);
  const ink=angie?'#42e8ff':'#ff68d2';
  hologram.material.transparent=true;
  hologram.material.depthWrite=false;
  hologram.material.blending=THREE.AdditiveBlending;
  hologram.position.set(x+.18,2.17,z-.14);
  hologram.rotation.y=Math.PI/4;
  level.group.add(hologram);
  level.animators.push(t=>{
    hologram.material.opacity=.8+.1*Math.sin(t*2.8+z)+.035*Math.sin(t*29);
  });
  paintArtwork(hologram,angie?'angie':'monogram',image=>{
    if(angie)g.drawImage(image,-24,0,304,245);
    else g.drawImage(image,34,49,188,155);
    g.globalCompositeOperation='source-in';
    g.fillStyle=ink;g.fillRect(0,0,256,256);
    g.globalCompositeOperation='source-over';
    bloom(g,128,133,123,ink,.32);
    const beam=g.createLinearGradient(0,164,0,384);
    beam.addColorStop(0,ink+'00');beam.addColorStop(1,ink+'bc');
    trace(g,[[22,158],[234,158],[146,384],[110,384]],beam);
    g.globalCompositeOperation='destination-out';
    g.fillStyle='#0005';
    for(let y=0;y<384;y+=6)g.fillRect(0,y,256,2);
  });
}

export function riftSeal() {
  const g=canvas(512,512);
  g.translate(256,256);
  for(const r of [199,210,241,250])ring(g,0,0,r,'#9bffff',3);
  for(let i=0;i<48;i++){
    g.rotate(tau/48);
    trace(g,[[-6,217],[0,237],[6,217]],i%3?'#55dcff':'#ffffff',3);
    if(i%6===0)trace(g,[[0,162],[18,191],[0,202],[-18,191]],'#7bf2ff',4);
  }
  const mesh=panel(g,3.56,3.56);
  mesh.material.transparent=true;
  mesh.material.side=THREE.DoubleSide;
  mesh.material.depthWrite=false;
  mesh.material.blending=THREE.AdditiveBlending;
  return mesh;
}

