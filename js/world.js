// Mundo 3D: planeta, porquinho, planta, pilhas de moedas e os dois celulares.
//
// Ordem das camadas: céu (CSS) < telas do app (HTML via CSS3DRenderer) < canvas WebGL.
// O canvas fica POR CIMA das telas e "fura" um retângulo transparente no lugar do visor
// (material com alpha 0 e NoBlending que ainda escreve profundidade). Assim o app é HTML
// clicável e, mesmo assim, as moedas passam na frente dele e saem de dentro da tela.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/CSS3DRenderer.js';
import { UI_PARTS } from './ui-parts.js';
import { COIN_PATHS } from './art.js';

const { clamp, lerp, damp } = THREE.MathUtils;
const INK = '#43203f', LEAF_INK = '#1d5b33', PLUM = '#2e1530'; // traço do porquinho do app
const FOV = 35, CAM = 10;
export const VIEW_H = 2 * CAM * Math.tan((FOV / 2) * Math.PI / 180);
const S = 4.3 / 740; // px do app -> unidades do mundo
export const PHONE = { w: 360 * S + 0.2, h: 740 * S + 0.2 };
const back = (t) => { t = clamp(t, 0, 1); return t === 0 ? 0 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; };
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const ramp = new THREE.DataTexture(new Uint8Array([150, 205, 255, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
const flat = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
const inkCache = {};
/** Contorno por casco invertido: empurra os vértices na direção da normal. */
function ink(color = INK, w = 0.035) {
  return inkCache[color + w] ??= Object.assign(flat(color, { side: THREE.BackSide }), {
    onBeforeCompile: (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); },
    customProgramCacheKey: () => `ink${w}`,
  });
}
function part(parent, geo, mat, { at = [0, 0, 0], rot = [0, 0, 0], line = ink() } = {}) {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.set(...rot);
  g.add(new THREE.Mesh(geo, mat)); if (line) g.add(new THREE.Mesh(geo, line));
  parent.add(g); return g;
}
const ball = (x, y, z, n = 28) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(x, y, z);

function rounded(w, h, r, Cls = THREE.Shape) {
  const s = new Cls(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
/** Placa arredondada; frente em z=0, corpo para trás. */
const slab = (w, h, r, d, hole) => {
  const s = rounded(w, h, r); if (hole) s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d);
};
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- Moeda ---------- */
const coinGeo = new THREE.CylinderGeometry(1, 1, 0.3, 36);
const coinHull = new THREE.CylinderGeometry(1.13, 1.13, 0.52, 36);
let coinMats;
function makeCoinMats() {
  // A face da moeda é o mesmo desenho do app (art.js), pintado num canvas quando a imagem carrega.
  const cap = canvasTex(256, 256, (g) => { g.fillStyle = '#f6b52e'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); });
  const img = new Image();
  img.onload = () => { const c = cap.image.getContext('2d'); c.clearRect(0, 0, 256, 256); c.drawImage(img, 0, 0, 256, 256); cap.needsUpdate = true; };
  img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256">${COIN_PATHS}</svg>`)}`;
  cap.center.set(0.5, 0.5); cap.rotation = Math.PI / 2;
  coinMats = [toon('#e89a1c'), toon('#fff', { map: cap }), toon('#fff', { map: cap })];
}
function makeCoin(r = 0.2) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(coinGeo, coinMats), new THREE.Mesh(coinHull, flat(INK, { side: THREE.BackSide }))); g.scale.setScalar(r); return g;
}

