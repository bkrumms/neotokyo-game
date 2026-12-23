// Scenery. Each function adds shapes into a Parts view already placed in the world.
import * as THREE from 'three';
import { geo } from './kit.js';

const WOOD = '#8a5a34';
const WOOD_DARK = '#5a3a24';
const GOLD = '#d0a252';
const IRON = '#4a4652';
const STONE = '#807b8e';

export function barrel(p, accent = '#37f0ff') {
  p.add(geo.cyl(0.5, 0.42, 0.62), WOOD, { p: [0, 0.31, 0] });
  p.add(geo.cyl(0.42, 0.5, 0.62), WOOD, { p: [0, 0.93, 0] });
  p.add(geo.cyl(0.4, 0.4, 0.04), WOOD_DARK, { p: [0, 1.25, 0] });
  for (const [y, r] of [[0.12, 0.47], [0.62, 0.52], [1.12, 0.47]]) p.add(geo.cyl(r, r, 0.08, 12, true), IRON, { p: [0, y, 0] });
  p.lit(geo.box(0.12, 0.12, 0.03, 0), accent, { p: [0, 0.78, 0.51] });
}

export function crate(p, accent = '#37f0ff') {
  const box = (view, s, y) => {
    view.add(geo.box(s, s, s, 0.04), WOOD, { p: [0, y, 0] });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) view.add(geo.box(0.11, s + 0.04, 0.11, 0.02), WOOD_DARK, { p: [sx * s / 2, y, sz * s / 2] });
      view.add(geo.box(0.07, 0.09, s + 0.06, 0.01), WOOD_DARK, { p: [sx * s / 2, y + s / 2, 0] });
      view.add(geo.box(s + 0.06, 0.09, 0.07, 0.01), WOOD_DARK, { p: [0, y + s / 2, sx * s / 2] });
    }
    view.add(geo.box(s * 1.2, 0.1, 0.03, 0.01), WOOD_DARK, { p: [0, y, s / 2 + 0.015], r: [0, 0, 0.75] });
    view.lit(geo.oct(0.08), accent, { p: [s / 2 + 0.03, y, 0], s: [0.3, 1, 1] });
  };
  box(p, 1.0, 0.5);
  box(p.at([0.12, 1.0, -0.1], 0.5), 0.62, 0.31);
}

export function pillar(p, accent = '#37f0ff') {
  p.add(geo.box(1.15, 0.35, 1.15, 0.08), STONE, { p: [0, 0.17, 0] });
  p.add(geo.cyl(0.36, 0.43, 2.0, 8), STONE, { p: [0, 1.35, 0] });
  p.add(geo.box(1.0, 0.28, 1.0, 0.07), STONE, { p: [0, 2.48, 0] });
  p.add(geo.torus(0.44, 0.07), GOLD, { p: [0, 0.45, 0], r: [Math.PI / 2, 0, 0] });
  p.lit(geo.cyl(0.4, 0.4, 0.06, 8, true), accent, { p: [0, 1.55, 0] });
  p.lit(geo.oct(0.22), accent, { p: [0, 2.9, 0], s: [0.8, 1.3, 0.8] });
}

export function crystal(p, accent = '#37f0ff') {
  p.add(geo.ico(0.42), '#3a3648', { p: [0, 0.14, 0], s: [1.4, 0.55, 1.3] });
  const shards = [[0, 0.75, 0, 0.26, 0, 0], [0.34, 0.5, 0.12, 0.17, -0.45, 0.2], [-0.3, 0.45, -0.08, 0.15, 0.5, -0.2], [0.05, 0.38, 0.36, 0.12, 0.1, 0.6]];
  for (const [x, y, z, r, rz, rx] of shards) p.lit(geo.oct(r), accent, { p: [x, y, z], r: [rx, 0.4, rz], s: [0.75, 2.2, 0.75] });
}

