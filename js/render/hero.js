// Modular Citizen and Rook rigs, with a procedural fallback for missing parts.
// Models face +Z; the character's right hand is on -X.
import * as THREE from 'three';
import { Parts, geo, makeMats, glowSprite, disposeTree } from './kit.js';
import { limb, blob, slab, sculptCached } from './sdf.js';
import { weaponFromArt } from './weaponArt.js';
import { heavyGrip, gunGrip, fistGrip, bladeGrip } from './heavyGrip.js';
import { copyModel, want } from './models.js';
import { fitHands, wristGeometry } from './hands.js';
import { drape, fitPants } from './garments.js';

export const SKINS = ['#f2c8a4', '#d59d73', '#a5694a', '#6d4430', '#86a066', '#5493c4', '#b2646e'];
export const HAIR_COLORS = ['#67402c', '#b85826', '#dfb55c', '#d04066', '#38cfdc', '#8d68ea', '#e6e4ee'];
export const OUTFITS = ['#407fb2', '#aa435a', '#318768', '#8056ac', '#b57935', '#60677b'];
export const HAIR_STYLES = ['bald', 'spiky', 'mohawk', 'sweep', 'ponytail'];
export const HAIR_NAMES = ['Shaved', 'Spiked', 'Mohawk', 'Swept', 'Ponytail'];

const GOLD = '#d9aa55';
const STEEL = '#aab8cc';
const DARK = '#2a2730';
const LEATHER = '#6d4a2e';

