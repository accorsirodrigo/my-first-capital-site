# Site do My First Capital

Landing page estática em WebGL (three.js), sem etapa de build e sem chamadas externas.

```bash
npm start        # http://localhost:4173
npm test         # regras da economia (saldo, pedidos, bônus, juros)
```

Abrir o `index.html` direto do disco não funciona: módulos JS precisam de um servidor.

| Arquivo | Papel |
|---|---|
| `js/economy.js` | Regras do app (pedido, aprovação, recusa, bônus), sem DOM |
| `js/phones.js` + `css/phones.css` | Telas da criança e da Família em HTML clicável |
| `js/world.js` | Cena 3D: porquinho, planta, planeta, moedas, celulares |
| `js/main.js` | Rolagem → pose de cada objeto (`poses()`), roteiro da demo, `CTA` |
| `js/pager.js` | Um gesto de rolagem = uma página |
| `capture-ui.mjs` | Regera `assets/ui/*.png` e `js/ui-parts.js` (requer Playwright). Rode depois de mudar a tela inicial |

**Tema escuro:** existe só nas telas do app, com as cores de `AppColors.dark`. A pessoa troca no botão sol/lua ao lado dos celulares; na cena final as telas escurecem sozinhas.

**Botão de conversão:** preencha `CTA.url` no topo de `js/main.js` com o link da loja ou da lista de espera. Enquanto estiver vazio, o botão não aparece.

**Publicar:** GitHub Pages, em Settings > Pages > Deploy from a branch > `main` / root. Endereço: https://accorsirodrigo.github.io/my-first-capital-site/

Se usar domínio próprio, troque esse endereço nas metatags do `index.html`.

Sem WebGL, os celulares aparecem como blocos normais na página. Com "reduzir movimento" ligado, as animações somem.

Licenças: three.js (MIT), Material Icons (Apache 2.0), Bagel Fat One e Plus Jakarta Sans (OFL).
