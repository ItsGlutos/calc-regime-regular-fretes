# Matriz de cobertura — auditoria de produto

**Rodada:** 2026-11-29 (linha de base) · **Atualização:** 2026-11-30 (fechamento do norte, commit `d3397b5`)
**Critério:** “alinhado ao norte” = a capacidade ajuda a medir o **baseline**, projeta o **delta** (custo, caixa, crédito) e devolve **recomendação de quanto pagar**. Uma tela bonita que só mostra custo absoluto é **Parcial** ou **Não**.

## A. Capacidades existentes

| # | Capacidade | Implementa? | Testado com asserção? | Documentado? | Alinhado ao norte? | Evidência |
|---|---|---|---|---|---|---|
| 1 | Motor do regime regular (`8080`) | Sim | Sim (testes do motor oficial, não do frete) | Sim | **Parcial** — apura CBS/IBS, mas não paga | `src/main/java/.../frete/`, `README.md:37-44` |
| 2 | Motor do Simples (`8082`) | Sim | Sim (testes do repositório incorporado) | Sim | **Parcial** — apura CBS/IBS do Simples, não paga | `simples-nacional/`, `README.md:44` |
| 3 | Projeção anual do frete (`POST /api/calculadora/frete/projecao`) | Sim | **Só imprime** (`teste-api-frete.mjs`) | Sim | **Parcial** — série de carga, sem baseline/delta/recomendação | `FreteProjecaoService`, `docs/frete.md` |
| 4 | Pagamento de CT-e (`POST .../cte/pagamento`) | Sim | **Não** (nenhum teste de frete) | Sim | **Não** — retenções erradas e dois líquidos | `CtePagamentoService.java`; AUD-001/002 |
| 5 | Produto e contrato (`GET .../produto`, `/anexo`) | Sim | **Só imprime** | Sim | **Não** — diagnóstico, não decisão de pagamento | `ProdutoFreteService`, `docs/produto.md` |
| 6 | `POST /api/simular` (Node) | Sim | **Runtime** (`verificar-app.mjs`), sem unitário | Sim | **Parcial** — custo/crédito de um frete | `app/server.js:1993` |
| 7 | `POST /api/reforma` (Node) | Sim | **Runtime** | Sim | **Parcial** — série antes/depois, com fallback que infla o custo | `app/server.js:1998` |
| 8 | `POST /api/pagador` (Node) | Sim | **Runtime** (`verificar-horizonte.mjs`) | Sim | **Parcial** — piso/equilíbrio corretos (16,25%), mas ainda sem delta/recomendação | `app/pagador.js`; AUD-010 resolvido |
| 9 | `POST /api/comparar` (Node) | Sim | **Runtime** | Sim | **Parcial** — compara custo, não “quanto pagar” | `app/server.js:2008` |
| 10 | Perfis salvos (`/api/perfis`) | Sim | **Runtime** (`verificar-perfis.mjs`) | Sim | **Parcial** — perfil sem ano/regime da pagadora | `app/perfis-store.js`; AUD-016 |
| 11 | `POST /api/perfis/calcular` | Sim | **Runtime** | Sim | **Parcial** — série pelo calendário, não normalizada | `app/perfis.js:495-688` |
| 12 | `POST /api/perfis/comparar` | Sim | **Runtime** | Sim | **Parcial** — ranking por tipo, não normalizado por dias/rota | `app/server.js:1717+` |
| 13 | Tela Calculadora | Sim | **Runtime** | Sim | **Parcial** — hero de custo absoluto, não delta | `index.html:100-133`; `app.js:622` |
| 14 | Tela Horizonte | Sim | **Runtime** | Sim | **Parcial** — crédito efetivo, não delta de custo/caixa | `index.html:329-400`; `app.js:711` |
| 15 | Tela Comparador | Sim | **Runtime** | Sim | **Parcial** — custo estimado, texto “custo real” | `index.html:402-405`; AUD-013 |
| 16 | Tela Memória | Sim | **Runtime** | Sim | **Não** — memória de 2026 enganosa | `server.js:589-598`; AUD-004 |
| 17 | Exportação JSON | Sim | **Runtime** | Sim | **Parcial** — retrato, não livro | `app/public/app.js` |
| 18 | App desktop (Avalonia) | Sim | Sim (32 testes do Core) | Sim | **Parcial** — regras locais, sem motores oficiais/retenções | `desktop/`, `.github/workflows/desktop.yml` |
| 19 | Scripts de verificação | Sim | **Runtime** (poucas asserções) | Sim | **Parcial** — verificam UI, não contas críticas | `scripts/verificar-*.mjs` |
| 20 | Testes Java | Sim (motor) | Sim (motor oficial) | Sim | **Não** — nenhum teste de Frete/Cte | `src/test/java`; AUD-015 |