const HIP_Y = 1.0;
const NECK_Y = 1.7;
const BONES = ['hips', 'torso', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'legR', 'kneeR'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const FULL_HELMS = ['helm', 'trooper', 'hood', 'insect', 'horned'];
const RANGED = ['pistol', 'rifle', 'cannon', 'arc'];
export const isRangedBase = (id) => RANGED.includes(id);

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const add = (a, d) => [a[0] + d[0], a[1] + d[1], a[2] + d[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const darker = (hex, k = 0.72) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

/** Joint positions in the bind pose (arms held slightly out). */
function joints(bulk) {
  const side = (sx) => ({
    sh: [sx * 0.31 * bulk, 1.55, -0.01],
    el: [sx * (0.31 * bulk + 0.11), 1.25, -0.012],
    hand: [sx * (0.31 * bulk + 0.19), 0.93, 0.02],
    hip: [sx * 0.135 * bulk, 0.97, 0],
    knee: [sx * (0.135 * bulk + 0.022), 0.54, 0.012],
    ankle: [sx * (0.135 * bulk + 0.032), 0.14, 0],
  });
  return { L: side(1), R: side(-1) };
}

/** Which colours go where for each kind of outfit. */
function palette(s) {
  const main = s.armorMain, accent = s.armorAccent;
  const p = { top: s.outfit, forearm: s.skin, legs: s.pants, shell: null, trim: accent || '#37f0ff' };
  switch (s.armor) {
    case 'rags': p.top = main || s.outfit; break;
    case 'vest': p.shell = main || '#3f6f86'; p.trim = accent || '#72a6bc'; break;
    case 'coat':
    case 'longcoat': p.top = s.coatColor || main || '#3d4684'; p.trim = s.coatTrim || accent || '#37f0ff'; p.forearm = p.top; break;
    case 'plate': p.shell = main || '#95a7c4'; p.top = '#66728a'; p.forearm = '#66728a'; p.legs = '#59647c'; p.trim = accent || GOLD; break;
    case 'aegis': p.shell = main || '#6a4c9a'; p.top = darker(p.shell, 0.55); p.forearm = p.top; p.legs = darker(p.shell, 0.4); p.trim = accent || GOLD; break;
    case 'bare': p.top = s.skin; break;
    default: break;
  }
  return p;
}

function hairShapes(style, color) {
  const h = { bone: B.head };
  const cap = () => [blob([0, 2.03, -0.036], [0.236, 0.188, 0.248], color, h), blob([0, 1.955, -0.098], [0.206, 0.19, 0.162], color, h)];
  const tuft = (a, b, ra, rb) => limb(a, b, ra, rb, color, { ...h, k: 0.025 });
  if (style === 'spiky') {
    const out = cap();
    out.push(tuft([0, 2.15, 0.07], [0.01, 2.34, 0.15], 0.078, 0.008), tuft([0, 2.1, -0.18], [0, 2.16, -0.38], 0.075, 0.008));
    for (const sx of [-1, 1]) {
      out.push(tuft([sx * 0.1, 2.15, 0.035], [sx * 0.23, 2.3, 0.07], 0.075, 0.008));
      out.push(tuft([sx * 0.075, 2.16, -0.085], [sx * 0.14, 2.32, -0.18], 0.075, 0.008));
      out.push(tuft([sx * 0.15, 2.0, -0.15], [sx * 0.3, 2.02, -0.28], 0.07, 0.008));
    }
    return out;
  }
  if (style === 'mohawk') {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const a = -0.72 + i * 0.37;
      const at = (r) => [0, 1.985 + Math.cos(a) * r, -0.014 - Math.sin(a) * r];
      out.push(limb(at(0.19), at(0.36 - Math.abs(i - 2.5) * 0.012), 0.058, 0.014, color, { ...h, k: 0.04 }));
    }
    return out;
  }
  if (style === 'sweep') {
    const out = cap();
    out.push(tuft([-0.13, 2.15, 0.13], [0.12, 2.15, 0.15], 0.074, 0.06), tuft([0.12, 2.15, 0.15], [0.235, 2.04, 0.095], 0.055, 0.014));
    for (const sx of [-1, 1]) out.push(blob([sx * 0.196, 1.975, -0.075], [0.062, 0.128, 0.135], color, h));
    return out;
  }
  if (style === 'ponytail') {
    const out = cap();
    out.push(blob([0, 2.08, -0.245], 0.09, color, h), tuft([0, 2.07, -0.275], [0, 1.86, -0.375], 0.086, 0.062), tuft([0, 1.86, -0.375], [0, 1.66, -0.31], 0.062, 0.012));
    out.push(tuft([-0.12, 2.15, 0.125], [0.13, 2.14, 0.13], 0.048, 0.045));
    return out;
  }
  return [];
}

/** The shapes that are blended into the skinned body. `cover` is what worn models hide. */
function bodyGroups(s, c, cover) {
  const b = s.bulk;
  const J = joints(b);
  const t = { bone: B.torso };
  const groups = [];
  const torso = [
    ...(cover.legs ? [] : [blob([0, 1.0, 0], [0.205 * b, 0.135, 0.15], s.pants, { bone: B.hips })]),
    limb([0, 1.06, 0], [0, 1.22, 0.004], 0.155 * b, 0.17 * b, c.top, { ...t, flat: 0.82 }),
    blob([0, 1.38, 0], [0.272 * b, 0.21, 0.178], c.top, t),
    limb([-0.19 * b, 1.52, -0.012], [0.19 * b, 1.52, -0.012], 0.108, 0.108, c.top, { ...t, flat: 0.95 }),
    limb([0, 1.62, -0.03], [0.2 * b, 1.545, -0.022], 0.072, 0.082, c.top, t),
    limb([0, 1.62, -0.03], [-0.2 * b, 1.545, -0.022], 0.072, 0.082, c.top, t),
  ];
  for (const sx of [-1, 1]) torso.push(blob([sx * 0.11 * b, 1.43, 0.088], [0.12 * b, 0.095, 0.092], c.top, { ...t, k: s.armor === 'bare' && !cover.torso ? 0.022 : 0.06 }));
  if (s.armor === 'bare' && !cover.torso) { // (a modelled top covers the torso: no abs under it)
    for (const y of [1.262, 1.178, 1.096]) for (const sx of [-1, 1]) torso.push(blob([sx * 0.052 * b, y, 0.125], [0.05, 0.039, 0.036], s.skin, { ...t, k: 0.016 }));
  }
  groups.push({ shapes: torso, blend: 0.07 });

  if (s.armor === 'vest') {
    groups.push({ blend: 0.05, voxel: 0.025, shapes: [
      blob([0, 1.375, 0.006], [0.294 * b, 0.197, 0.202], c.shell, t),
      limb([0, 1.14, 0], [0, 1.3, 0.004], 0.176 * b, 0.2 * b, c.shell, { ...t, flat: 0.86 }),
    ] });
  } else if (s.armor === 'plate' || s.armor === 'aegis') {
    groups.push({ blend: 0.03, voxel: 0.023, shapes: [
      blob([0, 1.41, 0.012], [0.305 * b, 0.2, 0.202], c.shell, t),
      blob([0.112 * b, 1.455, 0.095], [0.135 * b, 0.105, 0.112], c.shell, { ...t, k: 0.018 }),
      blob([-0.112 * b, 1.455, 0.095], [0.135 * b, 0.105, 0.112], c.shell, { ...t, k: 0.018 }),
      limb([0, 1.1, 0], [0, 1.155, 0.004], 0.19 * b, 0.182 * b, darker(c.shell, 0.85), { ...t, flat: 0.86, k: 0.006 }),
      limb([0, 1.2, 0], [0, 1.255, 0.004], 0.184 * b, 0.19 * b, c.shell, { ...t, flat: 0.86, k: 0.006 }),
    ] });
  } else if (s.armor === 'coat' || s.armor === 'longcoat') {
    const lapel = (sx) => limb([sx * 0.045, 1.2, 0.188], [sx * 0.155, 1.575, 0.128], 0.02, 0.046, c.trim, { ...t, k: 0.012 });
    groups.push({ blend: 0.015, voxel: 0.017, shapes: [blob([0, 1.37, 0.12], [0.076, 0.205, 0.08], s.shirtColor || '#cfd6e6', t), lapel(1), lapel(-1)] });
  }

  for (const [key, sx, upper, lower] of [['L', 1, B.armL, B.elbowL], ['R', -1, B.armR, B.elbowR]]) {
    const { sh, el, hand } = J[key];
    const mid = mix(el, hand, 0.45);
    groups.push({ blend: 0.045, voxel: 0.022, shapes: [
      blob(add(sh, [sx * 0.012, -0.012, 0]), [0.118 * b, 0.118, 0.112], c.top, { bone: upper }),
      limb(sh, el, 0.1 * b, 0.079 * b, c.top, { bone: upper }),
      limb(el, mid, 0.081 * b, 0.07 * b, c.forearm, { bone: lower }),
      limb(mid, hand, 0.09 * b, 0.064, s.gloves, { bone: lower, k: 0.01 }),
    ] });
  }

  for (const [key, upper, lower] of [['L', B.legL, B.kneeL], ['R', B.legR, B.kneeR]]) {
    const { hip, knee, ankle } = J[key];
    const leg = cover.legs ? [] : [
      limb(add(hip, [0, 0.015, 0]), knee, 0.124 * b, 0.086 * b, c.legs, { bone: upper }),
      blob(add(knee, [0, 0, 0.008]), 0.086 * b, c.legs, { bone: lower }),
      limb(knee, ankle, 0.086 * b, 0.064, c.legs, { bone: lower }),
      blob(add(mix(knee, ankle, 0.27), [0, 0, -0.018]), [0.084 * b, 0.125, 0.09 * b], c.legs, { bone: lower }),
    ];
    groups.push({ blend: 0.045, voxel: 0.025, shapes: [
      ...leg,
      limb(mix(knee, ankle, 0.46), ankle, 0.104 * b, 0.088, s.boots, { bone: lower, k: 0.008 }),
      blob(add(ankle, [0, -0.012, -0.012]), 0.09, s.boots, { bone: lower, k: 0.04 }),
      limb([ankle[0], 0.095, 0.012], [ankle[0] * 1.06, 0.078, 0.152], 0.092, 0.08, s.boots, { bone: lower, k: 0.04 }),
      slab([ankle[0] * 1.03, 0.022, 0.056], [0.1, 0.022, 0.172], 0.02, '#2a1c16', { bone: lower, k: 0.006 }),
    ] });
  }

  // head and face
  const skin = s.skin, h = { bone: B.head };
  const head = [
    limb([0, 1.6, -0.012], [0, 1.7, -0.006], 0.09, 0.078, skin, t),
    limb([0, 1.7, -0.006], [0, 1.83, 0], 0.077, 0.075, skin, h),
    blob([0, 1.985, -0.012], [0.216, 0.222, 0.226], skin, h),
    blob([0, 1.915, 0.032], [0.186, 0.15, 0.18], skin, h),
    blob([0, 1.853, 0.052], [0.14, 0.088, 0.134], skin, h),
    blob([0, 1.826, 0.13], 0.046, skin, { ...h, k: 0.06 }),
    limb([0, 1.958, 0.196], [0, 1.897, 0.238], 0.016, 0.029, skin, { ...h, k: 0.022 }),
    limb([-0.092, 1.992, 0.17], [0.092, 1.992, 0.17], 0.026, 0.026, skin, { ...h, k: 0.045 }),
  ];
  for (const sx of [-1, 1]) {
    head.push(blob([sx * 0.094, 1.9, 0.116], 0.062, skin, { ...h, k: 0.06 }));
    head.push(blob([sx * 0.212, 1.922, -0.014], [0.032, 0.062, 0.046], skin, { ...h, k: 0.016 }));
  }
  // under a closed helmet only the neck is drawn, so no face or eyes can show through
  groups.push({ shapes: cover.head ? head.slice(0, 2) : head, blend: 0.045, voxel: 0.019 });

  const hideHair = cover.hair || (!cover.helm && (FULL_HELMS.includes(s.helm) || s.helm === 'goggles'));
  if (!hideHair) {
    const hair = hairShapes(s.hair, s.hairColor);
    if (hair.length) groups.push({ shapes: hair, blend: 0.04, voxel: 0.019 });
  }
  return groups;
}

/** Eyes, brows and mouth, relative to the head bone. */
function buildFace(p, s) {
  for (const sx of [-1, 1]) {
    if (s.eyeGlow) p.lit(geo.box(0.062, 0.034, 0.02, 0.008), s.eyeGlow, { p: [sx * 0.078, 0.244, 0.214] });
    else {
      p.add(geo.sphere(0.034, 12, 8), '#f6f2ec', { p: [sx * 0.077, 0.243, 0.198], s: [1.08, 0.74, 0.62], shade: 0, noise: 0 });
      p.add(geo.sphere(0.017, 10, 8), '#2a1c24', { p: [sx * 0.074, 0.242, 0.218], s: [1, 1, 0.5], shade: 0, noise: 0 });
    }
    p.add(geo.capsule(0.0115, 0.072), darker(s.hairColor, 0.8), { p: [sx * 0.082, 0.297, 0.201], r: [0, sx * 0.28, Math.PI / 2 - sx * 0.05], noise: 0 });
    p.add(geo.capsule(0.007, 0.052), '#3a2420', { p: [sx * 0.077, 0.268, 0.212], r: [0, sx * 0.25, Math.PI / 2], noise: 0 });
  }
  p.add(geo.capsule(0.0085, 0.062), darker(s.skin, 0.52), { p: [0, 0.157, 0.192], r: [0, 0, Math.PI / 2], noise: 0 });
}

/** Helms are modelled around a head at (0, 0.29, 0); NeoTokyo art can tint them. */
export function buildHelm(p, id, spec) {
  const A = spec.helmMain, C = spec.helmAccent;
  switch (id) {
    case 'band':
      p.add(geo.torus(0.292, 0.036), A || LEATHER, { p: [0, 0.43, -0.01], r: [Math.PI / 2 - 0.12, 0, 0] });
      p.lit(geo.sphere(0.05, 10, 8), C || '#37f0ff', { p: [0, 0.455, 0.292] });
      for (const sx of [-1, 1]) p.add(geo.cyl(0.08, 0.08, 0.08, 20), A || STEEL, { p: [sx * 0.29, 0.34, 0], r: [0, 0, Math.PI / 2] });
      break;
    case 'visor':
      p.add(geo.dome(0.318, 28, 14), A || '#39404f', { p: [0, 0.35, -0.03], r: [-0.3, 0, 0] });
      p.lit(new THREE.SphereGeometry(0.322, 28, 8, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.43, Math.PI * 0.14), C || '#ff58c8', { p: [0, 0.29, 0] });
      for (const sx of [-1, 1]) p.add(geo.cyl(0.092, 0.092, 0.09, 20), A || STEEL, { p: [sx * 0.305, 0.28, 0], r: [0, 0, Math.PI / 2] });
      break;
    case 'helm':
      p.add(geo.dome(0.335, 28, 16), A || '#8292ac', { p: [0, 0.33, -0.005], r: [-0.12, 0, 0] });
      p.add(geo.torus(0.33, 0.034), C || GOLD, { p: [0, 0.375, -0.005], r: [Math.PI / 2 - 0.12, 0, 0] });
      p.add(new THREE.SphereGeometry(0.318, 28, 10, Math.PI * 1.02, Math.PI * 0.96, Math.PI * 0.4, Math.PI * 0.38), A || '#8292ac', { p: [0, 0.31, -0.01] });
      for (const sx of [-1, 1]) {
        p.add(geo.sphere(0.12, 16, 12), A || '#8292ac', { p: [sx * 0.265, 0.19, 0.08], s: [0.4, 1.15, 0.95] });
        p.add(geo.cone(0.062, 0.27, 12), C || GOLD, { p: [sx * 0.335, 0.58, -0.02], r: [0, 0, -sx * 0.75] });
      }
      for (let i = 0; i < 6; i++) p.lit(geo.sphere(0.06 - i * 0.004, 10, 8), C || '#2fd9e8', { p: [0, 0.685 - i * i * 0.011, 0.14 - i * 0.1], s: [0.55, 1.25, 1.15] });
      break;
    case 'crown':
      p.add(geo.dome(0.322, 28, 16), A || '#7a5a34', { p: [0, 0.33, -0.015], r: [-0.2, 0, 0] });
      p.add(geo.torus(0.316, 0.034), GOLD, { p: [0, 0.43, -0.015], r: [Math.PI / 2 - 0.16, 0, 0] });
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.42;
        p.add(geo.cone(0.056, 0.3 - Math.abs(i) * 0.035, 12), i % 2 ? GOLD : A || GOLD, { p: [Math.sin(a) * 0.3, 0.63 - Math.abs(i) * 0.02, Math.cos(a) * 0.2], r: [0.15, 0, -a * 0.6] });
        if (i % 2 === 0) p.lit(geo.sphere(0.03, 8, 6), C || '#37f0ff', { p: [Math.sin(a) * 0.31, 0.45, Math.cos(a) * 0.3] });
      }
      for (const sx of [-1, 1]) p.add(geo.sphere(0.13, 16, 12), A || '#7a5a34', { p: [sx * 0.27, 0.2, 0.05], s: [0.38, 1.3, 1] });
      break;
    case 'trooper':
      p.add(geo.sphere(0.35, 28, 20), '#3d4650', { p: [0, 0.31, -0.015], s: [1, 1.02, 1.03] });
      p.add(geo.box(0.44, 0.14, 0.1, 0.05), '#8fa6b4', { p: [0, 0.31, 0.3], shade: 0.6 });
      p.add(geo.box(0.34, 0.12, 0.12, 0.05), '#262d35', { p: [0, 0.14, 0.27] });
      p.add(geo.cyl(0.012, 0.012, 0.3), STEEL, { p: [0.3, 0.66, -0.08] });
      p.lit(geo.sphere(0.025, 8, 6), '#ff5a3c', { p: [0.3, 0.82, -0.08] });
      break;
    case 'goggles':
      p.add(geo.dome(0.318, 28, 14), '#2f8f78', { p: [0, 0.33, -0.015], r: [-0.18, 0, 0] });
      p.add(geo.box(0.48, 0.15, 0.12, 0.06), '#5b3b8c', { p: [0, 0.31, 0.24] });
      for (const sx of [-1, 1]) p.lit(geo.cyl(0.066, 0.066, 0.03, 18), '#c47bff', { p: [sx * 0.112, 0.31, 0.31], r: [Math.PI / 2, 0, 0] });
      p.add(geo.sphere(0.12, 14, 10), '#c9543c', { p: [0, 0.1, 0.22], s: [0.9, 0.75, 0.7] });
      break;
    case 'insect':
      p.add(geo.sphere(0.325, 28, 20), '#1f3d72', { p: [0, 0.32, -0.02], s: [0.96, 1.12, 1] });
      p.add(geo.cone(0.19, 0.7, 16), '#1f3d72', { p: [0, 0.56, -0.29], r: [-1.05, 0, 0] });
      for (const sx of [-1, 1]) {
        p.lit(geo.capsule(0.02, 0.11), '#6ff4ff', { p: [sx * 0.115, 0.31, 0.302], r: [0, sx * 0.35, Math.PI / 2 + sx * 0.28] });
        p.add(geo.cone(0.05, 0.36, 10), '#4fa8d8', { p: [sx * 0.25, 0.5, -0.08], r: [-0.7, 0, -sx * 0.5] });
      }
      p.add(geo.sphere(0.11, 14, 10), '#12233f', { p: [0, 0.13, 0.22], s: [1.1, 0.7, 0.8] });
      break;
    case 'hood':
      p.add(geo.sphere(0.36, 28, 20), '#c23a52', { p: [0, 0.33, -0.065], s: [1.02, 1.08, 1] });
      p.add(geo.cone(0.19, 0.42, 16), '#c23a52', { p: [0, 0.64, -0.24], r: [-0.85, 0, 0] });
      p.add(geo.sphere(0.245, 22, 16), '#241625', { p: [0, 0.27, 0.11], s: [1, 1, 0.8], shade: 0.1 });
      for (const sx of [-1, 1]) p.lit(geo.capsule(0.017, 0.04), '#9dfff0', { p: [sx * 0.09, 0.31, 0.31], r: [0, 0, Math.PI / 2] });
      break;
    case 'horned':
      p.add(geo.sphere(0.34, 28, 20), spec.armorColor || '#7a3d55', { p: [0, 0.31, 0] });
      p.add(geo.box(0.48, 0.1, 0.14, 0.05), DARK, { p: [0, 0.31, 0.27] });
      p.lit(geo.capsule(0.021, 0.3), '#ff4a3c', { p: [0, 0.31, 0.345], r: [0, 0, Math.PI / 2] });
      for (const sx of [-1, 1]) {
        p.add(geo.cone(0.095, 0.38, 14), '#d8c8b0', { p: [sx * 0.37, 0.55, 0], r: [0, 0, -sx * 0.9] });
        p.add(geo.cone(0.055, 0.24, 12), '#d8c8b0', { p: [sx * 0.51, 0.79, 0], r: [0, 0, -sx * 0.2] });
      }
      break;
    default:
      break;
  }
}

/** A double-sided cloth piece (coat tails, capes). */
function cloth(color, radiusTop, radiusBottom, length, from, sweep) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 32, 4, true, from, sweep),
    new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide })
  );
  m.castShadow = true;
  return m;
}

