// Painted surfaces for Angie's. Bake the wood, brass and mosaic together
// so the decorative edges can't shimmer against the floor at a distance.
import * as THREE from 'three';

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

// Parametric sides let the crescent of scales, eyes and fins follow the
// direction of each carp. t is distance along its back, d is across it.
function carp(g,warm) {
  const gilt='#f7c372', pearl='#ffe5ab';
  const body=warm?'#e55229':'#49c3be', shadow=warm?'#942132':'#17668b';
  function point(t,d=0) {
    const a=-1.16-2.34*t, r=275+25*Math.sin(6.45*t)+d;
    return [Math.cos(a)*r,Math.sin(a)*r];
  }
  function curve(t0,t1,offset,n=40) {
    return Array.from({length:n+1},(_,i)=>{
      const t=t0+(t1-t0)*i/n;
      return point(t,offset(t,i/n));
    });
  }
  const width=t=>108*Math.sqrt(Math.max(0,1-(t<.18?(t-.18)/.18:(t-.18)/.82)**2))*(1-.86*t)+9*t;
  function fin(t,len,d,s,tail) {
    const rays=k=>curve(t,t+len*(.56+.44*k),(u,f)=>s*(d*(1-f)+f*f*69*k+Math.sin(f*Math.PI)*(tail?31:54)*k),22);
    const outline=[...rays(0),...rays(1).reverse()];
    trace(g,outline,shadow);
    trace(g,outline,gilt,4);
    for(let i=1;i<=9;i++)trace(g,rays(i/10),i%3===0?pearl:body,2.5);
  }
  for(const sign of [-1,1]){
    fin(.22,.27,57,sign,false);
    fin(.60,.19,31,sign,false);
    fin(.90,.27,5,sign,true);
  }
  const sides=[...curve(0,1,width,90),...curve(1,0,t=>-width(t),90)];
  trace(g,sides,body);
  g.save();
  g.clip();
  for(const s of [-1,1])trace(g,curve(0,1,t=>s*width(t)*.94),shadow,24);
  for(const [t,d,r] of [[.04,25,51],[.23,-52,55],[.4,49,61],[.53,29,44],[.73,-24,34],[.83,24,21]]){
    const [x,y]=point(t,d);
    ring(g,x,y,r,pearl,0);
  }
  for(let row=0;row<=17;row++){
    const t=.27+row*.037;
    for(let j=-5;j<=5;j++){
      const d=(j+row%2*.5)*23;
      const points=Array.from({length:10},(_,i)=>point(t+.018*Math.sin(i*Math.PI/9),d+12*Math.cos(i*Math.PI/9)));
      trace(g,points,shadow,3.5);
      trace(g,points.map(([x,y])=>[x,y-2]),gilt,1.7);
    }
  }
  trace(g,curve(.26,.78,t=>Math.sin(31*t)*7),shadow,14);
  trace(g,curve(.26,.78,t=>Math.sin(31*t)*7),gilt,4);
  g.restore();
  trace(g,sides,gilt,5);
  for(const sign of [-1,1]){
    const [x,y]=point(.106,sign*61);
    ring(g,x,y,14,'#181d33',0);ring(g,x,y,14,gilt,4);ring(g,x+3,y-4,4,pearl,0);
    trace(g,curve(.23,.18,(_,f)=>sign*84*f),gilt,4);
    trace(g,curve(.028,-.092,(_,f)=>sign*(30+53*f+18*Math.sin(f*5))),pearl,3.5);
  }
}

