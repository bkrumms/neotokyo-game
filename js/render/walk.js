import { Bone, MathUtils, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';

const turn = 2 * Math.PI;
const ankleY = .17;
const stride = 2.98; // rig units travelled from left heel strike to left heel strike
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

// A planted boot travels backwards relative to its moving hip. On recovery
// the heel folds up behind the knee before the toe comes through for landing.
// Each knot is cycle time, fore/aft ground position, clearance, toe pitch.
const keys = [
  [0,      .435, 0,   -.17],
  [.065,   .435-stride*.065, 0, 0],
  [.204,   .435-stride*.204, 0, 0],
  [.314,   .435-stride*.314, 0, .44],
  [.41,   -.672, .105,.79],
  [.525,  -.627, .156,.95],
  [.65,   -.302, .148,.54],
  [.77,    .113, .12, .09],
  [.89,    .451, .072,-.21],
  [.951,   .502, .03,-.245],
  [1,      .435, 0,   -.17],
];

function sample(index, t, column) {
  const a = keys[index], b = keys[index+1];
  const before = keys[index-1] || keys.at(-2), after = keys[index+2] || keys[1];
  const len = b[0]-a[0], f = (t-a[0])/len;
  const v1 = (b[column]-before[column]) / (b[0]-before[0]+(index===0?1:0));
  const v2 = (after[column]-a[column]) / (after[0]-a[0]+(after[0]<a[0]?1:0));
  return MathUtils.lerp(a[column],b[column],f*f*(3-2*f)) +
    f*(1-f)*len*((1-f)*v1-f*v2);
}

const desired = new Quaternion(), right = new Vector3(1,0,0);
const thigh = Math.hypot(.43,.012), shin = Math.hypot(.54-ankleY,.012);
const upperRest = Math.atan2(.012,.43), lowerRest = Math.atan2(.012,.54-ankleY);
const acos = n => Math.acos(MathUtils.clamp(n,-1,1));

function placeFoot(hero, side, sign, cycle, weight) {
  const leg = hero['leg'+side], knee = hero['knee'+side], foot = hero['ankle'+side];
  const m = hero.blend, idle = 1-m;
  const {forward, lateral, sprint} = hero.walk;
  // A longer stride needs a shorter stance phase to keep the boot planted.
  const stance = .314/(1+.23*sprint);
  cycle = cycle <= stance ? cycle*.314/stance : .314+(cycle-stance)*.686/(1-stance);
  let i = 0;
  while (keys[i+1][0] < cycle) i++;
  const travel = cycle <= .314 ? .435 - stride * cycle : sample(i,cycle,1);
  const pitch = sample(i,cycle,3) * forward;
  // Roll around the sole's contact edge, rather than pushing it into the floor.
  const edge = pitch > 0 ? .296 : -.16;
  const raise = Math.max(0, sample(i,cycle,2))*(1-.26*weight+.85*sprint);
  const lift = ankleY*Math.cos(pitch) + edge*Math.sin(pitch) + raise;
  const z = travel*forward + ankleY*Math.sin(pitch) + edge*(1-Math.cos(pitch));
  const x = sign*(.018+.113*Math.abs(lateral)) + travel*lateral*.31 - hero.hips.position.x;
  const down = hero.hips.position.y - .03 - lift;
  const d = Math.hypot(x,down,z);
  const a = acos((thigh*thigh + d*d - shin*shin)/(2*thigh*d));
  const b = acos((d*d - thigh*thigh - shin*shin)/(2*thigh*shin));
  const angle = -Math.atan2(z,Math.hypot(x,down))-a+upperRest;
  leg.rotation.set(angle*m, sign*.08*idle, sign*.054*idle + m*Math.atan2(x,down), 'ZXY');
  knee.rotation.set(.04*idle + m*(b-upperRest-lowerRest),0,0);
  desired.setFromAxisAngle(right, pitch*m);
  foot.quaternion.multiplyQuaternions(leg.quaternion,knee.quaternion).invert().multiply(desired);
  if (idle) foot.quaternion.slerp(identity,idle);
}
const identity = new Quaternion();

export function walkCycle(hero, st, dt, breath) {
  const gait = hero.walk;
  const moving = st.moving && !st.dead;
  gait.sprint = MathUtils.damp(gait.sprint || 0, moving && st.sprinting ? 1 : 0, 13, dt);
  const weight = gait.weight;
  hero.blend = MathUtils.damp(hero.blend,moving?1:0,moving?16:14,dt);
  if (!moving && hero.blend < .001) hero.blend=0;
  const m = hero.blend;
  if (moving) {
    const advance = st.distance == null ? dt*(st.rate || 12.3) :
      turn*st.distance/(stride*(1+.23*gait.sprint)*hero.rig.scale.z);
    hero.phase = (hero.phase+advance)%turn;
    const side = st.lateral || 0;
    gait.lateral = MathUtils.damp(gait.lateral,side,18,dt);
    gait.forward = MathUtils.damp(gait.forward,st.forward ?? 1,18,dt);
  }
  const cycle = hero.phase / turn;
  // The hands follow the opposite foot, even when backing away. Let the
  // forearm trail the upper arm briefly through each change of direction.
  gait.drive = Math.cos(hero.phase-.19)*m*gait.forward;
  gait.follow = Math.cos(hero.phase-.51)*m*gait.forward;
  gait.bounce = -Math.cos(2*hero.phase-1.37)*m;
  hero.hips.rotation.y = 0;
  hero.hips.position.z = 0;
  hero.hips.position.x = .02*m*Math.sin(hero.phase+.7);
  hero.hips.position.y = 1 + breath*.6*(1-m) - (.079+.027*weight+.019*gait.sprint)*m +
    (.03-.01*weight+.025*gait.sprint)*gait.bounce;
  placeFoot(hero,'L', 1,cycle,weight);
  placeFoot(hero,'R',-1,(cycle+.5)%1,weight);
}

// The grip solvers place the palms in chest space. Add locomotion to the
// chest afterwards so both hands, the weapon and its sights stay together.
export function followStride(hero, st) {
  const {drive,bounce,weight,lateral} = hero.walk;
  const m=hero.blend;
  const firing = hero.ranged && (st.aim || st.swing != null);
  const attack = st.swing == null ? 0 : MathUtils.smoothstep(Math.min(st.swing,1-st.swing),0,.15);
  const carry = firing ? 0 : (1-attack)*(st.cast == null ? 1 : 0);
  const lean = ((.09+.033*weight+.14*hero.walk.sprint)*m-.012*bounce)*carry;
  const twist = (.076-.043*weight)*drive*carry;
  const bank = (.015*drive-.062*m*lateral)*carry;
  hero.torso.rotation.x += lean;
  hero.torso.rotation.y += twist;
  hero.torso.rotation.z += bank;
  hero.head.rotation.x -= lean*.83;
  hero.head.rotation.y -= twist*.84;
  hero.head.rotation.z -= bank*.88;
}
