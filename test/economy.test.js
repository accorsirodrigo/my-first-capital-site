import test from 'node:test';
import assert from 'node:assert/strict';
import { coinValue, createEconomy, fc, growth, maskAmount } from '../js/economy.js';

test('pedido trava o valor no disponível, mas não debita o saldo', () => {
  const e = createEconomy();
  assert.equal(e.request(30, 'Livro').ok, true);
  assert.equal(e.state.balance, 142.8);
  assert.equal(e.available(), 112.8);
  assert.equal(e.state.familyNotes.length, 1);
});

test('não deixa pedir mais que o disponível, nem somando pedidos', () => {
  const e = createEconomy();
  e.request(100);
  const r = e.request(50);
  assert.equal(r.ok, false);
  assert.match(r.error, /Saldo insuficiente/);
  assert.equal(e.request(0).ok, false);
  assert.equal(e.request(NaN).ok, false);
});

test('aprovação debita uma única vez', () => {
  const e = createEconomy();
  const { request } = e.request(42.8);
  assert.equal(e.approve(request.id), true);
  assert.equal(e.approve(request.id), false);
  assert.equal(e.state.balance, 100);
  assert.equal(e.available(), 100);
  assert.equal(e.state.entries[0].kind, 'approved');
  assert.equal(e.state.entries.some((x) => x.kind === 'pending'), false);
});

test('recusa libera o valor travado', () => {
  const e = createEconomy();
  const { request } = e.request(42.8);
  e.reject(request.id, 'Vamos conversar no sábado');
  assert.equal(e.available(), 142.8);
  assert.equal(e.state.childNotes[0].body, 'Vamos conversar no sábado');
});

test('bônus é pago uma vez e zera o acumulado', () => {
  const e = createEconomy();
  assert.equal(e.payBonus(), 7.14);
  assert.equal(e.payBonus(), 0);
  assert.equal(e.state.balance, 149.94);
});

test('dica vazia é ignorada e a nova aparece primeiro', () => {
  const e = createEconomy();
  assert.equal(e.addTip('   '), false);
  e.addTip('Boa!');
  assert.equal(e.state.tips[0], 'Boa!');
});

test('juros compostos batem com o exemplo do onboarding (5% → 179 FC em 12 meses)', () => {
  const g = growth(100, 5, 12);
  assert.equal(g.length, 13);
  assert.equal(g[0], 100);
  assert.equal(Math.floor(g[12]), 179);
});

test('torre de moedas sempre cabe na cena', () => {
  for (let r = 1; r <= 20; r++) {
    const max = growth(100, r, 12)[12];
    assert.ok(max / coinValue(max) <= 26);
  }
});

test('máscara de valor trata dígitos como centavos', () => {
  assert.deepEqual(maskAmount('3000'), { text: '30,00', value: 30 });
  assert.deepEqual(maskAmount('abc'), { text: '', value: 0 });
  assert.equal(fc(1234.5), 'FC\u00a01.234,50');
});
