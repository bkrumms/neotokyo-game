// Byte Street, looking out over the Citadel. All scenery is in world space.
import * as THREE from 'three';
import { Parts, geo, makeMats } from './kit.js';

const pi = Math.PI;
const ink = '#17142a', steel = '#434366', slate = '#292744', ice = '#5feaff', pink = '#ff438f';
const cube = geo.box(1, 1, 1, 0);
function box(p, color, x,y,z, w,h,d, lit = false, r) {
  p[lit ? 'lit' : 'add'](cube, color, { p:[x,y,z], s:[w,h,d], r });
}
function strip(p, color, x,y,z, w,h,d) {
  box(p,color,x,y,z,w,h,d,true);
}
function line(p, color, a,b,z, width, lit = true) {
  const dx = b[0]-a[0], dy = b[1]-a[1];
  box(p,color,(a[0]+b[0])/2,(a[1]+b[1])/2,z, Math.hypot(dx,dy),width,width,
    lit,[0,0,Math.atan2(dy,dx)]);
}
function plate(p, color, points, depth, z) {
  const shape = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled:false });
  p.add(g,color,{p:[0,0,z-depth]});
}
function canvas(w,h) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
function texture(g) {
  const map = new THREE.CanvasTexture(g.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The glowing red crown, three chevrons and tiered shoulders in Skyline.jpg.
function citadel(p) {
  const red='#ff3a31', gold='#ffad70', armor='#4a2e42';
  box(p,slate,0,6,0, 4.2,12,4.9);
  box(p,armor,0,5,2.41, 2.4,10,.64);
  box(p,ink,0,11,0, 2.04,8,3.7);
  for (let i=0;i<7;i++) {
    box(p,ink,0,1+i*1.05,2.78, 2.28,.42,.18);
    for (const x of [-.57,0,.57]) strip(p,i%3 ? '#da8c7d' : ice,x,1+i*1.05,2.89,.33,.14,.06);
  }
  for (const s of [-1,1]) {
    const half=(color,pts,d,z)=>plate(p,color,pts.map(([x,y])=>[s*x,y]),d,z);
    half(steel,[[1,0],[1,9.9],[2.1,8.3],[2.1,5.7],[3.23,4.9],[3.23,3.3],[4.7,0]],4.4,2.23);
    half(ink,[[1,7.95],[2.02,7.95],[3.19,9.12],[3.19,9.65],[2.06,12.97],[.83,12.97]],4.7,2.45);
    for (let i=0;i<4;i++) {
      const edge=3.11-i*.23, y=9.26+i*.82;
      box(p,armor,s*(edge+1)/2,y,2.5, edge-1,.61,.25);
      strip(p,i===0?ice:red,s*(edge+1)/2,y+.28,2.66, edge-1,.071,.06);
      for(let j=0;j<4;j++)strip(p,'#3682aa',s*(1.27+j*.26),y,2.67,.11,.25,.06);
    }
    line(p,ice,[s*3.17,9.39],[s*2.04,12.99],2.53,.064);
    line(p,ice,[s*2.04,12.99],[s*.87,12.99],2.53,.064);
    for(let j=0;j<3;j++) {
      const x=s*(.23+j*.245);
      strip(p,'#43bdef',x,10.12,2.52,.13,1.49-j*.34,.085);
      strip(p,ink,x,10.16,2.58,.15,.082,.03);
    }
    box(p,armor,s*.7,13.61,1.96,.22,4.83,.8);
    strip(p,ice,s*.89,13.9,2.35,.041,3.32,.043);
    half(armor,[[.32,14.45],[1.3,14.03],[1.53,14.69],[1.53,17.43],[.65,19.68],[.32,17.4]],3.42,1.8);
    half(ink,[[.43,14.9],[1.29,15.38],[1.32,17.4],[.69,19],[.54,16.48]],.3,2.01);
    line(p,gold,[s*1.5,14.49],[s*1.5,17.45],1.92,.075);
    line(p,'#ffe7cf',[s*1.5,17.45],[s*.65,19.67],1.92,.081);
    line(p,red,[s*.76,15.45],[s*.72,19.18],2.07,.122);
    line(p,red,[s*1.32,17.5],[s*.95,16.91],2.08,.085);
    line(p,'#ffdbc5',[s*.25,17.21],[s*.25,19.74],2.36,.047);
    line(p,'#eb6855',[s*.26,17.2],[s*.66,16.64],2.37,.071);
    line(p,'#87415e',[s*1.41,14.67],[s*.37,14.67],2.35,.18);
    strip(p,'#953b49',s*.73,12.57,2.45,.108,3.62,.06);
    strip(p,'#2861a0',s*.42,12.45,2.45,.073,2.75,.06);
    for(let i=0;i<5;i++)strip(p,'#9adcf4',s*.42,11.67+i*.36,2.51,.072,.081,.04);
    for(let i=0;i<3;i++)line(p,red,[0,15.75-i*.56],[s*.39,15.23-i*.56],2.42,.23);
    for(let i=0;i<3;i++)line(p,'#9e6383',[0,6.29-i*.63],[s*.61,5.69-i*.63],2.97,.113);
    line(p,'#ac645b',[s*.88,9.2],[s*1.88,8.07],2.81,.15);
    line(p,'#67efff',[s*1.88,8.07],[s*2.34,8.07],2.81,.074);
    strip(p,'#733b48',s*1.29,6.26,2.66,.21,4.72,.081);
    for(let i=0;i<10;i++)strip(p,i%2?'#ff7556':'#d35754',s*1.28,5.21+i*.29,2.72,.24,.12,.05);
    line(p,'#426a93',[s*1.77,4.6],[s*1.77,.13],2.37,.135);
    line(p,ice,[s*2.63,4.61],[s*2.63,1],2.37,.071);
  }
  plate(p,ink,[[-.6,14.9],[-.55,19.5],[0,20.82],[.55,19.5],[.6,14.9]],2.64,2.25);
  for(const s of [-1,1])line(p,'#fff0d3',[s*.52,19.5],[0,20.82],2.32,.095);
  strip(p,red,0,19.15,2.31,.27,2.86,.13);
  strip(p,'#ffffdc',0,19.72,2.4,.074,2.17,.07);
  strip(p,'#ff805f',0,36,1.75,.21,31,.22);
  strip(p,'#fffada',0,36,1.9,.088,31,.07);
}

// One shared atlas for office windows, marquees and hanging street signs.
function signs(rand) {
  const size=384, g=canvas(4*size,4*size);
  const words=[
    ['東京','NEO TOKYO',pink], ['電脳','ARCADE',ice], ['地下','RIFT','#fe8347'],
    ['ホテル','HOTEL','#f674de'], ['バイト街','BYTE STREET',ice], ['ネオン','NEON',pink],
    ['ANGIE’S','P U B','#ff4c87'], ['ラーメン','RAMEN','#ff934b'],
    ['新東京','N T','#ba91ff'], ['銀行','BANK',ice], ['１７','SECTOR',pink], ['バー','BAR',ice],
  ];
  for (let i=0;i<16;i++) {
    g.save(); g.translate(i%4*size,Math.floor(i/4)*size);
    g.beginPath(); g.rect(0,0,size,size); g.clip();
    g.fillStyle=['#112441','#161735','#251831','#1b213e'][i%4]; g.fillRect(0,0,size,size);
    if(i<4) {
      const cols=[12,8,14,6][i];
      for(let y=6;y<378;y+=13)for(let x=5;x<380;x+=size/cols) {
        g.fillStyle=rand()<.42?'#0b1025':rand()<.22?'#ffc198':['#66d5ff','#a5b8ff','#f983d9','#50ffda'][i];
        g.globalAlpha=.12+rand()**2*.77;
        g.fillRect(x,y,size/cols*(i===2?.31:.71),i%2?4:8);
      }
    } else {
      const [text,label,color]=words[i-4];
      g.textAlign='center'; g.textBaseline='middle';
      g.strokeStyle=g.shadowColor=color; g.lineWidth=8; g.shadowBlur=22;
      g.strokeRect(13,13,358,358);
      g.fillStyle=color;
      const vertical=[5,7,9].includes(i);
      g.font='900 166px "Yu Gothic", Arial, sans-serif';
      for(let j=0;j<2;j++){
        if(vertical){
          for(let k=0;k<text.length;k++){
            g.save(); g.translate(192,42+(k+.51)*260/text.length); g.scale(1.12,.44);
            g.fillText(text[k],0,0); g.restore();
          }
        }else g.fillText(text,192,157,332);
      }
      g.font='bold 48px Arial, sans-serif'; g.fillStyle='#fff1da';
      if(vertical){g.translate(0,331);g.scale(1,.47);g.fillText(label,192,0,298);}
      else g.fillText(label,192,304,303);
      g.shadowBlur=0; g.fillStyle='#02041944';
      for(let y=4;y<size;y+=6)g.fillRect(0,y,size,2);
    }
    g.restore();
  }
  const pos=[], uv=[];
  return {
    panel(p,i,x,y,z,w,h,yaw=0) {
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const a=(u-.5)*w;
        const q=new THREE.Vector3(x+a*Math.cos(yaw),y+(v-.5)*h,z-a*Math.sin(yaw));
        if(p.base)q.applyMatrix4(p.base);
        pos.push(q.x,q.y,q.z);
        uv.push((i%4+.009+u*.982)/4,1-(Math.floor(i/4)+.991-v*.982)/4);
      }
    },
    mesh() {
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture(g),toneMapped:false}));
    }
  };
}