function pauldron(p, color, trim, size, sx) {
  p.add(geo.dome(size, 22, 12), color, { p: [sx * 0.022, 0.016, 0], r: [0, 0, -sx * 0.5] });
  p.add(geo.torus(size * 0.94, 0.019), trim, { p: [sx * 0.022, -0.012, 0], r: [Math.PI / 2, sx * 0.5, 0] });
}

const fits = new Map();
/** The same clothing geometry, widened for a heavier or lighter build. */
function fitted(geometry, bulk) {
  if (bulk === 1) return geometry;
  const key = geometry.uuid + '|' + bulk;
  let out = fits.get(key);
  if (!out) {
    out = geometry.clone().scale(bulk, 1, bulk);
    out.userData.cached = true;
    fits.set(key, out);
  }
  return out;
}

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

// Poses at the start and end of each cut. The rig blends into them from the
// current walking pose and recovers to it before the next beat.
const CUTS = [
  { yaw: [-0.78, 0.78], lift: [-1.92, -1.06], bend: [-0.94, -0.16], reach: [-0.48, 0.59], wrist: [2.7, 3.22], roll: [0.96, -0.75] },
  { yaw: [0.62, -0.87], lift: [-1.46, -0.92], bend: [-0.86, -0.2], reach: [0.72, -0.58], wrist: [2.9, 3.14], roll: [-0.96, 0.96] },
  { yaw: [-0.18, 0.22], lift: [-2.72, -0.74], bend: [-0.9, -0.12], reach: [0.18, 0.37], wrist: [2.6, 3.14], roll: [-0.12, -0.18] },
];