/* ---------- Planta ---------- */
function makeLeaf() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.42, 0.12, 0.5, 0.62, 0, 1.08); s.bezierCurveTo(-0.5, 0.62, -0.42, 0.12, 0, 0);
  const bend = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (p.getY(i) - 0.3) ** 2 * 0.28 + Math.abs(p.getX(i)) * 0.18); geo.computeVertexNormals(); return geo; };
  const geo = bend(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }));
  const hull = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.085, bevelThickness: 0.07, bevelSegments: 1, curveSegments: 14 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, toon('#8fd13f', { side: THREE.DoubleSide })), new THREE.Mesh(bend(hull), flat(LEAF_INK, { side: THREE.BackSide })));
  const rib = (a, b, r) => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 6, r, 5);
  const m = flat('#4a9e33');
  for (const q of [rib([0, 0, 0.09], [0, 0.88, 0.09], 0.02), rib([0, 0.3, 0.09], [0.2, 0.52, 0.09], 0.014), rib([0, 0.42, 0.09], [-0.2, 0.66, 0.09], 0.014)]) g.add(new THREE.Mesh(bend(q), m));
  return g;
}
function makePlant() {
  const g = new THREE.Group(), V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const defs = [ // curva, início e fim do crescimento, tamanho e ângulo da folha
    [[V(0, 0), V(0.03, 0.55), V(-0.03, 1.1), V(0.02, 1.62)], 0, 0.6, 0.8, 0, 0.085],
    [[V(0.02, 0.35), V(-0.25, 0.55, 0.1), V(-0.62, 0.66, 0.16)], 0.22, 0.6, 0.72, 1.35, 0.055],
    [[V(0.02, 0.45), V(0.3, 0.66, 0.1), V(0.66, 0.78, 0.16)], 0.32, 0.72, 0.74, -1.25, 0.055],
    [[V(0, 0.8), V(-0.25, 1.1), V(-0.55, 1.34)], 0.46, 0.86, 0.8, 0.85, 0.055],
    [[V(0, 0.95), V(0.26, 1.22), V(0.58, 1.44)], 0.58, 1, 0.8, -0.85, 0.055],
  ];
  const stems = defs.map(([pts, a, b, size, rz, r]) => {
    const curve = new THREE.CatmullRomCurve3(pts), n = 24;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, n, r, 8), toon('#5fb23a'));
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, n, r + 0.035, 8), flat(LEAF_INK, { side: THREE.BackSide }));
    const leaf = makeLeaf(); leaf.rotation.z = rz; g.add(tube, line, leaf);
    return { curve, a, b, size, rz, n, tube, line, leaf };
  });
  const petal = ball(0.075, 0.1, 0.035, 14), pMat = toon('#f7a8e0'), pInk = ink('#7b2a73', 0.018);
  const blooms = [0, 3, 4].map((si) => {
    const f = new THREE.Group(), bud = part(f, ball(0.07, 0.11, 0.07, 14), pMat, { line: pInk });
    const open = new THREE.Group(); f.add(open);
    for (let k = 0; k < 5; k++) { const pg = part(open, petal, pMat, { line: pInk, rot: [0, 0, k * Math.PI * 0.4] }); pg.children.forEach((m) => m.position.y = 0.09); }
    part(open, ball(0.06, 0.06, 0.05, 14), toon('#ffc94a'), { at: [0, 0, 0.03], line: pInk });
    g.add(f); f.visible = false;
    return { f, bud, open, stem: stems[si] };
  });
  return {
    group: g,
    set(k, t) {
      for (const [i, s] of stems.entries()) {
        const p = clamp((k - s.a) / (s.b - s.a), 0, 1), seg = Math.ceil(p * s.n);
        for (const m of [s.tube, s.line]) { m.visible = p > 0; m.geometry.setDrawRange(0, seg * 8 * 6); }
        s.leaf.visible = p > 0; s.curve.getPoint(seg / s.n, s.leaf.position);
        s.leaf.scale.setScalar(Math.max(0.001, s.size * (0.3 * smooth(p * 6) + 0.7 * back((p - 0.45) / 0.55))));
        s.leaf.rotation.z = s.rz + Math.sin(t * 1.4 + i * 1.7) * 0.06; s.leaf.rotation.y = Math.sin(t * 0.9 + i) * 0.16;
      }
      for (const [i, b] of blooms.entries()) {
        const on = k >= 0.75; b.f.visible = on;
        if (!on) continue;
        b.stem.curve.getPoint(1, b.f.position); b.f.position.y += 0.1 + i * 0.02; b.f.position.z += 0.1;
        const full = clamp((k - 0.97) / 0.03, 0, 1);
        b.bud.visible = full < 0.5; b.open.visible = full >= 0.5;
        b.f.scale.setScalar(full >= 0.5 ? 0.7 + 0.5 * back(full) : 0.5 + 0.5 * back((k - 0.75) / 0.1));
        b.f.rotation.z = Math.sin(t * 1.2 + i) * 0.1;
      }
      g.rotation.z = Math.sin(t * 0.8) * 0.02;
    },
  };
}