export function table(p) {
  p.add(geo.cyl(0.82, 0.82, 0.12, 18), WOOD, { p: [0, 0.92, 0] });
  p.add(geo.cyl(0.85, 0.85, 0.05, 18, true), GOLD, { p: [0, 0.92, 0] });
  p.add(geo.cyl(0.13, 0.17, 0.86), WOOD_DARK, { p: [0, 0.45, 0] });
  p.add(geo.cyl(0.46, 0.52, 0.12, 12), WOOD_DARK, { p: [0, 0.06, 0] });
  p.add(geo.cyl(0.11, 0.1, 0.24), '#9aa8bc', { p: [0.3, 1.1, 0.12] });
  p.lit(geo.cyl(0.09, 0.09, 0.02), '#ffb545', { p: [0.3, 1.23, 0.12] });
  p.add(geo.cyl(0.07, 0.09, 0.16), '#d8d0bc', { p: [-0.25, 1.06, -0.2] });
  p.lit(geo.sphere(0.055, 8, 6), '#ffdc8a', { p: [-0.25, 1.22, -0.2], s: [0.8, 1.6, 0.8] });
}

export function stool(p) {
  p.add(geo.cyl(0.3, 0.28, 0.16, 14), '#a83258', { p: [0, 0.68, 0] });
  p.add(geo.cyl(0.07, 0.07, 0.6), IRON, { p: [0, 0.32, 0] });
  p.add(geo.cyl(0.26, 0.3, 0.08), IRON, { p: [0, 0.04, 0] });
  p.add(geo.torus(0.2, 0.025), GOLD, { p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] });
}

export function barCounter(p, i) {
  p.add(geo.box(2.0, 1.12, 1.1, 0.03), WOOD_DARK, { p: [0, 0.56, 0] });
  p.add(geo.box(2.02, 0.16, 1.42, 0.05), WOOD, { p: [0, 1.2, 0.08] });
  p.add(geo.box(2.02, 0.05, 0.08, 0.01), GOLD, { p: [0, 1.2, 0.79] });
  p.add(geo.box(1.55, 0.7, 0.09, 0.04), WOOD, { p: [0, 0.58, 0.56] });
  p.add(geo.cyl(0.045, 0.045, 2.0), GOLD, { p: [0, 0.24, 0.72], r: [0, 0, Math.PI / 2] });
  p.lit(geo.box(1.3, 0.045, 0.03, 0), i % 2 ? '#ff4fc4' : '#3fe8ff', { p: [0, 0.6, 0.62] });
  if (i % 3 === 0) {
    p.add(geo.cyl(0.1, 0.09, 0.26), '#c8d4e8', { p: [0.4, 1.41, 0] });
    p.lit(geo.cyl(0.085, 0.085, 0.02), '#59ffa0', { p: [0.4, 1.55, 0] });
  }
  if (i % 4 === 1) {
    p.add(geo.sphere(0.17), '#a8324a', { p: [-0.35, 1.45, -0.05] });
    p.add(geo.cyl(0.055, 0.055, 0.2), '#d8d0bc', { p: [-0.35, 1.66, -0.05] });
  }
}

export function backShelf(p, i) {
  p.add(geo.box(2.0, 2.8, 0.2, 0.02), WOOD_DARK, { p: [0, 1.4, -0.12] });
  const colors = ['#ff5a6a', '#5affb0', '#5ac8ff', '#ffc85a', '#c47bff'];
  for (const y of [1.1, 1.85, 2.55]) {
    p.add(geo.box(2.0, 0.09, 0.44, 0.015), WOOD, { p: [0, y, 0.13] });
    for (let k = 0; k < 5; k++) {
      const n = (i * 7 + k * 3 + Math.round(y * 5)) % 11;
      if (n === 0) continue;
      const x = -0.75 + k * 0.37, h = 0.25 + (n % 4) * 0.065, color = colors[n % colors.length];
      p.add(geo.cyl(0.09, 0.1, h, 8), color, { p: [x, y + 0.05 + h / 2, 0.14], shade: 0.8 });
      p.add(geo.cyl(0.032, 0.045, 0.15, 6), color, { p: [x, y + 0.11 + h, 0.14] });
      p.lit(geo.box(0.045, h * 0.5, 0.02, 0), color, { p: [x, y + 0.05 + h / 2, 0.24] });
    }
  }
}

