// Rigged Rift enemies, procedural fallbacks, and player companions.
import * as THREE from 'three';
import { Parts, geo, joint, makeMats, glowSprite, disposeTree } from './kit.js';
import { limb, blob, smoothMesh } from './sdf.js';
import { Humanoid } from './hero.js';
import { copyModel } from './models.js';
import { animateRift, corrupt } from './riftMotion.js';

class Creature {
  constructor(height) {
    this.root = new THREE.Group();
    this.mats = makeMats();
    this.rig = joint(this.root);
    this.t = Math.random() * 10;
    this.phase = Math.random() * 6;
    this.blend = 0;
    this.height = height;
  }

  /** Smooth, blended flesh hung on a joint. */
  soft(parent, shapes, voxel = 0.022, blend = 0.05) {
    parent.add(smoothMesh(shapes, this.mats.solid, { voxel, blend }));
  }

  /** Crisp details: eyes, claws, glowing bits. */
  part(parent, fn) {
    const p = new Parts();
    fn(p);
    parent.add(p.build(this.mats));
    return parent;
  }

  step(dt, st, rate) {
    this.t += dt;
    this.blend += ((st.moving ? 1 : 0) - this.blend) * Math.min(1, dt * 10);
    if (st.moving) this.phase += dt * rate;
  }

  setFlash(on) {
    Humanoid.prototype.setFlash.call(this, on);
  }

  setOpacity(a) {
    Humanoid.prototype.setOpacity.call(this, a);
  }

  dispose() {
    disposeTree(this.root);
    this.mats.solid.dispose();
    this.mats.glow.dispose();
  }
}

/** Data Mite: a skittering bug of corrupted code. */
class Mite extends Creature {
  constructor() {
    super(1.15);
    this.body = joint(this.rig, 0, 0.42, 0);
    this.soft(this.body, [
      blob([0, 0.04, -0.18], [0.37, 0.29, 0.46], '#2f5e44'),
      limb([0, 0.02, 0.0], [0, 0.0, 0.24], 0.19, 0.18, '#1f4030'),
      blob([0, 0.0, 0.33], [0.26, 0.22, 0.25], '#3f8056'),
    ], 0.024, 0.07);
    this.part(this.body, (p) => {
      for (const z of [-0.04, -0.2, -0.36, -0.49]) {
        const k = Math.sqrt(Math.max(0, 1 - ((z + 0.18) / 0.46) ** 2));
        p.lit(geo.torus(1, 0.045, Math.PI * 0.8), '#39ff6a', { p: [0, 0.04, z], r: [0, 0, Math.PI * 0.1], s: [0.37 * k + 0.004, 0.29 * k + 0.004, 0.36] });
      }
      for (const sx of [-1, 1]) {
        p.lit(geo.sphere(0.082, 14, 10), '#ff4a34', { p: [sx * 0.13, 0.08, 0.53] });
        p.add(geo.cone(0.046, 0.25, 12), '#d8c9a0', { p: [sx * 0.11, -0.1, 0.6], r: [1.9, 0, sx * 0.35] });
        p.add(geo.cyl(0.012, 0.022, 0.42, 10), '#20402e', { p: [sx * 0.14, 0.34, 0.42], r: [0.55, 0, -sx * 0.45] });
        p.lit(geo.sphere(0.045, 10, 8), '#39ff6a', { p: [sx * 0.235, 0.53, 0.53] });
      }
    });
    this.legs = [];
    for (let i = 0; i < 6; i++) {
      const sx = i % 2 ? 1 : -1, row = Math.floor(i / 2);
      const leg = joint(this.body, sx * 0.27, -0.04, 0.22 - row * 0.27);
      this.soft(leg, [
        limb([0, 0, 0], [sx * 0.29, 0.16, 0], 0.062, 0.044, '#2c5a40'),
        limb([sx * 0.29, 0.16, 0], [sx * 0.43, -0.37, 0], 0.048, 0.013, '#1f3d2c'),
      ], 0.018, 0.03);
      leg.userData = { sx, row };
      this.legs.push(leg);
    }
  }