// Only whole-outfit rigs take their leg and boot colours from the top.
// NPCs may still specify their own colours.
function garmentDyes(art, separates) {
  if (!art) return {};
  const id = art.split('/')[1];
  const dyes = [
    [['0','8','22','51'], '#65422e', '#623925', '#985934', '#f4b357'],
    [['5','26','56'], '#426295', '#4c3331', '#875335', '#ffc563'],
    [['2','9','14','17','30','33'], '#273962', '#273450', '#385885', '#a7d5ec'],
    [['3','7','11','12','15','18','24'], '#533454', '#352443', '#692f58', '#ff80bf'],
    [['1','16','21','23','36','42'], '#234052', '#24384d', '#316472', '#7ad2d1'],
    [['6','10','29','52','53'], '#3d493d', '#333739', '#5f6639', '#d9be66'],
    [['20','27','31','34','37','41'], '#58547d', '#8084a3', '#8a83a5', '#e4e5ff'],
    [['25','28','35','40','55'], '#40314c', '#55343b', '#933a36', '#f4ae59'],
  ].find(([ids]) => ids.includes(id));
  const [, pants, boots, gloves, trim] = dyes || [null, '#36354a', '#252334', '#49445a', '#b69ae3'];
  return separates ? { gloves, trim } : { pants, boots, gloves, trim };
}

export class Humanoid {
  constructor(spec) {
    this.spec = {
      skin: SKINS[1], hair: 'sweep', hairColor: HAIR_COLORS[0], outfit: OUTFITS[0], pants: '#464263',
      boots: '#764130', gloves: '#965333', armor: null, helm: null, weapon: null, weaponArt: null, weaponGlow: '#37f0ff',
      bulk: 1, scale: 1, ...garmentDyes(spec?.armorArt, spec?.pantsArt !== undefined), ...spec,
    };
    this.t = Math.random() * 10;
    this.phase = 0;
    this.blend = 0;
    this.root = new THREE.Group();
    this.mats = makeMats();
    this.build();
    this.height = 2.55 * this.spec.scale;
  }

  build() {
    const s = this.spec;
    const J = joints(s.bulk);
    this.rig = new THREE.Group();
    this.root.add(this.rig);
    // Blender parts stand in for the code-built ones, item by item
    this.modelMats = [];
    // Rook keeps his original combined model. On a player, No Shirt supplies
    // only the sash. Its trousers are a separate item like all other pants.
    const sash = s.hemArt === 'hem/22';
    const clothes = this._use(copyModel(sash ? s.hemArt : s.armorArt));
    const hem = !sash && clothes && this._use(copyModel(s.hemArt));
    const pants = this._use(copyModel(s.pantsArt));
    const helmet = this._use(copyModel(s.helmArt));
    // Rook needs a separate helmet. The Rift uniforms include their own.
    const body = (helmet || s.body?.startsWith('enemy/')) && this._use(copyModel(s.body));
    const citizen = !s.body && (!s.helm || helmet) &&
      (!s.armor || s.armor === 'rags' || clothes) && this._use(copyModel('body/citizen'));
    if (body) this._useBody(body);
    else if (citizen) this._citizen(citizen, clothes, helmet, pants);
    else {
      const worn = clothes ? clothes.notes : {};
      // a modelled helm says what it hides: 'head' (the whole head), 'hair' (just the hair), or nothing
      const hides = helmet ? helmet.notes.covers : null;
      this._sculpt(s, J, { legs: !!pants || worn.covers === 'legs', torso: worn.covers === 'torso', bare: !!worn.bare || sash, head: hides === 'head', hair: hides === 'head' || hides === 'hair', helm: !!helmet });
    }
    if (clothes) this._dress(clothes, citizen ? 1 : s.bulk, s.armorArt);
    if (hem) this._dress(hem, citizen ? 1 : s.bulk, s.hemArt);
    if (pants) this._dress(pants, citizen ? 1 : s.bulk, s.pantsArt);
    if (helmet) this.head.add(helmet.scene);
    this._holdWeapon(s, J);
    this.poseHands = fitHands(this);
    this.rig.scale.setScalar(s.scale * 1.08);
    if (citizen || body) {
      // The Citizen GLB and its garments share the average-build skeleton.
      // Rook already has a wider skeleton, so only widen his clothing above.
      const width = citizen ? s.bulk : 1;
      this.rig.scale.x *= 1.1 * width;
      this.rig.scale.z *= 1.06 * width;
    }
  }

