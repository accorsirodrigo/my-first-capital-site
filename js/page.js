// Ilustrações da página "Como funciona": a mesma arte do app (art.js), sem WebGL.
import { coin, pig, scene, stages } from './art.js';
import { icon } from './icons.js';

{
  const put = (sel, html) => document.querySelectorAll(sel).forEach((el) => { el.innerHTML = html; });
  put('[data-art=scene]', scene({ plant: 1, ground: 3, mood: 'contente' }));
  put('[data-art=coin]', coin(84));
  put('[data-art=pig]', pig('contente', 120));
  put('[data-art=stages]', stages([0.1, 0.35, 0.6, 0.8, 1]));
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon, 26); });
}