  update(dt, st) {
    this.step(dt, st, 20);
    for (const leg of this.legs) {
      const off = (leg.userData.row + (leg.userData.sx > 0 ? 1 : 0)) % 2 ? Math.PI : 0;
      leg.rotation.y = Math.sin(this.phase + off) * 0.45 * this.blend;
      leg.rotation.z = Math.max(0, Math.cos(this.phase + off)) * 0.3 * this.blend * leg.userData.sx;
    }
    this.body.position.y = 0.42 + Math.sin(this.t * 5) * 0.025;
    const lunge = st.swing != null ? Math.sin(st.swing * Math.PI) : 0;
    this.body.position.z = lunge * 0.3;
    this.body.rotation.x = -lunge * 0.35;
  }
}

/** Pixel Wraith: a hooded ghost shedding voxels (those stay square: it is data). */
class Wraith extends Creature {
  constructor() {
    super(2.35);
    this.body = joint(this.rig, 0, 1.15, 0);
    this.soft(this.body, [
      blob([0, 0.22, 0], [0.4, 0.31, 0.29], '#6a56c8'),
      limb([0, 0.12, -0.02], [0, -0.82, -0.17], 0.31, 0.015, '#45368e', { k: 0.16 }),
      blob([0, 0.63, -0.01], [0.28, 0.29, 0.28], '#7866e4'),
      limb([0, 0.76, -0.1], [0, 0.94, -0.4], 0.17, 0.012, '#7866e4'),
    ], 0.027, 0.09);
    this.part(this.body, (p) => {
      p.add(geo.sphere(0.19, 20, 14), '#120c26', { p: [0, 0.59, 0.15], s: [1, 1, 0.8] });
      for (const sx of [-1, 1]) p.lit(geo.sphere(0.042, 10, 8), '#e8fbff', { p: [sx * 0.082, 0.62, 0.3] });
      p.lit(geo.oct(0.1), '#4ff2ff', { p: [0, 0.22, 0.31] });
    });
    this.arms = [-1, 1].map((sx) => {
      const arm = joint(this.body, sx * 0.36, 0.34, 0);
      this.soft(arm, [
        limb([0, 0, 0], [sx * 0.17, -0.25, 0.02], 0.1, 0.075, '#6a56c8'),
        limb([sx * 0.17, -0.25, 0.02], [sx * 0.2, -0.47, 0.08], 0.075, 0.045, '#7866e4'),
      ], 0.019, 0.04);
      this.part(arm, (p) => {
        for (let i = -1; i <= 1; i++) p.lit(geo.cone(0.022, 0.25, 8), '#9ff4ff', { p: [sx * 0.2 + i * 0.05, -0.6, 0.1], r: [Math.PI - 0.25, 0, i * 0.2] });
      });
      return arm;
    });
    this.shards = joint(this.body);
    this.part(this.shards, (p) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        p.lit(geo.box(0.085, 0.085, 0.085, 0), i % 3 ? '#8d7bff' : '#4ff2ff', { p: [Math.cos(a) * 0.65, -0.55 + (i % 4) * 0.23, Math.sin(a) * 0.65] });
      }
    });
    const halo = glowSprite('#7866e4', 2.1, 0.35);
    halo.position.y = 0.1;
    this.body.add(halo);
    this.mats.solid.transparent = this.mats.glow.transparent = true;
  }

  update(dt, st) {
    this.step(dt, st, 6);
    this.body.position.y = 1.12 + Math.sin(this.t * 2.6) * 0.13;
    this.body.rotation.x = 0.22 * this.blend;
    this.shards.rotation.y += dt * 1.9;
    const lunge = st.swing != null ? Math.sin(st.swing * Math.PI) : 0;
    this.arms.forEach((arm, i) => {
      arm.rotation.x = -0.35 - lunge * 1.7 + Math.sin(this.t * 3 + i * 2) * 0.18;
    });
  }
}

