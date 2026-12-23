// Smooth organic modelling in code: shapes are blended as distance fields,
// skinned into one continuous surface (surface nets) and weighted to bones,
// so limbs bend instead of looking like stacked blocks.
import * as THREE from 'three';

const hypot3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

/** Tapered capsule from a to b. opts.flat squashes it front-to-back. */
export function limb(a, b, ra, rb, color, opts = {}) {
  return { type: 'limb', a, b, ra, rb, color, flat: 1, ...opts };
}

export function blob(c, r, color, opts = {}) {
  return { type: 'blob', c, r: typeof r === 'number' ? [r, r, r] : r, color, ...opts };
}

export function slab(c, half, round, color, opts = {}) {
  return { type: 'slab', c, half, round, color, ...opts };
}

function compile(p) {
  let d, lo, hi;
  if (p.type === 'blob') {
    const [cx, cy, cz] = p.c, [rx, ry, rz] = p.r;
    const low = Math.min(rx, ry, rz);
    d = (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const k0 = hypot3(dx / rx, dy / ry, dz / rz);
      const k1 = hypot3(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
      return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -low;
    };
    lo = [cx - rx, cy - ry, cz - rz];
    hi = [cx + rx, cy + ry, cz + rz];
  } else if (p.type === 'slab') {
    const [cx, cy, cz] = p.c, [hx, hy, hz] = p.half, r = p.round;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot || [0, 0, 0]))).invert();
    const v = new THREE.Vector3();
    d = (x, y, z) => {
      v.set(x - cx, y - cy, z - cz).applyQuaternion(q);
      const qx = Math.abs(v.x) - hx + r, qy = Math.abs(v.y) - hy + r, qz = Math.abs(v.z) - hz + r;
      return hypot3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
    };
    const R = hypot3(hx, hy, hz);
    lo = [cx - R, cy - R, cz - R];
    hi = [cx + R, cy + R, cz + R];
  } else {
    // rounded cone (after Inigo Quilez)
    const f = p.flat;
    const [ax, ay] = p.a, [bx0, by0] = p.b;
    const az = p.a[2] / f, bz0 = p.b[2] / f;
    const bax = bx0 - ax, bay = by0 - ay, baz = bz0 - az;
    const l2 = bax * bax + bay * bay + baz * baz || 1e-6;
    const rr = p.ra - p.rb, a2 = l2 - rr * rr, il2 = 1 / l2;
    d = (x, y, z) => {
      const pax = x - ax, pay = y - ay, paz = z / f - az;
      const yy = pax * bax + pay * bay + paz * baz;
      const zz = yy - l2;
      const ex = pax * l2 - bax * yy, ey = pay * l2 - bay * yy, ez = paz * l2 - baz * yy;
      const x2 = ex * ex + ey * ey + ez * ez;
      const y2 = yy * yy * l2, z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      let out;
      if (Math.sign(zz) * a2 * z2 > k) out = Math.sqrt(x2 + z2) * il2 - p.rb;
      else if (Math.sign(yy) * a2 * y2 < k) out = Math.sqrt(x2 + y2) * il2 - p.ra;
      else out = (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - p.ra;
      return out * Math.min(1, f);
    };
    const R = Math.max(p.ra, p.rb);
    lo = [Math.min(p.a[0], p.b[0]) - R, Math.min(p.a[1], p.b[1]) - R, Math.min(p.a[2], p.b[2]) - R * Math.max(1, f)];
    hi = [Math.max(p.a[0], p.b[0]) + R, Math.max(p.a[1], p.b[1]) + R, Math.max(p.a[2], p.b[2]) + R * Math.max(1, f)];
  }
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const radius = hypot3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
  return { d, lo, hi, c, radius, color: new THREE.Color(p.color), bone: p.bone || 0, k: p.k };
}

