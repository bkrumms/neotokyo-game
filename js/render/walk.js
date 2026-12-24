import { Bone, MathUtils, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';

const turn = 2 * Math.PI;
const ankleY = .17;
const fittedBoots = new WeakMap();

// The exported Citizen has no ankle bones. Add them to the live skeleton,
// blending the instep into the cuff without changing the cached outfit meshes.
function boots(geometry, skeleton) {
  if (fittedBoots.has(geometry)) return fittedBoots.get(geometry);
  const { position, skinIndex, skinWeight } = geometry.attributes;
  let out;
  for (let i = 0; i < position.count; i++) {
    const h = position.getY(i);
    if (h >= .29) continue;
    const joint = skinIndex.getX(i);
    const name = skeleton.bones[joint]?.name;
    if (name !== 'kneeL' && name !== 'kneeR') continue;
    if (!out) {
      out = geometry.clone();
      out.userData.cached = true;
    }
    const foot = skeleton.bones.length + (name === 'kneeL' ? 0 : 1);
    const weight = 1 - MathUtils.smoothstep(h, .16, .29);
    out.attributes.skinIndex.setXYZW(i, foot, joint, 0, 0);
    out.attributes.skinWeight.setXYZW(i, weight, 1 - weight, 0, 0);
  }
  fittedBoots.set(geometry, out || geometry);
  return out || geometry;
}

export function fitBoots(hero) {
  const ankles = ['L','R'].map(side => {
    const joint = new Bone();
    joint.name = 'ankle' + side;
    joint.position.set(side === 'L' ? .01 : -.01, ankleY - .54, -.012);
    hero['knee'+side].add(joint);
    hero[joint.name] = joint;
    return joint;
  });
  const bound = new Map();
  hero.rig.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const source = mesh.skeleton;
    const geometry = boots(mesh.geometry, source);
    if (geometry === mesh.geometry) return;
    if (!bound.has(source)) {
      const extra = ankles.map(joint => {
        const parent = source.bones.indexOf(joint.parent);
        const {x,y,z} = joint.position;
        return new Matrix4().makeTranslation(-x,-y,-z).multiply(source.boneInverses[parent]);
      });
      bound.set(source, new Skeleton([...source.bones,...ankles], [...source.boneInverses,...extra]));
    }
    mesh.geometry = geometry;
    mesh.skeleton = bound.get(source);
  });
}

const {clamp, damp, lerp, smoothstep} = MathUtils;
const pitchAxis = new Vector3(1,0,0);
const reach = new Vector3(), joint = new Vector3(), rest = new Vector3();
const upper = new Quaternion(), lower = new Quaternion(), sole = new Quaternion();
const leftFoot = new Vector3(), rightFoot = new Vector3();