/** Shared four-legged rig for the crawler and the hound / cat. */
class Quadruped extends Creature {
  addLegs(parent, spread, front, back, shapes) {
    this.legs = [];
    for (const [sx, z, off] of [[1, front, 0], [-1, front, Math.PI], [1, back, Math.PI], [-1, back, 0]]) {
      const leg = joint(parent, sx * spread, 0, z);
      this.soft(leg, shapes(sx), 0.02, 0.04);
      leg.userData.off = off;
      this.legs.push(leg);
    }
  }

  gait(amount) {
    for (const leg of this.legs) leg.rotation.x = Math.sin(this.phase + leg.userData.off) * amount * this.blend;
  }
}

/** Static Crawler: an armoured thing with a crystal spine that spits bolts. */
class Crawler extends Quadruped {
  constructor() {
    super(1.5);
    this.body = joint(this.rig, 0, 0.56, 0);
    this.soft(this.body, [
      blob([0, 0.09, -0.06], [0.4, 0.27, 0.55], '#5d94a8'),
      blob([0, -0.08, -0.02], [0.33, 0.19, 0.5], '#2f5668'),
      blob([0, 0.13, 0.28], [0.35, 0.26, 0.27], '#6ca8bc'),
      blob([0, 0.09, -0.43], [0.31, 0.22, 0.24], '#4c8094'),
    ], 0.028, 0.07);
    this.part(this.body, (p) => {
      const spikes = [[0, 0.52, 0.12, 0.5], [0.2, 0.44, -0.16, 0.42], [-0.2, 0.44, -0.16, 0.42], [0, 0.5, -0.42, 0.55], [0.17, 0.4, 0.25, 0.3], [-0.17, 0.4, 0.25, 0.3]];
      for (const [x, y, z, h] of spikes) p.lit(geo.cone(0.08, h, 10), '#52eaf2', { p: [x, y, z], r: [-0.35, 0, -x * 1.6] });
    });
    this.jaw = joint(this.body, 0, 0.06, 0.55);
    this.soft(this.jaw, [
      blob([0, 0.05, 0.1], [0.25, 0.19, 0.23], '#78b4c6'),
      limb([0, -0.08, 0.02], [0, -0.17, 0.27], 0.13, 0.065, '#2a4a58', { k: 0.02 }),
    ], 0.018, 0.04);
    this.part(this.jaw, (p) => {
      for (const sx of [-1, 1]) {
        p.lit(geo.sphere(0.052, 12, 8), '#ffcf4a', { p: [sx * 0.12, 0.1, 0.29], s: [1.2, 0.7, 0.8] });
        p.add(geo.cone(0.035, 0.17, 10), '#e8f4f8', { p: [sx * 0.11, -0.11, 0.28], r: [Math.PI, 0, 0] });
      }
    });
    this.addLegs(this.body, 0.36, 0.34, -0.42, (sx) => [
      limb([0, 0.02, 0], [sx * 0.18, -0.17, 0.02], 0.14, 0.09, '#3f7084'),
      limb([sx * 0.18, -0.17, 0.02], [sx * 0.2, -0.46, 0], 0.085, 0.068, '#5d94a8'),
      blob([sx * 0.2, -0.5, 0.06], [0.11, 0.065, 0.15], '#2f5668'),
    ]);
  }

  update(dt, st) {
    this.step(dt, st, 11);
    this.gait(0.65);
    this.body.position.y = 0.56 + Math.abs(Math.sin(this.phase)) * 0.045 * this.blend;
    const spit = st.swing != null ? Math.sin(st.swing * Math.PI) : 0;
    this.jaw.rotation.x = -spit * 0.5 + Math.sin(this.t * 1.7) * 0.05;
  }
}

