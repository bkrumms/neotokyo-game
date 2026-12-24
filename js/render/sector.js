// Dress the two tall walls that face the camera. All larger objects occupy
// tiles already marked solid by procgen. Keep the floor clear for cast tells.
import * as THREE from 'three';
import { sectorDisplays } from './sectorDisplays.js';

const pi=Math.PI, black='#101525', steel='#586279', silver='#95a6bb';
const gold='#ffbe3a', oxide='#aa4f18', red='#ff302a', ice='#73f8ff';

export function dressSector({level,floor,a,high,height,open,place,box,hub,facing,code}){
  const {story={},depth}=floor;
  const brood=a.kind==='brood', echo=a.kind==='echo', uaec=a.kind==='uaec';
  const gallery=story.layout==='gallery', listening=uaec&&story.layout==='array';
  const rng=mulberry32(floor.seed^0x1da8ee), displays=sectorDisplays(level);
  const slots=new Map();
  // Select bays on intact wall segments, even in a mirrored or cut-away room.
  // Earliest sightings are single scout cameras. The force takes over more
  // walls as it advances, eventually mounting heavy optics and blast doors.
  for(const room of floor.rooms){
    const special=brood||echo||uaec;
    if(!special && (depth<2 || room.id!==1 && rng()>(story.advance||0)*.95))continue;
    let side=0;
    for(const dx of [room.id%2,1-room.id%2]){
      const dz=1-dx, candidates=[];
      for(let i=0;i<(dx?room.h:room.w);i++){
        const x=room.x-dx+i*dz, y=room.y-dz+i*dx;
        if(height(x,y)!==high||!open(x+dx,y+dz)||floor.tiles[y+dz][x+dx]===4)continue;
        const offset=i-((dx?room.h:room.w)>>1);
        // Leave the paired command chevrons and their lighting clear.
        if(floor.isBreach && room.kind==='boss' && dz && Math.abs(offset)<5 && offset!==0)continue;
        candidates.push({x:x*2+1+dx,z:y*2+1+dz,offset,score:Math.abs(offset-1)});
      }
      candidates.sort((p,q)=>p.score-q.score);
      if(!candidates.length)continue;
      const chosen=[];
      for(const {x,z,offset} of candidates){
        if(chosen.some(o=>Math.abs(o-offset)<3))continue;
        const secondary=chosen.length>0, wallSide=side%2;
        let art;
        if(brood)art='eggs';
        else if(echo||listening)art=Boolean(wallSide)!==secondary?'dish':'identity';
        else if(uaec) art=secondary?'rack':wallSide?'flag':gallery?'scope':'gate';
        else if(depth<11)art='scout';
        else if(depth<16)art='flag';
        else art=wallSide?'flag':depth>=21?'scope':'gate';
        slots.set(x+','+z,{art,index:room.id,secondary});
        chosen.push(offset);
        if(!special||chosen.length===2)break;
      }
      side++;
      if(!special && (depth<16||rng()>(story.advance||0)))break;
    }
  }

  const wires=[], heads=[];
  function strand(point,from,to,color){
    const c=new THREE.Color(color);
    for(const [u,y,v] of [from,to]){
      const [x,z]=point(u,v);
      wires.push(x,y,z,c.r,c.g,c.b);
    }
  }

  function wall(x,z,dx,dz){
    const bay=slots.get(x+','+z);
    const frame={...facing(x,z,dx,dz),yaw:Math.atan2(dx,dz),dx,dz};
    if(!bay){
      if(!brood&&!echo&&!uaec)return false;
      const {part,point}=frame;
      part(-.89,1.48,.085,.17,2.71,.17,black);
      if(rng()<.68)code(...point(.49,.09),dx,dz,.22,2.79,.68,.74);
      if(uaec){
        for(const y of [.45,2.55])part(0,y,.1,2,.13,.14,steel);
        if(rng()<.32)part(.06,2.6,.18,1.23,.045,.05,gold,true);
      }else if(brood&&rng()<.31) web(frame,.17,1.75,.21,1.22);
      return true;
    }
    const {art,index,secondary}=bay;
    if(art==='eggs')hatchery(frame,secondary);
    else if(art==='identity'||art==='dish')relay(frame,art==='identity',index);
    else checkpoint(frame,art,secondary);
    return true;
  }

  function prop(p,x,z){
    if(p.kind==='barricade'){ barricade(x,z);return true; }
    if(brood){hatchery({...facing(x,z,Math.SQRT1_2,Math.SQRT1_2),yaw:pi/4},true,true);return true;}
    if(!uaec&&!echo)return false;
    hub(x,.105,z,1.96,.21,1.96,black,pi/8);
    if(echo){
      hub(x,.245,z,1.52,.08,1.52,steel,pi/8);
      for(let i=0;i<3;i++){
        const y=.41+i*.28;
        hub(x,y,z,1.31-.11*i,.205,1.31-.11*i,black,pi/8);
        hub(x,y+.064,z,1.36-.11*i,.03,1.36-.11*i,i===1?a.warn:ice,pi/8,true);
      }
      place('gem',x,1.6,z,.77,1.18,.75,'#43bedc',pi/5);
      level.glow(x,1.45,z,ice,2,.29);
      level.addLight(x,1.8,z,a.lamp,.57);
    }else{
      for(const y of [.58,1.33]){
        box(x,y,z,1.48,.67,1.42,y<1?steel:'#31394b');
        box(x,y+.33,z,1.57,.09,1.51,black);
        for(const s of [-1,1]){
          box(x+s*.47,y,z,.14,.77,1.54,'#ba822c');
          box(x+s*.47,y+.16,z+.8,.19,.19,.09,silver);
          box(x+.762,y,z+s*.47,.09,.36,.128,black);
        }
        box(x,y+.05,z+.73,.46,.14,.05,black);
        box(x,y+.05,z+.767,.28,.047,.024,red,true);
      }
    }
    return true;
  }

  // Silver strands sag between spokes instead of forming a flat decal.
  function web({point},cx,cy,v,r){
    const knots=[];
    for(let i=0;i<10;i++){
      const t=(i+rng()*.25)*pi/5, len=r*(.82+rng()*.3);
      knots.push([len*Math.sin(t),len*Math.cos(t),.09+rng()*.27]);
    }
    function at(i,k){
      const [u,y,d]=knots[i%10];
      return [cx+k*u,cy+k*y,v+(1-k)*d];
    }
    for(let i=0;i<10;i++){
      strand(point,[cx,cy,v+.24],at(i,1),'#e8d9ff');
      for(let k=.23;k<.96;k+=.195){
        if(rng()<.1)continue;
        const p=at(i,k),q=at(i+1,k),m=[cx+.42*(p[0]+q[0]-cx*2),.5*(p[1]+q[1])-.05,v+.11];
        strand(point,p,m,'#a49ac8');
        strand(point,m,q,'#d1c4f7');
      }
    }
  }

  function hatchery(frame,small,prop=false){
    const {point,part,yaw}=frame;
    const cold=depth===14, young=depth===3;
    const core=cold?'#73faff':young?'#9effb5':'#ffcd51', shell=cold?'#5ca7da':young?'#419581':'#c67732';
    const [x,z]=point(0,prop?0:.39);
    if(!prop){
      part(0,1.4,.06,1.66,2.6,.19,black);
      for(const s of [-1,1]){
        part(.79*s,1.49,.19,.13,2.78,.16,steel,false,0,0,.074*s);
        for(let j=0;j<4;j++)part(s*.58,1.45+j*.35,.21,.43,.095,.13,'#68658e',false,0,0,-.21*s);
      }
      web(frame,.1,1.52,.36,1.58);
      if(!small)web(frame,-.79,2.07,.42,.91);
      // Torn fibre bundles pulled out of the rack and knotted in the silk.
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const u=s*(.56+i*.12);
        strand(point,[u,2.7,.29],[u+s*.25,2,.52],'#919ccb');
        strand(point,[u+s*.25,2,.52],[u-s*.36,.71,.67],'#768aa7');
      }
    }
    hub(x,.16,z,1.57,.32,1.47,black,pi/8);
    for(let i=-2;i<=2;i++){
      const [xx,zz]=point(.27*i,(prop?0:.39)+.18*Math.cos(i*3));
      const size=(1.05+rng()*.78)*(prop?.71:1);
      place('tooth',xx,.26+size*.41,zz,.62,size,.68,cold?'#6982b6':'#643775',yaw,false,-.16,-i*.31);
      place('tooth',xx,.26+size*.46,zz,.12,size,.13,a.line,yaw,true,-.16,-i*.31);
    }
    function egg(u,y,v,size){
      const [px,pz]=point(u,v);
      place('gem',px,y,pz,size,size*1.31,size,shell,yaw,false,.03,.15*u);
      const [xx,zz]=point(u,v+size*.16);
      place('gem',xx,y+.066,zz,size*.94,size*1.16,size*.84,core,yaw,true,.07,.19*u);
      if(size<.52)return;
      // A dark curled embryo shows through the lit mineral window.
      const [ex,ez]=point(u,v+size*.51);
      place('gem',ex,y+.04,ez,size*.39,size*.55,size*.18,black,yaw,false,0,.4);
      for(const s of [-1,1])for(let j=0;j<3;j++){
        part(u+size*s*.22,y+size*(j-1)*.14,v+size*.55,size*.21,.037,.047,black,false,0,0,(j-1)*.62*s);
      }
      for(const s of [-1,1])part(u+s*.042,y+.085,v+size*.63,.039,.039,.03,core,true);
    }
    const layer=prop?.11:.56;
    if(cold?small:!small)egg(0,prop?.89:1.43,layer,young?.73:.99);
    for(const s of [-1,1])egg(s*(.41+rng()*.14),.67+rng()*.41,layer+.12,.37+rng()*.14);
    if(!prop){
      for(const u of [-.53,.44]){
        const y=2+rng()*.4;
        strand(point,[u,3,.29],[u,y,.76],'#f3e8ff');
        if(young||rng()<.43)egg(u,y,.75,small?.58:.36);
      }
      const [lx,lz]=point(0,1.26);
      level.addLight(lx,1.64,lz,a.lamp,small?.88:1.23);
      level.glow(lx,1.39,lz,core,2.3,.24);
    }
  }

  function relay(frame,identity,index){
    const {part,point,yaw,dx,dz}=frame;
    const signal=listening?gold:ice;
    part(0,1.47,.07,1.78,2.74,.14,black);
    if(!identity)code(...point(0,.16),dx,dz,.35,2.66,1.64,.69);
    for(const s of [-1,1]){
      part(s*.88,1.48,.16,.16,2.79,.29,steel);
      part(s*.88,1.36,.32,.036,2,.029,signal,true);
      if(identity){
        for(let j=0;j<6;j++){
          part(s*(.98+rng()*.29),.6+.34*j,.56,.13+rng()*.26,.057,.04,j%4?'#227fa0':a.warn,true);
        }
      }
    }
    const [x,z]=point(0,.53);
    if(identity){
      for(const [size,h,c] of [[1.41,.17,steel],[1.16,.29,black],[1.04,.38,signal]]){
        hub(x,h,z,size,.14,size,c,yaw+pi/8,c===signal);
      }
      displays.panel('identity',frame,1.82,.71,1.71,2.35);
      for(const s of [-1,1])for(let i=0;i<4;i++){
        strand(point,[.22*s,.42,.53],[s*(.43+i*.14),.71,.71],ice);
      }
      for(const s of [-1,1])part(s*.74,2.86,.78,.24,.03,.03,ice,true);
    }else{
      // A dish of concentric incomplete octagons surrounds a floating crystal.
      for(let j=0;j<3;j++){
        const radius=1.08-j*.23;
        for(let i=0;i<8;i++){
          if(j===1&&i%4===index%4)continue;
          const t=(i+j*.45)*pi/4;
          part(radius*Math.sin(t),1.56+radius*Math.cos(t),.27+j*.14,radius*.8,j?.055:.19,.18,
            j===1?signal:j?silver:steel,j===1,0,0,-t);
        }
      }
      const [px,pz]=point(0,.71);
      place('gem',px,1.58,pz,.79,1.14,.68,signal,yaw,true);
      part(0,1.58,1.04,.24,.24,.12,black,false,0,0,pi/4);
      for(const s of [-1,1]){
        part(s*.59,3.13,-.24,.09,1.42,.09,silver);
        part(s*.59,3.78,-.24,.105,.19,.105,listening?red:a.warn,true);
      }
      if(listening)heads.push({frame,scope:false});
    }
    const [lx,lz]=point(0,1.21);
    level.glow(lx,1.52,lz,ice,3.2,.23);
    level.addLight(lx,1.54,lz,identity?'#1ccaff':listening?'#ff612b':'#9553ff',1.16);
  }

  function checkpoint(frame,art,secondary){
    const {point,part}=frame;
    const scout=art==='scout', scope=art==='scope';
    part(0,1.42,.072,1.85,2.6,.15,black);
    if(art==='rack'){
      for(const s of [-1,1]){
        part(s*.86,1.45,.22,.19,2.62,.32,steel);
        part(s*.86,1.51,.39,.059,1.51,.035,oxide,true);
      }
      for(let i=-1;i<=1;i++){
        const u=i*.48;
        part(u,1.35,.2,.38,1.99,.23,'#30394a');
        part(u,2.14,.3,.19,.67,.17,silver);
        part(u,1.31,.38,.26,1.05,.22,black);
        part(u,1.72,.52,.14,.17,.08,oxide);
        part(u,.78,.49,.18,.36,.09,steel);
        part(u,2.55,.39,.26,.051,.09,i===1?red:gold,true);
      }
      for(const y of [.48,1.92])part(0,y,.53,1.66,.13,.16,steel);
    }else if(scout||scope){
      code(...point(0,.16),frame.dx,frame.dz,.53,2.52,1.31,.9);
      for(const s of [-1,1]){
        part(s*.82,1.48,.21,.18,2.88,.22,steel);
        for(const y of [.37,.57,2.34,2.54])part(s*.82,y,.33,.17,.089,.036,gold,true);
      }
    }else if(art==='flag'){
      part(0,3.07,.26,2.1,.13,.19,silver);
      displays.panel('flag',frame,1.73,.42,1.8,2.77);
      for(const s of [-1,1]){
        part(.78*s,2.998,.35,.16,.34,.15,oxide);
        part(.91*s,.62,.17,.078,.88,.08,red,true);
      }
    }else{
      // Recessed, sealed blast door. Warning stripes break at the center seam.
      for(const s of [-1,1]){
        part(s*.41,1.42,.225,.78,2.46,.18,steel);
        part(s*.39,1.54,.343,.65,1.73,.08,'#303849');
        part(s*.85,1.54,.28,.22,2.95,.43,black);
        part(s*.85,1.51,.52,.13,1.52,.065,gold,true);
        part(s*.43,2.46,.388,.61,.15,.061,red,true);
        for(let j=0;j<3;j++)part(s*.42,.98+j*.33,.4,.57,.105,.12,silver,false,0,0,-s*.31);
      }
      part(0,.45,.45,1.8,.25,.12,black);
      for(let i=-3;i<=3;i++)part(i*.22,.45,.52,.125,.23,.04,gold,true,0,0,-.48);
      part(0,2.82,.36,2.24,.29,.57,steel);
    }
    if(scope||scout||art==='gate'){
      part(0,2.77,.09,1.24,.29,1.08,black);
      part(0,2.94,.061,.62,.31,.52,steel);
      if(scope)for(const s of [-1,1]){
        part(.78*s,2.87,-.13,.34,1.34,.43,'#262d3d',false,0,0,-.22*s);
        part(.78*s,3.15,.13,.33,.15,.06,gold,true,0,0,-.22*s);
      }
      heads.push({frame,scope});
    }
    const [lx,lz]=point(0,1.18);
    const light=secondary?'#81acff':scout?'#ff4933':art==='flag'?'#ff932b':scope?'#ff2425':'#ff6a34';
    level.addLight(lx,1.79,lz,light,secondary?.73:1.02);
    if(!secondary)level.glow(lx,2.65,lz,red,2.13,.26);
  }

  function barricade(x,z){
    // Shield plates run across the firing lane, with two load-bearing feet.
    const {part}=facing(x,z,1,0);
    part(0,.15,0,1.96,.3,1.24,black);
    part(0,.69,0,1.88,1.07,.72,'#252c3b');
    part(0,1.27,0,1.99,.2,.82,steel);
    part(0,1.39,0,1.44,.09,.53,black);
    part(0,1.44,0,.93,.044,.33,silver);
    for(let i=-3;i<=3;i++)part(i*.107,1.477,0,.057,.039,.27,black);
    for(const s of [-1,1]){
      part(.76*s,.2,0,.38,.4,1.77,steel);
      part(.76*s,.86,0,.29,1.24,.94,black);
      part(.76*s,1.49,0,.3,.079,.82,'#c98427',true);
      part(.76*s,1.54,0,.19,.037,.41,black);
      part(.76*s,1.56,0,.098,.038,.27,gold,true);
      part(.76*s,.38,.72,.25,.12,.31,silver);
      part(.76*s,.8,.491,.17,.86,.09,oxide);
      part(.76*s,.69,-.49,.17,.86,.09,oxide);
      for(const y of [.49,1.03])part(0,y,s*.399,1.29,.19,.1,steel);
      part(0,.8,s*.435,1.14,.18,.067,black);
      part(0,.82,s*.47,.93,.049,.048,red,true);
      for(let i=-2;i<=2;i++)part(.22*i,.49,s*.46,.114,.19,.047,gold,true,0,0,-.42);
    }
    part(.93,.79,0,.098,.51,.55,steel);
    part(.987,.8,0,.026,.11,.36,gold,true);
  }


  function finish(){
    if(wires.length){
      const geo=new THREE.BufferGeometry();
      const data=new THREE.InterleavedBuffer(new Float32Array(wires),6);
      geo.setAttribute('position',new THREE.InterleavedBufferAttribute(data,3,0));
      geo.setAttribute('color',new THREE.InterleavedBufferAttribute(data,3,3));
      level.group.add(new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
        vertexColors:true,transparent:true,opacity:.57,toneMapped:false,depthWrite:false
      })));
    }
    if(heads.length) securityOptics(level,heads);
    displays.finish();
  }
  return {wall,prop,finish};
}

