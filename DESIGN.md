---
name: Frete Líquido
description: Calculadora de custo líquido de frete sob a reforma tributária.
colors:
  ground: "#070B11"
  shell: "#090E15"
  panel: "#0D141E"
  panel-raised: "#101925"
  ink: "#F2F5FA"
  ink-soft: "#E4EAF3"
  silver: "#C3CDDB"
  muted: "#8A97A9"
  hairline: "#1A2330"
  hairline-soft: "#161F2B"
  field-rule: "#52627A"
  rule-strong: "#26303F"
  track: "#1B2432"
  magma: "#FF6A2C"
typography:
  display:
    fontFamily: "Sora, sans-serif"
    fontSize: "68px"
    fontWeight: 600
    lineHeight: 0.95
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Sora, sans-serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Sora, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  body-small:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.12em"
  field-label:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
  numeric:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
rounded:
  xs: "2px"
  sm: "4px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  cta:
    backgroundColor: "{colors.magma}"
    textColor: "#170D07"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "48px"
    padding: "0 16px"
  ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 14px"
  nav-active:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "46px"
    padding: "0 12px"
  field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "0"
    height: "44px"
    padding: "0"
  best-chip:
    backgroundColor: "transparent"
    textColor: "{colors.magma}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  receipt-line:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    height: "43px"
    padding: "12px 0"
---

# Design System: Frete Líquido

> **Nota de estado (27/11/2026).** Este documento fixa o sistema visual e o piso de 11 px implementado na auditoria. A interface usa o piso em todas as telas e o detector do Impeccable está em 0; o histórico e as medições estão em [docs/auditoria-design.md](docs/auditoria-design.md). Os tokens do frontmatter são a referência para telas novas.

## Overview

**Creative North Star: "O livro-caixa do frete"**

Frete Líquido é um instrumento de conferência, não um dashboard. A tela se organiza como um livro-caixa: um número grande que responde à pergunta do mês, uma barra que separa bruto de líquido, e uma memória que abre cada tributo até o valor final. O fundo grafite segura a leitura; a prata desenha a estrutura; o magma aparece só onde há decisão ou crédito. Nada flutua, nada brilha, nada decora.

A densidade é alta, mas a hierarquia é curta: resultado, composição, cenário. O usuário deve conseguir ler o líquido em um segundo, o crédito em três, e a conta inteira quando quiser. Por isso o sistema evita cards, sombras e contornos: usa **tom, fio de 1 px e tipografia** para separar planos. A única forma suave é a pílula do selo “Melhor líquido”; o resto é retângulo, barra e linha.

O tom é editorial e operacional ao mesmo tempo — Sora dá voz aos títulos, IBM Plex Sans carrega o texto, IBM Plex Mono mede o dinheiro. A interface fala português do Brasil, com “competência”, “crédito”, “líquido” e “regime” no centro, sem jargão decorativo.

**Key Characteristics:**
- Duotone de 60% grafite, 30% prata e 10% magma; um único acento.
- Fundo escuro em quatro tons; separação por fios de 1 px, nunca por sombra.
- Números em mono tabular, sempre com o mesmo número de casas.
- Navegação em quatro páginas: Calculadora, Horizonte, Comparador, Memória.
- Resultado grande, composição fina, premissas sob demanda.
- Alvos de 44 px e piso funcional de 11 px.

## Colors

A paleta é um duotone frio com um acento quente. O grafite é o papel; a prata é a tinta estrutural; o magma é a decisão.

### Primary
- **Magma** (`#FF6A2C`): crédito, CTA primário, estado ativo, foco e a variação final do Horizonte. É a única cor saturada da interface.

### Neutral
- **Ground** (`#070B11`): fundo da página e dos campos de dados.
- **Shell** (`#090E15`): fundo da navegação lateral.
- **Panel** (`#0D141E`): superfícies elevadas por tom, como callouts e opções de select.
- **Panel Raised** (`#101925`): item de navegação ativo, passo total da memória.
- **Ink** (`#F2F5FA`): texto primário e valores.
- **Ink Soft** (`#E4EAF3`): texto secundário de alta ênfase e valores de tabela.
- **Silver** (`#C3CDDB`): corpo de apoio, barras de líquido, texto de insight.
- **Muted** (`#8A97A9`): rótulos, metadados, eixos e notas. Contraste de 6,65:1 sobre o ground.
- **Hairline** (`#1A2330`): divisória padrão entre seções.
- **Hairline Soft** (`#161F2B`): divisória interna de listas e tabelas.
- **Field Rule** (`#52627A`): sublinhado de input/select em repouso.
- **Rule Strong** (`#26303F`): cabeçalho de tabela e base do gráfico.
- **Track** (`#1B2432`): trilho vazio de barras e segmentos.

