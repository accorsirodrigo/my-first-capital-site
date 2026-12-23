import test from 'node:test';
import assert from 'node:assert/strict';
import { createGesture, nextStop, restStop } from '../js/pager.js';

const pages = [{ top: 0, bottom: 0 }, { top: 900, bottom: 900 }, { top: 1800, bottom: 3000 }, { top: 3900, bottom: 3900 }];

test('um passo leva exatamente à próxima página, nos dois sentidos', () => {
  assert.equal(nextStop(pages, 0, 1), 900);
  assert.equal(nextStop(pages, 900, 1), 1800);
  assert.equal(nextStop(pages, 900, -1), 0);
  assert.equal(nextStop(pages, 3900, -1), 3000);
});
test('seção alta rola livre por dentro e troca de página só na borda', () => {
  assert.equal(nextStop(pages, 1800, 1), null);
  assert.equal(nextStop(pages, 2400, -1), null);
  assert.equal(nextStop(pages, 3000, 1), 3900);
  assert.equal(nextStop(pages, 1800, -1), 900);
});
test('nas pontas não sai do lugar', () => {
  assert.equal(nextStop(pages, 0, -1), 0);
  assert.equal(nextStop(pages, 3900, 1), 3900);
});
test('parada no meio vai para a página mais próxima', () => {
  assert.equal(restStop(pages, 300), 0);
  assert.equal(restStop(pages, 700), 900);
  assert.equal(restStop(pages, 2500), 2500);
});
test('inércia do trackpad conta como um gesto só', () => {
  const g = createGesture(); let n = 0, d = 90;
  for (let t = 0; t < 1200; t += 16) { if (g(d, t)) n++; d = Math.max(1, d * 0.95); }
  assert.equal(n, 1);
  assert.equal(g(40, 1500), true);
});
test('cada clique da roda do mouse é um gesto', () => {
  const g = createGesture();
  assert.equal(g(100, 0), true); assert.equal(g(100, 100), true); assert.equal(g(-100, 200), true);
});
