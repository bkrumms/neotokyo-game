// The 3D view: camera, lights, entity models, effects, picking and in-world labels.
// It only reads game state; all rules live in the plain scripts.
import * as THREE from 'three';
import { glowSprite, disposeTree } from './kit.js';
import { projectileVisual, moveProjectile } from './projectiles.js';
import { Humanoid, heroSpec, NPC_SPECS } from './hero.js';
import { createEnemy, createPet } from './creatures.js';
import { itemModel, itemColor } from './icons.js';
import { want, hasModel } from './models.js';

const PITCH = THREE.MathUtils.degToRad(50);
const YAW = Math.PI / 4;
const POOL = 8;
const S = () => CONFIG.PX_PER_UNIT;

function turnToward(obj, yaw, dt, rate = 16) {
  let d = yaw - obj.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  obj.rotation.y += d * Math.min(1, dt * rate);
}
const yawOf = (angle) => Math.PI / 2 - angle;

export class View {
  constructor(canvas, overlay) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.g = overlay.getContext('2d');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05060a');
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 220);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#222222', 1);
    this.sun = new THREE.DirectionalLight('#ffffff', 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 });
    this.playerLight = new THREE.PointLight('#ffffff', 0, 20, 1.5);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.playerLight);
    // a fixed pool keeps the light count (and so the compiled shaders) constant
    this.pool = Array.from({ length: POOL }, () => {
      const l = new THREE.PointLight('#ffffff', 0, 12, 1.5);
      this.scene.add(l);
      return l;
    });

    this.level = null;
    this.theme = null;
    this.visuals = new Map();
    this.enemyFrustum = new THREE.Frustum();
    this.enemyBounds = new THREE.Sphere();
    this.viewProjection = new THREE.Matrix4();
    this.hero = null;
    this.heroKey = '';
    this.pet = null;
    this.petKey = '';
    this.zoom = 1;
    this.focus = new THREE.Vector3();
    this.snap = true;
    this.time = 0;
    this.deadT = 0;
    this.debris = [];
    this.ray = new THREE.Raycaster();
    this.v = new THREE.Vector3();
    this._initEffects();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  _initEffects() {
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 700);
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparks.setColorAt(0, new THREE.Color('#fff'));
    this.sparks.frustumCulled = false;
    this.sparks.count = 0;
    this.scene.add(this.sparks);

    const ringMat = () => new THREE.MeshBasicMaterial({ color: '#8f7bff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.rings = Array.from({ length: 5 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 56), ringMat());
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      return m;
    });

    this.slash = new THREE.Mesh(new THREE.BufferGeometry(), ringMat());
    this.slash.visible = false;
    this.scene.add(this.slash);
    this.slashKey = '';

    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 4), ringMat());
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.material.color.set('#ffd878');
    this.marker.visible = false;
    this.scene.add(this.marker);

    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 36), ringMat());
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.visible = false;
    this.scene.add(this.targetRing);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.overlay.width = Math.round(w * ratio);
    this.overlay.height = Math.round(h * ratio);
    this.ratio = ratio;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setLevel(level) {
    if (this.level) {
      this.scene.remove(this.level.group);
      this.level.dispose();
    }
    this.clearEntities();
    this.level = level;
    this.theme = level.theme;
    this.scene.add(level.group);
    this.scene.background.set(this.theme.bg);
    this.scene.fog = this.theme.fog ? new THREE.Fog(this.theme.fog[0], this.theme.fog[1], this.theme.fog[2]) : null;
    this.hemi.color.set(this.theme.hemi[0]);
    this.hemi.groundColor.set(this.theme.hemi[1]);
    this.hemi.intensity = this.theme.hemiPower;
    this.sun.color.set(this.theme.sun);
    this.sun.intensity = this.theme.sunPower;
    this.playerLight.color.set(this.theme.player);
    this.snap = true;
    this.deadT = 0;
  }

  clearEntities() {
    for (const vis of this.visuals.values()) this._drop(vis);
    this.visuals.clear();
    this.debris.length = 0;
  }

  _drop(vis) {
    this.scene.remove(vis.root);
    if (vis.model) vis.model.dispose();
    else disposeTree(vis.root);
  }

  /** Get (or build) the visual that belongs to a game object. */
  _visual(key, make) {
    let vis = this.visuals.get(key);
    if (!vis) {
      vis = make();
      this.scene.add(vis.root);
      this.visuals.set(key, vis);
    }
    vis.seen = this.frame;
    return vis;
  }

  _syncHero(dt, game) {
    const player = game.showcase();
    const spec = heroSpec(player);
    const key = JSON.stringify(spec) + player.aura;
    if (key !== this.heroKey) {
      const old = this.hero;
      this.hero = new Humanoid(spec);
      if (old) {
        this.hero.root.position.copy(old.root.position);
        this.hero.root.rotation.copy(old.root.rotation);
        this.scene.remove(old.root);
        old.dispose();
      }
      if (player.aura) {
        const aura = new THREE.Group();
        for (let i = 0; i < 7; i++) {
          const s = glowSprite(i % 2 ? '#ff5ccc' : '#4ff2ff', 0.32, 0.9);
          aura.add(s);
        }
        this.hero.root.add(aura);
        this.hero.aura = aura;
      }
      this.scene.add(this.hero.root);
      this.heroKey = key;
    }
    const h = this.hero;
    if (h.aura) {
      h.aura.children.forEach((s, i) => {
        const a = this.time * 1.4 + (i / 7) * Math.PI * 2;
        s.position.set(Math.cos(a) * 0.85, 0.35 + ((i * 0.31 + this.time * 0.35) % 1) * 1.9, Math.sin(a) * 0.85);
      });
    }

    if (game.state === 'title' || game.state === 'create') {
      h.root.position.set(2.9, 0, 1.2);
      const yaw = game.state === 'create' ? 0.12 + game.turntable : -0.25;
      turnToward(h.root, yaw, dt, 8);
      h.update(dt, { pose: 'show' });
      h.setFlash(false);
      return;
    }

    h.root.position.set(player.x / S(), 0, player.y / S());
    turnToward(h.root, yawOf(player.facingAngle), dt, 18);
    this.deadT = player.dead ? this.deadT + dt : 0;
    const swinging = !player.dead && player.attack && player.swingT < player.swingDur;
    h.update(dt, {
      moving: player.moving && !player.dead,
      rate: (player.speed / 155) * 11.5,
      swing: swinging ? player.swingT / player.swingDur : null,
      swingStep: player.swingStep,
      chaining: player.attackHeld,
      aim: h.ranged && player.attackHeld,
      cast: player.castT < 0.5 ? player.castT / 0.5 : null,
      dead: player.dead ? Math.max(0.01, this.deadT) : 0,
    });
    h.setFlash(!player.dead && game.state === 'run' && player.iFrames > CONFIG.PLAYER_IFRAMES - 0.12, '#ff2a18', 0.5);

    this._swingTrail(player);
  }

  _swingTrail(player) {
    const h=this.hero;
    this.slash.visible = false;
    if (h.bladeTip || h.whipEnd) {
      if (player.attack && player.swingT < player.swingDur && !player.dead) this._weaponTrail(player);
      return;
    }
    if (player.isMeleeActive() && !h.fistPose) {
      const p = (player.swingT / player.swingDur - CONFIG.MELEE_START) / (CONFIG.MELEE_END - CONFIG.MELEE_START);
      const overhead = player.swingStep === 2;
      const arc = player.attack.arc;
      const reach = player.attack.range / S() + 0.45;
      const key2 = arc.toFixed(2) + '|' + reach.toFixed(2);
      if (key2 !== this.slashKey) {
        this.slashKey = key2;
        this.slash.material.vertexColors = false;
        this.slash.material.needsUpdate = true;
        const pts = [], idx = [], n = 20;
        for (let i = 0; i <= n; i++) {
          const a = -arc / 2 + (arc * i) / n;
          pts.push(Math.sin(a) * reach * 0.55, 0, Math.cos(a) * reach * 0.55, Math.sin(a) * reach, 0, Math.cos(a) * reach);
          if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
        }
        this.slash.geometry.dispose();
        this.slash.geometry = new THREE.BufferGeometry();
        this.slash.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        this.slash.geometry.setIndex(idx);
      }
      this.slash.visible = true;
      this.slash.scale.x = overhead ? 0.55 : 1;
      this.slash.position.set(h.root.position.x, overhead ? 1.45 : 1.05, h.root.position.z);
      const direction = player.swingStep === 1 ? -1 : 1;
      const yaw = yawOf(player.facingAngle);
      if (overhead) this.slash.rotation.set(p * 0.9 - 0.6, yaw, Math.PI / 2, 'YXZ');
      else this.slash.rotation.set(0, yaw + direction * (p - 0.5), -0.16 * direction, 'YXZ');
      this.slash.material.color.set(h.spec.weaponGlow);
      this.slash.material.opacity = Math.sin(p * Math.PI) * 0.55;
    }
  }

  // Sample the outer blade in world space. A horizontal decal can't follow
  // a rising stroke, a tilted wrist or the overhead strike.
  _weaponTrail(player) {
    const h=this.hero, mesh=this.slash, count=20;
    const t=player.swingT/player.swingDur;
    if (t<CONFIG.MELEE_START-.06 || t>=CONFIG.MELEE_END) return;
    if (this.slashKey!=='sword') {
      this.slashKey='sword';
      mesh.geometry.dispose();
      mesh.geometry=new THREE.BufferGeometry();
      const indices=[];
      for (let i=0; i<count-1; i++) {
        const j=i*2;
        indices.push(j,j+1,j+3,j,j+3,j+2);
      }
      mesh.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6*count),3));
      mesh.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(8*count),4));
      mesh.material.vertexColors=true;
      mesh.material.needsUpdate=true;
      mesh.geometry.setIndex(indices);
      mesh.position.set(0,0,0);
      mesh.scale.setScalar(1);
      mesh.rotation.set(0,0,0);
      this.trailPoint=new THREE.Vector3();
      this.trailTimes=new Float32Array(count);
    }
    const times=this.trailTimes, pos=mesh.geometry.attributes.position;
    if (this.trailAttack!==player.attack) {
      this.trailAttack=player.attack;
      times.fill(-1);
    }
    times.copyWithin(1,0);
    times[0]=t;
    pos.array.copyWithin(6,0);
    const anchor=h.whipEnd||h.held;
    anchor.updateWorldMatrix(true,false);
    for (let i=0; i<2; i++) {
      const v=this.trailPoint;
      if(h.whipEnd)v.set(0,i ? .34 : -.02,i ? -.21 : 0);
      else v.set(0,h.bladeTip*(i ? .99 : .55),0);
      v.applyMatrix4(anchor.matrixWorld);
      pos.setXYZ(i,v.x,v.y,v.z);
    }
    const color=mesh.geometry.attributes.color;
    let samples=0;
    while (samples<count && times[samples]>=t-.14) {
      const fade=1-(t-times[samples])/.14;
      color.setXYZW(samples*2,1,1,1,.07*fade);
      color.setXYZW(samples*2+1,1,1,1,fade);
      samples++;
    }
    color.needsUpdate=true;
    mesh.geometry.setDrawRange(0,6*(samples-1));
    pos.needsUpdate=true;
    mesh.geometry.computeBoundingSphere();
    const phase=(t-CONFIG.MELEE_START)/(CONFIG.MELEE_END-CONFIG.MELEE_START);
    mesh.material.color.set(h.spec.weaponGlow);
    mesh.material.opacity=.75*Math.sin(Math.max(0,phase)*Math.PI);
    mesh.visible=player.isMeleeActive();
  }

  _syncPet(dt, game) {
    const pet = game.pet;
    const player = game.showcase();
    const showcase = game.state === 'title' || game.state === 'create';
    const type = showcase ? player.appearance.pet : pet && pet.type;
    if (!type) return;
    if (type !== this.petKey) {
      if (this.pet) {
        this.scene.remove(this.pet.root);
        this.pet.dispose();
      }
      this.pet = createPet(type);
      this.scene.add(this.pet.root);
      this.petKey = type;
    }
    const m = this.pet;
    if (showcase) {
      const create = game.state === 'create';
      m.root.position.set(create ? 4.25 : 0.9, 0, 1.8);
      m.root.rotation.y = create ? -0.35 : 0.3;
      m.update(dt, {});
      return;
    }
    m.root.position.set(pet.x / S(), 0, pet.y / S());
    turnToward(m.root, yawOf(pet.facingAngle), dt, 12);
    m.update(dt, { moving: pet.moving, swing: pet.swingT < 0.35 ? pet.swingT / 0.35 : null });
    m.setOpacity(pet.fleeing ? 0.5 : 1);
  }

  _syncEnemies(dt, game) {
    const player = game.player;
    for (const e of game.enemies) {
      const vis = this._visual(e, () => {
        const model = createEnemy(e.typeId);
        const root = model.root;
        root.position.set(e.x / S(), 0, e.y / S());
        return { type: 'enemy', root, model, lx: e.x, ly: e.y, attacks: e.attackedAt || 0, swingAt: -9, moveT: 0, ref: e };
      });
      const moved = Math.hypot(e.x - vis.lx, e.y - vis.ly);
      vis.moveT = moved > 0.15 ? 0.12 : vis.moveT - dt;
      if ((e.attackedAt || 0) !== vis.attacks) {
        vis.attacks = e.attackedAt;
        vis.swingAt = this.time;
      }
      const dist = Math.hypot(player.x - e.x, player.y - e.y);
      let face = null;
      if (dist < Math.min(e.aggro, 340)) face = Math.atan2(player.y - e.y, player.x - e.x);
      else if (moved > 0.15) face = Math.atan2(e.y - vis.ly, e.x - vis.lx);
      if (face != null) turnToward(vis.root, yawOf(face), dt, 9);
      vis.lx = e.x;
      vis.ly = e.y;
      vis.root.position.set(e.x / S(), 0, e.y / S());
      const swing = (this.time - vis.swingAt) / 0.42;
      vis.model.update(dt, { moving: vis.moveT > 0, rate: 9, swing: swing < 1 ? swing : null, aim: dist < e.aggro && e.canShoot });
      vis.model.setFlash(e.flash > 0);
      const base = e.typeId === 'pixel_wraith' ? 0.92 : 1;
      vis.model.setOpacity(e.phased ? 0.3 : base);
    }
  }

  // Skinned parts disable individual frustum checks because their rest bounds
  // miss moving limbs. Cull the whole rig, leaving room for blades and shadows.
  _cullEnemies() {
    this.camera.updateMatrixWorld();
    this.viewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.enemyFrustum.setFromProjectionMatrix(this.viewProjection);
    for (const vis of this.visuals.values()) {
      if (vis.type !== 'enemy') continue;
      const height = vis.model.height;
      this.enemyBounds.center.copy(vis.root.position);
      this.enemyBounds.center.y += height * .5;
      this.enemyBounds.radius = Math.max(2.4, height + 1.8);
      vis.root.visible = this.enemyFrustum.intersectsSphere(this.enemyBounds);
    }
  }

  _syncNpcs(dt, game) {
    if (game.state !== 'town') return;
    for (const n of Town.npcs) {
      const vis = this._visual(n, () => {
        const model = new Humanoid(NPC_SPECS[n.id]);
        model.root.position.set(n.x / S(), 0, n.y / S());
        model.root.rotation.y = n.id === 'angie' ? 0.25 : 0.65;
        return { type: 'npc', root: model.root, model };
      });
      const p = game.player;
      const near = Math.hypot(p.x - n.x, p.y - n.y) < 120;
      const yaw = near ? yawOf(Math.atan2(p.y - n.y, p.x - n.x)) : n.id === 'angie' ? 0.25 : 0.65;
      turnToward(vis.root, yaw, dt, 4);
      vis.model.update(dt, { pose: NPC_SPECS[n.id].weapon && !near ? 'shoulder' : null });
    }
  }

  _syncProjectiles(game) {
    for (const p of game.projectiles) {
      if (p.delay > 0) continue;
      const vis = this._visual(p, () => projectileVisual(p, this.hero, S()));
      moveProjectile(vis, p, S());
    }
  }

  _syncPickups(game) {
    for (const u of game.pickups) {
      const vis = this._visual(u, () => {
        const root = new THREE.Group();
        const desc = u.kind === 'item' ? u.item : u.kind === 'scroll' ? 'scroll' : 'heal';
        const weapon = desc?.identified && desc.slot === 'weapon' ? desc.art : null;
        const waiting = weapon && !want(weapon) ? weapon : null;
        const model = itemModel(desc);
        const spin = new THREE.Group();
        spin.add(model);
        root.add(spin);
        const color = u.kind === 'item' ? itemColor(u.item) : u.kind === 'scroll' ? '#6ac8ff' : '#4dff8a';
        const halo = glowSprite(color, 1.7, 0.36);
        halo.position.y = 0.12;
        root.add(halo);
        const rare = u.kind === 'item' && ['Overclocked', 'Legendary'].includes(u.item.prefix);
        if (rare) {
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.22, 4.5, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
          beam.position.y = 2.25;
          root.add(beam);
        }
        return { type: 'loot', root, spin, waiting };
      });
      if (vis.waiting && hasModel(vis.waiting)) {
        // Replace the cutout without interrupting the drop's bob or rarity effects.
        const fallback = vis.spin.children[0];
        vis.spin.remove(fallback);
        disposeTree(fallback);
        vis.spin.add(itemModel(u.item));
        vis.waiting = null;
      }
      vis.root.position.set(u.x / S(), 0, u.y / S());
      vis.spin.rotation.y = this.time * 1.2 + u.bob;
      vis.spin.position.y = 0.16 + Math.sin(this.time * 3 + u.bob) * 0.08;
    }
  }

  _sweep(game) {
    for (const [key, vis] of this.visuals) {
      if (vis.seen === this.frame) continue;
      if (vis.type === 'enemy' && key.dead && game.state === 'run') this.shatter(key);
      this._drop(vis);
      this.visuals.delete(key);
    }
  }

  /** Monsters are corrupted data: they burst into voxels. */
  shatter(e) {
    const n = e.isBoss ? 90 : e.isElite ? 40 : 22;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * (e.isBoss ? 6 : 3.2);
      this.debris.push({
        x: e.x / S(), y: 0.3 + Math.random() * (e.isBoss ? 3.5 : 1.4), z: e.y / S(),
        vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 4, vz: Math.sin(a) * sp,
        size: 0.09 + Math.random() * (e.isBoss ? 0.3 : 0.16), life: 0.7 + Math.random() * 0.9,
        color: i % 4 === 0 ? e.eye : e.color, spin: Math.random() * 8,
      });
    }
  }

  _updateEffects(dt, game) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    let n = 0;
    const put = (x, y, z, size, color, spin) => {
      if (n >= 700) return;
      q.setFromEuler(eu.set(spin, spin * 0.7, 0));
      this.sparks.setMatrixAt(n, m.compose(p.set(x, y, z), q, s.setScalar(size)));
      this.sparks.setColorAt(n, c.set(color));
      n++;
    };
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.debris.splice(i, 1);
        continue;
      }
      d.vy -= 12 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y < d.size / 2) {
        d.y = d.size / 2;
        d.vy *= -0.4;
        d.vx *= 0.7;
        d.vz *= 0.7;
      }
      d.spin += dt * 4;
      put(d.x, d.y, d.z, d.size * Math.min(1, d.life * 2), d.color, d.spin);
    }
    if (game.state === 'run' || game.state === 'town' || game.state === 'death') {
      for (const f of FX.particles) put(f.x / S(), f.h, f.y / S(), f.size * Math.min(1, f.life * 3), f.color, f.life * 9);
    }
    this.sparks.count = n;
    this.sparks.instanceMatrix.needsUpdate = true;
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;

    this.rings.forEach((ring, i) => {
      const nova = FX.novas[i];
      ring.visible = !!nova;
      if (!nova) return;
      const k = nova.age / nova.life;
      ring.position.set(nova.x / S(), 0.35 + k * 0.3, nova.y / S());
      const size = nova.inward ? 1 - k * k : 1 - (1 - k) * (1 - k);
      ring.scale.setScalar(Math.max(0.1, (nova.radius / S()) * size));
      ring.material.color.set(nova.color);
      ring.material.opacity = (1 - k) * 0.6;
    });

    const goal = game.state === 'run' || game.state === 'town' ? game.moveMarker : null;
    this.marker.visible = !!goal;
    if (goal) {
      this.marker.position.set(goal.x / S(), 0.06, goal.y / S());
      this.marker.rotation.z = this.time * 3;
      this.marker.scale.setScalar(1 + Math.sin(this.time * 8) * 0.12);
      this.marker.material.opacity = 0.9;
    }

    const target = game.state === 'run' && game.target && !game.target.dead ? game.target : null;
    this.targetRing.visible = !!target;
    if (target) {
      this.targetRing.position.set(target.x / S(), 0.07, target.y / S());
      this.targetRing.scale.setScalar(target.radius / S() + 0.35);
      this.targetRing.material.color.set('#ff4a34');
      this.targetRing.material.opacity = 0.85;
    }
  }

  _updateCamera(dt, game) {
    const cam = this.camera;
    if (game.state === 'title' || game.state === 'create') {
      const create = game.state === 'create';
      const pos = create ? [2.35, 2.5, 8.6] : [0.2, 3.3, 11.6];
      const look = create ? [2.35, 1.3, 1.2] : [0.5, 2.25, -2];
      // keep the whole scene in frame on narrow windows
      const pull = Math.max(1, 1.6 / cam.aspect);
      this.v.set(look[0] + (pos[0] - look[0]) * pull, look[1] + (pos[1] - look[1]) * pull, look[2] + (pos[2] - look[2]) * pull);
      if (this.snap) cam.position.copy(this.v);
      else cam.position.lerp(this.v, Math.min(1, dt * 4));
      if (!create) cam.position.x += Math.sin(this.time * 0.25) * 0.006;
      cam.lookAt(look[0], look[1], look[2]);
      this.focus.set(1.5, 0, 0);
      this.snap = false;
      return;
    }
    const p = game.player;
    const pub = game.state === 'town';
    // Frame the bar and the eastbound lane above the action bar.
    const tx = p.x / S() + (pub ? .45 : .55), tz = p.y / S() + (pub ? -1.35 : .55);
    const height = pub ? 1.12 : .8;
    if (this.snap) this.focus.set(tx, height, tz);
    else {
      const k = 1 - Math.pow(0.0015, dt);
      this.focus.x += (tx - this.focus.x) * k;
      this.focus.z += (tz - this.focus.z) * k;
      this.focus.y = height;
    }
    this.snap = false;
    const dist = (pub ? 30 : 19.8) * this.zoom * Math.max(1, 1.35 / cam.aspect);
    // Keep the playable deck clear of fog when zooming out or in portrait.
    if (this.scene.fog && this.theme.rift) {
      this.scene.fog.near = dist + 3;
      this.scene.fog.far = dist + 20;
    }
    const flat = Math.cos(PITCH) * dist;
    cam.position.set(this.focus.x + Math.sin(YAW) * flat, this.focus.y + Math.sin(PITCH) * dist, this.focus.z + Math.cos(YAW) * flat);
    cam.lookAt(this.focus);
    if (FX.shake > 0) {
      cam.position.x += (Math.random() - 0.5) * FX.shake * 0.03;
      cam.position.y += (Math.random() - 0.5) * FX.shake * 0.03;
    }
  }

  _updateLights(dt, game) {
    const f = this.focus;
    this.sun.position.set(f.x - 5, 18, f.z + 9);
    this.sun.target.position.set(f.x, 0, f.z);
    const showcase = game.state === 'title' || game.state === 'create';
    const px = showcase ? 3 : game.player.x / S();
    const pz = showcase ? 3 : game.player.y / S();
    this.playerLight.position.set(px + 0.9, 3.7, pz + 0.9);
    this.playerLight.intensity = this.theme.playerPower;
    this.playerLight.distance = this.theme.playerRange;

    const near = this.level.lights
      .map((l) => ({ l, d: Math.hypot(l.pos.x - f.x, l.pos.z - f.z) }))
      .sort((a, b) => a.d - b.d);
    // fade by rank cut-off so lights never pop in
    const cut = near[POOL] ? near[POOL].d : 99;
    this.pool.forEach((light, i) => {
      const n = near[i];
      if (!n) {
        light.intensity = 0;
        return;
      }
      const fade = THREE.MathUtils.clamp((cut - n.d) / 3, 0, 1);
      const flicker = 1 + Math.sin(this.time * 9 + n.l.phase) * 0.06 + Math.sin(this.time * 21 + n.l.phase) * 0.04;
      light.position.copy(n.l.pos);
      light.color.copy(n.l.color);
      light.distance = this.theme.torchRange;
      light.intensity = this.theme.torchPower * n.l.power * fade * flicker;
    });
  }

  update(dt, game) {
    if (!this.level) return;
    this.time += dt;
    this.frame = (this.frame || 0) + 1;
    this.level.update(dt);
    this._syncHero(dt, game);
    this._syncPet(dt, game);
    if (game.state === 'run' || game.state === 'death') {
      this._syncEnemies(dt, game);
      this._syncProjectiles(game);
      this._syncPickups(game);
    }
    this._syncNpcs(dt, game);
    this._sweep(game);
    if (this.level.seal) this.level.seal.visible = game.bossAlive();
    this._updateEffects(dt, game);
    this._updateCamera(dt, game);
    if (this.theme.rift) this._cullEnemies();
    this._updateLights(dt, game);
    this.renderer.render(this.scene, this.camera);
    this._drawOverlay(game);
  }

  // ── Screen ↔ world ────────────────────────────────────────────────────────

  /** Logic position (px) + height (world units) → CSS pixel coordinates. */
  project(x, y, h = 0) {
    this.v.set(x / S(), h, y / S()).project(this.camera);
    return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (-this.v.y * 0.5 + 0.5) * this.h, front: this.v.z < 1 };
  }

  ground(mx, my) {
    this.ray.setFromCamera({ x: (mx / this.w) * 2 - 1, y: -(my / this.h) * 2 + 1 }, this.camera);
    const hit = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return hit ? { x: hit.x * S(), y: hit.z * S() } : null;
  }

  _over(mx, my, x, y, h, radius) {
    const foot = this.project(x, y, 0), head = this.project(x, y, h);
    const tall = Math.max(18, foot.y - head.y);
    const half = Math.max(22, tall * 0.34, (radius || 0) * (this.h / 430));
    if (Math.abs(mx - foot.x) > half || my < head.y - 8 || my > foot.y + 16) return null;
    return foot.y;
  }

  /** What is under the cursor? Enemies first, then loot, people and fixtures. */
  pick(game, mx, my) {
    if (!this.level || (game.state !== 'town' && game.state !== 'run')) return null;
    let best = null, depth = -1e9;
    const consider = (hit, value) => {
      if (value != null && value > depth) { depth = value; best = hit; }
    };
    if (game.state === 'run') {
      for (const e of game.enemies) {
        const vis = this.visuals.get(e);
        if (!e.dead && vis) consider({ type: 'enemy', ref: e }, this._over(mx, my, e.x, e.y, vis.model.height, e.radius));
      }
      if (best) return best;
      for (const u of game.pickups) {
        const s = this.project(u.x, u.y, 0.45);
        const d = Math.hypot(s.x - mx, s.y - my);
        if (d < 34) consider({ type: 'pickup', ref: u, x: u.x, y: u.y }, -d);
      }
      if (best) return best;
      const g = this.ground(mx, my);
      const fl = game.floor;
      if (g && Math.hypot(g.x - fl.stairs.x, g.y - fl.stairs.y) < 38) return { type: 'stairs', x: fl.stairs.x, y: fl.stairs.y };
      if (fl.shrine && this._over(mx, my, fl.shrine.x, fl.shrine.y, 2.2, 20) != null) return { type: 'shrine', x: fl.shrine.x, y: fl.shrine.y };
      return null;
    }
    for (const tag of this._townTags()) {
      if (!game.ui?.mapOpen && tag.visible && Math.abs(mx - tag.x) <= tag.w / 2 && Math.abs(my - tag.y) <= tag.h / 2) return tag.hit;
      const { x, y, type } = tag.hit;
      if (type === 'npc') consider(tag.hit, this._over(mx, my, x, y, 2.7, 18));
      else if (type === 'chest') consider(tag.hit, this._over(mx, my, x, y, 1.4, 24));
      else {
        // Both the upright ring and the walkable pad lead to the same destination.
        consider(tag.hit, this._over(mx, my, Town.gate.x, Town.gate.y, 4.5, 42));
        consider(tag.hit, this._over(mx, my, x, y, 1.1, 40));
      }
    }
    return best;
  }

  // Use a single projection and footprint for drawing and clicking each sign.
  _townTags() {
    const ui = Math.max(.82, Math.min(1.38, this.h / 760));
    const tags = [];
    const tag = (type, target, name, title, height, width, anchor = target) => {
      const s = this.project(anchor.x, anchor.y, height);
      const w = width * ui, h = (title ? 35 : 24) * ui;
      if (s.front && s.x > -w && s.x < this.w + w && s.y > 0 && s.y < this.h + h) {
        const visible = s.x > w/2 && s.x < this.w-w/2 && s.y > h && s.y < this.h;
        tags.push({ name, title, x: Math.round(s.x), y: Math.round(s.y - h / 2), ui, w, h, visible,
          hit: { type, x: target.x, y: target.y, ref: type === 'npc' ? target : undefined } });
      }
    };
    for (const n of Town.npcs) tag('npc', n, n.name, n.title, n.id === 'armor' ? 3.1 : 2.86, n.id === 'arms' ? 88 : 76);
    tag('portal', Town.portal, 'Rift Door', '', 5.55, 89, Town.gate);
    tag('chest', Town.chest, 'Stash', '', 1.6, 62);
    return tags;
  }

  _townLabel({ name, title, x, y, w, h, ui, hit }, hover) {
    const g = this.g;
    const over = hover && hover.type === hit.type && hover.ref === hit.ref;
    const ink = hit.type === 'portal' ? '#7df9ff' : '#ffd587';
    g.save();
    g.translate(x, y);
    g.beginPath();
    const a = w / 2, b = h / 2, c = 5 * ui;
    g.moveTo(-a + c, -b);
    for (const [u,v] of [[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]) g.lineTo(u,v);
    g.closePath();
    g.fillStyle = over ? '#393355' : 'rgba(16,13,32,.89)';
    g.fill();
    g.strokeStyle = over ? '#fff8da' : ink + 'b0';
    g.lineWidth = ui;
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold ' + 14*ui + 'px Georgia,serif';
    g.fillStyle = over ? '#ffffff' : ink;
    g.fillText(name, 0, title ? -6*ui : ui);
    if (title) {
      g.font = '600 ' + 11*ui + 'px "Segoe UI",sans-serif';
      g.fillStyle = '#dfd6ee';
      g.fillText(title, 0, 8*ui);
    }
    g.translate(0, b);
    g.rotate(Math.PI / 4);
    g.fillStyle = ink;
    g.fillRect(-2*ui,-2*ui,4*ui,4*ui);
    g.restore();
  }

  _label(text, x, y, color, size = 14, plate = true) {
    const g = this.g;
    g.font = `bold ${size}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (plate) {
      const w = g.measureText(text).width + 16;
      g.fillStyle = 'rgba(14,9,6,0.78)';
      g.fillRect(x - w / 2, y - size * 0.8, w, size * 1.6);
      g.strokeStyle = 'rgba(201,150,78,0.75)';
      g.lineWidth = 1;
      g.strokeRect(x - w / 2 + 0.5, y - size * 0.8 + 0.5, w - 1, size * 1.6 - 1);
    }
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0,0,0,0.9)';
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }

  _drawOverlay(game) {
    const g = this.g;
    g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    if (game.state !== 'run' && game.state !== 'town' && game.state !== 'death') return;
    const ui = Math.max(0.8, Math.min(1.5, this.h / 760));
    const hover = game.hover;

    if (game.state === 'town') {
      if (!game.ui?.mapOpen) {
        for (const tag of this._townTags()) if (tag.visible) this._townLabel(tag, hover);
      }
    } else {
      for (const e of game.enemies) {
        const vis = this.visuals.get(e);
        if (!vis || e.isBoss || (e.hp >= e.maxHp && !(hover && hover.ref === e))) continue;
        const s = this.project(e.x, e.y, vis.model.height + 0.18);
        const w = (e.isElite ? 62 : 44) * ui;
        g.fillStyle = 'rgba(0,0,0,0.75)';
        g.fillRect(s.x - w / 2 - 1, s.y - 1, w + 2, 7 * ui);
        g.fillStyle = '#c8222a';
        g.fillRect(s.x - w / 2, s.y, w * (e.hp / e.maxHp), 5 * ui);
      }
      const p = game.player;
      const labels = [];
      for (const u of game.pickups) {
        const over = hover && hover.ref === u;
        if (!over && (u.kind !== 'item' || Math.hypot(u.x - p.x, u.y - p.y) > 150)) continue;
        const s = this.project(u.x, u.y, 1.2);
        const name = u.kind === 'item' ? u.item.name : u.kind === 'scroll' ? 'Town Scroll' : 'Repair Orb';
        labels.push({ name, x: s.x, y: s.y, color: u.kind === 'item' ? itemColor(u.item) : '#a8e8ff' });
      }
      labels.sort((a, b) => b.y - a.y);
      const gap = 22 * ui;
      labels.forEach((l, i) => {
        for (let again = true; again; ) {
          again = false;
          for (const o of labels.slice(0, i)) {
            if (Math.abs(o.x - l.x) < 150 * ui && Math.abs(o.y - l.y) < gap) { l.y = o.y - gap; again = true; }
          }
        }
        this._label(l.name, l.x, l.y, l.color, 12.5 * ui, true);
      });
      if (hover && hover.type === 'stairs') {
        const s = this.project(hover.x, hover.y, 1.7);
        this._label(game.bossAlive() ? 'Sealed: defeat the Gatekeeper' : 'Stairs to Level ' + (game.run.depth + 1), s.x, s.y, '#ffd87a', 14 * ui);
      }
      if (game.floor && game.floor.shrine) {
        const sh = game.floor.shrine;
        if ((hover && hover.type === 'shrine') || Math.hypot(sh.x - p.x, sh.y - p.y) < 90) {
          const s = this.project(sh.x, sh.y, 2.9);
          this._label('Town Shrine (' + CONFIG.RECALL_COST + ' B)', s.x, s.y, '#9fd0ff', 13 * ui);
        }
      }
    }

    for (const f of FX.floats) {
      const s = this.project(f.x, f.y, 2.1);
      g.globalAlpha = Math.min(1, f.life * 2.5);
      const number = /^[-+]?\d+$/.test(f.text);
      this._label(f.text, s.x, s.y - f.age * 46 - f.stack * 17 * ui, f.color, (number ? 19 : 14) * ui, false);
    }
    g.globalAlpha = 1;

    if (FX.flash > 0) {
      g.fillStyle = FX.flashColor;
      g.globalAlpha = Math.min(0.6, FX.flash * 5);
      g.fillRect(0, 0, this.w, this.h);
      g.globalAlpha = 1;
    }
  }
}