  /** Remember a model's materials, so hits and fading reach them too. */
  _use(model) {
    if (model) this.modelMats.push(...model.materials);
    return model;
  }

  /** A body modelled in Blender, with bones named like ours. */
  _useBody(body) {
    this.rig.add(body.scene);
    body.scene.traverse(o => {
      if (o.isSkinnedMesh && !body.notes.rift) o.geometry = wristGeometry(o);
    });
    for (const name of BONES) this[name] = body.scene.getObjectByName(name);
    // how this character stands with the item they carry
    if (body.notes.carryArm) this.carry = body.notes;
  }

  _citizen(body, clothes, helmet, pants) {
    this._useBody(body);
    const s = this.spec;
    const hides = helmet?.notes.covers;
    const sash = clothes?.notes.covers === 'legs';
    const bare = sash || clothes?.notes.covers === 'bare';
    // A complete skinned suit includes its own neck, gloves, legs and boots.
    const suit = clothes?.notes.covers === 'suit';
    const layers = {
      base: !suit && 'on',
      face: hides !== 'head' && 'on',
      hair: !hides && s.hair,
      implant: !helmet && (s.implant || 'citizen'),
      legs: !pants && !sash && !suit && 'on',
      pockets: !pants && !sash && !suit && !s.hemArt && (!clothes || s.armor !== 'coat' && s.armor !== 'longcoat') && 'on',
      chest: bare && 'on',
      tunic: !clothes && 'on',
      harness: !clothes && s.armor === 'rags' && 'on',
    };
    body.scene.traverse((o) => {
      const { slot, choice } = o.userData;
      if (slot) o.visible = layers[slot] === choice;
    });
    for (const mat of body.materials) {
      if (mat.name.startsWith('dye_')) {
        const channel = mat.name.slice(4);
        const dye = channel === 'boots' ? pants?.notes.boots : channel === 'outfit' && clothes ? (pants?.notes.cuff || s.trim) : null;
        mat.color.set(dye || s[channel]);
      }
    }
    // Open helms fit the standard head. Enlarge uncovered faces at dungeon distance.
    this.head.position.y -= helmet ? 0.055 : 0.075;
    this.head.scale.setScalar(helmet ? 1.07 : 1.22);
  }

  /** Clothes are modelled on an average build: widen them to fit, and bind them to these bones. */
  _dress(clothes, bulk, art) {
    this.root.updateMatrixWorld(true);
    const parts = [];
    clothes.scene.traverse((o) => { if (o.isSkinnedMesh) parts.push(o); });
    for (const part of parts) {
      const geometry = clothes.notes.covers === 'legs'
        ? fitPants(part.geometry, this.spec.armorArt, this.spec.hemArt)
        : drape(part, art);
      const mesh = new THREE.SkinnedMesh(fitted(geometry, bulk), part.material);
      mesh.userData.garment = art;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.rig.add(mesh);
      mesh.updateMatrixWorld(true);
      mesh.bind(new THREE.Skeleton(part.skeleton.bones.map((bone) => this[bone.name])));
    }
  }

  /** The body built in code. */
  _sculpt(s, J, cover) {
    const look = cover.bare ? { ...s, armor: 'bare' } : s;
    const colors = palette(look);

    // skeleton, placed from the bind-pose positions
    const world = {
      hips: [0, HIP_Y, 0], torso: [0, HIP_Y, 0], head: [0, NECK_Y, 0],
      armL: J.L.sh, elbowL: J.L.el, armR: J.R.sh, elbowR: J.R.el,
      legL: J.L.hip, kneeL: J.L.knee, legR: J.R.hip, kneeR: J.R.knee,
    };
    const parent = { torso: 'hips', head: 'torso', armL: 'torso', elbowL: 'armL', armR: 'torso', elbowR: 'armR', legL: 'hips', kneeL: 'legL', legR: 'hips', kneeR: 'legR' };
    for (const name of BONES) {
      const bone = new THREE.Bone();
      const up = parent[name];
      bone.position.set(...(up ? sub(world[name], world[up]) : world[name]));
      (up ? this[up] : this.rig).add(bone);
      this[name] = bone;
    }

    const body = new THREE.SkinnedMesh(sculptCached(bodyGroups(look, colors, cover), { voxel: 0.026, skinned: true }), this.mats.solid);
    body.castShadow = body.receiveShadow = true;
    body.frustumCulled = false;
    this.rig.add(body);
    this.root.updateMatrixWorld(true);
    body.bind(new THREE.Skeleton(BONES.map((n) => this[n])));

    this._details(look, colors, J, world, cover);
  }

