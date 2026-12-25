// As duas interfaces do app (criança e Família) em HTML de verdade, com as palavras do app
// (docs/glossario.md no repositório do app). O WebGL só desenha o aparelho em volta; ver world.js.
// Toda cor vem de variável em css/phones.css, para o tema escuro funcionar.
import { icon } from './icons.js';
import { coin, scene } from './art.js';
import { fc, money, maskAmount } from './economy.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hhmm = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const ddmm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ícone, cor, estado, sinal
const KIND = {
  credit: ['addCircle', 'var(--g)', 'A família adicionou', '+'],
  debit: ['bag', 'var(--red)', 'A família retirou', '-'],
  bonus: ['timer', 'var(--blue)', 'Bônus', '+'],
  task: ['check', 'var(--g)', 'A família confirmou', '+'],
  trail: ['sparkle', 'var(--g)', 'Extra da trilha', '+'],
  pending: ['hourglass', 'var(--amber)', 'Esperando a família', ''],
  approved: ['check', 'var(--g)', 'Aprovado', '-'],
  rejected: ['off', 'var(--red)', 'Recusado', ''],
};
const FILTERS = [
  ['Todos', () => true],
  ['Bônus', (k) => k === 'bonus'],
  ['Trocas', (k) => ['pending', 'approved', 'rejected'].includes(k)],
  ['Esperando a família', (k) => k === 'pending'],
];
const NOTE = {
  bonus: ['sparkle', 'var(--g)'], approved: ['check', 'var(--g)'], rejected: ['cancel', 'var(--red)'], convert: ['swap', 'var(--p)'],
  task: ['checklist', 'var(--p)'], goal: ['flag', 'var(--g)'], notyet: ['undo', 'var(--amber)'],
};
const TASK_ICON = { plant: 'plant', bed: 'bed', table: 'table' };

const header = (label) => `<div class="sec"><span>${label}</span><hr></div>`;
const bar = (p) => `<div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p * 100)}"><i style="width:${Math.min(100, p * 100)}%"></i></div>`;

function dayLabel(d) {
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(new Date()) - start(d)) / 864e5);
  return diff === 0 ? 'HOJE' : diff === 1 ? 'ONTEM' : ddmm(d);
}

function notesScreen(list) {
  const row = (n, isNew) => {
    const [ic, color] = NOTE[n.event];
    return `<article class="note ${isNew ? 'new' : ''}"><b style="color:${color}">${icon(ic, 26)}</b><div>
      <h4>${isNew ? '<i class="dot"></i>' : ''}${esc(n.title)}</h4><p>${esc(n.body)}</p></div><time>${ddmm(n.date)}</time></article>`;
  };
  const fresh = list.filter((n) => !n.read), old = list.filter((n) => n.read);
  if (!list.length) return `<div class="empty">${icon('bell', 56)}<p>Nenhuma notificação ainda!<br>Fique de olho nas novidades.</p></div>`;
  return (fresh.length ? `<h5>NOVAS</h5>${fresh.map((n) => row(n, true)).join('')}` : '')
    + (old.length ? `<h5>ANTERIORES</h5>${old.map((n) => row(n, false)).join('')}` : '');
}