/** Mesh one group of blended shapes. */
function surfaceNets(shapes, voxel, blend) {
  const prims = shapes.map(compile);
  for (const p of prims) if (p.k == null) p.k = blend;
  const field = (x, y, z) => {
    let f = 1e9;
    for (const p of prims) {
      // cheap rejection: nothing inside the bounding sphere can beat the field
      const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
      const reach = f + p.k + p.radius;
      if (reach < 0 || dx * dx + dy * dy + dz * dz > reach * reach) continue;
      const d = p.d(x, y, z);
      const h = Math.max(p.k - Math.abs(f - d), 0) / p.k;
      f = Math.min(f, d) - h * h * p.k * 0.25;
    }
    return f;
  };

  const min = [0, 1, 2].map((i) => Math.min(...prims.map((p) => p.lo[i])) - voxel * 2);
  const max = [0, 1, 2].map((i) => Math.max(...prims.map((p) => p.hi[i])) + voxel * 2);
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / voxel) + 1);
  const [nx, ny, nz] = n;
  const values = new Float32Array(nx * ny * nz);
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) values[x + nx * (y + ny * z)] = field(min[0] + x * voxel, min[1] + y * voxel, min[2] + z * voxel);
    }
  }

  const cellId = new Int32Array(nx * ny * nz).fill(-1);
  const verts = [];
  const step = [1, nx, nx * ny];
  const corner = Array.from({ length: 8 }, (_, i) => (i & 1) + (i & 2 ? nx : 0) + (i & 4 ? nx * ny : 0));
  const edges = [];
  for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) edges.push([i, i | bit]);
  const v = new Array(8);
  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const at = x + nx * (y + ny * z);
        let mask = 0;
        for (let i = 0; i < 8; i++) {
          v[i] = values[at + corner[i]];
          if (v[i] < 0) mask |= 1 << i;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, count = 0;
        for (const [a, b] of edges) {
          if ((v[a] < 0) === (v[b] < 0)) continue;
          const t = v[a] / (v[a] - v[b]);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          count++;
        }
        cellId[at] = verts.length;
        verts.push([min[0] + (x + sx / count) * voxel, min[1] + (y + sy / count) * voxel, min[2] + (z + sz / count) * voxel]);
      }
    }
  }

  const index = [];
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const p = [x, y, z];
        const at = x + nx * (y + ny * z);
        for (let axis = 0; axis < 3; axis++) {
          const u = (axis + 1) % 3, w = (axis + 2) % 3;
          if (p[axis] >= n[axis] - 1 || p[u] < 1 || p[w] < 1) continue;
          const inside = values[at] < 0;
          if (inside === values[at + step[axis]] < 0) continue;
          const quad = [cellId[at - step[u] - step[w]], cellId[at - step[w]], cellId[at], cellId[at - step[u]]];
          if (quad.some((q) => q < 0)) continue;
          if (!inside) quad.reverse();
          index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        }
      }
    }
  }
  return { prims, field, verts, index };
}

/**
 * Build one geometry from several groups. Shapes blend within a group only, so
 * separate groups (an arm and the ribs, say) never web together.
 * groups: [{ shapes, blend, voxel }]; skinned adds bone weights.
 */
export function sculpt(groups, { voxel = 0.027, blend = 0.05, skinned = false, falloff = 0.045 } = {}) {
  const pos = [], nor = [], col = [], skinI = [], skinW = [], index = [];
  const c = new THREE.Color();
  for (const group of groups) {
    if (!group.shapes.length) continue;
    const { prims, field, verts, index: tris } = surfaceNets(group.shapes, group.voxel || voxel, group.blend || blend);
    const base = pos.length / 3;
    const e = 0.004;
    for (const p of verts) {
      let [x, y, z] = p;
      let gx = 0, gy = 1, gz = 0;
      for (let pass = 0; pass < 2; pass++) {
        gx = field(x + e, y, z) - field(x - e, y, z);
        gy = field(x, y + e, z) - field(x, y - e, z);
        gz = field(x, y, z + e) - field(x, y, z - e);
        const len = hypot3(gx, gy, gz) || 1;
        gx /= len; gy /= len; gz /= len;
        if (pass) break;
        // pull the vertex onto the true surface for a clean silhouette
        const f = Math.max(-0.015, Math.min(0.015, field(x, y, z)));
        x -= gx * f; y -= gy * f; z -= gz * f;
      }
      pos.push(x, y, z);
      nor.push(gx, gy, gz);

      const dist = prims.map((q) => q.d(x, y, z));
      const near = Math.min(...dist);
      let r = 0, g = 0, b = 0, total = 0;
      const bones = new Map();
      prims.forEach((q, i) => {
        const w = Math.exp(-(dist[i] - near) / 0.007);
        r += q.color.r * w; g += q.color.g * w; b += q.color.b * w; total += w;
        if (skinned) {
          const s = Math.exp(-(dist[i] - near) / falloff);
          if (s > 0.02) bones.set(q.bone, Math.max(bones.get(q.bone) || 0, s));
        }
      });
      // soft painted shading: creases darker, upward faces lighter
      const open = Math.max(0, Math.min(1, field(x + gx * 0.075, y + gy * 0.075, z + gz * 0.075) / 0.075));
      const shade = (0.66 + 0.34 * open) * (0.9 + 0.13 * gy);
      c.setRGB((r / total) * shade, (g / total) * shade, (b / total) * shade);
      col.push(c.r, c.g, c.b);

      if (skinned) {
        const top = [...bones].sort((m, k) => k[1] - m[1]).slice(0, 4);
        const sum = top.reduce((s, t) => s + t[1], 0) || 1;
        for (let i = 0; i < 4; i++) {
          skinI.push(top[i] ? top[i][0] : 0);
          skinW.push(top[i] ? top[i][1] / sum : 0);
        }
      }
    }
    for (const i of tris) index.push(base + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (skinned) {
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinI, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  }
  geo.setIndex(index);
  return geo;
}

const cache = new Map();
/** Sculpting takes a few dozen milliseconds, so identical models share geometry. */
export function sculptCached(groups, options) {
  const key = JSON.stringify([groups, options]);
  let geo = cache.get(key);
  if (!geo) {
    geo = sculpt(groups, options);
    geo.userData.cached = true;
    cache.set(key, geo);
  }
  return geo;
}

/** A rigid smooth part, ready to hang on a joint. */
export function smoothMesh(shapes, material, options) {
  const mesh = new THREE.Mesh(sculptCached([{ shapes }], options), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