  /** Rigid dressing that rides on the bones: face, helm, belt, armour trim. */
  _details(s, c, J, world, cover) {
    const b = s.bulk;
    const parts = {};
    for (const name of BONES) parts[name] = new Parts();
    const at = (bone, p) => sub(p, world[bone]);
    const pelvis = parts.hips, chest = parts.torso;
    const P = (x, y, z) => at('hips', [x, y, z]);
    const T = (x, y, z) => at('torso', [x, y, z]);

    const belt = (color = LEATHER, buckle = GOLD) => {
      pelvis.add(geo.torus(0.172 * b, 0.031), color, { p: P(0, 1.065, 0), r: [Math.PI / 2, 0, 0], s: [1.02, 0.84, 1] });
      pelvis.add(geo.box(0.095, 0.082, 0.04, 0.018), buckle, { p: P(0, 1.065, 0.172) });
      pelvis.add(geo.sphere(0.064, 14, 10), color, { p: P(0.19 * b, 1.0, 0.07), s: [0.8, 1.05, 0.75] });
    };
    const tails = (color, length, trim) => {
      const skirt = cloth(color, 0.205 * b, 0.33 * b, length, 0.55, Math.PI * 2 - 1.1);
      skirt.position.set(0, 0.07 - length / 2, -0.004);
      skirt.scale.z = 0.86;
      const hem = cloth(trim, 0.328 * b, 0.336 * b, 0.035, 0.55, Math.PI * 2 - 1.1);
      hem.position.set(0, 0.08 - length, -0.004);
      hem.scale.z = 0.86;
      this.hips.add(skirt, hem);
    };
    const strap = (color) => chest.add(geo.torus(0.248 * b, 0.022), color, { p: T(0, 1.36, 0), r: [Math.PI / 2, 0.7, 0], s: [1.12, 0.78, 1] });
    const pads = (color, trim, size) => {
      pauldron(parts.armL, color, trim, size * b, 1);
      pauldron(parts.armR, color, trim, size * b, -1);
    };

    switch (cover.bare ? 'modelled' : s.armor) {
      case 'modelled': // the worn model brings its own belt and trim
        break;
      case 'rags':
        belt(LEATHER, '#9a9aa0');
        strap(LEATHER);
        pauldron(parts.armR, LEATHER, '#9a9aa0', 0.128, -1);
        break;
      case 'vest':
        belt();
        for (const [y, z] of [[1.43, 0.212], [1.34, 0.207], [1.25, 0.19]]) chest.add(geo.box(0.3 * b, 0.052, 0.035, 0.017), c.trim, { p: T(0, y, z) });
        chest.lit(geo.capsule(0.011, 0.2), '#37f0ff', { p: T(0, 1.36, 0.235) });
        pads(c.shell, DARK, 0.132);
        break;
      case 'coat':
      case 'longcoat':
        belt(DARK);
        tails(c.top, 0.62, c.trim);
        if (s.tie) chest.add(geo.box(0.052, 0.3, 0.018, 0.008), s.tie, { p: T(0, 1.37, 0.207) });
        for (const y of [1.2, 1.31]) chest.lit(geo.sphere(0.017, 8, 6), GOLD, { p: T(0, y, y > 1.25 ? 0.212 : 0.196) });
        for (const sx of [-1, 1]) chest.add(geo.sphere(0.1, 16, 10), c.top, { p: T(sx * 0.115, 1.665, -0.075), s: [0.95, 0.62, 0.5], r: [-0.3, 0, -sx * 0.55] });
        pads(c.top, GOLD, 0.134);
        break;
      case 'plate':
        belt(DARK, c.trim);
        chest.add(geo.torus(0.108, 0.025), c.trim, { p: T(0, 1.635, -0.014), r: [Math.PI / 2 + 0.12, 0, 0] });
        chest.add(geo.capsule(0.015, 0.26), c.trim, { p: T(0, 1.39, 0.216) });
        chest.lit(geo.sphere(0.034, 12, 8), '#37f0ff', { p: T(0, 1.48, 0.222) });
        for (const sx of [-1, 1]) pelvis.add(geo.sphere(0.12, 18, 12), c.shell, { p: P(sx * 0.105 * b, 0.93, 0.108), s: [0.78, 1.1, 0.4], r: [-0.1, sx * 0.3, 0] });
        pads(c.shell, c.trim, 0.178);
        break;
      case 'aegis': {
        belt(DARK, c.trim);
        tails(c.legs, 0.46, c.trim);
        chest.add(geo.torus(0.078, 0.022), c.trim, { p: T(0, 1.43, 0.218) });
        chest.lit(geo.oct(0.062), '#ff58c8', { p: T(0, 1.43, 0.232) });
        chest.add(geo.torus(0.108, 0.029), c.trim, { p: T(0, 1.635, -0.014), r: [Math.PI / 2 + 0.12, 0, 0] });
        const cape = cloth('#8c2f58', 0.3 * b, 0.44 * b, 1.18, Math.PI - 0.9, 1.8);
        cape.position.set(0, 0.02, -0.01);
        cape.rotation.x = 0.1;
        this.torso.add(cape);
        pads(c.shell, c.trim, 0.2);
        for (const [arm, sx] of [[parts.armL, 1], [parts.armR, -1]]) {
          pauldron(arm.at([sx * 0.03, 0.095, 0]), c.top, c.trim, 0.135, sx);
          arm.add(geo.cone(0.05, 0.27, 12), c.trim, { p: [sx * 0.19, 0.23, 0], r: [0, 0, -sx * 0.65] });
        }
        break;
      }
      case 'bare':
        belt(DARK, STEEL);
        strap('#26446e');
        chest.lit(geo.sphere(0.028, 10, 8), '#6ff4ff', { p: T(0, 1.4, 0.2) });
        break;
      default:
        belt();
        chest.add(geo.torus(0.092, 0.017), '#e6dccb', { p: T(0, 1.628, -0.008), r: [Math.PI / 2 + 0.22, 0, 0] });
        chest.add(geo.capsule(0.007, 0.19), '#e6dccb', { p: T(0, 1.44, 0.19) });
        break;
    }

    // cuffs hide where glove meets arm and boot meets leg
    const ring = (bone, from, to, t, radius, thick, color) => {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...sub(to, from)).normalize());
      const e = new THREE.Euler().setFromQuaternion(q);
      parts[bone].add(geo.torus(radius, thick), color, { p: at(bone, mix(from, to, t)), r: [e.x, e.y, e.z] });
    };
    const trim = s.armor === 'plate' || s.armor === 'aegis' ? c.trim : '#b08c5c';
    for (const k of ['L', 'R']) {
      ring('elbow' + k, J[k].el, J[k].hand, 0.47, 0.086 * b, 0.016, trim);
      if (!cover.legs) ring('knee' + k, J[k].knee, J[k].ankle, 0.47, 0.1 * b, 0.02, trim);
    }

    if (!cover.head) buildFace(parts.head, s);
    if (!cover.helm) buildHelm(parts.head.at([0, 0.015, 0], 0, 0.82), s.helm, s);
    for (const name of BONES) {
      const lists = parts[name].lists;
      if (lists.solid.length || lists.glow.length) this[name].add(parts[name].build(this.mats));
    }
  }

  /** Whatever is in the right hand, plus the glow of rare gear. */
  _holdWeapon(s, J) {
    this.socket = new THREE.Group();
    this.socket.position.set(...add(sub(J.R.hand, J.R.el), [0, -0.062, 0.016]));
    this.elbowR.add(this.socket);
    if (s.weapon) {
      const made = this._use(copyModel(s.weaponArt));
      let held = made ? made.scene : weaponFromArt(s.weaponArt, s.weapon);
      if (!held) {
        const p = new Parts();
        p.add(geo.capsule(0.035, 0.8), STEEL, { p: [0, 0.4, 0], s: [1, 1, 0.5] });
        held = p.build(this.mats);
      }
      // very slim art is broadened a little so it still reads at game distance
      const art = ITEM_ART[s.weaponArt];
      if (!made) held.scale.set(1.1, 1.1, art && art.w / art.h < 0.27 ? 1.55 : 1.1);
      this.held = held;
      this.heldModel = made;
      this.form = 0;
      if (CONFIG.SWORD_STYLES[s.weaponArt]) {
        // Measure along the grip axis before parenting the model to the arm.
        this.bladeTip = new THREE.Box3().setFromObject(held, true).max.y / held.scale.y;
      }
      this.socket.add(held);
    }
    if (s.rare) {
      const halo = glowSprite(s.rare, 1.1, 0.35);
      halo.position.y = 0.5;
      this.socket.add(halo);
    }
    this.ranged = isRangedBase(s.weapon);
    this.gunPose = this.ranged ? gunGrip(this, this.heldModel?.notes) : null;
    this.fistPose = this.heldModel?.notes.fistGrip ? fistGrip(this) : null;
    const separation = this.heldModel?.notes.supportGrip;
    const style = this.heldModel?.notes.meleeStyle || CONFIG.SWORD_STYLES[s.weaponArt]
      || (this.heldModel?.morphs.length ? 'charge' : null);
    this.heavyPose = !this.ranged && separation > 0 && separation <= .4 ? heavyGrip(this, separation, style) : null;
    this.bladePose = !this.ranged && !this.heavyPose ? bladeGrip(this, style) : null;
    this.socket.rotation.x = this.ranged ? 2.15 : 1.45;
  }

  /** st: { moving, rate, swing (0..1|null), swingStep, chaining, aim, cast (0..1|null), dead (0..1), pose } */
  update(dt, st = {}) {
    this.t += dt;
    const target = st.moving ? 1 : 0;
    this.blend += (target - this.blend) * Math.min(1, dt * 12);
    if (st.moving) this.phase += dt * (st.rate || 10.5);
    const m = this.blend;
    const s = Math.sin(this.phase), co = Math.cos(this.phase);
    const breath = Math.sin(this.t * 2.1) * 0.01;
    const armed = !!this.spec.weapon;
    const rest = this.ranged ? 2.15 : 1.45;

    // Plant the big boots a little apart at rest, then narrow the stride on the run.
    const stance = (1 - m) * 0.054;
    this.legL.rotation.set(s * 0.68 * m, 0.08 * (1 - m), stance);
    this.legR.rotation.set(-s * 0.68 * m, -0.08 * (1 - m), -stance);
    this.kneeL.rotation.x = 0.04 + Math.max(0, -co) * 1.15 * m;
    this.kneeR.rotation.x = 0.04 + Math.max(0, co) * 1.15 * m;
    this.hips.position.y = HIP_Y + (Math.abs(co) * 0.065 - 0.035) * m + breath * 0.6;
    this.torso.rotation.set(0.12 * m, s * 0.13 * m, 0);
    this.head.rotation.set(-0.07 * m, -s * 0.1 * m + Math.sin(this.t * 0.6) * 0.08 * (1 - m), 0);
    this.armL.rotation.set(-s * 0.62 * m, 0, -0.07 + breath * 2.6);
    this.armR.rotation.set(s * 0.5 * m - (armed ? 0.12 : 0), 0, (armed ? -0.02 : 0.07) - breath * 2.6);
    this.elbowL.rotation.set(-0.2 - Math.max(0, s) * 0.6 * m, 0, 0);
    this.elbowR.rotation.set(-(armed ? 0.36 : 0.2) - Math.max(0, -s) * 0.45 * m, 0, 0);
    // at ease a blade is carried up and out so it reads from the camera
    this.socket.rotation.set(this.ranged ? rest : 0.9, 0, this.ranged ? 0.1 : 0.42);
    // turn the flat of the weapon a little toward the viewer
    if (this.held) {
      const carryRoll = this.heldModel?.notes.carryRoll ?? 0.8;
      this.held.rotation.y = st.pose === 'show' ? 1.35 : this.ranged && (st.aim || st.swing != null) ? 0.5 : carryRoll;
    }

    // a weapon that changes shape (the Charge Blade) is an axe at rest and a sword in the swing
    if (this.heldModel && this.heldModel.morphs.length) {
      // The long-haft version keeps the axe open for both sweeps. The
      // overhead cut deploys the blade on the attack clock, even at high speed.
      if (this.heavyPose) {
        const p = st.swing ?? 0;
        this.form = st.pose === 'show' ? 1 : st.swingStep === 2 ?
          THREE.MathUtils.clamp(Math.min(p / CONFIG.MELEE_START, (1 - p) / (1 - CONFIG.MELEE_END)), 0, 1) : 0;
      } else {
        this.form += ((st.swing != null || st.pose === 'show' ? 1 : 0) - this.form) * Math.min(1, dt * 9);
      }
      this.heldModel.setForm(ease(this.form));
    }

    if (st.pose === 'show' && armed) {
      this.armR.rotation.set(-0.22, 0, -0.36);
      this.elbowR.rotation.set(-0.62, 0, -0.1);
      this.socket.rotation.set(this.ranged ? 2.5 : 0.95, 0, this.ranged ? 0 : 0.72);
    } else if (st.pose === 'shoulder') {
      this.armR.rotation.set(-0.5, 0, -0.06);
      this.elbowR.rotation.set(-1.75, 0, 0);
      // Point long weapons back over the shoulder, clear of the face and nameplate.
      this.socket.rotation.set(1.22, 0, 0.08);
    }
    if (this.carry && !st.moving && st.swing == null) {
      const [x, y, z] = this.carry.carryArm;
      this.armR.rotation.set(x, y, z + breath * 1.2);
      this.elbowR.rotation.set(...this.carry.carryElbow);
      this.socket.rotation.set(...this.carry.carryHeld);
      if (this.held) this.held.rotation.y = 0;
    }

    if (this.ranged && !this.gunPose && (st.aim || st.swing != null)) {
      const kick = st.swing != null && st.swing < 0.35 ? (1 - st.swing / 0.35) * 0.3 : 0;
      this.armR.rotation.set(-1.42 - kick, 0, 0.06);
      this.elbowR.rotation.set(-0.15, 0, 0);
      // A pistol leaves the other hand off the barrel.
      this.armL.rotation.set(.18 + .3 * kick, 0, -.24);
      this.elbowL.rotation.set(-.62, 0, 0);
      this.socket.rotation.set(Math.PI, 0, 0);
      this.torso.rotation.y = 0;
    } else if (!this.ranged && !this.fistPose && !this.bladePose && !this.heavyPose && st.swing != null) {
      const p = st.swing;
      const cut = CUTS[st.swingStep || 0];
      const start = CONFIG.MELEE_START, end = CONFIG.MELEE_END;
      const k = ease(THREE.MathUtils.clamp((p - start) / (end - start), 0, 1));
      const weight = ease(Math.min(1, p / start, (1 - p) / (1 - end)));
      const at = ([a, b]) => lerp(a, b, k);
      const twist = at(cut.yaw);
      this.torso.rotation.y = lerp(this.torso.rotation.y, twist, weight);
      this.torso.rotation.x += weight * lerp(-0.1, 0.24, k);
      this.head.rotation.y -= weight * twist * 0.72;
      this.armR.rotation.x = lerp(this.armR.rotation.x, at(cut.lift), weight);
      this.armR.rotation.z = lerp(this.armR.rotation.z, at(cut.reach), weight);
      this.elbowR.rotation.x = lerp(this.elbowR.rotation.x, at(cut.bend), weight);
      this.socket.rotation.x = lerp(0.9, at(cut.wrist) + 0.48 * Math.sin(k * Math.PI), weight);
      this.socket.rotation.z = lerp(0.42, at(cut.roll), weight);
      this.armL.rotation.x += weight * twist * 0.55;
      this.elbowL.rotation.x -= weight * 0.48;
      this.legL.rotation.x -= 0.24 * weight * k;
      this.kneeL.rotation.x += 0.34 * weight * k;
    }

    if (st.cast != null) {
      const k = Math.sin(Math.min(1, st.cast) * Math.PI);
      this.armL.rotation.set(-2.6 * k, 0, 0.55 * k);
      this.armR.rotation.set(-2.6 * k, 0, -0.55 * k);
      this.elbowL.rotation.x = this.elbowR.rotation.x = -0.35 * k;
      this.head.rotation.x = -0.3 * k;
      this.hips.position.y += 0.16 * k;
    }
    if (this.heavyPose) this.heavyPose(st, breath);
    if (this.bladePose) this.bladePose(st, breath, dt);
    if (this.gunPose) this.gunPose(st, breath, dt);
    if (this.fistPose) this.fistPose(st, breath);
    this.poseHands();

    const fall = st.dead ? Math.min(1, st.dead * 1.8) : 0;
    this.rig.rotation.x = -ease(fall) * (Math.PI / 2 - 0.05);
    this.rig.position.y = ease(fall) * 0.2 * this.spec.scale;
  }

  setFlash(on, color = '#ffffff', strength = 0.42) {
    this.mats.solid.emissive.set(on ? color : '#000000');
    this.mats.solid.emissiveIntensity = on ? strength : 0;
    for (const m of this.modelMats || []) {
      if (on) m.emissive.set(color);
      else m.emissive.copy(m.userData.glow);
      m.emissiveIntensity = on ? strength : m.userData.glowPower;
    }
  }

  setOpacity(a) {
    for (const m of [this.mats.solid, this.mats.glow, ...(this.modelMats || [])]) {
      if (m.transparent !== a < 1) {
        m.transparent = a < 1;
        m.needsUpdate = true;
      }
      m.opacity = a;
    }
  }

  dispose() {
    this.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
    disposeTree(this.root);
    this.mats.solid.dispose();
    this.mats.glow.dispose();
  }
}