function medallion(g,x,z,r) {
  g.save();
  g.translate(x,z);g.scale(r/500,r/500);
  g.rotate(-Math.PI/4);
  const brass='#c99454', gold='#f6d78c';
  ring(g,0,0,501,'#161425',0);
  ring(g,0,0,492,brass,8);
  ring(g,0,0,470,'#622433',25);
  ring(g,0,0,447,gold,4);
  ring(g,0,0,409,brass,5);
  ring(g,0,0,393,'#0f3744',0);
  ring(g,0,0,394,gold,5);
  g.save();g.clip();
  for(let i=-5;i<=6;i++)for(let j=-4;j<=4;j++){
    for(let rad=12;rad<=62;rad+=10){
      g.beginPath();
      g.arc(j*126+i%2*63,i*78,rad,Math.PI,tau);
      g.strokeStyle='#225261';g.lineWidth=3;g.stroke();
    }
  }
  g.restore();
  for(let i=0;i<72;i++){
    g.rotate(tau/72);
    trace(g,[[0,416],[10,428],[0,441],[-10,428]],i%3?brass:gold);
    trace(g,[[-20,466],[0,479],[20,466]],brass,4);
    if(i%9===0){
      ring(g,0,467,28,'#141c32',0);ring(g,0,467,27,brass,5);
      for(let k=0;k<5;k++)ring(g,11*Math.sin(k*tau/5),467+11*Math.cos(k*tau/5),7,gold,0);
    }
  }
  for(let i=0;i<2;i++){
    carp(g,!i);
    for(let j=0;j<6;j++){
      const dx=95+j*26,dy=-210+j*14;
      ring(g,dx,dy,6+(j*5)%13,'#8bdbca',3);
    }
    g.rotate(Math.PI);
  }
  ring(g,0,0,116,'#142136',0);
  for(const rad of [114,104,78])ring(g,0,0,rad,brass,4);
  for(let i=0;i<8;i++){
    g.rotate(tau/8);
    trace(g,[[0,8],[14,48],[0,71],[-14,48]],brass,5);
  }
  g.restore();
}

let boards;
export function pubFloor(town) {
  const w=40,h=24;
  if(!boards){
    const scale=64, g=canvas(w*scale,h*scale);
    let seed=1247;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    g.scale(scale,scale);g.translate(-2,-2);
    g.fillStyle='#1b111c';g.fillRect(2,2,w,h);
    const timber=['#543138','#663c38','#633939','#5b3439','#563039','#663936','#57313a'];
    for(let z=2;z<26;z+=.5){
      for(let x=2-random()*4;x<42;){
        const length=2.8+random()*3.8;
        g.fillStyle=timber[Math.floor(random()*timber.length)];
        g.fillRect(x+.012,z+.01,length-.022,.483);
        g.fillStyle='#d99e783b';g.fillRect(x+.018,z+.01,length-.04,.024);
        for(let j=0;j<15;j++){
          const off=random()*.41, start=x+.03+random()*.6;
          g.strokeStyle=j%3?'#280f1d38':'#fa9a5e25';
          g.lineWidth=.006+random()*.014;
          g.beginPath();g.moveTo(start,z+off+.046);
          g.bezierCurveTo(x+1.2,z+off+.13,x+1.7,z+off-.05,x+length-.035,z+off+.058);g.stroke();
        }
        for(const k of [.11,.38])ring(g,x+.11,z+k,.018,'#251722',0);
        x+=length;
      }
    }
    // Framed deck sections and rich runners separate the trading bays
    // from the open floor. All paint is flush with the navigable surface.
    g.strokeStyle='#c3915f';g.lineWidth=.045;
    for(const m of [.38,.51,1.02])g.strokeRect(2+m,2+m,w-2*m,h-2*m);
    function carpet(x,z,a,b,color,trim) {
      g.save();g.translate(x-a/2,z-b/2);
      g.fillStyle='#1c101d';g.fillRect(-.03,-.03,a+.06,b+.06);
      g.fillStyle=color;g.fillRect(0,0,a,b);
      g.strokeStyle=trim;
      for(const m of [.08,.21,.46,.54]){
        g.lineWidth=m===.21?.07:.026;g.strokeRect(m,m,a-2*m,b-2*m);
      }
      for(let i=.45;i<a-.25;i+=.36)for(const j of [.34,b-.34])
        trace(g,[[i-.095,j],[i,j-.075],[i+.095,j],[i,j+.075]],trim);
      for(let i=.63;i<b-.48;i+=.35)for(const j of [.34,a-.34])
        trace(g,[[j-.075,i],[j,i-.1],[j+.075,i],[j,i+.1]],trim);
      g.globalAlpha=.15;
      for(let i=.72;i<a-.55;i+=.45)for(let j=.75;j<b-.55;j+=.45){
        trace(g,[[i-.21,j],[i,j-.21],[i+.21,j],[i,j+.21],[i-.21,j]],trim,.02);
      }
      g.restore();
    }
    carpet(20,6,20,4.2,'#82243e','#da9960');
    carpet(21,18,5.4,16,'#7a233a','#e3aa64');
    carpet(5.4,12,6.75,8.75,'#55213d','#cc9555');
    carpet(12.2,18,6.3,5.4,'#572534','#dc9e54');
    carpet(28,18,6.3,5.4,'#193954','#9dcfd2');
    carpet(32.8,7,5.5,5.4,'#382450','#ca8cce');
    carpet(34.4,22,6.5,5.6,'#41253e','#d59680');
    // Brass guide rails leading east towards the blue Rift threshold.
    for(const z of [12.6,15.4]){
      g.fillStyle='#191b29';g.fillRect(22,z-.13,18,.26);
      for(const m of [-.095,.095]){g.fillStyle='#c7955e';g.fillRect(22,z+m,18,.03)}
      for(let x=25;x<38;x+=1.3){g.fillStyle='#86cabd';g.fillRect(x,z-.036,.89,.072)}
    }
    for(let x=26.6;x<37.5;x+=3.5)for(const d of [0,.25])
      trace(g,[[x+d,13.55],[x+.33+d,14],[x+d,14.45]],'#dcac66',.07);
    medallion(g,town.spawn.x/24,town.spawn.y/24,4.83);
    for(let i=0;i<20000;i++){
      g.fillStyle=i%2?'#ffd37b18':'#14092a2e';
      g.fillRect(random()*w+2,random()*h+2,.02+random()*.08,.02);
    }
    // Pools, reflected light and contact shadows stay visible when a
    // distant light falls outside the renderer's dynamic light budget.
    g.globalCompositeOperation='screen';
    for(const [x,z,r,c,a] of [[21,6,6,'#ff772d',.3],[35,8,5,'#a14ce6',.43],[39,14,7,'#04abe5',.57],
      [13,17,4,'#eb6820',.28],[28,17,5,'#1576ba',.42],[5,20,6,'#b73b98',.38],[35,22,4,'#ea4584',.29]])
      bloom(g,x,z,r,c,a);
    g.globalCompositeOperation='source-over';
    for(const f of town.furniture){
      const x=f.tx*2+1,z=f.ty*2+1;
      const r=f.kind==='stool'?.74:f.kind==='table'?1.35:1.85;
      bloom(g,x,z,r,'#0b0719',.85);
    }
    for(const npc of town.npcs)bloom(g,npc.x/24,npc.y/24,.98,'#080610',.83);
    boards=new THREE.MeshStandardMaterial({map:texture(g),roughness:.54,metalness:.16});
    boards.userData.shared=true;
  }
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),boards);
  plane.rotation.x=-Math.PI/2;
  plane.position.set(22,0,14);
  plane.receiveShadow=true;
  return plane;
}


