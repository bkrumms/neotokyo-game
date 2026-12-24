// Two palm targets on a single rigid haft. All calculations are in torso space
// so turning, widening the character and planting the feet move both grips together.
import {Vector3, Quaternion, Matrix4, MathUtils} from 'three';
import {whipGrip} from './whip.js';

const smooth = t => MathUtils.smoothstep(t, 0, 1);

function armSolvers(hero) {
  return [-1, 1].map(side => {
    const arm = side < 0 ? hero.armR : hero.armL;
    const elbow = side < 0 ? hero.elbowR : hero.elbowL;
    const palm = hero.socket.position.clone();
    palm.x = side * Math.abs(palm.x);
    const upper = elbow.position.length(), lower = palm.length();
    const shoulderAxis = elbow.position.clone().normalize();
    const wristAxis = palm.normalize();
    const reach = new Vector3(), bend = new Vector3(), joint = new Vector3(), hand = new Vector3();
    const world = new Quaternion();
    return function solve(target, walk = 0) {
      hand.copy(target);
      reach.subVectors(hand, arm.position);
      const d = Math.max(.001, reach.length());
      reach.divideScalar(d);
      const along = MathUtils.clamp((upper*upper - lower*lower + d*d) / (2*d), -upper, upper);
      // Steer the elbow down and back while travelling, with clearance
      // for the ribs. The palm stays on its target throughout the blend.
      bend.set(side * (.84-.64*walk), -.74-.26*walk, -.36-.31*walk);
      bend.addScaledVector(reach, -bend.dot(reach)).normalize();
      joint.copy(reach).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, upper*upper - along*along)));
      arm.quaternion.setFromUnitVectors(shoulderAxis, bend.copy(joint).normalize());
      world.setFromUnitVectors(wristAxis, hand.sub(arm.position).sub(joint).normalize());
      elbow.quaternion.copy(arm.quaternion).invert().multiply(world);
      return world;
    };
  });
}

// Both hands share a rigid object. If a reach would straighten an elbow
// completely, move the whole grip back rather than letting one hand drift.
function pairedGrip(hero) {
  const arms = armSolvers(hero);
  const reach = hero.elbowR.position.length() + hero.socket.position.length() - .002;
  function clearance(hand, shoulder) {
    const x = hand.x - shoulder.x, y = hand.y - shoulder.y;
    return hand.z - shoulder.z - Math.sqrt(Math.max(0, reach*reach - x*x - y*y));
  }
  return (right, left, walk) => {
    const back = Math.max(0, clearance(right,hero.armR.position), clearance(left,hero.armL.position));
    right.z -= back;
    left.z -= back;
    // The off hand reaches across the chest. Keep more elbow clearance
    // on that side than on the trigger or pommel side.
    const rotation = arms[0](right, walk*.56);
    arms[1](left, walk*.21);
    return rotation;
  };
}

