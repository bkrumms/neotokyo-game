// Two palm targets on a single rigid haft. All calculations are in torso space
// so turning, widening the character and planting the feet move both grips together.
import {Vector3, Quaternion, Matrix4, MathUtils} from 'three';
import {whipGrip} from './whip.js';
import {strikeBody, strikeSequence} from './melee.js';

const smooth = t => MathUtils.smoothstep(t, 0, 1);
const {lerp,smoothstep}=MathUtils;

function armSolvers(hero, soften=false) {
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
      let d = Math.max(.001, reach.length());
      reach.divideScalar(d);
      // A free striking arm keeps a small bend at the end of its reach.
      // Rigid two-hand grips handle the same limit on the shared handle.
      const threshold=upper+lower-.04;
      if (soften && d>threshold) {
        d=threshold+.037*(1-Math.exp((threshold-d)/.037));
        hand.copy(arm.position).addScaledVector(reach,d);
      }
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
function pairedGrip(hero, cushion=0) {
  const arms = armSolvers(hero);
  const reach = hero.elbowR.position.length() + hero.socket.position.length() - .002;
  function clearance(hand, shoulder) {
    const x = hand.x - shoulder.x, y = hand.y - shoulder.y;
    return hand.z - shoulder.z - Math.sqrt(Math.max(0, reach*reach - x*x - y*y));
  }
  return (right, left, walk) => {
    const limit = Math.max(clearance(right,hero.armR.position), clearance(left,hero.armL.position));
    // Ease into full extension so the elbow doesn't lock in a single frame.
    const back = Math.abs(limit)<cushion ? (limit+cushion)**2/(4*cushion) : Math.max(0,limit);
    right.z -= back;
    left.z -= back;
    // The off hand reaches across the chest. Keep more elbow clearance
    // on that side than on the trigger or pommel side.
    const rotation = arms[0](right, walk*.56);
    arms[1](left, walk*.21);
    return rotation;
  };
}

// The palm leads the point through the target. Extend in the middle of
// the arc and fold the elbow again as the tip runs out to the far side.
function cut(step, p, mass, stance) {
  const t=p-(CONFIG.MELEE_START+CONFIG.MELEE_END)/2;
  const side=step===1 || step===4 ? -1 : 1;
  const overhead=step===2, rising=step>2;
  const body=strikeBody(t,side,overhead,rising,mass);
  const sweep=smoothstep(t,-.242,.188);
  const snap=smoothstep(t,-.214+.024*mass,.238);
  const extend=4*sweep*(1-sweep);
  const trail=smoothstep(t,.042,.324);
  const x=side*(2*sweep-1), y=(rising ? 1 : -1)*(2*sweep-1);
  const point=side*(2*snap-1);
  if (!stance) {
    // Draw a long handle in to the belt, then lift the pommel on the check.
    body.turn+=overhead ? .036 : -.055;
    return {...body,
      x:overhead ? .035-.097*sweep : .108*x-.029,
      y:overhead ? .723-.408*sweep+.065*trail : .49+.151*y+.048*trail,
      z:(overhead ? .467 : .436)+.13*extend-.045*trail,
      yaw:overhead ? -.045-.81*body.turn : .047+(.85+.052*mass)*point,
      pitch:overhead ? 1.267-(1.407-.063*mass)*snap :
        .565-(.83-.082*mass)*snap+.034*trail,
      // Present the narrow profile to the helmet until the hands drive
      // forward, then square the edge into the chop.
      lift:overhead ? .05 : side>0 ? 1.55 : .49,
      roll:overhead ? -1.27*(1-sweep) : side*(1.21-.12*trail)
    };
  }
  body.turn+=.225;
  // Keep the overhead in a vertical plane while the right shoulder comes
  // forward. Use the opposite edge on the way up to spare a full wrist turn.
  const short=stance.short;
  const spread=short ? .241 : .302;
  const roll=side*(rising ? -1 : 1);
  return {...body,
    x:overhead ? -.343+.069*sweep : -.219+spread*x,
    y:overhead ? .847-.649*sweep+.058*trail :
      .445+(short ? .207 : .245)*y+.035*extend+.035*trail,
    z:overhead ? .558+.098*extend-.175*sweep :
      .4+(short ? .242 : .192)*extend+(stance.reach || .1)*smoothstep(x,-.2,1)-.022*trail,
    yaw:overhead ? -.13-.89*body.turn : -.22+stance.arc*point,
    pitch:overhead ? 1.63-1.87*snap+.06*trail :
      .237+stance.tilt+(rising ? 1 : -1)*.574*(2*snap-1)+.047*trail,
    roll:overhead ? -.09 : roll*(.82+.24*extend-.1*trail),
    guard:overhead ? .25 : x,
    lift:overhead ? .26 : y
  };
}

function turnChest(hero, yaw) {
  hero.torso.rotation.set(0,yaw,0);
  hero.head.rotation.y-=yaw*.81;
}

export function heavyGrip(hero, separation, style) {
  const palms = pairedGrip(hero,.079), hand = new Vector3(), support = new Vector3();
  const mid = new Vector3(), axis = new Vector3(), face = new Vector3(), edge = new Vector3();
  const basis = new Matrix4(), rotation = new Quaternion();
  const mass = style === 'buster' ? 1 : style === 'charge' ? .8 : .45;
  const sequence=strikeSequence(hero,3,(step,p)=>cut(step,p,mass));
  return function pose(st, breath, dt) {
    const strike=sequence(st,dt), w=strike?.weight || 0;
    const walk = (hero.blend || 0) * (1-w);
    const stride = (hero.walk?.drive ?? 0) * (1-w);
    const rise = (hero.walk?.bounce ?? 0) * (1-w);
    turnChest(hero,w*(strike?.turn || 0));
    const carry = st.pose === 'show' ? .81 : style === 'buster' ? .55 : .69;
    const high = style === 'red';
    const a = lerp(1.17,strike?.yaw || 0,w) - (high ? .39 : .16)*walk - .057*stride;
    // Pass through a raised guard on the way across the body. A straight
    // swing out of carry would outrun the actual blow on a long weapon.
    const b = lerp(carry+breath,strike?.pitch || 0,w) + (strike?.lift || 0)*w*(1-w)
      + (high ? .32 : style === 'buster' ? .18 : -.10)*walk + .038*stride - .025*rise;
    axis.set(Math.sin(a)*Math.cos(b), Math.sin(b), Math.cos(a)*Math.cos(b));
    mid.set(lerp(-.036,strike?.x || 0,w),lerp(.335,strike?.y || 0,w)+breath+.024*stride,
      lerp(.395,strike?.z || 0,w)+.32*w*(1-w));
    mid.x -= .05*walk + .032*stride;
    mid.y += (high ? .082 : .032)*walk - .016*rise;
    mid.z += .038*walk + .027*stride;
    if (st.cast != null) mid.y += .32 * Math.sin(Math.min(1, st.cast) * Math.PI);
    const right = palms(hand.copy(mid).addScaledVector(axis, -separation/2),
      support.copy(mid).addScaledVector(axis, separation/2), walk);
    face.set(Math.cos(a), 0, -Math.sin(a));
    face.applyAxisAngle(axis,lerp(-.22,strike?.roll || 0,w));
    edge.crossVectors(face, axis);
    rotation.setFromRotationMatrix(basis.makeBasis(face, axis, edge));
    hero.socket.quaternion.copy(right).invert().multiply(rotation);
    hero.held.quaternion.identity();
  };
}

// The short knife and improvised club use the same mechanics over three
// shorter strokes. All six full-length blades continue into both rising cuts.
const bladeStances = {
  master: {yaw:-.86, pitch:.79, arc:.70, tilt:.034},
  sword:  {yaw:-.95, pitch:.64, arc:.66, tilt:.012},
  katana: {yaw:-.66, pitch:.32, arc:.84, tilt:-.014},
  light:  {yaw:-.74, pitch:.86, arc:.79, tilt:.042},
  fork:   {yaw:-.59, pitch:.31, arc:.63, tilt:-.018, reach:.167},
  hook:   {yaw:-.93, pitch:.58, arc:.71, tilt:.069},
  knife:  {yaw:-.68, pitch:.42, arc:.53, tilt:-.17, short:true},
  club:   {yaw:-.76, pitch:.75, arc:.74, tilt:.064, short:true}
};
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
  const [right, solve] = armSolvers(hero,true);
  const left = guardArm(hero, solve);
  if (style==='whip') return whipGrip(hero,[right,left]);
  const hand = new Vector3(), guard = new Vector3(), axis = new Vector3();
  const face = new Vector3(), edge = new Vector3(), basis = new Matrix4();
  const rotation = new Quaternion();
  const rest = hero.spec?.bladeRest || [-.39,.235,.305,0,stance.yaw,stance.pitch,-.19];
  const sequence=strikeSequence(hero,stance.short ? 3 : 5,(step,p)=>cut(step,p,0,stance));
  let running = 0;
  return function pose(st, breath, dt = 1/60) {
    const strike=sequence(st,dt), w=strike?.weight || 0;
    const carry = 1-w;
    running = MathUtils.damp(running, hero.blend, 21, dt);
    const walk = running * carry;
    const stride = (hero.walk?.drive ?? 0) * carry;
    const rise = (hero.walk?.bounce ?? 0) * carry;
    const low = style === 'katana' || style === 'fork';
    const cast = st.cast == null ? 0 : Math.sin(st.cast*Math.PI);
    turnChest(hero,lerp(rest[3],strike?.turn || 0,w));
    hand.set(lerp(rest[0],strike?.x || 0,w)+.018*stride,
      lerp(rest[1],strike?.y || 0,w)+breath+.25*cast
        - (low ? .15 : .13)*walk+.05*stride-.012*rise,
      lerp(rest[2],strike?.z || 0,w) + .43*w*carry - .055*walk+.12*stride);
    // Retract the free hand behind the guard before the blade crosses it.
    const sweep=strike?.guard || 0;
    guard.set(.36+(.079+.044*sweep)*w,
      .19+(.296-.076*(strike?.lift || 0))*w+.28*cast,.16+(.131-.111*sweep)*w);
    const wrist = right(hand, walk);
    if (!hero.spec?.bladeRest) left(guard, walk*(1-cast));
    // Roll the tip around the outside of the shoulder between cuts.
    // This also keeps the final rising cut flowing into the first diagonal.
    const arc=(strike?.arc || 0)*w;
    const yaw = lerp(rest[4],strike?.yaw || 0,w)+.37*arc*sweep
      + (low ? .085 : .23)*walk + .054*stride;
    const pitch = lerp(rest[5],strike?.pitch || 0,w)+.173*arc
      + (low ? -.135 : .062)*walk + .104*stride - .026*rise + breath;
    axis.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch));
    face.set(Math.cos(yaw), 0, -Math.sin(yaw));
    face.applyAxisAngle(axis,lerp(rest[6],strike?.roll || 0,w));
    edge.crossVectors(face, axis);
    rotation.setFromRotationMatrix(basis.makeBasis(face, axis, edge));
    hero.socket.quaternion.copy(wrist).invert().multiply(rotation);
    hero.held.quaternion.identity();
  };
}

