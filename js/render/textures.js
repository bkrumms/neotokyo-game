// Hand-painted style textures, generated on canvas so no image files are needed.
import * as THREE from 'three';

function rand(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const k = (v) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => k(v).toString(16).padStart(2, '0')).join('');
}

/** Soft blotches and speckles that give flat fills a brushed, painted feel. */
function mottle(g, size, rng, base, count, alpha) {
  for (let i = 0; i < count; i++) {
    const x = rng() * size, y = rng() * size, r = 4 + rng() * size * 0.07;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const col = shade(base, (rng() - 0.5) * 0.7);
    grad.addColorStop(0, col);
    grad.addColorStop(1, col + '00');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        g.save();
        g.translate(ox, oy);
        g.fillRect(x - r, y - r, r * 2, r * 2);
        g.restore();
      }
    }
  }
  g.globalAlpha = 1;
  for (let i = 0; i < size * 6; i++) {
    g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)';
    g.fillRect(rng() * size, rng() * size, 1 + rng() * 2, 1 + rng() * 2);
  }
}

function stone(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(x, y, w, 3);
  g.fillRect(x, y, 3, h);
  g.fillStyle = 'rgba(0,0,0,0.34)';
  g.fillRect(x, y + h - 4, w, 4);
  g.fillRect(x + w - 4, y, 4, h);
}

/** Glowing "rift cracks" with a few binary digits leaking out of them. */
function cracks(g, e, size, rng, color, count) {
  for (let i = 0; i < count; i++) {
    let x = rng() * size, y = rng() * size, a = rng() * Math.PI * 2;
    const pts = [[x, y]];
    for (let s = 0; s < 7; s++) {
      a += (rng() - 0.5) * 1.5;
      x += Math.cos(a) * (8 + rng() * 14);
      y += Math.sin(a) * (8 + rng() * 14);
      pts.push([x, y]);
    }
    for (const [ctx, width, alpha] of [[g, 5, 0.5], [g, 2, 1], [e, 2, 1]]) {
      ctx.strokeStyle = ctx === g && width === 5 ? '#000000' : color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach((p, j) => (j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
    }
    g.globalAlpha = e.globalAlpha = 1;
    if (rng() < 0.6) {
      g.font = e.font = 'bold 11px monospace';
      g.fillStyle = e.fillStyle = color;
      const bits = Array.from({ length: 5 }, () => (rng() < 0.5 ? '0' : '1')).join('');
      g.fillText(bits, x, y);
      e.fillText(bits, x, y);
    }
  }
}

function toTexture(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(repeat, repeat);
  return t;
}

/**
 * Surface kinds: flags (irregular flagstones), checker (inlaid tiles),
 * panels (riveted plates), planks (wood), bricks (wall blocks), cobble.
 */
export function surface(kind, opts) {
  const { base, alt = base, grout = '#0b0a10', glow = '#00e6e6', crackCount = 0, seed = 1, size = 512 } = opts;
  const rng = rand(seed);
  const [c, g] = canvas(size);
  const [ec, e] = canvas(size);
  e.fillStyle = '#000';
  e.fillRect(0, 0, size, size);
  g.fillStyle = grout;
  g.fillRect(0, 0, size, size);

  if (kind === 'flags' || kind === 'bricks') {
    const rows = kind === 'bricks' ? 8 : 5;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -rh * 0.6 : 0;
      const first = x;
      while (x < size + first) {
        let w = rh * (kind === 'bricks' ? 1.5 + rng() * 0.9 : 0.8 + rng() * 0.9);
        if (x + w > size + first - rh * 0.5) w = size + first - x;
        const col = shade(rng() < 0.72 ? base : alt, (rng() - 0.5) * 0.28);
        stone(g, x + 3, r * rh + 3, w - 6, rh - 6, col);
        if (x < 0) stone(g, x + size + 3, r * rh + 3, w - 6, rh - 6, col);
        x += w;
      }
    }
  } else if (kind === 'checker') {
    const n = 4, s = size / n;
    for (let r = 0; r < n; r++) {
      for (let q = 0; q < n; q++) {
        const col = shade((r + q) % 2 ? base : alt, (rng() - 0.5) * 0.12);
        stone(g, q * s + 2, r * s + 2, s - 4, s - 4, col);
        g.strokeStyle = shade(col, -0.3);
        g.lineWidth = 3;
        g.strokeRect(q * s + 16, r * s + 16, s - 32, s - 32);
        g.beginPath();
        g.moveTo(q * s + s / 2, r * s + 24);
        g.lineTo(q * s + s - 24, r * s + s / 2);
        g.lineTo(q * s + s / 2, r * s + s - 24);
        g.lineTo(q * s + 24, r * s + s / 2);
        g.closePath();
        g.stroke();
      }
    }
  } else if (kind === 'panels') {
    const n = 4, s = size / n;
    for (let r = 0; r < n; r++) {
      for (let q = 0; q < n; q++) {
        const col = shade(rng() < 0.7 ? base : alt, (rng() - 0.5) * 0.18);
        stone(g, q * s + 2, r * s + 2, s - 4, s - 4, col);
        g.fillStyle = shade(col, 0.4);
        for (const [dx, dy] of [[14, 14], [s - 18, 14], [14, s - 18], [s - 18, s - 18]]) {
          g.beginPath();
          g.arc(q * s + dx, r * s + dy, 4, 0, 7);
          g.fill();
        }
        if (rng() < 0.25) {
          g.fillStyle = 'rgba(0,0,0,0.35)';
          for (let k = 0; k < 6; k++) g.fillRect(q * s + 34, r * s + 36 + k * 10, s - 68, 4);
        }
      }
    }
  } else if (kind === 'planks') {
    const rows = 8, rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const offset = rng() * size;
      for (let k = 0; k < 2; k++) {
        const x = (offset + (k * size) / 2) % size;
        const col = shade(rng() < 0.6 ? base : alt, (rng() - 0.5) * 0.22);
        for (const ox of [0, -size]) stone(g, x + ox + 1, r * rh + 2, size / 2 - 2, rh - 3, col);
      }
      g.strokeStyle = 'rgba(0,0,0,0.2)';
      g.lineWidth = 1;
      for (let k = 0; k < 14; k++) {
        const y = r * rh + 5 + rng() * (rh - 10), x = rng() * size, len = 30 + rng() * 120;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + len * 0.3, y - 3, x + len * 0.6, y + 3, x + len, y);
        g.stroke();
      }
    }
  } else if (kind === 'cobble') {
    const n = 11, s = size / n;
    for (let r = 0; r < n; r++) {
      for (let q = 0; q < n; q++) {
        const x = q * s + (r % 2 ? s / 2 : 0), y = r * s;
        g.fillStyle = shade(rng() < 0.7 ? base : alt, (rng() - 0.5) * 0.3);
        for (const ox of [0, -size]) {
          g.beginPath();
          g.roundRect(x + ox + 3, y + 3, s - 5, s - 5, 12);
          g.fill();
        }
      }
    }
  }

  mottle(g, size, rng, base, 150, 0.3);
  if (crackCount) cracks(g, e, size, rng, glow, crackCount);
  return { map: toTexture(c), emissiveMap: toTexture(ec) };
}

