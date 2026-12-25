// Fotografa as peças da tela inicial (saldo, bônus, dica...) para virarem cartões 3D na montagem.
// Rode de novo sempre que mudar js/phones.js ou css/phones.css:  node capture-ui.mjs
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', woff2: 'font/woff2' };
const page$ = `<!DOCTYPE html><link rel=stylesheet href=/css/style.css><link rel=stylesheet href=/css/phones.css><style>html,body,.screen{background:none!important}</style><div class=screen></div>
<script type=module>import{createEconomy}from'/js/economy.js';import{createChildPhone}from'/js/phones.js';createChildPhone(document.querySelector('.screen'),createEconomy());await document.fonts.ready;document.title='ok'</script>`;
const server = createServer(async (q, r) => {
  if (q.url === '/') return r.setHeader('content-type', 'text/html; charset=utf-8').end(page$);
  try { r.setHeader('content-type', types[q.url.split('.').pop()] ?? 'application/octet-stream'); r.end(await readFile(new URL(`.${q.url}`, import.meta.url))); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const browser = await chromium.launch(), page = await browser.newPage({ deviceScaleFactor: 3, viewport: { width: 500, height: 800 } });
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction(() => document.title === 'ok'); await page.waitForTimeout(400);
// etapa em que encaixa, deslocamento [x, y, z, giro], cor da borda e raio
const plan = { scene: ['c1', [0.1, 0.5, 1.2, 0.03], '#ffe9f8', 24], balance: ['c1', [-0.35, 0.2, 1.9, -0.05], '#f5c8f0', 28], week: ['c2', [0.3, 0, 1.5, 0.05], '#fde7f9', 24], goal: ['c3', [-0.3, -0.25, 1.9, -0.04], '#fde7f9', 24], nav: ['c3', [0.15, -0.5, 1.1, 0.04], '#f6e4f4', 22] };
const out = [];
for (const [name, [stage, drift, color, r]] of Object.entries(plan)) {
  const el = page.locator(`[data-cap=${name}]`), b = await el.boundingBox(), o = await page.locator('.screen').boundingBox();
  await el.screenshot({ path: new URL(`./assets/ui/${name}.png`, import.meta.url).pathname, omitBackground: true });
  if (name !== 'nav' && b.y + b.height > o.y + o.height - 78) console.warn(`${name} fica fora da tela inicial: y=${Math.round(b.y - o.y)} h=${Math.round(b.height)}`);
  out.push({ name, stage, drift, color, r, x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height, src: `assets/ui/${name}.png` });
}
await writeFile(new URL('./js/ui-parts.js', import.meta.url), `// Gerado por capture-ui.mjs. Não edite à mão.\nexport const UI_PARTS = ${JSON.stringify(out, null, 1)};\n`);
await browser.close(); server.close();