// A heel contact, weight transfer and push from the toes. Both roll points
// stay on the ground. In the air, brake the trailing foot and reach past
// the next footprint, matching the speed of the floor again on touchdown.
function step(hero, side, cycle, foot) {
  const {forward, lateral, stride, sprint, pace, weight} = hero.walk;
  const across = lateral*lateral*(2-Math.abs(lateral));
  const span = (.46 + .034*pace + .01*sprint) / (1 + 1.38*across);
  const stance = Math.min(.59, 2*span/stride);
  const half = .5*stance*stride;
  const swing = clamp((cycle-stance)/(1-stance),0,1);
  // Reversing starts on the ball of the foot, then rolls onto the heel.
  const phase = forward < 0 ? 1-swing : swing;
  const plant = forward < 0 ? 1-cycle/stance : cycle/stance;
  let travel = half - cycle*stride;
  if (cycle>stance) {
    // Zero slope on the middle curve. The end terms add just the
    // backward velocity needed to meet the floor without sliding.
    const t = swing - (.024+.04*sprint)*forward*16*(swing*(1-swing))**2;
    const brake = 4 + 2*pace + 2*sprint + 10*across;
    travel = half*(2*smoothstep(t,0,1)-1)
      + (stride-2*half)*(t**brake*(1-t)-t*(1-t)**brake);
  }
  travel -= .108*forward;
  const arrival = cycle<=stance ? plant : -(1-phase)*(1-stance)/stance;
  const heel = (-.365 + .055*sprint)*(1-smoothstep(arrival,-.16,.305));
  const toe = .742 + .048*sprint;
  let pitch;
  if (cycle<=stance) {
    pitch = heel + toe*smoothstep(plant,.47,1.16);
  } else {
    const roll = toe*smoothstep(1+phase*(1-stance)/stance,.47,1.16);
    const tuck = (-.09+.17*pace+.373*sprint)*smoothstep(phase,0,.29);
    pitch = lerp(roll+tuck,heel,smoothstep(phase,.28,.925));
  }
  // Grow the step more slowly than the arm swing. A linear blend of
  // ankle height would bend a straight knee abruptly on the first frame.
  const m=hero.blend**2;
  pitch *= Math.abs(forward)*m;
  const lift = (.054+.041*pace+.111*sprint)*(1-.19*weight)*(1-.24*across);
  const airborne = Math.sin(Math.PI*phase)**2;
  const rise = lift*airborne*(1+.46*forward*Math.cos(Math.PI*swing))*m;
  const edge = pitch>0 ? .296 : -.16;
  const roll = Math.sin(pitch);
  const x = side*(.013+half*across) + travel*lateral*hero.rig.scale.z/hero.rig.scale.x;
  const z = lerp(-.014,travel*forward,m) + ankleY*Math.sin(pitch) + edge*(1-Math.cos(pitch));
  // The midpoint and half-length of the sole let the pivot pass smoothly
  // from toe to heel in the air. At contact this reduces to edge*sin(pitch).
  const y = ankleY*Math.cos(pitch) + .068*roll + .228*Math.hypot(roll,airborne*.16*m*Math.abs(forward)) + rise;
  foot.set(lerp(side*.075,x,m)-hero.hips.position.x,y,z);
  loadLeg(hero.hips.position.y,foot,airborne*m,pace,sprint,m);
  return pitch;
}

