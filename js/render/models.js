// Parts modelled in Blender (see tools/blender/), keyed like the NeoTokyo art they stand
// for. Whoever wears or holds that item gets the model: townsfolk and player alike.
// A model that fails to load is skipped, and the look built in code is used instead.
// The list of models comes from js/model_list.js, written by tools/blender/list_models.py.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

/** 'weapon/15-0' -> 'assets/models/weapon-15-0.glb' */
export const modelUrl = (key) => `assets/models/${key.replace('/', '-')}.glb`;
const loaded = new Map();
const pending = new Map();
const loader = new GLTFLoader();
const available = () => (typeof MODEL_LIST !== 'undefined' ? MODEL_LIST : []);

function load(key) {
  if (loaded.has(key)) return Promise.resolve();
  if (!pending.has(key)) {
    pending.set(key, loader.loadAsync(modelUrl(key)).then((gltf) => {
      // notes set on the Blender objects: what a part covers, how an item is carried
      const notes = {};
      gltf.scene.traverse((o) => {
        Object.assign(notes, o.userData);
        if (o.isMesh) o.geometry.userData.cached = true;
      });
      loaded.set(key, { scene: gltf.scene, notes });
    }).catch((err) => console.warn('missing model', key, err)));
  }
  return pending.get(key);
}

/** Start loading a model now (the game asks for what a character wears). Returns whether it is ready. */
export function want(key) {
  if (!key) return false;
  if (!loaded.has(key) && available().includes(key)) load(key);
  return loaded.has(key);
}

/** Load the models needed right away, then the rest of them in the background, a few at a time. */
export async function loadModels(first = [], background = true) {
  await Promise.all(first.map(load));
  if (!background) return;
  const rest = available().filter((k) => !loaded.has(k) && !pending.has(k));
  let next = 0;
  const worker = async () => { while (next < rest.length) await load(rest[next++]); };
  for (let i = 0; i < 3; i++) worker();
}

export const hasModel = (key) => loaded.has(key);

// A shop display uses the exported rest geometry, without skeletons, combat
// controllers or shadows. Keep the shared buffers and normal frustum culling.
export function displayModel(key) {
  const source=loaded.get(key);
  if(!source)return null;
  const display=new THREE.Group();
  display.name=key;
  source.scene.updateMatrixWorld(true);
  source.scene.traverse(o=>{
    if(!o.isMesh)return;
    const mesh=new THREE.Mesh(o.geometry,o.material.clone());
    mesh.applyMatrix4(o.matrixWorld);
    display.add(mesh);
  });
  return display;
}

/**
 * A fresh copy of the model for an art key (shared geometry, its own materials), or null.
 * `morphs` lists parts that change shape (the Charge Blade's axe and sword): set `form` from 0 to 1.
 */
export function copyModel(key) {
  const source = key && loaded.get(key);
  if (!source) return null;
  const scene = clone(source.scene);
  const materials = new Map();
  const morphs = [];
  scene.traverse((o) => {
    if (o.userData && o.userData.morph) {
      const m = JSON.parse(o.userData.morph);
      morphs.push({ node: o, rx: m.rx || 0, dy: m.dy || 0, y: o.position.y });
    }
    if (!o.isMesh) return;
    if (!materials.has(o.material)) materials.set(o.material, o.material.clone());
    o.material = materials.get(o.material);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  });
  for (const m of materials.values()) {
    m.userData.glow = m.emissive.clone(); // what the hit flash puts back
    m.userData.glowPower = m.emissiveIntensity;
  }
  const model = { scene, notes: source.notes, materials: [...materials.values()], morphs };
  model.setForm = (k) => {
    for (const m of morphs) {
      m.node.rotation.x = m.rx * k;
      m.node.position.y = m.y + m.dy * k;
    }
  };
  return model;
}
