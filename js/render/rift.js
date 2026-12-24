// The Rift is a slab of suspended hardware. All dressing is anchored to
// the gameplay grid, with the near walls cut down for the isometric camera.
import * as THREE from 'three';
import { surfaceKit, codeMaterial, dataDrift } from './riftArt.js';
import { dressSector } from './sector.js';

const styles = {
  uaec: {id:'UA',plate:'#636e81',mid:'#434b62',edge:'#78899a',line:'#ff9c35',low:'#9a4427',warn:'#ffcc51',
    bg:'#090f1e',sky:'#b4daff',lamp:'#ff6537',key:'#fff3dc'},
  brood: {id:'B3',plate:'#5d537a',mid:'#473d61',edge:'#75658b',line:'#cb8cff',low:'#694697',warn:'#ffd058',
    bg:'#10051e',sky:'#acafff',lamp:'#b055ff',key:'#fff3d9'},
  echo: {id:'E7',plate:'#426482',mid:'#334762',edge:'#557591',line:'#60ecff',low:'#22789b',warn:'#ff64bb',
    bg:'#030825',sky:'#adbaff',lamp:'#18c4ff',key:'#e6ffff'},
  alley: {id:'A7',plate:'#536383',mid:'#3e4a67',edge:'#667794',line:'#30ff9b',low:'#18877a',warn:'#ffae58',
    bg:'#070922',sky:'#94b2ff',lamp:'#42ffb0',key:'#ffead6'},
  speakeasy: {id:'S9',plate:'#67496b',mid:'#493656',edge:'#84596b',line:'#ff42bb',low:'#963073',warn:'#ffba53',
    bg:'#130821',sky:'#c6a5ff',lamp:'#ff379d',key:'#ffe3c0'},
  vault: {id:'V0',plate:'#547592',mid:'#415268',edge:'#7791a8',line:'#76edff',low:'#257597',warn:'#ffc35b',
    bg:'#04122a',sky:'#aed7ff',lamp:'#39baff',key:'#e6f3ff'},
  core: {id:'C4',plate:'#684351',mid:'#4a354b',edge:'#745568',line:'#ff5929',low:'#b92918',warn:'#ffbc36',
    bg:'#18051a',sky:'#cca0ce',lamp:'#ff451c',key:'#ffe0b9'}
};
const dirs=[[1,0,'px'],[0,1,'pz'],[-1,0,'nx'],[0,-1,'nz']];
const high=2.92, low=.68, pi=Math.PI;
const dark='#131a2e', steel='#596684', rim='#91a4b5';

// Batch repeated parts by shape and room-sized chunk, so distant rooms
// don't need to send their details through the shadow and color passes.
function hardware(level) {
  const bins=new Map(), temp=new THREE.Object3D();
  const shapes={box:new THREE.BoxGeometry(), hub:new THREE.CylinderGeometry(.5,.5,1,8),
    tooth:new THREE.ConeGeometry(.5,1,5),gem:new THREE.IcosahedronGeometry(.5)};
  const metal=new THREE.MeshStandardMaterial({roughness:.57,metalness:.23});
  const lamp=new THREE.MeshBasicMaterial({toneMapped:false});
  // Assign a different value to each facet, including the self-lit ones.
  const facets=new THREE.MeshBasicMaterial({toneMapped:false,vertexColors:true});
  const normals=shapes.gem.attributes.normal, colors=[];
  for(let i=0;i<normals.count;i++){
    const k=.57+.28*normals.getY(i)-.19*normals.getX(i)+.12*normals.getZ(i);
    colors.push(k,k,k);
  }
  shapes.gem.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  function place(type,x,y,z,w,h,d,c,yaw=0,lit=false,lean=0,bank=0) {
    const key=[type,lit,Math.floor(x/22),Math.floor(z/22)].join('/');
    if(!bins.has(key))bins.set(key,{g:shapes[type],mat:lit?(type==='gem'?facets:lamp):metal,parts:[]});
    temp.position.set(x,y,z);
    temp.rotation.set(lean,yaw,bank,'YXZ');
    temp.scale.set(w,h,d);
    temp.updateMatrix();
    bins.get(key).parts.push([temp.matrix.clone(),new THREE.Color(c)]);
  }
  function finish(){
    for(const {g,mat,parts} of bins.values()){
      const b=new THREE.InstancedMesh(g,mat,parts.length);
      parts.forEach(([m,c],i)=>{b.setMatrixAt(i,m);b.setColorAt(i,c);});
      b.receiveShadow=mat===metal;
      level.group.add(b);
    }
    bins.clear();
  }
  return {place,finish};
}