function panel(g,w,h) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:texture(g),toneMapped:false}));
  return mesh;
}


// One cutout atlas for the blossom sprays. Their offset centres and petal
// sizes keep the silhouette broken up even when viewed from overhead.
export function blossomSprays(cards) {
  const g=canvas(256,256);
  let seed=457;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<34;i++){
    const a=2.4*i, r=Math.sqrt(1-i/34)*94;
    const size=12+rand()*16;
    g.save();
    g.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);
    g.rotate(a);
    const ink=['#ca3972','#f1639c','#ff96a7','#f991ac','#ffc0c6'][Math.floor(rand()*5)];
    for(let k=0;k<5;k++){
      g.rotate(tau/5);
      g.beginPath();
      g.moveTo(0,0);
      g.bezierCurveTo(-size*.81,-size*.5,-size*.48,-size*1.24,0,-size*.92);
      g.bezierCurveTo(size*.53,-size*1.19,size*.75,-size*.46,0,0);
      g.fillStyle=ink;
      g.fill();
      g.strokeStyle='#8e19553d';
      g.lineWidth=2;
      g.stroke();
    }
    ring(g,0,0,size*.31,'#c22c62',0);
    ring(g,1,0,size*.16,'#ffda9b',0);
    g.restore();
  }
  const pos=[],uv=[],color=[];
  for(const {x,y,z,angle,r,shade} of cards) {
    // Slightly different pitches and headings for each branch.
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.83+.35*Math.sin(angle),.7+.42*Math.cos(angle),angle,'YXZ'));
    for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      const offset=new THREE.Vector3((u-.5)*r,(v-.5)*r,0).applyQuaternion(q);
      pos.push(x+offset.x,y+offset.y,z+offset.z);
      uv.push(u,v);
      color.push(shade,shade*.93,shade*.96);
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [key,arr,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(arr,size));
  const mat=new THREE.MeshBasicMaterial({map:texture(g),vertexColors:true,alphaTest:.42,toneMapped:false,side:THREE.DoubleSide});
  return new THREE.Mesh(geo,mat);
}
export function barMarquee() {
  const g=canvas(1024,256);
  g.fillStyle='#190e25';g.fillRect(0,0,1024,256);
  bloom(g,500,127,460,'#b00e57',.49);
  function tube(points,col,w=5) {
    g.shadowColor=col;g.shadowBlur=15;
    trace(g,points,col,w*2);
    trace(g,points,'#ffe2cd',w*.48);
  }
  g.lineJoin=g.lineCap='round';
  for(const side of [-1,1]){
    g.save();g.translate(512,116);g.scale(side,1);
    for(let i=0;i<4;i++)tube([[312,i*23-43],[478-i*21,i*23-43],[448-i*21,i*23-25],[312,i*23-25]],'#ff9237',3);
    g.restore();
  }
  g.textAlign='center';g.textBaseline='middle';
  function lettering(text,font,y,col) {
    g.font=font;g.shadowColor=col;
    for(const blur of [46,23,10]){
      g.shadowBlur=blur;g.strokeStyle=col;g.lineWidth=6;
      g.strokeText(text,512,y,590);
    }
    g.fillStyle='#ffe4bf';g.fillText(text,512,y,590);
  }
  lettering("ANGIE’S",'italic 900 150px Georgia, serif',104,'#ff317a');
  lettering('P  U  B','bold 54px Arial, sans-serif',207,'#24decf');
  for(const i of [121,736])tube([[i,204],[i+167,204]],'#26dacb',3);
  return panel(g,8.45,2.08);
}