### Named Rules

**The 10% Magma Rule.** O magma ocupa no máximo 10% de qualquer tela. Ele marca o que o usuário deve decidir ou ler primeiro; quando aparece em tudo, deixa de significar.

**The Hairline Rule.** Separe planos com um fio de 1 px (`#1A2330` ou `#161F2B`). Não use sombra, gradiente ou card para criar hierarquia.

**The No-Second-Accent Rule.** Não existe azul, verde ou violeta de estado. Sucesso, atenção e crédito usam magma; erro usa magma com opacidade reduzida. A leitura de estado vem do texto, não de uma nova cor.

## Typography

**Display Font:** Sora (fallback sans-serif)  
**Body Font:** IBM Plex Sans (fallback system-ui)  
**Label / Mono Font:** IBM Plex Mono (fallback monospace)

**Character:** Sora é geométrica e um pouco editorial; Plex Sans é neutra e legível; Plex Mono mede. A combinação parece uma ficha de tesouraria, não uma landing page.

### Hierarchy
- **Display** (600, 68 px / 0.95, tracking −0.04em): valor do custo líquido. No Horizonte, 72 px.
- **Headline** (600, 32 px / 1.15, tracking −0.035em): título da página, um por tela.
- **Title** (600, 16 px / 1.25, tracking −0.02em): título de bloco (gráfico, formulário, tabela, recibo).
- **Body** (400, 14 px / 1.55): introdução da página e texto de apoio; máximo de 54–65ch.
- **Body Small** (400, 12 px / 1.5): metadados, notas e linhas de tabela.
- **Field label** (500, 12 px / 1.3, sentence case, sans): rótulos de formulário; não são uppercase.
- **Label** (500, 11 px, tracking 0.12em, uppercase, mono): navegação numérica, metadados de seção, status e eixos.
- **Numeric** (400, 12–28 px, tabular): todos os valores monetários e percentuais.

### Named Rules

**The Tabular Rule.** Todo valor em reais ou percentual usa IBM Plex Mono com `font-variant-numeric: tabular-nums`. Números não dançam entre linhas; a vírgula alinha.

**The 11px Floor Rule.** Texto funcional — rótulo, navegação, status, eixo, célula — nunca desce de 11 px. 9–10 px fica reservado a legal smallprint não interativo. O piso está implementado e o detector está em 0.

**The One Display Rule.** Sora só aparece em display, headline e title. Texto corrido, labels e números nunca usam Sora.

## Layout

A casca é fixa em duas colunas: navegação de **272 px** e conteúdo fluido com largura máxima de **1168 px**, gutter de **48 px** e topbar de **64 px**. O conteúdo respira em blocos de 32–48 px; dentro de um bloco, 8–16 px.

A Calculadora usa uma grade de duas colunas: gráfico flexível + formulário de **340 px**, com 48 px de intervalo. O Horizonte usa herói + gráfico + tabela em largura cheia. O Comparador usa três colunas (300 px / flex / 200 px). A Memória usa recibo + premissas em 1,25fr / 1fr.

Breakpoints: **1180 px** (sidebar 232 px, gutters 32 px), **980 px** (sidebar vira cabeçalho móvel com quatro abas; formulário e gráfico empilham), **640 px** (gutters 20 px, display 44 px, gráfico 184 px). No celular, o formulário vem antes do gráfico e a rota fica em Premissas. A página nunca deve produzir scroll horizontal; tabelas largas são a exceção e precisam de uma versão empilhada no celular.

Cada página tem um `h1` e recebe foco ao navegar. A URL guarda a página (`#calculadora`, `#horizonte`, `#comparador`, `#memoria`).

## Elevation & Depth

**Não há sombras.** A profundidade vem de quatro tons de grafite (ground → shell → panel → panel-raised) e de fios de 1 px. O único `box-shadow` do sistema é `inset 0 0 0 1px` nos trilhos de barra, que funciona como borda, não como elevação.

**The Flat-Ledger Rule.** Superfícies são planas em repouso. Estado se comunica por tom, fio, peso ou posição — nunca por elevação. Se um elemento precisa “saltar”, ele ganha contraste, não sombra.

## Shapes

O sistema é retangular com cantos de **4 px** em botões, navegação, callouts e selects. Barras, trilhos e células são retos (1–2 px). A pílula (`999px`) é reservada ao selo “Melhor líquido”. Inputs não têm caixa: são uma linha de 1 px sob o valor. O gráfico usa barras de 1 px de raio; o recibo usa linhas pontilhadas apenas no total.

