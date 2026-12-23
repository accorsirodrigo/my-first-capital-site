// As duas interfaces do app (criança e Família) em HTML de verdade.
// O WebGL só desenha o aparelho em volta; ver world.js.
import { icon } from './icons.js';
import { fc, money, maskAmount } from './economy.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hhmm = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const ddmm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

const KIND = {
  credit: ['addCircle', 'var(--g)', 'Crédito da Família', '+'],
  debit: ['bag', 'var(--red)', 'Débito da Família', '-'],
  bonus: ['timer', 'var(--blue)', 'Recompensa', '+'],
  pending: ['hourglass', 'var(--amber)', 'Aguardando aprovação', ''],
  approved: ['check', 'var(--g)', 'Concluída', '-'],
  rejected: ['off', 'var(--red)', 'Recusada', ''],
};
const FILTERS = [
  ['Todos', () => true],
  ['Bônus', (k) => k === 'bonus'],
  ['Conversões', (k) => ['pending', 'approved', 'rejected'].includes(k)],
  ['Em trânsito', (k) => k === 'pending'],
];
const NOTE = {
  bonus: ['sparkle', 'var(--g)'], approved: ['check', 'var(--g)'], rejected: ['cancel', 'var(--red)'], convert: ['swap', 'var(--p)'],
};

const header = (label) => `<div class="sec"><span>${label}</span><hr></div>`;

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
  const ui = { tab: 'home', modal: null, hidden: false, filter: 0 };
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
    openModal(html) { modal.innerHTML = html; modal.hidden = false; },
    closeModal() { modal.hidden = true; modal.innerHTML = ''; },
    toast(text, ok = true) {
      toastEl.textContent = text; toastEl.className = `toast on ${ok ? '' : 'neutral'}`;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2800);
    },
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

/* ---------- Celular da criança ---------- */

