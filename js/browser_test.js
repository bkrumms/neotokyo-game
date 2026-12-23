'use strict';
// ?test=1 — Fate-loot loop harness
(function () {
  if (!/(\?|&)test=1/.test(location.search)) return;

  var log = [];
  function ok(msg) { log.push(['OK', msg]); console.log('OK', msg); }
  function fail(msg) { log.push(['FAIL', msg]); console.error('FAIL', msg); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function runTests() {
    await wait(500);
    var NT = window.__NT;
    if (!NT) { fail('__NT missing'); return done(); }
    ok('__NT exposed');

    NT.startDive();
    await wait(150);
    if (NT.state !== NT.STATE.RUN) fail('expected RUN got ' + NT.state);
    else ok('startDive → RUN');

    if (!NT.player || NT.player.dead) fail('player bad');
    else ok('player lv' + NT.player.level + ' str' + NT.player.str + ' weapon=' + (NT.player.equipment.weapon && NT.player.equipment.weapon.name));

    if (!NT.floor || NT.floor.rooms.length < 3) fail('floor bad');
    else ok('floor rooms=' + NT.floor.rooms.length + ' depth=' + NT.run.depth);

    // Weapon stats present
    if (!NT.player.wpn || !NT.player.wpn.power) fail('no weapon profile');
    else ok('wpn PWR ' + NT.player.wpn.power + ' SPD ' + NT.player.wpn.speed + ' ACC ' + NT.player.wpn.accuracy);

    // Kill enemies
    for (var i = 0; i < 40; i++) {
      for (var e of NT.enemies.slice()) e.takeDamage(9999);
      await wait(40);
      if (NT.enemies.length === 0) break;
    }
    if (NT.enemies.length === 0) ok('enemies cleared');
    else fail('enemies remain ' + NT.enemies.length);

    // Stairs deeper
    var d0 = NT.run.depth;
    NT.player.x = NT.floor.stairs.x;
    NT.player.y = NT.floor.stairs.y;
    // A timer can run before the next game tick when the renderer is still
    // uploading gear. Require the actual transition within a bounded wait.
    const deadline = performance.now() + 2500;
    while (NT.state === NT.STATE.RUN && NT.run.depth === d0 && performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
    }
    if (NT.run.depth === d0 + 1 && NT.state === NT.STATE.RUN) ok('stairs → floor ' + NT.run.depth);
    else fail('stairs failed depth=' + NT.run.depth + ' state=' + NT.state);

    // Loot + equip gate
    var loot = rollLoot(10, Math.random);
    identifyItem(loot);
    var heavy = loot;
    // force high str req item simulation
    heavy.req = { str: 99, dex: 0, vit: 0, mag: 0 };
    heavy.identified = true;
    heavy.name = heavy.trueName || 'Heavy Test';
    NT.player.inventory.push(heavy);
    var res = NT.player.equip(heavy);
    if (!res.ok) ok('stat wall blocked equip: ' + res.reason);
    else fail('stat wall should block');

    // Town recall
    NT.player.recallScrolls = 1;
    NT.goTown(true);
    await wait(100);
    if (NT.state === NT.STATE.TOWN) ok('recall to town');
    else fail('town state ' + NT.state);

    done();
  }

  function done() {
    var fails = log.filter(function (l) { return l[0] === 'FAIL'; }).length;
    var el = document.createElement('pre');
    el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;background:#000c;color:#0f0;padding:8px;font:12px monospace;max-width:90vw;max-height:80vh;overflow:auto';
    el.textContent = log.map(function (l) { return l.join(' '); }).join('\n') + '\n\n' + (fails ? 'FAILED:' + fails : 'ALL PASSED');
    if (fails) el.style.color = '#f66';
    document.body.appendChild(el);
    document.title = fails ? 'TEST FAIL' : 'TEST PASS';
  }

  runTests().catch(function (e) {
    fail(String(e));
    done();
  });
})();