let glowTex = null;
/** Round soft light used for lamp halos, projectiles and beams. */
export function glowTexture() {
  if (glowTex) return glowTex;
  const [c, g] = canvas(128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export function swirlTexture(inner, outer) {
  const [c, g] = canvas(256);
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.2, inner);
  grad.addColorStop(0.75, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(128, 128, 128, 0, 7);
  g.fill();
  g.lineCap = 'round';
  for (let arm = 0; arm < 7; arm++) {
    g.beginPath();
    for (let i = 0; i < 50; i++) {
      const r = 6 + i * 2.3, a = (arm / 7) * Math.PI * 2 + i * 0.12;
      const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.strokeStyle = arm % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.35)';
    g.lineWidth = 5;
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.center.set(0.5, 0.5);
  return t;
}

/** Text painted onto a flat plane (shop signs, trooper lettering). */
export function textPlane(text, { color = '#ff4fd8', width = 3, height = 0.8, glow = true, bg = null } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * height) / width);
  const g = c.getContext('2d');
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  let size = Math.round(c.height * 0.72);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  do {
    g.font = `bold ${size}px Georgia, serif`;
    size -= 4;
  } while (g.measureText(text).width > c.width * 0.92 && size > 12);
  if (glow) {
    g.shadowColor = color;
    g.shadowBlur = 22;
  }
  g.fillStyle = color;
  g.fillText(text, c.width / 2, c.height / 2);
  g.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: !!bg })
  );
  return mesh;
}