export function jukebox(p) {
  p.add(geo.box(1.35, 1.6, 0.8, 0.12), '#6a2a52', { p: [0, 0.8, 0] });
  p.add(geo.cyl(0.675, 0.675, 0.8, 20), '#6a2a52', { p: [0, 1.6, 0], r: [Math.PI / 2, 0, 0] });
  p.lit(geo.torus(0.57, 0.055, Math.PI), '#ffb545', { p: [0, 1.6, 0.42] });
  p.lit(geo.torus(0.43, 0.04, Math.PI), '#ff4fc4', { p: [0, 1.6, 0.42] });
  for (const sx of [-1, 1]) p.lit(geo.box(0.07, 1.2, 0.04, 0), '#3fe8ff', { p: [sx * 0.57, 0.96, 0.41] });
  p.add(geo.box(0.85, 0.65, 0.07, 0.03), '#1c1420', { p: [0, 0.55, 0.41] });
  for (let i = 0; i < 5; i++) p.add(geo.box(0.75, 0.045, 0.04, 0), GOLD, { p: [0, 0.34 + i * 0.11, 0.455] });
  p.lit(geo.box(0.7, 0.3, 0.04, 0), '#59ffd0', { p: [0, 1.3, 0.41] });
}

export function plant(p) {
  p.add(geo.cyl(0.42, 0.28, 0.62, 10), '#b06a44', { p: [0, 0.31, 0] });
  p.add(geo.torus(0.42, 0.055), GOLD, { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, tilt = 0.25 + (i % 3) * 0.28;
    p.add(geo.cone(0.16, 1.1 - (i % 3) * 0.18, 5), i % 2 ? '#3f9a5a' : '#2f7a58', {
      p: [Math.cos(a) * 0.22, 1.05 - (i % 3) * 0.1, Math.sin(a) * 0.22],
      r: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], s: [1, 1, 0.45],
    });
  }
  p.lit(geo.oct(0.07), '#59ffa0', { p: [0, 1.65, 0] });
}

export function booth(p) {
  p.add(geo.box(1.75, 0.55, 1.1, 0.1), '#8a2c50', { p: [0.08, 0.32, 0] });
  p.add(geo.box(0.42, 1.55, 1.9, 0.14), '#a83a62', { p: [-0.72, 0.78, 0] });
  p.add(geo.box(0.48, 0.14, 1.98, 0.05), GOLD, { p: [-0.72, 1.58, 0] });
  for (let i = -1; i <= 1; i++) p.add(geo.sphere(0.05, 8, 6), GOLD, { p: [-0.49, 1.05, i * 0.55] });
}

