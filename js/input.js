'use strict';

/** Keyboard edges/holds plus mouse state (the mouse is bound to the 3D canvas). */
var Input = {
  left: false,
  right: false,
  up: false,
  down: false,
  attackKey: false,

  mouse: { x: 0, y: 0, inside: false, leftHeld: false, rightHeld: false, shift: false, ctrl: false },

  _edges: {},

  KEYS: {
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyZ: 'attackKey', Space: 'attackKey',
  },

  EDGES: {
    KeyX: 'cast', KeyI: 'inventory', KeyB: 'inventory', KeyC: 'character', KeyJ: 'journal', KeyP: 'circuit',
    KeyM: 'map', KeyK: 'proficiency', KeyG: 'bonuses', KeyT: 'recall', KeyE: 'use', KeyQ: 'potion', KeyH: 'help', F1: 'help',
    Escape: 'back', Enter: 'confirm', F3: 'debug',
    Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Digit4: 'slot4', Digit5: 'slot5', Digit6: 'slot6',
  },

  init: function () {
    var self = this;
    window.addEventListener('keydown', function (e) { self._down(e); });
    window.addEventListener('keyup', function (e) { self._up(e); });
    window.addEventListener('blur', function () { self.releaseAll(); });
    window.addEventListener('keydown', function () { AudioFX.ensure(); }, { once: true });
    window.addEventListener('pointerdown', function () { AudioFX.ensure(); }, { once: true });
  },

  bindMouse: function (canvas) {
    var m = this.mouse;
    var self = this;
    canvas.addEventListener('pointermove', function (e) {
      m.x = e.clientX;
      m.y = e.clientY;
      m.inside = true;
      m.shift = e.shiftKey;
      m.ctrl = e.ctrlKey;
    });
    canvas.addEventListener('pointerleave', function () { m.inside = false; });
    canvas.addEventListener('pointerdown', function (e) {
      m.x = e.clientX;
      m.y = e.clientY;
      m.inside = true;
      m.shift = e.shiftKey;
      m.ctrl = e.ctrlKey;
      if (e.button === 0) { m.leftHeld = true; self._edges.click = true; }
      if (e.button === 2) { m.rightHeld = true; self._edges.rightClick = true; }
    });
    window.addEventListener('pointerup', function (e) {
      if (e.button === 0) m.leftHeld = false;
      if (e.button === 2) m.rightHeld = false;
    });
    canvas.addEventListener('pointercancel', function () {
      m.leftHeld = m.rightHeld = false;
      self._edges.click = self._edges.rightClick = false;
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      self._edges[e.deltaY > 0 ? 'zoomOut' : 'zoomIn'] = true;
    }, { passive: false });
  },

  releaseAll: function () {
    this.left = this.right = this.up = this.down = this.attackKey = false;
    this.mouse.leftHeld = this.mouse.rightHeld = this.mouse.shift = this.mouse.ctrl = false;
    this.clearEdges();
  },

  _down: function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.key === 'Shift') this.mouse.shift = true;
    if (e.key === 'Control') this.mouse.ctrl = true;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var hold = this.KEYS[e.code];
    if (hold) {
      if (!this[hold]) this._edges[hold] = true;
      this[hold] = true;
      e.preventDefault();
    }
    var edge = this.EDGES[e.code];
    if (edge) {
      if (!e.repeat) this._edges[edge] = true;
      e.preventDefault();
    }
  },

  _up: function (e) {
    if (e.key === 'Shift') this.mouse.shift = e.shiftKey;
    if (e.key === 'Control') this.mouse.ctrl = e.ctrlKey;
    var hold = this.KEYS[e.code];
    if (hold) this[hold] = false;
  },

  consume: function (name) {
    var v = !!this._edges[name];
    this._edges[name] = false;
    return v;
  },

  clearEdges: function () {
    this._edges = {};
  },
};

if (typeof window !== 'undefined') window.Input = Input;
