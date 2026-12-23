// Flight art uses the weapon that fired the round. Local +Z points downrange.
// The render-only offset at launch lets the shot clear its own muzzle before
// it settles onto the simulation path. Collision and timing stay in combat.js.
import * as THREE from 'three';
import { Parts, geo, glowSprite } from './kit.js';

// Barrel exit [forward, down] measured in the palm coordinate system of each GLB.
const barrels = {
  'weapon/1': [.59, -.14], 'weapon/4': [.57, -.16], 'weapon/6': [.59, -.16],
  'weapon/7': [1.16, -.115], 'weapon/10': [1.465, -.105], 'weapon/11': [.66, -.175],
  'weapon/12': [1.13, -.22], 'weapon/13': [1.62, .265], 'weapon/14': [1.29, -.12],
  'weapon/18': [1.315, -.17], 'weapon/22': [1.804, -.235], 'weapon/24': [1.24, -.25],
};

const templates = new Map();
const white = '#fff9e6';
const tau = Math.PI * 2;

// Stacked tapered bands give a hot center with a softer colored falloff.
// The back fades to zero even when a tracer is seen against a dark wall.
function streak(color, length, radius) {
  const parts = new Parts();
  for (const [width, size, intensity] of [[1, 1, .12], [.61, .95, .52], [.24, .86, 1]]) {
    const l = length * size;
    const profile = [
      new THREE.Vector2(0, -l), new THREE.Vector2(radius * width, -.19 * l),
      new THREE.Vector2(radius * width * .91, -.088 * l), new THREE.Vector2(0, .03 * l),
    ];
    const g = new THREE.LatheGeometry(profile, 8).rotateX(Math.PI / 2);
    parts.lit(g, new THREE.Color(color).multiplyScalar(intensity), { noise: 0 });
  }
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, opacity: .62,
  });
  const wake = parts.build({ glow: material });
  const { position, color: tint } = wake.children[0].geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < -length * .5) tint.setXYZ(i, 0, 0, 0);
  }
  return wake;
}

function path(parts, points, color, radius) {
  const curve = new THREE.CurvePath();
  for (let i = 1; i < points.length; i++) {
    curve.add(new THREE.LineCurve3(points[i - 1], points[i]));
  }
  parts.lit(new THREE.TubeGeometry(curve, (points.length - 1) * 2, radius, 5, false), color);
}

function helix(parts, color, start, end, width, twist, thickness, offset) {
  const points = [];
  for (let i = 0; i <= 22; i++) {
    const k = i / 22, a = offset + twist * k;
    const r = width * (.12 + Math.sin(Math.PI * k) * .88);
    points.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), start + k * (end - start)));
  }
  path(parts, points, color, thickness);
}

function rocket(body) {
  // Blunt red nose, crimped ogive, olive motor, brass arming band and four swept stabilizers.
  const sections = [
    [.33, .414, .055, .019, '#ffb468'], [.135, .33, .114, .055, '#ec5340'],
    [.092, .135, .118, .114, '#ffce6a'], [-.245, .092, .106, .114, '#83935b'],
    [-.32, -.245, .106, .106, '#343d47'], [-.37, -.32, .089, .095, '#e7ac63'],
  ];
  for (const [z0, z1, back, front, color] of sections) {
    body.lit(geo.cyl(front, back, z1 - z0, 12), color,
      { r: [Math.PI / 2, 0, 0], p: [0, 0, (z0 + z1) / 2], shade: .29 });
  }
  const fin = new THREE.Shape();
  fin.moveTo(.08, -.048); fin.lineTo(.208, -.29);
  fin.lineTo(.208, -.38); fin.lineTo(.08, -.31); fin.closePath();
  const g = new THREE.ExtrudeGeometry(fin, { depth: .03, bevelEnabled: false })
    .translate(0, 0, -.015).rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    body.lit(g.clone().rotateZ(i * Math.PI / 2), '#a2b5c8', { shade: .68 });
  }
  body.lit(geo.cyl(.077, .005, .35, 10), white, { p: [0, 0, -.54], r: [Math.PI / 2, 0, 0] });
}

