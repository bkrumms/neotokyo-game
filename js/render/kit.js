// Small toolkit for building chunky low-poly models in code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowTexture } from './textures.js';

export const geo = {
  box: (w, h, d, r = 0.06) => {
    const radius = Math.min(r, Math.min(w, h, d) / 2.05);
    return radius > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d);
  },
  sphere: (r, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs),
  dome: (r, ws = 16, hs = 8) => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, Math.PI * 0.56),
  cyl: (rt, rb, h, s = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open),
  cone: (r, h, s = 10) => new THREE.ConeGeometry(r, h, s),
  capsule: (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10),
  torus: (r, t, arc = Math.PI * 2, s = 22) => new THREE.TorusGeometry(r, t, 8, s, arc),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  oct: (r) => new THREE.OctahedronGeometry(r),
};

let seed = 7;
function jitter() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

export function matrix(p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  tmpQ.setFromEuler(tmpE.set(r[0], r[1], r[2]));
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), tmpQ, new THREE.Vector3(...s));
}

/** Bake a colour (darker toward the bottom, slightly mottled) and a transform into geometry. */
function bake(source, color, opts, base) {
  const g = source.index ? source.toNonIndexed() : source.clone();
  g.deleteAttribute('uv');
  g.computeBoundingBox();
  const box = g.boundingBox;
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(color);
  const darken = opts.shade != null ? opts.shade : 0.36;
  const noise = opts.noise != null ? opts.noise : 0.12;
  const span = box.max.y - box.min.y || 1;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - box.min.y) / span;
    const k = 1 + (t - 0.7) * darken + (jitter() - 0.5) * noise;
    colors[i * 3] = c.r * k;
    colors[i * 3 + 1] = c.g * k;
    colors[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tmpM.copy(matrix(opts.p, opts.r, opts.s));
  g.applyMatrix4(tmpM);
  if (base) g.applyMatrix4(base);
  return g;
}

/**
 * Collects coloured shapes, then merges them into at most two meshes:
 * lit-by-the-scene ("add") and self-glowing ("lit").
 */
export class Parts {
  constructor(lists, base) {
    this.lists = lists || { solid: [], glow: [] };
    this.base = base || null;
  }

  /** A view that places further parts relative to a position / heading / scale. */
  at(p, yaw = 0, s = 1) {
    const m = matrix(p, [0, yaw, 0], [s, s, s]);
    return new Parts(this.lists, this.base ? this.base.clone().multiply(m) : m);
  }

  add(g, color, opts = {}) {
    this.lists.solid.push(bake(g, color, opts, this.base));
    return this;
  }

  lit(g, color, opts = {}) {
    this.lists.glow.push(bake(g, color, { shade: 0, noise: 0.05, ...opts }, this.base));
    return this;
  }

  build(mats = sharedMats) {
    const group = new THREE.Group();
    if (this.lists.solid.length) {
      const m = new THREE.Mesh(mergeGeometries(this.lists.solid), mats.solid);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    if (this.lists.glow.length) group.add(new THREE.Mesh(mergeGeometries(this.lists.glow), mats.glow));
    this.lists.solid.forEach((g) => g.dispose());
    this.lists.glow.forEach((g) => g.dispose());
    return group;
  }
}

export function makeMats() {
  return {
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.14 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
}

export const sharedMats = makeMats();
sharedMats.solid.userData.shared = true;
sharedMats.glow.userData.shared = true;

export function joint(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function glowSprite(color, size, opacity = 0.8) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  s.scale.set(size, size, 1);
  return s;
}

/** Free GPU memory for a model that is being thrown away. */
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite && !o.geometry.userData.cached) o.geometry.dispose();
    const m = o.material;
    if (m && !(m.userData && m.userData.shared)) {
      if (m.map && !o.isSprite) m.map.dispose();
      if (m.emissiveMap) m.emissiveMap.dispose();
      m.dispose();
    }
  });
}