const RARE_GLOW = { Overclocked: '#b366ff', Legendary: '#ffc43d' };
const artOf = (item) => (item && item.art && ITEM_ART[item.art]) || null;

/** Appearance + equipment of the player → a humanoid spec. */
export function heroSpec(player) {
  const a = player.appearance;
  const eq = player.equipment;
  const w = eq.weapon && eq.weapon.identified ? eq.weapon : null;
  const armor = eq.armor && eq.armor.identified ? eq.armor : null;
  const helm = eq.helm && eq.helm.identified ? eq.helm : null;
  const pants = eq.pants?.identified ? eq.pants : null;
  const rare = [w, armor, pants, helm].map((i) => i && RARE_GLOW[i.prefix]).find(Boolean) || null;
  // gear takes its colours from its NeoTokyo art
  const armorLook = armor && !armor.starter ? artOf(armor) : null;
  const helmLook = artOf(helm);
  // a character is rebuilt when a model they wear finishes loading
  const hem = armorLook && armor.art.replace('cloth/', 'hem/');
  const hemArt = hem && typeof MODEL_LIST !== 'undefined' && MODEL_LIST.includes(hem) ? hem : null;
  const modelsReady = [armorLook && armor.art, hemArt, pants?.art, helm?.art, w?.art].map((k) => want(k));
  return {
    modelsReady,
    skin: SKINS[a.skin % SKINS.length],
    hair: HAIR_STYLES[a.hair % HAIR_STYLES.length],
    hairColor: HAIR_COLORS[a.hairColor % HAIR_COLORS.length],
    outfit: OUTFITS[a.outfit % OUTFITS.length],
    armor: armor ? armor.baseId : null,
    armorArt: armorLook ? armor.art : null,
    hemArt,
    pantsArt: pants?.art || null,
    armorMain: armorLook ? armorLook.main : null,
    armorAccent: armorLook ? armorLook.accent : null,
    helm: helm ? helm.baseId : null,
    helmArt: helmLook ? helm.art : null,
    helmMain: helmLook ? helmLook.main : null,
    helmAccent: helmLook ? helmLook.accent : null,
    weapon: w ? w.baseId : null,
    weaponArt: w ? w.art : null,
    weaponGlow: w && RARE_GLOW[w.prefix] ? RARE_GLOW[w.prefix] : '#7ff4ff',
    rare,
  };
}