export function heavyGrip(hero, separation, style) {
  const palms = pairedGrip(hero), hand = new Vector3(), support = new Vector3();
  const mid = new Vector3(), axis = new Vector3(), face = new Vector3(), edge = new Vector3();
  const basis = new Matrix4(), rotation = new Quaternion();
  return function pose(st, breath) {
    const p = st.swing ?? 0, step = st.swingStep || 0;
    const k = MathUtils.smoothstep(p, CONFIG.MELEE_START, CONFIG.MELEE_END);
    const w = smooth(Math.min(p/CONFIG.MELEE_START, (1-p)/(1-CONFIG.MELEE_END)));
    const overhead = step === 2;
    const mass = style === 'buster' ? 1 : style === 'charge' ? .8 : .45;
    const walk = (hero.blend || 0) * (1-w);
    const stride = (hero.walk?.drive ?? 0) * (1-w);
    const rise = (hero.walk?.bounce ?? 0) * (1-w);
    if (style) {
      const turn = overhead ? .12 : (step === 1 ? -1 : 1) * (k-.5) * .68;
      hero.torso.rotation.set(w * (overhead ? k*.17-.04 : .05) * mass, turn*w*mass, 0);
      hero.head.rotation.y -= turn*w*mass*.7;
    }
    const yaw = overhead ? .04 : (step === 1 ? -1 : 1) * (k - .5) * 1.52;
    const pitch = overhead ? 1.48 - 1.64*k : .43 - .58*k;
    const carry = st.pose === 'show' ? .81 : style === 'buster' ? .55 : .69;
    // Brace the broad blade diagonally across the body. The axe sits
    // lower and further out, while the long saber rides almost upright.
    const high = style === 'red';
    const a = MathUtils.lerp(1.17, yaw, w) - (high ? .39 : .16)*walk - .057*stride;
    const b = MathUtils.lerp(carry + breath, pitch, w)
      + (high ? .32 : style === 'buster' ? .18 : -.10)*walk + .038*stride - .025*rise;
    axis.set(Math.sin(a)*Math.cos(b), Math.sin(b), Math.cos(a)*Math.cos(b));
    mid.set(-.036 + w*.04, .335 + breath + .024*stride + w*(overhead ? .46-.35*k : .14-.1*k),
      .395 + w*(overhead ? -.08+.1*k : .018));
    mid.x -= .05*walk + .032*stride;
    mid.y += (high ? .082 : .032)*walk - .016*rise;
    mid.z += .038*walk + .027*stride;
    if (st.cast != null) mid.y += .32 * Math.sin(Math.min(1, st.cast) * Math.PI);
    const right = palms(hand.copy(mid).addScaledVector(axis, -separation/2),
      support.copy(mid).addScaledVector(axis, separation/2), walk);
    // Roll the broad face into view on carry and turn the edge into each cut.
    face.set(Math.cos(a), 0, -Math.sin(a));
    face.applyAxisAngle(axis, MathUtils.lerp(-.22, overhead ? 0 : (step === 1 ? -1 : 1)*1.23, w));
    edge.crossVectors(face, axis);
    rotation.setFromRotationMatrix(basis.makeBasis(face, axis, edge));
    hero.socket.quaternion.copy(right).invert().multiply(rotation);
    hero.held.quaternion.identity();
  };
}

// The sword stays in the right palm. Place the free hand independently so
// a broad guard never drags the other arm across the blade on a backhand.
const bladeStances = {
  master: {yaw:-.86, pitch:.79, arc:2.02, tilt:.13},
  sword:  {yaw:-.95, pitch:.64, arc:1.94, tilt:.08},
  katana: {yaw:-.66, pitch:.32, arc:2.28, tilt:-.12},
  light:  {yaw:-.74, pitch:.86, arc:2.22, tilt:.16},
  fork:   {yaw:-.59, pitch:.31, arc:1.84, tilt:-.08},
  hook:   {yaw:-.93, pitch:.58, arc:1.95, tilt:.09}
};
// +X is the fighter's left. Each pair is the horizontal and vertical
// direction of travel, followed by the roll that presents the cutting edge.
const cuts = [
  [ 1,-1, 1.00], [-1,-1,-1.00], [0,-1,0],
  [ 1, 1,-1.00], [-1, 1, 1.00]
];
// Between cuts the hand stays on the side where the blade finished.
// The two upward cuts use the opposite edge to avoid a full wrist turn.
//                   palm x, y,  z, torso yaw, blade yaw, pitch, roll
const transitions = [
  null,
  [ .06, .43, .39,  .53,  .64, .04,   0], // lift on the left
  [-.46, .39, .40, -.16, -.61, .19, -.57], // chamber the overhead
  [-.38, .16, .39, -.09, -.56,-.35, -.52], // draw down to the right
  [ .05, .42, .41,  .50,  .71, .16,   0], // drop on the left
  null
];
// A one-handed weapon only needs a guard during attacks and at rest.
// Blend back to the free arm's existing stride without detaching the wrist.
function guardArm(hero, solve) {
  const upper = new Quaternion(), lower = new Quaternion();
  return (target, swing) => {
    if (swing >= 1) return;
    upper.copy(hero.armL.quaternion);
    lower.copy(hero.elbowL.quaternion);
    solve(target);
    hero.armL.quaternion.slerp(upper, swing);
    hero.elbowL.quaternion.slerp(lower, swing);
  };
}

