import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const html = fs.readFileSync('dist/index.html', 'utf8');
const scriptPath = `dist/${html.match(/src="([^"]+\.js)"/)[1]}`;
const bundle = fs.readFileSync(scriptPath, 'utf8');

function launch(saved = null) {
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const w = dom.window;
  let raf;
  let now = 0;
  w.requestAnimationFrame = callback => (raf = callback, 1);
  Object.defineProperty(w.performance, 'now', { value: () => now });
  if (saved) w.localStorage.setItem('silicon-empire-save-v1', JSON.stringify(saved));
  w.eval(bundle);
  return {
    dom, w, d: w.document,
    advance(ms = 1000) { now += ms; raf(now); },
    state() { return JSON.parse(w.localStorage.getItem('silicon-empire-save-v1')); }
  };
}

test('Phase 1 construction, equipment, bounds, cashflow, save and live clock', () => {
  const game = launch();
  const { d } = game;
  assert.match(d.querySelector('.factory-section h2').textContent, /工場用地/);
  assert.equal(d.querySelectorAll('[data-cell]').length, 180);

  d.querySelector('[data-tool="factory"]').click();
  d.querySelector('[data-cell="0,0"]').click();
  assert.equal(game.state().cash, 2_150_000);
  assert.equal(game.state().buildings.length, 1);
  assert.equal(d.querySelectorAll('[data-building]').length, 12);
  assert.equal(d.querySelectorAll('[data-cell]').length, 168);

  d.querySelector('[data-tool="warehouse"]').click();
  d.querySelector('#rotate').click();
  d.querySelector('[data-cell="17,9"]').click();
  assert.equal(game.state().buildings.length, 1, 'out-of-bounds rotated placement is rejected');
  assert.match(d.querySelector('.factory-message').textContent, /配置できません/);

  d.querySelector('[data-building]').click();
  assert.match(d.querySelector('.company-name').textContent, /小規模工場棟/);
  d.querySelector('[data-equipment="bench"]').click();
  assert.deepEqual(game.state().buildings[0].equipment, ['bench']);
  assert.equal(game.state().cash, 2_138_000);
  d.querySelector('[data-equipment="bench"]').click();
  assert.equal(game.state().cash, 2_138_000, 'duplicate equipment purchase is rejected');

  d.querySelector('[data-speed="0"]').click();
  d.querySelector('#save-button').click();
  assert.equal(game.state().speed, 0);
  d.querySelector('[data-speed="1"]').click();
  game.advance(1000);
  assert.match(d.querySelector('.date-panel').textContent, /09:00/);

  for (let i = 0; i < 15; i++) game.advance(1000);
  assert.match(d.querySelector('.date-panel').textContent, /1970年 01月 02日/);
  assert.match(d.querySelector('.date-panel').textContent, /00:00/);
  assert.equal(game.state().cash, 2_135_088, 'daily cost includes base, factory and workbench upkeep');

  d.querySelector('#remove-building').click();
  assert.equal(game.state().buildings.length, 0);
  assert.equal(game.state().cash, 2_316_088, 'demolition returns 50% of building and equipment purchase price');
  game.dom.window.close();
});

test('Phase 1 save restores placed facilities and equipment', () => {
  const first = launch();
  first.d.querySelector('[data-tool="factory"]').click();
  first.d.querySelector('[data-cell="2,2"]').click();
  first.d.querySelector('[data-building]').click();
  first.d.querySelector('[data-equipment="inspection"]').click();
  first.d.querySelector('#save-button').click();
  const snapshot = first.state();
  first.dom.window.close();

  const second = launch(snapshot);
  assert.equal(second.state().buildings.length, 1);
  assert.equal(second.state().buildings[0].x, 2);
  assert.deepEqual(second.state().buildings[0].equipment, ['inspection']);
  second.d.querySelector('[data-building]').click();
  assert.match(second.d.querySelector('.company-name').textContent, /小規模工場棟/);
  second.dom.window.close();
});

test('All facility types and all simulation speed settings are selectable', () => {
  const game = launch();
  const { d } = game;
  d.querySelector('[data-tool="factory"]').click();
  d.querySelector('[data-cell="0,0"]').click();
  d.querySelector('[data-tool="warehouse"]').click();
  d.querySelector('[data-cell="5,0"]').click();
  d.querySelector('[data-tool="office"]').click();
  d.querySelector('[data-cell="9,0"]').click();
  assert.deepEqual(game.state().buildings.map(b => b.kind), ['factory', 'warehouse', 'office']);
  assert.equal(game.state().cash, 1_900_000);

  for (const [speed, expectedHour] of [[0, 8], [1, 9], [2, 11], [4, 15], [8, 23]]) {
    d.querySelector(`[data-speed="${speed}"]`).click();
    d.querySelector('#save-button').click();
    assert.equal(game.state().speed, speed);
    if (speed === 0) {
      game.advance(1000);
      assert.match(d.querySelector('.date-panel').textContent, /08:00/);
    } else {
      game.advance(1000);
      assert.match(d.querySelector('.date-panel').textContent, new RegExp(`${String(expectedHour).padStart(2, '0')}:00`));
    }
  }
  game.dom.window.close();
});