function highrise(p, atlas, rand, i, w, h) {
  const body=[slate,'#212541','#351f3d','#1e3546'][i%4];
  const light=[ice,'#8f92ff',pink,'#48f4e5'][i%4];
  box(p,body,0,h/2,0,w,h,w);
  for(const yaw of [0,pi/2,-pi/2]) {
    const wall=p.at([0,0,0],yaw);
    atlas.panel(wall,i%4,0,h/2,w*.501,w*.86,h*.94);
    for(const s of [-1,1])box(wall,ink,s*w*.46,h/2,w*.515,w*.053,h,.19);
    for(const y of [.35,.68,.947]) {
      box(wall,slate,0,h*y,w*.51,w*1.026,.23,.27);
      if(y>.9)strip(wall,light,0,h*y,w*.515+.14,w,.055,.045);
    }
    if(i%2===0)strip(wall,light,w*.46,h*.78,w*.53+.06,.043,h*.38,.044);
  }
  box(p,body,0,h+.35,0,w*.62,.86,w*.61);
  const mast=rand()*2+.5;
  box(p,ink,w*.17,h+mast/2+.76,0,.073,mast,.073);
  strip(p,'#ff5672',w*.17,h+mast+.76,0,.15,.18,.15);
  if(i%3===0) {
    const y=h*.74;
    box(p,ink,-w*.2,y,w*.54,w*.56,w*.72,.35);
    atlas.panel(p,10+(i%5),-w*.2,y,w*.54+.19,w*.53,w*.69);
  }
}