export function bladeGrip(hero, style) {
  const stance = bladeStances[style];
  if (!stance && style !== 'whip') return null;
  const [right, solve] = armSolvers(hero);
  const left = guardArm(hero, solve);
  if (style==='whip') return whipGrip(hero,[right,left]);
  const hand = new Vector3(), guard = new Vector3(), axis = new Vector3();
  const face = new Vector3(), edge = new Vector3(), basis = new Matrix4();
  const rotation = new Quaternion();
  // Town characters have individual idle grips.
  // The tuple is palm XYZ, torso twist, then blade yaw, pitch and roll.
  const rest = hero.spec.bladeRest || [-.39,.235,.305,0,stance.yaw,stance.pitch,-.19];
  let link = null, blend = 0, running = 0;
  return function pose(st, breath, dt = 1/60) {
    const p = st.swing ?? 0, step = st.swingStep || 0;
    const [side,vertical,roll] = cuts[step];
    // Lead into the contact window and carry the edge slightly past it.
    const start = CONFIG.MELEE_START-.065, end = CONFIG.MELEE_END+.075;
    const w = smooth(Math.min(p/start, (1-p)/(1-end)));
    const k = MathUtils.smoothstep(p, start, end);
    const x = side*(2*k-1), y = vertical*(2*k-1), overhead = !side;
    if (st.swing != null && p < start && step > 0) {
      link = transitions[step];
      blend = 1;
    } else if (st.swing != null && p >= start) {
      link = transitions[step+1];
      if (p <= end || st.chaining) blend = st.chaining && link ? 1 : 0;
    }
    // A late release can happen partway through a transfer. Ease out
    // from that exact pose, including the frames after cooldown ends.
    if (st.swing == null || (!st.chaining && p > end)) blend = MathUtils.damp(blend,0,22,dt);
    const at = (i,target) => MathUtils.lerp(MathUtils.lerp(rest[i],link?.[i] ?? rest[i],blend),target,w);
    // Let the free arm drive forward opposite the sword. Suppress the
    // walking offsets during the transfer between two consecutive cuts.
    const carry = (1-w)*(1-blend);
    // Let the blade settle slightly behind the hips when changing pace.
    running = MathUtils.damp(running, hero.blend, 21, dt);
    const walk = running * carry;
    const stride = (hero.walk?.drive ?? 0) * carry;
    const rise = (hero.walk?.bounce ?? 0) * carry;
    const low = style === 'katana' || style === 'fork';
    const cast = st.cast == null ? 0 : Math.sin(st.cast*Math.PI);
    const twist = at(3,overhead ? .23 : .20+.34*x);
    hero.torso.rotation.set(w*(overhead ? -.075+.16*k : -.045*y), twist, -.045*x*w);
    hero.head.rotation.y -= twist*.7;
    const extension = 4*k*(1-k);
    hand.set(at(0,overhead ? -.133 : -.214+.28*x)+.018*stride,
      at(1,overhead ? .85-.66*k : .40+.255*y) + breath+.25*cast
        - (low ? .15 : .13)*walk+.05*stride-.012*rise,
      at(2,(overhead ? .43 : .38)+.204*extension) - .055*walk+.12*stride);
    // Keep the off hand clear as the sword passes across the body.
    guard.set(.36+(.085+.046*x)*w, .19+(.21-.075*y)*w+.28*cast, .16-(.14+.111*x)*w);
    const wrist = right(hand, walk);
    if (!hero.spec.bladeRest) left(guard, hero.blend*carry*(1-cast));
    const yaw = at(4,overhead ? -.17 : x*(stance.arc*.5-.47)-.17)
      + (low ? .085 : .23)*walk + .054*stride;
    // Recover the longer hooked point a little earlier above the floor.
    const overheadPitch = 1.34-(style==='hook' ? 1.55 : 1.61)*k;
    const pitch = at(5,overhead ? overheadPitch : .17+.52*y+.2*stance.tilt)
      + (low ? -.135 : .062)*walk + .104*stride - .026*rise + breath;
    axis.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch));
    face.set(Math.cos(yaw), 0, -Math.sin(yaw));
    face.applyAxisAngle(axis, at(6,roll));
    edge.crossVectors(face, axis);
    rotation.setFromRotationMatrix(basis.makeBasis(face, axis, edge));
    hero.socket.quaternion.copy(wrist).invert().multiply(rotation);
    hero.held.quaternion.identity();
  };
}

