// The Citizen and Rook exports have rigid fingertips weighted to the elbow.
// End their skin at the cuff. A separate hand can turn with the actual handle.
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh, Quaternion, Vector3 } from 'three';

const cuffs = new WeakMap();
export function wristGeometry(mesh) {
  const g = mesh.geometry;
  if (cuffs.has(g)) return cuffs.get(g);
  const { position, skinIndex } = g.attributes;
  const elbow = mesh.skeleton.bones.map(b => b.name === 'elbowL' || b.name === 'elbowR');
  // Restrict the cut to primitives with fingers. Leave the metal wrist rings,
  // sleeves and the original cached model untouched.
  // Rook's rigid wrist ring and back-of-hand shell share an armor material.
  const cut = mesh.material.name === 'armor' ? .942 : .970;
  const forearm = i => position.getY(i) < cut && elbow[skinIndex.getX(i)];
  let hasHand = false;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < .91 && forearm(i)) { hasHand = true; break; }
  }
  if (!hasHand) { cuffs.set(g, g); return g; }

  // The dye_gloves primitive includes a single long sleeve ending just above
  // the wrist. Keep its full side walls even where the end bevel crosses .970.
  const idx = g.index.array, kept = [];
  const sleeve = mesh.material.name === 'dye_gloves';
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i+1], c = idx[i+2];
    if (forearm(a) || forearm(b) || forearm(c)) {
      if (!sleeve || Math.max(position.getY(a), position.getY(b), position.getY(c)) < 1.04) continue;
    }
    kept.push(a,b,c);
  }
  const out = new BufferGeometry();
  for (const [key, attribute] of Object.entries(g.attributes)) out.setAttribute(key,attribute);
  out.setIndex(kept);
  out.userData.cached = true;
  cuffs.set(g, out);
  return out;
}