// A pair of instance buffers covers all the articulated heads on this floor.
// They pan along the room, acquiring the player only inside the viewing cone.
function securityOptics(level,heads){
  const solid=[],lamps=[];
  function part(x,y,z,w,h,d,c,lit=false){
    const m=new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
    (lit?lamps:solid).push({m,c:new THREE.Color(c)});
  }
  part(0,.01,0,.72,.49,.68,'#303847');
  part(0,.21,.054,.83,.14,.88,'#96a3b7');
  part(0,.303,.04,.53,.067,.51,black);
  for(const s of [-1,1])part(.31*s,.29,.16,.07,.042,.45,'#e2952d',true);
  part(0,.01,.396,.6,.35,.14,black);
  part(0,.01,.482,.37,.19,.044,red,true);
  part(0,.01,.51,.14,.13,.038,'#fff4c2',true);
  for(const s of [-1,1]){
    part(s*.39,-.013,0,.124,.31,.46,black);
    part(s*.461,.024,.03,.035,.11,.28,oxide);
    if(heads.some(h=>h.scope)){
      part(s*.33,-.17,.66,.13,.14,1.29,'#343c52');
      part(s*.33,-.17,1.19,.19,.19,.32,black);
      part(s*.33,-.17,1.221,.20,.2,.04,gold,true);
    }
  }
  function batch(parts,material){
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,heads.length*parts.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,parts[i%parts.length].c);
    level.group.add(mesh);
    const m=new THREE.Matrix4();
    return (i,world)=>{
      for(let j=0;j<parts.length;j++)mesh.setMatrixAt(i*parts.length+j,m.multiplyMatrices(world,parts[j].m));
      mesh.instanceMatrix.needsUpdate=true;
    };
  }
  const housing=batch(solid,new THREE.MeshStandardMaterial({metalness:.36,roughness:.48}));
  const lenses=batch(lamps,new THREE.MeshBasicMaterial({toneMapped:false}));
  const pivot=new THREE.Object3D();
  const rigs=heads.map(({frame})=>{
    const [x,z]=frame.point(0,.13);
    return {x,z,dx:frame.dx,dz:frame.dz,yaw:frame.yaw,angle:0};
  });
  let px=0,pz=0;
  level.trackPlayer=(x,z)=>{px=x;pz=z;};
  level.animators.push((t,dt)=>{
    for(const [i,r] of rigs.entries()){
      const x=px-r.x,z=pz-r.z, distance=Math.hypot(x,z);
      const aim=distance<13 && x*r.dx+z*r.dz>0
        ? THREE.MathUtils.clamp(Math.atan2(x*r.dz-z*r.dx,x*r.dx+z*r.dz),-1,1)
        : .77*Math.sin(t*1.15+i*2.13);
      r.angle=THREE.MathUtils.damp(r.angle,aim,5,dt);
      pivot.position.set(r.x,3.28,r.z);
      pivot.rotation.set(.18,r.yaw+r.angle,0,'YXZ');
      pivot.updateMatrix();
      housing(i,pivot.matrix);
      lenses(i,pivot.matrix);
    }
  });
}
