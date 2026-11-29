# Matriz de cobertura — auditoria de produto

**Rodada:** 2026-11-29 (linha de base)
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