// The brass goes over the curled fingers. Keep it rigid relative to the hand,
// including in recovery, when ordinary weapons would roll in the socket.
export function fistGrip(hero) {
  const [right, left] = armSolvers(hero);
  const target = new Vector3(), guard = new Vector3();
  const arms = hero.held ? null : [hero.armL,hero.elbowL,hero.armR,hero.elbowR];
  const rest = arms?.map(()=>new Quaternion());
  return function pose(st, breath, dt) {
    // With empty hands the arms swing freely until an attack begins.
    if (arms) {
      const ready = st.swing != null;
      hero.punchGuard = MathUtils.damp(hero.punchGuard || 0,ready ? 1 : 0,ready ? 30 : 16,dt);
      if (hero.punchGuard < .001) return;
      for (let i=0;i<arms.length;i++) rest[i].copy(arms[i].quaternion);
    }
    const step = st.swingStep || 0;
    const p = st.swing ?? 0;
    const wind = smooth(p / CONFIG.MELEE_START);
    const hit = (CONFIG.MELEE_START + CONFIG.MELEE_END) / 2;
    const release = smooth((p - CONFIG.MELEE_START) / (hit - CONFIG.MELEE_START));
    const recover = smooth((p - hit) / (.92 - hit));
    const load = wind * (1 - release);
    const strike = release * (1 - recover);
    const arc = 4 * release * (1 - release);
    const cast = st.cast == null ? 0 : Math.sin(st.cast * Math.PI);
    const walk = 1 - Math.max(load,strike);
    const guardShift = (hero.walk?.drive ?? 0)*walk;
    const bob = breath - .025*(hero.walk?.bounce ?? 0)*walk;
    // Straight, crossing hook, rising uppercut. Keep the opposite glove high.
    target.set(-.257+.023*guardShift, .52 + bob+.047*guardShift, .396+.066*guardShift);
    if (step === 0) {
      target.x -= .09 * load - .069 * strike;
      target.y += .025 * strike;
      target.z += .29 * strike - .092 * load;
    } else if (step === 1) {
      target.x += .274 * strike - .258 * load - .12 * arc;
      target.y += .062 * arc;
      target.z += .178 * strike - .04 * load + .145 * arc;
    } else {
      target.x += .112 * strike - .09 * load;
      target.y += .256 * strike - .348 * load;
      target.z += .105 * strike - .072 * load + .083 * arc;
    }
    const twist = (.16 - .25 * load + (step === 1 ? .38 : .19) * strike) * (hero.punchGuard ?? 1);
    hero.torso.rotation.set(-.06 * load + .08 * strike, twist, 0);
    hero.head.rotation.y -= twist * .8;
    target.y += cast * .29;
    guard.set(.256+.023*guardShift, .625 + bob + cast * .24-.046*guardShift, .412 - .026 * strike-.074*guardShift);
    right(target, hero.blend*walk);
    left(guard, hero.blend*walk);
    if (arms) {
      for (let i=0;i<arms.length;i++) arms[i].quaternion.slerp(rest[i],1-hero.punchGuard);
      return;
    }
    hero.socket.rotation.set(0, 0, Math.PI);
    hero.held.quaternion.identity();
  };
}

