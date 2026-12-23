// Builds the three kinds of level: Rift floors, Angie's Pub, and the title scene.
import * as THREE from 'three';
import { Parts, geo, glowSprite, disposeTree } from './kit.js';
import { surface, swirlTexture, textPlane } from './textures.js';
import * as prop from './props.js';
import { furnishPub } from './pub.js';

import { furnishRift } from './rift.js';

const cache = new Map();
function surfaceMaterial(key, spec) {
  if (!cache.has(key)) {
    const tex = surface(spec[0], spec[1]);
    const m = new THREE.MeshStandardMaterial({
      map: tex.map, emissiveMap: tex.emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.85,
      vertexColors: true, roughness: 0.82, metalness: 0.08,
    });
    m.userData.shared = true;
    cache.set(key, m);
  }
  return cache.get(key);
}

/** Accumulates quads with world-space UVs so textures run continuously across tiles. */
class Quads {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
  }

  quad(pts, uvs, shades) {
    const n = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(...pts[i]);
      this.uv.push(...uvs[i]);
      this.col.push(shades[i], shades[i], shades[i]);
    }
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }

  top(x0, z0, x1, z1, y, shades = [1, 1, 1, 1], scale = 8) {
    this.quad(
      [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]],
      [[x0 / scale, -z1 / scale], [x1 / scale, -z1 / scale], [x1 / scale, -z0 / scale], [x0 / scale, -z0 / scale]],
      shades
    );
  }

  side(dir, x0, z0, x1, z1, y0, y1, scale = 4) {
    const faces = {
      px: [[x1, z1], [x1, z0], -z1, -z0, 1],
      nx: [[x0, z0], [x0, z1], z0, z1, 0.8],
      pz: [[x0, z1], [x1, z1], x0, x1, 0.9],
      nz: [[x1, z0], [x0, z0], -x1, -x0, 0.8],
    };
    const [a, b, u0, u1, light] = faces[dir];
    const lo = (y0 < 0.01 ? 0.5 : 0.85) * light;
    this.quad(
      [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]],
      [[u0 / scale, y0 / scale], [u1 / scale, y0 / scale], [u1 / scale, y1 / scale], [u0 / scale, y1 / scale]],
      [lo, lo, light * 1.08, light * 1.08]
    );
  }

  box(x0, y0, z0, x1, y1, z1, scale = 4) {
    for (const d of ['px', 'nx', 'pz', 'nz']) this.side(d, x0, z0, x1, z1, y0, y1, scale);
    this.top(x0, z0, x1, z1, y1, [1, 1, 1, 1], scale);
  }

  mesh(material, shadows = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    m.castShadow = shadows;
    return m;
  }
}

class Level {
  constructor(theme) {
    this.group = new THREE.Group();
    this.theme = theme;
    this.lights = []; // candidate positions for the point-light pool
    this.animators = [];
    this.t = 0;
  }

  addLight(x, y, z, color, power = 1) {
    this.lights.push({ pos: new THREE.Vector3(x, y, z), color: new THREE.Color(color), power, phase: Math.random() * 9 });
  }

  glow(x, y, z, color, size, opacity = 0.7, flicker = 0) {
    const s = glowSprite(color, size, opacity);
    s.position.set(x, y, z);
    this.group.add(s);
    if (flicker) {
      const phase = Math.random() * 9;
      this.animators.push((t) => {
        const k = 1 + Math.sin(t * 11 + phase) * flicker + Math.sin(t * 23 + phase * 2) * flicker * 0.5;
        s.scale.set(size * k, size * k, 1);
      });
    }
    return s;
  }

  flame(x, y, z, color) {
    const core = new THREE.Mesh(geo.cone(0.12, 0.34, 7), new THREE.MeshBasicMaterial({ color: '#fff0c0', toneMapped: false }));
    core.position.set(x, y, z);
    this.group.add(core);
    const phase = Math.random() * 9;
    this.animators.push((t) => {
      core.scale.set(1, 1 + Math.sin(t * 17 + phase) * 0.25, 1);
      core.rotation.y = t * 3 + phase;
    });
    this.glow(x, y + 0.08, z, color, 1.5, 0.75, 0.09);
  }

  portal(x, y, z, yaw, radius, inner, outer) {
    const tex = swirlTexture(inner, outer);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 36),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })
    );
    disc.position.set(x, y, z);
    disc.rotation.y = yaw;
    this.group.add(disc);
    this.animators.push((t) => {
      tex.rotation = -t * 1.3;
      const k = 1 + Math.sin(t * 2.4) * 0.025;
      disc.scale.set(k, k, 1);
    });
    this.glow(x, y, z, inner, radius * 3.6, 0.35, 0.04);
  }

  update(dt) {
    this.t += dt;
    for (const fn of this.animators) fn(this.t, dt);
  }

  dispose() {
    disposeTree(this.group);
  }
}