// Solve in rig space, including the sideways offsets in the bind pose.
// The knee folds forward even when sidestepping and the boot can articulate
// independently of the shin. Leave a little bend near full extension.
function placeFoot(hero, side, sign, target, pitch) {
  const leg=hero['leg'+side], knee=hero['knee'+side], foot=hero['ankle'+side];
  const m=smoothstep(hero.blend,0,.15);
  leg.rotation.set(0,sign*.08,sign*.054,'ZXY');
  knee.rotation.set(.04,0,0);
  foot.quaternion.identity();
  if (!m) return;
  reach.copy(target);
  reach.y -= hero.hips.position.y + leg.position.y;
  const a=knee.position.length(), b=foot.position.length();
  const distance=reach.length();
  reach.divideScalar(distance);
  const along=(a*a-b*b+distance*distance)/(2*distance);
  joint.set(sign*.12+.18*hero.walk.lateral,0,1);
  joint.addScaledVector(reach,-joint.dot(reach)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(reach,along);
  upper.setFromUnitVectors(rest.copy(knee.position).normalize(),joint.normalize());
  lower.setFromUnitVectors(rest.copy(foot.position).normalize(),
    reach.multiplyScalar(distance).addScaledVector(joint,-a).normalize());
  leg.quaternion.slerp(upper,m);
  knee.quaternion.slerp(upper.invert().multiply(lower),m);
  sole.setFromAxisAngle(pitchAxis,pitch);
  foot.quaternion.slerp(lower.invert().multiply(sole),m);
}

// A soft limit avoids snapping the knee straight on the last few frames
// before contact. Allow the boot to arc upwards at the ends of its reach.
function loadLeg(height, foot, flight, pace, sprint, m) {
  const extension = .8 - .006*m - (.094+.072*pace+.088*sprint)*flight;
  const limit = .03 + foot.y + Math.sqrt(Math.max(.01,extension**2-foot.x**2-foot.z**2));
  const over = height-limit;
  const width = .003+m*(.018+.027*pace+.027*sprint)+.085*flight;
  const soften = Math.max(0,width-Math.abs(over));
  foot.y += Math.max(0,over) + soften*soften/(4*width);
}

export function walkCycle(hero, st, dt, breath) {
  const gait=hero.walk, moving=st.moving && !st.dead;
  const first=hero.blend===0;
  gait.motion=clamp((gait.motion ?? hero.blend)+dt*(moving?5.85:-5.1),0,1);
  hero.blend=smoothstep(gait.motion,0,1);
  const m=hero.blend, weight=gait.weight;
  if (moving) {
    const distance=(st.distance ?? 0)/hero.rig.scale.z;
    const speed=distance>0 && dt>0 ? distance/dt : gait.speed ?? 5.86;
    gait.speed=first ? speed : damp(gait.speed ?? speed,speed,12,dt);
    gait.pace=smoothstep(gait.speed,1.65,5.65);
    // Ease stride length through a pace change without restarting a step.
    gait.sprint=damp(gait.sprint,st.sprinting?1:0,8,dt);
    gait.stride=1.75+1.65*gait.pace+1.2*gait.sprint;
    const advance=st.distance==null ? dt*(st.rate || 11) : turn*distance/gait.stride;
    hero.phase=(hero.phase+advance)%turn;
    if (dt>0) gait.rate=advance/dt;
    const side=st.lateral || 0, forward=st.forward ?? 1;
    // Filter the direction twice to ease into a sharp turn as well as out
    // of it, particularly when the player pivots to aim across the stride.
    gait.side=first ? side : damp(gait.side ?? gait.lateral,side,17,dt);
    gait.ahead=first ? forward : damp(gait.ahead ?? gait.forward,forward,17,dt);
    gait.lateral=first ? side : damp(gait.lateral,gait.side,22,dt);
    gait.forward=first ? forward : damp(gait.forward,gait.ahead,22,dt);
  } else if (m) {
    // Let the lifted heel finish its arc while the weight settles.
    gait.rate=damp(gait.rate || 0,0,17,dt);
    hero.phase=(hero.phase+gait.rate*dt)%turn;
  } else gait.sprint=0;

  const {sprint,pace,forward,lateral}=gait;
  const firing=hero.ranged && (st.aim || st.swing!=null);
  gait.aim=firing ? 1 : damp(gait.aim || 0,0,12,dt);
  const cycle=hero.phase/turn;
  const shift=Math.sin(hero.phase+.34);
  gait.drive=Math.cos(hero.phase+.13+.24*sprint)*m*forward;
  gait.follow=Math.cos(hero.phase-.3+.13*sprint)*m*forward;
  gait.bounce=-Math.cos(2*hero.phase-1.06-.32*sprint)*m;
  hero.hips.rotation.y=0;
  hero.hips.position.z=0;
  hero.hips.position.x=(.037-.013*sprint)*m*m*shift;
  const standing=1+breath*.6;
  hero.hips.position.y=lerp(standing,.936-.024*weight-.024*sprint-.083*Math.abs(lateral),m*m)
    + (.021+.009*pace+.022*sprint-.01*weight)*gait.bounce*m;
  let left=0,right=0;
  if (m) {
    left=step(hero,1,cycle,leftFoot);
    right=step(hero,-1,(cycle+.5)%1,rightFoot);
  }
  placeFoot(hero,'L',1,leftFoot,left);
  placeFoot(hero,'R',-1,rightFoot,right);
}

// The grip solvers place the palms in chest space. Add locomotion to the
// chest afterwards so both hands, the weapon and its sights stay together.
export function followStride(hero, st) {
  const {drive,bounce,weight,lateral,sprint,forward}=hero.walk;
  const m=hero.blend;
  const attack=st.swing==null ? 0 : smoothstep(Math.min(st.swing,1-st.swing),0,.15);
  const cast=st.cast==null ? 0 : Math.sin(st.cast*Math.PI);
  const carry=1-Math.max(attack,hero.plant || 0,cast,hero.ranged ? hero.walk.aim : 0);
  const lean=((.074+.196*sprint)*m*forward+.046*m*weight-.018*bounce)*carry;
  const twist=(.115+.048*sprint-.066*weight)*drive*carry;
  const bank=(.032*drive-(.104+.057*sprint)*m*lateral)*carry;
  hero.torso.rotation.x+=lean;
  hero.torso.rotation.y+=twist;
  hero.torso.rotation.z+=bank;
  hero.head.rotation.x-=lean*.8;
  hero.head.rotation.y-=twist*.81;
  hero.head.rotation.z-=bank*.9;
}
