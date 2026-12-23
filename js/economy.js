// Regras da economia do app, sem DOM e sem 3D, para poder testar com `node --test`.
// Espelha lib/src/features/{redemption,extract,family}: pedido trava o valor,
// só a aprovação debita, recusa libera, bônus é pago pela Família.

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const brl = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (n) => brl.format(n);
export const fc = (n) => `FC\u00a0${brl.format(n)}`;

/** Mesmo comportamento do CurrencyInputFormatter do app: dígitos entram como centavos. */
export function maskAmount(text) {
  const cents = parseInt(String(text).replace(/\D/g, '').slice(0, 8), 10);
  if (!cents) return { text: '', value: 0 };
  return { text: `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`, value: cents / 100 };
}

/** Saldo mês a mês com juros compostos: índice 0 é o valor inicial. */
export function growth(principal, ratePct, months) {
  return Array.from({ length: months + 1 }, (_, m) => round2(principal * (1 + ratePct / 100) ** m));
}

/** Quanto vale cada moeda da pilha para a torre mais alta caber na cena. */
export function coinValue(maxAmount, maxCoins = 26) {
  return [5, 10, 20, 25, 50, 100].find((v) => maxAmount / v <= maxCoins) ?? 200;
}

export function createEconomy({ now = () => new Date() } = {}) {
  const daysAgo = (d, h, m) => { const t = now(); t.setDate(t.getDate() - d); t.setHours(h, m, 0, 0); return t; };
  let seq = 0;
  const id = () => `e${++seq}`;
  const state = {
    child: 'Bia',
    family: 'Família Andrade',
    rate: 5,
    balance: 142.8,
    bonus: 7.14,
    tips: ['Poupar hoje é brilhar amanhã!', 'Antes de trocar, pense: eu quero ou eu preciso?'],
    requests: [],
    entries: [
      { id: id(), kind: 'credit', title: 'Mesada da semana', amount: 20, date: daysAgo(1, 9, 15) },
      { id: id(), kind: 'bonus', title: 'Bônus de Paciência', amount: 5.85, date: daysAgo(1, 7, 30) },
      { id: id(), kind: 'debit', title: 'Figurinhas do álbum', amount: 12, date: daysAgo(4, 16, 40) },
    ],
    childNotes: [
      { id: id(), event: 'bonus', title: 'Bônus recebido!', body: 'Você ganhou FC 5,85 por esperar.', date: daysAgo(1, 7, 30), read: true },
    ],
    familyNotes: [],
  };
  const subs = new Set();
  const emit = (type, data) => subs.forEach((f) => f(type, data));
  const note = (list, event, title, body) => list.unshift({ id: id(), event, title, body, date: now(), read: false });
  const entry = (kind, title, amount) => state.entries.unshift({ id: id(), kind, title, amount, date: now() });
  const pendingTotal = () => round2(state.requests.reduce((s, r) => s + r.amount, 0));
  const available = () => Math.max(0, round2(state.balance - pendingTotal()));
  const take = (reqId) => {
    const i = state.requests.findIndex((r) => r.id === reqId);
    if (i < 0) return null;
    const [r] = state.requests.splice(i, 1);
    state.entries = state.entries.filter((e) => e.id !== r.entryId);
    return r;
  };

  return {
    state,
    pendingTotal,
    available,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },

    request(amount, reason = '') {
      if (!(amount > 0)) return { ok: false, error: 'O valor deve ser maior que zero.' };
      if (amount > available()) return { ok: false, error: `Saldo insuficiente. Disponível: ${fc(available())}` };
      entry('pending', 'Conversão em trânsito', amount);
      const r = { id: id(), amount, reason: reason.trim(), entryId: state.entries[0].id };
      state.requests.push(r);
      note(state.childNotes, 'convert', 'Solicitação enviada!', `Sua solicitação de ${fc(amount)} foi enviada e expira em 7 dias.`);
      note(state.familyNotes, 'convert', 'Novo pedido de resgate', `${state.child} quer trocar ${fc(amount)}.`);
      emit('request', r);
      return { ok: true, request: r };
    },
    approve(reqId) {
      const r = take(reqId);
      if (!r) return false;
      state.balance = round2(state.balance - r.amount);
      entry('approved', 'Conversão aprovada', r.amount);
      note(state.childNotes, 'approved', 'Resgate aprovado!', `A Família aprovou ${fc(r.amount)}. Combinem a entrega dos R$ ${money(r.amount)}.`);
      emit('approve', r);
      return true;
    },
    reject(reqId, reason = '') {
      const r = take(reqId);
      if (!r) return false;
      entry('rejected', 'Conversão rejeitada', r.amount);
      note(state.childNotes, 'rejected', 'Resgate recusado', reason.trim() || `Os ${fc(r.amount)} continuam no seu saldo.`);
      emit('reject', r);
      return true;
    },
    payBonus() {
      const paid = state.bonus;
      if (!(paid > 0)) return 0;
      state.balance = round2(state.balance + paid);
      state.bonus = 0;
      entry('bonus', 'Bônus de Paciência', paid);
      note(state.childNotes, 'bonus', 'Bônus recebido!', `Você ganhou ${fc(paid)} por esperar.`);
      emit('bonus', { amount: paid });
      return paid;
    },
    credit(amount, reason = '') {
      if (!(amount > 0)) return false;
      state.balance = round2(state.balance + amount);
      entry('credit', reason.trim() || 'Crédito da Família', amount);
      note(state.childNotes, 'bonus', 'Você recebeu moedas!', `A Família adicionou ${fc(amount)} ao seu saldo.`);
      emit('credit', { amount });
      return true;
    },
    addTip(text) {
      const tip = text.trim().slice(0, 200);
      if (!tip) return false;
      state.tips.unshift(tip);
      emit('tip', { tip });
      return true;
    },
    removeTip(i) { state.tips.splice(i, 1); emit('tipRemoved', {}); },
    readAll(who) { state[`${who}Notes`].forEach((n) => { n.read = true; }); emit('read', {}); },
  };
}