function skyline(p, atlas, rand) {
  for(let i=0;i<18;i++) {
    const x=-60+i*7.2;
    if(Math.abs(x-7)<6)continue;
    const h=8+rand()*12;
    highrise(p.at([x,0,-72-rand()*8],rand()*.6-.3),atlas,rand,i,5+rand()*3,h);
  }
  for(const s of [-1,1]) {
    // Slender, stepped towers sit on either side of the central avenue.
    const q=p.at([6.9+s*5.1,0,-45],-s*.18);
    const h=s<0 ? 10.3 : 11.45;
    highrise(q,atlas,rand,s===1?4:2,2.97,h);
    box(q,slate,0,h+.91,0,1.23,1.88,1.21);
    plate(q,steel,[[-.56,h+1.48],[0,h+3.58],[.56,h+1.48]],1.01,.56);
    strip(q,ice,0,h+2.82,.63,.067,2.81,.08);
    for(const side of [-1,1]){
      line(q,ice,[0,h+3.46],[side*.54,h+1.47],.61,.042);
      line(q,ice,[side*1.36,h-2.56],[side*.58,h+.43],1.58,.064);
    }
    for(let i=0;i<6;i++){
      const x=5+s*(8+i*6.2);
      highrise(p.at([x,0,-38-rand()*8],-.3*s),atlas,rand,i+1,4+rand()*2,9+rand()*7);
    }
    for(let i=0;i<4;i++){
      const x=3.56+s*(5.6+i*4.9);
      highrise(p.at([x,0,-22-i*1.25],-.28*s),atlas,rand,i+(s===1 ? 9 : 3),3+rand(),4+i*2+rand()*2);
    }
  }
  // Cantilevered landing decks at the right edge of the skyline.
  const hub=p.at([14.7,0,-24],-.42);
  box(hub,slate,0,6.9,0,4.3,13.8,3.8);
  plate(hub,steel,[[-2,10],[-2,15.4],[.35,15.4],[1.25,14.95],[1.98,13.6],[2.23,10]],3.9,2);
  for(let j=0;j<7;j++)strip(hub,ice,-1.8,10.27+j*.66,2.05,.45,.06,.05);
  for(const y of [5.7,10.6,14.1]) {
    const w=y>12?3.2:5.7;
    box(hub,ink,-w/2,y,2.2,w,.46,2);
    strip(hub,ice,-w/2,y,3.22,w-.15,.14,.055);
    line(hub,steel,[-1.3,y-2],[-w*.87,y-.2],2.94,.3,false);
    for(let i=0;i<5;i++)box(hub,steel,-.16-i*.74,y,3.28,.14,.5,.07);
  }
}

