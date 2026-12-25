// Arte do porquinho, da planta e da moeda First Coin. Copiada do protótipo aprovado no app
// (my-first-capital: docs/prototipos/personagem/index.html), que é arte própria em SVG.
// Regras: a planta só cresce; cinco expressões; nada triste.
const Arte = (() => {
  const TRACO = '#43203F', TERRA = '#6B3F35';
  let serie = 0;
  const g = (cls, x, extra = '') => `<g class="${cls}" ${extra}>${x}</g>`;
  const olho = (e, x, y, r, cor, brilho) => {
    const w = r * 1.35, linha = d => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${r * .62}" stroke-linecap="round"/>`;
    if (e === 'contente') return linha(`M${x - w} ${y + r * .45}Q${x} ${y - r * 1.5} ${x + w} ${y + r * .45}`);
    if (e === 'sereno') return linha(`M${x - w} ${y - r * .1}Q${x} ${y + r * 1.25} ${x + w} ${y - r * .1}`);
    const k = e === 'curioso' ? 1.22 : 1;
    return `<ellipse cx="${x}" cy="${y}" rx="${r * k * .92}" ry="${r * k * 1.08}" fill="${cor}"/><circle cx="${x + r * .3}" cy="${y - r * .42}" r="${r * .36}" fill="${brilho}"/>`;
  };
  // "piscando" fecha só o segundo olho
  const olhos = (e, ps, r, cor, brilho) => g('olhos', ps.map(([x, y], i) => olho(e === 'piscando' ? (i ? 'contente' : 'calmo') : e, x, y, r, cor, brilho)).join(''));

  /* As três direções. Quadro de 120 x 120, pés em y = 112. */
  const porquinho = (e, o) => {
    const c = 'c' + ++serie, T = `stroke="${TRACO}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"`;
    const boca = { contente: `<path d="M40 86Q53 91 66 86Q64 98 53 98Q42 98 40 86Z" fill="#8E2440" ${T}/><path d="M46 95Q53 90 60 95Q57 97 53 97Q49 97 46 95Z" fill="#FF8FA0"/>`,
      curioso: `<ellipse cx="53" cy="91" rx="4.6" ry="4.2" fill="#8E2440" ${T}/>`, sereno: `<path d="M44 88Q53 94 62 88" fill="none" ${T}/>` }[e] || `<path d="M41 86Q53 97 66 85" fill="none" ${T}/>`;
    return `<path class="rabo" d="M104 66C112 66 116 58 110 55C104 53 102 61 109 63C114 64 117 60 118 57" fill="none" stroke="${TRACO}" stroke-width="7.6" stroke-linecap="round"/><path class="rabo" d="M104 66C112 66 116 58 110 55C104 53 102 61 109 63C114 64 117 60 118 57" fill="none" stroke="#FF9C8C" stroke-width="2.6" stroke-linecap="round"/>
<g fill="#E9786E" ${T}><path d="M28 92V106Q28 111 33 111H40Q45 111 45 106V96Z"/><path d="M77 96V106Q77 111 82 111H89Q94 111 94 106V90Z"/></g>
${g('corpo', `${o.broto ? `<g transform="translate(62 28)">${planta(.12, { esc: .95 })}</g>` : ''}
<clipPath id="${c}"><path d="M60 25C88 25 107 42 107 66C107 90 87 105 60 105C33 105 13 90 13 66C13 42 32 25 60 25Z"/></clipPath>
<path d="M60 25C88 25 107 42 107 66C107 90 87 105 60 105C33 105 13 90 13 66C13 42 32 25 60 25Z" fill="#FF9C8C"/>
<g clip-path="url(#${c})"><path d="M112 40C112 78 84 98 20 94L30 112H112Z" fill="#F0837A"/><ellipse cx="33" cy="41" rx="13" ry="7" transform="rotate(-34 33 41)" fill="#FFC4B4"/></g>
<path d="M60 25C88 25 107 42 107 66C107 90 87 105 60 105C33 105 13 90 13 66C13 42 32 25 60 25Z" fill="none" ${T}/>
<path d="M53 30.5Q62 28.5 71 31" stroke="${TRACO}" stroke-width="5" stroke-linecap="round" fill="none"/>
${g('orelha esq', `<path d="M20 45C12 31 13 17 19 12C32 13 43 21 46 31C37 33 27 38 20 45Z" fill="#FF9C8C" ${T}/><path d="M22 36C18 28 18 22 21 18C28 19 34 23 37 28C31 30 26 32 22 36Z" fill="#E4606B"/>`)}
${g('orelha dir', `<path d="M77 31C82 20 95 13 107 17C114 24 115 37 107 47C104 39 99 36 95 37C92 32 85 30 77 31Z" fill="#FF9C8C" ${T}/><path d="M95 37C98 30 103 28 110 31C112 37 111 42 107 47C104 39 99 36 95 37Z" fill="#E4606B" ${T}/>`)}
<ellipse cx="25" cy="75" rx="7" ry="5" fill="#F2606E" opacity=".55"/><ellipse cx="87" cy="75" rx="8" ry="5" fill="#E24D60" opacity=".55"/>
${olhos(e, [[32, 61], [77, 61]], 6.2, '#3A1732', '#fff')}
<g class="focinho">${boca}<path d="M53 63C65 63 72 68 72 75.5C72 83 64 88 53 88C42 88 34 83 34 75.5C34 68 41 63 53 63Z" fill="#FFB9A8" ${T}/><ellipse cx="46.5" cy="75" rx="3" ry="4.4" fill="#A3364B"/><ellipse cx="59" cy="75" rx="3" ry="4.4" fill="#A3364B"/></g>`)}`;
  };

  /* A planta: um desenho só, que cresce com a meta (0 a 1). Base em 0,0, para cima. */
  function planta(p, o = {}) {
    const H = 22 + 74 * p, n = 2 + Math.round(p * 6), k = (o.esc || 1), mono = o.mono;
    const L = mono ? 'currentColor' : '#1D5B33', ponto = t => { const u = 1 - t; return [3 * u * u * t * -9 * p + 3 * u * t * t * 10 * p, -H * t]; };
    let folhas = '', flores = '';
    for (let i = 0; i < n; i++) {
      const topo = i >= n - 2, t = topo ? 1 : .2 + .72 * i / Math.max(1, n - 2), [x, y] = ponto(t), lado = i % 2 ? -1 : 1;
      const tam = (topo ? .62 + .22 * p : .6 + .52 * p - .3 * p * t), ang = topo ? -48 + 14 * (1 - p) : -14 - 26 * t;
      folhas += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(lado * tam).toFixed(3)} ${tam.toFixed(3)}) rotate(${ang.toFixed(0)})"><g class="folha"><path d="M0 0C4-15 21-20 37-9C29 8 10 12 0 0Z" fill="${mono ? L : i % 2 ? '#4FAE4B' : '#72C957'}" stroke="${L}" stroke-width="${mono ? 0 : 3 / tam}" stroke-linejoin="round"/>${mono ? '' : `<path d="M5-1Q17-7 28-7" fill="none" stroke="#2F8140" stroke-width="2.2" stroke-linecap="round"/>`}</g></g>`;
    }
    if (p >= .75) for (const [t, dx, dy, m] of [[1, 0, -9, 1], [.72, 27, -21, .78], [.6, -27, -19, .78]]) {
      const [x, y] = ponto(t), f = p >= 1;
      if (dx) flores += `<path d="M${x} ${y}Q${x + dx * .6} ${y - 2} ${x + dx} ${y + dy}" fill="none" stroke="${L}" stroke-width="3" stroke-linecap="round"/>`;
      flores += `<g transform="translate(${x + dx} ${y + dy}) scale(${m})"><g class="flor">${f ? [0, 72, 144, 216, 288].map(a => `<ellipse cy="-8.5" rx="6" ry="7.8" transform="rotate(${a})" fill="${mono ? L : '#F7A8E0'}" stroke="${mono ? L : '#7B2A73'}" stroke-width="2.4"/>`).join('') + `<circle r="5.2" fill="${mono ? 'var(--bloco)' : '#FFC94A'}" stroke="${mono ? L : '#7B2A73'}" stroke-width="2.2"/>`
        : `<path d="M0 8C-9 5-8-6 0-12C8-6 9 5 0 8Z" fill="${mono ? L : '#F7A8E0'}" stroke="${mono ? L : '#7B2A73'}" stroke-width="2.6"/>`}</g></g>`;
    }
    const caule = `M0 2C${-9 * p} ${-H * .33} ${10 * p} ${-H * .67} 0 ${-H}`;
    return `<g class="planta" transform="scale(${k})"><g class="vento"><path d="${caule}" fill="none" stroke="${L}" stroke-width="${mono ? 3.4 : 8}" stroke-linecap="round"/>${mono ? '' : `<path d="${caule}" fill="none" stroke="#5DBB4E" stroke-width="3.2" stroke-linecap="round"/>`}${folhas}${flores}</g></g>`;
  }

  /* First Coin: um F que é um broto */
  const moedaDentro = `<circle cx="32" cy="32" r="29" fill="#F6B52E" stroke="#6B3A00" stroke-width="4"/><circle cx="32" cy="32" r="21.5" fill="#FFD465" stroke="#D88C12" stroke-width="2.5"/><path d="M27 48V25" stroke="#6B3A00" stroke-width="6" stroke-linecap="round"/><path d="M27 27C27 17 36 14 46 17C44 26 36 30 27 27Z" fill="#6B3A00"/><path d="M27 39C28 32 34 30 41 32.5C39 39 33 42 27 39Z" fill="#6B3A00"/>`;

  const figura = (e = 'calmo', px = 64) => `<svg viewBox="-1 -4 124 124" width="${px}" height="${px}" aria-hidden="true">${porquinho(e, {})}</svg>`;
  const moeda = (px = 20) => `<svg class="coin" viewBox="0 0 64 64" width="${px}" height="${px}" aria-hidden="true">${moedaDentro}</svg>`;
  return { porquinho, planta, moedaDentro, moeda, figura };
})();