/* ---------- Porquinho ---------- */
function makePig() {
  const pig = new THREE.Group(), skin = toon('#ff9c8c'), inner = flat('#e4606b'), leg = toon('#e9786e');
  part(pig, ball(0.92, 0.82, 0.8, 44), skin, { at: [0, 0.95, 0] });
  part(pig, ball(0.2, 0.11, 0.05), flat('#ffc4b4'), { at: [-0.52, 1.42, 0.5], rot: [-0.3, -0.5, 0.6], line: null });
  const earGeo = new THREE.ConeGeometry(0.3, 0.55, 24).scale(1, 1, 0.42), earIn = new THREE.ConeGeometry(0.18, 0.34, 20).scale(1, 1, 0.3);
  for (const x of [-1, 1]) {
    part(pig, new THREE.CapsuleGeometry(0.17, 0.18, 6, 14), leg, { at: [x * 0.42, 0.2, 0.3] });
    part(pig, new THREE.CapsuleGeometry(0.17, 0.18, 6, 14), leg, { at: [x * 0.42, 0.2, -0.3] });
    const ear = part(pig, earGeo, skin, { at: [x * 0.56, 1.66, 0.06], rot: [-0.2, 0, -x * 0.62] });
    const ei = new THREE.Mesh(earIn, inner); ei.position.set(0, -0.05, 0.08); ear.add(ei);
    part(pig, ball(0.095, 0.115, 0.05), flat('#3a1732'), { at: [x * 0.36, 1.1, 0.71], rot: [0, x * 0.42, 0], line: null });
    part(pig, ball(0.034, 0.036, 0.02, 12), flat('#fff'), { at: [x * 0.36 + 0.03, 1.15, 0.76], line: null });
    part(pig, ball(0.14, 0.085, 0.03), flat('#f2788a'), { at: [x * 0.62, 0.82, 0.5], rot: [0, x * 0.78, 0], line: null });
    part(pig, ball(0.042, 0.068, 0.03, 12), flat('#a3364b'), { at: [x * 0.1, 0.84, 0.95], line: null });
  }
  part(pig, ball(0.34, 0.24, 0.17), toon('#ffb9a8'), { at: [0, 0.84, 0.8] });
  part(pig, new THREE.TorusGeometry(0.13, 0.024, 6, 18, Math.PI * 0.8), flat(INK), { at: [0, 0.6, 0.73], rot: [0.5, 0, Math.PI * 1.1], line: null });
  // a fenda do cofrinho, em cima, por onde entram as moedas
  part(pig, new THREE.CapsuleGeometry(0.045, 0.32, 4, 10), flat(INK), { at: [0, 1.755, 0.08], rot: [-0.2, 0, Math.PI / 2], line: null });
  const tail = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.62) * 0.1, Math.sin(i * 0.62) * 0.1 + i * 0.008, -i * 0.018)));
  part(pig, new THREE.TubeGeometry(tail, 40, 0.035, 7), skin, { at: [0.3, 1.0, -0.78], line: ink(INK, 0.026) });
  const plant = makePlant(); plant.group.position.set(0, 1.72, -0.14); plant.group.scale.setScalar(0.92); pig.add(plant.group);
  const hit = new THREE.Mesh(ball(1, 1, 1.15, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1; pig.add(hit);
  return { group: pig, plant, hit };
}

/* ---------- Planeta ---------- */
const R = 3;
function makePlanet() {
  const g = new THREE.Group();
  const map = canvasTex(2048, 1024, (c, w, h) => {
    c.fillStyle = '#a2d84c'; c.fillRect(0, 0, w, h);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const blob = (x, y, r, col) => { for (const o of [-w, 0, w]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = r * (1 + 0.2 * Math.sin(a * 3 + x) + 0.13 * Math.sin(a * 5 + y)); c.lineTo(o + x + Math.cos(a) * q * 1.5, y + Math.sin(a) * q); } c.fill(); } };
    for (let i = 0; i < 13; i++) { const x = rnd() * w, y = 300 + rnd() * 600, r = 60 + rnd() * 70; blob(x, y, r + 13, '#5e9f34'); blob(x, y, r, i % 3 ? '#2aa6a0' : '#a6673a'); }
    for (let i = 0; i < 60; i++) { c.fillStyle = '#c3ea70'; c.beginPath(); c.ellipse(rnd() * w, 60 + rnd() * 800, 16, 7, 0, 0, 7); c.fill(); }
  });
  const ground = new THREE.SphereGeometry(R, 72, 48);
  part(g, ground, toon('#fff', { map }), { line: ink(LEAF_INK, 0.05), rot: [0.1, 2.2, 0] });
  const pivot = new THREE.Group(); g.add(pivot);
  pivot.add(new THREE.Mesh(new THREE.SphereGeometry(R + 0.012, 32, 6, 0, 7, 0, 0.36), flat('#2f7d2c', { transparent: true, opacity: 0.45 })));
  for (const [x, z, s, r] of [[-1, -0.35, 0.95, 0.75], [-1.3, 0.1, 0.62, 1.15], [1.02, -0.4, 0.95, -0.75], [1.35, 0.05, 0.62, -1.15]]) {
    const l = makeLeaf(); l.position.set(x * 0.92, Math.sqrt(R * R - x * x - z * z) - 0.08, z); l.rotation.z = r; l.scale.setScalar(s); pivot.add(l);
  }
  // Margaridas no chão: cada Bônus de Paciência pago acende um grupo (até três), como no app.
  const petal = ball(0.05, 0.08, 0.02, 10), white = toon('#fff6fd'), mid = toon('#f6b52e');
  const daisies = [[[-0.7, 0.35], [0.85, 0.3]], [[-1.15, 0.05], [1.2, 0.1], [0.4, 0.55]], [[-0.35, 0.62], [1.45, -0.2], [-1.5, -0.15]]].map((grp) => grp.map(([x, z]) => {
    const d = new THREE.Group(), y = Math.sqrt(R * R - x * x - z * z);
    d.position.set(x, y, z); d.lookAt(0, 0, 0); d.rotateX(-Math.PI / 2);
    const head = new THREE.Group(); head.position.y = 0.16; head.rotation.x = 0.9; d.add(head);
    for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(petal, white); m.position.set(Math.sin(k * 1.257) * 0.07, Math.cos(k * 1.257) * 0.07, 0); m.rotation.z = -k * 1.257; head.add(m); }
    head.add(new THREE.Mesh(ball(0.04, 0.04, 0.03, 10), mid));
    d.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5).translate(0, 0.08, 0), toon('#4c9440'))));
    d.visible = false; d.scale.setScalar(0.001); pivot.add(d); return d;
  }));
  let shown = 0;
  return {
    group: g, pivot,
    setGround(n) { shown = n; },
    update(dt, still) {
      daisies.forEach((grp, gi) => grp.forEach((d) => {
        const goal = gi < shown ? 1 : 0, s = still ? goal : damp(d.scale.x, goal, 6, dt);
        d.scale.setScalar(Math.max(0.001, s)); d.visible = s > 0.01;
      }));
    },
  };
}