function design(art, color) {
  const root = new THREE.Group(), body = new Parts(), moving = new Parts();
  // All sub-parts in a batch share one material and one draw call.
  const orb = (r, c, z = 0, aspect = 1) => {
    body.lit(geo.sphere(r), c, { p: [0, 0, z], s: [1, 1, aspect], shade: .34 });
  };
  const dart = (r, length, c, z = 0) => {
    body.lit(geo.oct(r), c, { p: [0, 0, z], s: [1, 1, length / r] });
  };
  const ring = (r, tube, c, z, tilt = 0, turn = 0) => {
    moving.lit(geo.torus(r, tube), c, { p: [0, 0, z], r: [tilt, turn, 0] });
  };
  let speed = 0, glow, tail;
  switch (art) {
    case 'weapon/1': // Pea Shooter, split green seed with pearl-sized afterimages
      orb(.132, '#74bf2f');
      orb(.084, '#d4ff82', .056);
      ring(.128, .015, '#ecffab', 0, .64);
      for (let i = 1; i <= 3; i++) orb(.060 - i * .011, color, -i * .195);
      speed = 16; glow = [.73, .46]; break;
    case 'weapon/4': // Taser, twin prongs and a live blue arc
      for (const side of [-1, 1]) {
        body.lit(geo.oct(.045), white, { p: [side * .069, 0, 0], s: [1, 1, 3] });
        const arc = [];
        for (let i = 0; i < 10; i++) {
          const band = i % 2 ? -.043 : .115;
          arc.push(new THREE.Vector3(side * (i === 0 ? .069 : band), .072 * Math.sin(i * 2.3), -.128 * i));
        }
        path(moving, arc, side > 0 ? '#b8faff' : color, .018);
      }
      speed = 28; glow = [.89, .86]; tail = [1.27, .126]; break;
    case 'weapon/6': // Pistol, short round-nose jacketed slug
      orb(.082, '#ffeabb', 0, 1.45);
      orb(.071, '#f89c44', -.084);
      glow = [.64, .70]; tail = [.73, .087]; break;
    case 'weapon/11': // Magnum, heavy copper sabot and shock collar
      orb(.121, '#ff9c40', 0, 1.54);
      orb(.091, white, .088);
      ring(.153, .019, '#ffd37e', -.127, .18);
      ring(.18, .011, '#ff8733', -.24, -.1);
      speed = 12; glow = [1.08, .68]; tail = [1.1, .176]; break;
    case 'weapon/7': // Rifle, long piercing flechette
      dart(.074, .318, white);
      for (const x of [-.06, .06]) {
        body.lit(geo.oct(.03), '#f8bd75', { p: [x, 0, -.136], s: [1, 1, 5] });
      }
      glow = [.69, .73]; tail = [1.7, .067]; break;
    case 'weapon/13': // Minigun, broken-line incendiary tracer
      dart(.079, .175, '#fff382');
      dart(.045, .116, '#ff7825', -.39);
      dart(.028, .07, '#ff4911', -.69);
      glow = [.64, .79]; tail = [.42, .075]; break;
    case 'weapon/14': // One bead per pellet. The simulation supplies the pattern.
      orb(.056, '#fff1d2');
      glow = [.36, .7]; tail = [.39, .052]; break;
    case 'weapon/12':
      rocket(body);
      glow = [1.22, .94, -.44]; tail = [1.33, .15, -.366];
      break;
    case 'weapon/10': // Plasma rifle, a twisting double helix
      orb(.13, '#cbffff', 0, 1.91);
      helix(moving, '#22acec', .224, -.876, .183, tau, .027, 0);
      helix(moving, color, .224, -.876, .183, tau, .027, Math.PI);
      speed = -19; glow = [1.43, .8]; tail = [1.18, .163]; break;
    case 'weapon/18': // Gravity Gun, dark center with counter-tilted orbits
      orb(.186, '#150e20');
      ring(.228, .022, '#fff1af', 0, 1.07);
      ring(.298, .019, '#ff9227', 0, -.37, .98);
      ring(.364, .013, '#ff6325', 0, -.81, -.59);
      for (let i = 0; i < 6; i++) {
        const a = i * tau / 6;
        moving.lit(geo.oct(.037), '#ffe2ae', { p: [.36 * Math.cos(a), .36 * Math.sin(a), .11 * Math.sin(2 * a)] });
      }
      speed = 9; glow = [1.64, .48, -.14]; break;
    case 'weapon/22': // BFG, bright reactor with forked surface discharges
      orb(.303, '#6ddd28', 0, 1.1);
      orb(.235, '#ebffb2', .138);
      for (let i = 0; i < 5; i++) {
        const points = [];
        for (let j = 0; j <= 10; j++) {
          const a = (i / 5 + j / 27) * tau;
          const r = (.395 + .08 * Math.sin(33 * i + j * 4)) * Math.sin(j * .314);
          points.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), .31 - .126 * j));
        }
        path(moving, points, i % 2 ? '#c6ff5f' : '#77fa28', .019);
      }
      speed = 12; glow = [2.31, .76]; tail = [1.65, .286, -.125]; break;
    case 'weapon/24': // Metraid, a lance with three propagating wavefronts
      dart(.125, .372, '#ffeddf');
      for (let i = 0; i < 3; i++) {
        ring(.119 + i * .048, .024 - i * .004, i === 0 ? '#ffce78' : color, .135 - i * .225, .25);
      }
      speed = 19; glow = [1.27, .73]; tail = [1.19, .133]; break;
  }
  root.add(body.build());
  if (speed) {
    const spin = moving.build();
    spin.name = 'spin';
    spin.userData.speed = speed;
    root.add(spin);
  }
  const halo = glowSprite(color, glow[0], glow[1]);
  halo.position.z = glow[2] || 0;
  halo.name = 'halo';
  root.add(halo);
  if (tail) {
    const wake = streak(color, tail[0], tail[1]);
    wake.name = 'wake';
    wake.position.z = tail[2] || 0;
    wake.userData.length = tail[0];
    if (art === 'weapon/12') {
      for (let i = 0; i < 4; i++) {
        const puff = glowSprite('#ada3ad', .52 + .11 * i, .45 - .1 * i);
        puff.material.blending = THREE.NormalBlending;
        puff.position.set(.027 * Math.sin(i * 2), .03 * i, -.66 - i * .33);
        wake.add(puff);
      }
    }
    root.add(wake);
  }
  root.traverse(o => {
    if (o.isMesh) o.geometry.userData.cached = true;
    if (o.material) o.material.userData.shared = true;
  });
  return root;
}