/** Base comum: render por estado local + delegação de cliques em [data-do]. */
function makePhone(root, eco, { render, actions }) {
  const ui = { tab: 'home', hidden: false, filter: 0, tip: 0 };
  root.innerHTML = '<div class="status"><time></time><span></span></div><div class="view"></div><div class="modal" hidden></div><div class="toast" role="status"></div>';
  root.querySelector('.status time').textContent = hhmm(new Date());
  const view = root.querySelector('.view'), modal = root.querySelector('.modal'), toastEl = root.querySelector('.toast');
  let toastTimer;
  const api = {
    root, ui, eco,
    draw({ keepScroll = true } = {}) {
      const top = view.querySelector('.scroller')?.scrollTop ?? 0;
      view.innerHTML = render(ui, eco);
      if (keepScroll && view.querySelector('.scroller')) view.querySelector('.scroller').scrollTop = top;
      root.dispatchEvent(new CustomEvent('drawn'));
    },
    setTheme(t) { if (root.dataset.theme !== t) root.dataset.theme = t; },
    go(tab) { ui.tab = tab; api.closeModal(); api.draw({ keepScroll: false }); },
    openModal(html) { modal.innerHTML = html; modal.hidden = false; modal.querySelector('input,textarea')?.focus({ preventScroll: true }); },
    closeModal() { modal.hidden = true; modal.innerHTML = ''; },
    toast(text, ok = true) {
      toastEl.textContent = text; toastEl.className = `toast on ${ok ? '' : 'neutral'}`;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2800);
    },
    /** Dá um pulinho no elemento, para mostrar o que mudou. */
    bump(sel) { const n = root.querySelector(sel); if (n && !still()) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } },
  };
  root.addEventListener('click', (e) => {
    if (e.target === modal) return api.closeModal();
    const el = e.target.closest('[data-do]');
    if (el && !el.disabled) actions[el.dataset.do]?.(api, el.dataset.v, el);
  });
  api.setTheme('light'); api.draw();
  return api;
}

const topbar = (name, right = '') =>
  `<header class="bar"><span class="ava">${icon('person')}</span><strong>${esc(name)}</strong>${right}</header>`;
const backbar = (title, right = '') =>
  `<header class="bar"><button class="sq" data-do="tab" data-v="home" aria-label="Voltar">${icon('back')}</button><strong>${esc(title)}</strong>${right}</header>`;
const sheet = (title, body) => `<div class="sheet" role="dialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${body}</div>`;
const cancel = '<button class="text dark" data-do="close">Cancelar</button>';
const hide = (ui, v) => (ui.hidden ? 'FC ••••' : fc(v));

/* ---------- Celular da criança ---------- */

function goalCard(eco) {
  const g = eco.state.goal, p = g.saved / g.target, reached = !g.done && g.saved >= g.target;
  if (g.done) {
    return `<section class="card goal" data-part="goal" data-cap="goal"><p class="mute">Meta concluída: ${esc(g.name)}</p>
      <h4>Você juntou ${fc(g.target)}!</h4><p>Seus FC voltaram a ficar livres. Você escolhe o que fazer com eles.</p>
      <button class="cta mini" data-do="newGoal">Criar outra meta</button></section>`;
  }
  return `<section class="card goal" data-part="goal" data-cap="goal"><div class="row"><div class="grow"><p class="mute">${reached ? 'Você completou a meta!' : 'Sua meta'}</p><h4>${esc(g.name)}</h4></div>
      <p class="nums"><b>${fc(g.saved)}</b><br>de ${fc(g.target)}</p></div>${bar(p)}
    <div class="row acts2"><button class="cta mini" data-do="${reached ? 'completeGoal' : 'saveSheet'}">${reached ? 'Concluir meta' : 'Guardar na meta'}</button>
      ${reached ? '' : g.saved > 0 ? '<button class="text" data-do="withdrawSheet">Retirar da meta</button>' : ''}</div></section>`;
}

