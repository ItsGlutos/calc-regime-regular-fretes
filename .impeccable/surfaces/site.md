# Surface: site / home

**Mode:** Persuade
**Target:** `site/` — página única publicada em GitHub Pages.
**Status:** nova superfície dentro do mundo visual estabelecido em `DESIGN.md`.

## Visitor, job and action

Quem paga frete (contas a pagar, logística, fiscal) chega cético: já viu promessa de "economia de
tributos". Precisa entender, em uma tela, por que o frete mais barato pode custar mais depois do
crédito. A ação primária é **Falar com o time** (LinkedIn do responsável). Ações secundárias: baixar o
desktop para Windows e abrir o repositório.

## Proof and content

- Aceite do projeto: R$ 1.000,00, SP → BA, 2027 — crédito de R$ 155,00 (regular), R$ 85,00 (híbrido) e
  R$ 23,85 (Simples/DAS); líquido de R$ 845,00, R$ 915,00 e R$ 976,15.
- Composição do crédito: ICMS 7,00%, CBS 8,40%, IBS 0,10% no regime regular; o híbrido perde o ICMS.
- Horizonte do regime regular por R$ 1.000,00: 837,50 (2025/2026), 845,00 (2027), 833,50 (2029),
  730,00 (2033) — o primeiro ano acima de hoje é 2027.
- Motores oficiais da Receita (regular 8080, Simples 8082), LC 214/2025, MIT.
- Capturas reais em `app/docs/capturas/`; release do desktop no GitHub.
- Não há clientes, depoimentos, preços ou SLA: a página não inventa nenhum.

## Constraints

- Tema escuro de `DESIGN.md` preservado: grafite, prata, magma; Sora + IBM Plex; fio de 1 px; sem
  sombra, gradiente, glow ou segundo acento; dados retangulares.
- Piso de 11 px, alvos de 44 px, foco visível, `prefers-reduced-motion`, 390 px sem rolagem horizontal.
- Sem backend no Pages: a demonstração é calculada no cliente com as alíquotas publicadas do exemplo.
- A vitrine precisa funcionar sob o nome de repositório que estiver ativo no Pages.

## Memorable moment

O visitante digita outra base de frete na folha e os três líquidos **rolam como um registrador de
tarifa**, mantendo a diferença entre o melhor e o pior na mesma proporção. O mecanismo é a própria
demonstração.

## Unresolved

- Repositório renomeado para `frete-liquido` em 02/12/2026; a base do Pages é derivada do nome ativo.
- Não há versão pública hospedada do app; a página diz isso explicitamente.

## Direction contract

THESIS: A página é uma folha de conferência de frete — título, base editável e três transportadoras na
mesma tabela —, não um hero com captura ao lado e uma grade de cards de recurso abaixo. O produto se
prova na primeira tela.

OWN-WORLD: Grafite `#070B11` como papel, fios de 1 px como pauta, prata `#C3CDDB` como tinta
estrutural e magma `#FF6A2C` só onde há decisão; Sora em display, IBM Plex Sans em corpo e IBM Plex
Mono tabular em todo valor; retângulos, sem sombra, sem segundo acento.

STORY: O visitante entende que o mesmo preço nominal esconde líquidos diferentes, confia porque o
CBS/IBS vem dos motores oficiais, e fala com o time — ou baixa o desktop para conferir o resto.

FIRST VIEWPORT: Topbar de 64 px. H1 em duas linhas (Sora, ~clamp 48–104 px) ocupando a largura; lede de
52 ch à esquerda e o CTA magma "Falar com o time" à direita na mesma faixa. Abaixo, fio de 1 px e a
folha: campo "base do frete" editável com R$ 1.000,00, rota SP → BA e ano 2027 à direita; três linhas de
transportadora com regime, crédito em R$ e %, líquido grande em mono, e a última marcada "crédito abaixo
de 4%". O pé da folha fecha com a diferença (R$ 131,15) e a nota de fonte.

FORM: 1º de 3 estruturas (A folha de conferência; depois O extrato e A mesa de dois motores);
seed: none (unavailable).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict,
DESIGN.md, and every shipping raster carrying its provenance.
