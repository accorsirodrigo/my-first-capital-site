# Site do My First Capital

Site estático, sem etapa de build e sem chamadas externas. Duas páginas:

- `index.html`: a landing em WebGL (three.js). A rolagem leva do porquinho à montagem do app, à meta que faz a planta crescer e aos dois celulares, que funcionam de verdade.
- `como-funciona.html`: cada regra explicada para a família, sem 3D.

```bash
npm start        # http://localhost:4173
npm test         # regras da economia (saldo, meta, tarefas, trocas, bônus)
```

Abrir o `index.html` direto do disco não funciona: módulos JS precisam de um servidor.

| Arquivo | Papel |
|---|---|
| `js/economy.js` | Regras do app, sem DOM: Total = Livre + Reservado + Na meta, meta, tarefas, trocas, bônus |
| `js/phones.js` + `css/phones.css` | Telas da criança e da família em HTML clicável |
| `js/art.js` | Porquinho, planta e moeda, copiados do protótipo do app (`docs/prototipos/personagem`) |
| `js/world.js` | Cena 3D: porquinho, planta, planeta, moedas, celulares |
| `js/main.js` | Rolagem → pose de cada objeto (`poses()`), roteiro da demo, `CTA` |
| `js/pager.js` | Um gesto de rolagem = uma página |
| `js/page.js` + `css/page.css` | Ilustrações e estilo da página "Como funciona" |
| `capture-ui.mjs` | Regera `assets/ui/*.png` e `js/ui-parts.js` (requer Playwright). Rode depois de mudar a tela inicial do celular, que precisa caber inteira acima da barra de abas |

## O que o site mostra, e o que não mostra

As palavras seguem o glossário do app (`docs/glossario.md`) e a descrição para as lojas (`docs/lojas/descricao.md`). Antes de mudar um texto, confira lá.

- **Mostra:** mesada, metas, Bônus de Paciência, tarefas (opcionais), pedidos de troca, extrato e dicas.
- **Não mostra o empréstimo**, de propósito: a descrição das lojas também o deixa de fora.
- **Não mostra o perfil da criança sem e-mail** enquanto ele estiver desligado no servidor. Mostre só o que estiver ligado.
- Evite "resgate", "converter", "juros", "render", "carteira", "filho". FC é simulação, não é dinheiro: isso aparece na página.

**Tema escuro:** existe só nas telas do app, com as cores de `AppColors.dark`. A pessoa troca no botão sol/lua ao lado dos celulares; na cena final as telas escurecem sozinhas.

**Testadores:** o botão "Seja testador" (topo das duas páginas) e "Quero testar antes de todo mundo" (final) levam à página do app no Google Play. Para trocar o endereço, procure `play.google.com` nos dois HTML.

**Publicar:** GitHub Pages, em Settings > Pages > Deploy from a branch > `main` / root. Endereço: https://accorsirodrigo.github.io/my-first-capital-site/

Se usar domínio próprio, troque esse endereço nas metatags das duas páginas.

Sem WebGL, os celulares aparecem como blocos normais na página. Com "reduzir movimento" ligado, as animações somem.

Licenças: three.js (MIT), Material Icons (Apache 2.0), Bagel Fat One e Plus Jakarta Sans (OFL). Porquinho, planta e moeda são arte própria do projeto.
