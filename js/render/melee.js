import { MathUtils, Quaternion, Vector3 } from 'three';

const { clamp, lerp, smoothstep } = MathUtils;
const hip = new Vector3(), target = new Vector3(), axis = new Vector3();
const joint = new Vector3(), rest = new Vector3(), pivot = new Vector3();
const thigh = new Quaternion(), shin = new Quaternion(), boot = new Quaternion();
const yaw = new Quaternion(), inv = new Quaternion(), up = new Vector3(0,1,0);

// A held stroke starts gathering for the next one while the point is still
// moving. Sample both sides of that overlap on the same timeline, even when
// the attack clock wraps from the last cut back to the first.
export function strikeSequence(hero, count, sample) {
  const start=CONFIG.MELEE_END+.01, end=1.23;
  const windup=.235, recover=.21;
  let step=-1, last=-1, entering=false, linking=false, release=0, restart=null;
  return function sequence(st, dt=1/60) {
    const p=st.swing, next=st.swingStep || 0;
    if (p==null || st.dead) {
      last=-1;
      // Releasing on the last frame can leave the arm halfway to the next
      // windup. Continue that recovery after the attack has expired.
      const pose=hero.strike;
      if (!pose) return null;
      release+=dt;
      pose.weight=pose.exit*(1-smoothstep(release,0,recover));
      if (!pose.weight) hero.strike=null;
      return hero.strike;
    }
    if (p<last || step!==next || last<0) {
      entering=last>=0 && linking && !release && next===(step+1)%count;
      restart=!entering && hero.strike?.weight ? hero.strike : null;
      linking=false;
      step=next;
      release=0;
    }
    if (p<=start) linking=!!st.chaining;
    // Once committed to a link, ease out over the usual return interval,
    // with enough time to move the hand even on the quickest weapon.
    if (linking && (!st.chaining || release)) release+=Math.min(dt,recover*(p-last)/(1-start));
    last=p;
    const pose=sample(step,p);
    let load=entering ? 1 : smoothstep(p,0,windup);
    const incoming=entering && p<end-1;
    if (incoming || (linking && p>start)) {
      const peer=(step+(incoming ? count-1 : 1))%count;
      const other=sample(peer,incoming ? 1 : 0);
      const t=incoming ? 1-smoothstep(1+p,start,end) : smoothstep(p,start,end);
      for (const k in pose) pose[k]=lerp(pose[k],other[k],t);
      // The flexible weapon also samples every joint along these strokes.
      pose.transfer=t;
      pose.peer=peer;
      pose.endpoint=incoming ? 1 : 0;
      pose.arc=4*t*(1-t);
    } else if (restart && load<1) {
      // A tap starts at stroke zero even if we were still settling from
      // another stroke. Carry over the remaining pose, including the grip.
      const carry=restart.weight*(1-load);
      load+=carry;
      const t=carry/load;
      for (const k in pose) pose[k]=lerp(pose[k],restart[k],t);
      pose.resume=restart;
      pose.mix=t;
      pose.arc=(restart.arc || 0)*t;
    }
    if (p>=windup) restart=null;
    pose.step=step;
    pose.phase=p;
    pose.exit=load*(linking ? 1 : 1-smoothstep(p,start,1));
    pose.weight=pose.exit*(1-smoothstep(release,0,recover));
    hero.strike=pose;
    return pose;
  };
}

// Times relative to the centre of the live contact window. The rear foot
// drives the belt first, the shoulders follow, then the weapon overtakes.
export function strikeBody(t, side, overhead, rising, mass=0) {
  const hips=2*smoothstep(t,-.32,.104)-1;
  const chest=2*smoothstep(t,-.28,.17)-1;
  const drive=smoothstep(t,-.274,.065);
  const settle=smoothstep(t,.03,.3);
  const depth=overhead ? drive : rising ? 1-drive : .44+.36*drive;
  return {
    hips:side*(overhead ? .192 : .39+.11*mass)*(hips-.19*settle),
    turn:side*(overhead ? .20 : .69+.105*mass)*(chest-.09*settle),
    lean:overhead ? -.126+.294*drive : rising ? .145-.222*drive :
      -.051+(.148+.042*mass)*drive-.034*settle,
    bank:side*(overhead ? -.034 : rising ? .071 : -.077)*chest,
    shift:side*(overhead ? .029 : .087)*(hips-.23*settle),
    sink:.016+.078*depth+.024*mass-.026*settle,
    lunge:-.056+(.197+.025*mass)*drive-.068*settle
  };
}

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
    target.x+=.105*plant;
    target.z+=.248*plant;
    target.y+=.061*Math.sin(Math.PI*plant)**2*(1-h.blend);
  } else {
    // Swivel the rear boot about the ball of the foot.
    yaw.setFromAxisAngle(up,turn*.61*(1-h.blend));
    yaw.multiply(inv.setFromAxisAngle(right,.25*plant*clamp(shift.z/.13,0,1)));
    pivot.set(0,-.17,.296).applyQuaternion(boot);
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

const offset = new Vector3(), right = new Vector3(1,0,0);

// Apply the pose under the arms, keeping the gaze on the target.
export function driveStrike(h) {
  if (h.ranged) return;
  const pose=h.strike, effort=pose?.weight || 0;
  h.plant=effort;
  if (!effort) return;
  const planted=effort*(1-h.blend);
  // A running stride is already close to full leg extension. Stay lower
  // and let the shoulders take more of the turn to preserve the footprint.
  const turn=pose.hips*effort*(1-.68*h.blend);
  offset.set(pose.shift,-pose.sink,pose.lunge).multiplyScalar(effort*(1-.89*h.blend));
  offset.y-=.061*planted+.031*effort*h.blend;
  offset.y*=.37+.63*effort;
  h.hips.rotation.y=turn;
  h.hips.position.add(offset);
  const weight=smoothstep(h.plant,0,.23);
  braceLeg(h,'L',1,planted,offset,turn,weight);
  braceLeg(h,'R',-1,planted,offset,turn,weight);

  // The grip solver has already posed both arms in chest space. Add torso
  // rotation above the pelvis without applying the pelvis turn a second time.
  const lean=effort*pose.lean, roll=effort*pose.bank;
  h.torso.rotation.y-=turn;
  h.torso.rotation.x+=lean;
  h.torso.rotation.z+=roll;
  h.head.rotation.x-=lean*.76;
  h.head.rotation.z-=roll*.72;
}