function storefront(p, atlas, s) {
  const tint=s>0?pink:ice;
  for(let i=0;i<3;i++) {
    const q=p.at([s*8.32+1,0,1.5-i*5.7],-s*pi/2);
    const h=9+i*1.65;
    box(q,ink,0,h/2,-1.84,5.68,h,3.5);
    box(q,steel,0,1.64,-.04,5.6,3.28,.2);
    box(q,ink,0,1.62,.07,5.3,2.91,.16);
    for(let j=-2;j<=2;j++) {
      const x=j*.99;
      box(q,'#202344',x,1.69,.164,.92,2.66,.08);
      strip(q,i%2?'#49307e':'#23627c',x,1.89,.227,.89,1.95,.04);
      for(let k=0;k<8;k++)box(q,ink,x,1.14+k*.23,.27,.92,.057,.09);
    }
    atlas.panel(q,(i+2)%4,0,6.35,.01,5.4,4.6);
    for(const x of [-2.66,2.66]) {
      box(q,slate,x,h/2,.12,.18,h,.62);
      strip(q,tint,x,1.59,.45,.056,2.4,.041);
    }
    for(const y of [3.32,7.61]){
      box(q,slate,0,y,.44,5.78,.28,1.39);
      strip(q,tint,0,y-.11,1.16,5.59,.078,.062);
      for(let j=-2;j<=2;j++)strip(q,ice,j*1.12,y-.17,.81,.92,.055,.11);
    }
    box(q,ink,0,4.13,.2,5.1,1.17,.34);
    atlas.panel(q,8+i+(s===1?3:0),0,4.13,.39,4.95,1.04);
    const blade=q.at([1.84*s,0,i===1 ? 1.56 : 0],s*1.38);
    const by=i===0 ? 3.77 : i===1 ? 4.7 : 2.56;
    const tall=i===1?1.82:3.66, wide=i===1?2.64:1.58;
    for(const y of [by-tall*.36,by+tall*.36])box(blade,steel,-s*1.1,y,0,2.22,.11,.14);
    box(blade,ink,-s*2.23,by,0,wide+.16,tall+.14,.29);
    atlas.panel(blade,(s>0?[9,4,7]:[5,11,15])[i],-s*2.23,by,.154,wide,tall);
    strip(blade,tint,-s*(2.36+wide/2),by,0,.062,tall,.11);
    if(i===1) {
      for (const offset of [0,.23]) {
        let prev=[0,6.88+offset];
        for(let j=1;j<=7;j++) {
          const t=j/7;
          const next=[-s*2.86*t,6.88+offset-t*1.44-.55*Math.sin(pi*t)];
          line(blade,ink,prev,next,-.118,.044,false);
          prev=next;
        }
      }
    }
    if(i!==0) {
      const hang=q.at([-1.09*s,0,0],s*1.22);
      box(hang,slate,-s*1.37,2.24,0,1.47,1.17,.19);
      atlas.panel(hang,i===2?6:10,-s*1.37,2.24,.106,1.36,1);
    }
    // Conduits, service boxes and drainage channels along the shop thresholds.
    for(const y of [.13,.36,3.09])box(q,steel,0,y,.34,5.6,.11,.16);
    for(const x of [-1.85,2.04]) {
      box(q,slate,x,.56,.56,.83,1.05,.67);
      for(let j=0;j<5;j++)box(q,ink,x,.33+j*.1,.91,.61,.044,.041);
      strip(q,tint,x,.91,.92,.31,.059,.04);
    }
    box(q,'#26233a',0,.074,1.38,5.69,.148,2.86);
    strip(q,tint,0,.09,2.816,5.63,.039,.049);
    for(let j=0;j<6;j++)box(q,steel,j*.94-2.36,.16,2.66,.901,.052,.36);
  }
}

function overlook(p) {
  const q=p.at([1,0,-12.7]);
  for(let i=-5;i<=5;i++) {
    const x=i*1.44;
    box(q,ink,x,.48,0,.085,.94,.096);
    if(i===5)continue;
    for(const s of [-1,1])line(q,steel,[x+.72,.3],[x+.72+.7*s,.86],0,.049,false);
    box(q,steel,x+.72,.18,0,.058,.3,.067);
  }
  box(q,slate,0,.933,0,14.56,.12,.22);
  strip(q,'#48adca',0,.96,.117,14.48,.035,.049);
  for(const s of [-1,1]){
    box(q,ink,s*5.7,.58,.15,.4,1.16,.36);
    strip(q,pink,s*5.7,1.09,.15,.42,.066,.39);
  }
}