/* ---------- Celular ---------- */
function makePhone(el, color, parts) {
  const g = new THREE.Group(), w = 360 * S, h = 740 * S, r = 44 * S, B = 0.1;
  const layers = {}; const layer = (n) => { const l = new THREE.Group(); g.add(l); return layers[n] = l; };
  const box = (l, bw, bh, br, d, mat, z, o = 0.045, hole) => {
    const m = new THREE.Mesh(slab(bw, bh, br, d, hole), mat); m.position.z = z;
    const k = new THREE.Mesh(slab(bw + o * 2, bh + o * 2, br + o, d + o * 2), flat(PLUM, { side: THREE.BackSide })); k.position.z = z + o; l.add(m, k); return m;
  };
  // visor: furo no canvas + painel atrás
  const front = layer('screen');
  const hole = new THREE.Mesh(new THREE.ShapeGeometry(rounded(w, h, r), 12), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: false, blending: THREE.NoBlending }));
  hole.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor = vec4(0.0); }'); };
  front.add(hole); const panel = new THREE.Mesh(slab(w + 0.03, h + 0.03, r, 0.03), flat('#5a3a5c')); panel.position.z = -0.012; front.add(panel);
  const css = new CSS3DObject(el); css.matrixAutoUpdate = false; // posicionado em placeScreens()
  // moldura
  const frame = layer('frame');
  frame.add(new THREE.Mesh(slab(w + B * 2, h + B * 2, r + B, 0.12, rounded(w - 0.012, h - 0.012, r, THREE.Path)), toon(PLUM))); frame.children[0].position.z = 0.03;
  const rim = new THREE.Mesh(slab(w + B * 2 + 0.05, h + B * 2 + 0.05, r + B + 0.025, 0.09, rounded(w + B * 2 - 0.03, h + B * 2 - 0.03, r + B, THREE.Path)), toon(color)); rim.position.z = 0.02; frame.add(rim);
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), flat(PLUM)); cam.position.set(0, h / 2 - 0.13, 0.012); frame.add(cam);
  // miolo: placa, bateria "paciência" e uma moeda
  const board = layer('board');
  box(board, w * 0.94, h * 0.95, 0.2, 0.04, toon('#8930b0'), -0.12);
  box(board, w * 0.6, h * 0.42, 0.12, 0.08, toon('#ffcf3f'), -0.03, 0.035).position.y = -h * 0.17; board.children.at(-1).position.y = -h * 0.17;
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.6), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(620, 240, (c) => { c.font = '92px Bagel, sans-serif'; c.fillStyle = PLUM; c.textAlign = 'center'; c.fillText('movido a', 310, 95); c.fillText('paciência', 310, 185); }) }));
  tag.rotation.z = Math.PI / 2; tag.position.set(0, -h * 0.17, -0.02); board.add(tag);
  const core = makeCoin(0.42); core.position.set(-0.32, h * 0.27, -0.03); core.rotation.x = Math.PI / 2; board.add(core);
  for (const [x, y, c] of [[0.5, 0.33, '#4fc0fa'], [0.5, 0.2, '#8fd13f']]) { const q = box(board, 0.42, 0.42, 0.08, 0.06, toon(c), -0.05, 0.03); q.position.x = x; q.position.y = h * y; const k = board.children.at(-1); k.position.x = x; k.position.y = h * y; }
  // tampa traseira
  const shell = layer('shell');
  box(shell, w + B * 2, h + B * 2, r + B, 0.17, toon(color), -0.09);
  const eye = new THREE.Mesh(coinGeo, toon(PLUM)); eye.scale.set(0.22, 0.2, 0.22); eye.rotation.x = Math.PI / 2; eye.position.set(0.62, h / 2 - 0.35, -0.28); shell.add(eye);

  const cards = parts.map((p, i) => {
    const c = new THREE.Group(), pw = p.w * S, ph = p.h * S, rr = Math.min(p.r * S, ph / 2 - 0.001);
    const tex = new THREE.TextureLoader().load(p.src); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); face.position.z = 0.004;
    const m = slab(pw, ph, rr, 0.07);
    const body = new THREE.Mesh(m, toon(p.color)); const line = new THREE.Mesh(slab(pw + 0.06, ph + 0.06, rr + 0.03, 0.11), flat(PLUM, { side: THREE.BackSide })); line.position.z = 0.02;
    c.add(body, line, face); g.add(c);
    return { ...p, i, group: c, home: new THREE.Vector3((p.x + p.w / 2 - 180) * S, (370 - p.y - p.h / 2) * S, 0) };
  });
  return {
    group: g, css, el, front,
    explode(hw, docks, t) {
      layers.frame.position.z = hw * 0.45; layers.board.position.z = -hw * 0.75; layers.shell.position.z = -hw * 1.5;
      layers.board.visible = hw > 0.002;
      for (const c of cards) {
        const e = docks[c.stage], docked = e < 0.004;
        c.group.visible = !docked; el.classList.toggle(`hide-${c.name}`, !docked);
        const k = smooth(e);
        c.group.position.set(c.home.x + c.drift[0] * k, c.home.y + c.drift[1] * k + Math.sin(t * 1.1 + c.i * 2) * 0.05 * k, 0.012 + c.drift[2] * k);
        c.group.rotation.set(0.1 * k * Math.sin(t * 0.7 + c.i), 0.16 * k * Math.cos(t * 0.6 + c.i), c.drift[3] * k);
      }
    },
  };
}

