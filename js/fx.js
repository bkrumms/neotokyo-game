'use strict';

/**
 * Effect state, in logic pixels. The 3D view draws it; game code only calls
 * burst / floatText / nova / punch / whiteFlash / stop.
 */
const FX = {
  particles: [],
  floats: [],
  novas: [],
  shake: 0,
  flash: 0,
  flashColor: 'rgba(255,255,255,0.25)',
  hitstop: 0,

  reset() {
    this.particles.length = 0;
    this.floats.length = 0;
    this.novas.length = 0;
    this.shake = 0;
    this.flash = 0;
    this.hitstop = 0;
  },

  burst(x, y, color, n) {
    n = n || 8;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 100;
      this.particles.push({
        x, y,
        h: 0.9,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vh: 1 + Math.random() * 3.5,
        life: 0.3 + Math.random() * 0.4,
        max: 0.7,
        size: 0.08 + Math.random() * 0.12,
        color: color || '#00e6e6',
      });
    }
  },

  floatText(x, y, text, color) {
    // stagger stacked numbers so they stay readable
    let stack = 0;
    for (const f of this.floats) if (f.age < 0.25 && Math.hypot(f.x - x, f.y - y) < 30) stack++;
    this.floats.push({ x, y, text: String(text), color: color || '#e0dbe7', life: 1, age: 0, stack });
  },

  nova(x, y, radius, color, inward = false) {
    this.novas.push({ x, y, radius, color, inward, age: 0, life: 0.45 });
  },

  // Particles follow the direction of the impulse. Gravity pulls its debris
  // into the core while a blast throws a bright core and slower fragments.
  blast(x, y, radius, color, inward) {
    this.nova(x, y, radius, color, inward);
    this.punch(Math.min(7, radius / 14));
    if (!inward) {
      this.burst(x, y, '#fff4c7', 8);
      this.burst(x, y, color, Math.ceil(radius / 4));
      return;
    }
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      const r = radius * (0.5 + Math.random() * 0.5);
      const dx = Math.cos(angle) * r, dy = Math.sin(angle) * r;
      this.particles.push({
        x: x + dx, y: y + dy, h: 0.4 + Math.random() * 0.6,
        vx: -dx * 3, vy: -dy * 3, vh: 2, life: 0.33, max: 0.33,
        size: 0.12, color: i % 2 ? color : '#fff1b5', inward: true,
      });
    }
  },

  punch(amount) {
    this.shake = Math.max(this.shake, amount || 4);
  },

  whiteFlash(t, color) {
    this.flash = Math.max(this.flash, t || 0.08);
    if (color) this.flashColor = color;
  },

  stop(t) {
    this.hitstop = Math.max(this.hitstop, t || 0.04);
  },

  update(dt) {
    if (this.hitstop > 0) this.hitstop -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 18);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.h += p.vh * dt;
      p.vh -= 11 * dt;
      if (p.h < 0.05) { p.h = 0.05; p.vh *= -0.35; }
      if (!p.inward) {
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.age += dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
    for (let i = this.novas.length - 1; i >= 0; i--) {
      const n = this.novas[i];
      n.age += dt;
      if (n.age >= n.life) this.novas.splice(i, 1);
    }
  },
};
