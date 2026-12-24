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
  if (saved !== null) w.localStorage.setItem('silicon-empire-save-v1', typeof saved === 'string' ? saved : JSON.stringify(saved));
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


test('Warehouse and office upkeep, demolition refunds, and insufficient funds', () => {
  const game = launch();
  const { d } = game;
  d.querySelector('[data-tool="warehouse"]').click();
  d.querySelector('[data-cell="0,0"]').click();
  d.querySelector('[data-tool="office"]').click();
  d.querySelector('[data-cell="4,0"]').click();
  assert.equal(game.state().cash, 2_250_000);

  d.querySelector('[data-speed="0"]').click();
  d.querySelector('[data-speed="1"]').click();
  for (let i = 0; i < 24; i++) game.advance(1000);
  assert.equal(game.state().cash, 2_247_280, 'one full simulated day charges base + warehouse + office upkeep');

  d.querySelector('[data-building="1"]').click();
  d.querySelector('#remove-building').click();
  assert.equal(game.state().cash, 2_297_280, 'warehouse demolition refunds half its purchase cost');
  d.querySelector('[data-building="2"]').click();
  d.querySelector('#remove-building').click();
  assert.equal(game.state().cash, 2_372_280, 'office demolition refunds half its purchase cost');
  game.dom.window.close();

  const poor = launch({ year: 1970, day: 1, hour: 8, speed: 0, cash: 50_000, debt: 0, reputation: 10, elapsed: 0, log: [], buildings: [], nextId: 1 });
  poor.d.querySelector('[data-tool="warehouse"]').click();
  poor.d.querySelector('[data-cell="0,0"]').click();
  assert.equal(poor.state().buildings.length, 0, 'construction is rejected when cash is insufficient');
  assert.equal(poor.state().cash, 50_000);
  assert.match(poor.d.querySelector('.factory-message').textContent, /資金不足/);
  poor.dom.window.close();
});

test('Legacy Phase 0 save migration and corrupt save recovery', () => {
  const legacy = launch({ year: 1972, day: 40, hour: 13, speed: 2, cash: 1_234_567, debt: 123_000, reputation: 22, elapsed: 999, log: ['旧バージョンの記録'] });
  legacy.d.querySelector('#save-button').click();
  assert.equal(legacy.state().year, 1972);
  assert.equal(legacy.state().cash, 1_234_567);
  assert.equal(legacy.state().buildings.length, 0, 'legacy save migrates without nonexistent Phase 1 buildings');
  assert.match(legacy.d.querySelector('.date-panel').textContent, /1972年 02月 10日/);
  legacy.dom.window.close();

  const corrupt = launch('{ definitely not valid json');
  assert.match(corrupt.d.querySelector('.date-panel').textContent, /1970年 01月 01日/);
  assert.equal(corrupt.w.localStorage.getItem('silicon-empire-save-v1'), '{ definitely not valid json', 'corrupt save is left untouched but ignored rather than crashing the app');
  corrupt.dom.window.close();
});

test('Eight-times speed advances exactly eight simulated hours per second', () => {
  const game = launch();
  game.d.querySelector('[data-speed="8"]').click();
  game.advance(1000);
  game.d.querySelector('#save-button').click();
  assert.equal(game.state().hour, 16);
  assert.equal(game.state().elapsed, 8);
  game.advance(1000);
  game.d.querySelector('#save-button').click();
  assert.equal(game.state().hour, 0);
  assert.equal(game.state().day, 2);
  assert.equal(game.state().elapsed, 16);
  game.dom.window.close();
});


test('Invalid Phase 1 save with out-of-bounds or overlapping buildings is not misread as Phase 0', () => {
  const invalid = {
    year: 1970, day: 1, hour: 8, speed: 0, cash: 900_000, debt: 0,
    reputation: 10, elapsed: 0, log: [], nextId: 3,
    buildings: [
      { id: 1, kind: 'factory', x: 16, y: 8, rotation: 0, equipment: [] },
      { id: 2, kind: 'office', x: 0, y: 0, rotation: 0, equipment: [] }
    ]
  };
  const game = launch(invalid);
  assert.equal(game.d.querySelectorAll('[data-building]').length, 0);
  assert.match(game.d.querySelector('.date-panel').textContent, /1970年 01月 01日/);
  game.d.querySelector('#save-button').click();
  assert.equal(game.state().cash, 2_500_000, 'invalid Phase 1 state is rejected rather than partially migrated');
  assert.equal(game.state().buildings.length, 0);
  game.dom.window.close();
});


test('Long-run daily accounting and real-time autosave interval', () => {
  const game = launch();
  game.d.querySelector('[data-tool="warehouse"]').click();
  game.d.querySelector('[data-cell="0,0"]').click();
  game.d.querySelector('[data-speed="1"]').click();

  // 15 simulated days at 1x; each 24-hour boundary charges base + warehouse upkeep.
  for (let i = 0; i < 15 * 24; i++) game.advance(1000);
  game.d.querySelector('#save-button').click();
  assert.equal(game.state().day, 16);
  assert.equal(game.state().elapsed, 15 * 24);
  assert.equal(game.state().cash, 2_400_000 - 15 * 2_520,
    '15 days charge $2,400 base and $120 warehouse upkeep each day');

  // Auto-save is wall-clock based: the next frame beyond 15 seconds writes the latest state.
  const before = game.w.localStorage.getItem('silicon-empire-save-v1');
  game.advance(16000);
  const after = game.w.localStorage.getItem('silicon-empire-save-v1');
  assert.notEqual(after, before, 'autosave writes after the 15-second interval');
  assert.equal(JSON.parse(after).elapsed, 15 * 24 + 1);
  assert.match(game.d.querySelector('#save-status').textContent, /保存済み/);
  game.dom.window.close();
});


test('2x, 4x and 8x sustained operation preserves calendar and daily expenses', () => {
  const game = launch();
  game.d.querySelector('[data-tool="warehouse"]').click();
  game.d.querySelector('[data-cell="0,0"]').click();

  for (const [speed, frames, expectedElapsed] of [[2, 180, 360], [4, 90, 720], [8, 45, 1080]]) {
    game.d.querySelector(`[data-speed="${speed}"]`).click();
    for (let i = 0; i < frames; i++) game.advance(1000);
    game.d.querySelector('#save-button').click();
    assert.equal(game.state().elapsed, expectedElapsed);
    assert.equal(game.state().day, 1 + expectedElapsed / 24);
    assert.equal(game.state().cash, 2_400_000 - (expectedElapsed / 24) * 2_520,
      `${speed}x run preserves exact daily upkeep`);
  }
  game.dom.window.close();
});

test('Rotated facility can be placed within bounds and collision is rejected', () => {
  const game = launch();
  game.d.querySelector('[data-tool="factory"]').click();
  game.d.querySelector('#rotate').click();
  game.d.querySelector('[data-cell="15,6"]').click();
  assert.equal(game.state().buildings.length, 1);
  assert.equal(game.state().buildings[0].rotation, 90);
  assert.equal(game.d.querySelectorAll('[data-building]').length, 12);

  game.d.querySelector('[data-tool="office"]').click();
  game.d.querySelector('[data-cell="14,7"]').click();
  assert.equal(game.state().buildings.length, 1, 'overlapping rotated footprint is rejected');
  assert.match(game.d.querySelector('.factory-message').textContent, /配置できません/);
  game.dom.window.close();
});