function makeClouds() {
  const g = new THREE.Group(), geo = ball(1, 1, 0.6, 18), m = flat('#fff'), shade = flat('#cfeaff');
  g.userData.items = [[-4.9, 2.5, -3, 0.42], [0.2, 2.9, -5, 0.6], [6, 1.7, -4, 0.7], [-1.2, -3.2, -4, 0.5], [-6, -3.6, -5, 0.8]].map(([x, y, z, s], i) => {
    const c = new THREE.Group();
    for (const [a, b, r] of [[0, 0.1, 1], [-1.05, -0.2, 0.7], [1.1, -0.15, 0.76], [0.45, 0.35, 0.72]]) {
      const q = new THREE.Mesh(geo, m); q.position.set(a, b, 0.1); q.scale.setScalar(r); const w = new THREE.Mesh(geo, shade); w.position.set(a, b - 0.17, -0.5); w.scale.setScalar(r); c.add(q, w);
    }
    c.position.set(x, y, z); c.scale.setScalar(s); g.add(c); return { c, x, y, i };
  });
  return g;
}

/* ---------- Montagem ---------- */
export function createWorld({ canvas, stage, childEl, familyEl, still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  makeCoinMats();
  const css = new CSS3DRenderer(); stage.append(css.domElement);
  // Ao focar um campo o navegador rola qualquer ancestral com overflow:hidden, e a tela sairia
  // de trás da moldura. `clip` não rola; o listener cobre navegadores sem suporte a `clip`.
  css.domElement.style.overflow = 'clip';
  stage.addEventListener('scroll', (e) => { if (!e.target.closest('.scroller,.chips,textarea,input')) e.target.scrollTo(0, 0); }, true);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60); camera.position.z = CAM;
  const sun = new THREE.DirectionalLight('#fff', 2.3); sun.position.set(-4, 6, 7); scene.add(sun, new THREE.HemisphereLight('#fff', '#d9c6ff', 1.35));
  const planet = makePlanet(), pig = makePig(), clouds = makeClouds();
  pig.group.position.y = R - 0.03; planet.pivot.add(pig.group); scene.add(planet.group, clouds);
  const A = makePhone(childEl, '#3f9cf2', UI_PARTS), B = makePhone(familyEl, '#ffc93a', []); scene.add(A.group, B.group);
  // As telas HTML vivem numa cópia da cena ampliada para px (1 unidade = zoom px). A imagem é a mesma,
  // mas a escala do elemento fica perto de 1. Com a escala original (0,006) o Chrome engrossa o cursor
  // de texto para compensar e ele vira um bloco preto de mais de 100 px sobre o campo.
  const cssScene = new THREE.Scene(), cssCamera = new THREE.PerspectiveCamera(), toPx = new THREE.Matrix4(), toUnits = new THREE.Matrix4().makeScale(S, S, S);
  cssScene.add(A.css, B.css);
  const placeScreens = () => {
    const zoom = H / VIEW_H; toPx.makeScale(zoom, zoom, zoom);
    cssCamera.copy(camera); cssCamera.clearViewOffset(); cssCamera.position.multiplyScalar(zoom); cssCamera.updateMatrixWorld();
    for (const ph of [A, B]) { ph.css.matrix.multiplyMatrices(toPx, ph.front.matrixWorld).multiply(toUnits); ph.css.matrixWorldNeedsUpdate = true; }
  };
  const starPos = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) starPos.set([(Math.sin(i * 91.7) * 43758.5 % 1) * 13, (Math.sin(i * 47.3) * 24634.6 % 1) * 6.5, -4], i * 3);
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: '#ffe9a8', size: 0.055, transparent: true })); scene.add(stars);
  const spare = [], loose = [];
  const spawn = (r) => { const c = spare.pop() ?? makeCoin(); c.scale.setScalar(r); c.visible = true; scene.add(c); return c; };
  const drop = (c) => { scene.remove(c); spare.push(c); };
  const mouse = new THREE.Vector2(), look = new THREE.Vector2(), ray = new THREE.Raycaster(), v = new THREE.Vector3();
  let W = 1, H = 1, full = 1, dpr = 1, hop = 0, spin = 0, plantK = still ? 1 : 0, slow = 0, last = 0;

  const world = {
    get size() { return { W, H, halfW: VIEW_H / 2 * W / H, halfH: VIEW_H / 2 }; },
    /** h: altura da cena. fullH: altura máxima da tela (sem a barra do navegador); o canvas cobre o que sobra embaixo. */
    resize(w, h, fullH = h) { W = w; H = h; full = Math.max(h, fullH); dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75); renderer.setPixelRatio(dpr); renderer.setSize(w, full); css.setSize(w, h); camera.aspect = w / h; camera.setViewOffset(w, h, 0, 0, w, full); },
    pointer(x, y) { mouse.set(x / W * 2 - 1, 1 - y / H * 2); },
    overPig(x, y) { ray.setFromCamera(v.set(x / W * 2 - 1, 1 - y / full * 2, 0), camera); return ray.intersectObject(pig.hit).length > 0; },
    nudge(dx) { spin += dx; },
    setGround: (n) => planet.setGround(n),
    /** Moedas saltando do porquinho. */
    pop(n = 3) {
      if (still) return; hop = 1; pig.group.localToWorld(v.set(0, 2, 0.4));
      for (let i = 0; i < n; i++) { const c = spawn(0.15 + Math.random() * 0.06); c.position.copy(v); loose.push({ c, vx: (Math.random() - 0.5) * 3.4, vy: 3.6 + Math.random() * 2, vz: 1 + Math.random() * 1.6, t: 0 }); }
    },
    /** Moedas caindo na fenda do porquinho, ao guardar na meta. */
    feed(n = 3) {
      if (still) return;
      pig.group.localToWorld(v.set(0, 1.8, 0.08)); const slot = v.clone();
      for (let i = 0; i < n; i++) { const c = spawn(0.17); c.position.set(slot.x + (i - (n - 1) / 2) * 0.05, slot.y + 2.4 + i * 0.5, slot.z); c.rotation.set(Math.PI / 2, 0, 0); loose.push({ c, slot, drop: true, delay: i * 0.12, t: 0 }); }
    },
    /** Moedas de um celular ao outro. dir 1 = criança -> Família. */
    fly(dir, count, done) {
      if (still) return done();
      const [from, to] = dir > 0 ? [A, B] : [B, A];
      for (let i = 0; i < count; i++) { const c = spawn(0.01); loose.push({ c, from, to, delay: i * 0.09, off: (i - (count - 1) / 2) * 0.16, t: 0, done: i === 0 ? done : null }); }
    },
    render(p, dt, time) {
      const t = still ? 0 : time;
      look.x = damp(look.x, still ? 0 : mouse.x, 4, dt); look.y = damp(look.y, still ? 0 : mouse.y, 4, dt);
      camera.position.set(look.x * 0.35 * p.sway, look.y * 0.2 * p.sway, CAM); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();

      planet.group.position.set(p.px, p.py, p.pz); planet.group.scale.setScalar(p.ps); planet.group.rotation.set(0, look.x * 0.06, p.pr); planet.pivot.rotation.z = p.pa;
      planet.group.visible = p.py > -9.5;
      hop = Math.max(0, hop - dt * 1.7); const j = Math.sin(hop * Math.PI), sq = hop > 0 ? Math.sin(hop * Math.PI * 3) * 0.09 * hop : Math.sin(t * 2.2) * 0.008;
      pig.group.position.y = R - 0.03 + j * 0.5; pig.group.scale.set(p.gs * (1 - sq), p.gs * (1 + sq), p.gs * (1 - sq));
      pig.group.rotation.y = -0.22 + look.x * 0.35;
      plantK = still ? p.pl : damp(plantK, p.pl, 2.2, dt); pig.plant.set(plantK, t);
      planet.update(dt, still);

      spin = damp(spin, 0, 1.6, dt);
      A.group.position.set(p.ax, p.ay + Math.sin(t * 0.9) * 0.05 * p.sway, p.az); A.group.scale.setScalar(p.as); A.group.rotation.set(p.arx - look.y * 0.06 * p.sway, p.ary + look.x * 0.14 * p.sway + spin, p.arz);
      B.group.position.set(p.bx, p.by + Math.sin(t * 0.9 + 1) * 0.05 * p.sway, p.az); B.group.scale.setScalar(p.as); B.group.rotation.set(p.brx - look.y * 0.06 * p.sway, p.bry + look.x * 0.14 * p.sway, -p.arz);
      for (const [ph, x, y] of [[A, p.ax, p.ay], [B, p.bx, p.by]]) { const vis = Math.abs(y) < 6.4 && Math.abs(x) < VIEW_H / 2 * W / H + 2.6; ph.group.visible = vis; ph.css.visible = vis; }
      A.explode(p.hw, p, t); B.explode(0, p, t);

      clouds.visible = p.cl > 0.01; clouds.scale.setScalar(0.6 + 0.4 * p.cl);
      for (const { c, x, y, i } of clouds.userData.items) { c.visible = W > H || y < 2.4; c.position.set(x + Math.sin(t * 0.12 + i) * 0.5 - look.x * 0.2, y + (1 - p.cl) * (y > 0 ? 6 : -6), c.position.z); }
      stars.material.opacity = p.st; stars.visible = p.st > 0.01;

      for (let i = loose.length - 1; i >= 0; i--) {
        const o = loose[i]; o.t += dt; let dead;
        if (o.drop) {
          const k = Math.max(0, o.t - o.delay); o.c.visible = o.t >= o.delay;
          o.c.position.y -= Math.min(o.c.position.y - o.slot.y, k * k * 22 * dt + dt * 2);
          o.c.rotation.y += dt * 6;
          if (o.c.position.y - o.slot.y < 0.02) { o.c.scale.multiplyScalar(0.7); if (o.c.scale.x < 0.03) { dead = true; hop = Math.max(hop, 0.6); } }
        } else if (o.from) {
          const k = clamp((o.t - o.delay) / 1.15, 0, 1), e = smooth(k), s = o.from.group.position, q = o.to.group.position;
          o.c.position.set(lerp(s.x, q.x, e) + o.off * Math.sin(k * Math.PI), lerp(s.y, q.y, e) + Math.sin(k * Math.PI) * 1 + o.off, -0.35 + Math.sin(k * Math.PI) * 2.1);
          o.c.scale.setScalar(0.27); o.c.rotation.set(Math.PI / 2 + k * 6, k * 9, 0); o.c.visible = k > 0; dead = k === 1; if (dead) o.done?.();
        } else {
          o.vy -= 9 * dt; o.c.position.x += o.vx * dt; o.c.position.y += o.vy * dt; o.c.position.z += o.vz * dt; o.c.rotation.x += dt * 7; o.c.rotation.z += dt * 5; dead = o.t > 2.4;
        }
        if (dead) { drop(o.c); loose.splice(i, 1); }
      }
      renderer.render(scene, camera); placeScreens(); css.render(cssScene, cssCamera);
      // aparelho fraco: baixa a resolução em vez de travar
      const gap = time - last; last = time; slow = gap > 0.034 && gap < 0.3 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - 0.4); renderer.setPixelRatio(dpr); slow = 0; }
    },
  };
  return world;
}
