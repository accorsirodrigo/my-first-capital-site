import { createEconomy, fc } from './economy.js';
import { installPager } from './pager.js';
import { icon } from './icons.js';
import { createChildPhone, createFamilyPhone } from './phones.js';

/* Quando a página da loja ou a lista de espera existir, preencha aqui e o botão aparece no final do site. */
const CTA = { url: '', label: 'Quero usar com a minha família' };

const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ---------- App ---------- */
const eco = createEconomy();
const screenEl = (label) => { const el = document.createElement('div'); el.className = 'screen'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', label); return el; };
const childEl = screenEl('Celular da criança'), familyEl = screenEl('Celular da família');
const child = createChildPhone(childEl, eco), family = createFamilyPhone(familyEl, eco);

let world = null, focus = 0, focusNow = 0, demoOn = false;
const viewH = () => world?.size.H ?? innerHeight; // altura da cena, que ignora o teclado do celular
const portrait = () => innerWidth / viewH() <= 1.1;
const done = new Set();
function mark(task) {
  if (task) done.add(task);
  let next = true;
  for (const b of document.querySelectorAll('#tasks button')) {
    const d = done.has(b.dataset.task); b.parentElement.className = d ? 'done' : next ? 'now' : ''; if (!d) next = false;
  }
}
function setFocus(i) {
  focus = i;
  for (const b of document.querySelectorAll('.who button')) { const on = +b.dataset.who === i; b.setAttribute('aria-pressed', on); if (on) b.classList.remove('ping'); }
}
let theme = null; // null = a pessoa ainda não escolheu
$('#theme').innerHTML = icon('sun', 22) + icon('moon', 20);
$('#theme').addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  $('#theme').setAttribute('aria-checked', theme === 'dark');
  child.setTheme(theme); family.setTheme(theme);
});
const later = (f, ms) => setTimeout(f, still ? 0 : ms);
const bump = (el, sel) => { const n = el.querySelector(sel); if (n) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } };
/** Moedas voam e só então a tela de destino se atualiza. */
function send(dir, count, arrive) {
  if (!world || !demoOn) return arrive();
  world.fly(dir, count, arrive);
}
const coins = (amount) => Math.min(9, Math.max(3, Math.round(amount / 8)));

const answered = () => { mark('answer'); };
eco.subscribe((type, data) => {
  plantCard();
  if (type === 'save' || type === 'withdraw' || type === 'goalDone' || type === 'goalNew') {
    if (type === 'save') { mark('save'); if (lastName === 'plant') world?.feed(Math.min(4, Math.max(2, Math.round(data.amount / 5)))); }
    if (type === 'goalDone') world?.pop(6);
    child.ui.mood = type === 'save' || type === 'goalDone' ? 'contente' : 'calmo';
    child.draw(); family.draw();
    if (type === 'save') later(() => bump(childEl, '[data-cap=goal]'), 60);
  } else if (type === 'mark') {
    mark('task'); child.draw();
    later(() => { setFocus(1); send(1, 3, () => { family.go('home'); bump(familyEl, '.task-req'); family.toast(`Bia marcou: ${data.name}`); }); }, 700);
  } else if (type === 'undo') { child.draw(); family.draw();
  } else if (type === 'confirm') {
    answered(); family.draw();
    later(() => { setFocus(0); send(-1, coins(data.amount), () => { child.go(child.ui.tab === 'tasks' ? 'tasks' : 'home'); child.toast(`A família confirmou! ${fc(data.amount)} entraram.`); }); }, 800);
  } else if (type === 'notyet') {
    answered(); family.draw();
    later(() => { setFocus(0); child.go('tasks'); }, 800);
  } else if (type === 'request') {
    mark('request'); child.draw({ keepScroll: false });
    later(() => { setFocus(1); send(1, coins(data.amount), () => { family.go('home'); bump(familyEl, '.req'); family.toast(`Bia pediu ${fc(data.amount)}`); }); }, 700);
  } else if (type === 'approve') {
    answered(); family.draw();
    later(() => { setFocus(0); send(-1, coins(data.amount), () => { child.go('home'); bump(childEl, '.big'); child.toast('A família aprovou sua troca!'); }); }, 900);
  } else if (type === 'reject') {
    answered(); family.draw();
    later(() => { setFocus(0); child.go('notes'); }, 900);
  } else if (type === 'bonus' || type === 'credit') {
    if (type === 'bonus') world?.setGround(Math.min(3, eco.state.bonusPayments));
    family.draw();
    later(() => { setFocus(0); send(-1, coins(data.amount), () => { child.go('home'); bump(childEl, '.big'); child.toast(`Você ganhou ${fc(data.amount)}!`); }); }, 900);
  } else if (type === 'tip') {
    family.draw(); child.ui.tip = 0;
    later(() => { child.go('home'); setFocus(0); bump(childEl, '.tipc'); }, 900);
  } else { child.draw(); family.draw(); }
});
document.querySelectorAll('#tasks button').forEach((b) => b.addEventListener('click', () => {
  const t = b.dataset.task;
  if (t === 'save') { child.go('home'); setFocus(0); bump(childEl, '[data-cap=goal]'); }
  if (t === 'task') { child.go('tasks'); setFocus(0); }
  if (t === 'request') { child.go('trade'); setFocus(0); childEl.querySelector('#app-amount').focus({ preventScroll: true }); }
  if (t === 'answer') {
    family.go('home'); setFocus(1);
    if (!eco.state.requests.length && !eco.state.tasks.marks.some((m) => m.state === 'waiting')) family.toast('Nada esperando ainda. Peça ou marque no outro celular.', false);
  }
}));
document.querySelectorAll('.who button').forEach((b) => b.addEventListener('click', () => setFocus(+b.dataset.who)));
mark();