function punch(step,p,bare) {
  const hook=step===1, upper=step===2, side=bare && hook ? -1 : 1;
  const t=p-(CONFIG.MELEE_START+CONFIG.MELEE_END)/2;
  const body=strikeBody(t+.069,side,false,upper);
  const release=smoothstep(t,-.226,hook ? .037 : .009);
  const recover=smoothstep(t,.025,.337);
  const load=1-release, hit=release*(1-recover);
  const arc=4*release*load;
  body.turn=side*(-.153*load+(hook ? .77 : .369)*hit);
  body.hips*=.86-.29*recover;
  body.lean+=.047*hit;
  body.lunge-=.048*recover;
  body.shift*=.67;
  const x=-.25-(hook ? .269 : .098)*load+(hook ? .294 : upper ? .139 : -.019)*hit;
  const y=.516-(upper ? .323 : .025)*load+(upper ? .316 : .066)*hit;
  const z=.399-.127*load+(upper ? .133 : hook ? .126 : .291)*hit;
  const glove=x-.069*arc, height=y+.052*arc, reach=z+(hook ? .189 : .081)*arc;
  const cover=.408-.087*hit;
  // The bare left hand hooks between two right blows. Brass stays on the
  // right fist for all three, while the other glove protects the chin.
  return {...body,
    rx:side>0 ? glove : -.244, ry:side>0 ? height : .636, rz:side>0 ? reach : cover,
    lx:side>0 ? .244 : -glove, ly:side>0 ? .636 : height, lz:side>0 ? cover : reach
  };
}

