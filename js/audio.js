'use strict';

// Lightweight Web Audio SFX (no asset files)
const AudioFX = {
  ctx: null,
  _enabled: true,
  master: 0.12,
  get enabled() { return this._enabled; },
  set enabled(value) {
    this._enabled = !!value;
    // Mute the tail of a shot too. Re-enabling uses a fresh output so a
    // scheduled pump, echo, or whip crack cannot replay after unmuting.
    if (!this._enabled && this.bus) {
      this.bus.disconnect();
      this.bus = null;
    }
  },

  output(ctx) {
    if (this.bus?.context !== ctx) {
      this.bus = ctx.createGain();
      this.bus.connect(ctx.destination);
    }
    this.bus.gain.value = this.master;
    return this.bus;
  },

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch (e) {
      this.enabled = false;
      return null;
    }
  },

  beep(freq, dur, type, vol) {
    if (!this.enabled) return;
    try {
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'square';
      o.frequency.value = freq;
      const v = Math.max(0.0001, vol ?? 1);
      g.gain.setValueAtTime(v, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.02, dur));
      o.connect(g);
      g.connect(this.output(ctx));
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) {
      // Headless / autoplay restrictions — stay silent
      this.enabled = false;
    }
  },

  // Reuse one second of noise. A private seed keeps audio from consuming
  // the random numbers that determine accuracy, critical hits and loot.
  noise(ctx) {
    if (this.noiseBuffer?.sampleRate !== ctx.sampleRate) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let seed = 1789;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = seed / 2147483648 - 1;
      }
    }
    return this.noiseBuffer;
  },

  // All layers of a sound share one audio clock. An oscillator bends pitch,
  // a filtered noise layer sweeps its cutoff. Times are seconds from onset.
  synth(play) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      const out = this.output(ctx);
      const layer = (type, from, to, duration, volume, delay = 0, rise = .002) => {
        const start = now + delay, end = start + duration;
        const noise = type.endsWith('pass');
        const node = noise ? ctx.createBiquadFilter() : ctx.createOscillator();
        const source = noise ? ctx.createBufferSource() : node;
        if (noise) {
          source.buffer = this.noise(ctx);
          source.loop = true;
          source.connect(node);
          node.Q.value = .8;
        }
        node.type = type;
        node.frequency.setValueAtTime(from, start);
        node.frequency.exponentialRampToValueAtTime(to, start + duration * .78);
        const amp = ctx.createGain();
        amp.gain.setValueAtTime(0, start);
        amp.gain.linearRampToValueAtTime(volume, start + rise);
        amp.gain.exponentialRampToValueAtTime(volume * .012, end);
        amp.gain.linearRampToValueAtTime(0, end + .006);
        node.connect(amp);
        amp.connect(out);
        if (noise) source.start(start, (start + from / 7901) % 1);
        else source.start(start);
        source.stop(end + .007);
      };
      play(layer);
    } catch {
      // A browser without full audio support must still allow combat.
      this.enabled = false;
    }
  },

  slash(art, step = 0, cycle = .8) {
    this.synth(sound => {
      const pitch = [1, 1.09, .82, 1.16, .94][step] || 1;
      const length = Math.min(.42, cycle * .32);
      const air = (hz, time = length) => sound('bandpass', hz * pitch, hz * .18, time, 1.65, 0, time * .22);
      const steel = (hz, volume) => {
        sound('sine', hz * pitch, hz * pitch * .88, .19, volume, .024);
        sound('sine', hz * 1.52, hz * 1.46, .11, volume * .46, .031);
      };
      switch (art) {
        case 'weapon/0': // Pocket Knife
          air(4700, .105); steel(2410, .11); break;
        case 'weapon/3': // Brass Knuckles
          air(1250, .12); sound('triangle', 245, 76, .105, .55); steel(1370, .12); break;
        case 'weapon/2-0': // Rolled Up Newspaper
          air(2450, .13);
          for (const t of [.015, .047, .068]) sound('highpass', 1800, 4400, .042, .44, t);
          break;
        case 'weapon/17': { // The tip of the Golden Sock trails the hand.
          air(1850);
          const snap = cycle * .23;
          sound('bandpass', 1000, 5400, snap, 1.1, 0, snap * .88);
          sound('highpass', 520, 5100, .084, 1.12, snap);
          sound('triangle', 770, 96, .077, .55, snap);
          break;
        }
        case 'weapon/5-0': air(3100); steel(1230, .14); break; // Sword
        case 'weapon/9-0': // Cyber Katana
          air(4250); steel(1760, .16); sound('sine', 880, 2260, .1, .15); break;
        case 'weapon/16-0': case 'weapon/19-0': { // Light sabers
          const hz = (art === 'weapon/16-0' ? 151 : 94) * pitch;
          air(1420);
          sound('sawtooth', hz, hz * 2.3, length, .22, 0, .048);
          sound('triangle', hz * 2.35, hz * .64, length, .53, .034, .044);
          break;
        }
        case 'weapon/15-0': // Charge Blade extends on its overhead stroke.
          air(1620); steel(640, .16);
          if (step === 2) {
            for (const t of [0, .034, .068]) sound('bandpass', 3550, 950, .06, .96, t);
            sound('triangle', 146, 720, .24, .39);
          }
          break;
        case 'weapon/21': // Forked Energy Sword
          air(2100); sound('triangle', 780, 180, length, .34);
          sound('sine', 805, 210, length, .32, .017); break;
        case 'weapon/23-0': // Buster Sword
          air(1320); sound('lowpass', 760, 110, .41, 2.4, 0, .075);
          sound('triangle', 170, 54, .36, .43, .05); steel(420, .17); break;
        case 'weapon/25-0': // Blades of Chaos, rattling chain links
          air(2350);
          for (const t of [0, .041, .068, .14]) {
            sound('bandpass', 5100, 1200, .071, .73, t);
            sound('sine', 1230 + t * 5100, 830, .085, .17, t);
          }
          break;
        case 'weapon/20-0': // Sword of Masters
          air(3350); steel(988, .18);
          sound('sine', 1482, 1482, .36, .12, .073, .028); break;
        default: air(980, .14); // Bare hands
      }
    });
  },

  laser(art, round = 0) {
    this.synth(sound => {
      const report = (hz, length, volume = 1) => {
        sound('highpass', 750, 4200, .062, volume);
        sound('lowpass', 3700, 125, length, 1.6 * volume);
        sound('sine', hz, 45, length * .82, .86 * volume);
      };
      const bolt = (t, hz) => {
        sound('bandpass', hz, 550, .082, .87, t);
        sound('triangle', 680, 234, .055, .32, t);
      };
      switch (art) {
        case 'weapon/6': report(330, .19); bolt(.069, 3850); break; // Pistol
        case 'weapon/1': // Pea Shooter
          sound('sine', 390, 1160, .095, .62, 0, .016);
          sound('bandpass', 990, 280, .117, 1.15); break;
        case 'weapon/4': // Taser
          for (const t of [0, .035, .088]) {
            sound('highpass', 1250, 4300, .054, .69, t);
            sound('square', 1440, 132, .071, .2, t);
          }
          break;
        case 'weapon/11': // .50 Cal Magnum
          report(219, .42, 1.16); sound('bandpass', 1270, 135, .4, .73, .092);
          sound('sine', 1760, 1704, .18, .11, .147); break;
        case 'weapon/7': // Rifle
          report(396, .26); bolt(.093, 2580);
          sound('highpass', 1700, 3600, .11, .39, .118); break;
        case 'weapon/14': // Super Shotgun, twin report and pump return
          report(185, .41);
          sound('lowpass', 5200, 190, .36, 1.85, .018);
          sound('triangle', 156, 43, .35, .66, .024);
          bolt(.307, 1230); bolt(.404, 3120); break;
        case 'weapon/13': // Each rotary barrel fires on the projectile clock.
          report(255 + round * 12, .116, .79);
          sound('sawtooth', 73 + round * 18, 136 + round * 18, .112, .18);
          bolt(.032, 2120 + round * 115); break;
        case 'weapon/10': // Plasma Rifle
          sound('sawtooth', 1440, 128, .19, .27);
          sound('sine', 850, 90, .29, .61); sound('bandpass', 3740, 440, .18, 1.14); break;
        case 'weapon/12': // Missile Launcher
          sound('sine', 214, 38, .32, .98);
          sound('lowpass', 3300, 188, .55, 1.75);
          sound('bandpass', 430, 3450, .58, 1.3, .018, .114); break;
        case 'weapon/18': // Gravity Gun
          sound('triangle', 84, 452, .29, .7);
          sound('sine', 123, 645, .26, .52, .023);
          sound('bandpass', 1250, 220, .24, 1.37); bolt(.16, 2940); break;
        case 'weapon/22': // BFG 9000
          sound('sawtooth', 178, 41, .48, .35);
          sound('sine', 410, 38, .65, .84); sound('triangle', 424, 54, .57, .51);
          sound('bandpass', 5700, 210, .48, 1.34, 0, .028); break;
        case 'weapon/24': // Metraid Hand Blaster
          sound('triangle', 1820, 246, .27, .53);
          sound('sine', 960, 151, .21, .39, .027);
          sound('sine', 1420, 188, .24, .17, .092); break;
        default: sound('triangle', 1190, 254, .13, .51);
      }
    });
  },

  // Detonation is independent of enemy damage. Walls can trigger it too.
  impact(art) {
    this.synth(sound => {
      switch (art) {
        case 'weapon/12': case 'weapon/22':
          sound('lowpass', 4700, 119, .68, 1.75);
          sound('lowpass', 1020, 65, .76, 1.49, .08);
          sound('sine', 138, 35, .57, .94);
          if (art === 'weapon/22') sound('sawtooth', 660, 47, .49, .26);
          else sound('highpass', 1100, 4800, .32, .54, .033);
          break;
        case 'weapon/10':
          sound('triangle', 540, 84, .23, .5); sound('bandpass', 2460, 225, .24, 1.3); break;
        case 'weapon/18':
          sound('bandpass', 2550, 120, .39, 1.12, 0, .113);
          sound('sine', 397, 47, .27, .73, .092); break;
        case 'weapon/4':
          sound('sawtooth', 262, 76, .16, .31);
          sound('highpass', 2700, 5200, .069, .46, .032); break;
        case 'weapon/1': sound('sine', 922, 1840, .111, .33); break;
      }
    });
  },

  hit(art) {
    // A spray or a splash can hit several enemies on the same audio frame.
    if (this.ctx && this.ctx.currentTime < this.nextHit) return;
    this.synth(sound => {
      this.nextHit = this.ctx.currentTime + .035;
      sound('sine', 223, 77, .104, .62);
      if (['weapon/0', 'weapon/3', 'weapon/5-0', 'weapon/9-0', 'weapon/15-0',
        'weapon/20-0', 'weapon/23-0', 'weapon/25-0'].includes(art)) {
        sound('bandpass', 4100, 1230, .095, 1.04);
        sound('triangle', 1070, 790, .11, .18);
      } else {
        sound('bandpass', art === 'weapon/2-0' ? 3600 : 1380, 290, .098, 1.25);
      }
    });
  },
  hurt() { this.beep(90, 0.12, 'sawtooth', 1); },
  kill() {
    if (this.ctx && this.ctx.currentTime < this.nextKill) return;
    this.beep(520, 0.06, 'triangle', 0.6);
    this.beep(780, 0.08, 'triangle', 0.4);
    if (this.ctx) this.nextKill = this.ctx.currentTime + .035;
  },
  pickup() { this.beep(660, 0.05, 'sine', 0.5); this.beep(990, 0.07, 'sine', 0.4); },
  skill() { this.beep(300, 0.05, 'square', 0.5); this.beep(600, 0.1, 'sawtooth', 0.5); },
  np() {
    this.beep(180, 0.15, 'sawtooth', 0.7);
    setTimeout(() => this.beep(360, 0.12, 'square', 0.6), 80);
    setTimeout(() => this.beep(720, 0.18, 'triangle', 0.5), 160);
  },
  ui() { this.beep(440, 0.04, 'sine', 0.35); },
  exit() { this.beep(400, 0.08, 'sine', 0.4); this.beep(600, 0.1, 'sine', 0.4); this.beep(800, 0.14, 'sine', 0.4); },
  boss() { this.beep(60, 0.25, 'sawtooth', 1); this.beep(80, 0.2, 'square', 0.6); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.beep(f, 0.15, 'triangle', 0.5), i * 100));
  },
};