/* ---------- A meta da cena da planta: a mesma do app de demonstração ---------- */
function plantCard() {
  const g = eco.state.goal, reached = !g.done && g.saved >= g.target;
  $('#plant-name').textContent = g.done ? `Meta concluída: ${g.name}` : g.name;
  $('#plant-nums').textContent = `${fc(g.done ? g.target : g.saved)} de ${fc(g.target)}`;
  $('#plant-bar').style.width = `${Math.min(100, (g.done ? 1 : g.saved / g.target) * 100)}%`;
  $('#plant-bar').parentElement.setAttribute('aria-valuenow', Math.round((g.done ? 1 : g.saved / g.target) * 100));
  const btn = $('#plant-save');
  btn.textContent = g.done ? 'Começar outra meta' : reached ? 'Concluir meta' : 'Guardar FC 10';
  $('#plant-note').textContent = g.done ? 'Os FC voltaram a ficar livres. Meta nova começa num broto.'
    : reached ? 'Juntou tudo! A planta floresceu.' : eco.free() < 1 ? 'Sem FC livres agora. Na demonstração, a família pode adicionar mais.' : `Livre para guardar: ${fc(eco.free())}`;
}
$('#plant-save').addEventListener('click', () => {
  const g = eco.state.goal;
  if (g.done) eco.newGoal(); else if (g.saved >= g.target) eco.completeGoal(); else eco.save(10);
});
plantCard();