/** Gatekeeper Null: the huge floating guardian. */
class Gatekeeper extends Creature {
  constructor() {
    super(4.6);
    this.body = joint(this.rig, 0, 2.05, 0);
    this.soft(this.body, [
      blob([0, 0.2, 0], [0.9, 0.78, 0.62], '#8e2f36'),
      blob([0.46, 0.5, 0.16], [0.52, 0.4, 0.38], '#a63a40'),
      blob([-0.46, 0.5, 0.16], [0.52, 0.4, 0.38], '#a63a40'),
      limb([0, -0.28, 0], [0, -0.7, 0], 0.46, 0.36, '#4a1c26'),
      limb([0, -0.72, 0], [0, -1.62, -0.1], 0.38, 0.03, '#3a1620'),
      limb([0, 0.8, 0.02], [0, 1.12, 0.1], 0.24, 0.2, '#4a1c26'),
      blob([0, 1.3, 0.12], [0.35, 0.31, 0.31], '#6a2834'),
      blob([0, 1.13, 0.24], [0.24, 0.13, 0.2], '#4a1c26'),
    ], 0.055, 0.11);
    for (const sx of [-1, 1]) this.soft(this.body, [blob([sx * 1.08, 0.66, 0], [0.47, 0.37, 0.43], '#b0463c')], 0.05);
    this.part(this.body, (p) => {
      p.add(geo.torus(0.35, 0.085), '#d9aa55', { p: [0, 0.22, 0.64] });
      p.lit(geo.oct(0.27), '#4ff2ff', { p: [0, 0.22, 0.68] });
      p.lit(geo.capsule(0.036, 0.36), '#4ff2ff', { p: [0, 1.33, 0.42], r: [0, 0, Math.PI / 2] });
      for (const sx of [-1, 1]) {
        p.add(geo.cone(0.13, 0.75, 16), '#d8c8b0', { p: [sx * 0.44, 1.68, 0.05], r: [0, 0, -sx * 0.6] });
        p.add(geo.cone(0.11, 0.55, 14), '#d9aa55', { p: [sx * 1.26, 1.12, 0], r: [0, 0, -sx * 0.55] });
        for (let i = 0; i < 3; i++) p.lit(geo.capsule(0.022, 0.32), '#ff6a3c', { p: [sx * (0.3 + i * 0.2), 0.02 + (i % 2) * 0.3, 0.66 - i * 0.07], r: [0, 0, sx * (0.5 - i * 0.4)] });
      }
    });
    this.arms = [-1, 1].map((sx) => {
      const arm = joint(this.body, sx * 1.1, 0.52, 0);
      const fist = [
        limb([0, 0, 0], [sx * 0.2, -0.62, 0], 0.23, 0.18, '#5e232e'),
        blob([sx * 0.27, -1.08, 0.08], [0.35, 0.4, 0.35], '#8e2f36'),
      ];
      for (let i = -1; i <= 1; i++) fist.push(limb([sx * 0.27 + i * 0.19, -1.3, 0.14], [sx * 0.27 + i * 0.2, -1.6, 0.26], 0.11, 0.065, '#3a1620', { k: 0.03 }));
      this.soft(arm, fist, 0.045, 0.08);
      this.part(arm, (p) => {
        p.add(geo.torus(0.31, 0.06), '#d9aa55', { p: [sx * 0.25, -0.86, 0.06], r: [Math.PI / 2, -sx * 0.25, 0] });
        p.lit(geo.torus(0.35, 0.025), '#ff6a3c', { p: [sx * 0.28, -1.14, 0.08], r: [Math.PI / 2, 0, 0] });
      });
      return arm;
    });
    this.crown = joint(this.body, 0, 0.8, 0);
    this.part(this.crown, (p) => {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        p.lit(geo.oct(0.17), i % 2 ? '#ff4a3c' : '#4ff2ff', { p: [Math.cos(a) * 1.65, (i % 3) * 0.25, Math.sin(a) * 1.65], s: [0.7, 1.6, 0.7] });
      }
    });
    this.body.add(glowSprite('#ff4a3c', 5.5, 0.28));
  }

  update(dt, st) {
    this.step(dt, st, 4);
    this.body.position.y = 2.05 + Math.sin(this.t * 1.5) * 0.14;
    this.body.rotation.x = 0.12 * this.blend;
    this.crown.rotation.y += dt * 0.8;
    const slam = st.swing != null ? Math.sin(st.swing * Math.PI) : 0;
    this.arms.forEach((arm, i) => {
      arm.rotation.x = -slam * 2.1 + Math.sin(this.t * 1.5 + i * 3) * 0.16;
    });
  }
}