// A curved sky around the buildings. Layering bands of clouds behind the
// spire gives the dark silhouette a bright edge without lighting the street.
function sky(rand) {
  const w=2304, h=768, g=canvas(w,h);
  const gradient=g.createLinearGradient(0,0,0,h);
  for(const [at,col] of [[0,'#121434'],[.36,'#312864'],[.58,'#865887'],[.84,'#f88794'],[1,'#ffdbbb']])
    gradient.addColorStop(at,col);
  g.fillStyle=gradient;g.fillRect(0,0,w,h);
  const halo=g.createRadialGradient(w/2,442,10,w/2,442,422);
  halo.addColorStop(0,'#ffc9ac');halo.addColorStop(.42,'#fa768c94');halo.addColorStop(1,'#ed507000');
  g.fillStyle=halo;g.fillRect(0,0,w,h);
  for(let j=0;j<1900;j++){
    const size=rand()**3*1.85+.5;
    g.fillStyle=j%5?'#ffece684':'#b1fdffaa';
    g.fillRect(rand()*w,rand()*h,size,size);
  }
  // Mix several scales of smooth noise into long, broken cloud banks.
  const clouds=canvas(768,256);
  clouds.fillStyle='#000';clouds.fillRect(0,0,768,256);
  clouds.globalCompositeOperation='lighter';
  for(let j=0;j<6;j++) {
    const a=9<<j,b=6<<j,layer=canvas(a,b);
    const pixels=layer.createImageData(a,b);
    for(let i=0;i<pixels.data.length;i+=4){
      pixels.data[i]=Math.floor(rand()*255);pixels.data[i+3]=255;
    }
    layer.putImageData(pixels,0,0);
    clouds.globalAlpha=.39*.64**j;
    clouds.drawImage(layer.canvas,0,0,768,256);
  }
  const field=clouds.getImageData(0,0,768,256);
  for(let i=0;i<field.data.length;i+=4){
    const n=field.data[i], rim=n>113&&n<121;
    field.data[i]=rim?247:34;field.data[i+1]=rim?146:27;field.data[i+2]=rim?181:83;
    field.data[i+3]=rim?57:Math.max(0,(n-121)*2.9);
  }
  clouds.putImageData(field,0,0);
  g.drawImage(clouds.canvas,0,0,w,h);
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=42;i++){
    const t=i/42, a=(t-.5)*2.1;
    for(const v of [0,1]){
      pos.push(15+142*Math.sin(a),-9+99*v,9-142*Math.cos(a));
      uv.push(t,v);
    }
    const n=i*2;
    if(i)idx.push(n-2,n,n+1,n-2,n+1,n-1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture(g),toneMapped:false,fog:false}));
}

// The street is translucent over the inverted city. Uneven clear patches
// and streaks in its alpha channel break up the reflections like puddles.
function pavement(rand) {
  const g=canvas(1536,1536);
  g.fillStyle='#3d3e5ceb'; g.fillRect(0,0,1536,1536);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=i*192, y=j*192;
    g.fillStyle=['#4f4662','#414463','#43405a'][Math.floor(rand()*3)];
    g.fillRect(x+2,y+2,188,188);
    g.strokeStyle='#161424';g.lineWidth=4;g.strokeRect(x+1,y+1,190,190);
    g.fillStyle='#8984a488';g.fillRect(x+4,y+5,183,2);
    for(const dx of [12,180])for(const dy of [12,180]){
      g.fillStyle='#242030';g.fillRect(x+dx-2,y+dy-2,5,5);
    }
  }
  for(const x of [174,1360]){
    g.fillStyle='#8b7181';
    g.fillRect(x,0,7,1536);
    for(let i=0;i<16;i++)g.fillRect(x-11,i*96,5,49);
  }
  g.globalCompositeOperation='destination-out';
  for(let j=0;j<175;j++){
    const x=rand()*1536, y=rand()*1536;
    for(let i=0;i<18;i++){
      g.fillStyle='#0000000c';g.beginPath();
      g.ellipse(x+rand()*78-39,y+rand()*60-30,rand()*104,rand()*30,0,0,2*pi);g.fill();
    }
  }
  for(let i=0;i<16000;i++){
    g.fillStyle='#00000018';
    g.fillRect(rand()*1536,rand()*1536,rand()*35,rand()*2);
  }
  const map=texture(g);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(2,2.5);
  const road=new THREE.Mesh(new THREE.PlaneGeometry(24,30),
    new THREE.MeshStandardMaterial({map,roughness:.49,metalness:.36,opacity:.9,transparent:true}));
  road.receiveShadow=true;
  road.rotation.x=-pi/2;
  road.position.set(1,-.018,2);
  road.renderOrder=-1;
  return road;
}