// Enemy fire and generic projectiles retain the familiar two-halo silhouette.
function generic(p) {
  const root = new THREE.Group(), r = p.radius;
  const core = new THREE.Mesh(geo.ico(Math.max(.12, r / 38), 1), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  const tail = glowSprite(p.color, r / 7, .6);
  tail.position.z = -.45;
  root.add(core, glowSprite(p.color, r / 4.6, .95), tail);
  return root;
}

export function projectileVisual(p, hero, unit) {
  const barrel = p.owner === 'player' && barrels[p.art];
  if (!barrel) return { type: 'shot', root: generic(p) };
  // Only twelve reusable models. A burst or a spray shares all GPU buffers.
  if (!templates.has(p.art)) templates.set(p.art, design(p.art, p.color));
  const root = templates.get(p.art).clone();
  const offset = new THREE.Vector3();
  if (hero?.heldModel && hero.spec.weaponArt === p.art) {
    hero.held.localToWorld(offset.set(0, ...barrel));
    offset.x -= p.x / unit;
    offset.y -= 1.15;
    offset.z -= p.y / unit;
    // Late first frame, turn or changed weapon. Never pull a shot back across the room.
    if (offset.lengthSq() > 4 || offset.x * p.vx + offset.z * p.vy < 0) offset.set(0, 0, 0);
  }
  return {
    type: 'shot', root, offset, start: p.life,
    spin: root.getObjectByName('spin'), wake: root.getObjectByName('wake'),
    halo: root.getObjectByName('halo'), size: templates.get(p.art).getObjectByName('halo').scale.x,
  };
}

export function moveProjectile(vis, p, unit) {
  const { root, offset, start, spin, wake, halo } = vis;
  root.position.set(p.x / unit, 1.15, p.y / unit);
  root.rotation.y = Math.atan2(p.vx, p.vy);
  if (!offset) return;
  const age = start - p.life;
  const distance = age * Math.hypot(p.vx, p.vy) / unit;
  root.position.addScaledVector(offset, Math.max(0, 1 - distance / 3));
  if (spin) spin.rotation.z = age * spin.userData.speed;
  if (wake) {
    const grow = Math.min(1, (.2 + distance) / wake.userData.length);
    wake.scale.z = p.art === 'weapon/12' ? grow * (1 + .12 * Math.sin(age * 63)) : grow;
  }
  if (spin || p.art === 'weapon/12') {
    halo.scale.setScalar(vis.size * (1 + .08 * Math.sin(age * 33)));
  }
}