// Positions relative to the torso. Rifles tuck the butt against the right
// shoulder. The heavier receivers are carried at belt height between shots.
const gunStances = {
  rifle:    {turn:.58, down:-.27, x:-.155, z:.314, low:.28, high:.435, kick:.043, climb:.066},
  shotgun:  {turn:.61, down:-.29, x:-.160, z:.304, low:.26, high:.415, kick:.075, climb:.104},
  launcher: {turn:.33, down: .14, kick:.036, climb:.060},
  rotary:   {turn:.67, down:-.13, x:-.228, z:.263, low:.31, high:.410, kick:.024, climb:.026},
  bfg:      {turn:.67, down:-.15, x:-.210, z:.285, low:.20, high:.302, kick:.069, climb:.074},
  // Keep the induction housing and support hand forward of the visor.
  gravity:  {turn:.60, down:-.20, x:-.064, z:.392, low:.21, high:.249, kick:.026, climb:.04},
  blaster:  {turn:.57, down:-.19, x:-.147, z:.337, low:.28, high:.410, kick:.045, climb:.060}
};

export function gunGrip(hero, notes) {
  const stance = gunStances[notes?.gunPose];
  if (!stance || !notes.supportPoint) return null;
  const offhand = new Vector3().fromArray(JSON.parse(notes.supportPoint));
  const palms = pairedGrip(hero);
  const trigger = new Vector3(), support = new Vector3();
  const forward = new Vector3(), side = new Vector3(), down = new Vector3();
  const rotation = new Quaternion(), basis = new Matrix4();
  const shoulder = notes.gunPose === 'launcher';
  let ready = 0;
  return function pose(st, breath, dt) {
    const firing = st.swing != null;
    const target = st.aim || firing ? 1 : 0;
    // Settle smoothly back to carry after the last shot. The first shot must
    // line up immediately because projectiles leave on the attack tick.
    ready = firing ? 1 : MathUtils.damp(ready, target, target ? 23 : 9, dt);
    const p = st.swing ?? 1;
    const recoil = smooth(p/.095) * (1 - smooth((p-.095)/.39));
    const walk = (hero.blend || 0) * (1-ready);
    const stride = (hero.walk?.drive ?? 0) * (1-ready);
    const rise = (hero.walk?.bounce ?? 0) * (1-ready);
    const lift = st.cast == null ? 0 : Math.sin(st.cast*Math.PI);
    const low = ['rotary','bfg','gravity'].includes(notes.gunPose);
    const t = stance.turn + .033*stride;
    const yaw = t + (1-ready)*(shoulder ? .035 : .24)
      + (shoulder ? 0 : low ? .074 : -.108)*walk + .024*stride;
    const pitch = (1-ready)*(stance.down + breath) + stance.climb*recoil + .18*lift
      + (shoulder ? .15 : low ? .197 : .225)*walk + .034*stride - .016*rise;
    hero.torso.rotation.set(0, -t, 0);
    hero.head.rotation.y += t * (shoulder ? .79 : .9);
    forward.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch));
    side.set(Math.cos(yaw), 0, -Math.sin(yaw));
    down.crossVectors(side, forward);
    rotation.setFromRotationMatrix(basis.makeBasis(side, forward, down));
    if (shoulder) {
      // Pivot at the underside of the pad, 19 cm aft of the trigger grip.
      trigger.copy(hero.armR.position);
      trigger.x -= .106;
      trigger.y += .159;
      trigger.addScaledVector(forward, .19).addScaledVector(down, .09);
    } else {
      trigger.set(stance.x-.018*stride, MathUtils.lerp(stance.low, stance.high, ready)
        + (low ? .036 : .111)*walk + breath + .022*stride - .022*rise + .095*lift,
        stance.z + (low ? .031 : .012)*walk + .022*stride);
    }
    trigger.addScaledVector(forward, -stance.kick*recoil);
    support.copy(offhand).applyQuaternion(rotation).add(trigger);
    const right = palms(trigger, support, walk);
    hero.socket.quaternion.copy(right).invert().multiply(rotation);
    hero.held.quaternion.identity();
  };
}