export function furnishRift(floor,Level,Quads) {
  const sector=floor.isBreach?'uaec':floor.story?.mode;
  const kind=styles[sector]?sector:floor.biome.id in styles?floor.biome.id:'alley';
  const a={kind,...styles[kind]};
  if(kind==='brood' && floor.depth===14) Object.assign(a,{lamp:'#5bcaff',sky:'#90cfff',line:'#9fffee'});
  if(kind==='uaec' && floor.story?.layout==='gallery') Object.assign(a,{lamp:'#ff3837',sky:'#90b8ff'});
  if(floor.isBreach) Object.assign(a,{line:'#ff503b',lamp:'#ff4a3a'});
  const rng=mulberry32(floor.seed>>>0);
  const level=new Level({
    bg:a.bg,hemi:[a.sky,'#383550'],hemiPower:.37,sun:'#bdccff',sunPower:.43,
    player:a.key,playerPower:15,playerRange:9,torchPower:13,torchRange:7.8,
    fog:[a.bg,24,42],rift:true
  });
  const deck=new Quads(),wall=new Quads(),cap=new Quads(),rain=new Quads();
  const {place,finish}=hardware(level);
  const box=(...args)=>place('box',...args);
  const hub=(...args)=>place('hub',...args);
  const open=(x,y)=>!!floor.tiles[y]?.[x];
  const height=(x,y)=>{
    if(open(x,y))return 0;
    if(open(x-1,y)||open(x,y-1)||open(x-1,y-1))return low;
    return open(x+1,y)||open(x,y+1)||open(x+1,y+1)||open(x+1,y-1)||open(x-1,y+1)?high:0;
  };
  const shade=(x,y)=>1-.16*[open(x-1,y),open(x,y-1),open(x-1,y-1),open(x,y)].filter(b=>!b).length;
  function code(x,z,dx,dz,bottom,top,width,strength=1){
    const u=dz*width/2,v=-dx*width/2,n=Math.max(1,Math.round(width*7));
    rain.quad([[x-u,bottom,z-v],[x+u,bottom,z+v],[x+u,top,z+v],[x-u,top,z-v]],
      [[0,0],[n,0],[n,1],[0,1]],[1,1,1,1]);
    const seed=Math.floor(rng()*500);
    for(let i=rain.col.length-12;i<rain.col.length;i+=3){
      rain.col[i]=seed;rain.col[i+1]=(top-bottom)*6;rain.col[i+2]=strength;
    }
  }
  // A local coordinate system facing into the room. u follows the wall,
  // v extends away from the exposed face and onto the deck.
  function facing(x,z,dx,dz){
    const yaw=Math.atan2(dx,dz);
    const point=(u,v)=>[x+u*dz+v*dx,z-u*dx+v*dz];
    function part(u,y,v,w,h,d,c,lit=false,turn=0,lean=0,bank=0){
      const [px,pz]=point(u,v);
      box(px,y,pz,w,h,d,c,yaw+turn,lit,lean,bank);
    }
    function trace(path,color,w){
      for(let j=1;j<path.length;j++){
        const [u,v]=path[j-1],[p,q]=path[j];
        part((u+p)/2,.013,(v+q)/2,w,.015,Math.hypot(p-u,q-v)+.01,color,true,Math.atan2(p-u,q-v));
      }
    }
    return {point,part,trace};
  }
  const decor=dressSector({level,floor,a,high,height,open,place,box,hub,facing,code});
  function consoleBay(x,z,dx,dz,long){
    const {part,point,trace}=facing(x,z,dx,dz);
    part(0,1.43,.09,1.83,2.55,.24,dark);
    part(0,1.51,.225,1.36,1.94,.06,'#060b18');
    code(...point(0,.268),dx,dz,.46,2.51,1.3,1.32);
    if(kind==='core'){
      // Overflow the terminal with a broken stream of molten data.
      for(let i=-3;i<=3;i++){
        const width=.06+rng()*.06;
        part(i*.093,1.29,.397,width,2.51,.08,i%2?a.line:a.low,true);
        part(i*.093,.215,.47,width,.56,.066,i%3?a.line:a.warn,true,0,-.67);
      }
    }
    for(const s of [-1,1]){
      part(.8*s,1.4,.22,.13,2.6,.21,a.edge);
      part(.8*s,1.65,.34,.035,1.73,.03,a.line,true);
      part(.77*s,.35,.31,.26,.6,.45,steel);
      part(.48*s,2.58,.27,.33,.055,.05,a.warn,true);
    }
    part(0,.34,.32,1.25,.23,.24,steel,false,0,-.32);
    part(0,.445,.43,1.09,.04,.14,a.line,true,0,-.32);
    // Data streams continue across the seam as an etched bus.
    const length=long?3.31:1.65, s=rng()<.5?-1:1;
    for(let i=-1;i<=1;i++){
      const u=i*.12;
      trace([[u,.31],[u,.68+u],[u+.46*s,1.14+u],[u+.46*s,length-i*.22]],
        i?a.low:a.line,i?.024:.043);
      if(long&&i===s)trace([[u+.46*s,2.38],[u,2.84],[u,3.42]],a.low,.025);
      const [tx,tz]=point(u+.46*s,length-i*.22);
      hub(tx,.022,tz,.13,.02,.13,i?a.low:a.line,0,true);
    }
    const [px,pz]=point(0,.97);
    level.addLight(px,1.53,pz,a.lamp,1.03);
    level.glow(px-dx*.55,.88,pz-dz*.55,a.lamp,3.45,.38,.035);
  }

  function bulkhead(x,z,dx,dz,h,exposed,terminal,long){
    const {part,point}=facing(x,z,dx,dz);
    part(0,h,-.04,2.02,.14,.18,steel);
    part(0,h-.095,.033,1.96,.04,.026,exposed?a.low:a.line,true);
    if(!exposed&&rng()<.63){
      part(-.76,h+.036,-.25,.39,.175,.66,a.mid);
      part(-.76,h+.131,-.23,.23,.034,.32,dark);
      part(-.76,h+.15,-.17,.108,.012,.059,a.low,true);
    }
    if(exposed){
      part(-.82,-2.97,.065,.22,6.1,.31,dark);
      code(...point(.08,.17),dx,dz,-6.9-rng()*3,h-.07,1.42,1.1);
      if(rng()<.57){
        const [xx,zz]=point(rng()-.5,.8+rng()*1.3);
        code(xx,zz,dx,dz,-8,rng()*2-1,.14+rng()*.5,1.3);
        if(rng()<.23&&!open(Math.floor(xx/2),Math.floor(zz/2))){
          const yaw=rng()*pi,y=-1-rng()*2;
          hub(xx,y,zz,1.32,.39,1.32,steel,yaw,false,1.19);
          hub(xx,y+.085,zz,.92,.65,.92,dark,yaw,false,1.19);
          for(let i=0;i<8;i++){
            const t=i*pi/4;
            const u=Math.cos(t)*.69,v=Math.sin(t)*.69;
            box(xx+Math.cos(yaw)*u,y+v,zz-Math.sin(yaw)*u,.35,.28,.31,a.edge,yaw,false,0,t);
          }
        }
        for(let i=0;i<5;i++){
          const s=.08+rng()**2*.58;
          box(xx+rng()-.5,-rng()*4.8-.37,zz+rng()-.5,s,s*(.5+rng()),s,
            i===0?a.low:a.edge,rng(),i===0,rng()*.78);
        }
      }
      return;
    }
    part(0,.13,.048,2,.22,.13,dark);
    part(0,.22,.12,1.96,.033,.033,a.low,true);
    if(h===low)return;
    if(decor.wall(x,z,dx,dz))return;
    if(terminal){consoleBay(x,z,dx,dz,long);return;}
    part(-.85,1.48,.095,.18,2.66,.2,a.mid);
    part(-.85,1.59,.198,.042,1.42,.025,a.low,true);
    if(kind==='vault'){
      if(rng()<.46){
        // Layered octagonal pressure locks sit flush against the back wall.
        for(const [v,size,dep,c,lit] of [[.08,1.7,.24,steel],[.21,1.54,.12,dark],[.29,1.39,.07,a.low,true],
              [.36,1.31,.18,a.edge],[.46,.74,.1,steel],[.54,.55,.12,dark],[.61,.27,.04,a.line,true]]){
          const [xx,zz]=point(.05,v);
          hub(xx,1.46,zz,size,dep,size,c,Math.atan2(dx,dz),lit,pi/2);
        }
        for(const s of [-1,1])part(.55*s+.05,1.46,.47,.12,.36,.08,rim);
      }
      for(let i=0;i<5;i++){
        const [px,pz]=point(rng()*1.7-.85,.2),len=.28+rng()*.93;
        place('tooth',px,h-len/2,pz,.18,len,.18,i%2?rim:a.edge,0,false,pi+rng()*.26);
      }
    }else if(kind==='speakeasy'){
      for(let i=0;i<4;i++)part(.1,2.3+i*.12,.085,1.55,.048,.095,i===1?a.warn:'#a44971',i===1);
      for(const s of [-1,1])part(.54*s,.8,.06,.16,1.1,.18,'#b38758');
      for(let i=0;i<5;i++){
        part(.1,1.94-i*.09,.102,1.32-i*.23,.025,.06,a.line,true);
      }
    }else if(kind==='core'){
      for(let i=0;i<3;i++)part(-.3+i*.39,1.5,.08,.15,2.53,.19,i===1?a.low:dark,i===1,0,.05);
    }else{
      code(...point(.38,.09),dx,dz,.21,2.83,.64,.92);
    }
  }

  function conduit(x,z) {
    // Walkable grating over a cable trench. Keep the surrounding frame at
    // deck height so the player can immediately distinguish this from stairs.
    box(x,-.38,z,2,.12,2,dark);
    for(let i=-2;i<=2;i++){
      box(x+i*.345,-.235,z,.15,.12,2,i===0?a.low:steel,0,i===0);
      for(const s of [-1,1])box(x+i*.345,-.219,z+s*.65,.21,.16,.08,a.mid);
    }
    for(const s of [-1,1]){
      box(x+s*.904,-.08,z,.198,.16,2,a.edge);
      box(x,-.08,z+s*.899,1.68,.16,.205,a.edge);
      box(x+s*.872,.004,z,.026,.01,.79,a.low,0,true);
    }
    for(let i=-4;i<=4;i++)box(x,-.055,z+i*.183,1.65,.111,.076,steel);
  }
  const terminals=[];
  for(let y=0;y<floor.rows;y++)for(let x=0;x<floor.cols;x++){
    const X=x*2,Z=y*2,h=height(x,y);
    if(open(x,y)){
      if(floor.tiles[y][x]===1&&kind!=='core'&&rng()<.055)conduit(X+1,Z+1);
      else if(floor.tiles[y][x]!==2)deck.top(X,Z,X+2,Z+2,0,[shade(x,y+1),shade(x+1,y+1),shade(x+1,y),shade(x,y)]);
      continue;
    }
    if(!h)continue;
    cap.top(X,Z,X+2,Z+2,h);
    for(const [dx,dz,dir] of dirs){
      const nx=x+dx,ny=y+dz,other=height(nx,ny);
      if(other>=h)continue;
      const exposed=!other&&!open(nx,ny);
      wall.side(dir,X,Z,X+2,Z+2,exposed?-7:other,h,8);
      if(other)continue;
      const terminal=!exposed&&h===high&&terminals.every(([u,v])=>Math.abs(x-u)+Math.abs(y-v)>2)&&rng()<.63;
      if(terminal)terminals.push([x,y]);
      bulkhead(X+1+dx,Z+1+dz,dx,dz,h,exposed,terminal,floor.tiles[ny+dz]?.[nx+dx]===1);
    }
  }

  for(const p of floor.props||[]){
    const x=p.tx*2+1,z=p.ty*2+1;
    if(decor.prop(p,x,z))continue;
    const h=p.kind==='pillar'?2.22:p.kind==='crate'?1.06:1.54;
    hub(x,.14,z,1.95,.28,1.95,steel,pi/8);
    hub(x,.29,z,1.64,.04,1.64,a.low,pi/8,true);
    if(kind==='core'){
      for(let i=-2;i<=2;i++){
        const size=h*(1-.19*Math.abs(i));
        for(const k of [0,1])place('tooth',x+i*.27,size*.48+.23,z+i%2*.35+k*.065,
          k?.18:.78,size+(k?.13:0),k?.22:.88,k?a.line:'#543248',.6,!!k,.14,-i*.22);
      }
    }else if(kind==='vault'){
      hub(x,h/2+.22,z,1.28,h,1.28,'#5085ab');
      for(let i=0;i<8;i++){
        const t=i*pi/4;
        box(x+.66*Math.sin(t),h/2+.22,z+.66*Math.cos(t),.116,h,.14,i%2?steel:a.line,t,!(i%2));
      }
      for(const y of [.43,h+.18])hub(x,y,z,1.65,.27,1.65,rim,pi/8);
      hub(x,h+.34,z,1.1,.09,1.1,dark,pi/8);
      hub(x,h+.39,z,.61,.05,.61,a.line,pi/8,true);
    }else{
      box(x,h/2+.27,z,1.37,h,1.36,dark);
      box(x,h+.29,z,1.49,.15,1.48,kind==='alley'?steel:'#c9915d');
      box(x,h+.39,z,1.04,.06,1.04,a.mid);
      for(const [dx,dz] of dirs.slice(0,2)){
        const {part}=facing(x,z,dx,dz);
        for(let y=.4;y<h+.17;y+=.22){
          part(0,y,.691,1.21,.134,.045,a.mid);
          part(.37,y,.725,.23,.04,.024,rng()<.2?a.warn:a.line,true);
        }
      }
      if(kind==='speakeasy'){
        for(let i=0;i<3;i++) hub(x,h+.48+i*.115,z,1.09,.048,1.09,i===1?a.warn:a.line,pi/8,true);
      }
    }
    level.addLight(x,h+.84,z,a.lamp,.63);
  }

  const sx=floor.stairs.x/24,sz=floor.stairs.y/24;
  if (floor.isBreach) {
    for (const s of [-1,1]) {
      const x=sx+6+s*4.8,z=sz-12.62;
      box(x,1.83,z,2.72,3.68,.32,dark);
      for (let i=0;i<3;i++) for(const side of [-1,1])
        box(x+side*.48,1.2+i*.69,z+.19,1.14,.26,.04,i===2?a.warn:a.line,0,true,0,side*-.49);
      level.addLight(x,2.5,z+1,a.line,1.25);
    }
    level.breach=level.portal(sx,2.15,sz,.62,1.35,'#ffb33f','#ff3434');
  }
  box(sx,-.53,sz,2,.05,2,dark);
  for(let i=0;i<6;i++){
    box(sx,-.49+i*.08,sz-.83+i/3,1.8,.16,.34,steel);
    box(sx,-.405+i*.08,sz-.92+i/3,1.47,.026,.044,'#ffb850',0,true);
  }
  for(const s of [-1,1]){
    box(sx+s*.94,.03,sz,.18,.34,2,dark);
    box(sx+s*.94,.21,sz,.075,.02,1.8,'#ffb850',0,true);
  }
  function ring(x,y,z,r,c,group=level.group,arc=pi*2){
    const m=new THREE.Mesh(new THREE.TorusGeometry(r,.025,6,48,arc),new THREE.MeshBasicMaterial({color:c,toneMapped:false}));
    m.position.set(x,y,z);m.rotation.x=pi/2;
    group.add(m);return m;
  }
  const down=new THREE.Group(),seal=new THREE.Group();
  for(const g of [down,seal]){level.group.add(g);g.position.set(sx,0,sz);}
  for(let i=0;i<3;i++){
    const m=ring(0,.32+i*.45,0,1.38-i*.18,'#ff3528',seal,pi*1.75);
    m.rotation.z=i*2;
    for(const s of [-1,1]){
      const v=new THREE.Mesh(new THREE.BoxGeometry(.48,.1,.09),new THREE.MeshBasicMaterial({color:'#ffcf69',toneMapped:false}));
      v.position.set(s*.176,.85+i*.35,-s*.105);
      v.rotation.order='YXZ';v.rotation.y=.54;v.rotateZ(s*.62);down.add(v);
    }
  }
  level.seal=seal;
  seal.visible=false;
  level.animators.push(t=>{
    if(level.breach) level.breach.disc.visible=level.breach.glow.visible=seal.visible;
    seal.rotation.y=t*1.7;down.visible=!seal.visible;down.position.y=.12*Math.sin(t*3);
  });
  level.addLight(sx,1.4,sz,'#ff9738',1.3);
  level.glow(sx,.24,sz,'#ff9738',3.5,.42);
  if(floor.shrine){
    const x=floor.shrine.x/24,z=floor.shrine.y/24;
    hub(x,.18,z,1.7,.36,1.7,steel);
    ring(x,.37,z,.64,'#67faff');
    for(const s of [-1,1]){
      box(x+s*.57,1,z-s*.34,.18,1.51,.3,rim,.54);
      box(x+s*.57,1.81,z-s*.34,.2,.12,.33,'#6dffff',.54,true);
    }
    level.portal(x,1.35,z,.54,.62,'#a6fff9','#3c69ff');
    level.addLight(x,2.2,z,'#56bdff',1.25);
  }
  const ox=floor.spawn.x/24,oz=floor.spawn.y/24;
  const dial=ring(ox,.03,oz,1.32,a.line,level.group,pi*1.7);
  ring(ox,.025,oz,.98,a.low);
  level.animators.push(t=>dial.rotation.z=t*.5);
  for(let i=0;i<24;i++){
    const t=pi*i/12;
    box(ox+1.15*Math.sin(t),.025,oz+1.15*Math.cos(t),.056,.024,i%3?.089:.19,i%3?a.low:a.line,t,true);
  }

  const text=codeMaterial(a.line);
  decor.finish();
  level.group.add(dataDrift(floor,a,rng,text.uniforms.clock));
  level.animators.push(t=>text.uniforms.clock.value=t);
  level.group.add(deck.mesh(surfaceKit(a,'deck'),false),wall.mesh(surfaceKit(a,'wall')),
    cap.mesh(surfaceKit(a,'cap'),false),rain.mesh(text,false));
  finish();
  return level;
}