// Local +X is the back of the hand, +Y runs from wrist to knuckles, and
// +Z points along the held shaft toward the index finger. Measurements in mm.
function sculpt(spec, grip) {
  const pos = [], colors = [], indices = [];
  const bare = !!spec.hands;
  const dye = new Color(spec.hands || spec.gloves).multiplyScalar(bare ? 1 : 1.17);
  const shade = k => dye.clone().multiplyScalar(k);
  const seam = shade(bare ? .76 : .15);
  const pad = shade(bare ? 1.16 : 1.55);
  const rim = bare ? shade(1.2) : new Color(spec.trim || '#deb36a');
  const hide = bare ? dye : shade(.53).lerp(new Color('#201e29'),.5);
  const profile = [[1,0],[.85,.75],[0,1],[-.85,.75],[-1,0],[-.85,-.75],[0,-1],[.85,-.75]];

  // A ring sweep with a fixed binormal keeps each finger's width while it
  // bends around a shaft. Pinched darker rings mark the flexion creases.
  function sweep(rows, tone, axis = new Vector3(0,0,1)) {
    const base = pos.length/3;
    const path = rows.map(([x,y,z]) => new Vector3(x,y,z));
    for (let i = 0; i < rows.length; i++) {
      const [,,,r,w,col=tone] = rows[i];
      const tangent = path[Math.min(i+1,rows.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize();
      const across = tangent.clone().cross(axis).normalize();
      const up = tangent.cross(across);
      for (const [x,z] of profile) {
        const p = path[i].clone().addScaledVector(across,x*r).addScaledVector(up,z*w);
        pos.push(p.x*.001,p.y*.001,p.z*.001);
        colors.push(col.r,col.g,col.b);
      }
      if (i === 0) continue;
      for (let k = 0; k < 8; k++) {
        const a = base+8*(i-1)+k, b = base+8*(i-1)+(k+1)%8;
        indices.push(a,b,a+8, b,b+8,a+8);
      }
    }
    const end = base+8*(rows.length-1);
    for (let k=1; k<7; k++) indices.push(base,base+k+1,base+k, end,end+k,end+k+1);
  }

  function geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  if (grip === 'wrist') {
    // The liner stays inside the gauntlet when the hand twists around a grip.
    const end=bare?dye:hide;
    const radius=bare?62:82;
    sweep([[0,-120,0,61,61],[0,-102,0,radius-3,radius-3],
           [0,-81,0,radius,radius],[0,-72,0,radius,radius,end],
           [0,-59,0,radius-2,radius-2,end],[0,-55,0,radius-6,radius-6,end],
           [0,-48,0,59,59,end],[0,-26,0,49,49,end],
           [0,-12,0,31,31,end],[0,-8,0,19,19,end]],dye);
    return geometry();
  }
  const open = grip === 'relaxed', fist = grip === 'fist';
  const r = open ? 0 : fist ? 19 : grip === 'trigger' ? 40 : 34;
  // The heel tapers into the cuff, then flares toward the metacarpals.
  sweep([[0,-72,-6,41,44,hide],[4,-56,-5,51,56],[r*.8,-36,-2,39,74],
         [r+6,-8,0,30,81],[r+9,16,1,28,82],[r+7,37,3,23,77],
         [r+4,47,5,15,68]],dye);
  if (!bare) {
    // Laminated dorsal shield with inset padding and a narrow brass welt.
    const x=r+32;
    sweep([[x-13,-47,-2,5,37],[x-7,-36,0,9,59],[x,-16,1,9,66],
           [x+3,16,3,9,65],[x+1,27,4,6,51]],hide);
    sweep([[x-1,-37,-1,4,34],[x+4,-27,0,7,52,pad],[x+8,-6,2,6,55],
           [x+9,8,3,5,52],[x+9,11,3,5,48,rim],[x+9,15,3,4,46,rim],
           [x+8,18,3,3,42,hide]],dye);
    for(const z of [-18,0,18]) {
      sweep([[x+10,-20,z-3,2,4],[x+12,-14,z-2,3.8,5],
             [x+14,-3,z+2,3.5,5],[x+14,1,z+3,2,4]],hide);
    }
  }
  // Four independent knuckles. The little finger curls sooner and the
  // middle finger reaches furthest. Brass loops have fixed finger pitches.
  for (let i = 0; i < 4; i++) {
    const z = [66,24,-19,-64][i], w = [20,21,20,17][i];
    const rise = [0,4,0,-8][i];
    const a = r + 10 - Math.abs(i-1)*2;
    if (open) {
      const l=[1,1.10,1.02,.78][i];
      const s=z/66;
      sweep([[6,17,z*.88,21,w],[8,42,z,21,w,pad],[5,57,z,18,w],
        [0,42+37*l,z+s*3,17,w*.93],[-3,42+41*l,z+s*3,16,w*.86,seam],
        [-6,42+46*l,z+s*3,17,w*.92],[-18,42+69*l,z+s*5,16,w*.87],
        [-23,42+74*l,z+s*5,14,w*.8,seam],[-29,42+79*l,z+s*5,15,w*.83],
        [-42,42+86*l,z+s*5,13,w*.73],[-51,42+87*l,z+s*5,7,w*.49]],dye);
    } else {
      const long = grip==='trigger' && i===0;
      const y = (fist ? 66 : r+20)+rise+(long ? 17 : 0);
      sweep([[a,12,z*.91,22,w],[a+5,35+rise,z,22,w,pad],
        [a, y-8,z,21,w],[a-13,y+1,z,20,w],
        [a-20,y+3,z,18,w*.9,seam],[a-26,y+3,z,20,w,pad],
        [0,y,z,20,w*.99],[-r*.88,y-6,z,19,w*.92],
        [-r-7,y-13,z,16,w*.84,seam],[-r-13,y-21,z,17,w*.88],
        [-r-15,y-38,z,15,w*.83],[-r-13,y-50,z,9,w*.65]],dye);
    }
    if (!bare) {
      // Scalloped knuckle caps leave a dark notch between each joint.
      sweep([[a+17,9,z*.92,5,w*.7],[a+21,19,z*.97,9,w*.92,hide],
             [a+23,31+rise,z,8,w*.95,pad],[a+20,39+rise,z,5,w*.78,dye]],hide);
    }
  }
  const thumbPlane = new Vector3(1,0,0);
  if (open) {
    sweep([[-3,-42,30,31,28],[-19,-19,55,26,27],[-31,6,78,24,23],
           [-40,27,91,21,22,pad],[-43,42,94,18,18,seam],
           [-47,56,92,19,19],[-51,68,86,13,14],[-52,74,81,8,8]],dye,thumbPlane);
  } else {
    // The thumb crosses the pads of the index and middle fingers.
    sweep([[r*.56,-47,33,29,31],[2,-55,58,29,30],[-30,-47,74,27,27],
      [-r-17,-30,78,24,25,pad],[-r-29,-6,71,23,22],
      [-r-31,5,61,20,20,seam],[-r-32,16,46,21,21],
      [-r-31,22,31,18,18],[-r-28,23,21,10,10]],dye,thumbPlane);
  }
  return geometry();
}

function gripAxis(hero, left) {
  if (!hero.held || hero.fistPose || left && !(hero.heavyPose || hero.gunPose)) return null;
  if (!hero.ranged) return new Vector3(0,1,0);
  const pose=hero.heldModel?.notes.gunPose;
  const supportAxis=hero.heldModel?.notes.supportAxis;
  if (left && supportAxis) return new Vector3().fromArray(JSON.parse(supportAxis)).normalize();
  if (pose==='rotary') return left ? new Vector3(-1,0,0) : new Vector3(0,1,0);
  if (left && ['gravity','rifle','shotgun'].includes(pose)) return new Vector3(0,1,0);
  const rake = left ? (pose==='bfg' ? -.17 : .19) : (pose==='gravity' ? .72 : .32);
  return new Vector3(0,rake,-1).normalize();
}

export function fitHands(hero) {
  const updates = [];
  for (const left of [false,true]) {
    const side=left?'L':'R', elbow=hero['elbow'+side];
    const axis=gripAxis(hero,left);
    const trigger = hero.ranged && !left && hero.heldModel?.notes.gunPose!=='rotary';
    const grip=hero.fistPose?'fist':!axis?'relaxed':trigger?'trigger':'shaft';
    const hand = new Mesh(sculpt(hero.spec,grip),hero.mats.solid);
    hand.name='Hand'+side;
    hand.castShadow=hand.receiveShadow=true;
    hand.position.copy(hero.socket.position);
    if (left) {hand.position.x*=-1;hand.scale.x=-1;}
    elbow.add(hand);
    const wrist=new Mesh(sculpt(hero.spec,'wrist'),hero.mats.solid);
    wrist.castShadow=wrist.receiveShadow=true;
    wrist.position.copy(hand.position);
    wrist.quaternion.setFromUnitVectors(new Vector3(0,1,0),hand.position.clone().normalize());
    elbow.add(wrist);
    if (!axis) {
      hand.rotation.z=Math.PI;
      if (hero.barePunch) {
        const fist=new Mesh(sculpt(hero.spec,'fist'),hero.mats.solid);
        fist.position.copy(hand.position);
        fist.quaternion.copy(hand.quaternion);
        fist.scale.copy(hand.scale);
        fist.castShadow=fist.receiveShadow=true;
        fist.visible=false;
        elbow.add(fist);
        updates.push(()=>{
          fist.visible=hero.punchGuard>.45;
          hand.visible=!fist.visible;
        });
      }
      continue;
    }
    const x=new Vector3(),y=new Vector3(),z=new Vector3();
    const rotation=new Quaternion(),inverse=new Quaternion(),basis=new Matrix4();
    updates.push(()=>{
      rotation.copy(hero.socket.quaternion).multiply(hero.held.quaternion);
      if(left){
        // Express the same rigid handle in the support forearm's frame.
        rotation.premultiply(hero.elbowR.quaternion).premultiply(hero.armR.quaternion);
        rotation.premultiply(inverse.copy(hero.armL.quaternion).invert());
        rotation.premultiply(inverse.copy(elbow.quaternion).invert());
      }
      z.copy(axis).applyQuaternion(rotation);
      y.copy(hand.position).normalize();
      // Split the twist between the projected forearm and its dorsal axis.
      // When the haft points along the forearm, the latter keeps the palm
      // from rolling through half a turn at the singularity.
      x.crossVectors(y,z);
      x.x-=1;
      if (y.crossVectors(z,x).lengthSq()<1e-8) x.set(0,1,0);
      y.crossVectors(z,x).normalize();
      x.crossVectors(y,z);
      hand.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
    });
  }
  return ()=>{for(const update of updates)update();};
}