/** Citizen layer IDs from the portraits in tools/build_npc_sprites.py. */
export const NPC_SPECS = {
  angie: { skin: '#9cb962', hair: 'bald', implant: 'angie', armor: 'longcoat', armorArt: 'cloth/15', coatColor: '#bd3a82', coatTrim: '#5a48c0', shirtColor: '#cdb85e', tie: '#6b3da8', pants: '#514370', boots: '#503553', gloves: '#754077', outfit: '#bd3a82', scale: 1.03 },
  arms: { skin: '#4ea47c', helm: 'goggles', helmArt: 'helm/12', armor: 'longcoat', armorArt: 'cloth/8', coatColor: '#6b4a34', coatTrim: '#a88a5c', shirtColor: '#b8ac94', pants: '#594337', boots: '#563522', gloves: '#70442f', weapon: 'saber', weaponArt: 'weapon/5-0', outfit: '#6b4a34', eyeGlow: '#c47bff' },
  armor: { body: 'body/1', armorArt: 'cloth/22', helmArt: 'helm/20', weapon: 'knife', weaponArt: 'weapon/2-0', skin: '#3489bc', helm: 'insect', armor: 'bare', pants: '#4c443f', boots: '#1d2744', gloves: '#8fa3bc', hands: '#3489bc', bulk: 1.2, scale: 1.08, outfit: '#3489bc' },
  oracle: { skin: '#c9a08c', helm: 'hood', helmArt: 'helm/5', armor: 'longcoat', armorArt: 'cloth/33', coatColor: '#71904c', coatTrim: '#2f4f8c', shirtColor: '#34457a', pants: '#304078', boots: '#374464', gloves: '#55677e', weapon: 'cleaver', weaponArt: 'weapon/15-0', outfit: '#71904c', scale: .95 },
  fence: { skin: '#bc6670', hair: 'bald', implant: 'fence', armor: 'longcoat', armorArt: 'cloth/3', coatColor: '#702a70', coatTrim: '#b04aa0', shirtColor: '#32243e', tie: '#1c1622', pants: '#622957', boots: '#42243e', gloves: '#402c46', weapon: 'blade', weaponArt: 'weapon/9-0', outfit: '#702a70', scale: .98 },
};

// NPCs and enemies are built once per spawn, so their layers must be ready up front.
export const characterModels = (specs) => [...new Set(['body/citizen', ...specs
  .flatMap((s) => [s.body, s.armorArt, s.helmArt, s.weaponArt]).filter(Boolean)])];