function childHome(ui, { state }) {
  const tip = state.tips[ui.tip % state.tips.length];
  return `<section class="card glow" data-part="balance" data-cap="balance"><div class="row"><span class="mute">Saldo total</span>
      <button class="ghost" data-do="hide" aria-label="${ui.hidden ? 'Mostrar' : 'Ocultar'} saldo">${icon(ui.hidden ? 'eyeOff' : 'eye', 20)}</button>
      <em class="tag">FIRST COIN</em></div>
      <div class="big">${ui.hidden ? 'FC ••••' : fc(state.balance)}</div></section>
    <div data-part="bonus">${header('SEU PROGRESSO')}</div>
    <section class="card line" data-part="bonus" data-cap="bonus"><span class="circ" style="color:var(--g)">${icon('hourglass', 26)}</span>
      <div class="grow"><h4>Bônus de Paciência</h4><p>Juros acumulados</p></div>
      <div class="end"><b class="green">${fc(state.bonus)}</b><small class="green">${state.bonus > 0 ? 'CRESCENDO!' : 'PAGO!'}</small></div></section>
    ${tip ? `<div data-part="tip">${header('DICAS DA FAMÍLIA')}</div>
    <button class="card line" data-part="tip" data-cap="tip" data-do="nextTip" aria-label="Próxima dica"><span class="circ">${icon('sparkle', 26)}</span>
      <div class="grow"><h4>Dica da Família</h4><p>${esc(tip)}</p></div></button>
    <div class="dots" data-part="tip">${state.tips.map((_, i) => `<i class="${i === ui.tip % state.tips.length ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
}

function childExtract(ui, { state, available }) {
  const list = state.entries.filter((e) => FILTERS[ui.filter][1](e.kind));
  let last = '';
  const rows = list.map((e) => {
    const [ic, color, status, sign] = KIND[e.kind];
    const label = dayLabel(e.date);
    const head = label === last ? '' : header(last = label);
    return `${head}<div class="tx"><span class="circ" style="color:${color}">${icon(ic, 26)}</span><div class="grow"><h4>${esc(e.title)}</h4>
      <p>${label === 'HOJE' ? `${hhmm(e.date)} • ` : ''}${status}</p></div><b class="${sign === '+' ? 'green' : ''}" ${e.kind === 'pending' ? 'style="color:var(--amber)"' : ''}>${sign ? `${sign} ` : ''}${fc(e.amount)}</b></div>`;
  }).join('');
  const bonus = state.entries.filter((e) => e.kind === 'bonus').reduce((s, e) => s + e.amount, 0);
  return `<section class="card glow"><h3>Extrato</h3><div class="row"><span class="mute">Saldo disponível</span>
      <button class="ghost" data-do="hide" aria-label="${ui.hidden ? 'Mostrar' : 'Ocultar'} saldo">${icon(ui.hidden ? 'eyeOff' : 'eye', 20)}</button></div>
      <div class="big">${ui.hidden ? 'FC ••••' : fc(available())}</div>
      <span class="pill">${icon('sparkle', 16)}+${ui.hidden ? 'FC ••••' : fc(bonus)} em bônus</span></section>
    <div class="chips">${FILTERS.map(([l], i) => `<button data-do="filter" data-v="${i}" class="${i === ui.filter ? 'on' : ''}" aria-pressed="${i === ui.filter}">${l}</button>`).join('')}</div>
    ${rows || '<p class="none">Nenhuma movimentação neste filtro.</p>'}`;
}

function childRedeem(ui, eco) {
  const { value } = maskAmount(ui.amount || '');
  const n = eco.state.requests.length;
  return `<div class="hero-ic">${icon('wallet', 44)}</div><h2>Hora do Resgate!</h2>
    <p class="lead">Você trabalhou duro para juntar suas moedas. Pronto para transformá-las em Reais?</p>
    <section class="blob"><small>Saldo disponível para resgate</small><div class="huge">${fc(eco.available())}</div></section>
    ${n ? `<div class="transit">${icon('lock', 20)}<span>${n} em trânsito: ${fc(eco.pendingTotal())}</span></div>` : ''}
    <section class="blob"><label for="app-amount">Quanto quer resgatar?</label><div class="amount"><i>FC</i>
      <input id="app-amount" inputmode="numeric" autocomplete="off" placeholder="0,00" value="${esc(ui.amount || '')}"></div>
      <div class="quick">${[10, 25, 50].map((v) => `<button data-do="quick" data-v="${v}">FC ${v}</button>`).join('')}</div></section>
    <input id="app-reason" class="reason" maxlength="120" autocomplete="off" placeholder="Para que vai usar? (opcional)" aria-label="Para que vai usar?" value="${esc(ui.reason || '')}">
    <p class="err" role="alert"></p>
    <div class="confirm"><h3>Confirmar Troca</h3><p>Você quer trocar <b class="purple" data-from>${fc(value)}</b> por <b class="green" data-to>R$ ${money(value)}</b>?</p></div>
    <button class="cta" data-do="redeem" disabled>${icon('handshake', 26)}<span>Trocar com a Família</span></button>
    <button class="text" data-do="keep">Ainda não, vou guardar mais!</button>`;
}

export function createChildPhone(root, eco) {
  const unread = () => eco.state.childNotes.filter((n) => !n.read).length;
  const render = (ui) => {
    const { state } = eco;
    if (ui.tab === 'notes') {
      return backbar('Notificações', '<button class="text" data-do="readAll">Ler todas</button>') + `<div class="scroller">${notesScreen(state.childNotes)}</div>`;
    }
    const body = { home: childHome, extract: childExtract, redeem: childRedeem }[ui.tab](ui, eco);
    const n = unread();
    return `<div data-part="bar" data-cap="bar">${topbar(state.child, `<button class="sq" data-do="tab" data-v="notes" aria-label="Notificações${n ? `, ${n} novas` : ''}">${icon('bell')}${n ? `<i class="badge">${n}</i>` : ''}</button>`)}</div>
      <div class="scroller">${body}</div>
      <nav data-part="nav" data-cap="nav" aria-label="Abas do app">${[['home', 'home', 'Início'], ['extract', 'paid', 'Extrato'], ['redeem', 'convert', 'Converter']]
        .map(([t, ic, l]) => `<button data-do="tab" data-v="${t}" class="${ui.tab === t ? 'on' : ''}" ${ui.tab === t ? 'aria-current="page"' : ''}><span>${icon(ic)}</span>${l}</button>`).join('')}</nav>`;
  };
  // Atualiza só o que depende do valor, para não recriar o <input> enquanto se digita.
  const sync = (api) => {
    const input = root.querySelector('#app-amount'); if (!input) return;
    const { text, value } = maskAmount(input.value);
    input.value = text; api.ui.amount = text;
    root.querySelector('[data-from]').textContent = fc(value);
    root.querySelector('[data-to]').textContent = `R$ ${money(value)}`;
    const over = value > eco.available();
    root.querySelector('.err').textContent = over ? `Saldo insuficiente. Disponível: ${fc(eco.available())}` : '';
    root.querySelector('.cta').disabled = !value || over;
  };
  const api = makePhone(root, eco, {
    render,
    actions: {
      tab: (a, v) => a.go(v),
      hide: (a) => { a.ui.hidden = !a.ui.hidden; a.draw(); },
      nextTip: (a) => { a.ui.tip = (a.ui.tip + 1) % eco.state.tips.length; a.draw(); },
      filter: (a, v) => { a.ui.filter = +v; a.draw(); },
      quick: (a, v) => {
        root.querySelector('#app-amount').value = `${v}00`; sync(a);
        const sc = root.querySelector('.scroller'); sc.scrollTo({ top: sc.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      },
      keep: (a) => { a.ui.amount = ''; a.ui.reason = ''; a.go('home'); },
      readAll: () => eco.readAll('child'),
      redeem: (a) => {
        const res = eco.request(maskAmount(a.ui.amount).value, a.ui.reason || '');
        if (!res.ok) { root.querySelector('.err').textContent = res.error; return; }
        a.ui.amount = ''; a.ui.reason = ''; a.draw({ keepScroll: false }); a.toast('Solicitação enviada com sucesso!');
      },
    },
  });
  api.ui.tip = 0; api.draw();
  root.addEventListener('drawn', () => sync(api));
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('#app-amount,#app-reason')) root.querySelector('.cta').click(); });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'app-amount') sync(api);
    if (e.target.id === 'app-reason') api.ui.reason = e.target.value;
  });
  return api;
}

/* ---------- Celular da Família ---------- */

const sheet = (title, body) => `<div class="sheet" role="dialog" aria-label="${title}"><h3>${title}</h3>${body}</div>`;

export function createFamilyPhone(root, eco) {
  const { state } = eco;
  const find = (v) => state.requests.find((r) => r.id === v);
  const member = () => backbar(state.child) + `<div class="scroller">
      <section class="grad"><div class="grow"><small>Saldo atual</small><div class="huge">${fc(state.balance)}</div></div>
        <button class="glass" data-do="adjust">${icon('edit', 16)}Ajustar</button></section>
      <section class="white"><h4 class="row">${icon('trend', 20)}Bônus de paciência</h4>
        <div class="row pay"><div class="grow"><div class="huge ${state.bonus ? 'green' : 'mute'}">${fc(state.bonus)}</div><p>${state.rate},0% a.m. · 1,0 mês</p></div>
        ${state.bonus ? '<button class="ok" data-do="bonus">Pagar bônus</button>' : ''}</div>
        ${state.bonus ? '' : '<p>Nenhum bônus acumulado ainda.</p>'}</section></div>`;
  const home = () => {
    const n = state.requests.length;
    return topbar('Rafa') + `<div class="scroller">
      <section class="grad col"><div class="row">${icon('house', 20)}<h3 class="grow">${esc(state.family)}</h3><span class="rate">${state.rate},0% a.m.</span></div>
        <small>Taxa de bônus de paciência</small></section>
      <h3 class="row tt">Aprovações pendentes${n ? `<i class="count">${n}</i>` : ''}</h3>
      ${n ? state.requests.map((r) => `<section class="white req"><div class="row"><h4 class="grow">${esc(state.child)}</h4><b class="purple">${fc(r.amount)}</b></div>
        ${r.reason ? `<p>Motivo: ${esc(r.reason)}</p>` : ''}<p class="row exp">${icon('clock', 14)}Expira em 7 dias</p>
        <div class="row two"><button class="ok" data-do="approve" data-v="${r.id}">Aprovar</button><button class="no" data-do="reject" data-v="${r.id}">Recusar</button></div></section>`).join('')
        : `<div class="empty small"><span class="green">${icon('ok', 40)}</span><p>Nenhuma aprovação pendente.<br>Tudo em ordem!</p></div>`}
      <h3 class="tt">Membros</h3>
      <button class="white line" data-do="tab" data-v="member"><span class="ini">${esc(state.child[0])}</span><div class="grow"><h4>${esc(state.child)}</h4><b class="purple">${fc(state.balance)}</b></div>
        <span class="role">Filho(a)</span>${icon('next', 20)}</button>
      <div class="row tt"><h3 class="grow">Dicas da Família</h3><button class="text" data-do="newTip">${icon('add', 18)}Adicionar</button></div>
      ${state.tips.map((t, i) => `<section class="white line tipm"><span class="purple">${icon('bulb', 20)}</span><p class="grow">${esc(t)}</p><button class="ghost" data-do="delTip" data-v="${i}" aria-label="Remover dica">${icon('trash', 20)}</button></section>`).join('')}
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
  const cancel = '<button class="text dark" data-do="close">Cancelar</button>';
  return makePhone(root, eco, {
    render,
    actions: {
      tab: (a, v) => a.go(v),
      close: (a) => a.closeModal(),
      readAll: () => eco.readAll('family'),
      approve: (a, v) => {
        const r = find(v); if (!r) return;
        a.openModal(`<div class="dialog" role="dialog" aria-label="Confirmar aprovação?"><h3>Confirmar aprovação?</h3><p>Aprovar a solicitação de ${esc(state.child)} de ${fc(r.amount)}?</p><p>O valor será debitado do saldo.</p>
          <div class="acts">${cancel}<button class="ok" data-do="approveYes" data-v="${v}">Aprovar</button></div></div>`);
      },
      approveYes: (a, v) => { a.closeModal(); if (eco.approve(v)) a.toast('Solicitação aprovada com sucesso!'); },
      reject: (a, v) => {
        const r = find(v); if (!r) return;
        a.openModal(`<div class="dialog" role="dialog" aria-label="Recusar solicitação?"><h3>Recusar solicitação?</h3><p>Recusar a solicitação de ${esc(state.child)} de ${fc(r.amount)}?</p>
          <input id="fam-reason" class="field" placeholder="Motivo (opcional)" aria-label="Motivo" autocomplete="off">
          <div class="acts">${cancel}<button class="darkb" data-do="rejectYes" data-v="${v}">Recusar</button></div></div>`);
      },
      rejectYes: (a, v) => { const why = root.querySelector('#fam-reason').value; a.closeModal(); if (eco.reject(v, why)) a.toast('Solicitação recusada.', false); },
      bonus: (a) => { const paid = eco.payBonus(); if (paid) a.toast(`Bônus de ${fc(paid)} pago com sucesso!`); },
      adjust: (a) => a.openModal(sheet('Adicionar saldo', `<p>Registre a mesada ou qualquer valor que queira dar para ${esc(state.child)}.</p>
        <div class="quick">${[5, 10, 20, 50].map((v) => `<button data-do="creditYes" data-v="${v}">+ FC ${v}</button>`).join('')}</div>${cancel}`)),
      creditYes: (a, v) => { a.closeModal(); eco.credit(+v, 'Mesada'); a.toast(`${fc(+v)} adicionados!`); },
      newTip: (a) => { a.openModal(sheet('Nova Dica da Família', `<p>Escreva uma mensagem de incentivo.</p>
        <textarea id="fam-tip" class="field" maxlength="200" rows="3" placeholder="Ex: Poupar hoje é brilhar amanhã!" aria-label="Dica"></textarea>
        <div class="acts">${cancel}<button class="cta mini" data-do="tipYes">Salvar</button></div>`)); },
      tipYes: (a) => { if (eco.addTip(root.querySelector('#fam-tip').value)) { a.closeModal(); a.toast('Dica salva!'); } else root.querySelector('#fam-tip').focus(); },
      delTip: (a, v) => { eco.removeTip(+v); a.toast('Dica removida.', false); },
    },
  });
}
