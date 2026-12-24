// Boot: load the save, build the 3D view and interface, run the single game loop.
import { View } from './render/view.js';
import { Game, STATE } from './game.js';
import { UI } from './ui/ui.js';
import { loadWeaponArt } from './render/weaponArt.js';
import { loadModels } from './render/models.js';
import { characterModels, NPC_SPECS } from './render/hero.js';
import { ENEMY_SPECS, CREATURE_MODELS } from './render/creatures.js';
import { SPECIALISTS } from './render/uaec.js';

function fail(message) {
  const box = document.getElementById('loading');
  box.hidden = false;
  box.textContent = message;
}

async function boot() {
  // The specialist teams are streamed during the dive, before first contact.
  const regulars = Object.keys(ENEMY_SPECS).filter(id=>!SPECIALISTS[id]).map(id=>ENEMY_SPECS[id]);
  const cast = [...Object.values(NPC_SPECS), ...regulars];
  // Equipment outside the starting cast streams in as it is worn or dropped.
  const initialModels = [...characterModels(cast), ...CREATURE_MODELS, 'pet/hound', ITEM_LOOKS.saber[0].art];
  await Promise.all([loadWeaponArt(), loadModels(initialModels, false)]);
  Meta.load();
  Town.init();
  Input.init();
  const canvas = document.getElementById('view');
  let view;
  try {
    view = new View(canvas, document.getElementById('overlay'));
  } catch (err) {
    console.error(err);
    fail('This game needs WebGL. Try an up-to-date Chrome, Edge or Firefox with hardware acceleration on.');
    return;
  }
  Input.bindMouse(canvas);
  const game = new Game(view);
  const ui = new UI(game, document.getElementById('ui'), canvas);
  game.ui = ui;
  game.toTitle();
  document.getElementById('loading').hidden = true;

  // handle for the automated tests and for poking at things in the console
  window.__NT = {
    get state() { return game.state; },
    STATE,
    game,
    ui,
    view,
    startDive: () => game.startDive(),
    goTown: (deposit) => game.goTown(deposit),
    loadFloor: (d) => game.loadFloor(d),
    get run() { return game.run; },
    get player() { return game.player || game.ensurePlayer(); },
    get pet() { return game.pet; },
    get enemies() { return game.enemies; },
    get floor() { return game.floor; },
    Meta,
    CONFIG,
  };

  let last = null;
  let errors = 0;
  const frame = (ts) => {
    requestAnimationFrame(frame);
    const dt = last == null ? 0.016 : Math.min((ts - last) / 1000, 0.05);
    last = ts;
    try {
      game.update(dt);
      view.update(dt, game);
      ui.update(dt);
    } catch (err) {
      if (errors++ < 5) console.error(err);
    }
  };
  requestAnimationFrame(frame);

  // ?test=1 runs the in-browser smoke test
  if (/[?&]test=1/.test(location.search)) {
    const script = document.createElement('script');
    script.src = 'js/browser_test.js';
    document.body.appendChild(script);
  }
}

boot();