// Heights include moving crests and the hover offset used for picking.
const creatureHeights = { data_mite: 1.17, pixel_wraith: 2.48, static_crawler: 1.89, gatekeeper_null: 4.62 };
export const CREATURE_MODELS = Object.keys(creatureHeights).map(id => 'enemy/' + id);

class RiftCreature extends Creature {
  constructor(id, model) {
    super(creatureHeights[id]);
    this.id = id;
    this.modelMats = model.materials;
    this.bones = {};
    this.rig.add(model.scene);
    model.scene.traverse(o => { if (o.isBone) this.bones[o.name] = o; });
    this.railRest = this.bones.rails?.position.z;
    corrupt(this, id, this.modelMats);
  }

  update(dt, st) {
    animateRift(this, dt, st);
  }

  dispose() {
    Humanoid.prototype.dispose.call(this);
  }
}

export const ENEMY_SPECS = {
  corrupted_sentinel: {
    body: 'enemy/corrupted_sentinel',
    skin: '#46303e', helm: 'horned', armor: 'plate', armorMain: '#86475e', armorColor: '#86475e', armorAccent: '#c98a50',
    boots: '#251c28', gloves: '#211928', weapon: 'greatsword', weaponArt: 'weapon/23-0', bulk: 1.22, scale: 1.18, outfit: '#372737', eyeGlow: '#ff4a3c',
  },
  uaec_probe: {
    body: 'enemy/uaec_probe',
    skin: '#191e27', helm: 'trooper', armor: 'vest', armorMain: '#191c23', armorAccent: '#303747', pants: '#161b22', boots: '#131518', gloves: '#1a212b',
    weapon: 'rifle', weaponArt: 'weapon/14', outfit: '#39434c', scale: 0.96, bulk: 1.05,
  },
};

export function createEnemy(typeId) {
  if (ENEMY_SPECS[typeId]) {
    const h = new Humanoid(ENEMY_SPECS[typeId]);
    if (typeId === 'uaec_probe') {
      // The agent's individual material copies get a cold edge light.
      // Desaturate the enamel on the issued gun without altering player loot.
      for (const mat of h.modelMats) {
        const gun = !!h.heldModel?.materials.includes(mat);
        mat.customProgramCacheKey = () => gun ? 'issued' : 'riot';
        mat.onBeforeCompile = shader => {
          if (gun) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            float gray = dot(diffuseColor.rgb, vec3(.32, .42, .26));
            diffuseColor.rgb = gray * vec3(.39, .48, .62);`);
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
            float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
            outgoingLight += rim * vec3(.016, .031, .055);
            #include <opaque_fragment>`);
        };
      }
      return h;
    }
    return corrupt(h, typeId, h.modelMats);
  }
  const model = copyModel('enemy/' + typeId);
  if (model) return new RiftCreature(typeId, model);
  switch (typeId) {
    case 'pixel_wraith': return new Wraith();
    case 'static_crawler': return new Crawler();
    case 'gatekeeper_null': return new Gatekeeper();
    default: return new Mite();
  }
}


// ── Companions ──────────────────────────────────────────────────────────────

