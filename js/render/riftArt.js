// Painted in local tile coordinates. Albedo catches the moving lantern;
// the separate emission mask keeps only the powered marks alive in darkness.
import * as THREE from 'three';

function canvas(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c.getContext('2d');
}
function texture(g) {
  const t = new THREE.CanvasTexture(g.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function stroke(g, points, color, width = 2) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (const [x,y] of points) g.lineTo(x,y);
  g.stroke();
}
function panel(g,x,y,w,h,c,cut = 8) {
  const u=x+w,v=y+h;
  const pts=[[x,y+cut],[x+cut,y],[u-cut,y],[u,y+cut],[u,v-cut],[u-cut,v],[x+cut,v],[x,v-cut],[x,y+cut]];
  stroke(g,pts,'#040812',5);
  g.fillStyle=c;
  g.fill();
  stroke(g,pts.slice(0,4),'#cde8ff59',2);
  stroke(g,pts.slice(4,8),'#030712af',3);
}
function channel(e,points,color,width=2) {
  e.save();
  e.shadowColor=color;
  e.shadowBlur=10;
  stroke(e,points,color,width);
  e.restore();
}
function deck(g,e,rng,a,i) {
  const tint = [a.plate,a.mid,a.plate,a.edge][Math.floor(rng()*4)];
  panel(g,3,3,250,250,tint,13);
  panel(g,14,14,228,228,tint,19);
  stroke(g,[[25,110],[25,44],[44,25],[97,25]],'#a6cde32f',2);
  for(const x of [16,240])for(const y of [16,240]){
    g.fillStyle='#070c15';g.fillRect(x-3,y-3,6,6);
    g.fillStyle='#9cbed3';g.fillRect(x-3,y+3,6,1);
  }
  if(i===3||i===9||i===12){
    panel(g,34,69,188,118,'#081023');
    for(let x=47;x<216;x+=11) {
      g.fillStyle=a.mid;g.fillRect(x,77,5,102);
      g.fillStyle='#7593a5';g.fillRect(x,77,1,102);
    }
    for(const y of [53,198])channel(e,[[70,y],[121,y]],a.low,3);
  }else if(i%4===1){
    g.fillStyle='#151e2e';
    g.fillRect(35,178,93,17);
    for(let n=42;n<118;n+=13)stroke(g,[[n,193],[n+8,180]],a.warn,6);
    if(!['brood','uaec','echo'].includes(a.kind)){
      g.font='bold 20px monospace';g.fillStyle='#deeacc80';g.fillText('N/'+(13+i),150,194);
    }
    for(const y of [57,68,79])stroke(g,[[35,y],[102,y]],'#13182955',5);
  }else if(i%3===2){
    for(let j=0;j<2;j++)panel(g,26,32+98*j,204,91,a.mid,11);
    for(let j=0;j<3;j++)channel(e,[[185+j*10,196],[185+j*10,207]],a.low,3);
  }
  if(a.kind==='speakeasy' && i%4!==1){
    // Inlaid brass corners survive between the new server plates.
    for(const t of [g,e]){
      t.save();t.translate(128,128);
      for(let j=0;j<4;j++){
        t.rotate(Math.PI/2);
        stroke(t,[[-104,-52],[-104,-91],[-91,-104],[-52,-104]],t===g?'#efb268':'#874222',3);
        stroke(t,[[-96,-79],[-74,-79],[-74,-96]],t===g?'#efb268':'#874222');
      }
      t.restore();
    }
  }
  if(a.kind==='vault' && i%3===0){
    for(let j=0;j<94;j++){
      const r=rng()**2*65,w=3+rng()*9,y=rng()*253;
      stroke(g,[[r,y],[r+w,y-w*1.6],[r+w*.34,y-3]],'#beefff38',w*.46);
    }
  }
  if(a.kind==='uaec'){
    // Steel at the checkpoints is scarred around the recessed fasteners.
    for(const x of [23,212]){
      for(const y of [25,211]){
        panel(g,x,y,20,20,'#536070',3);
        g.fillStyle='#182130';g.fillRect(x+5,y+8,11,5);
      }
      if(i%4===0){
        g.fillStyle='#101929';g.fillRect(x,63,20,128);
        for(let y=69;y<187;y+=18)stroke(g,[[x+2,y],[x+18,y+8]],'#9e7637',7);
      }
    }
    for(let j=0;j<29;j++){
      const x=40+rng()*95,y=43+rng()*136;
      stroke(g,[[x,y],[x+31+rng()*44,y+rng()*27]],'#d6e5ff18',1+rng()*2);
    }
  }else if(a.kind==='echo'){
    // Horizontal sections of individual plates have slipped a few pixels.
    for(let j=0;j<8;j++){
      const x=11+rng()*179,y=9+rng()*224,w=5+rng()*49;
      g.fillStyle='#79dfff24';g.fillRect(x,y,w,2+rng()*6);
      g.fillStyle='#160d4380';g.fillRect(x+5,y+5,w,2);
      if(j===0){
        e.fillStyle=i%3?'#174469':'#522749';e.fillRect(x,y,w*.72,2);
      }
    }
  }else if(a.kind==='brood'){
    // Mineral growth invades the corners but leaves the center of a tile clear.
    g.save();
    g.translate(128,128);g.rotate(i*Math.PI/2);g.translate(-128,-128);
    for(let k=0;k<13;k++){
      const x=rng()*52,y=rng()*42,r=rng()*47;
      stroke(g,[[x,y],[x+r*.45,y+r*.71],[x+r,y+r]],'#14092470',4);
      stroke(g,[[x+1,y],[x+r*.45+1,y+r*.71],[x+r,y+r]],'#deb7ff3a',1.6);
    }
    g.restore();
  }
}

// The fissures cut across plate boundaries. Wrap the painted veins at
// both atlas edges to avoid broken joins as the map repeats.
function fractures(g,e,rng,a){
  function split(p,q,n,amp){
    if(!n)return [p];
    const m=p.map((v,i)=>(q[i]+v)/2+(rng()-.5)*amp);
    return [...split(p,m,n-1,amp*.56),...split(m,q,n-1,amp*.56)];
  }
  function vein(points,width){
    const path=points.slice(1).flatMap((q,j)=>split(points[j],q,4,width*7));
    path.push(points.at(-1));
    for(const u of [-1024,0,1024])for(const v of [-1024,0,1024]){
      const shifted=path.map(([x,y])=>[x+u,y+v]);
      if(shifted.every(([x,y])=>x< -25||x>1049||y< -25||y>1049))continue;
      stroke(g,shifted,'#250915',width*2.48);
      channel(e,shifted,'#9d170c',width*1.8);
      channel(e,shifted,a.line,width*.7);
      if(width>5)channel(e,shifted,'#ffbb67',width*.24);
    }
  }
  vein([[0,330],[227,252],[341,292],[501,199],[748,265],[821,392],[1024,330]],7);
  vein([[501,199],[551,97],[495,0]],4);
  vein([[341,292],[392,463],[321,636],[433,817],[495,1024]],9);
  vein([[321,636],[237,698],[138,671],[85,754]],3);
  vein([[433,817],[643,741],[778,785],[870,677],[821,471],[821,392]],4);
  for(const [x,y] of [[495,0],[227,252],[341,292],[821,392],[321,636],[433,817],[778,785]]){
    for(let i=0;i<4;i++)vein([[x,y],[x+rng()*238-119,y+rng()*275-138]],1.8);
  }
}
function wall(g,e,rng,a,i){
  panel(g,3,2,250,252,a.mid,11);
  panel(g,13,10,230,236,a.plate,9);
  panel(g,18,18,220,41,a.edge,4);
  panel(g,18,210,220,28,a.mid,5);
  if(i%4===1){
    panel(g,34,64,188,137,'#081018',8);
    for(let j=0;j<11;j++){
      g.fillStyle=a.mid;g.fillRect(44,72+j*11,168,7);
      g.fillStyle='#99bfd461';g.fillRect(44,72+j*11,168,1);
      e.fillStyle=j%4===0?a.line:a.low;
      e.fillRect(189,73+j*11,10,2);
    }
  }else{
    panel(g,30,68,91,134,a.mid,7);
    panel(g,131,68,95,134,a.mid,7);
    for(let j=0;j<7;j++)stroke(g,[[149,132+j*7],[209,132+j*7]],'#0d1321',4);
    g.fillStyle='#d1eaf88c';g.font='bold 30px monospace';g.fillText(('0'+(17+i)).slice(-2),52,117);
    g.font='11px monospace';g.fillText('NT // '+a.id,46,142);
    channel(e,[[154,85],[200,85]],i%3?a.low:a.line,3);
  }
  for(let j=0;j<4;j++)g.fillRect(26+j*7,30,3,12);
}
function cap(g,e,rng,a,i){
  panel(g,3,3,250,250,a.mid,12);
  for(let y=0;y<2;y++) {
    panel(g,10,10+y*119,236,113,a.plate,10);
    panel(g,39,39+y*119,178,55,a.mid,6);
    for(let x=58;x<207;x+=13)stroke(g,[[x,47+y*119],[x-7,83+y*119]],'#091322',6);
  }
  if(i%3===0)channel(e,[[17,29],[17,85]],a.low,3);
}
const cache = new Map();
export function surfaceKit(a,kind) {
  const key = a.kind+a.line+kind;
  if(cache.has(key))return cache.get(key);
  const g=canvas(1024),e=canvas(1024),rng=mulberry32(101+a.id.charCodeAt(0));
  g.fillStyle='#080e1b';g.fillRect(0,0,1024,1024);
  e.fillStyle='black';e.fillRect(0,0,1024,1024);
  for(let n=0;n<16;n++){
    g.save();e.save();
    for(const t of [g,e])t.translate(n%4*256,Math.floor(n/4)*256);
    ({deck,wall,cap})[kind](g,e,rng,a,n);
    for(let k=0;k<750;k++){
      g.fillStyle=rng()<.5?'#efffff0c':'#00000022';
      g.fillRect(rng()*256,rng()*256,1+rng()*2,1+rng()*2);
    }
    for(let k=0;k<30;k++){
      const x=rng()*220,y=rng()*255;
      stroke(g,[[x,y],[x+rng()*31,y-rng()*19]],'#baf5ff0e',1);
    }
    g.restore();e.restore();
  }
  if(a.kind==='core'&&kind==='deck')fractures(g,e,rng,a);
  const mat=new THREE.MeshStandardMaterial({map:texture(g),emissiveMap:texture(e),emissive:'#ffffff',
    vertexColors:true,roughness:kind==='deck'?.59:.75,metalness:.21,emissiveIntensity:kind==='deck'?.72:1});
  mat.userData.shared=true;
  // Hold at most the current and previous floor's three pairs of 1K maps.
  // Each new sector has a distinct palette, including the frozen nursery.
  if(cache.size===6){
    const [oldKey,old]=cache.entries().next().value;
    old.map.dispose();old.emissiveMap.dispose();old.dispose();
    cache.delete(oldKey);
  }
  cache.set(key,mat);
  return mat;
}

// Narrow phosphor columns at varying speeds. One atlas and one draw call
// across the whole floor, including the underside of severed walkways.
let font;
function glyphs(){
  if(font)return font;
  const g=canvas(512),rng=mulberry32(73),alphabet='01アカサナヌネユロリムトミスラキケニフワヤモヲヨシクハテチメホツ0123456789ABCDEF<>+/-';
  g.font='bold 14px Consolas, monospace';g.textAlign='center';g.fillStyle='white';
  for(let i=0;i<32;i++)for(let j=0;j<32;j++)
    if(rng()>.11)g.fillText(alphabet[Math.floor(rng()*alphabet.length)],i*16+8,j*16+13);
  font=texture(g);
  return font;
}
export function codeMaterial(color){
  return new THREE.ShaderMaterial({
    uniforms:{ clock:{value:0}, atlas:{value:glyphs()}, ink:{value:new THREE.Color(color)} },
    vertexShader:`
      attribute vec3 color;
      varying vec3 style;
      varying vec2 v;
      void main(){
        v=uv; style=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D atlas;
      uniform vec3 ink;
      varying vec3 style;
      varying vec2 v;
      void main(){
        float x=floor(v.x)+style.x;
        float speed=.55+.5*fract(x*.671);
        float y=v.y*style.y;
        float f=fract(y*.071+clock*speed*.48+x*.6712);
        float glyph=texture2D(atlas,vec2(v.x+style.x,y+floor(clock*speed)*2.)/32.).a;
        float a=glyph*(.14+pow(1.-f,2.)*.9);
        a*=smoothstep(0.,.08,v.y)*smoothstep(0.,.06,1.-v.y)*style.z;
        gl_FragColor=vec4(mix(ink,vec3(1.),pow(1.-f,20.)*.75),a);
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  });
}

// Small packets break away from the deck. The shader advances every packet
// in a single draw, even when the player can see more than one room.
export function dataDrift(floor,a,rng,clock){
  const p=[];
  for(const room of floor.rooms){
    for(let i=0;i<room.w*room.h*.87;i++)
      p.push((room.cx+(rng()-.5)*room.w+.5)*2,rng(),(room.cy+(rng()-.5)*room.h+.5)*2);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  const mat=new THREE.ShaderMaterial({
    uniforms:{clock,ink:{value:new THREE.Color(a.line)},dir:{value:a.kind==='vault'?-1:1}},
    vertexShader:`
      uniform float clock;
      uniform float dir;
      varying float alpha;
      void main(){
        float seed = position.y;
        float f = fract(seed*27. + clock*dir*(.14+.25*seed));
        vec3 p = vec3(position.x+.12*sin(seed*32.+clock),f*3.,position.z);
        p.x += step(.87,f)*.13;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((12.+45.*seed)/max(2.,-eye.z),1.,5.);
        alpha=sin(f*3.14159)*(.15+.45*seed);
      }`,
    fragmentShader:`
      uniform vec3 ink;
      varying float alpha;
      void main(){
        gl_FragColor=vec4(ink,alpha);
        #include <colorspace_fragment>
      }`,
    depthWrite:false,transparent:true,blending:THREE.AdditiveBlending
  });
  return new THREE.Points(geom,mat);
}