// Rain-slick glass, lit signs and several successive layers of the skyline.
export function cityPane(w,h,seed) {
  const g=canvas(1024,512);
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const sky=g.createLinearGradient(0,0,0,512);
  sky.addColorStop(0,'#191c44');sky.addColorStop(.64,'#73588d');sky.addColorStop(1,'#67bdcb');
  g.fillStyle=sky;g.fillRect(0,0,1024,512);
  const lights=['#7eeafa','#ffa05f','#d75aaf','#627bea','#c4a6fe'];
  for(let layer=0;layer<3;layer++){
    for(let x=-50;x<1024;){
      const a=34+rand()*49+layer*38,top=rand()*181+layer*92-24;
      const color=['#443766','#28284f','#141c36'][layer],light=lights[Math.floor(rand()*5)];
      g.fillStyle=color;
      g.fillRect(x,top,a,512);g.fillRect(x+a*.24,top-15,a*.41,17);g.fillRect(x+a*.4,top-60,3,65);
      g.fillStyle='#f37583';g.fillRect(x+a*.4,top-60,3,4);
      g.fillStyle='#0c14245e';g.fillRect(x,top,a*.26,512);
      for(let y=top+8;y<512;y+=11+layer*3){
        for(let j=x+4;j<x+a-7;j+=10+layer*3){
          g.globalAlpha=.14+rand()*.56;
          g.fillStyle=rand()>.83?'#98ccff':light;
          if(rand()<.58)g.fillRect(j,y,6+layer*2,4+layer);
        }
      }
      g.globalAlpha=1;
      if(rand()>.43&&layer>0){
        g.fillStyle='#161a31';g.fillRect(x+9,top+26,39,127);
        g.strokeStyle=light;g.lineWidth=3;g.strokeRect(x+9,top+26,39,127);
        g.fillStyle=light;g.font='bold 26px sans-serif';
        const name=rand()>.5?'ネオン':'タワー';
        for(let i=0;i<3;i++)g.fillText(name[i],x+15,top+63+33*i);
        bloom(g,x+27,top+80,110,light,.37);
      }
      x+=a+rand()*23;
    }
  }
  for(let i=0;i<620;i++){
    const x=rand()*1024,y=rand()*512;
    g.fillStyle=i%5?'#a0cce029':'#ebfbff77';
    g.fillRect(x,y,rand()*2,rand()**4*66+1.5);
  }
  bloom(g,790,337,254,'#20f5ff',.25);
  bloom(g,102,458,292,'#ff64a6',.34);
  return panel(g,w,h);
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