**The Square-Data Rule.** Dados são retangulares. Barras, trilhos e tabelas não ganham cantos arredondados; o arredondamento é uma assinatura de controle, não de conteúdo.

## Components

### Buttons
- **Shape:** retângulo de 4 px; CTA com 48 px de altura e largura total do formulário.
- **Primary:** fundo magma, texto `#170D07`, 13 px/600, padding 0 16 px. É a única ação sólida da tela.
- **Hover / Focus:** `filter: brightness(1.06)` no hover; foco com anel de 2 px em `#F2F5FA` e offset 2 px.
- **Ghost:** fundo transparente, borda de 1 px `#52627A`, 40 px de altura, 12 px/500. Usado em “Exportar” e “Copiar JSON”.
- **Text action:** sublinhado de 1 px, 11 px, área de toque de 44 px. “Salvar”, “Novo”, “Excluir”, “Editar cenário”.

### Navigation
- **Desktop:** coluna de 272 px; item de 46 px, 14 px/500; ativo com fundo `#101925`, texto `#F2F5FA` e número magma. Sem faixa lateral.
- **Mobile:** quatro abas de 44 px, 11 px/500; ativa com texto branco e borda inferior de 2 px magma.
- **State:** `aria-current="page"` no item ativo; o número 01–04 é a sequência do fluxo (calcular → projetar → comparar → conferir).

### Inputs / Fields
- **Style:** sem caixa; label em IBM Plex Sans 12 px/500, sentence case; valor mono de 15 px; linha inferior de 1 px `#52627A`; 44 px de altura. Metadados do formulário usam o label mono de 11 px.
- **Focus:** a linha vira magma; o anel de foco global permanece.
- **Error:** texto magma de 12 px, `aria-invalid` e `aria-describedby` no campo.
- **Select:** mesma linha, seta desenhada em SVG com `currentColor`; opções em `#0D141E`.

### Segmented Control
- **Style:** trilho `#0B1119`, borda `#2A3646`, 4 px; cada opção 40 px; selecionada com fundo `#E9EEF5` e texto `#0A0F16`.
- **State:** o radio real fica visualmente oculto, mas focável; `:has(input:checked)` desenha a seleção.

### Data Bar
- **Style:** trilho de 8–12 px em `#1B2432` com borda interna de 1 px `#3A4757`; preenchimento prata para o líquido e magma para o crédito; 1 px de raio.
- **Behavior:** a largura do trilho representa o bruto; o preenchimento representa o líquido. O vazio entre os dois é o crédito.

### Receipt
- **Style:** linhas de 12 px de padding, fio `#161F2B`; total separado por linha pontilhada `#3A4757`; valor total em mono 28 px.
- **Behavior:** o recibo muda por regime — ICMS/PIS no regular, CBS/IBS no Simples, crédito estimado no MEI — e sempre nomeia a fase de teste de 2026.

### Best Chip
- **Style:** pílula de 999 px, borda magma a 40%, texto magma 11 px/500, uppercase, tracking 0.1em.
- **Use:** apenas no primeiro colocado do Comparador; nunca como decoração de seção.

## Do's and Don'ts

### Do:
- **Do** manter a proporção 60/30/10: grafite domina, prata estrutura, magma decide.
- **Do** usar mono tabular para todo valor e alinhar a vírgula.
- **Do** separar blocos com fio de 1 px e espaço, não com card ou sombra.
- **Do** garantir 44 px de área de toque em qualquer ação, inclusive links de texto.
- **Do** manter o piso de 11 px em texto funcional e testar a 390 px.
- **Do** mostrar o crédito como partes (ICMS, PIS/COFINS, CBS/IBS) e nomear quando é estimativa.
- **Do** manter o formulário antes do gráfico no celular, para que a primeira tela permita editar.
- **Do** usar `aria-current`, `aria-invalid`, `aria-describedby` e foco visível.

### Don't:
- **Don't** usar kicker/eyebrow acima de um `h1`; o título carrega o contexto.
- **Don't** usar faixa lateral colorida em item ativo, card ou callout.
- **Don't** introduzir uma segunda cor de acento, gradiente ou glow.
- **Don't** arredondar dados (barras, tabelas, trilhos) nem usar cards para conteúdo.
- **Don't** usar Sora em corpo, label ou número; mono não é texto corrido.
- **Don't** esconder o insight ou a composição no mobile em vez de refluí-los.
- **Don't** deixar o resultado grande obsoleto depois de uma edição sem sinalizar.
- **Don't** grafar hex fora dos tokens; componentes usam `var(--…)`.
