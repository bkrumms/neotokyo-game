import {
  Bone, Euler, Float32BufferAttribute, MathUtils, Matrix4, Quaternion,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3
} from 'three';
import {strikeBody, strikeSequence} from './melee.js';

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

const ease=MathUtils.smoothstep, mix=MathUtils.lerp;

function lash(step,p) {
  const overhead=step===2, side=step===1 ? -1 : 1;
  const t=p-(CONFIG.MELEE_START+CONFIG.MELEE_END)/2;
  const body=strikeBody(t+.09,side,overhead,false);
  const drive=ease(t,-.29,-.076), pull=ease(t,-.103,.097), follow=ease(t,.018,.274);
  const back=side<0 ? 1-drive : 0;
  const sweep=side*(-.29+.368*drive+.152*follow);
  body.turn+=.139-.205*back-.103*side*pull;
  return {...body,
    x:overhead ? -.21 : -.228+sweep-.045*back,
    y:(overhead ? .88 : .65)-(overhead ? .42 : .155)*drive+.102*pull-.196*follow,
    z:.499+.129*back+.166*drive-.092*pull-.068*follow+(overhead ? .129*(1-drive) : 0),
    guard:overhead ? .24 : sweep
  };
}

// Sample a travelling wave. The cuff checks first and the toe is still
// accelerating as the wrist comes back towards the shoulder.
function flex(out,step,p,u) {
  const overhead=step===2, side=step===1 ? -1 : 1;
  const t=p-.19*u;
  const cast=ease(t,.23,.388), check=ease(t,.372,.493);
  const finish=ease(t,.443,.62);
  out.yaw=overhead ? -.16 :
    side*(-1.21-.72*u+(2.04+.72*u)*cast-.842*check+.741*finish-.24*ease(p,.17,.384));
  out.pitch=overhead
    ? 1.45+.54*u-(2.07+.54*u)*cast+.84*check-.825*finish
    : .75-.92*u+(-1.04+.92*u)*cast+.62*check-.582*finish
      +.49*ease(t,.096,.223)*(1-ease(t,.223,.36));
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
  const sequence=strikeSequence(hero,3,lash), angle={}, peer={}, resume={};
  function direction(out,strike,u) {
    flex(out,strike.step,strike.phase,u);
    if (strike.transfer) {
      flex(peer,strike.peer,strike.endpoint,u);
      out.yaw=mix(out.yaw,peer.yaw,strike.transfer);
      out.pitch=mix(out.pitch,peer.pitch,strike.transfer);
    }
  }
  return function pose(st,breath,dt){
    const strike=sequence(st,dt), w=strike?.weight || 0;
    const lift=st.cast==null?0:Math.sin(st.cast*Math.PI);
    const walking=hero.blend*(1-w), stride=(hero.walk?.drive ?? 0)*(1-w);
    const twist=w*(strike?.turn || 0);
    hero.torso.rotation.set(0,twist,0);
    hero.head.rotation.y-=twist*.75;
    hand.set(mix(-.46,strike?.x || 0,w),
      mix(.34,strike?.y || 0,w)
        +breath+.065*walking+.082*stride+.28*lift,
      mix(.38,strike?.z || 0,w)+.12*stride);
    guard.set(.4+.08*w,.24+.215*w+.29*lift,.15+(.149-.29*(strike?.guard || 0))*w);
    const wrist=right(hand,walking);
    left(guard,walking*(1-lift));
    hero.held.quaternion.identity();
    // A reversal at the wrist sends a bend down the fabric. Delay grows
    // with distance along the shaft, independent of the render frame rate.
    for(let i=0;i<=segments;i++){
      const u=i/segments;
      if(strike) {
        direction(angle,strike,u);
        if(strike.resume) {
          direction(resume,strike.resume,u);
          angle.yaw=mix(angle.yaw,resume.yaw,strike.mix);
          angle.pitch=mix(angle.pitch,resume.pitch,strike.mix);
        }
      }
      const lag=walking*Math.cos(hero.phase-.25-1.86*u);
      const hanging=.10-1.55*Math.sin(u*1.48)+.17*lag+.23*lift;
      angles.set(Math.PI/2-mix(hanging,angle.pitch || 0,w),mix(-.55,angle.yaw || 0,w),0,'YXZ');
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