## B. Mudanças do plano N1–N11

| N | Mudança | Implementa? | Testado com asserção? | Documentado? | Alinhado ao norte? | Evidência |
|---|---|---|---|---|---|---|
| N1 | Baseline explícito e normalização | **Parcial** | **Não** | **Parcial** | **Parcial** | `perfis.js:495-688`; falta `CALCULADO/INFORMADO`, `cargaEfetiva`, `caixaFisco` |
| N2 | Motor de deltas (custo, caixa, crédito) | **Parcial** | **Não** | **Parcial** | **Parcial** | `pagador.js:41-296`; falta `delta.custo/caixa/credito` e identidade |
| N3 | Série mensal/anual normalizada | **Parcial** | **Não** | **Parcial** | **Parcial** | `perfis.js:572-601`; usa calendário, não `dias` fixo |
| N4 | Recomendação acionável e break-even | **Parcial** | **Não** | **Parcial** | **Parcial** | `pagador.js:298-489`; falta `precoTeto/diariaTeto/gap` no contrato |
| N5 | Retenções e caixa único | **Não** (o existente está errado) | **Não** | **Parcial** | **Não** | `CtePagamentoService.java:58-60`; AUD-001/002 |
| N6 | Split como parâmetro | **Não** | **Não** | **Parcial** | **Não** | `CtePagamentoService.java:500`; AUD-003 |
| N7 | Pagadora Simples/MEI + proporção | **Não** no Node; **Parcial** no Java | **Não** | **Parcial** | **Não** | `domain.js:253-270`; AUD-005/006 |
| N8 | Interface do norte | **Não** | **Não** | **Parcial** | **Não** | `index.html:102`; hero absoluto |
| N9 | Proveniência e rótulos de certeza | **Parcial** | **Não** | **Parcial** | **Parcial** | `domain.js:154-164`; falta `certeza/fonte` por linha |
| N10 | Testes com asserção e CI | **Não** | **Não** | **Parcial** | **Não** | `teste-api-frete.mjs`; AUD-015 |
| N11 | Persistência do cenário e textos | **Parcial** | **Não** | **Parcial** | **Não** | `app.js:1168-1181`; AUD-013/016 |

## C. Leitura rápida

- **Implementa:** 20 capacidades existentes, mas nenhuma entrega o ciclo completo baseline → delta → recomendação. Das 11 mudanças, 0 estão completas; 6 parciais (N1–N4, N9, N11) e 5 ausentes/erradas (N5–N8, N10).
- **Testado com asserção:** o motor oficial e o desktop têm testes; o **frete** (projeção, CT-e, crédito, perfil, norte) não tem teste unitário. O contrato só imprime.
- **Documentado:** a documentação é rica, mas em vários pontos divergente do código: 2026 16,25 × 17,25; fevereiro/2026 19 × 20; “31 itens” fixos; “split a partir de 2027”; “custo real”.
- **Alinhado ao norte:** nenhuma capacidade é **Sim** pleno; as melhores são **Parciais** porque medem custo/crédito, mas não dizem “quanto pagar contra o que pagamos hoje”.

---

## D. Atualização 2026-11-30 — rodada do norte (commit `d3397b5`)

**Critério:** a capacidade entrega **baseline** (o que pagamos hoje), **delta** (custo/caixa/crédito) e **quanto pagar** (preço-teto com data e impacto anual), com prova de asserção e texto honesto. A coluna “Testado” separa `node --test` (90 na rodada, 95 na revisão), `RetencaoCteServiceTest` (6), contrato Java (10 asserções) e prova de runtime de API; na revisão a **UI foi exercitada no navegador in-app**.