class Hound extends Quadruped {
  constructor(cat) {
    super(cat ? 1.2 : 1.35);
    this.cat = cat;
    const fur = cat ? '#554e74' : '#c08a52';
    const dark = cat ? '#322d48' : '#7a5230';
    const pale = cat ? '#c4bde6' : '#f2dfba';
    const neon = cat ? '#ff58c8' : '#37f0ff';
    const k = cat ? 0.83 : 1;
    this.body = joint(this.rig, 0, 0.55, 0);
    this.soft(this.body, [
      limb([0, 0.03, -0.3], [0, 0.06, 0.2], 0.22 * k, 0.25 * k, fur),
      blob([0, 0.02, 0.23], [0.25 * k, 0.26 * k, 0.23 * k], fur),
      blob([0, -0.085, 0.27], [0.17 * k, 0.17 * k, 0.19 * k], pale, { k: 0.025 }),
    ], 0.022, 0.07);
    this.part(this.body, (p) => {
      p.add(geo.torus(0.165 * k, 0.032), dark, { p: [0, 0.19, 0.37], r: [-0.95, 0, 0] });
      p.lit(geo.sphere(0.047, 12, 8), neon, { p: [0, 0.075, 0.5] });
      for (let i = 0; i < 3; i++) p.lit(geo.capsule(0.017, 0.07), neon, { p: [0, 0.275 * k + 0.008, 0.02 - i * 0.17], r: [Math.PI / 2, 0, 0] });
    });
    this.neck = joint(this.body, 0, 0.27, 0.42);
    const head = [
      limb([0, -0.18, -0.15], [0, 0.07, 0.02], 0.155 * k, 0.135 * k, fur),
      blob([0, 0.13, 0.05], cat ? [0.235, 0.195, 0.19] : [0.22, 0.2, 0.21], fur),
      limb([0, 0.075, 0.16], [0, 0.065, cat ? 0.24 : 0.32], cat ? 0.095 : 0.115, cat ? 0.062 : 0.082, pale, { k: 0.032 }),
    ];
    for (const sx of [-1, 1]) {
      head.push(cat
        ? limb([sx * 0.125, 0.25, 0.03], [sx * 0.2, 0.46, 0.0], 0.08, 0.008, fur, { k: 0.03 })
        : limb([sx * 0.17, 0.27, 0.03], [sx * 0.29, 0.02, 0.05], 0.062, 0.062, dark, { k: 0.02 }));
    }
    this.soft(this.neck, head, 0.018, 0.055);
    this.part(this.neck, (p) => {
      p.add(geo.sphere(0.042, 12, 8), '#23181c', { p: [0, 0.11, cat ? 0.3 : 0.395] });
      for (const sx of [-1, 1]) {
        p.lit(geo.sphere(0.04, 12, 8), neon, { p: [sx * 0.092, 0.18, 0.226], s: [1, 1.15, 0.7] });
        p.add(geo.sphere(0.017, 8, 6), '#1a1216', { p: [sx * 0.092, 0.18, 0.253] });
        if (cat) p.lit(geo.cone(0.036, 0.13, 10), neon, { p: [sx * 0.153, 0.33, 0.062], r: [0, 0, -sx * 0.33] });
      }
    });
    this.tail = joint(this.body, 0, 0.12, -0.47);
    this.soft(this.tail, [
      limb([0, -0.02, 0.06], [0, cat ? 0.22 : 0.14, -0.14], 0.075, 0.052, fur),
      limb([0, cat ? 0.22 : 0.14, -0.14], [0, cat ? 0.5 : 0.32, cat ? -0.16 : -0.23], 0.052, cat ? 0.045 : 0.062, fur),
      blob([0, cat ? 0.53 : 0.35, cat ? -0.155 : -0.245], cat ? 0.062 : 0.074, cat ? neon : pale, { k: 0.015 }),
    ], 0.017, 0.035);
    this.addLegs(this.body, 0.16 * k, 0.24, -0.29, () => [
      limb([0, 0.03, 0], [0, -0.22, -0.012], 0.11 * k, 0.074 * k, fur),
      limb([0, -0.22, -0.012], [0, -0.45, 0.02], 0.072 * k, 0.06 * k, fur),
      blob([0, -0.49, 0.056], [0.092 * k, 0.062, 0.125], pale, { k: 0.025 }),
    ]);
  }

  update(dt, st) {
    this.step(dt, st, 15);
    this.gait(0.75);
    this.body.position.y = 0.55 + Math.abs(Math.sin(this.phase)) * 0.07 * this.blend;
    this.tail.rotation.z = Math.sin(this.t * (this.cat ? 2.2 : 8)) * (this.cat ? 0.35 : 0.45);
    const bite = st.swing != null ? Math.sin(st.swing * Math.PI) : 0;
    this.neck.rotation.x = bite * 0.55 + Math.sin(this.t * 1.4) * 0.05;
    this.neck.position.z = 0.42 + bite * 0.22;
  }
}

