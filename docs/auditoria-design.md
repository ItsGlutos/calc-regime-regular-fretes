# Auditoria de design — Frete Líquido

**Data:** 27 de novembro de 2026  
**Alvo:** interface web atual (`app/public/`), quatro páginas: Calculadora, Horizonte, Comparador e Memória  
**Método:** inspeção do código, detector mecânico do Impeccable, medições no navegador (CDP/Edge 158) em 1440, 390 e 320 px, e leitura das quatro páginas renderizadas  
**Escopo:** qualidade técnica e de experiência. A identidade visual (Duotone, tipografia, paleta, hairlines) **não é objeto de mudança**.  

> **Status (27/11/2026):** as correções foram aplicadas no app. O placar e os achados abaixo descrevem o **estado anterior**; o resumo do estado atual está em [Depois das correções](#depois-das-correções). As capturas deste documento já mostram o estado corrigido; as do estado anterior estão em [`docs/auditoria/antes/`](auditoria/antes/).

![Calculadora em 1440 px](auditoria/calculadora-desktop.png)

---

## Placar — estado anterior

Diagnóstico inicial, antes das correções.

| # | Dimensão | Nota | Achado principal |
|---|---|---|---|
| 1 | Acessibilidade | **2 / 4** | Texto funcional de 8–10 px e ações de texto com 14–17 px de altura; gráfico sem os 12 meses para leitores de tela |
| 2 | Performance | **3 / 4** | Front-end enxuto, mas 3 famílias tipográficas, blur decorativo no topo e 1,17 s de motor por cálculo sem esqueleto |
| 3 | Theming | **2 / 4** | Tokens existem, mas a camada de aplicação grafa ~20 cores fora deles |
| 4 | Responsividade | **2 / 4** | Sem overflow de página, mas a tabela do Horizonte tem 620 px em uma tela de 280–350 px e o formulário começa em 727 px no celular |
| 5 | Integridade da implementação | **3 / 4** | Sistema coerente e específico do produto; detector aponta 2 bans de craft e CSS morto do canvas |
| **Total** | | **12 / 20** | **Aceitável — trabalho significativo necessário** |

**Faixas:** 18–20 excelente · 14–17 bom · 10–13 aceitável · 6–9 ruim · 0–5 crítico.

---

## Depois das correções

| # | Dimensão | Nota | O que mudou |
|---|---|---|---|
| 1 | Acessibilidade | **3 / 4** | Piso de 11 px, alvos de 44 px, tabela oculta com os 12 meses, `aria-invalid`/`aria-describedby` e `prefers-reduced-motion` |
| 2 | Performance | **3 / 4** | Blur removido, 6 pesos de fonte em vez de 9; motor ainda em ~1,17 s e 3 famílias |
| 3 | Theming | **2 / 4** | Tokens novos (`--rule-soft`, `--track`, `--panel-raised`…) e setas em `currentColor`; a base ainda grafa alguns hex |
| 4 | Responsividade | **3 / 4** | Formulário antes do gráfico no celular, Horizonte em 4 linhas de marco, sem overflow em 320/390/1440; o CTA ainda começa em 925 px |
| 5 | Integridade da implementação | **4 / 4** | Detector em **0**, sem kicker, sem faixa lateral e sem o CSS mobile morto |
| **Total** | | **15 / 20** | **Bom — resta polir performance e tokens** |

**Estado atual, medido em 390×844:**

- Formulário em `top: 529` (antes 727) e CTA em `top: 925` (antes 1.246). A primeira tela já mostra diária, base de dias, competência e regime; a operação começa na borda inferior.
- Ranking do Horizonte em **4 linhas de marco**; `.h-chart` e `.h-table` não são exibidos no celular, sem scroll horizontal.
- Nenhum overflow de página em 320, 390 ou 1440; a tabela oculta do gráfico não entra no fluxo visual.
- Nenhum texto funcional abaixo de 11 px; nenhum alvo interativo visível abaixo de 24 px (os radios de 1×1 são o controle nativo oculto, com label de 42 px).
- Detector do Impeccable: **0 avisos** (antes 30).
- `#chartTable` com 12 linhas; `aria-invalid="true"` e `aria-describedby="formErro"` no campo com erro; `#resultadoEstado` anuncia o estado do cálculo.

**O que resta:**

1. O CTA da Calculadora mobile ainda fica ~80 px abaixo da primeira tela; a ordem já é formulário → gráfico e os campos aparecem, mas o botão exige um pequeno scroll.
2. O motor leva ~1,17 s por cálculo; o estado “Calculando…” existe, mas não há esqueleto no herói.
3. A base `estilo-base.css` ainda tem hex fora dos tokens em componentes antigos.
4. O app desktop em Avalonia não foi tocado; esta entrega é a interface web.

### Status dos achados

| ID | Estado |
|---|---|
| A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05 | resolvidos |
| UX-01, UX-02, UX-03, UX-04, UX-05 | resolvidos |
| RESP-01, RESP-02 | resolvidos |
| VIS-01, VIS-02 | resolvidos |
| THEME-01 | parcial — tokens criados, base ainda tem hex |
| PERF-01 | parcial — blur e pesos resolvidos; motor e esqueleto pendentes |
| IMPL-01, IMPL-02, IMPL-03 | resolvidos |
| IMPL-04 | parcial — `theme-color` adicionado; scrollbar/caret ainda padrão |

---

## Veredito do estado anterior

**Passa.** A interface expressa um sistema próprio e reconhecível: fundo grafite, prata haze, magma em 10%, Sora para títulos, IBM Plex Sans para texto e IBM Plex Mono para todos os números. A metáfora do recibo na Memória, a barra bruto/líquido e a leitura por competência são específicas de um simulador de frete tributário — não são um template genérico.

O que impede uma nota 4 é desvio de execução, não de conceito: a camada de aplicação repete cores fora dos tokens, carrega CSS de artboard que não usa, e o detector confirma dois padrões proibidos pelo craft floor (kicker acima do `h1` e faixa lateral no item ativo). Nenhum é estrutural; todos são corrigíveis sem tocar na identidade.

---

## Sumário do estado anterior

- **Nota:** 12/20 (aceitável).
- **Ocorrências:** 30 avisos do detector (24 texto funcional pequeno, 4 texto de corpo pequeno, 1 faixa lateral, 1 kicker) e 20 achados consolidados nesta auditoria: **0 P0, 7 P1, 9 P2, 4 P3**.
- **Os cinco que mais importam:**
  1. Piso tipográfico baixo: rótulos de 9–10 px em toda a interface, com 58 nós de texto abaixo de 11 px só na Calculadora desktop.
  2. Alvos de toque: “Salvar cenário” tem 70×16 px; “Novo”, 25×16; “Excluir”, 33×16. Abaixo dos 24×24 exigidos pela WCAG 2.5.8 para controles isolados.
  3. Resultado obsoleto: alterar um campo só muda o selo “alterado”; o número grande continua sendo o cálculo anterior.
  4. No celular, o formulário começa em 727 px e o CTA em 1.246 px; a primeira tela não tem nenhum controle editável, e a frase de insight é escondida.
  5. No Horizonte mobile, a tabela de 620 px é cortada em um contêiner de 350 px e os rótulos 16,25% / 15,50% ficam a 1 px um do outro.

---

## Achados do estado anterior

Linhas e medições do commit `3c0083e`. Todos os itens têm status em [Status dos achados](#status-dos-achados).

### P1 — Maior

#### A11Y-01 · Texto funcional abaixo de 11 px

- **Local:** `app/public/estilo-base.css` (`.brand-sub`, `.nav-num`, `.side-label`, `.comp-top`, `.breakdown dt`, `.chart-note`, `.axis`, `.bar-label`, `.form-hint`, `.field > label`, `.form-note`, `.footer`, `.data th`, `.best`, `.receipt-tag`, `.tax-rate`, `.rec-label`, `.mem-base`) e `app/public/styles.css` (`.engine-link`, `.hint`, `.optional`, `.step dt`, `.raw__bar`). Linhas 23–250 e 87–391.
- **Categoria:** Acessibilidade / qualidade tipográfica.
- **Evidência:** o detector encontrou **30 avisos**, sendo **24 `undersized-ui-text`** e **4 `tiny-text`**. A medição no navegador encontrou **58 elementos com texto abaixo de 11 px** na Calculadora desktop e **50** na mobile; Horizonte 32/28, Comparador 21/17, Memória 44/40. Os menores valores são 8 px (rótulos do gráfico e do comparador no mobile) e 9 px (números da navegação, rótulos de seção, status, notas).
- **Impacto:** em telas de alta densidade e no celular, o texto útil vira textura. Não é apenas estético: rótulos de formulário, status de salvamento e eixos de gráfico carregam informação necessária para operar. A WCAG não fixa um piso em px, mas 9 px falha na leitura confortável e reduz a tolerância ao erro.
- **Recomendação:** adotar **11 px como piso funcional** (rótulos, navegação, status, eixos) e **12–13 px para corpo/metadados**; manter 9–10 px apenas para legal smallprint não interativo. Ajustar `letter-spacing` e espaçamentos para a escala continuar compacta. A escala proposta está no canvas de correções.
- **Comando sugerido:** `/impeccable typeset`.

#### A11Y-02 · Alvos de toque de ações de texto

- **Local:** `app/public/styles.css:211` (`.text-btn`), `:87` (`.engine-link`), `:293` (`.raw__meta`); `app/public/estilo-base.css:35` (`.scenario-edit`), `:112` (`.text-link`), `:147` (`.prem summary`), `:281` (`.mem-raw > summary`).
- **Categoria:** Acessibilidade.
- **Evidência medida em 1440 px:** `Salvar cenário` 70×16, `Novo` 25×16, `Excluir` 33×16, `Editar cenário` 68×16, `Interface completa` 113×14, `Ver memória de cálculo` 128×17. O `summary` de Premissas tem 34 px e o de Memória do motor, 36 px.
- **Padrão:** WCAG 2.5.8 (AA) exige 24×24 px para controles isolados; a diretriz interna do produto é 44 px. Links dentro de uma frase têm exceção; estes são botões e links autônomos.
- **Impacto:** errar o toque em “Novo” ou “Excluir” é fácil no celular; “Excluir” é destrutivo.
- **Recomendação:** manter a aparência de link, mas dar área de toque de **44 px** com `min-height:44px; display:inline-flex; align-items:center;` e padding vertical; separar “Excluir” dos demais por 12 px. Nos `summary`, `min-height:44px`.
- **Comando sugerido:** `/impeccable adapt`.

#### A11Y-03 · O gráfico não expõe os doze meses

- **Local:** `app/public/index.html:140-150` (`role="img"` + `aria-label`), `app/public/app.js:567-570`.
- **Categoria:** Acessibilidade.
- **Evidência:** o `aria-label` é atualizado com **apenas o mês selecionado** (“Novembro: bruto de… e líquido de…”). As outras 11 barras são `aria-hidden="true"` e não há tabela alternativa. O `title` de cada barra só existe no hover.
- **Impacto:** quem usa leitor de tela não consegue comparar meses nem perceber a variação que o gráfico existe para mostrar.
- **Recomendação:** manter o gráfico visual `aria-hidden` e adicionar uma tabela visualmente oculta com 12 linhas (mês, bruto, crédito, líquido), ou um `aria-describedby` com mínimo, máximo e mês de pico. A tabela oculta é preferível porque também serve à impressão.
- **Comando sugerido:** `/impeccable harden`.

#### A11Y-04 · Erros de formulário não vinculados ao campo

- **Local:** `app/public/app.js:430-449` (`mostrarFormErro`), `app/public/index.html:313` (`#formErro`).
- **Categoria:** Acessibilidade.
- **Evidência:** o erro é anunciado por `role="alert"` e o foco vai para o campo, mas o input não recebe `aria-invalid="true"` nem `aria-describedby` apontando para a mensagem. A mensagem fica no fim do formulário, não junto do campo.
- **Impacto:** ao revisitar o campo com leitor de tela, não há indicação de que ele está inválido; a associação erro–campo depende de memória.
- **Recomendação:** no `mostrarFormErro`, marcar o campo com `aria-invalid` e `aria-describedby="formErro"`, limpar no `esconderFormErro`; manter o `role="alert"`. Para o campo diária, usar `inputmode="decimal"` e `aria-describedby` também para a dica.
- **Comando sugerido:** `/impeccable harden`.

#### UX-01 · Resultado obsoleto depois de editar

- **Local:** `app/public/app.js:423-428` (`marcarSujo`), `:1212-1220` (eventos de input/change), `:478` (`calcular` chamado só no submit).
- **Categoria:** Experiência / confiança no dado.
- **Evidência:** alterar qualquer campo chama apenas `marcarSujo()`, que troca `#formStatus` para “alterado”. O herói, o gráfico, o Horizonte, o Comparador e a Memória continuam exibindo o cálculo anterior até o usuário clicar em “Calcular custo líquido”. No mobile, esse botão fica em `top: 1246 px`, cerca de 400 px abaixo do fim da primeira tela.
- **Impacto:** o usuário vê um número grande que não corresponde aos campos que acabou de editar — o erro mais caro possível em uma ferramenta de decisão tributária. Não há aviso de que o resultado está velho.
- **Recomendação:** escolher um dos dois caminhos e implementá-lo por inteiro:
  - **Automático:** recalcular com debounce de 500–700 ms ao alterar campos (não a cada tecla), com estado “atualizando” no herói e no CTA; manter o botão como ação explícita de retry. O motor leva ~1,17 s, então o estado de carregamento precisa ser visível.
  - **Explícito:** manter o botão, mas exibir uma faixa junto ao herói (“Resultado de 14:02 · cenário alterado — recalcular”) com ação que dispara o cálculo sem rolar a página, e desabilitar Exportar enquanto estiver sujo.
- **Comando sugerido:** `/impeccable clarify` + `/impeccable harden`.

#### UX-02 · No celular, a tarefa principal começa abaixo da dobra

- **Local:** `app/public/styles.css:429-520` (media 640), ordem do DOM em `app/public/index.html:96-315`.
- **Categoria:** Responsividade / prioridade de conteúdo.
- **Evidência medida em 390×844:** herói em `top: 259`, gráfico em `449`, formulário em **`727`**, CTA em **`1246`**. A primeira tela (844 px) mostra o título do formulário, mas nenhum campo editável. Além disso, `styles.css:467` esconde `.chart-insight` e `:463` esconde `.breakdown` por completo.
- **Impacto:** o usuário que abre no celular para simular precisa rolar antes de poder alterar qualquer coisa; a frase que explica o crédito (“a cada R$ 100…”) desaparece justamente na tela menor. É o oposto de “intuitivo”.
- **Recomendação:** no mobile, ordenar **herói → frase de insight → formulário → gráfico**. Se a ordem não puder mudar, inserir um botão “Ajustar cenário” no herói que ancora no formulário. Manter o insight em uma linha curta; esconder apenas o link secundário “Ver memória”.
- **Comando sugerido:** `/impeccable adapt`.

#### RESP-01 · Horizonte mobile: tabela cortada e rótulos colados

- **Local:** `app/public/styles.css:269-271` (`.table-wrap .data { min-width: 620px }`), `app/public/estilo-base.css:175-181` (posições/labels do gráfico de marcos).
- **Categoria:** Responsividade / legibilidade.
- **Evidência medida:** a 320 px, o contêiner da tabela tem **280 px** e o conteúdo **620 px** (2,21×); a quarta coluna (“Variação vs. 2026”) fica fora da tela, e o cabeçalho “LÍQUIDO P…” aparece cortado. A 390 px, os rótulos “16,25%” (right 98) e “15,50%” (left 99) ficam a **1 px** de distância; a leitura parece sobreposta.
- **Impacto:** a página que existe para comparar quatro marcos não permite ver a comparação completa sem rolar horizontalmente, e os dois primeiros valores parecem um só.
- **Recomendação:** substituir, no mobile, o gráfico de barras verticais + tabela por **quatro linhas de marco** com barra horizontal, percentual, líquido por R$ 100 mil e variação. É um componente só, sem scroll horizontal, e resolve a colisão. No desktop, manter o gráfico e a tabela atuais.
- **Comando sugerido:** `/impeccable adapt`.

### P2 — Menor

#### VIS-01 · Kicker acima do `h1` (ban do craft floor)

- **Local:** `app/public/index.html:98, 325, 389, 419`; `estilo-base.css:55-56`.
- **Categoria:** Craft / hierarquia.
- **Evidência:** “01 — Resultado”, “02 — Projeção”, “03 — Comparação”, “04 — Memória” ocupam um bloco próprio acima de cada `h1`. O número já existe na navegação lateral; a palavra repete o título da página. O detector marca `kicker-above-heading`.
- **Impacto:** ruído antes da informação; a hierarquia começa um degrau abaixo do necessário. É um dos poucos pontos em que o craft floor é explícito: o rótulo não pode existir acima do título.
- **Recomendação:** remover o eyebrow. Levar o contexto útil para uma linha mono **abaixo** do `h1` (“nov 2026 · cenário salvo · atualizado agora”), preservando o traço magma como detalhe de contexto, não como kicker. Os números 01–04 permanecem na navegação, onde funcionam como sequência.
- **Comando sugerido:** `/impeccable layout`.

#### VIS-02 · Faixa lateral no item ativo da navegação (ban)

- **Local:** `app/public/estilo-base.css:28` (`.nav-item.is-active::before`).
- **Categoria:** Craft.
- **Evidência:** o item ativo já tem fundo `#101925`, texto branco e número magma. A faixa de 2 px à esquerda é uma terceira codificação do mesmo estado. O detector marca `side-tab`.
- **Impacto:** não quebra nada, mas é o padrão “barra de um lado de uma caixa arredondada” que o craft floor recusa; visualmente pesa mais que o próprio item.
- **Recomendação:** remover o pseudo-elemento e manter tint + número magma. Se o estado precisar de mais contraste, usar borda completa de 1 px ou um ícone à esquerda.
- **Comando sugerido:** `/impeccable layout`.

#### THEME-01 · Cores fora dos tokens

- **Local:** `app/public/styles.css` (por exemplo `#0d141e` em `.callout`, `#101925` em `.skip`, `#3a4757` em `.engine-link`, `#2a3646` em `.callout--erro code`, `#0b1119` em `.step`, `#26303f` em `.data thead th`); `app/public/index.html:177` e seguintes (`stroke="#8A97A9"` inline nos selects); `estilo-base.css` repete `#26303F`, `#3A4757`, `#E4EAF3` em vários componentes.
- **Categoria:** Theming.
- **Evidência:** `.fl-root` define 10 tokens, mas `--panel` quase não é usado; a camada de aplicação grafa ~20 valores hex/rgba diretamente, e os SVGs de seta repetem `#8A97A9` em cada select.
- **Impacto:** qualquer ajuste de tema exige caça manual; o contraste de um estado novo pode divergir sem ninguém notar. Não é um problema visível hoje, é um risco de deriva.
- **Recomendação:** completar o conjunto com `--panel-raised`, `--rule-strong`, `--track`, `--field-rule`, `--ink-soft`, `--danger-soft`; trocar os hex por `var()`. Nos SVGs, usar `currentColor` e definir a cor no `.select-wrap`. Documentar em `DESIGN.md`.
- **Comando sugerido:** `/impeccable document` + `/impeccable polish`.

#### UX-03 · Salvar está escondido dentro de Premissas

- **Local:** `app/public/index.html:240-309` (details), `:303-307` (ações); `app/public/app.js:1020` (`salvarCenario`).
- **Categoria:** Experiência.
- **Evidência:** o botão “Salvar cenário” só existe dentro do `details` “Premissas”, fechado por padrão. O cabeçalho do formulário mostra “salvo/alterado”, mas não oferece a ação. O CTA calcula; não salva.
- **Impacto:** o usuário altera o cenário, vê “alterado” e não encontra como persistir sem abrir uma seção de “premissas” — que soa como configuração avançada, não como salvar.
- **Recomendação:** no cabeçalho do formulário, manter o status e adicionar uma ação “Salvar” (11 px, área de 44 px) que aparece quando `sujo` ou quando há cenário carregado. Mover Premissas para **depois** do CTA, para que a ação principal venha antes das opções avançadas.
- **Comando sugerido:** `/impeccable clarify`.

#### UX-04 · “Competência” + “Ano” e o rótulo “Dias”

- **Local:** `app/public/index.html:173-197`.
- **Categoria:** Experiência / copy.
- **Evidência:** mês e ano são dois selects para um único conceito (“novembro de 2026”); “Dias” seleciona um **modo de contagem** (úteis, corridos, fixos), não uma quantidade, e só depois de “Dias fixos” aparece um número.
- **Impacto:** duas decisões onde cabe uma; o rótulo “Dias” faz o usuário esperar um número e encontrar uma lista de critérios.
- **Recomendação:** um único select “Competência” com “Novembro de 2026” etc. (o valor pode continuar sendo `{mes, ano}` no payload). Renomear “Dias” para “Contagem de dias” ou “Base de dias”; manter “Dias fixos por mês” condicional.
- **Comando sugerido:** `/impeccable clarify`.

#### UX-05 · O comparador promete “mesmo frete”, mas compara diárias diferentes

- **Local:** `app/public/index.html:391`; `app/public/app.js:673-677` (`CARREGADORES`).
- **Categoria:** Copy / expectativa.
- **Evidência:** o subtítulo diz “Veja o mesmo frete em três regimes”, mas as três transportadoras têm diárias 3.500, 3.280 e 3.300. O que é igual é o trecho e o número de dias, não o frete.
- **Impacto:** o usuário pode concluir que a diferença de líquido é só tributária, quando parte vem do preço. A conclusão do rodapé até explica a diária mais barata, mas o subtítulo contradiz.
- **Recomendação:** “Três transportadoras no mesmo trecho, com diárias e regimes diferentes.” E explicitar que os três perfis são de referência, não editáveis.
- **Comando sugerido:** `/impeccable clarify`.

#### PERF-01 · Três famílias tipográficas, blur decorativo e cálculo sem esqueleto

- **Local:** `app/public/index.html:17-20` (Google Fonts), `app/public/styles.css:61-67` (`.app-topbar` com `backdrop-filter: blur(14px)`).
- **Categoria:** Performance.
- **Evidência:** três famílias com nove pesos declarados no `link` (Sora 500/600/700, IBM Plex Sans 400/500/600, IBM Plex Mono 400/500/600); o topbar fixo aplica blur sobre um fundo que já é quase opaco (`rgba(7,11,17,.92)`), então o blur produz pouco efeito visível. O `POST /api/perfis/calcular` levou **1.172 ms**; durante esse tempo o herói fica com o valor anterior e o CTA só troca o texto.
- **Impacto:** custo de GPU no scroll em aparelhos modestos e uma pausa percebida como “travou” no cálculo.
- **Recomendação:** remover o blur (fundo sólido `#070B11`) ou usar `@supports` com fallback; declarar apenas os pesos realmente usados e auto-hospedar/subsetar as três famílias; no cálculo, aplicar `aria-busy`, reduzir a opacidade do herói e mostrar “Atualizando…” no lugar do número, não só no botão.
- **Comando sugerido:** `/impeccable optimize`.

#### A11Y-05 · Sem alternativa a `prefers-reduced-motion`

- **Local:** `app/public/styles.css:10-12` (`scroll-behavior:smooth`), `app/public/app.js:1175` (`scrollTo({behavior:'smooth'})`); transições de 0.12–0.15 s em `estilo-base.css`.
- **Categoria:** Acessibilidade / movimento.
- **Evidência:** não há `@media (prefers-reduced-motion: reduce)` em nenhum dos dois CSS.
- **Impacto:** quem configurou redução de movimento continua recebendo rolagem suave e transições; o efeito é pequeno, mas a preferência existe e é barata de respeitar.
- **Recomendação:** `@media (prefers-reduced-motion: reduce) { html{scroll-behavior:auto} *,*::before,*::after{transition-duration:.01ms!important;animation-duration:.01ms!important} }` e trocar o `behavior` do `scrollTo` para `auto` quando a preferência estiver ativa.
- **Comando sugerido:** `/impeccable animate`.

#### RESP-02 · Exportar não existe no celular

- **Local:** `app/public/index.html:83-93` (topbar com Exportar), `app/public/styles.css:407-414` (topbar escondida em ≤980).
- **Categoria:** Responsividade / função.
- **Evidência:** a única ação de exportar está no topbar desktop; no mobile, `#exportar` não tem equivalente. O JSON bruto pode ser copiado na Memória, mas o arquivo completo não.
- **Impacto:** o usuário que trabalha pelo celular não consegue levar o cenário.
- **Recomendação:** adicionar “Exportar” ao menu/header mobile ou ao rodapé da Memória; manter a ação secundária e com 44 px.
- **Comando sugerido:** `/impeccable adapt`.

### P3 — Polimento

#### IMPL-01 · CSS de artboard morto no app

- **Local:** `app/public/estilo-base.css:253-306` (`.m-root`, `.m-header`, `.m-chart`, `.m-form`, `.m-footer` etc.).
- **Evidência:** o app usa `.mobile-head`, `.m-tabs` e `.m-tab` definidos em `styles.css`, não as classes `.m-*` da base. São ~50 linhas que só o artboard mobile do canvas usa.
- **Recomendação:** manter a base do canvas separada da camada do app; remover o bloco `.m-*` de `estilo-base.css` ou movê-lo para o CSS do canvas.

#### IMPL-02 · “Interface completa” é um rótulo que não diz o que abre

- **Local:** `app/public/index.html:63`.
- **Evidência:** o link leva a `/legado/index.html`, a interface antiga completa. “Interface completa” sugere uma versão mais completa da atual, não um legado.
- **Recomendação:** “Abrir calculadora detalhada (versão anterior)” ou “Versão anterior”. Se o legado for temporário, esconder atrás de “Mais”.

#### IMPL-03 · `aria-live` na lista inteira do comparador

- **Local:** `app/public/index.html:400` (`aria-live="polite"` no `#comparadorList`).
- **Evidência:** cada recálculo substitui três artigos inteiros; o leitor de tela anuncia todo o bloco, não só a mudança de ranking.
- **Recomendação:** remover o `aria-live` da lista e usar uma região `role="status"` curta (“Comparador atualizado: carreta dedicada é a melhor no líquido”), mantendo os artigos estáticos.

#### IMPL-04 · Superfícies do navegador não tematizadas

- **Local:** `app/public/index.html` (sem `theme-color`), `app/public/estilo-base.css` (sem `scrollbar-color`, `caret-color`, `::selection` já existe).
- **Evidência:** a barra do navegador no celular fica clara; a scrollbar do desktop é a padrão do Windows; o caret é o padrão.
- **Recomendação:** `<meta name="theme-color" content="#070B11">`, `html{scrollbar-color:#2A3646 #070B11; scrollbar-width:thin}`, `caret-color: var(--magma)`. Manter `::selection` atual.

---

## Padrões sistêmicos

1. **O micro-rótulo é um token, não um caso.** O mesmo `9px uppercase + tracking` aparece em navegação, seções, status, tabelas, recibos e rodapés. Corrigir um por um não resolve; é preciso mudar o piso da escala e revisar os quatro contextos (nav, label, meta, eixo).
2. **A ação parece link, mas não é alvo.** O sistema visual usa sublinhado fino para ações secundárias; a área clicável ficou do tamanho do texto. A correção é de hit area, não de cor.
3. **O mobile esconde em vez de refluir.** `.breakdown` e `.chart-insight` somem; a tabela ganha scroll interno; o formulário fica depois do gráfico. O padrão “esconder o que não cabe” é o que mais custa à proposta de simplicidade.
4. **Tokens existem, mas a camada de aplicação não os usa.** A paleta está definida em `.fl-root`; os componentes grafas hex diretamente. O resultado é coerente por disciplina manual, não por sistema.

---

## O que já funcionava no estado anterior

- **Contraste:** medido em 6,65:1 para `--muted` sobre o fundo, 18,04:1 para `--text` e 6,9:1 para magma. Nenhuma falha de contraste AA nos textos amostrados.
- **Sem overflow de página:** 320, 390 e 1440 px passam com `scrollWidth = clientWidth`; o único overflow é interno e intencional (tabela), mas mal resolvido.
- **Estrutura semântica:** um `h1` por página, landmarks (`aside`, `nav`, `main`), skip link, `aria-current`, foco visível, labels reais, `aria-live` no valor principal.
- **Controles de base:** inputs, selects, CTA e abas móveis têm 44–48 px; o segmented control usa `:has(input:checked)` e mantém o radio acessível.
- **Sistema visual:** 60/30/10 consistente, uma única cor de acento, hairlines em vez de cards, Sora + Plex + Mono com números tabulares. A interface tem cara de instrumento, não de dashboard genérico.
- **Conteúdo honesto:** a fase de teste de 2026 é explicada, o crédito do Simples é separado do DAS, o recibo muda por regime e a Memória expõe a resposta bruta do motor.
- **Engenharia de estado:** guardas de sequência (`seq`) evitam respostas fora de ordem; erros têm callout; o app não tem framework nem build e continua leve.

---

## Ações recomendadas no estado anterior

Todas as ações P1/P2 foram executadas. Restam os itens parciais de performance, tokens e o CTA mobile listados em [Depois das correções](#depois-das-correções).

---

## Implementação no app

As três telas do canvas [`designs/frete-liquido-painel`](../designs/frete-liquido-painel) foram implementadas em `app/public/`:

- **Calculadora desktop** — piso de 11 px, sem kicker, sem faixa lateral, uma Competência, “Base de dias”, CTA antes de Premissas e “Salvar” no cabeçalho do cenário.
- **Calculadora mobile** — herói → insight → formulário → gráfico; a rota passou para Premissas; o formulário começa em 529 px e o CTA em 925 px.
- **Horizonte mobile** — quatro linhas de marco com barra, percentual, líquido e variação; `.h-chart` e `.h-table` saem de cena no celular.

A identidade visual (paleta, Sora/Plex/Mono, hairlines, barras e recorte por regime) foi preservada. O app está em `http://127.0.0.1:5180`.

---

## Anexo — medições

### Antes

| Medida | Calculadora | Horizonte | Comparador | Memória |
|---|---|---|---|---|
| Texto < 11 px (1440) | 58 | 32 | 21 | 44 |
| Texto < 11 px (390) | 50 | 28 | 17 | 40 |
| Alvos < 24 px (1440 / 390) | 8 / 4 | 4 / 1 | 5 / 2 | 5 / 2 |
| Overflow horizontal | não | não (interno 620/280 a 320) | não | não |
| `h1` (1440 / 390) | 32 / 26 px | 32 / 26 px | 32 / 26 px | 32 / 26 px |

**Posições no mobile (390×844):** herói 259, gráfico 449, formulário 727, CTA 1246.  
**Contraste:** `--muted` 6,65:1 · `--text` 18,04:1 · magma 6,9:1 · CTA 6,79:1.  
**Motor:** `POST /api/perfis/calcular` 1.172 ms (uma amostra, base V0073, 27/11/2026).  
**Detector:** 30 avisos — 24 `undersized-ui-text`, 4 `tiny-text`, 1 `side-tab`, 1 `kicker-above-heading`.

### Depois

| Medida | Valor |
|---|---|
| Texto funcional < 11 px (1440 / 390) | **0 / 0** |
| Alvos visíveis < 24 px | **0** (os radios de 1×1 são o controle nativo oculto) |
| Overflow horizontal (320 / 390 / 1440) | **não / não / não** |
| Formulário / CTA / gráfico no mobile | **529 / 925 / 1.088 px** |
| Linhas de marco no Horizonte mobile | **4** (sem `.h-chart`/`.h-table`) |
| Detector do Impeccable | **0 avisos** |

**Contraste:** `--muted` 6,65:1 · `--text` 18,04:1 · magma 6,9:1 · CTA 6,79:1 (inalterado).  
**Motor:** `POST /api/perfis/calcular` 1.172 ms (inalterado; é backend).  
**Capturas:** [`docs/auditoria/`](auditoria/) (atuais) · [`docs/auditoria/antes/`](auditoria/antes/) (estado anterior).

![Calculadora no celular](auditoria/calculadora-mobile.png)  
![Horizonte no celular](auditoria/horizonte-mobile.png)
