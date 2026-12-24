// Item pictures. Weapons, armour and helms use the NeoTokyo art itself; potions,
// scrolls and charms are small renders pixelated to match. Also builds the
// models for loot on the ground, and the portraits.
import * as THREE from 'three';
import { Parts, geo, disposeTree } from './kit.js';
import { Humanoid, heroSpec } from './hero.js';
import { createPet } from './creatures.js';
import { weaponFromArt, artUrl } from './weaponArt.js';
import { copyModel } from './models.js';

const ACC_COLORS = { ring: '#37f0ff', charm: '#59ff9a', belt: '#ff8a3c', core: '#b48cff', idol: '#ffd23c' };

/** Shapes for 'potion' | 'vial' | 'scroll' | 'orb' | 'heal', or a charm item. */
function trinketParts(p, d) {
  if (d === 'quest') {
    p.add(geo.box(.73,.86,.25,.057),'#845313',{p:[0,.52,0]});
    p.add(geo.box(.61,.74,.27,.04),'#251c32',{p:[0,.52,0]});
    for (const s of [-1,1]) {
      p.lit(geo.box(.32,.32,.025,.018),'#ffdb64',{p:[0,.52,s*.142],r:[0,0,Math.PI/4]});
      for(let j=0;j<4;j++)p.add(geo.box(.084,.17,.04,.006),'#e8a748',{p:[j*.12-.18,.15,s*.14]});
    }
  } else if (Chips.isChip(d)) {
    const color = Chips.types[d.baseId].color;
    // Connector pins, copper traces, raised ceramic die and grade LEDs.
    p.add(geo.box(.65,.65,.12,.024),'#143739',{p:[0,.41,0]});
    p.add(geo.box(.58,.59,.02,0),'#236160',{p:[0,.41,.06]});
    for (let i=-3;i<=3;i++) {
      p.add(geo.box(.052,.16,.065,.005),'#ffd468',{p:[i*.082,.085,.03]});
    }
    for (const side of [-1,1]) for (const y of [.32,.42,.52]) {
      p.add(geo.box(.16,.036,.025,0),'#e4ad55',{p:[side*.23,y,.079]});
    }
    p.add(geo.box(.4,.4,.09,.014),'#101527',{p:[0,.425,.11]});
    p.lit(geo.box(.31,.31,.03,.01),color,{p:[0,.425,.158]});
    p.add(geo.box(.2,.2,.03,.01),'#111529',{p:[0,.425,.18]});
    p.lit(geo.box(.088,.088,.025,0),color,{p:[0,.425,.2],r:[0,0,Math.PI/4]});
    for (let i=0;i<d.grade;i++) p.lit(geo.box(.095,.05,.03,0),color,{p:[i*.135-.17,.673,.08]});
  } else if (d === 'potion' || d === 'vial') {
    const round = d === 'potion';
    p.lit(geo.sphere(round ? 0.27 : 0.2, 20, 14), round ? '#ff3a4c' : '#7a5cff', { p: [0, 0.27, 0], s: [1, round ? 1 : 1.45, 1], shade: 0.55 });
    p.add(geo.torus(round ? 0.27 : 0.2, 0.03), '#d9aa55', { p: [0, 0.27, 0], r: [Math.PI / 2, 0, 0] });
    p.add(geo.cyl(0.085, 0.1, 0.2), '#cfe0ee', { p: [0, 0.6, 0] });
    p.add(geo.cyl(0.115, 0.115, 0.07), '#d9aa55', { p: [0, 0.7, 0] });
    p.add(geo.cyl(0.075, 0.065, 0.11), '#7a5234', { p: [0, 0.79, 0] });
  } else if (d === 'scroll') {
    p.add(geo.cyl(0.14, 0.14, 0.6, 18), '#e8d8ac', { p: [0, 0.2, 0], r: [0, 0, Math.PI / 2] });
    for (const sx of [-1, 1]) p.add(geo.cyl(0.18, 0.18, 0.07, 18), '#d9aa55', { p: [sx * 0.33, 0.2, 0], r: [0, 0, Math.PI / 2] });
    p.lit(geo.cyl(0.152, 0.152, 0.1, 18), '#5ac8ff', { p: [0, 0.2, 0], r: [0, 0, Math.PI / 2] });
  } else if (d === 'heal') {
    p.lit(geo.box(0.18, 0.54, 0.18, 0.08), '#4dff8a', { p: [0, 0.3, 0] });
    p.lit(geo.box(0.54, 0.18, 0.18, 0.08), '#4dff8a', { p: [0, 0.3, 0] });
  } else if (typeof d === 'string') {
    p.lit(geo.ico(0.28, 1), '#b48cff', { p: [0, 0.3, 0], shade: 0.7, noise: 0.3 });
    p.add(geo.torus(0.38, 0.03), '#d9aa55', { p: [0, 0.3, 0], r: [1.2, 0.4, 0] });
  } else {
    const gem = d.identified ? ACC_COLORS[d.baseId] || '#37f0ff' : '#9a8ab8';
    if (d.baseId === 'belt') {
      p.add(geo.torus(0.34, 0.085), '#7a5434', { p: [0, 0.3, 0], r: [1.25, 0, 0] });
      p.add(geo.box(0.22, 0.19, 0.08, 0.03), '#d9aa55', { p: [0, 0.2, 0.35] });
      p.lit(geo.oct(0.065), gem, { p: [0, 0.2, 0.41] });
    } else if (d.baseId === 'core' || d.baseId === 'idol') {
      p.add(geo.cyl(0.2, 0.28, 0.14, 10), '#d9aa55', { p: [0, 0.07, 0] });
      p.lit(geo.ico(0.23, d.baseId === 'core' ? 1 : 0), gem, { p: [0, 0.39, 0], shade: 0.6 });
    } else {
      p.add(geo.torus(0.24, 0.06), '#d9aa55', { p: [0, 0.27, 0] });
      p.lit(geo.oct(0.12), gem, { p: [0, 0.55, 0] });
    }
  }
}