export function fistGrip(hero) {
  const [right, left] = armSolvers(hero,true);
  const target = new Vector3(), guard = new Vector3();
  const arms = hero.held ? null : [hero.armL,hero.elbowL,hero.armR,hero.elbowR];
  const rest = arms?.map(()=>new Quaternion());
  const sequence=strikeSequence(hero,3,(step,p)=>punch(step,p,!!arms));
  return function pose(st, breath, dt=1/60) {
    const strike=sequence(st,dt), w=strike?.weight || 0;
    if (arms) {
      hero.punchGuard=w;
      if (!w) return;
      for (let i=0;i<arms.length;i++) rest[i].copy(arms[i].quaternion);
    }
    const cast = st.cast == null ? 0 : Math.sin(st.cast * Math.PI);
    const walk=1-w;
    const guardShift = (hero.walk?.drive ?? 0)*walk;
    const bob = breath - .025*(hero.walk?.bounce ?? 0)*walk;
    target.set(lerp(-.257,strike?.rx || 0,w)+.023*guardShift,
      lerp(.52,strike?.ry || 0,w)+bob+.047*guardShift+cast*.29,
      lerp(.396,strike?.rz || 0,w)+.066*guardShift);
    guard.set(lerp(.256,strike?.lx || 0,w)+.023*guardShift,
      lerp(.625,strike?.ly || 0,w)+bob-.046*guardShift+cast*.24,
      lerp(.412,strike?.lz || 0,w)-.074*guardShift);
    turnChest(hero,lerp(arms ? 0 : .16,strike?.turn || 0,w));
    right(target, hero.blend*walk);
    left(guard, hero.blend*walk);
    if (arms) {
      for (let i=0;i<arms.length;i++) arms[i].quaternion.slerp(rest[i],1-w);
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
