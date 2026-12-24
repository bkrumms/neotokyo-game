// The 3D view: camera, lights, entity models, effects, picking and in-world labels.
// It only reads game state; all rules live in the plain scripts.
import * as THREE from 'three';
import { glowSprite, disposeTree } from './kit.js';
import { projectileVisual, moveProjectile } from './projectiles.js';
import { Humanoid, heroSpec, NPC_SPECS, characterModels } from './hero.js';
import { visitorSpec } from './pubGuests.js';
import { createEnemy, createPet } from './creatures.js';
import { SPECIALISTS } from './uaec.js';
import { threat } from './threat.js';
import { itemModel, itemColor, itemBackground } from './icons.js';
import { want, hasModel, loadModels } from './models.js';

const PITCH = THREE.MathUtils.degToRad(50);
const YAW = Math.PI / 4;
const POOL = 8;
const S = () => CONFIG.PX_PER_UNIT;
const labelFont = size => `bold ${size}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;

function turnToward(obj, yaw, dt, rate = 16) {
  let d = yaw - obj.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const limit=dt*rate;
  obj.rotation.y += THREE.MathUtils.clamp(d * (1-Math.exp(-limit)), -limit, limit);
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
    this.pickupLabels = [];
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
    if (this.theme.rift) loadModels(characterModels(Object.values(SPECIALISTS)),false);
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
        // Changing a weapon or finishing a streamed model must not reset a step.
        this.hero.phase = old.phase;
        this.hero.blend = old.blend;
        Object.assign(this.hero.walk, old.walk, {weight:this.hero.walk.weight});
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

    const dx = player.x / S() - h.root.position.x, dz = player.y / S() - h.root.position.z;
    const distance = Math.hypot(dx, dz);
    const moving = player.moving && !player.dead && distance > .00001 && distance < 1.5;
    h.root.position.set(player.x / S(), 0, player.y / S());
    turnToward(h.root, yawOf(player.facingAngle), dt, player.attackHeld ? 29 : 16);
    this.deadT = player.dead ? this.deadT + dt : 0;
    const swinging = !player.dead && player.attack && player.swingT < player.swingDur;
    h.update(dt, {
      moving, distance, sprinting: player.sprinting,
      forward: moving ? (dx*Math.sin(h.root.rotation.y)+dz*Math.cos(h.root.rotation.y))/distance : 1,
      lateral: moving ? (dx*Math.cos(h.root.rotation.y)-dz*Math.sin(h.root.rotation.y))/distance : 0,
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

  // Trace the actual weapon in world space, including the length change
  // when the Charge Blade deploys during its overhead strike.
  _swingTrail(player) {
    const h=this.hero, mesh=this.slash, count=20;
    mesh.visible=false;
    if ((!h.trailTip && !h.whipEnd) || player.attack?.kind!=='melee' || player.dead) return;
    const t=player.swingT/player.swingDur;
    if (t<CONFIG.MELEE_START-.06 || t>=CONFIG.MELEE_END) return;
    if (!this.trailPoint) {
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
    const tip=h.extendedTip ? THREE.MathUtils.lerp(h.trailTip,h.extendedTip,h.form) : h.trailTip;
    for (let i=0; i<2; i++) {
      const v=this.trailPoint;
      if(h.whipEnd)v.set(0,i ? .34 : -.02,i ? -.21 : 0);
      else v.set(0,tip*(i ? .99 : .55),0);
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
    mesh.material.color.set(player.attack.empowered ? '#ffdb82' : h.spec.weaponGlow);
    mesh.material.opacity=(player.attack.empowered ? 1 : .75)*Math.sin(Math.max(0,phase)*Math.PI);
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
      m.root.position.set(create ? 4.25 : 1.45, 0, 1.8);
      this.level.petShade.position.x = m.root.position.x;
      m.root.rotation.y = create ? -0.35 : type==='hound' ? .26 : 0.3;
      m.setOpacity(1);
      m.update(dt, {});
      return;
    }
    const distance=Math.hypot(pet.x/S()-m.root.position.x,pet.y/S()-m.root.position.z);
    m.root.position.set(pet.x / S(), 0, pet.y / S());
    turnToward(m.root, yawOf(pet.facingAngle), dt, 12);
    m.update(dt, { moving: pet.moving && distance>0 && distance<1.5, distance,
      fighting:pet.fighting, fleeing:pet.fleeing, swing: pet.swingT < 0.35 ? pet.swingT / 0.35 : null });
    m.setOpacity(pet.fleeing ? 0.5 : 1);
  }

  _syncEnemies(dt, game) {
    if (game.ui?.blocking()) dt=0;
    for (const e of game.enemies) {
      const spec=SPECIALISTS[e.typeId];
      const waiting=spec && (!hasModel(spec.body) || !hasModel(spec.weaponArt));
      const old=this.visuals.get(e);
      if (old?.waiting && !waiting) {
        this._drop(old);
        this.visuals.delete(e);
      }
      const vis = this._visual(e, () => {
        const model = createEnemy(e.typeId,waiting);
        const root = model.root;
        if(e.questId)root.scale.multiplyScalar(1.38);
        root.position.set(e.x / S(), 0, e.y / S());
        root.rotation.y=yawOf(e.facingAngle);
        return { type: 'enemy', root, model, waiting, lx: e.x, ly: e.y, attacks: e.attackedAt || 0, elapsed: 2, ref: e };
      });
      const dx=e.x-vis.lx, dz=e.y-vis.ly;
      const moved=Math.hypot(dx,dz);
      const moving=moved>.001 && moved<S()*1.5 && !e.pouncing;
      vis.elapsed+=dt;
      if ((e.attackedAt || 0) !== vis.attacks) {
        vis.attacks = e.attackedAt;
        vis.elapsed=0;
      }
      turnToward(vis.root,yawOf(e.aimLock??e.facingAngle),dt,e.windup?22:14);
      const yaw=vis.root.rotation.y;
      vis.lx = e.x;
      vis.ly = e.y;
      vis.root.position.set(e.x / S(), 0, e.y / S());
      // Advance armed strikes through preparation while the hit is still
      // avoidable. The locked damage event is the middle of the cut.
      const armed=vis.model instanceof Humanoid && e.attackKind==='strike';
      let swing=vis.elapsed/.42;
      if (armed) swing=e.windup ? .29*e.windup+.17*e.windup**4 : .46+vis.elapsed*1.5;
      vis.model.update(dt, { moving, distance:moving?moved/S():0,
        forward:moving?(dx*Math.sin(yaw)+dz*Math.cos(yaw))/moved:1,
        lateral:moving?(dx*Math.cos(yaw)-dz*Math.sin(yaw))/moved:0,
        swing:swing<1?swing:null, windup:e.windup, braced:e.braced, pouncing:e.pouncing,
        volley:e.attackKind==='volley', folded:e.lanes?.[0]===0,
        aim:e.canShoot && !!(e.windup || e.recovery || e.memory>0) });
      vis.model.setFlash(e.flash > 0);
      threat(vis,e,game.floor);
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
      // An offscreen marksman's beam can still reach the player.
      vis.root.visible = !!vis.model.sight?.visible || this.enemyFrustum.intersectsSphere(this.enemyBounds);
    }
  }

  _syncNpcs(dt, game) {
    const trader = game.state === 'run' && game.floor.merchant;
    if (game.state !== 'town' && !trader) return;
    const linked = game.ui?.left === 'enchant';
    const keyboardYaw = Math.PI / 2 + 2.6; // West wall, angled toward the keyboard.
    this.level.terminal?.update(this.level.t, linked ? game.ui.enchantItem : null, linked ? game.ui.enchantResult : null);
    for (const n of trader ? [trader] : Town.npcs) {
      if(n.guestIndex != null){
        if(n.look?.index!==n.guestIndex){
          const look=n.look={index:n.guestIndex,spec:visitorSpec(n.guestIndex,!!trader)};
          loadModels(characterModels([look.spec]),false).then(()=>{look.ready=true});
        }
        if(!n.look.ready)continue;
      }
      const vis = this._visual(n, () => {
        const model = new Humanoid(n.look?.spec || NPC_SPECS[n.id]);
        model.root.position.set(n.x / S(), 0, n.y / S());
        model.root.rotation.y = n.terminal ? keyboardYaw : n.id === 'angie' ? 0.25 : 0.65;
        if (trader) {
          const beacon = new THREE.Mesh(new THREE.RingGeometry(.56,.6,32),
            new THREE.MeshBasicMaterial({color:'#ffcf68',transparent:true,opacity:.85}));
          beacon.rotation.x = -Math.PI/2;
          beacon.position.y = .044;
          model.root.add(beacon);
        }
        return { type: 'npc', root: model.root, model };
      });
      const p = game.player;
      const near = Math.hypot(p.x - n.x, p.y - n.y) < 120;
      if (trader) {
        const dx = n.x / S() - vis.root.position.x;
        vis.root.position.x = n.x / S();
        const face = near ? Math.atan2(p.y-n.y,p.x-n.x) : n.goal>n.x ? 0 : Math.PI;
        turnToward(vis.root,yawOf(face),dt,7);
        vis.model.update(dt,{moving:Math.abs(dx)>.00001,distance:Math.abs(dx)});
        continue;
      }
      const working = n.terminal && (!near || linked);
      const yaw = working ? keyboardYaw : near ? yawOf(Math.atan2(p.y - n.y, p.x - n.x)) : n.id === 'angie' ? 0.25 : 0.65;
      turnToward(vis.root, yaw, dt, 4);
      const pose = working ? 'keyboard' : NPC_SPECS[n.id]?.weapon && !near ? 'shoulder' : null;
      vis.model.update(dt, { pose });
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
        const desc = u.kind === 'item' ? u.item : u.kind === 'quest' ? 'quest' : u.kind === 'scroll' ? 'scroll' : 'heal';
        const weapon = desc?.identified && desc.slot === 'weapon' ? desc.art : null;
        const waiting = weapon && !want(weapon) ? weapon : null;
        const model = itemModel(desc);
        const spin = new THREE.Group();
        spin.add(model);
        root.add(spin);
        const color = u.questId ? '#ffce57' : u.kind === 'item' ? itemColor(u.item) : u.kind === 'scroll' ? '#6ac8ff' : '#4dff8a';
        const halo = glowSprite(color, 1.7, 0.36);
        halo.position.y = 0.12;
        root.add(halo);
        const rare = u.kind === 'item' && ['Epic', 'Legendary'].includes(Rarity.of(u.item));
        if (rare || u.questId) {
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.22, 4.5, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
          beam.position.y = 2.25;
          root.add(beam);
        }
        const labelBackground = u.kind === 'item' ? itemBackground(u.item) : undefined;
        return { type: 'loot', root, spin, waiting, labelBackground };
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
      // Keep the models to the right of the menu or above it in portrait.
      const portrait = cam.aspect < 1;
      const x = portrait ? (create ? 3.02 : 2.33)
        : create ? 2.35 : 2.9 - 1.3 * cam.aspect;
      const y = portrait ? (create ? -.24 : 1.26) : (create ? 1.3 : 2.06);
      const z = portrait ? (create ? 15 : 13.7)
        : (create ? 8.6 : 10.3) + Math.max(0, 1.45 - cam.aspect) * 5;
      const eye = portrait ? (create ? .64 : .52) : (create ? 1.31 : 1.41);
      const pan = create ? -.62 : portrait ? .92 : .35;
      const k = this.snap || portrait !== this.titlePortrait ? 1 : 1 - Math.pow(.0015, dt);
      cam.position.lerp(this.v.set(x - pan, eye, z), k);
      this.titleAim ??= new THREE.Vector3();
      this.titleAim.lerp(this.v.set(x, y, 1.2), k);
      cam.lookAt(this.titleAim);
      this.titlePortrait = portrait;
      const tower = this.level.skyline.position;
      tower.z += ((portrait ? -32 : create ? -15 : 0) - tower.z) * k;
      this.focus.set(1.5, 0, 0);
      this.snap = false;
      return;
    }
    const p = game.player;
    const pub = game.state === 'town';
    // Look slightly ahead so the back wall stays above the action bar.
    const plaza=pub ? Math.max(0,1-Math.hypot(p.x-Town.spawn.x,p.y-Town.spawn.y)/(4*CONFIG.TILE)) : 0;
    const tx = p.x / S() + (pub ? .45+plaza : .55), tz = p.y / S() + (pub ? -1.35+1.68*plaza : .55);
    const height = pub ? 1.12 : .8;
    if (this.snap) this.focus.set(tx, height, tz);
    else {
      const k = 1 - Math.pow(0.0015, dt);
      this.focus.x += (tx - this.focus.x) * k;
      this.focus.z += (tz - this.focus.z) * k;
      this.focus.y = height;
    }
    this.snap = false;
    const dist = (pub ? 30+3.8*plaza : 19.8) * this.zoom * Math.max(1, 1.35 / cam.aspect);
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
    if (game.intro) {
      this.g.clearRect(0,0,this.overlay.width,this.overlay.height);
      game.intro.render(this.renderer, this.w / this.h);
      return;
    }
    if (!this.level) return;
    this.time += dt;
    this.frame = (this.frame || 0) + 1;
    if (this.level.seal) this.level.seal.visible = game.bossAlive();
    if (this.level.trackPlayer && game.player) this.level.trackPlayer(game.player.x/S(),game.player.y/S());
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
      // Use the actual painted positions, including offsets for stacked loot.
      for (const { ref, x, y, w, h } of this.pickupLabels) {
        if (Math.abs(mx - x) <= w / 2 && Math.abs(my - y) <= h / 2 &&
            !ref.dead && game.pickups.includes(ref)) {
          return { type: 'pickup', ref, x: ref.x, y: ref.y };
        }
      }
      for (const u of game.pickups) {
        const s = this.project(u.x, u.y, 0.45);
        const d = Math.hypot(s.x - mx, s.y - my);
        if (d < 34) consider({ type: 'pickup', ref: u, x: u.x, y: u.y }, -d);
      }
      if (best) return best;
      const g = this.ground(mx, my);
      const fl = game.floor;
      const trade = this._merchantTag(game);
      if (trade && ((Math.abs(mx-trade.x)<=trade.w/2 && Math.abs(my-trade.y)<=trade.h/2) ||
          this._over(mx,my,trade.hit.x,trade.hit.y,2.8,18)!=null)) return trade.hit;
      if (g && Math.hypot(g.x - fl.stairs.x, g.y - fl.stairs.y) < 38) return { type: 'stairs', x: fl.stairs.x, y: fl.stairs.y };
      if (fl.shrine && this._over(mx, my, fl.shrine.x, fl.shrine.y, 2.2, 20) != null) return { type: 'shrine', x: fl.shrine.x, y: fl.shrine.y };
      return null;
    }
    for (const tag of this._townTags()) {
      if (!game.ui?.mapOpen && tag.visible && Math.abs(mx - tag.x) <= tag.w / 2 && Math.abs(my - tag.y) <= tag.h / 2) return tag.hit;
      const { x, y, type } = tag.hit;
      if (type === 'npc') {
        const npc = tag.hit.ref;
        consider(tag.hit, this._over(mx, my, npc.x, npc.y, 2.7, 18));
        const station = npc.counter || npc.terminal;
        if (station) consider(tag.hit, this._over(mx, my, station.x, station.y, npc.counter ? 1.4 : 2.65, 24));
      }
      else if (type === 'chest') consider(tag.hit, this._over(mx, my, x, y, 2.8, 30));
      else {
        // Both the upright ring and the walkable pad lead to the same destination.
        consider(tag.hit, this._over(mx, my, Town.gate.x, Town.gate.y, 4.5, 42));
        consider(tag.hit, this._over(mx, my, x, y, 1.1, 40));
      }
    }
    return best;
  }

  // Use a single projection and footprint for drawing and clicking each sign.
  _merchantTag(game) {
    const n = game.floor?.merchant;
    if (!n?.discovered || !n.look?.ready || game.ui?.mapOpen) return null;
    const s = this.project(n.x,n.y,2.9);
    if (!s.front) return null;
    const ui = Math.max(.82,Math.min(1.38,this.h/760));
    const near = Math.hypot(game.player.x-n.x,game.player.y-n.y)<=78;
    return {name:n.name,title:near?'[E] Trade weapons':n.title,
      x:s.x,y:s.y-18*ui,w:144*ui,h:35*ui,ui,markerOffset:0,
      hit:{type:'npc',ref:n,x:n.x,y:n.y}};
  }

  _townTags() {
    const ui = Math.max(.82, Math.min(1.38, this.h / 760));
    const tags = [];
    const hero=this.hero?.root.position;
    const room=hero && Town.areaAt(hero.x/2,hero.z/2);
    const tag = (type, target, name, title, height, width, anchor = target) => {
      // Avoid advertising shops across the gap through other buildings.
      const destination=Town.areaAt(anchor.x/CONFIG.TILE,anchor.y/CONFIG.TILE);
      if (hero && room!==destination && !(room?.outdoor && destination?.outdoor)
          && Math.hypot(anchor.x/S()-hero.x,anchor.y/S()-hero.z)>8) return;
      const s = this.project(anchor.x, anchor.y, height);
      const w = width * ui, h = (title ? 35 : 24) * ui;
      // Leave the monitor and pub sign visible, with the marker over the NPC.
      const markerOffset = target.terminal ? -w*.39 : target.id === 'angie' ? w*.39 : 0;
      s.x -= markerOffset;
      if (s.front && s.x > -w && s.x < this.w + w && s.y > 0 && s.y < this.h + h) {
        const visible = s.x > w/2 && s.x < this.w-w/2 && s.y > h && s.y < this.h;
        const approach = target.counter || target;
        tags.push({ name, title, x: Math.round(s.x), y: Math.round(s.y - h / 2), ui, w, h, visible, markerOffset,
          hit: { type, x: approach.x, y: approach.y, ref: type === 'npc' ? target : undefined } });
      }
    };
    for (const n of Town.npcs) {
      if(n.offer && !n.look?.ready)continue;
      const width = Math.max(76, 20 + n.name.length * 8.6, 18 + n.title.length * 6.4);
      // Allow for the axe and sword carried over the merchants' shoulders.
      const height = n.id === 'oracle' || n.id === 'fence' ? 4.1
        : n.id === 'armor' || n.id === 'arms' ? 3.1 : 2.86;
      const title=n.offer ? (n.offer.taken?'Accepted':'!  '+n.title) : n.title;
      tag('npc', n, n.name, title, height, width);
    }
    tag('portal', Town.portal, 'Rift Door', '', 5.55, 89, Town.gate);
    tag('chest', Town.chest, 'Terminal', 'Stash & Intel', 3.75, 105);
    return tags;
  }

  _townLabel({ name, title, x, y, w, h, ui, hit, markerOffset }, hover) {
    const g = this.g;
    const over = hover && hover.type === hit.type && hover.ref === hit.ref;
    const ink = hit.type === 'portal' ? '#7df9ff' : hit.ref?.offer ? '#95f3cf' : '#ffd587';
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
    g.translate(markerOffset, b);
    g.rotate(Math.PI / 4);
    g.fillStyle = ink;
    g.fillRect(-2*ui,-2*ui,4*ui,4*ui);
    g.restore();
  }

  _label(text, x, y, color, size = 14, plate = true, width, background) {
    const g = this.g;
    g.font = labelFont(size);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (plate) {
      const w = width ?? g.measureText(text).width + 16;
      g.fillStyle = background || 'rgba(14,9,6,0.78)';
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
    this.pickupLabels.length = 0;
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
        if (!vis || (!e.questId && (e.isBoss || (!e.mark && e.hp >= e.maxHp && !(hover && hover.ref === e))))) continue;
        const s = this.project(e.x, e.y, vis.model.height * (e.questId ? 1.38 : 1) + 0.18);
        if (e.questId) this._label('◆ ' + e.name, s.x, s.y - 15 * ui, '#ffda76', 14 * ui);
        if (e.mark) this._label('◆ ' + e.mark.name, s.x, s.y - 15 * ui, e.mark.color, 13 * ui);
        const w = (e.isElite || e.mark ? 62 : 44) * ui;
        g.fillStyle = 'rgba(0,0,0,0.75)';
        g.fillRect(s.x - w / 2 - 1, s.y - 1, w + 2, 7 * ui);
        g.fillStyle = '#c8222a';
        g.fillRect(s.x - w / 2, s.y, w * (e.hp / e.maxHp), 5 * ui);
      }
      const p = game.player;
      const labels = [];
      for (const u of game.pickups) {
        const over = hover && hover.ref === u;
        if (!over && !u.questId && (u.kind !== 'item' || Math.hypot(u.x - p.x, u.y - p.y) > 150)) continue;
        const s = this.project(u.x, u.y, 1.2);
        const tier = u.kind === 'item' ? Rarity.of(u.item) : null;
        const name = tier ? (tier === 'Common' || u.item.prefix === 'Legendary' ? '' : tier + ' · ') + u.item.name
          : u.kind === 'scroll' ? 'Town Scroll' : 'Repair Orb';
        labels.push({ ref: u, name:u.questId?'◆ '+u.name:name, x: s.x, y: s.y, color: u.questId ? '#ffda76' : u.kind === 'item' ? itemColor(u.item) : '#a8e8ff' });
      }
      labels.sort((a, b) => b.y - a.y);
      const gap = 22 * ui, size = 12.5 * ui;
      g.font = labelFont(size);
      // Keep placed labels in screen order. Each overlap can only push the
      // new label upward, so fractional pixel gaps never need a retry loop.
      const placed = [];
      for (const l of labels) {
        l.w = g.measureText(l.name).width + 16;
        l.h = size * 1.6;
        for (const o of placed) {
          if (l.y >= o.y + gap) break;
          if (Math.abs(o.x - l.x) < (o.w + l.w) / 2 + 2 * ui) l.y = Math.min(l.y, o.y - gap);
        }
        let i = placed.length;
        while (i > 0 && placed[i - 1].y < l.y) i--;
        placed.splice(i, 0, l);
        this._label(l.name, l.x, l.y, l.color, size, true, l.w, this.visuals.get(l.ref)?.labelBackground);
        if (l.ref.kind === 'item'||l.ref.questId) this.pickupLabels.push(l);
      }
      if (hover && hover.type === 'stairs') {
        const s = this.project(hover.x, hover.y, 1.7);
        this._label(game.bossAlive() ? game.sealMessage : 'Stairs to Level ' + (game.run.depth + 1), s.x, s.y, '#ffd87a', 14 * ui);
      }
      if (game.floor && game.floor.shrine) {
        const sh = game.floor.shrine;
        if ((hover && hover.type === 'shrine') || Math.hypot(sh.x - p.x, sh.y - p.y) < 90) {
          const s = this.project(sh.x, sh.y, 2.9);
          this._label('Town Shrine (' + CONFIG.RECALL_COST + ' B)', s.x, s.y, '#9fd0ff', 13 * ui);
        }
      }
      const trade = this._merchantTag(game);
      if (trade && game.state === 'run') this._townLabel(trade, hover);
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