/* ---------- Poses: onde cada coisa fica em cada parte da rolagem ---------- */
const BASE = { px: 0, py: -10, pz: 0, ps: 1, pr: 0, pa: 0, gs: 1, pl: 0.62, ax: 0, ay: -7.5, az: 0, arx: 0, ary: 0, arz: 0, as: 1, bx: 4, by: -7.5, brx: 0, bry: 0, hw: 0, c1: 0, c2: 0, c3: 0, cl: 0, st: 0, sway: 1, top: '#4fc0fa', bot: '#a5e2ff' };
function poses() {
  const { halfW: w, halfH: h } = world?.size ?? { halfW: 5, halfH: 3.15 };
  const P = portrait();
  // retrato: o celular ocupa o que sobra abaixo do texto
  const fit = (topPx) => { const free = h * 2 * (1 - topPx / viewH()) - 0.12; const s = Math.min(1.25, free / 4.5, w * 2 * 0.94 / 2.3); return { as: s, ay: -h + 0.08 + 4.5 * s / 2 }; };
  const col = Math.min(w * 0.44, 3), pink = { top: '#ffc4ea', bot: '#ffe9f8' };
  const D = fit(168), M = fit(290);
  const ph = P ? { ax: 0.05, ...M } : { ax: col, as: 1.12, ay: -0.2 };
  // retrato: porquinho + planta (3,9 unidades) cabem entre o fim do texto e o chão
  const roomy = (px, ground, max) => Math.min(max, Math.max(0.26, (h * 2 * (1 - px / viewH()) - ground) / 4));
  const gp = Math.min(1, 0.36 + w * 0.2);
  const gap = Math.max(w * 2, 3.2);
  const s2 = Math.min(1.2, (w * 1.12 - 0.55) / 4.6), bx = w - 0.32 - 1.15 * s2;
  return {
    hero: P ? { px: w * 0.32, py: -h - 2.35, ps: 1, gs: roomy(textEnd.hero, 0.65, 0.92), top: '#35b0f5', bot: '#a9e4ff', cl: 1 }
      : { px: w * 0.5, py: -4.72, ps: 1.05, top: '#35b0f5', bot: '#a9e4ff', cl: 1 },
    open: { ...pink, ...ph, py: -9.6, px: P ? 0 : w * 0.5, arx: 0.16, ary: P ? -0.72 : -0.82, hw: P ? 0.8 : 1, c1: 1, c2: 1, c3: 1, as: ph.as * 0.82, ax: P ? 0.28 : w * 0.5, ay: P ? ph.ay + 0.1 : -0.35 },
    balance: { ...pink, ...ph, arx: 0.08, ary: -0.42, c2: 1, c3: 1 },
    week: { ...pink, ...ph, arx: 0.05, ary: 0.4, c3: 1 },
    goal: { ...pink, ...ph, arx: 0.02, ary: -0.2 },
    plant: { ...(P ? { px: 0.05, py: -h - 2.25, ps: 1, gs: roomy(textEnd.plant, 0.7, 0.95) } : { px: w * 0.5, py: -4.95, ps: 1, gs: 1 }), ay: 7.5, as: ph.as, ax: ph.ax, top: '#ffd23f', bot: '#fff0a8', pl: null },
    demo: P ? { ...D, ax: -focusNow * gap, bx: gap * (1 - focusNow), by: D.ay, top: '#7a28a0', bot: '#a546cf', sway: 0 }
      : { ax: bx - 2.3 * s2 - 0.24, bx, ay: -0.2, by: -0.2, as: s2, top: '#7a28a0', bot: '#a546cf', sway: 0 },
    end: P ? { px: 0, py: -h - 1.45, ps: 0.75, gs: 0.9, ay: -9, by: -9, top: '#1f0c33', bot: '#5b2380', st: 1 }
      : { px: 0, py: -5.05, ps: 0.88, gs: 0.8, ax: -w * 0.76, bx: w * 0.76, ay: -1.4, by: -1.4, as: 0.86, ary: 0.5, bry: -0.5, arz: 0.12, top: '#1f0c33', bot: '#5b2380', st: 1 },
  };
}
const scenes = [...document.querySelectorAll('.scene')].map((el) => ({ el, pose: el.dataset.pose ?? 'hero' }));
let keys = [];
const textEnd = { hero: 0, plant: 0 }; // onde o texto termina, em px da tela
function layout() {
  const vh = viewH(), end = (el) => el.offsetTop + el.offsetHeight;
  if (world) {
    const { W, halfW, halfH } = world.size, d = poses().demo;
    root.style.setProperty('--phone-x', `${((d.ax - 1.17 * d.as) / halfW + 1) / 2 * W}px`); root.style.setProperty('--phone-y', `${(1 - (d.ay + 2.27 * d.as) / halfH) / 2 * vh}px`);
  }
  textEnd.hero = end($('#inicio .acts')); textEnd.plant = end($('#plant-card'));
  keys = scenes.flatMap(({ el, pose }) => { const a = el.offsetTop, b = Math.max(a, a + el.offsetHeight - vh); return [{ y: a, pose }, { y: b, pose }]; });
}
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => a + (b - a) * t;
const mixHex = (a, b, t) => { const q = hex(b); return `rgb(${hex(a).map((v, i) => Math.round(mix(v, q[i], t))).join()})`; };
function at(y) {
  let i = 0; while (i < keys.length - 2 && y >= keys[i + 1].y) i++;
  const a = keys[i], b = keys[i + 1], t = Math.min(1, Math.max(0, (y - a.y) / Math.max(1, b.y - a.y)));
  const all = poses(), pa = { ...BASE, ...all[a.pose] }, pb = { ...BASE, ...all[b.pose] }, out = {};
  if (pa.pl === null) pa.pl = eco.plant(); if (pb.pl === null) pb.pl = eco.plant();
  // o que está fora de cena acompanha o vizinho, sem atravessar a tela
  if (pa.ay < -7) pa.ax = pb.ax; if (pb.ay > 7) pb.ax = pa.ax;
  const e = t * t * (3 - 2 * t);
  for (const k in BASE) out[k] = k === 'top' || k === 'bot' ? mixHex(pa[k], pb[k], e) : mix(pa[k], pb[k], e);
  out.name = t < 0.5 ? a.pose : b.pose;
  return out;
}