function lcg(seed) {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// ── Rift floors ─────────────────────────────────────────────────────────────

export function buildDungeon(floor) {
  return furnishRift(floor, Level, Quads);
}


// ── Angie's Pub ─────────────────────────────────────────────────────────────

export function buildTown(town) {
  return furnishPub(new Level({
    bg: '#14162d', hemi: ['#a397da','#582f4f'], hemiPower: 1.31, sun: '#ffd9b7', sunPower: 1.34,
    player: '#ffe7c5', playerPower: 12, playerRange: 11, torchPower: 16, torchRange: 10,
  }), town, lcg(4242));
}

// ── Title scene ─────────────────────────────────────────────────────────────

export function buildTitle() {
  const level = new Level({
    bg: '#151238', hemi: ['#96a4ff', '#58384c'], hemiPower: 0.92, sun: '#ffd0a0', sunPower: 1.35,
    player: '#ffd0a0', playerPower: 8, playerRange: 10, torchPower: 19, torchRange: 15, fog: ['#1a1640', 20, 62],
  });
  const rng = lcg(99);
  const parts = new Parts();
  const street = surfaceMaterial('title-street', ['cobble', { base: '#56526e', alt: '#46425e', grout: '#181420', seed: 51 }]);
  const path = surfaceMaterial('title-path', ['flags', { base: '#8c7460', alt: '#756052', grout: '#2a1e18', glow: '#00e6e6', crackCount: 3, seed: 53 }]);
  const groundQ = new Quads(), pathQ = new Quads();
  groundQ.top(-40, -45, 40, 20, 0);
  pathQ.top(-1.6, -9, 5.2, 14, 0.015);

  prop.riftArch(parts.at([2.4, 0, -9], 0, 1.55));
  level.portal(2.4, 4.1, -9, 0, 2.4, '#59f4ff', '#5a2cb8');
  level.addLight(2.4, 3.5, -7.4, '#52e8ff', 2.2);
  prop.statue(parts.at([-2.6, 0, -8], 0.25, 1.25));
  prop.statue(parts.at([7.6, 0, -8], -0.25, 1.25));

  // shopfront on the left, behind the logo
  parts.add(geo.box(5.5, 7, 5, 0.12), '#5c3a4e', { p: [-8.4, 3.5, -5], shade: 0.7 });
  parts.add(geo.box(6.1, 0.5, 5.6, 0.12), '#8a5a34', { p: [-8.4, 3.7, -5] });
  parts.add(geo.box(1.7, 3.0, 0.16, 0.08), '#4a2c20', { p: [-7.4, 1.5, -2.45] });
  for (const x of [-9.8, -6.6]) parts.lit(geo.box(1.0, 1.15, 0.06, 0), '#ffc872', { p: [x, 5.3, -2.47] });
  for (const [x, z] of [[-5.4, -2.2], [-3.2, -6.5], [8.2, -5.5], [8.6, 1]]) {
    prop.lampPost(parts.at([x, 0, z]));
    level.glow(x, 3.05, z, '#ffc872', 2.6, 0.65, 0.05);
    level.addLight(x, 3.05, z + 0.4, '#ffb45a', 1);
  }
  prop.crate(parts.at([-4.4, 0, -4.4], 0.4), '#3fe8ff');
  prop.barrel(parts.at([-5.6, 0, -0.9]));
  prop.barrel(parts.at([6.9, 0, -4.2]));
  prop.crate(parts.at([8.1, 0, -2.6], -0.3), '#ff58c8');
  prop.crystal(parts.at([5.9, 0, -6.4], 0, 1.2), '#c47bff');
  prop.plant(parts.at([-4.9, 0, -1.6]));

  for (let x = -34; x < 36; x += 7.5) {
    prop.building(parts.at([x + rng() * 2, 0, -23 - rng() * 9]), 5 + rng() * 2, 7 + rng() * 15, 5, rng() < 0.5 ? '#2c2852' : '#243456', rng);
  }
  for (const x of [-19, -15, 15, 19]) prop.building(parts.at([x, 0, -10 - rng() * 5]), 4.5, 6 + rng() * 7, 4.5, '#33264c', rng);

  // binary rain
  const glyphs = ['0', '1'].map((ch) => textPlane(ch, { color: '#4dffa0', width: 0.34, height: 0.34 }));
  const drops = [];
  for (let i = 0; i < 90; i++) {
    const m = glyphs[i % 2].clone();
    m.material = glyphs[i % 2].material;
    m.position.set(rng() * 40 - 20, rng() * 13, -14 + rng() * 11);
    m.scale.setScalar(0.45 + rng() * 0.65);
    m.userData.speed = 1 + rng() * 2.6;
    level.group.add(m);
    drops.push(m);
  }
  level.animators.push((t, dt) => {
    for (const d of drops) {
      d.position.y -= d.userData.speed * dt;
      if (d.position.y < 0.2) d.position.y = 13;
    }
  });

  level.group.add(groundQ.mesh(street, false), pathQ.mesh(path, false), parts.build());
  return level;
}
