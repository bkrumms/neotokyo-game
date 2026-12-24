import {
  Bone, Euler, Float32BufferAttribute, MathUtils, Matrix4, Quaternion,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3
} from 'three';

// Rest coordinates in the exported Golden Sock. The cuff below the palm
// stays rigid. The toe and heel travel as one weight after the last joint.
const grip=.11, heel=.86, segments=20;
const step=(heel-grip)/segments;

function rigSock(root) {
  const bones=[], inverses=[], meshes=[];
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert();
  root.traverse(o=>{if(o.isMesh)meshes.push(o)});
  for(let i=0;i<=segments;i++){
    const bone=new Bone();
    bone.name='SockJoint'+i;
    bone.position.y=i?step:grip;
    (i?bones[i-1]:root).add(bone);
    bones.push(bone);
    inverses.push(new Matrix4().makeTranslation(0,-grip-i*step,0));
  }
  const skeleton=new Skeleton(bones,inverses);
  for(const mesh of meshes){
    // Model copies normally share the cached GLB. Only this instance
    // needs weights and joint indices. Bind every material in grip space.
    const geometry=mesh.geometry.clone();
    geometry.userData={...geometry.userData,cached:false,sourceGeometry:mesh.geometry.uuid};
    geometry.applyMatrix4(inv.clone().multiply(mesh.matrixWorld));
    const p=geometry.attributes.position;
    const indices=new Uint16Array(4*p.count), weights=new Float32Array(4*p.count);
    for(let j=0;j<p.count;j++){
      const u=MathUtils.clamp((p.getY(j)-grip)/step,0,segments);
      const i=Math.min(segments-1,Math.floor(u));
      indices[j*4]=i;
      indices[j*4+1]=i+1;
      weights[j*4]=1-(u-i);
      weights[j*4+1]=u-i;
    }
    geometry.setAttribute('skinIndex',new Uint16BufferAttribute(indices,4));
    geometry.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    const skin=new SkinnedMesh(geometry,mesh.material);
    skin.name=mesh.name;
    skin.castShadow=skin.receiveShadow=true;
    skin.frustumCulled=false;
    skin.bind(skeleton,new Matrix4());
    mesh.removeFromParent();
    root.add(skin);
  }
  return bones;
}

export function whipGrip(hero,[right,left]) {
  const bones=rigSock(hero.held);
  hero.whipEnd=bones.at(-1);
  const hand=new Vector3(), guard=new Vector3();
  const tangent=new Quaternion(), previous=new Quaternion(), angles=new Euler();
  // Turn the folded cuff away from the visor, letting the twist ease
  // out in the fabric before the heel so the toe still points forward.
  const twistAxis=new Vector3(0,1,0);
  const roll=bones.map((_,i)=>new Quaternion().setFromAxisAngle(twistAxis,
    2.35*(1-MathUtils.smoothstep(i/segments,0,.78))));
  const ease=MathUtils.smoothstep, mix=MathUtils.lerp;
  return function pose(st,breath){
    const p=st.swing??0, overhead=st.swingStep===2;
    const side=st.swingStep===1?-1:1;
    const lift=st.cast==null?0:Math.sin(st.cast*Math.PI);
    const wind=ease(p,0,.20), drive=ease(p,.18,.38);
    const pull=ease(p,.38,.55), follow=ease(p,.50,.72);
    const w=wind*(1-ease(p,.64,1));
    const walking=hero.blend*(1-w), stride=(hero.walk?.drive ?? 0)*(1-w);
    const back=side<0?1-drive:0;
    const twist=w*(overhead ? .18 : .18+side*(-.38+.62*drive+.15*follow)-.27*back);
    hero.torso.rotation.set(w*(-.09+.19*drive),twist,0);
    hero.head.rotation.y-=twist*.75;
    const sweep=side*(-.275+.36*drive+.135*follow);
    hand.set(mix(-.46,overhead?-.21:-.228+sweep-.045*back,w),
      mix(.34,(overhead ? .88 : .63)-(overhead ? .42 : .16)*drive+.085*pull-.20*follow,w)
        +breath+.065*walking+.082*stride+.28*lift,
      mix(.38,.53+.069*back+.12*drive-.11*pull-.075*follow+(overhead ? .084*(1-drive) : 0),w)+.12*stride);
    guard.set(.4+.08*w,.24+.18*w+.29*lift,.15-.09*w);
    const wrist=right(hand,walking);
    left(guard,walking*(1-lift));
    hero.held.quaternion.identity();
    // A reversal at the wrist sends a bend down the fabric. Delay grows
    // with distance along the shaft, independent of the render frame rate.
    for(let i=0;i<=segments;i++){
      const u=i/segments, t=p-.19*u;
      const weight=ease(p,.055*u,.18+.08*u)*(1-ease(p,.56+.12*u,.86+.14*u));
      const cast=ease(t,.245,.393), check=ease(t,.38,.50);
      const finish=ease(t,.43,.62);
      // The shoulder already carries the wrist across the body. Keep the toe
      // travelling towards the target as the arm checks the swing.
      const yaw=overhead?-.16:side*(-1.23-.66*u+(1.98+.66*u)*cast-.78*check+.72*finish-.27*drive);
      const pitch=overhead
        ? 1.45+.54*u-(2.13+.54*u)*cast+.83*check-.86*finish
        : .75-.92*u+(-1.04+.92*u)*cast+.57*check-.58*finish
          +.53*ease(t,.14,.24)*(1-ease(t,.24,.36));
      const lag=walking*Math.cos(hero.phase-.25-1.86*u);
      const hanging=.10-1.55*Math.sin(u*1.48)+.17*lag+.23*lift;
      angles.set(Math.PI/2-mix(hanging,pitch,weight),mix(-.55,yaw,weight),0,'YXZ');
      tangent.setFromEuler(angles).multiply(roll[i]);
      if(i===0){
        hero.socket.quaternion.copy(wrist).invert().multiply(tangent);
        bones[0].quaternion.identity();
      }else{
        bones[i].quaternion.copy(previous).invert().multiply(tangent);
      }
      previous.copy(tangent);
    }
  };
}
