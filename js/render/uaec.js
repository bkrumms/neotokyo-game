// The specialist uniforms share the Citizen stride, wrist sockets and hits.
import { Euler, MathUtils, Quaternion } from 'three';
import { Humanoid } from './hero.js';

const uniform = {
  skin:'#191e27', helm:'trooper', armor:'vest', armorMain:'#191c23', armorAccent:'#303747',
  pants:'#161b22', boots:'#131518', gloves:'#1a212b', trim:'#474f59', outfit:'#222832',
};

export const SPECIALISTS = {
  uaec_scout: {
    ...uniform, body:'enemy/uaec_scout', weapon:'pistol', weaponArt:'issue/sidearm', scale:.9, bulk:.96,
  },
  uaec_bulwark: {
    ...uniform, body:'enemy/uaec_bulwark', weapon:'baton', weaponArt:'issue/baton', scale:1.16, bulk:1.22,
    bladeRest:[-.49,.186,.288,0,-.43,.79,-.14],
  },
  uaec_marksman: {
    ...uniform, body:'enemy/uaec_marksman', weapon:'rifle', weaponArt:'issue/overwatch', scale:1, bulk:1.05,
  },
};

const guard = new Quaternion();
const shaft = new Quaternion().setFromEuler(new Euler(Math.PI/2,Math.PI,0));

export class Specialist extends Humanoid {
  constructor(spec) {
    super(spec);
    // A missing model still has the regular procedural combat poses.
    this.rig.traverse(o => {
      if (o.isBone && ['shield','rangefinder','bezel','aerialL','aerialR','mantle','hem'].includes(o.name)) this[o.name]=o;
    });
    if (this.rangefinder) {
      this.aiming=false;
      this.draw=1;
      this.scan=1;
      this.drawJoints=[this.armR,this.elbowR,this.socket,this.held,this.armL,this.elbowL]
        .map(joint=>({joint,start:new Quaternion()}));
    }
    if (this.shield) {
      this.walk.weight=.88;
      // Both hands close around a shaft. Keep the mirrored left glove
      // anchored on the wrist that the Blender shield was bound to.
      this.grip=this.elbowL.getObjectByName('HandL');
      this.grip.geometry.dispose();
      this.grip.geometry=this.elbowR.getObjectByName('HandR').geometry.clone();
    }
  }

  update(dt,st={}) {
    const aiming=!!st.aim || st.swing!=null;
    if (this.rangefinder && this.aiming!==aiming) {
      this.aiming=aiming;
      this.draw=0;
      for (const {joint,start} of this.drawJoints) start.copy(joint.quaternion);
    }
    // Strike over the shield's inner edge with the right arm.
    super.update(dt,this.shield && st.swing!=null ? {...st,swingStep:2} : st);
    if (this.shield) this.brace(st);
    if (this.rangefinder) {
      // Blend from the exact carry pose, including during a reversal.
      // On the first shot the muzzle has to be on target immediately.
      this.draw=st.swing!=null ? 1 : Math.min(1,this.draw+dt/(aiming ? .16 : .24));
      if (!aiming) this.socket.rotateX(.76*(1-this.blend));
      if (this.draw<1) {
        const mix=1-MathUtils.smoothstep(this.draw,0,1);
        for (const {joint,start} of this.drawJoints) joint.quaternion.slerp(start,mix);
      }
      if (!aiming || this.draw<1) this.poseHands();
      this.scan=MathUtils.damp(this.scan,aiming ? 0 : 1,14,dt);
      this.rangefinder.rotation.set(-.08+.14*this.scan*Math.cos(1.63*this.t),.41*this.scan*Math.sin(1.29*this.t),0);
      this.bezel.rotation.z=1.21*this.t;
      this.aerialL.rotation.x=.049*this.walk.bounce+.032*Math.sin(this.t*4.3);
      this.aerialR.rotation.x=.071*this.walk.follow+.039*Math.sin(this.t*4.7);
    }
    if (this.mantle) {
      // Air resistance lifts the fall away from the boots. The end of the
      // cloth responds a beat after the heavier folds at the shoulder.
      const wave=.037*Math.sin(this.t*3.8);
      this.mantle.rotation.x=.32*this.blend+.052*this.walk.drive+wave;
      this.mantle.rotation.z=.015+.045*this.walk.follow;
      this.hem.rotation.x=.05+.11*this.blend+.144*this.walk.follow-.86*wave;
      this.hem.rotation.z=.041*Math.sin(this.t*3.17)+.095*this.walk.drive;
    }
  }

  brace(st) {
    const p=st.swing ?? 0;
    const hit=MathUtils.smoothstep(Math.min(p,1-p),0,.25);
    const rise=.035*this.walk.bounce;
    this.armL.rotation.set(-.22+.18*hit+rise, -.09+.49*hit,-.28+.35*hit);
    this.elbowL.rotation.set(-.94+.044*hit-rise,-.11,-.08);
    // Counter-rotate the wrist so the slab stays upright as the elbow
    // folds. Turn the shield outward to clear the advancing baton.
    guard.multiplyQuaternions(this.armL.quaternion,this.elbowL.quaternion).invert();
    this.shield.rotation.set(-.044+.016*this.walk.drive,.22+.7*hit,.016*this.walk.follow);
    this.shield.quaternion.premultiply(guard);
    this.grip.quaternion.copy(this.shield.quaternion).multiply(shaft);
  }
}