### D.1 Capacidades existentes

| # | Capacidade | Implementa? | Testado com asserção? | Documentado? | Alinhado ao norte? | Evidência 30/11 |
|---|---|---|---|---|---|---|
| 3 | Projeção anual (`/api/calculadora/frete/projecao`) | Sim | Contrato Java (10 asserções) | Sim | **Parcial** — insumo do norte, não decisão | `teste-api-frete.mjs` OK; 2026 16,25%, 2027 15,5%, 2033 27% |
| 4 | Pagamento de CT-e | Sim | **Sim** (6 Java + contrato) | Sim | **Parcial** — retenções/split corretos; falta B2C no CT-e | AUD-001/002/003 resolvidos |
| 6 | `POST /api/simular` | Sim | **Sim** (retenções + contrato) | Sim | **Parcial** — memória de 2026 corrigida (665,00) | AUD-004 resolvido |
| 7 | `POST /api/reforma` | Sim | Runtime | Sim | **Parcial** — série antes/depois | — |
| 8 | `POST /api/pagador` | Sim | **Sim** (`pagador.test.js`) | Sim | **Parcial** — piso/equilíbrio/repasse | C8/C9 API OK |
| 9 | `POST /api/comparar` | Sim | Runtime | Sim | **Parcial** — compara custo | — |
| 10 | Perfis salvos (`/api/perfis`) | Sim | Runtime | Sim | **Parcial** — não salva o cenário do norte | AUD-016 reaberto |
| 11 | `POST /api/perfis/calcular` | Sim | **Sim** (`perfis.test.js`) | Sim | **Parcial** — série pelo calendário, não normalizada | C17 fecha |
| 12 | `POST /api/perfis/comparar` | Sim | Runtime | Sim | **Parcial** — ranking por tipo | — |
| 13 | Tela Norte (antiga Calculadora) | Sim | **Sim** (API + navegador na revisão) | Sim | **Sim** — baseline 2026 com 19 dias e recomendação coerente | AUD-025/026 resolvidos; C1/C6 |
| 14 | Tela Horizonte | Sim | **Sim** (navegador na revisão) | Sim | **Parcial** — crédito efetivo; série de delta | 8 barras/8 linhas no código |
| 15 | Tela Comparador | Sim | **Não** | Sim | **Parcial** — “custo estimado” | — |
| 16 | Tela Memória | Sim | **Sim** (`/api/simular` na revisão) | Sim | **Parcial** — 665,00 e nota do art. 348 em 2026 | AUD-004 resolvido |
| 17 | Exportação JSON | Sim | Runtime | Sim | **Parcial** — retrato | — |
| 18 | App desktop | Sim | **Sim** (32 Core) | Sim | **Parcial** — sem motores oficiais/retenções | — |
| 19 | Scripts de verificação | Sim | **Sim** (10 asserções) | Sim | **Parcial** — verificam API/UI, não contas críticas | `teste-api-frete.mjs` |
| 20 | Testes Java | Sim | **Sim** (motor + 6 retenção) | Sim | **Parcial** — frete coberto na retenção | `RetencaoCteServiceTest` |

### D.2 Mudanças do plano N1–N11