/** A scalloped wing membrane, flat in the XZ plane, reaching toward sx. */
function wingMembrane(sx) {
  const s = new THREE.Shape();
  const curve = (cx, cy, x, y) => s.quadraticCurveTo(sx * cx, cy, sx * x, y);
  s.moveTo(0, -0.04);
  curve(0.4, -0.2, 0.92, -0.1);
  curve(0.72, 0.02, 0.7, 0.2);
  curve(0.55, 0.1, 0.45, 0.3);
  curve(0.33, 0.18, 0.2, 0.34);
  curve(0.14, 0.15, 0, 0.14);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return g;
}

class Drake extends Creature {
  constructor() {
    super(1.9);
    const hide = '#4486d4', belly = '#ecd8a2', membrane = '#7450c0';
    this.body = joint(this.rig, 0, 1.0, 0);
    this.soft(this.body, [
      blob([0, 0, 0], [0.27, 0.28, 0.36], hide),
      blob([0, -0.09, 0.1], [0.2, 0.19, 0.27], belly, { k: 0.025 }),
      limb([0, 0.1, 0.2], [0, 0.38, 0.45], 0.15, 0.105, hide),
      limb([0, -0.05, -0.26], [0, -0.2, -0.62], 0.16, 0.085, hide),
      limb([0, -0.2, -0.62], [0, -0.28, -0.96], 0.085, 0.022, hide),
      limb([0.15, -0.14, 0.12], [0.18, -0.37, 0.2], 0.085, 0.045, hide),
      limb([-0.15, -0.14, 0.12], [-0.18, -0.37, 0.2], 0.085, 0.045, hide),
    ], 0.022, 0.06);
    this.part(this.body, (p) => {
      p.lit(geo.oct(0.085), '#ffb545', { p: [0, -0.29, -1.02] });
      for (let i = 0; i < 4; i++) p.add(geo.cone(0.036, 0.13, 10), belly, { p: [0, 0.3 - i * 0.09, -0.02 - i * 0.2], r: [-0.5, 0, 0] });
    });
    this.neck = joint(this.body, 0, 0.38, 0.45);
    this.soft(this.neck, [
      blob([0, 0.03, 0], [0.19, 0.17, 0.18], hide),
      limb([0, 0.0, 0.09], [0, -0.02, 0.31], 0.105, 0.072, hide),
      limb([0, -0.1, 0.07], [0, -0.115, 0.27], 0.065, 0.042, belly, { k: 0.015 }),
    ], 0.016, 0.045);
    this.part(this.neck, (p) => {
      for (const sx of [-1, 1]) {
        p.lit(geo.sphere(0.043, 12, 8), '#ffd23c', { p: [sx * 0.1, 0.075, 0.15], s: [1, 1.1, 0.8] });
        p.add(geo.sphere(0.017, 8, 6), '#1a1216', { p: [sx * 0.106, 0.075, 0.182], s: [0.5, 1.2, 0.5] });
        p.add(geo.cone(0.046, 0.3, 12), belly, { p: [sx * 0.11, 0.2, -0.11], r: [-0.9, 0, -sx * 0.25] });
      }
    });
    this.wings = [-1, 1].map((sx) => {
      const wing = joint(this.body, sx * 0.2, 0.17, -0.02);
      this.part(wing, (p) => {
        p.add(geo.capsule(0.026, 0.82), hide, { p: [sx * 0.44, 0.012, 0.075], r: [0, sx * 0.09, Math.PI / 2] });
        p.add(wingMembrane(sx), membrane, { shade: 0 });
      });
      wing.userData.sx = sx;
      return wing;
    });
  }

  update(dt, st) {
    this.step(dt, st, 8);
    const flap = Math.sin(this.t * (st.moving ? 13 : 7));
    for (const w of this.wings) w.rotation.z = (flap * 0.6 + 0.18) * w.userData.sx;
    this.body.position.y = 1.0 - flap * 0.09;
    this.body.rotation.x = 0.2 * this.blend;
    const bite = st.swing != null ? Math.sin(st.swing * Math.PI) : 0;
    this.neck.position.z = 0.45 + bite * 0.28;
    this.neck.rotation.x = bite * 0.4;
  }
}

export function createPet(type) {
  if (type === 'drake') return new Drake();
  return new Hound(type === 'cat');
}
