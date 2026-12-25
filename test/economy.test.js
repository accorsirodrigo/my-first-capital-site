import test from 'node:test';
import assert from 'node:assert/strict';
import { createEconomy, fc, maskAmount } from '../js/economy.js';

const sum = (e) => Math.round((e.free() + e.reserved() + e.onGoal()) * 100) / 100;

test('saldo total = livre + reservado + na meta, em qualquer momento', () => {
  const e = createEconomy();
  assert.equal(sum(e), e.state.total);
  e.save(30); e.request(20);
  assert.equal(sum(e), e.state.total);
  assert.equal(e.free(), 52.8);
});

test('guardar na meta não é movimentação: o total e o extrato não mudam', () => {
  const e = createEconomy(), n = e.state.entries.length;
  assert.equal(e.save(10).ok, true);
  assert.equal(e.state.total, 142.8);
  assert.equal(e.state.entries.length, n);
  assert.equal(e.onGoal(), 50);
});

test('guardar respeita o livre e para no que falta', () => {
  const e = createEconomy();
  assert.equal(e.save(500).amount, 80);
  assert.equal(e.save(10).ok, false);
  const f = createEconomy(); f.request(100);
  assert.equal(f.save(10).ok, false);
});

test('a planta só cresce: retirar ou trocar não diminui', () => {
  const e = createEconomy();
  e.save(20); const top = e.plant();
  e.withdraw(30); e.request(10);
  assert.equal(e.plant(), top);
  assert.ok(top > 40 / 120);
});

test('concluir a meta devolve o guardado ao livre; meta nova começa num broto', () => {
  const e = createEconomy();
  e.save(80);
  assert.equal(e.completeGoal(), true);
  assert.equal(e.onGoal(), 0);
  assert.equal(e.free(), 142.8);
  assert.equal(e.plant(), 1);
  e.newGoal();
  assert.equal(e.plant(), 0);
});

test('pedido reserva o valor, mas não tira do total', () => {
  const e = createEconomy();
  assert.equal(e.request(30, 'Livro').ok, true);
  assert.equal(e.state.total, 142.8);
  assert.equal(e.reserved(), 30);
  assert.equal(e.state.familyNotes.length, 1);
});

test('não deixa pedir mais que o livre, somando pedidos e meta', () => {
  const e = createEconomy();
  e.request(60);
  const r = e.request(50);
  assert.equal(r.ok, false);
  assert.match(r.error, /livres para trocar/);
  assert.equal(e.request(0).ok, false);
  assert.equal(e.request(NaN).ok, false);
});

test('aprovação tira do total uma única vez', () => {
  const e = createEconomy();
  const { request } = e.request(42.8);
  assert.equal(e.approve(request.id), true);
  assert.equal(e.approve(request.id), false);
  assert.equal(e.state.total, 100);
  assert.equal(e.state.entries[0].kind, 'approved');
  assert.equal(e.state.entries.some((x) => x.kind === 'pending'), false);
});

test('recusa devolve o valor ao livre, com o recado da família', () => {
  const e = createEconomy();
  const { request } = e.request(42.8);
  e.reject(request.id, 'Vamos conversar no sábado');
  assert.equal(e.free(), 102.8);
  assert.equal(e.state.childNotes[0].body, 'Vamos conversar no sábado');
});

test('tarefa só vale FC quando a família confirma, e dá para desfazer antes', () => {
  const e = createEconomy();
  const m = e.markTask('t1');
  assert.equal(e.state.total, 142.8);
  assert.equal(e.markTask('t1'), null);
  assert.equal(e.undoMark(m.id), true);
  const m2 = e.markTask('t1');
  assert.equal(e.confirmTask(m2.id), 2);
  assert.equal(e.undoMark(m2.id), false);
  assert.equal(e.confirmTask(m2.id), 0);
  assert.equal(e.state.total, 144.8);
});

test('"ainda não" não desconta nada e deixa marcar de novo', () => {
  const e = createEconomy();
  const m = e.markTask('t2');
  assert.equal(e.notYet(m.id, 'Faltou o travesseiro'), true);
  assert.equal(e.state.total, 142.8);
  assert.ok(e.markTask('t2'));
});

test('a trilha paga o extra uma vez, e nada passa do máximo por semana', () => {
  const e = createEconomy();
  const a = e.markTask('t1'); assert.equal(e.confirmTask(a.id), 2);
  const b = e.markTask('t2'); assert.equal(e.confirmTask(b.id), 1 + 2);
  assert.equal(e.state.entries[0].kind, 'trail');
  const c = e.markTask('t3'); e.confirmTask(c.id);
  assert.equal(e.state.entries.filter((x) => x.kind === 'trail').length, 1);
  e.state.tasks.earned = 14.5; e.state.tasks.marks = []; // outro dia
  const d = e.markTask('t1'); assert.equal(e.confirmTask(d.id), 0.5);
  assert.equal(e.weekLeft(), 0);
});

test('bônus é pago uma vez e soma no que a criança já ganhou esperando', () => {
  const e = createEconomy();
  assert.equal(e.payBonus(), 7.14);
  assert.equal(e.payBonus(), 0);
  assert.equal(e.state.total, 149.94);
  assert.equal(e.state.bonusPaid, 12.99);
});

test('dica vazia é ignorada e a nova aparece primeiro', () => {
  const e = createEconomy();
  assert.equal(e.addTip('   '), false);
  e.addTip('Boa!');
  assert.equal(e.state.tips[0], 'Boa!');
});

test('máscara de valor trata dígitos como centavos', () => {
  assert.deepEqual(maskAmount('3000'), { text: '30,00', value: 30 });
  assert.deepEqual(maskAmount('abc'), { text: '', value: 0 });
  assert.equal(fc(1234.5), 'FC\u00a01.234,50');
});