function childHome(ui, eco) {
  const { state } = eco, tip = state.tips[ui.tip % state.tips.length], tk = state.tasks;
  return `<section class="scene-card" data-part="scene" data-cap="scene">${scene({ plant: eco.plant(), ground: Math.min(3, state.bonusPayments), mood: ui.mood || 'calmo' })}</section>
    <section class="card glow" data-part="balance" data-cap="balance"><div class="row"><span class="mute">Saldo total</span>
      <button class="ghost" data-do="hide" aria-label="${ui.hidden ? 'Mostrar' : 'Ocultar'} saldo">${icon(ui.hidden ? 'eyeOff' : 'eye', 20)}</button>
      <em class="tag">FIRST COIN</em></div>
      <div class="big">${coin(30)}${hide(ui, state.total)}</div>
      <dl class="split3"><div><dt>Livre</dt><dd>${hide(ui, eco.free())}</dd></div><div><dt>Reservado</dt><dd>${hide(ui, eco.reserved())}</dd></div><div><dt>Na meta</dt><dd>${hide(ui, eco.onGoal())}</dd></div></dl></section>
    <div class="card week" data-part="week" data-cap="week">
      <button class="wrow" data-do="tab" data-v="tasks"><span class="circ">${icon('checklist', 22)}</span><div class="grow"><p class="mute">Esta semana</p><h4>Trilha: ${Math.min(tk.done, tk.trail.need)} de ${tk.trail.need}</h4></div>${icon('next', 22)}</button>
      <div class="wrow"><span class="circ">${icon('event', 22)}</span><div class="grow"><p class="mute">Próxima mesada</p><h4>${fc(state.allowance.amount)} no ${state.allowance.when}</h4></div></div>
    </div>
    ${goalCard(eco)}
    <section class="card line" data-part="bonus"><span class="circ" style="color:var(--g)">${icon('hourglass', 24)}</span>
      <div class="grow"><p class="mute">Bônus de Paciência</p><h4>Você já ganhou esperando: ${hide(ui, state.bonusPaid)}</h4>
      <p class="small">Guarde suas moedas: sua família pode pagar um bônus.</p></div></section>
    ${tip ? `${header('DICAS DA FAMÍLIA')}
    <button class="card line tipc" data-do="nextTip" aria-label="Próxima dica"><span class="circ">${icon('sparkle', 24)}</span>
      <div class="grow"><h4>Dica da Família</h4><p>${esc(tip)}</p></div></button>
    <div class="dots">${state.tips.map((_, i) => `<i class="${i === ui.tip % state.tips.length ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
}

function childTasks(ui, eco) {
  const tk = eco.state.tasks, left = Math.max(0, tk.trail.need - tk.done);
  const markOf = (t) => tk.marks.find((m) => m.taskId === t.id);
  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long' });
  const row = (t) => {
    const m = markOf(t);
    const right = !m ? `<button class="fiz" data-do="mark" data-v="${t.id}">Fiz</button>`
      : m.state === 'waiting' ? `<span class="wait">Esperando a família</span><button class="text" data-do="undo" data-v="${m.id}">Desfazer</button>`
        : m.state === 'confirmed' ? `<span class="okk">${icon('check', 18)}Confirmada</span>`
          : `<button class="fiz" data-do="mark" data-v="${t.id}">Fiz de novo</button>`;
    return `<div class="task ${m?.state || ''}"><span class="circ">${icon(TASK_ICON[t.icon], 24)}</span><div class="grow"><h4>${esc(t.name)}</h4><p>${fc(t.value)}</p>
      ${m?.state === 'notyet' ? `<p class="recado">${m.note ? `Recado da família: ${esc(m.note)}` : 'Sua família pediu para olhar de novo.'}</p>` : ''}</div><div class="tright">${right}</div></div>`;
  };
  return backbar('Tarefas') + `<div class="scroller">
    <section class="card trail"><p class="mute">Trilha da semana</p><h4>${left ? `Faça mais ${left} e ganhe mais ${fc(tk.trail.extra)}` : tk.trail.paid ? 'Trilha completa! O extra entrou.' : 'Trilha completa! Falta a família confirmar.'}</h4>
      <div class="steps">${Array.from({ length: tk.trail.need }, (_, i) => `<i class="${i < tk.done ? 'on' : ''}"></i>`).join('')}</div></section>
    ${header(`HOJE, ${today.toUpperCase()}`)}
    ${tk.list.map(row).join('')}
    <p class="calm">Tudo bem não fazer hoje.</p></div>`;
}

function childExtract(ui, eco) {
  const { state } = eco;
  const list = state.entries.filter((e) => FILTERS[ui.filter][1](e.kind));
  let last = '';
  const rows = list.map((e) => {
    const [ic, color, status, sign] = KIND[e.kind];
    const label = dayLabel(e.date);
    const head = label === last ? '' : header(last = label);
    return `${head}<div class="tx"><span class="circ" style="color:${color}">${icon(ic, 24)}</span><div class="grow"><h4>${esc(e.title)}</h4>
      <p>${label === 'HOJE' ? `${hhmm(e.date)} • ` : ''}${status}</p></div><b class="${sign === '+' ? 'green' : ''}" ${e.kind === 'pending' ? 'style="color:var(--amber)"' : ''}>${sign ? `${sign} ` : ''}${fc(e.amount)}</b></div>`;
  }).join('');
  return `<section class="card glow"><h3>Extrato</h3><div class="row"><span class="mute">Saldo total</span>
      <button class="ghost" data-do="hide" aria-label="${ui.hidden ? 'Mostrar' : 'Ocultar'} saldo">${icon(ui.hidden ? 'eyeOff' : 'eye', 20)}</button></div>
      <div class="big">${hide(ui, state.total)}</div>
      <span class="pill">${icon('sparkle', 16)}Você já ganhou esperando: ${hide(ui, state.bonusPaid)}</span></section>
    <div class="chips">${FILTERS.map(([l], i) => `<button data-do="filter" data-v="${i}" class="${i === ui.filter ? 'on' : ''}" aria-pressed="${i === ui.filter}">${l}</button>`).join('')}</div>
    ${rows || '<p class="none">Nenhuma movimentação neste filtro.</p>'}`;
}

function childTrade(ui, eco) {
  const { value } = maskAmount(ui.amount || '');
  const n = eco.state.requests.length;
  return `<div class="hero-ic">${icon('wallet', 44)}</div><h2>Hora de trocar!</h2>
    <p class="lead">Você juntou suas moedas. Quer trocar por reais?</p>
    <section class="blob"><small>Livre para trocar</small><div class="huge">${fc(eco.free())}</div>
      <p class="sub">Saldo total ${fc(eco.state.total)} · Na meta ${fc(eco.onGoal())}</p></section>
    ${n ? `<div class="transit">${icon('lock', 20)}<span>${n} ${n > 1 ? 'pedidos' : 'pedido'} esperando a família: ${fc(eco.reserved())} reservado</span></div>` : ''}
    <section class="blob"><label for="app-amount">Quanto quer trocar?</label><div class="amount"><i>FC</i>
      <input id="app-amount" inputmode="numeric" autocomplete="off" placeholder="0,00" value="${esc(ui.amount || '')}"></div>
      <div class="quick">${[10, 25, 50].map((v) => `<button data-do="quick" data-v="${v}">FC ${v}</button>`).join('')}</div></section>
    <input id="app-reason" class="reason" maxlength="120" autocomplete="off" placeholder="Para que vai usar? (opcional)" aria-label="Para que vai usar?" value="${esc(ui.reason || '')}">
    <p class="err" role="alert"></p>
    <div class="confirm"><h3>Confirmar Troca</h3><p>Você quer trocar <b class="purple" data-from>${fc(value)}</b> por <b class="green" data-to>R$ ${money(value)}</b>?</p></div>
    <button class="cta" data-do="trade" disabled>${icon('handshake', 26)}<span>Trocar com a Família</span></button>
    <button class="text" data-do="keep">Ainda não, vou guardar mais!</button>`;
}

export function createChildPhone(root, eco) {
  const unread = () => eco.state.childNotes.filter((n) => !n.read).length;
  const render = (ui) => {
    const { state } = eco;
    if (ui.tab === 'notes') return backbar('Notificações', '<button class="text" data-do="readAll">Ler todas</button>') + `<div class="scroller">${notesScreen(state.childNotes)}</div>`;
    if (ui.tab === 'tasks') return childTasks(ui, eco);
    const body = { home: childHome, extract: childExtract, trade: childTrade }[ui.tab](ui, eco);
    const n = unread();
    return `<div data-part="bar">${topbar(state.child, `<button class="sq" data-do="tab" data-v="notes" aria-label="Notificações${n ? `, ${n} novas` : ''}">${icon('bell')}${n ? `<i class="badge">${n}</i>` : ''}</button>`)}</div>
      <div class="scroller">${body}</div>
      <nav data-part="nav" data-cap="nav" aria-label="Abas do app">${[['home', 'home', 'Início'], ['extract', 'paid', 'Extrato'], ['trade', 'convert', 'Trocar']]
        .map(([t, ic, l]) => `<button data-do="tab" data-v="${t}" class="${ui.tab === t ? 'on' : ''}" ${ui.tab === t ? 'aria-current="page"' : ''}><span>${icon(ic)}</span>${l}</button>`).join('')}</nav>`;
  };
  // Atualiza só o que depende do valor, para não recriar o <input> enquanto se digita.
  const sync = (api) => {
    const input = root.querySelector('#app-amount'); if (!input) return;
    const { text, value } = maskAmount(input.value);
    input.value = text; api.ui.amount = text;
    root.querySelector('[data-from]').textContent = fc(value);
    root.querySelector('[data-to]').textContent = `R$ ${money(value)}`;
    const over = value > eco.free();
    root.querySelector('.err').textContent = over ? `Você tem ${fc(eco.free())} livres para trocar.` : '';
    root.querySelector('.cta').disabled = !value || over;
  };
  const amounts = (what, list) => `<div class="quick">${list.map((v) => `<button data-do="${what}" data-v="${v}">FC ${v}</button>`).join('')}</div>`;
  const api = makePhone(root, eco, {
    render,
    actions: {
      tab: (a, v) => a.go(v),
      close: (a) => a.closeModal(),
      hide: (a) => { a.ui.hidden = !a.ui.hidden; a.draw(); },
      nextTip: (a) => { a.ui.tip = (a.ui.tip + 1) % eco.state.tips.length; a.draw(); },
      filter: (a, v) => { a.ui.filter = +v; a.draw(); },
      saveSheet: (a) => a.openModal(sheet('Guardar na meta', `<p>Você tem ${fc(eco.free())} livres. O que você guardar continua sendo seu.</p>
        ${amounts('saveYes', [5, 10, 20])}<p class="err" role="alert"></p>${cancel}`)),
      saveYes: (a, v) => {
        const res = eco.save(+v);
        if (!res.ok) { root.querySelector('.modal .err').textContent = res.error; return; }
        a.closeModal();
      },
      withdrawSheet: (a) => a.openModal(sheet('Retirar da meta', `<p>Guardado na meta: ${fc(eco.onGoal())}. O que você retirar volta a ficar livre.</p>
        ${amounts('withdrawYes', [5, 10, 20])}${cancel}`)),
      withdrawYes: (a, v) => { a.closeModal(); eco.withdraw(+v); },
      completeGoal: () => eco.completeGoal(),
      newGoal: () => eco.newGoal(),
      mark: (a, v) => eco.markTask(v),
      undo: (a, v) => eco.undoMark(v),
      quick: (a, v) => {
        root.querySelector('#app-amount').value = `${v}00`; sync(a);
        const sc = root.querySelector('.scroller'); sc.scrollTo({ top: sc.scrollHeight, behavior: still() ? 'auto' : 'smooth' });
      },
      keep: (a) => { a.ui.amount = ''; a.ui.reason = ''; a.go('home'); },
      readAll: () => eco.readAll('child'),
      trade: (a) => {
        const res = eco.request(maskAmount(a.ui.amount).value, a.ui.reason || '');
        if (!res.ok) { root.querySelector('.err').textContent = res.error; return; }
        a.ui.amount = ''; a.ui.reason = ''; a.draw({ keepScroll: false }); a.toast('Pedido enviado! Agora é esperar a família.');
      },
    },
  });
  root.addEventListener('drawn', () => sync(api));
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('#app-amount,#app-reason')) root.querySelector('.cta').click(); });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'app-amount') sync(api);
    if (e.target.id === 'app-reason') api.ui.reason = e.target.value;
  });
  return api;
}

/* ---------- Celular da Família ---------- */

export function createFamilyPhone(root, eco) {
  const { state } = eco;
  const find = (v) => state.requests.find((r) => r.id === v);
  const member = () => {
    const g = state.goal, tk = state.tasks;
    return backbar(state.child) + `<div class="scroller">
      <section class="grad"><div class="grow"><small>Saldo total</small><div class="huge">${fc(state.total)}</div></div>
        <button class="glass" data-do="adjust">${icon('edit', 16)}Ajustar</button></section>
      <section class="white"><h4 class="row">${icon('event', 20)}Mesada</h4><p class="strong">${fc(state.allowance.amount)} toda semana, no ${state.allowance.when}</p><p>Entra sozinha. Dá para pausar quando quiser.</p></section>
      <section class="white"><h4 class="row">${icon('flag', 20)}Meta: ${esc(g.name)}</h4><p class="strong">${fc(g.done ? g.target : g.saved)} de ${fc(g.target)}</p>${bar(g.done ? 1 : g.saved / g.target)}
        <p>O guardado faz parte do saldo total. Só a criança pode retirar.</p></section>
      <section class="white"><h4 class="row">${icon('trend', 20)}Bônus de paciência</h4>
        <div class="row pay"><div class="grow"><div class="huge ${state.bonusNext ? 'green' : 'mute'}">${fc(state.bonusNext)}</div><p>${state.rate},0% a.m. · você decide quando pagar</p></div>
        ${state.bonusNext ? '<button class="ok" data-do="bonus">Pagar bônus</button>' : ''}</div>
        ${state.bonusNext ? '' : '<p>Pago! O próximo começa a contar agora.</p>'}</section>
      <section class="white"><h4 class="row">${icon('checklist', 20)}Tarefas</h4><p class="strong">Ligadas · até ${fc(tk.weeklyMax)} por semana</p><p>A mesada nunca depende de tarefa.</p></section></div>`;
  };
  const home = () => {
    const n = state.requests.length, waiting = state.tasks.marks.filter((m) => m.state === 'waiting');
    return topbar('Rafa') + `<div class="scroller">
      <section class="grad col"><div class="row">${icon('house', 20)}<h3 class="grow">${esc(state.family)}</h3><span class="rate">${state.rate},0% a.m.</span></div>
        <small>Taxa de bônus de paciência</small></section>
      <h3 class="row tt">Pedidos de troca${n ? `<i class="count">${n}</i>` : ''}</h3>
      ${n ? state.requests.map((r) => `<section class="white req"><div class="row"><h4 class="grow">${esc(state.child)}</h4><b class="purple">${fc(r.amount)}</b></div>
        ${r.reason ? `<p>Para: ${esc(r.reason)}</p>` : ''}<p class="row exp">${icon('clock', 14)}Responda em até 7 dias</p>
        <div class="row two"><button class="ok" data-do="approve" data-v="${r.id}">Aprovar</button><button class="no" data-do="reject" data-v="${r.id}">Recusar</button></div></section>`).join('')
        : `<div class="empty small"><span class="green">${icon('ok', 40)}</span><p>Nenhum pedido esperando resposta.</p></div>`}
      ${waiting.length ? `<h3 class="row tt">Tarefas para confirmar<i class="count">${waiting.length}</i></h3>
      ${waiting.map((m) => `<section class="white req task-req"><div class="row"><h4 class="grow">${esc(state.child)}: ${esc(m.name)}</h4><b class="purple">${fc(m.value)}</b></div>
        <p>Marcou hoje.</p><div class="row two"><button class="ok" data-do="confirmTask" data-v="${m.id}">Confirmar</button><button class="no" data-do="notYet" data-v="${m.id}">Ainda não</button></div></section>`).join('')}` : ''}
      <h3 class="tt">Crianças</h3>
      <button class="white line" data-do="tab" data-v="member"><span class="ini">${esc(state.child[0])}</span><div class="grow"><h4>${esc(state.child)}</h4><b class="purple">${fc(state.total)}</b></div>${icon('next', 20)}</button>
      <div class="row tt"><h3 class="grow">Dicas da Família</h3><button class="text" data-do="newTip">${icon('add', 18)}Adicionar</button></div>
      ${state.tips.map((t, i) => `<section class="white line tipm"><span class="purple">${icon('bulb', 20)}</span><p class="grow">${esc(t)}</p><button class="ghost" data-do="delTip" data-v="${i}" aria-label="Excluir dica">${icon('trash', 20)}</button></section>`).join('')}
    </div>`;
  };
  const render = (ui) => {
    if (ui.tab === 'member') return member();
    const n = state.familyNotes.filter((x) => !x.read).length;
    const body = ui.tab === 'notes'
      ? `<header class="bar"><strong>Notificações</strong><button class="text" data-do="readAll">Ler todas</button></header><div class="scroller">${notesScreen(state.familyNotes)}</div>` : home();
    return `${body}<nav class="flat" aria-label="Abas da Família">
      <button data-do="tab" data-v="home" class="${ui.tab === 'home' ? 'on' : ''}">${icon('group')}Família</button>
      <button data-do="tab" data-v="notes" class="${ui.tab === 'notes' ? 'on' : ''}">${icon(n ? 'bellFill' : 'bell')}Notificações${n ? `<i class="badge">${n}</i>` : ''}</button></nav>`;
  };
  return makePhone(root, eco, {
    render,
    actions: {
      tab: (a, v) => a.go(v),
      close: (a) => a.closeModal(),
      readAll: () => eco.readAll('family'),
      approve: (a, v) => {
        const r = find(v); if (!r) return;
        a.openModal(`<div class="dialog" role="dialog" aria-label="Aprovar o pedido?"><h3>Aprovar o pedido?</h3><p>${esc(state.child)} quer trocar ${fc(r.amount)} por R$ ${money(r.amount)}.</p><p>Os FC saem do saldo total. A entrega do dinheiro é com vocês, fora do app.</p>
          <div class="acts">${cancel}<button class="ok" data-do="approveYes" data-v="${v}">Aprovar</button></div></div>`);
      },
      approveYes: (a, v) => { a.closeModal(); if (eco.approve(v)) a.toast('Pedido aprovado!'); },
      reject: (a, v) => {
        const r = find(v); if (!r) return;
        a.openModal(`<div class="dialog" role="dialog" aria-label="Recusar o pedido?"><h3>Recusar o pedido?</h3><p>Os ${fc(r.amount)} voltam a ficar livres para ${esc(state.child)}.</p>
          <input id="fam-reason" class="field" placeholder="Recado (opcional)" aria-label="Recado" autocomplete="off">
          <div class="acts">${cancel}<button class="darkb" data-do="rejectYes" data-v="${v}">Recusar</button></div></div>`);
      },
      rejectYes: (a, v) => { const why = root.querySelector('#fam-reason').value; a.closeModal(); if (eco.reject(v, why)) a.toast('Pedido recusado.', false); },
      confirmTask: (a, v) => { const paid = eco.confirmTask(v); if (paid) a.toast(`Confirmada! ${fc(paid)} para ${state.child}.`); },
      notYet: (a, v) => a.openModal(`<div class="dialog" role="dialog" aria-label="Ainda não"><h3>Ainda não</h3><p>Nada é descontado. ${esc(state.child)} pode marcar de novo.</p>
          <input id="fam-note" class="field" placeholder="Recado (opcional)" aria-label="Recado" autocomplete="off">
          <div class="acts">${cancel}<button class="darkb" data-do="notYetYes" data-v="${v}">Enviar</button></div></div>`),
      notYetYes: (a, v) => { const t = root.querySelector('#fam-note').value; a.closeModal(); if (eco.notYet(v, t)) a.toast('Recado enviado.', false); },
      bonus: (a) => { const paid = eco.payBonus(); if (paid) a.toast(`Bônus de ${fc(paid)} pago!`); },
      adjust: (a) => a.openModal(sheet('Adicionar FC', `<p>Um presente ou um combinado fora da mesada. ${esc(state.child)} vê o motivo no extrato.</p>
        <div class="quick">${[5, 10, 20].map((v) => `<button data-do="creditYes" data-v="${v}">+ FC ${v}</button>`).join('')}</div>${cancel}`)),
      creditYes: (a, v) => { a.closeModal(); eco.credit(+v, 'Presente da família'); a.toast(`${fc(+v)} adicionados!`); },
      newTip: (a) => a.openModal(sheet('Nova Dica da Família', `<p>Escreva uma mensagem de incentivo.</p>
        <textarea id="fam-tip" class="field" maxlength="200" rows="3" placeholder="Ex: Poupar hoje é brilhar amanhã!" aria-label="Dica"></textarea>
        <div class="acts">${cancel}<button class="cta mini" data-do="tipYes">Salvar</button></div>`)),
      tipYes: (a) => { if (eco.addTip(root.querySelector('#fam-tip').value)) { a.closeModal(); a.toast('Dica salva!'); } else root.querySelector('#fam-tip').focus(); },
      delTip: (a, v) => { eco.removeTip(+v); a.toast('Dica excluída.', false); },
    },
  });
}