const sprites = new Map();
function artSprite(key, tint) {
  let map = sprites.get(key);
  if (!map) {
    map = new THREE.TextureLoader().load(artUrl(key));
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    sprites.set(key, map);
  }
  const info = ITEM_ART[key];
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: tint || '#ffffff', alphaTest: 0.5, toneMapped: false }));
  const h = 0.78;
  sprite.scale.set((h * info.w) / info.h, h, 1);
  sprite.position.y = 0.42;
  return sprite;
}

/** The model for an item (or consumable name) lying on the ground. */
export function itemModel(desc) {
  if (typeof desc !== 'string' && desc.art) {
    const group = new THREE.Group();
    if (desc.slot === 'weapon' && desc.identified) {
      const made = copyModel(desc.art);
      const weapon = made ? made.scene : weaponFromArt(desc.art, desc.baseId);
      if (weapon) {
        weapon.rotation.z = Math.PI / 2; // lying flat
        group.add(weapon);
        group.updateMatrixWorld(true);
        const c = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
        weapon.position.set(-c.x, 0.06 - c.y, -c.z);
        return group;
      }
    }
    // unidentified gear shows only as a dark shape
    group.add(artSprite(desc.art, desc.identified ? null : '#3a2858'));
    return group;
  }
  const p = new Parts();
  trinketParts(p, desc);
  return p.build();
}

// ── Offscreen rendering ─────────────────────────────────────────────────────

let studio = null;
function getStudio() {
  if (studio) return studio;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(256, 256, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#dfe6ff', '#4a3428', 2.1));
  const sun = new THREE.DirectionalLight('#fff0d8', 2.4);
  sun.position.set(2, 3, 4);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  studio = { renderer, scene, camera };
  return studio;
}

function render(object, center, half) {
  const { renderer, scene, camera } = getStudio();
  camera.left = camera.bottom = -half;
  camera.right = camera.top = half;
  camera.position.set(center.x, center.y, center.z + 10);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  scene.add(object);
  renderer.render(scene, camera);
  scene.remove(object);
  return renderer.domElement;
}

const snapshot = (object, center, half) => render(object, center, half).toDataURL('image/png');

/** Shrink to a few dozen pixels and outline in black, like the citizen art. */
function pixelate(source, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 1, 1, size - 2, size - 2);
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  const solid = new Uint8Array(size * size);
  for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] > 100 ? 1 : 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (solid[i]) {
        for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.round(d[i * 4 + k] / 28) * 28;
        d[i * 4 + 3] = 255;
      } else {
        const edge = (x > 0 && solid[i - 1]) || (x < size - 1 && solid[i + 1]) || (y > 0 && solid[i - size]) || (y < size - 1 && solid[i + size]);
        d.set(edge ? [8, 5, 10, 255] : [0, 0, 0, 0], i * 4);
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

const iconCache = new Map();
/** Image URL for an item object or a consumable name. */
export function itemIcon(desc) {
  if (typeof desc !== 'string' && desc.art) return artUrl(desc.art);
  const key = typeof desc === 'string' ? desc : [desc.baseId, desc.identified, desc.grade].join('|');
  if (iconCache.has(key)) return iconCache.get(key);
  const holder = new THREE.Group();
  const p = new Parts();
  trinketParts(p, desc);
  const model = p.build();
  model.rotation.y = -0.4;
  holder.rotation.x = 0.2;
  holder.add(model);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  const size = box.getSize(new THREE.Vector3());
  const url = pixelate(render(holder, box.getCenter(new THREE.Vector3()), Math.max(size.x, size.y) * 0.55), 36);
  disposeTree(holder);
  iconCache.set(key, url);
  return url;
}

export function heroPortrait(player) {
  const h = new Humanoid(heroSpec(player));
  h.update(0.016, {});
  h.root.rotation.y = 0.4;
  const url = snapshot(h.root, new THREE.Vector3(0, 2.16, 0), 0.54);
  h.dispose();
  return url;
}

/** Full-length figure for the equipment screen. */
export function heroFigure(player) {
  const h = new Humanoid(heroSpec(player));
  h.update(0.016, { pose: 'show' });
  h.root.rotation.y = 0.25;
  const url = snapshot(h.root, new THREE.Vector3(0, 1.32, 0), 1.55);
  h.dispose();
  return url;
}

export function petPortrait(type) {
  const pet = createPet(type);
  if (type==='hound' && pet.head) {
    pet.t=.5;
    pet.update(0,{});
    pet.root.rotation.y=.32;
    const url=snapshot(pet.root,new THREE.Vector3(.15,1.01,.45),.54);
    pet.dispose();
    return url;
  }
  pet.update(0.016, {});
  pet.root.rotation.y = 0.75;
  pet.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pet.rig);
  const c = box.getCenter(new THREE.Vector3());
  c.y += 0.1;
  const url = snapshot(pet.root, c, 0.72);
  pet.dispose();
  return url;
}

export function itemColor(item) {
  return item ? Rarity.colors[Rarity.of(item)] : '#f4ead0';
}

// The final hex pair gives tiles and loot labels a 50% tint. Rarity stays
// fully visible on the border and name.
export function itemBackground(item) {
  return (itemEffectBand(item)?.color ?? '#37333f') + '80';
}