/* ---------- Início ---------- */
// Digitando no app: o teclado do celular muda a altura e rola a página por conta própria.
// Enquanto isso a cena fica parada, e o celular sobe se o campo ficar atrás do teclado.
const editing = () => demoOn && !!document.activeElement?.closest('.screen') && document.activeElement.matches('input,textarea');
let heldY = null, lift = 0;
function keyboardLift() {
  const vv = visualViewport, el = document.activeElement;
  if (!editing() || !vv || vv.height > world.size.H - 120) return 0;
  return Math.max(0, lift + (el.closest('.sheet,.dialog') ?? el).getBoundingClientRect().bottom + 12 - (vv.offsetTop + vv.height));
}
let pager = null, needResize = false, nightAt = 0, scrollNow = scrollY, lastSky = '', lastBase = '', lastName = '', width = 0;
function resize(force) {
  if (!force && innerWidth === width && editing()) return;
  // No celular a barra do navegador some e volta, mudando a altura. O ajuste espera a rolagem parar
  // (ver frame) e recoloca a pessoa na mesma página.
  if (!force && innerWidth === width) { needResize = innerHeight !== world?.size.H; return; }
  needResize = false;
  const all = [...document.querySelectorAll('.scene,.solid')], here = all.findLast((el) => el.offsetTop <= scrollY + 200) ?? all[0];
  const into = here.matches('.solid') ? Math.max(0, scrollY - here.offsetTop) : 0;
  root.style.setProperty('--vh', `${innerHeight}px`);
  width = innerWidth; world?.resize(innerWidth, innerHeight, $('#sky').offsetHeight); layout();
  if (scrollNow > 0 || scrollY > 0) { scrollTo({ top: here.offsetTop + into, behavior: 'instant' }); scrollNow = scrollY; }
}
function frame(ms) {
  requestAnimationFrame(frame);
  const time = ms / 1000, dt = Math.min(0.05, time - (frame.t ?? time)); frame.t = time;
  if (document.hidden) return;
  if (needResize && !editing() && pager?.idle()) resize(true);
  heldY = editing() ? heldY ?? scrollY : null; const goal = heldY ?? scrollY;
  scrollNow = still ? goal : mix(scrollNow, goal, 1 - Math.exp(-9 * dt)); if (Math.abs(scrollNow - goal) < 0.3) scrollNow = goal;
  focusNow = still ? focus : mix(focusNow, focus, 1 - Math.exp(-6 * dt));
  const p = at(scrollNow), up = keyboardLift();
  lift = still ? up : mix(lift, up, 1 - Math.exp(-10 * dt)); if (lift < 0.5) lift = 0;
  root.classList.toggle('typing', up > 0);
  const rise = lift / world.size.H * world.size.halfH * 2; p.ay += rise; p.by += rise;
  if (p.name !== lastName) {
    lastName = p.name; demoOn = p.name === 'demo';
    root.classList.toggle('demo-on', demoOn);
    childEl.inert = familyEl.inert = !demoOn;
    if (['open', 'balance', 'week', 'goal'].includes(p.name) && child.ui.tab !== 'home') child.go('home');
    for (const s of scenes) s.el.classList.toggle('on', s.pose === p.name);
  }
  const box = $('#familia').getBoundingClientRect(), covered = box.top <= 0 && box.bottom >= innerHeight;
  root.classList.toggle('night', (demoOn || p.name === 'end') && !(box.top < 40 && box.bottom > 40));
  // Tema: na demo vale a escolha da pessoa. No fim, quando a noite chega, as telas se apagam sozinhas
  // (salvo escolha). Na montagem é sempre claro, igual aos cartões fotografados em assets/ui.
  const arrived = p.name === 'end' && scrollNow > keys.at(-1).y - 2;
  nightAt = arrived ? nightAt || ms : 0;
  for (const ph of [child, family]) ph.setTheme(p.name === 'demo' ? theme ?? 'light' : p.name === 'end' ? theme ?? (nightAt && ms - nightAt > 450 ? 'dark' : 'light') : 'light');
  root.classList.toggle('reading', box.top <= 20 && box.bottom >= 60);
  const sky = `linear-gradient(${p.top},${p.bot})`; if (sky !== lastSky) $('#sky').style.background = lastSky = sky;
  // a barra de navegação do Android pega a cor de fundo da página
  const base = box.top < innerHeight - 1 && box.bottom > innerHeight + 1 ? '#fff3fa' : p.bot; if (base !== lastBase) document.body.style.backgroundColor = lastBase = base;
  if (!covered) world.render(p, dt, time);
}

