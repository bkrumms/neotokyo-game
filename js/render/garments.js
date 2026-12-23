// Extend the authored folds, bindings and lining as a single piece below the
// belt. The shared Blender meshes remain untouched for the standalone viewer.
const lengths = {
  // Original hem, game hem, extra width and depth at full length.
  'cloth/15': [.501, .354, .10, .16],
  'cloth/21': [.587, .284, .19, .22],
  'cloth/42': [.658, .295, .24, .32],
  'cloth/50': [.466, .305, .055, .10],
};
const cache = new WeakMap();
const unit = x => Math.max(0, Math.min(1, x));

// Reduce bulk only where an outer layer covers a pocket or rigid plate.
// Share fits between garments of the same cut, even after changing gear.
const fits = { robe: new WeakMap(), coat: new WeakMap(), tunic: new WeakMap(), shirt: new WeakMap() };
export function fitPants(geometry, top, hem) {
  const cut = top === 'cloth/21' || top === 'cloth/42' ? 'robe'
    : top === 'cloth/15' ? 'coat'
    : ['hem/8', 'hem/24', 'hem/29', 'hem/36', 'hem/51'].includes(hem) ? 'tunic'
    : hem && hem !== 'hem/22' ? 'shirt' : null;
  if (!cut) return geometry;
  const fit = fits[cut];
  if (fit.has(geometry)) return fit.get(geometry);
  const fitted = geometry.clone();
  const p = fitted.attributes.position;
  const start = { robe: .437, coat: .63, tunic: .655, shirt: .755 }[cut];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const ease = unit((y - start) / .092) * unit((1.02 - y) / .11);
    const axis = Math.sign(x) * .137;
    p.setX(i, x + (axis - x) * ease * (cut === 'robe' ? .49 : .235));
    // Preserve the exposed face of the greaves through an open coat.
    const tuck = cut === 'coat' ? .07 : cut === 'robe' ? .57 : .305;
    p.setZ(i, p.getZ(i) * (1 - ease * tuck));
  }
  fitted.userData.cached = true;
  fit.set(geometry, fitted);
  return fitted;
}

export function drape(part, art) {
  const original = part.geometry;
  if (!lengths[art]) return original;
  if (cache.has(original)) return cache.get(original);
  const [end, hem, width, depth] = lengths[art];
  const cape = art === 'cloth/50';
  const cloth = original.clone();
  const { position: p, skinIndex: joints, skinWeight: weights } = cloth.attributes;
  const names = part.skeleton.bones.map(b => b.name);
  const [hips, left, right] = ['hips', 'legL', 'legR'].map(name => names.indexOf(name));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y >= .965 || (cape && z > -.24)) continue;
    // Kimono cuffs hang lower than the belt too. They stay on the arms.
    const bone = names[joints.getX(i)];
    if (bone !== 'hips' && bone !== 'torso') continue;
    const drop = unit((.965 - y) / (.965 - end));
    const fall = y - (end - hem) * drop;
    p.setXYZ(i, x * (1 + width * drop), fall, z * (1 + depth * drop));
    if (!cape) {
      // Slide the stride across the continuous front pleats, keeping the
      // opening wide enough for the cuffs of the boots.
      const side = unit(.5 + x / .18);
      const stride = .89 * unit((.965 - fall) / .22);
      joints.setXYZW(i, hips, left, right, 0);
      weights.setXYZW(i, 1 - stride, side * stride, (1 - side) * stride, 0);
    }
  }
  cloth.computeVertexNormals();
  cloth.computeBoundingBox();
  cloth.computeBoundingSphere();
  cloth.userData.cached = true;
  cache.set(original, cloth);
  return cloth;
}
