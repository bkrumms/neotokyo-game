// Weapons in the world are cut straight from the NeoTokyo art: the picture on
// both faces, with real thickness around its outline.
import * as THREE from 'three';

const images = new Map();
const built = new Map();

export const artUrl = (key) => `assets/items/neotokyo/${key}.png`;

/** Weapon images must be decoded before models can be cut from them. */
export function loadWeaponArt() {
  const keys = Object.keys(ITEM_ART).filter((k) => k.startsWith('weapon/'));
  return Promise.all(keys.map((key) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images.set(key, img); resolve(); };
    img.onerror = () => { console.warn('missing art', key); resolve(); };
    img.src = artUrl(key);
  })));
}

// how long each weapon class is in the hand, in world units
const LENGTH = { knife: 0.66, saber: 1.12, blade: 1.36, cleaver: 1.2, greatsword: 1.62, colossus: 1.5, pistol: 0.66, rifle: 1.18, cannon: 1.34, arc: 1.1 };
const SPECIAL = { 'weapon/3': 0.4, 'weapon/17': 0.8 };
const THICK = 0.055;

function build(key, length) {
  const img = images.get(key);
  const w = img.width, h = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, w, h).data;
  const info = ITEM_ART[key];
  const s = length / h;
  const gx = info.gx * w, gy = info.gy * h;
  // image up is +Y, image right is -Z, the grip sits at the origin
  const Y = (v) => (gy - v) * s;
  const Z = (u) => -(u - gx) * s;

  const faces = new THREE.BufferGeometry();
  const fp = [], fn = [], fu = [], fi = [];
  for (const [x, nx] of [[THICK / 2, 1], [-THICK / 2, -1]]) {
    const at = fp.length / 3;
    for (const [u, v] of [[0, h], [w, h], [w, 0], [0, 0]]) {
      fp.push(x, Y(v), Z(u));
      fn.push(nx, 0, 0);
      fu.push(u / w, 1 - v / h);
    }
    fi.push(...(nx > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => at + i));
  }
  faces.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  faces.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
  faces.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
  faces.setIndex(fi);

  const ep = [], ec = [], ei = [];
  const solid = (u, v) => u >= 0 && v >= 0 && u < w && v < h && data[(v * w + u) * 4 + 3] > 127;
  const color = new THREE.Color();
  for (let v = 0; v < h; v++) {
    for (let u = 0; u < w; u++) {
      if (!solid(u, v)) continue;
      const o = (v * w + u) * 4;
      color.setRGB(data[o] / 255, data[o + 1] / 255, data[o + 2] / 255, THREE.SRGBColorSpace);
      const sides = [[solid(u - 1, v), u, v, u, v + 1], [solid(u + 1, v), u + 1, v, u + 1, v + 1], [solid(u, v - 1), u, v, u + 1, v], [solid(u, v + 1), u, v + 1, u + 1, v + 1]];
      for (const [covered, u0, v0, u1, v1] of sides) {
        if (covered) continue;
        const at = ep.length / 3;
        ep.push(THICK / 2, Y(v0), Z(u0), THICK / 2, Y(v1), Z(u1), -THICK / 2, Y(v1), Z(u1), -THICK / 2, Y(v0), Z(u0));
        for (let k = 0; k < 4; k++) ec.push(color.r * 0.75, color.g * 0.75, color.b * 0.75);
        ei.push(at, at + 1, at + 2, at, at + 2, at + 3);
      }
    }
  }
  const edge = new THREE.BufferGeometry();
  edge.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
  edge.setAttribute('color', new THREE.Float32BufferAttribute(ec, 3));
  edge.setIndex(ei);
  edge.computeVertexNormals();

  const map = new THREE.Texture(img);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.needsUpdate = true;
  const faceMat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.46, alphaTest: 0.5, roughness: 0.55, metalness: 0.2 });
  const edgeMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3, emissive: '#101018' });
  faces.userData.cached = edge.userData.cached = true;
  faceMat.userData.shared = edgeMat.userData.shared = true;
  return { faces, edge, faceMat, edgeMat };
}

/** A weapon model for an item art key, grip at the origin, pointing up +Y. */
export function weaponFromArt(key, baseId) {
  if (!key || !images.has(key)) return null;
  const length = SPECIAL[key] || LENGTH[baseId] || 1;
  const id = key + '|' + length;
  if (!built.has(id)) built.set(id, build(key, length));
  const b = built.get(id);
  const group = new THREE.Group();
  const faces = new THREE.Mesh(b.faces, b.faceMat);
  const edge = new THREE.Mesh(b.edge, b.edgeMat);
  edge.castShadow = faces.castShadow = true;
  group.add(faces, edge);
  return group;
}