function noWebGL() {
  root.classList.add('no-gl'); $('#experimente .pin').append(childEl, familyEl);
  child.draw(); $('#sky').style.background = '#4fc0fa';
}

if (CTA.url) Object.assign($('#cta'), { href: CTA.url, textContent: CTA.label, hidden: false });
if (CTA.url) $('#share').classList.add('line');
$('#share').addEventListener('click', async () => {
  const url = location.href.split('#')[0];
  try { await navigator.clipboard.writeText(url); $('#share-msg').textContent = 'Link copiado. É só colar na conversa.'; } catch { $('#share-msg').textContent = 'Não deu para copiar. O link está na barra do navegador.'; }
  world?.pop(8);
});

(async () => {
  try {
    await Promise.all([document.fonts.load('40px Bagel'), document.fonts.load('700 16px Jakarta')]).catch(() => {});
    const { createWorld } = await import('./world.js');
    world = createWorld({ canvas: $('#gl'), stage: $('#stage'), childEl, familyEl, still });
  } catch (err) { console.warn('Sem WebGL, usando a versão simples.', err); return noWebGL(); }
  let saved = 0;
  const feed = () => { saved++; world.feed(1); $('#pig-count').textContent = `Você guardou FC ${saved} no cofrinho.`; };
  $('#pig-btn').addEventListener('click', feed);
  const free = (e) => !e.target.closest('a,button,input,textarea,summary,.screen,.solid,.calc,.goalbox');
  addEventListener('click', (e) => { if (free(e) && ['hero', 'plant', 'end'].includes(lastName) && world.overPig(e.clientX, e.clientY)) feed(); });
  let drag = null;
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && free(e)) drag = e.clientX; });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    world.pointer(e.clientX, e.clientY);
    if (drag !== null && !demoOn) { world.nudge((e.clientX - drag) * 0.008); drag = e.clientX; }
    document.body.style.cursor = free(e) && ['hero', 'plant', 'end'].includes(lastName) && world.overPig(e.clientX, e.clientY) ? 'pointer' : '';
  });
  addEventListener('resize', () => resize()); new ResizeObserver(layout).observe(document.body);
  pager = installPager({ sections: [...document.querySelectorAll('.scene,.solid')], still, busy: editing });
  resize(true); scrollNow = scrollY; requestAnimationFrame(frame);
  Object.assign(window, { __mfc: { eco, world } });
})();