| N | Mudança | Implementa? | Testado com asserção? | Documentado? | Alinhado ao norte? | Evidência 30/11 |
|---|---|---|---|---|---|---|
| N1 | Baseline explícito e normalização | **Sim na API** | **Sim** (`norte.test.js` + `perfis.test.js`) | Sim (`docs/frete.md:686-728`) | **Sim** — a UI usa o calendário de 2026 (AUD-025 resolvido) | `norte.js:358-959`; C1/C12 |
| N2 | Motor de deltas | **Sim** | **Sim** | Sim | **Sim** na API | C2/C8/C9; `montarDelta` |
| N3 | Série mensal/anual normalizada | **Sim** | **Sim** | Sim | **Sim** na API; UI não exibe os dois totais | C3–C5; `docs/frete.md:784-808` |
| N4 | Recomendação e break-even | **Sim** | **Sim** (TRAVADO/REPASSE/NEGOCIADO) | Sim | **Sim** na API | AUD-026 resolvido; C6/C7 |
| N5 | Retenções e caixa único | **Sim** | **Sim** (6 Java + Node) | Sim | **Sim** — MEI escolhível na UI | AUD-001/002/012 resolvidos |
| N6 | Split como parâmetro | **Sim** | **Sim** | Sim — 2027 facultativo, 2028 B2B | **Sim** | AUD-003/013 resolvidos |
| N7 | Pagadora Simples/MEI + proporção | **Sim** | **Sim** | Sim | **Sim** na API | C10–C12; 4 regimes |
| N8 | Interface do norte | **Sim** | **Sim** (navegador na revisão) | Sim | **Sim** — AUD-025/026 corrigidos | `index.html:100-405`; `app.js:672-992` |
| N9 | Proveniência e selos | **Sim na API** | **Sim** (`norte.test.js`) | Sim | **Parcial** — premissa de diária/dias não aparece na UI | AUD-027 |
| N10 | Testes com asserção e CI | **Sim** | **Sim** | Sim | **Sim** | 95 Node; 6 Java; contrato; `app.yml` |
| N11 | Persistência do cenário e textos | **Parcial** | **Parcial** | Sim — textos corrigidos | **Parcial** — AUD-016 | `perfis-store.js:18`; `app.js:1411+` |

### D.3 Leitura rápida de 30/11

- **API:** o ciclo baseline → delta → quanto pagar está implementado e fecha (C1–C17); 95 testes Node e 6 Java passam; o contrato Java tem 10 asserções.
- **UI:** aprovada na revisão de 30/11 para o fluxo do norte. Novembro/2027: “hoje” 55.693,75, ΔCusto +498,75, “pague até” 65.909,76 e aviso dos 20 dias de 2027; o seletor `tipoTransportador` envia `MEI` e o perfil Autônomo/MEI oferece TAC/MEI (AUD-025/026/012 resolvidos).
- **Texto:** `app/public/**` e os dois documentos de produto estão sem as promessas proibidas; a memória de 2026 mostra 665,00 e a nota do art. 348 (AUD-004/013 resolvidos).
- **Persistência:** o cenário continua sem salvar ano/regime/tipo/proporção/política (AUD-016); a versão do store segue 1.
- **Abertos:** AUD-016 (P2), AUD-018 (P2), AUD-019 (P2), AUD-027 (P2), AUD-028 (P2) e AUD-029 (P3).
- **Bloqueado:** motor Simples (`8082`), GitHub Actions e suíte Java completa; a prova visual foi feita no navegador in-app.

### D.4 Fechamento da revisão de 30/11

| Achado | Prova | Resultado |
|---|---|---|
| AUD-025 | Navegador em novembro/2027 | Hoje R$ 55.693,75; Cenário R$ 56.192,50; ΔCusto +R$ 498,75; “pague até” R$ 65.909,76; aviso dos 20 dias de 2027 |
| AUD-026 | `POST /api/norte` | NEGOCIADO 57.000 → `PAGAR_ATE`/−90.345,00; REPASSE 65.909,76 → `MANTER`; TRAVADO → `RENEGOCIAR`/+5.985,00; sem “sobe −” |
| AUD-004 | `POST /api/simular` e `POST /api/norte` | `creditoPerdido`/`creditoNaoAproveitado` = **665,00** em 2026; nota do art. 348 |
| AUD-012 | Navegador + `POST /api/norte` | Seletor oferece TAC/MEI no perfil Autônomo/MEI; corpo enviado com `tipoTransportador: MEI`; MEI 798,00 × TAC 2.728,25 |
| AUD-013 | Busca em `app/public/**`, `docs/frete.md`, `docs/produto.md` | Sem “custo real”, “crédito garantido” e “split a partir de 2027”; 2027 facultativo/2028 B2B |

**Placar da revisão:** P0 0, P1 0, P2 5, P3 1. Testes: **95 Node**, 6 Java de retenção.
