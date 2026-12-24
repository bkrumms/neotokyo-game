import * as THREE from 'three';

// One depth-tested surface per attacking enemy. XY in the simulation maps
// to XZ on the floor. Geometry stays in world units even on enlarged bounties.
const heat=new THREE.Color('#ff402a'),edge=new THREE.Color('#ffbc69'),violet=new THREE.Color('#ee61fc');
const shield=new THREE.Color('#58cdff');
function createMark(root) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(480*3),3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(480*4),4).setUsage(THREE.DynamicDrawUsage));
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({
    transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,vertexColors:true
  }));
  mesh.material.forceSinglePass=true;
  mesh.frustumCulled=false;
  mesh.position.y=.062;
  mesh.scale.setScalar(1/root.scale.x);
  mesh.renderOrder=1;
  root.add(mesh);
  return mesh;
}

function ray(floor,e,angle,reach,radius,offset=0) {
  const x=Math.cos(angle), y=Math.sin(angle);
  for(let d=4;d<reach;d+=5) {
    if(circleBlocked(floor,e.x+x*d-y*offset,e.y+y*d+x*offset,radius))return d-4;
  }
  return reach;
}

export function threat(vis,e,floor) {
  const w=e.windup, sight=vis.model.sight, scale=CONFIG.PX_PER_UNIT;
  if (sight) sight.visible=false;
  if (vis.mark) vis.mark.visible=false;
  if (!w && !e.braced) return;
  const angle=e.aimLock??e.facingAngle;
  const yaw=Math.PI/2-angle-vis.root.rotation.y;
  if (sight && w && !e.questId) {
    const end=ray(floor,e,angle,e.typeId==='uaec_commander'?470:e.aggro+88,5)/scale/vis.root.scale.x;
    sight.visible=end>.5;
    sight.rotation.set(-Math.PI/2,yaw,0,'YXZ');
    sight.position.set((end+.5)*.5*Math.sin(yaw),.08,(end+.5)*.5*Math.cos(yaw));
    sight.scale.set(.85+2.3*w*w,(end-.5)/15,1);
    sight.material.opacity=.43+.54*w;
    if(e.attackKind!=='volley')return;
  }
  const mesh=vis.mark??=createMark(vis.root), g=mesh.geometry;
  mesh.visible=true;
  mesh.rotation.y=yaw;
  const pos=g.attributes.position,col=g.attributes.color;
  let n=0;
  function point(x,z,c,a){
    pos.setXYZ(n,x/scale,0,z/scale);
    col.setXYZW(n++,c.r,c.g,c.b,a);
  }
  function strip(x,z,u,v,b,d,c,a) {
    point(x,z,c,a);point(u,v,c,a);point(x+b,z+d,c,a);
    point(u,v,c,a);point(u+b,v+d,c,a);point(x+b,z+d,c,a);
  }
  // The outer line shows the fixed limit. The inner one arrives at impact.
  if(e.attackKind==='strike' || e.braced) {
    const arc=e.braced?Math.acos(.47):e.halfArc;
    const radius=e.braced?e.radius+9:e.reach;
    const fraction=.35+.65*w;
    let x=0,z=0;
    for(let i=0;i<=20;i++){
      const a=-arc+2*arc*i/20;
      const r=e.braced?radius:ray(floor,e,angle-a,radius,3);
      const u=r*Math.sin(a),v=r*Math.cos(a);
      if(i){
        if (!e.braced) {
          point(0,0,heat,.04);point(x,z,heat,.08+.15*w);point(u,v,heat,.08+.15*w);
          strip(x*fraction,z*fraction,u*fraction,v*fraction,-u*.037,-v*.037,edge,.4+.57*w);
        }
        strip(x,z,u,v,-u*.055,-v*.055,e.braced?shield:heat,e.braced?.63:.86);
      }
      x=u;z=v;
    }
  } else if(e.attackKind==='pounce') {
    const width=e.radius+CONFIG.PLAYER_RADIUS;
    const far=ray(floor,e,angle,e.reach-width,e.radius);
    strip(-width,0,width,0,0,far,violet,.064+.09*w);
    for (const s of [-1,1]) {
      strip(s*width,0,s*width,far,-s*1.6,0,violet,.79);
      strip(s*width*.7,far*w-10,0,far*w+1,0,3,edge,.93);
    }
    for(let i=0;i<18;i++){
      const a=i*Math.PI/18;
      strip(width*Math.cos(a),far+width*Math.sin(a),width*Math.cos(a+.175),far+width*Math.sin(a+.175),
        -2*Math.cos(a),-2*Math.sin(a),violet,.84);
    }
  } else {
    // Short muzzle paths give warning without covering every firing lane.
    const volley=e.attackKind==='volley'?e.volley:null;
    const count=volley?.length??e.lanes?.length??1;
    for(let i=0;i<count;i++){
      const shot=volley?.[i], a=shot?angle-shot.a:0;
      const k=Math.sin(a),j=Math.cos(a), offset=-(e.lanes?.[i]||0);
      const r=e.radius+3,far=ray(floor,e,angle-a,r+22+w*27,shot?.radius||4,-offset);
      if(far<r) continue;
      const tint=shot?.color==='#ffb74d'?edge:heat;
      strip(offset+k*r-j,j*r+k,offset+far*k-j,far*j+k,2*j,-2*k,tint,.3+.6*w);
      strip(offset+far*k-3*j,far*j+3*k,offset+far*k+3*j,far*j-3*k,-3*k,-3*j,edge,.88);
    }
  }
  g.setDrawRange(0,n);
  pos.needsUpdate=col.needsUpdate=true;
}