export function vendorCounter(p, who) {
  const cloth = { arms: '#7a5a34', armor: '#2f5a8c', fence: '#7a2f7a' }[who] || '#7a5a34';
  p.add(geo.box(1.85, 0.14, 1.15, 0.04), WOOD, { p: [0, 0.98, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(geo.box(0.14, 0.95, 0.14, 0.03), WOOD_DARK, { p: [sx * 0.8, 0.47, sz * 0.46] });
  p.add(geo.box(1.7, 0.55, 0.05, 0.02), cloth, { p: [0, 0.65, 0.56] });
  p.add(geo.box(1.7, 0.07, 0.06, 0.01), GOLD, { p: [0, 0.4, 0.565] });
  if (who === 'arms') {
    p.add(geo.box(0.1, 0.05, 0.9, 0.01), '#c8d4e8', { p: [-0.35, 1.09, 0], r: [0, 0.5, 0] });
    p.add(geo.box(0.34, 0.07, 0.07, 0.01), GOLD, { p: [-0.55, 1.09, -0.36], r: [0, 0.5, 0] });
    p.add(geo.box(0.7, 0.13, 0.2, 0.04), '#58667e', { p: [0.4, 1.12, 0.05], r: [0, -0.3, 0] });
    p.lit(geo.box(0.2, 0.15, 0.06, 0), '#3fe8ff', { p: [0.4, 1.12, 0.14], r: [0, -0.3, 0] });
  } else if (who === 'armor') {
    p.add(geo.dome(0.33), '#95a7c4', { p: [-0.4, 1.05, 0] });
    p.add(geo.torus(0.33, 0.04), GOLD, { p: [-0.4, 1.08, 0], r: [Math.PI / 2, 0, 0] });
    p.add(geo.box(0.52, 0.2, 0.45, 0.08), '#6a4c9a', { p: [0.45, 1.15, 0] });
    p.lit(geo.oct(0.07), '#ff58c8', { p: [0.45, 1.3, 0] });
  } else {
    for (let i = 0; i < 6; i++) p.add(geo.cyl(0.11, 0.11, 0.05), GOLD, { p: [-0.5 + (i % 3) * 0.17, 1.08 + Math.floor(i / 3) * 0.06, 0.1 - (i % 3) * 0.1] });
    p.add(geo.cyl(0.07, 0.07, 0.65), '#e6d8b8', { p: [0.4, 1.12, -0.1], r: [0, 0.4, Math.PI / 2] });
    p.lit(geo.oct(0.14), '#c47bff', { p: [0.2, 1.25, 0.2] });
  }
}

export function chest(p) {
  p.add(geo.box(1.45, 0.7, 0.95, 0.07), WOOD, { p: [0, 0.36, 0] });
  p.add(new THREE.CylinderGeometry(0.475, 0.475, 1.45, 16, 1, false, 0, Math.PI), WOOD_DARK, { p: [0, 0.71, 0], r: [0, 0, Math.PI / 2] });
  for (const x of [-0.6, 0, 0.6]) {
    p.add(geo.box(0.13, 0.73, 1.0, 0.02), GOLD, { p: [x, 0.36, 0] });
    p.add(new THREE.CylinderGeometry(0.5, 0.5, 0.13, 16, 1, false, 0, Math.PI), GOLD, { p: [x, 0.71, 0], r: [0, 0, Math.PI / 2] });
  }
  p.add(geo.box(0.28, 0.32, 0.08, 0.03), GOLD, { p: [0, 0.66, 0.52] });
  p.lit(geo.oct(0.085), '#3fe8ff', { p: [0, 0.68, 0.58] });
}

/** Guardian statue with raised sword, as seen flanking Fate's dungeon gate. */
export function statue(p, accent = '#3fe8ff') {
  p.add(geo.box(1.3, 0.35, 1.3, 0.08), STONE, { p: [0, 0.17, 0] });
  p.add(geo.box(1.0, 1.0, 1.0, 0.06), '#76718a', { p: [0, 0.85, 0] });
  p.lit(geo.oct(0.16), accent, { p: [0, 0.9, 0.52], s: [1, 1.4, 0.3] });
  p.add(geo.box(1.18, 0.2, 1.18, 0.05), STONE, { p: [0, 1.45, 0] });
  const fig = p.at([0, 1.55, 0]);
  fig.add(geo.cyl(0.24, 0.5, 1.05, 9), '#8f89a0', { p: [0, 0.52, 0] });
  fig.add(geo.box(0.7, 0.55, 0.42, 0.18), '#9a94aa', { p: [0, 1.25, 0] });
  fig.add(geo.sphere(0.25), '#8f89a0', { p: [0, 1.75, 0] });
  fig.add(geo.cone(0.27, 0.45, 8), '#9a94aa', { p: [0, 2.02, -0.03] });
  for (const sx of [-1, 1]) {
    fig.add(geo.dome(0.23), STONE, { p: [sx * 0.42, 1.4, 0], r: [0, 0, -sx * 0.45] });
    fig.add(geo.box(0.12, 1.25, 0.55, 0.05), '#8e88a2', { p: [sx * 0.3, 1.05, -0.4], r: [0.3, sx * 0.5, sx * -0.22] });
  }
  fig.add(geo.capsule(0.09, 0.55), '#8f89a0', { p: [0.5, 1.62, 0.12], r: [0, 0, -0.45] });
  fig.add(geo.box(0.32, 0.09, 0.14, 0.03), GOLD, { p: [0.67, 2.05, 0.12] });
  fig.add(geo.box(0.13, 1.15, 0.045, 0.01), '#d8d4e8', { p: [0.67, 2.66, 0.12] });
  fig.lit(geo.box(0.03, 1.0, 0.055, 0), accent, { p: [0.67, 2.64, 0.12] });
}

/** Stone arch around a rift portal; the swirling disc is added separately. */
export function riftArch(p, accent = '#3fe8ff') {
  for (const sx of [-1, 1]) {
    p.add(geo.box(0.9, 0.4, 0.95, 0.08), STONE, { p: [sx * 1.7, 0.2, 0] });
    for (let i = 0; i < 4; i++) {
      p.add(geo.box(0.62 - (i % 2) * 0.07, 0.58, 0.68, 0.09), i % 2 ? '#7c768e' : STONE, { p: [sx * 1.7, 0.68 + i * 0.56, 0] });
    }
    p.lit(geo.box(0.12, 1.5, 0.04, 0), accent, { p: [sx * 1.7, 1.45, 0.36] });
    p.lit(geo.box(0.12, 1.5, 0.04, 0), accent, { p: [sx * 1.7, 1.45, -0.36] });
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    p.add(geo.box(0.7, 0.62, 0.72, 0.1), i % 2 ? '#7c768e' : STONE, { p: [Math.cos(a) * 1.7, 2.75 + Math.sin(a) * 1.7, 0], r: [0, 0, a] });
  }
  p.add(geo.box(0.6, 0.75, 0.86, 0.12), GOLD, { p: [0, 4.55, 0] });
  p.lit(geo.oct(0.24), '#c47bff', { p: [0, 4.55, 0.46], s: [1, 1.4, 0.5] });
  p.lit(geo.oct(0.24), '#c47bff', { p: [0, 4.55, -0.46], s: [1, 1.4, 0.5] });
}

export function lampPost(p, light = '#ffcf7a') {
  p.add(geo.cyl(0.2, 0.26, 0.2, 8), IRON, { p: [0, 0.1, 0] });
  p.add(geo.cyl(0.07, 0.1, 2.7, 8), IRON, { p: [0, 1.45, 0] });
  p.add(geo.box(0.5, 0.08, 0.5, 0.02), IRON, { p: [0, 2.78, 0] });
  p.lit(geo.box(0.34, 0.46, 0.34, 0.05), light, { p: [0, 3.05, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(geo.box(0.05, 0.5, 0.05, 0), IRON, { p: [sx * 0.19, 3.05, sz * 0.19] });
  p.add(geo.cone(0.4, 0.3, 4), IRON, { p: [0, 3.43, 0], r: [0, Math.PI / 4, 0] });
}

/** Wall bracket with a brazier bowl; faces +Z. */
export function sconce(p) {
  p.add(geo.box(0.2, 0.4, 0.1, 0.02), IRON, { p: [0, 0, 0.05] });
  p.add(geo.cyl(0.04, 0.04, 0.34, 6), IRON, { p: [0, 0.05, 0.22], r: [1.2, 0, 0] });
  p.add(geo.cyl(0.18, 0.08, 0.18, 8), GOLD, { p: [0, 0.17, 0.38] });
}

export function shrine(p) {
  p.add(geo.cyl(0.85, 0.95, 0.2, 8), STONE, { p: [0, 0.1, 0] });
  p.add(geo.cyl(0.6, 0.68, 0.18, 8), '#76718a', { p: [0, 0.29, 0] });
  p.add(geo.cyl(0.18, 0.3, 1.25, 6), '#6a7ea8', { p: [0, 1.0, 0] });
  p.lit(geo.oct(0.34), '#8fc4ff', { p: [0, 2.05, 0], s: [0.8, 1.45, 0.8] });
  p.lit(geo.torus(0.6, 0.03), '#8fc4ff', { p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    p.add(geo.box(0.16, 0.65, 0.16, 0.04), STONE, { p: [Math.cos(a) * 0.74, 0.5, Math.sin(a) * 0.74] });
    p.lit(geo.oct(0.08), '#8fc4ff', { p: [Math.cos(a) * 0.74, 0.96, Math.sin(a) * 0.74] });
  }
}

/** A stairwell sunk into one 2×2 tile, descending toward -X. */
export function stairsDown(p, accent = '#3fe8ff') {
  p.add(geo.box(2.0, 0.1, 2.0, 0), '#07060c', { p: [0, -2.1, 0], shade: 0, noise: 0 });
  for (let i = 0; i < 5; i++) {
    const k = 1 - i * 0.16;
    p.add(geo.box(0.4, 0.3, 1.8, 0.04), STONE, { p: [0.78 - i * 0.39, -0.17 - i * 0.37, 0], s: [1, 1, 1], shade: 1 - k });
  }
  for (const sz of [-1, 1]) {
    p.add(geo.box(2.0, 2.1, 0.1, 0), '#34303e', { p: [0, -1.05, sz * 0.99], shade: 1.4 });
    p.add(geo.box(2.2, 0.2, 0.2, 0.05), GOLD, { p: [0, 0.07, sz * 1.02] });
  }
  p.add(geo.box(0.1, 2.1, 2.0, 0), '#34303e', { p: [-0.99, -1.05, 0], shade: 1.4 });
  p.add(geo.box(0.2, 0.2, 2.2, 0.05), GOLD, { p: [-1.02, 0.07, 0] });
  p.lit(geo.box(0.05, 0.5, 1.1, 0), accent, { p: [-0.92, -1.45, 0] });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.add(geo.box(0.28, 0.7, 0.28, 0.06), STONE, { p: [sx * 1.04, 0.35, sz * 1.04] });
      p.lit(geo.oct(0.13), accent, { p: [sx * 1.04, 0.9, sz * 1.04] });
    }
  }
}

/** Flat litter that does not block movement. */
export function rubble(p, rng, accent) {
  const kind = Math.floor(rng() * 4);
  if (kind === 0) {
    for (let i = 0; i < 4; i++) p.add(geo.ico(0.08 + rng() * 0.1), '#7c7688', { p: [rng() - 0.5, 0.06, rng() - 0.5], r: [rng() * 3, rng() * 3, 0], s: [1, 0.7, 1] });
  } else if (kind === 1) {
    p.add(geo.sphere(0.13, 8, 6), '#d8cdb0', { p: [0, 0.11, 0] });
    for (let i = 0; i < 4; i++) {
      p.add(geo.capsule(0.032, 0.34), '#cfc4a6', { p: [(rng() - 0.5) * 0.8, 0.04, (rng() - 0.5) * 0.8], r: [Math.PI / 2, 0, rng() * 3.14] });
    }
  } else if (kind === 2) {
    for (let i = 0; i < 5; i++) p.lit(geo.box(0.09, 0.025, 0.09, 0), accent, { p: [rng() * 1.2 - 0.6, 0.02, rng() * 1.2 - 0.6], r: [0, rng() * 3, 0] });
  } else {
    for (let i = 0; i < 3; i++) p.add(geo.box(0.22 + rng() * 0.25, 0.07, 0.16 + rng() * 0.2, 0.02), '#6c6880', { p: [rng() - 0.5, 0.04, rng() - 0.5], r: [rng() * 0.2, rng() * 3, rng() * 0.2] });
  }
}

/** Background tower block with lit windows. */
export function building(p, w, h, d, color, rng) {
  p.add(geo.box(w, h, d, 0.15), color, { p: [0, h / 2, 0], shade: 0.9 });
  p.add(geo.box(w + 0.4, 0.35, d + 0.4, 0.08), '#2a2840', { p: [0, h + 0.1, 0] });
  const colors = ['#ffcf7a', '#5ae6ff', '#ff6ac8', '#ffcf7a'];
  const tint = colors[Math.floor(rng() * colors.length)];
  for (let y = 1.4; y < h - 0.8; y += 1.25) {
    for (let x = -w / 2 + 0.7; x < w / 2 - 0.5; x += 1.05) {
      if (rng() < 0.5) p.lit(geo.box(0.42, 0.6, 0.05, 0), tint, { p: [x, y, d / 2 + 0.02] });
    }
    for (let z = -d / 2 + 0.7; z < d / 2 - 0.5; z += 1.05) {
      if (rng() < 0.35) p.lit(geo.box(0.05, 0.6, 0.42, 0), tint, { p: [w / 2 + 0.02, y, z] });
    }
  }
}
