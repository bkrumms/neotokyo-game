import { MathUtils, Quaternion, Vector3 } from 'three';

const { clamp, lerp, smoothstep } = MathUtils;
const hip = new Vector3(), target = new Vector3(), axis = new Vector3();
const joint = new Vector3(), rest = new Vector3(), pivot = new Vector3();
const thigh = new Quaternion(), shin = new Quaternion(), boot = new Quaternion();
const yaw = new Quaternion(), inv = new Quaternion(), up = new Vector3(0,1,0);

// Capture the ankle from this frame's gait before moving the pelvis. Solve the
// two links in rig space so the feet don't orbit the body when the belt turns.
function braceLeg(h, side, sign, plant, shift, turn, weight) {
  const leg=h['leg'+side], knee=h['knee'+side], foot=h['ankle'+side];
  const a=knee.position.length(), b=foot.position.length();
  shin.multiplyQuaternions(leg.quaternion,knee.quaternion);
  boot.multiplyQuaternions(shin,foot.quaternion);
  target.copy(foot.position).applyQuaternion(shin)
    .add(joint.copy(knee.position).applyQuaternion(leg.quaternion)).add(leg.position);
  // A stationary plant also cancels the small rise and fall from breathing.
  // During a moving attack the existing heel strike and toe roll take priority.
  target.y=lerp(target.y,.17-h.hips.position.y+shift.y,plant);
  boot.slerp(yaw.setFromAxisAngle(up,sign*.08),plant);
  if (sign>0) {
    // The lead foot steps once, then stays planted through chained strikes.
    target.x+=.075*plant;
    target.z+=.157*plant;
    target.y+=.046*Math.sin(Math.PI*plant)*(1-h.blend);
  } else {
    // Swivel the rear boot about the ball of the foot.
    yaw.setFromAxisAngle(up,turn*.50*(1-h.blend));
    pivot.set(0,0,.21).applyQuaternion(boot);
    target.add(pivot).sub(pivot.applyQuaternion(yaw));
    boot.premultiply(yaw);
  }
  hip.copy(leg.position).applyQuaternion(h.hips.quaternion).add(shift);
  axis.subVectors(target,hip);
  const distance=Math.max(.001,axis.length());
  axis.divideScalar(distance);
  const along=clamp((a*a-b*b+distance*distance)/(2*distance),-a,a);
  joint.set(sign*.22+turn*.54,0,1);
  joint.addScaledVector(axis,-joint.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along);
  thigh.setFromUnitVectors(rest.copy(knee.position).normalize(),joint.normalize());
  shin.setFromUnitVectors(rest.copy(foot.position).normalize(),target.sub(hip).addScaledVector(joint,-a).normalize());
  leg.quaternion.slerp(inv.copy(h.hips.quaternion).invert().multiply(thigh),weight);
  knee.quaternion.slerp(inv.copy(thigh).invert().multiply(shin),weight);
  foot.quaternion.slerp(shin.invert().multiply(boot),weight);
}

const offset = new Vector3();

// One clock drives the transfer of weight, the shoulder turn and the weapon.
// The hips change direction first. The chest follows, then the edge catches up.
export function driveStrike(h, st, dt) {
  if (h.ranged) return;
  const p=st.swing, active=p!=null && !st.dead;
  if (!active && !h.plant) return;
  const step=st.swingStep||0, punch=!!(h.fistPose || h.barePunch), lash=!!h.whipEnd;
  const overhead=!punch && step===2, rising=punch ? step===2 : step>2;
  const side=!punch && (step===1 || step===4) ? -1 : 1;
  const mass=h.heavyPose ? h.walk.weight : 0;
  const hit=(CONFIG.MELEE_START+CONFIG.MELEE_END)/2;
  const impact=hit-(punch ? .09 : lash ? .11 : 0);
  const load=active ? smoothstep(p,0,impact-.22) : 0;
  const unwind=active ? smoothstep(p,impact-.25,impact+.06) : 0;
  const follow=active ? smoothstep(p,impact-.19,impact+.14) : 0;
  const recovery=active ? 1-smoothstep(p,CONFIG.MELEE_END+.025*mass,1) : 0;
  const effort=load*recovery;
  const ready=active && st.chaining ? load : effort;
  h.plant=Math.max(ready, MathUtils.damp(h.plant||0,0,active && st.chaining ? 0 : 14,dt));
  if (h.plant<.001) h.plant=0;
  const planted=h.plant*(1-h.blend);
  const sweep=overhead ? .17 : punch ? (step===1 ? .39 : .29) : .38+.105*mass;
  const turn=side*sweep*lerp(-1,1,unwind)*effort*(1-.44*h.blend);
  const travel=lerp(-1,1,follow);
  const shoulder=side*sweep*travel*effort;
  const low=overhead ? follow : rising ? 1-unwind : .45+.35*unwind;
  // Bend into the descending blow. Lift out of a low guard on the return cut.
  offset.set(side*(overhead ? .021 : .063)*lerp(-1,1,unwind),
    -(.018+.048*low+.018*mass),lerp(-.048,.087+.03*mass,unwind))
    .multiplyScalar(effort*(1-.74*h.blend));
  offset.y-=.037*planted;
  h.hips.rotation.y=turn;
  h.hips.position.add(offset);
  const weight=smoothstep(h.plant,0,.15);
  braceLeg(h,'L',1,planted,offset,turn,weight);
  braceLeg(h,'R',-1,planted,offset,turn,weight);

  // The grip solver has already posed both arms in chest space. Add torso
  // rotation above the pelvis without applying the pelvis turn a second time.
  const lean=effort*(overhead ? lerp(-.085,.143,follow) : rising ? lerp(.125,-.061,follow)
    : lerp(-.026,.091+.035*mass,follow));
  const roll=effort*side*(overhead ? .025 : .083)*travel;
  h.torso.rotation.y+=shoulder-turn;
  h.torso.rotation.x+=lean;
  h.torso.rotation.z+=roll;
  h.head.rotation.y-=shoulder*.82;
  h.head.rotation.x-=lean*.76;
  h.head.rotation.z-=roll*.72;
}