function reflect(group) {
  const mirror=group.clone();
  mirror.scale.y=-1;
  mirror.position.y=-.062;
  mirror.traverse(m=>{m.castShadow=false; m.receiveShadow=false;});
  group.add(mirror);
}

function contactShadow(level,x,z,w,d) {
  const g=canvas(96,96), shade=g.createRadialGradient(48,48,0,48,48,48);
  shade.addColorStop(0,'#070314f0');
  shade.addColorStop(.55,'#060316a0');
  shade.addColorStop(1,'#07031500');
  g.fillStyle=shade;g.fillRect(0,0,96,96);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(w,d),
    new THREE.MeshBasicMaterial({map:texture(g),transparent:true,toneMapped:false,depthWrite:false}));
  shadow.rotation.x=-pi/2;
  shadow.position.set(x,-.011,z);
  level.group.add(shadow);
  return shadow;
}

// Low, swept courier silhouettes crossing the distant gap between towers.
function courier(level, direction, x,y,z) {
  const p=new Parts(), col=direction===1 ? ice : pink;
  plate(p,steel,[[-.96,.11],[-.62,-.12],[.76,-.11],[1.14,.02],[.53,.16],[-.15,.17]],.51,.24);
  plate(p,'#12354d',[[-.58,.15],[-.13,.4],[.27,.4],[.64,.15]],.36,.17);
  strip(p,col,-.02,.41,.14,.36,.043,.07);
  line(p,col,[.22,.42],[.64,.17],.19,.042);
  for(const s of [-1,1]){
    const fin=p.at([-.46,0,s*.45],s*.49);
    box(fin,ink,0,0,0,1.14,.22,.27);
    strip(fin,col,-.63,0,0,.23,.11,.2);
    for(let k=0;k<3;k++)strip(fin,col,-.43+k*.24,0,.14,.116,.094,.05);
  }
  const craft=p.build();
  craft.scale.setScalar(.67);
  craft.rotation.y=direction>0 ? -.32 : pi+.32;
  craft.position.set(x,y,z);
  level.group.add(craft);
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    level.animators.push(t=>{
      craft.position.x=direction*((t*2.93+direction*x+21)%42-21);
      craft.position.y=y+.18*Math.sin(t*1.64+x);
    });
  }
}

export function buildCity(level,rand) {
  const p=new Parts(), atlas=signs(rand);
  skyline(p,atlas,rand);
  storefront(p,atlas,1);
  storefront(p,atlas,-1);
  overlook(p);
  const city=p.build();
  city.add(atlas.mesh());
  reflect(city);
  level.group.add(city,sky(rand),pavement(rand));
  contactShadow(level,2.9,1.2,1.79,1.28);
  level.petShade=contactShadow(level,1.45,1.8,1.38,1.29);
  courier(level,1,-.11,4.64,-17);
  courier(level,-1,12.5,6.44,-31);
  const tower=new Parts();
  citadel(tower.at([7.4,0,-51],-.14));
  const mats=makeMats();
  mats.glow.fog=false;
  level.skyline=tower.build(mats);
  reflect(level.skyline);
  level.group.add(level.skyline);
  const flare=level.glow(7.1,20.79,-48,'#ff6335',7.5,.92,.03);
  level.skyline.add(flare);
  const beam=level.glow(7.1,31,-48,'#ff4024',1,.92);
  beam.scale.set(3.1,32,1);
  level.skyline.add(beam);
  level.skyline.add(level.glow(7.1,8,-57,'#ff6141',22,.55));
  level.glow(6.8,3.75,-.1,pink,5,.41);
  level.glow(-3.25,3.35,-3.2,ice,5,.47);
  level.glow(6.73,2.65,-9,pink,5.6,.34);
  level.addLight(-4.5,2.1,-3,'#346bff',1.78);
  level.addLight(5.9,2.1,-5,'#ff2679',2.1);
  level.addLight(1,1.9,-10,'#ce5aff',1.73);
}