const margarida = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 0V-9" stroke="var(--mato)" stroke-width="2.4" stroke-linecap="round"/>${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-3.6" r="2.7" fill="#FFF6FD" transform="translate(0 -11) rotate(${a})"/>`).join('')}<circle cy="-11" r="2.3" fill="#F6B52E"/></g>`;
const tufo = (x, y) => `<path d="M${x - 5} ${y - 7}Q${x - 2} ${y - 4} ${x} ${y}Q${x} ${y - 6} ${x + 1} ${y - 10}M${x} ${y}Q${x + 2} ${y - 4} ${x + 6} ${y - 6}" fill="none" stroke="var(--mato)" stroke-width="2.4" stroke-linecap="round"/>`;
const CHAO = [[[20, 178, 0], [226, 193, 0], [340, 176, 0]], [[36, 196, 1], [322, 192, 1]], [[12, 192, 1], [204, 200, 1]], [[346, 198, 1], [284, 199, 1], [180, 172, 1]]];

/** A cena da tela inicial: o porquinho e a planta da meta. 360 x 206.
 *  plant: 0 a 1. ground: quantos Bônus de Paciência já viraram flores no chão (0 a 3). */
export function scene({ plant = 0, mood = 'calmo', ground = 0, coin = false } = {}) {
  const chao = CHAO.slice(0, ground + 1).flat().map(([x, y, f]) => (f ? margarida(x, y) : tufo(x, y))).join('');
  const queda = coin ? `<g transform="translate(214 160) scale(.42)"><g class="cai">${Arte.moedaDentro}</g></g>` : '';
  return `<svg viewBox="0 0 360 206" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 0H360V206H0Z" fill="var(--ceu)"/><circle cx="44" cy="40" r="19" fill="var(--sol)"/>
<path d="M70 206C120 128 250 126 360 150V206Z" fill="var(--morro)"/><path d="M0 170Q170 146 360 168V206H0Z" fill="var(--chao)"/>${chao}
<ellipse cx="262" cy="181" rx="27" ry="7" fill="var(--terra)"/><ellipse cx="124" cy="184" rx="50" ry="6" fill="var(--sombra)"/>
<g transform="translate(262 180) scale(1.28)">${Arte.planta(Math.max(0.02, plant))}</g><g transform="translate(56 60) scale(1.1)">${Arte.porquinho(mood, {})}</g>${queda}</svg>`;
}

export const coin = Arte.moeda;
export const pig = Arte.figura;
export const COIN_PATHS = Arte.moedaDentro;

/** A planta em vários tamanhos, lado a lado (página "Como funciona"). */
export const stages = (list) => list.map((p) => `<svg viewBox="-52 -116 104 122" aria-hidden="true">${Arte.planta(p)}</svg>`).join('');
