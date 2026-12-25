// Regras da economia do app, sem DOM e sem 3D, para poder testar com `node --test`.
// Espelha o app (docs/glossario.md): Saldo total = Livre + Reservado + Na meta.
// Guardar na meta não é movimentação. Pedido de troca reserva o valor, só a aprovação
// tira do total, e a recusa devolve. Tarefa só vale FC quando a família confirma.
// O empréstimo existe no app, mas fica fora do site de propósito (docs/lojas/descricao.md).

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

export function createEconomy({ now = () => new Date() } = {}) {
  const daysAgo = (d, h, m) => { const t = now(); t.setDate(t.getDate() - d); t.setHours(h, m, 0, 0); return t; };
  let seq = 0;
  const id = () => `e${++seq}`;
  const state = {
    child: 'Bia',
    family: 'Família Andrade',
    rate: 5,
    total: 142.8,
    /** Próximo Bônus de Paciência: só a família vê o valor. */
    bonusNext: 7.14,
    bonusPaid: 5.85,
    bonusPayments: 0,
    goal: { name: 'Bicicleta', target: 120, saved: 40, peak: 40 / 120, done: false },
    goalsDone: 0,
    allowance: { amount: 20, when: 'sábado' },
    tasks: {
      weeklyMax: 15,
      trail: { need: 5, extra: 2, paid: false },
      list: [
        { id: 't1', name: 'Regar as plantas', value: 2, icon: 'plant' },
        { id: 't2', name: 'Arrumar a cama', value: 1, icon: 'bed' },
        { id: 't3', name: 'Ajudar a pôr a mesa', value: 1.5, icon: 'table' },
      ],
      done: 3,
      earned: 4.5,
      marks: [],
    },
    tips: ['Poupar hoje é brilhar amanhã!', 'Antes de trocar, pense: eu quero ou eu preciso?'],
    requests: [],
    entries: [
      { id: id(), kind: 'credit', title: 'Mesada da semana', amount: 20, date: daysAgo(1, 9, 15) },
      { id: id(), kind: 'task', title: 'Tarefa: Regar as plantas', amount: 2, date: daysAgo(2, 18, 10) },
      { id: id(), kind: 'bonus', title: 'Bônus de Paciência', amount: 5.85, date: daysAgo(3, 7, 30) },
      { id: id(), kind: 'debit', title: 'Figurinhas do álbum', amount: 12, date: daysAgo(4, 16, 40) },
    ],
    childNotes: [
      { id: id(), event: 'bonus', title: 'Bônus recebido!', body: 'Você ganhou FC 5,85 por esperar.', date: daysAgo(3, 7, 30), read: true },
    ],
    familyNotes: [],
  };
  const subs = new Set();
  const emit = (type, data) => subs.forEach((f) => f(type, data));
  const note = (list, event, title, body) => list.unshift({ id: id(), event, title, body, date: now(), read: false });
  const entry = (kind, title, amount) => state.entries.unshift({ id: id(), kind, title, amount, date: now() });
  const reserved = () => round2(state.requests.reduce((s, r) => s + r.amount, 0));
  const onGoal = () => (state.goal.done ? 0 : state.goal.saved);
  const free = () => Math.max(0, round2(state.total - reserved() - onGoal()));
  const take = (reqId) => {
    const i = state.requests.findIndex((r) => r.id === reqId);
    if (i < 0) return null;
    const [r] = state.requests.splice(i, 1);
    state.entries = state.entries.filter((e) => e.id !== r.entryId);
    return r;
  };
  const weekLeft = () => Math.max(0, round2(state.tasks.weeklyMax - state.tasks.earned));
  const mark = (markId) => state.tasks.marks.find((m) => m.id === markId);

  return {
    state,
    reserved,
    onGoal,
    free,
    weekLeft,
    /** Quanto a planta cresceu (0 a 1). Só cresce: guarda o maior ponto. */
    plant: () => state.goal.peak,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },

    save(amount) {
      const g = state.goal, missing = round2(g.target - g.saved);
      if (g.done || !(amount > 0)) return { ok: false, error: 'Escolha um valor para guardar.' };
      if (missing <= 0) return { ok: false, error: 'A meta já está completa.' };
      const value = round2(Math.min(amount, missing));
      if (value > free()) return { ok: false, error: `Você tem ${fc(free())} livres para guardar.` };
      g.saved = round2(g.saved + value);
      g.peak = Math.max(g.peak, g.saved / g.target);
      emit('save', { amount: value, reached: g.saved >= g.target });
      return { ok: true, amount: value, reached: g.saved >= g.target };
    },
    withdraw(amount) {
      const g = state.goal, value = round2(Math.min(amount, g.saved));
      if (g.done || !(value > 0)) return false;
      g.saved = round2(g.saved - value);
      emit('withdraw', { amount: value });
      return true;
    },
    /** Juntou tudo: o guardado volta a ficar livre. Ninguém é obrigado a gastar. */
    completeGoal() {
      const g = state.goal;
      if (g.done || g.saved < g.target) return false;
      g.done = true; state.goalsDone++;
      note(state.familyNotes, 'goal', 'Meta concluída', `${state.child} juntou ${fc(g.target)} para: ${g.name}.`);
      emit('goalDone', {});
      return true;
    },
    /** Meta nova depois de concluir: nasce um broto. */
    newGoal(name = 'Patins', target = 80) {
      state.goal = { name, target, saved: 0, peak: 0, done: false };
      emit('goalNew', {});
    },

    request(amount, reason = '') {
      if (!(amount > 0)) return { ok: false, error: 'O valor deve ser maior que zero.' };
      if (amount > free()) return { ok: false, error: `Você tem ${fc(free())} livres para trocar.` };
      entry('pending', 'Pedido de troca', amount);
      const r = { id: id(), amount, reason: reason.trim(), entryId: state.entries[0].id };
      state.requests.push(r);
      note(state.childNotes, 'convert', 'Pedido enviado!', `Agora é esperar a família responder sobre os ${fc(amount)}.`);
      note(state.familyNotes, 'convert', 'Novo pedido de troca', `${state.child} quer trocar ${fc(amount)}.`);
      emit('request', r);
      return { ok: true, request: r };
    },
    approve(reqId) {
      const r = take(reqId);
      if (!r) return false;
      state.total = round2(state.total - r.amount);
      entry('approved', 'Pedido de troca', r.amount);
      note(state.childNotes, 'approved', 'Troca aprovada!', `A família aprovou ${fc(r.amount)}. Combinem a entrega dos R$ ${money(r.amount)}.`);
      emit('approve', r);
      return true;
    },
    reject(reqId, reason = '') {
      const r = take(reqId);
      if (!r) return false;
      entry('rejected', 'Pedido de troca', r.amount);
      note(state.childNotes, 'rejected', 'Pedido recusado', reason.trim() || `Os ${fc(r.amount)} voltaram a ficar livres.`);
      emit('reject', r);
      return true;
    },

    markTask(taskId) {
      const t = state.tasks.list.find((x) => x.id === taskId);
      const open = state.tasks.marks.find((m) => m.taskId === taskId && m.state !== 'notyet');
      if (!t || open) return null;
      state.tasks.marks = state.tasks.marks.filter((m) => m.taskId !== taskId);
      const m = { id: id(), taskId, name: t.name, value: t.value, state: 'waiting', note: '' };
      state.tasks.marks.push(m);
      note(state.familyNotes, 'task', 'Tarefa para confirmar', `${state.child} marcou: ${t.name}.`);
      emit('mark', m);
      return m;
    },
    /** Até a família responder, a criança pode voltar atrás. */
    undoMark(markId) {
      const m = mark(markId);
      if (!m || m.state !== 'waiting') return false;
      state.tasks.marks = state.tasks.marks.filter((x) => x !== m);
      emit('undo', m);
      return true;
    },
    confirmTask(markId) {
      const m = mark(markId), tk = state.tasks;
      if (!m || m.state !== 'waiting') return 0;
      m.state = 'confirmed';
      // Nunca passa do máximo por semana, que já inclui o extra da trilha.
      const value = round2(Math.min(m.value, weekLeft()));
      let paid = value;
      if (value > 0) { state.total = round2(state.total + value); tk.earned = round2(tk.earned + value); entry('task', `Tarefa: ${m.name}`, value); }
      tk.done++;
      if (tk.done >= tk.trail.need && !tk.trail.paid) {
        tk.trail.paid = true;
        const extra = round2(Math.min(tk.trail.extra, weekLeft()));
        if (extra > 0) { state.total = round2(state.total + extra); tk.earned = round2(tk.earned + extra); entry('trail', 'Trilha da semana', extra); paid = round2(paid + extra); }
      }
      note(state.childNotes, 'bonus', 'A família confirmou!', `${m.name}: ${fc(paid)} entraram no seu saldo.`);
      emit('confirm', { amount: paid, mark: m });
      return paid;
    },
    /** "Ainda não": recado opcional. Nada é descontado, e dá para marcar de novo. */
    notYet(markId, text = '') {
      const m = mark(markId);
      if (!m || m.state !== 'waiting') return false;
      m.state = 'notyet'; m.note = text.trim();
      note(state.childNotes, 'notyet', 'Sua família pediu para olhar de novo', m.note || `${m.name}: dá para marcar de novo.`);
      emit('notyet', m);
      return true;
    },

    payBonus() {
      const paid = state.bonusNext;
      if (!(paid > 0)) return 0;
      state.total = round2(state.total + paid);
      state.bonusPaid = round2(state.bonusPaid + paid);
      state.bonusNext = 0;
      state.bonusPayments++;
      entry('bonus', 'Bônus de Paciência', paid);
      note(state.childNotes, 'bonus', 'Bônus recebido!', `Você ganhou ${fc(paid)} por esperar.`);
      emit('bonus', { amount: paid });
      return paid;
    },
    credit(amount, reason = '') {
      if (!(amount > 0)) return false;
      state.total = round2(state.total + amount);
      entry('credit', reason.trim() || 'A família adicionou', amount);
      note(state.childNotes, 'bonus', 'Você recebeu moedas!', `A família adicionou ${fc(amount)} ao seu saldo.`);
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
