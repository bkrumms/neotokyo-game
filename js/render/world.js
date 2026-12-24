// Builds the three kinds of level: Rift floors, Angie's Pub, and the title scene.
import * as THREE from 'three';
import { geo, glowSprite, disposeTree } from './kit.js';
import { swirlTexture } from './textures.js';
import { furnishPub } from './pub.js';
import { furnishRift } from './rift.js';
import { buildCity } from './titleCity.js';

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
    this.actors = [];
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
    const glow = this.glow(x, y, z, inner, radius * 3.6, 0.35, 0.04);
    return { disc, glow };
  }

  update(dt) {
    this.t += dt;
    for (const fn of this.animators) fn(this.t, dt);
  }

  dispose() {
    this.disposed = true;
    for (const actor of this.actors) {
      this.group.remove(actor.root);
      actor.dispose();
    }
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
    bg: '#14162d', hemi: ['#abbefa','#693564'], hemiPower: 1.38, sun: '#e9e1ff', sunPower: 1.28,
    player: '#fff1e6', playerPower: 12, playerRange: 11, torchPower: 16, torchRange: 10,
  }), town, lcg(4242));
}

// ── Title scene ─────────────────────────────────────────────────────────────

export function buildTitle() {
  const level = new Level({
    bg: '#110c25', hemi: ['#b7bafe', '#603780'], hemiPower: 1.25, sun: '#ffdfdc', sunPower: 1.28,
    fog: ['#55386e', 18, 123],
    player: '#ffe0d4', playerPower: 8, playerRange: 9, torchPower: 15, torchRange: 9,
  });
  // Keep the 3D citizen and companion lit by the signs in Byte Street.
  level.addLight(1, 2.9, -.5, '#ff1681', 2.65);
  level.addLight(4.6, 2.4, .4, '#13bdff', 2.3);
  level.addLight(-.8, 1.2, 1.1, '#537aff', 1.65);
  buildCity(level, lcg(519));

  // A single draw call for the rain between the models and the street.
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const rand = lcg(99);
    const drops = new Float32Array(320 * 6);
    for (let i = 0; i < drops.length; i += 6) {
      drops[i] = rand() * 24 - 12;
      drops[i + 1] = rand() * 11 - 1;
      drops[i + 2] = drops[i + 5] = -rand() * 10;
      drops[i + 3] = drops[i] - .018;
      drops[i + 4] = drops[i + 1] - rand() * .16 - .07;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(drops, 3));
    level.group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: '#cbd9ff', transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false,
    })));
    level.animators.push((_, dt) => {
      for (let i = 0; i < drops.length; i += 6) {
        const step = drops[i + 1] < -1 ? 11 : -dt * 5.8;
        drops[i + 1] += step;
        drops[i + 4] += step;
        drops[i] += step * .1;
        drops[i + 3] += step * .1;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }
  return level;
}
