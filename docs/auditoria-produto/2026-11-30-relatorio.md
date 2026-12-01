# Auditoria de produto — fechamento da rodada do “norte”

**Rodada:** 2026-11-30
**Commit:** `d3397b5` (`fix(frete): textos e promessas do produto (N11)`), árvore suja com `README.md`, `designs/frete-liquido-painel/project/*`, `docs/auditoria/` e `docs/auditoria-design.md` — **não tocados**.
**Revisão:** 2026-11-30, após a correção do P0 e dos P1 na árvore de trabalho. O retrato original da auditoria fica abaixo; o status novo está na §1.1 e em cada achado.
**Escopo:** fechamento da implementação N1–N9 e N11 contra o norte e contra os critérios C1–C22 do documento 08; revisão dos 24 achados anteriores (AUD-001–AUD-024).
**Ambiente:** app Node (`5180`) **online**; motor regular (`8080`) **online** (o `/api/saude` do Node o vê; a rota direta `/api/saude` do Java é 404, mas `/api/calculadora/frete/*` responde); motor Simples (`8082`) **offline**; navegador de auditoria (`browse`) **paired-offline** na rodada, sem prova visual. Na revisão, o navegador in-app abriu a UI e confirmou novembro/2027 e o seletor de tipo. Node 24.22.0. Nenhum arquivo de `app/`, `src/`, `desktop/`, `scripts/`, `docs/produto.md`, `docs/frete.md` ou `designs/` foi alterado pela auditoria original.
**Provas executadas:** `node --test` (90/90 na rodada; **95/95 na revisão**), `.\mvnw.cmd -o test -Dtest=RetencaoCteServiceTest` (6/6, exit 0), `node scripts/teste-api-frete.mjs` (10 asserções, “Todas as verificações passaram”), chamadas a `POST /api/norte`, `POST /api/simular` e `POST /api/calculadora/frete/cte/pagamento`, recálculo por fora e leitura de código/HTML/JS.

---

## 1. Veredito em três linhas

1. **O núcleo do norte (API) fecha:** baseline 2026 de R$ 66.500,00 → crédito R$ 10.806,25 → custo R$ 55.693,75; ΔCusto 2027 `+498,75`, 2033 `−7.148,75`; preço-teto R$ 65.909,76 (2027) e R$ 76.292,81 (2033); a identidade `ΔCusto = ΔCaixa − ΔCrédito` fecha em todas as linhas e em `deltaAnual`.
2. **O produto ainda não pode ser usado para decidir 2027+ na tela:** a UI chama o norte com os dias do **ano selecionado** como se fossem os dias de 2026. Em novembro/2027 ela mostra “hoje” R$ 58.625,00, ΔCusto `+525,00` e “pague até” **R$ 69.378,70**; o correto é “hoje” R$ 55.693,75, `+498,75` e **R$ 65.909,76** (AUD-025, P0).
3. **Textos e persistência não fecharam:** `docs/frete.md` e `docs/produto.md` ainda tratam o split como fato em 2027 (AUD-013), a memória de 2026 ainda diz que “todo o destaque é aproveitado” (AUD-004), o MEI não tem escolha de tipo na UI (AUD-012), o cenário não salva ano/regime/proporção (AUD-016) e `UTEIS_SABADO` não alerta a EC 141 (AUD-018).

### 1.1 Fechamento após a correção

| Achado | Status | Evidência da correção |
|---|---|---|
| **AUD-025** P0 | **Resolvido** | `perfis.js` expõe `base.calendario` de 2026; `app.js` usa 19 dias em novembro e mostra os 20 de 2027 só no aviso; navegador: Hoje R$ 55.693,75, Cenário R$ 56.192,50, ΔCusto +R$ 498,75, “pague até” R$ 65.909,76 |
| **AUD-026** P1 | **Resolvido** | `recomendar` usa `cenario.bruto` como preço atual; runtime NEGOCIADO 2027 (57.000) → `PAGAR_ATE`/−90.345,00 sem “sobe −”; REPASSE (65.909,76) → `MANTER`; TRAVADO → `RENEGOCIAR`/+5.985,00 |
| **AUD-004** P1 | **Resolvido** | `avaliarCredito` não zera mais `creditoPerdido` em 2026 e `norte.js` compara `cargaDestacada − creditoAproveitavel`; runtime `/api/simular` e `/api/norte` devolvem **665,00**, com a nota do art. 348 |
| **AUD-012** P1 | **Resolvido** | `index.html` ganhou `tipoTransportador`; `/api/opcoes` expõe TDE/TAC/Simples/MEI e a compatibilidade por perfil; MEI → retenção 798,00, TAC → 2.728,25; navegador enviou `tipoTransportador: MEI` |
| **AUD-013** P1 | **Resolvido** | `docs/frete.md` e `docs/produto.md` passaram a dizer 2027 facultativo/gradual e 2028 B2B; busca sem “custo real”, “crédito garantido” e “split a partir de 2027” |
| **AUD-016** P2 | Aberto | Cenário salvo ainda não persiste ano/regime/tipo/proporção/política |
| **AUD-018** P2 | Aberto | `UTEIS_SABADO` ainda sem alerta da EC 141 |
| **AUD-019** P2 | Aberto | `docs/perfis.md` ainda erra fevereiro/2026 |
| **AUD-027** P2 | Aberto | UI ainda não compõe a premissa de diária/dias no selo do custo |
| **AUD-028** P2 | Aberto | UI ainda não coleta insumos para o piso/gap do Simples |
| **AUD-029** P3 | Aberto | Contagem de testes e resíduos do doc 08 |

**Placar:** P0 0, P1 0, P2 5, P3 1 — 23 dos 29 achados resolvidos (18 anteriores + AUD-004, 012, 013, 025, 026). A prova visual pelo navegador do auditor e o motor Simples continuam bloqueados como **frente de ambiente**, não como aprovação.

---

## 2. O que foi verificado e como

| Prova | Comando / rota | Resultado |
|---|---|---|
| Testes Node | `cd app; node --test` | **90 testes na rodada; 95 na revisão, 0 falhas** |
| Testes Java de retenção | `.\mvnw.cmd -o test "-Dtest=RetencaoCteServiceTest" -DfailIfNoTests=false` | **6 testes, 0 falhas**, exit 0 |
| Contrato Java | `node scripts/teste-api-frete.mjs` | 10 asserções `OK`; TDE 71,46/5.883,54; TAC 160,79/5.794,21; identidade do CT-e fecha |
| Norte | `POST http://127.0.0.1:5180/api/norte` | C1–C12 conferem; série de 8 anos e 12 meses confere; proveniência completa |
| CT-e | `POST http://127.0.0.1:8080/api/calculadora/frete/cte/pagamento` | C13–C16 conferem; 2027 `AUTO` sem split, `ATIVO` 506,18; 2028 `AUTO` 506,18; 2026 nunca |
| Recálculo por fora | contas abertas na §6 | Bate na tolerância de R$ 0,02 / 0,01 p.p. |
| UI | leitura de `app/public/index.html` e `app/public/app.js` na rodada; navegador in-app na revisão | O P0 de fiação foi reproduzido pela API e corrigido; a revisão confirmou Hoje 55.693,75, ΔCusto +498,75, “pague até” 65.909,76 e `tipoTransportador: MEI` no corpo enviado |

**Nota de método:** as provas C1–C17 são de **API**. A tela é julgada por leitura de código e pelo payload que ela monta; a prova visual ficou bloqueada (§8). O navegador não foi usado para “aprovar” nada.

---

## 3. Contagem e status dos 24 achados anteriores

| Situação | Qtd. | Achados |
|---|---:|---|
| **Resolvidos** | 23 | AUD-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012, 013, 014, 015, 017, 020, 021, 022, 023, 024, 025, 026 |
| **Abertos** | 6 | AUD-016, 018, 019 (reabertos) + AUD-027, 028, 029 (novos) |

### 3.1 Resolvidos — evidência nova

| ID | Antes | Evidência nova (2026-11-30) |
|---|---|---|
| **AUD-001** P0 | Retenções 1,5%/11%/2,5% sobre base cheia | `RetencaoCteService.java:38-51` (1,2%; 10%; 20%; 11%; 2,5%), `CtePagamentoService.java:215` usa o serviço; runtime TDE 71,46/5.883,54 e TAC 160,79/5.794,21; 6 testes Java |
| **AUD-002** P1 | Dois líquidos no CT-e | `CtePagamentoService.java:226` e `:538` usam a mesma fórmula `base − retenções − split`; runtime 2027 `ATIVO` topo 5.377,36 = comparativo 5.377,36 |
| **AUD-003** P1 | Split como fato em 2027 | `splitAtivo` (`CtePagamentoService.java:293-316`) e `calcularSplitDoAno` (`norte.js:579-620`): 2026 nunca; 2027 `AUTO` 0; 2028 B2B 5.652,50/506,18. Texto residual em AUD-013 |
| **AUD-005** P1 | Pagadora Simples/MEI ausente no Node | `domain.js:317-355` tem 4 regimes; runtime `SIMPLES` e `MEI` → crédito 0, custo 66.500; `/api/opcoes` devolve os 4 |
| **AUD-006** P1 | Crédito integral sem proporção | `norte.js:753-807` aplica `min(potencial × proporção, destaque)` por tributo; runtime 2026 50% → ICMS 2.327,50 + PIS/COFINS 3.075,63 = 5.403,13, custo 61.096,87 |
| **AUD-007** P1 | “Economia” de 7.148,75 em 2033 | `norte.js:1326-1345`: `PAGAR_ATE` com “Hipótese… não um ganho garantido” e o lado do transportador (−7.148,75/mês; −85.785,00/ano para a pagadora) |
| **AUD-008** P1 | Presumido 2027 a 7,0% | Runtime `CUMULATIVO` 2027: 15,50%, crédito 10.307,50, custo 56.192,50; doc 08 linha 727 corrigida para 15,5% |
| **AUD-009** P1 | Identidade com taxas/desconto | `norte.js:864-873` cria `terceiros = taxas − desconto`; runtime taxas 100/desconto 50: desembolso 66.550, soma 66.550, diferença 0,00 |
| **AUD-010** P1 | 17,25% no `fatorRepasse` | Mantido resolvido em 29/11; `percentualTotal` = 16,25%; runtime repasse 65.909,76 / 76.292,81 |
| **AUD-011** P1 | `cargaTransportador` com duas definições | Produto usa a carga efetiva/DAS no piso e o crédito no teto (`norte.js:1076-1082`, `:1191-1198`); resíduo do doc 08 §1.2 em AUD-029 |
| **AUD-014** P1 | `liquidoTransportador` depois do DAS | `perfis.js:580-583` renomeou para `liquidoAposDas` (comentário AUD-014); `norte.js:859` mantém `liquidoTransportador` antes do DAS; documentado em `docs/frete.md:727-728` |
| **AUD-015** P2 | Teste sem asserção / sem CI | 90 testes Node; `scripts/teste-api-frete.mjs:2,178-210` tem `assert` e `process.exitCode`; `.github/workflows/app.yml` roda `node --test`; 6 testes Java |
| **AUD-017** P2 | 16,25 × 17,25 sem adjetivo | `norte.js:914-917` devolve `cargaDestacadaPct` 17,25 e `cargaEfetivaPct` 16,25; `docs/frete.md:123` tem seção “Carga destacada × carga efetiva”; CT-e descreve `percentualTributos` como “tributos embutidos no documento” |
| **AUD-020** P2 | `desembolsoPagadora` duplicado | Só existe `desembolsoTotal` (`CtePagamentoOutput.java:102-103`); `desembolsoPagadora` não existe em `src/main/java` |
| **AUD-021** P2 | Troca de 885.500 por 798.000 | API devolve `totalAnoNormalizado` 798.000 e `totalAnoCalendario` 885.500 (2026) / 892.500 (2027); `docs/frete.md:784-808`; a UI não exibe os dois totais (resíduo de UI, §7) |
| **AUD-022** P2 | Simples 2033 sem números | Runtime `SIMPLES_DAS` 2033, DAS 12%, insumos 60%: piso 73.176,91, teto 67.857,14, gap 5.319,77, `TROCAR_REGIME`; `norte.js:1179-1198` |
| **AUD-023** P2 | `baseLegal` × `fundamento` | Só `fundamento` (`RetencaoCte.java:40-41`); não há `baseLegal` no `src/main/java` |
| **AUD-024** P3 | “31 itens” fixos | `GET /api/calculadora/frete/produto` devolve total 31, 9 prontos, 6 parciais, 16 faltantes; `docs/produto.md:54` idêntico |

---

## 4. Achados ativos

### P0

#### AUD-025 — A tela do Norte contamina o baseline com os dias do ano selecionado; “pague até” sai R$ 3.468,94 acima do correto em 2027
- **Gravidade:** P0   **Tipo:** calculo/ux
- **Estado:** **resolvido em 2026-11-30** (confirmado na rodada)
- **Correção:** `perfis.js` passou a expor `base.calendario` de 2026; `carregarNorte` usa esse calendário no `dias` do baseline e `${linhaNorte.dias}` no hero; o cartão de composição acompanha o mesmo serviço. Navegador: Hoje R$ 55.693,75, Cenário R$ 56.192,50, ΔCusto +R$ 498,75, “pague até R$ 65.909,76 (R$ 3.468,93/dia) até 31/12/2026”; o aviso cita os 20 dias de novembro/2027. Regressão em `perfis.test.js`.
- **Evidência:** `app/public/app.js:672-700` (`carregarNorte`) fixa `ano: 2026`, mas passa `dias: mesRef?.dias`, e `mesRef` vem de `detalhe.meses` do **ano selecionado** (`anoAlvo = detalhe.contexto.anoReferencia`). Em 2027, novembro tem 20 dias úteis; a baseline de 2026 é recalculada com 20 dias. `docs/frete.md:951` aceita “hero +R$ 525,00” com 20 dias, enquanto `docs/frete.md:776` aceita “2027 travado +498,75” com 19 dias.
  - `POST /api/norte` com baseline `ano: 2026, dias: 19` → bruto 66.500,00; crédito 10.806,25; custo **55.693,75**; 2027 ΔCusto **+498,75**; `precoTeto` **65.909,76**.
  - `POST /api/norte` com baseline `ano: 2026, dias: 20` (o que a UI monta para 2027) → bruto **70.000,00**; crédito 11.375,00; custo **58.625,00**; 2027 ΔCusto **+525,00**; `precoTeto` **69.378,70**; recomendação “pague até R$ 69.378,70 (R$ 3.468,94/dia)”.
  - Conta aberta da baseline de 20 dias: 3.500 × 20 = 70.000; 70.000 × 16,25% = 11.375; 70.000 − 11.375 = 58.625. Teto 2027: 58.625 ÷ (1 − 0,155) = 58.625 ÷ 0,845 = **69.378,70**. O teto correto é 55.693,75 ÷ 0,845 = **65.909,76**. Diferença: **R$ 3.468,94/mês**.
- **Esperado:** o baseline “o que pagamos hoje” é 2026 (novembro = 19 dias úteis) e não pode ser alterado pela premissa de calendário do ano do cenário. O delta de 2027 usa 19 dias; os 20 dias de novembro/2027 aparecem como `diasCalendario`/aviso, não no preço-base.
- **Obtido:** a UI usa 20 dias de 2027 no `dias` do baseline de 2026; “Hoje” vira 58.625,00, ΔCusto 525,00 e “pague até” 69.378,70. A tela ainda exibe um aviso de calendário gerado pela própria API (`norte.js:880-886`), mas o número já está contaminado.
- **Impacto no norte:** baseline e quanto pagar.
- **Correção sugerida:** em `carregarNorte`, calcular `dias` do baseline pelo calendário de 2026 (`diasNoMes(2026, mes)`) ou por um `dias` normalizado fixo; enviar os dias do ano selecionado apenas como `diasCalendario`/premissa e mostrar o aviso. Corrigir o aceite de `docs/frete.md:951` para 19 dias.
- **Critério de aceite:** para novembro/2027, a tela mostra “Hoje” 55.693,75, ΔCusto +498,75 e “pague até 65.909,76 (3.468,93/dia) até 31/12/2026” (tolerância R$ 0,02); a diferença de calendário (20 × 19) aparece só no aviso.

### P1

#### AUD-004 — [RESOLVIDO] A memória de 2026 ainda diz que “todo o destaque é aproveitado”
- **Gravidade:** P1   **Tipo:** texto/calculo
- **Estado:** **resolvido em 2026-11-30** (reaberto na rodada)
- **Correção (revisão):** `domain.js` deixou de zerar `creditoPerdido` em 2026; `norte.js` calcula `creditoNaoAproveitado = cargaDestacada − creditoAproveitavel`; `server.js` trocou a nota por “O CBS/IBS de 1,00% da fase de teste é compensado pelo transportador…”. Runtime `/api/simular` 2026, 66.500: **R$ 665,00** e sem “todo o destaque”; `/api/norte`: `creditoNaoAproveitado = 665`; teste em `domain.test.js` e `norte.test.js`.
- **Evidência:** `app/domain.js:593` (`creditoPerdido = Number(ano) === 2026 ? 0 : …`); `app/server.js:590-599` (passo “Crédito não aproveitado” = R$ 0,00 e nota “Todo o destaque do documento é aproveitado pelo pagador.”); runtime `POST /api/simular` 2026, frete 66.500: memória devolve “CBS/IBS destacado 665,00”, “Crédito não aproveitado R$ 0,00” e a frase acima. O novo norte separa `cargaDestacada` 11.471,25 (17,25%) de `cargaEfetiva` 10.806,25 (16,25%), mas devolve `creditoNaoAproveitado = 0` (`norte.js:809`), porque o “potencial” exclui o 1% de teste.
- **Esperado:** em 2026 o destaque de 1% (R$ 665,00 em 66.500) é compensado pelo transportador e não é crédito do adquirente; a memória deve mostrar **665,00** como crédito não aproveitado e não usar “todo o destaque”.
- **Obtido:** 0,00 e a frase “Todo o destaque do documento é aproveitado pelo pagador.”
- **Impacto no norte:** delta/crédito e leitura do baseline.
- **Correção sugerida:** separar “destaque do documento” de “crédito do ano”, devolver `creditoNaoAproveitado = cargaDestacada − creditoAproveitavel` em 2026 (665,00) e corrigir a nota de `server.js`; refletir também no bloco de proveniência do norte.
- **Critério de aceite:** em 2026, frete 66.500: a memória e o norte mostram **665,00** de crédito não aproveitado e não exibem “todo o destaque é aproveitado” (tolerância R$ 0,01).

#### AUD-012 — [RESOLVIDO] O MEI continua sem escolha na UI e o perfil “Autônomo/MEI” ainda retém como TAC
- **Gravidade:** P1   **Tipo:** fiscal/ux
- **Estado:** **resolvido em 2026-11-30** (reaberto na rodada)
- **Correção (revisão):** `index.html` ganhou `#tipoTransportador`; `/api/opcoes` expõe `tiposTransportador` e a lista compatível por perfil; `app.js` lê, envia em `baseline` e filtra por perfil. Navegador: perfil Autônomo/MEI oferece TAC e MEI; o corpo de `/api/norte` saiu com `tipoTransportador: MEI`. Runtime: MEI → **798,00**, TAC → **2.728,25**; testes em `norte.test.js`.
- **Evidência:** `norte.js:230-246` (`TIPO_PADRAO.AUTONOMO_MEI = 'TAC'`), `norte.js:404-423` (default TAC + aviso “MEI é PJ — escolha o tipo MEI”). A API aceita `tipoTransportador: 'MEI'` e o runtime devolve só IRRF 798,00; com `TAC`, devolve IRRF 932,75 + INSS 1.463,00 + SEST/SENAT 332,50 = **2.728,25**. Mas `app/public/index.html` não tem campo `tipoTransportador` e `app/public/app.js:680-699` não o envia; o perfil da UI é só `#regime` (REGIME_REGULAR, SIMPLES_HIBRIDO, SIMPLES_DAS, AUTONOMO_MEI). O usuário que escolhe “Autônomo/MEI” recebe TAC por default e não consegue dizer que é MEI.
- **Esperado:** `AUTONOMO_MEI` + `MEI` → IRRF 1,2%, sem INSS/SEST; `AUTONOMO_MEI` + `TAC` → INSS/SEST; escolha explícita na tela, não só na API.
- **Obtido:** a API permite; a UI não. Em 66.500, a diferença é **R$ 1.930,25** de retenção a mais (2.728,25 − 798,00) para um MEI.
- **Impacto no norte:** quanto pagar/caixa do transportador.
- **Correção sugerida:** adicionar o seletor `tipoTransportador` (TDE/TAC/Simples/MEI) ao formulário e enviá-lo em `baseline`; tornar a escolha obrigatória em `AUTONOMO_MEI` ou separar o perfil em “Autônomo PF” e “MEI PJ”; mostrar o aviso.
- **Critério de aceite:** com o perfil Autônomo/MEI, a tela oferece TAC e MEI; MEI → retenção total 798,00; TAC → 2.728,25 (tolerância R$ 0,01).

#### AUD-013 — [RESOLVIDO] `docs/frete.md` e `docs/produto.md` ainda afirmam que o split começa em 2027
- **Gravidade:** P1   **Tipo:** texto/doc
- **Estado:** **resolvido em 2026-11-30** (reaberto na rodada)
- **Correção (revisão):** `docs/frete.md` passou a dizer 2027 facultativo/gradual, 2028 B2B, e a coluna de 2027 virou “Split payment (cenário `ATIVO`)”; `docs/produto.md` idem. Busca em `app/public/**`, `app/public/legado/**`, `docs/frete.md` e `docs/produto.md` sem “custo real”, “crédito garantido” ou “split a partir de 2027”. Runtime: 2027 `AUTO` 0; `ATIVO` 506,18; 2028 `AUTO` 506,18.
- **Evidência:**
  - `docs/frete.md:356`: “a partir de 2027 o **split payment** segrega o IBS/CBS no pagamento”.
  - `docs/frete.md:348`: tabela do mesmo CT-e mostra 2027 com split **506,18**.
  - `docs/produto.md:45`: “a partir de 2027 o tributo sai do fluxo do transportador”.
  - Contradição interna: `docs/frete.md:848` diz “O split deixou de ser ‘a partir de 2027’ e virou parâmetro”; o runtime 2027 `AUTO` é `split.ativo = false`, `valorSegregado = 0`; 2028 `AUTO` B2B = 506,18.
  - Gate literal C21: `docs/frete.md:997` ainda contém a expressão “custo real” (entre aspas, no changelog), e `docs/frete.md:1006` afirma “zero ocorrências”. Em `app/public/**` e `app/public/legado/**` não há “custo real”, “crédito garantido” nem “split a partir de 2027”; “motor oficial” só aparece qualificado como CBS/IBS.
- **Esperado:** 2027 facultativo/gradual, 2028 B2B; nenhum texto de produto trata 2027 como data certa; a busca de C21 não encontra os termos proibidos (ou o changelog é redigido sem repeti-los).
- **Obtido:** os dois documentos de produto mantêm a promessa de 2027; o próprio `docs/frete.md` se contradiz.
- **Impacto no norte:** delta de caixa de 2027/2028; confiança no contrato.
- **Correção sugerida:** trocar as frases de 356/45 e a coluna de 2027 da tabela por “2027: split facultativo/gradual; o comparativo mostra o cenário `ATIVO`” ou remover o valor de 2027; reescrever o changelog sem repetir “custo real” (ex.: “o termo anterior foi removido”) e ajustar a alegação de zero ocorrências.
- **Critério de aceite:** busca em `app/public/**`, `app/public/legado/**`, `docs/frete.md` e `docs/produto.md` sem “custo real”, “crédito garantido” e “split a partir de 2027”; nenhuma frase afirma split obrigatório em 2027; o exemplo de 2027 `AUTO` mostra split 0 e o `ATIVO` mostra 506,18.

#### AUD-026 — [RESOLVIDO] A recomendação compara o teto com o preço do baseline, não com o preço do cenário; REPASSE e NEGOCIADO devolvem ação/impacto errados
- **Gravidade:** P1   **Tipo:** calculo/ux
- **Estado:** **resolvido em 2026-11-30** (confirmado na rodada)
- **Correção (revisão):** `recomendar` usa `cenario.bruto` como preço atual e textos distinguem “contra o custo de hoje”, sem “sobe −”. Runtime: NEGOCIADO 2027 (57.000) → `PAGAR_ATE`, impacto −90.345,00 e texto “seu custo cai…”/“pague até 65.909,76”; REPASSE 2027 (65.909,76) → `MANTER`; TRAVADO → `RENEGOCIAR` 65.909,76/+5.985,00. Testes em `norte.test.js`.
- **Evidência:** `norte.js:1243` (`const precoAtual = base.bruto`), `norte.js:1313` e `:1326` comparam `be.precoTeto` com esse preço; `norte.js:1315-1324` monta `RENEGOCIAR` e usa `deltaAnual.custo` (sempre contra a baseline).
  - `NEGOCIADO` 2027, diária 3.000 × 19 = 57.000, carga 15,5% → custo 48.165,00; ΔCusto vs baseline **−7.528,75**. A recomendação devolve `RENEGOCIAR` para **65.909,76**, `impactoAnual = −90.345,00` e o texto “Acima disso, seu custo líquido em 2027 sobe **−R$ 90.345,00/ano**”. O cenário já está **abaixo** do teto; a ação correta é manter/pagar até o teto, com impacto próprio do cenário.
  - `REPASSE` 2027: bruto 65.909,76 (já no teto); a recomendação devolve `RENEGOCIAR` para 65.909,76, `impactoAnual = 0` e “sobe R$ 0,00/ano”. Deveria ser `MANTER`.
  - `TRAVADO` 2027: correto (RENEGOCIAR para 65.909,76, impacto +5.985,00/ano).
- **Esperado:** a ação e o impacto devem ser calculados contra o preço que o cenário efetivamente paga (`cenario.bruto`), não contra `base.bruto`; em `NEGOCIADO` abaixo do teto, `PAGAR_ATE`/`MANTER` com o espaço até o teto; em `REPASSE` no teto, `MANTER`.
- **Obtido:** `REPASSE` e `NEGOCIADO` recebem ação/impacto do cenário travado; no `NEGOCIADO` o texto chega a “sobe −R$ 90.345,00/ano”.
- **Impacto no norte:** quanto pagar.
- **Correção sugerida:** usar `cenario.bruto` como preço atual na recomendação e calcular o impacto da diferença entre `cenario.bruto` e `precoTeto` (ou declarar explicitamente que o impacto é contra a baseline e separar a ação do cenário); adicionar testes para `REPASSE` e `NEGOCIADO`.
- **Critério de aceite:** `NEGOCIADO` 2027 a 57.000 → ação `MANTER`/`PAGAR_ATE` coerente e impacto não negativo; `REPASSE` 2027 a 65.909,76 → `MANTER`; `TRAVADO` 2027 → `RENEGOCIAR` 65.909,76/+5.985,00; nenhuma saída contém “sobe −R$”.

### P2

#### AUD-016 — [REABERTO] O cenário salvo continua sem ano, regime da pagadora, tipo de transportador, proporção e política de preço
- **Gravidade:** P2   **Tipo:** dados/ux
- **Estado:** reaberto (estava confirmado em 29/11)
- **Evidência:** `app/public/app.js:1360-1373` (`salvarCenario`) envia só `nome, diaria, ufOrigem, ufDestino, perfil, tipoVeiculo, modoDias, diasFixo, aliquotaCbs, aliquotaIbs, dasTotal, tipoOperacao`; `app/perfis.js:248-371` (`normalizarPerfil`) não tem `anoReferencia`, `regimePagadora`, `tipoTransportador`, `proporcaoTributada`, `politicaPreco`, `diariaNegociada` nem `splitPayment`; `app/perfis-store.js:18` mantém `VERSAO = 1`. Runtime: `normalizarPerfil` com os sete campos devolve só os antigos — **nenhum** dos sete é preservado.
- **Esperado:** salvar 2027/CUMULATIVO/TAC/50%/REPASSE e reabrir com os cinco campos iguais (N11).
- **Obtido:** os campos são descartados; o cenário reabre como 2026/Lucro Real/TDE/100%/TRAVADO.
- **Impacto no norte:** quanto pagar (reabrir muda a recomendação).
- **Correção sugerida:** versão 2 do `perfis.json` com migração; incluir os sete campos em `normalizarPerfil`/`resumoDoPerfil` e no corpo de `salvarCenario`; ler de volta na UI.
- **Critério de aceite:** salvar 2027/CUMULATIVO/TAC/50%/REPASSE e reabrir com os cinco campos iguais; `GET /api/perfis/:id` devolve os campos.

#### AUD-018 — [REABERTO] `UTEIS_SABADO` continua sem alerta/bloqueio da EC 141/2026
- **Gravidade:** P2   **Tipo:** ux/fiscal
- **Estado:** reaberto
- **Evidência:** `app/perfis.js:826-869` (`montarAlertas`) só alerta `FIXO > 26` e faturamento de MEI; não há condição para `modoDias === 'UTEIS_SABADO'` nem para a data de 16/12/2026. A descrição em `app/perfis.js:42-47` cita a EC 141, mas não gera alerta. Runtime `POST /api/perfis/calcular` com `modoDias: UTEIS_SABADO`, 2027: 304 dias e **nenhum** alerta da EC 141 (só o alerta de diária).
- **Esperado:** a partir de 16/12/2026, alertar/bloquear o 6×1 para motorista empregado (PJ); manter livre para autônomo/MEI com confirmação.
- **Obtido:** o modo é aceito silenciosamente, inclusive para PJ.
- **Impacto no norte:** dias/jornada e custo; risco trabalhista.
- **Correção sugerida:** incluir o alerta em `montarAlertas` com a data de corte e o tipo de transportador; testar 15/12/2026 × 16/12/2026 e autônomo × PJ.
- **Critério de aceite:** `UTEIS_SABADO` + PJ + data ≥ 16/12/2026 → alerta/bloqueio; autônomo/MEI → confirmação; teste com as duas datas.

#### AUD-019 — [REABERTO] `docs/perfis.md` continua errando o mínimo de fevereiro/2026
- **Gravidade:** P2   **Tipo:** doc
- **Estado:** reaberto
- **Evidência:** `docs/perfis.md:41-42` (“mínimo de 19 em fevereiro e novembro”); `calendarioDoAno(2026, 'UTEIS')` dá **fevereiro = 20** e **novembro = 19**; `app/perfis.test.js` já trava “fevereiro/2026 tem 20 dias úteis (Carnaval só entra em UTEIS_EFETIVOS)”.
- **Esperado:** “mínimo de 19 em novembro; fevereiro tem 20 no modo `UTEIS` (19 no `UTEIS_EFETIVOS`, pelo Carnaval)”.
- **Obtido:** a frase atribui 19 a fevereiro no modo padrão.
- **Impacto no norte:** nenhum no cálculo; documentação divergente.
- **Correção sugerida:** corrigir a frase e citar o modo.
- **Critério de aceite:** a frase bate com `diasNoMes(2026, 2, 'UTEIS') = 20`.

#### AUD-027 — A UI não mostra a premissa de diária/dias e rotula o custo apenas como Lei/Referência
- **Gravidade:** P2   **Tipo:** ux/texto
- **Estado:** confirmado (novo)
- **Evidência:** `norte.js:1093` devolve `premissa: PREMISSA_OPERACIONAL` (certeza `PREMISSA`, fonte `CONTRATO`) em cada linha; `app/public/app.js:720-723` usa `selo(linhaNorte)`, que lê `linha.certeza` (LEI em 2026, REFERENCIA em 2027+); `renderizarProcedencia` (`app.js:840-846`) lista “Custo do frete”, “Crédito”, “Retenções”, “Split” e “Preço-teto”, mas **não** lista `linha.premissa`. `docs/frete.md:974` e `:987` dizem que diária/dias/rota são `PREMISSA` e que o bloco lista custo, crédito, retenções, split e preço-teto.
- **Esperado:** o custo de uma linha deve mostrar que o preço (diária × dias) é premissa, além da norma do ano; o bloco deve listar “Diária e dias” como `PREMISSA`.
- **Obtido:** o selo do custo diz “Lei” em 2026 e “Referência” em 2027+, sem a premissa operacional; o usuário pode tratar o preço como norma.
- **Impacto no norte:** leitura do baseline/delta (confiança).
- **Correção sugerida:** adicionar `{ rotulo: 'Diária e dias', origem: linha.premissa }` ao bloco e/ou compor o selo do custo com “Lei/Referência + Premissa”; mostrar a nota da fonte `CONTRATO`.
- **Critério de aceite:** a tela de 2026/2027 exibe um selo “Premissa” para diária/dias e a nota “vem do contrato e da política da empresa”; o bloco lista os seis itens.

#### AUD-028 — A UI não coleta `insumos`; no Simples/DAS o piso e o gap não são calculados e a recomendação vira `PAGAR_ATE`
- **Gravidade:** P2   **Tipo:** ux/calculo
- **Estado:** confirmado (novo)
- **Evidência:** `app/public/index.html` não tem campo `insumos` e `app/public/app.js:680-699` não o envia; `norte.js:1179-1190` só calcula `precoPiso` no Simples/MEI com `dasTotal` **e** `insumos`; `norte.js:1495-1506` avisa que o piso não é calculado. Runtime 2033 `SIMPLES_DAS`, DAS 12%:
  - sem `insumos`: `precoPiso = null`, `gap = null`, recomendação **`PAGAR_ATE` 67.857,14**, impacto −15.960,00/ano;
  - com `insumos = 60`: `precoPiso = 73.176,91`, `precoTeto = 67.857,14`, `gap = 5.319,77`, recomendação **`TROCAR_REGIME`** (“não há faixa de acordo”).
- **Esperado:** a tela do Simples/DAS coleta a parcela de insumos e mostra o piso/gap; sem isso, não pode afirmar “pague até” como se houvesse faixa.
- **Obtido:** a UI não coleta `insumos`; o usuário vê `PAGAR_ATE` onde o cenário completo diz que não há faixa.
- **Impacto no norte:** quanto pagar no Simples/DAS.
- **Correção sugerida:** expor `insumos` no formulário (quando Simples/DAS), enviá-lo em `baseline` e exibir o `gap`/`TROCAR_REGIME`; manter o aviso quando ausente.
- **Critério de aceite:** Simples/DAS 2033, DAS 12%, insumos 60% pela tela → piso 73.176,91, teto 67.857,14, gap 5.319,77 e `TROCAR_REGIME` (tolerância R$ 0,02).

### P3

#### AUD-029 — Documentação residual: contagem de testes, status do N6 e frase antiga do doc 08
- **Gravidade:** P3   **Tipo:** doc
- **Estado:** confirmado (novo)
- **Evidência:** `docs/frete.md:749` diz “61 testes Node no total”, mas o `node --test` tem **90**; `docs/frete.md:763` diz que `ATIVO` “fica para o N6” e `:782` diz “O split payment fica para o N6”, mas o N6 está implementado e o `ATIVO` funciona (506,18 em 2027); o doc 08 §1.2 (`:134`) ainda diz “`cargaTransportador = crédito do pagador`”, enquanto o produto usa a carga efetiva no piso e o crédito no teto.
- **Esperado:** documentação alinhada ao código e à contagem atual.
- **Obtido:** números/status antigos e uma frase que o produto não segue.
- **Impacto no norte:** nenhum no número; leitura.
- **Correção sugerida:** atualizar a contagem para 90, remover “fica para o N6” e corrigir a frase do doc 08 (ou marcá-la como histórica).
- **Critério de aceite:** a contagem no doc = `node --test`; nenhuma menção a “fica para o N6”; o doc 08 não afirma a igualdade de carga/crédito como regra.

---

## 5. Planilha C1–C22 (execução de 30/11/2026)

| # | Checagem | Classificação | Conta/evidência | Observação |
|---|---|---|---|---|
| C1 | Baseline 2026 | **Confirmado (API)** | 66.500 × 16,25% = 10.806,25; custo 55.693,75; IRRF 798,00 | UI para 2027 contamina (AUD-025) |
| C2 | Identidade do delta 2027 | **Confirmado** | ΔCusto 498,75 = 0 − (−498,75) | Fecha |
| C3 | Normalização 2027 | **Confirmado (API)** | `meses[11]/2027`: dias 19, `diasCalendario` 20; soma normalizada 798.000, calendário 892.500 | UI usa 20 no baseline (AUD-025) |
| C4 | Série 2026 | **Confirmado** | 228 × 3.500 = 798.000; 253 × 3.500 = 885.500 | Fecha |
| C5 | Série 2027 | **Confirmado** | 255 × 3.500 = 892.500 | Fecha |
| C6 | Preço-teto 2027 | **Confirmado (API)** | 55.693,75 ÷ 0,845 = 65.909,76; ÷ 19 = 3.468,93; −0,8876% | UI mostra 69.378,70 (AUD-025) |
| C7 | Preço-teto 2033 | **Confirmado** | 55.693,75 ÷ 0,73 = 76.292,81; ÷ 19 = 4.015,41; +14,726% | Fecha |
| C8 | Repasse 2027 | **Confirmado** | 66.500 × 0,8375 ÷ 0,845 = 65.909,76; ΔCaixa −590,24; ΔCusto 0 | Recomendação errada (AUD-026) |
| C9 | Repasse 2033 | **Confirmado** | 66.500 × 0,8375 ÷ 0,73 = 76.292,81; ΔCaixa +9.792,81 | `PROVISIONAR_CAIXA` correto |
| C10 | B2C 2026 | **Confirmado** | Crédito 0; custo 66.500 | Fecha |
| C11 | Simples pagadora 2026 | **Confirmado** | Crédito 0; custo 66.500 | 4 regimes no Node |
| C12 | Proporção 50% | **Confirmado** | Série 2026: 5.403,13 / custo 61.096,87; baseline intocada 10.806,25 / 55.693,75 | Baseline intocável (correto) |
| C13 | TDE CT-e | **Confirmado** | 5.955 × 1,2% = 71,46; líquido 5.883,54; desembolso 5.955 (sem vale) | Com vale 320: 6.275 |
| C14 | TAC CT-e | **Confirmado** | IRRF 0; INSS 131,01; SEST 29,78; total 160,79; líquido 5.794,21 | Fecha |
| C15 | Split 2027 `ATIVO` | **Confirmado** | 5.955 × 8,5% = 506,18; líquido 5.377,36; desembolso 5.955 (sem vale) | `AUTO` 2027 = 0 (correto) |
| C16 | Identidade CT-e | **Confirmado** | 6.203,54 + 71,46 = 6.275,00 (com vale); 5.883,54 + 71,46 = 5.955 (sem) | Fecha |
| C17 | Memória fecha | **Confirmado (números)** | `/api/perfis/calcular`: bruto 885.500 = soma dos meses; líquido 741.606,25 = soma | Texto de 2026 errado (AUD-004) |
| C18 | Teste com asserção | **Confirmado** | `teste-api-frete.mjs`: 10 `assert`, `process.exitCode = 1`; saiu 0 | Fecha |
| C19 | CI Node | **Confirmado** | `.github/workflows/app.yml` roda `node --test` em push/PR | Workflow não executado no GH |
| C20 | Cenário salvo | **Divergente** | `normalizarPerfil` descarta os 7 campos; store v1 | AUD-016 |
| C21 | Texto proibido | **Divergente** | `docs/frete.md:356` e `docs/produto.md:45` (2027); `docs/frete.md:997` “custo real” | AUD-013 |
| C22 | EC 141 | **Divergente** | `montarAlertas` sem `UTEIS_SABADO`; runtime sem alerta | AUD-018 |

**Contagem:** **19 confirmados** (C1–C19; C3/C6/C17 confirmados na API e C17 por números) e **3 divergentes** (C20, C21, C22). C3 e C6 têm a **API** confirmada, mas a **UI** diverge por AUD-025; essa é uma falha de fiação da tela, não da conta da API.

---

## 6. Contas abertas (recálculo por fora)

### 6.1 Baseline 2026 (C1)
- Bruto: 3.500,00 × 19 = **66.500,00**.
- Carga destacada: 66.500 × 17,25% = **11.471,25**.
- Carga efetiva (sem o 1% de teste): 66.500 × 16,25% = **10.806,25**.
- Crédito: 10.806,25; custo: 66.500 − 10.806,25 = **55.693,75**.
- IRRF: 66.500 × 1,2% = **798,00**; líquido: 65.702,00; caixa do Fisco: 798,00; soma 66.500,00.

### 6.2 Delta 2027 (C2)
- Crédito 2027: 66.500 × 15,5% = **10.307,50**; custo: 66.500 − 10.307,50 = **56.192,50**.
- ΔCusto: 56.192,50 − 55.693,75 = **+498,75**.
- ΔCaixa: 0 (preço travado); ΔCrédito: 10.307,50 − 10.806,25 = **−498,75**. Identidade: 498,75 = 0 − (−498,75). **Fecha.**
- `deltaAnual`: 498,75 × 12 = **5.985,00**; `deltaAnual.credito` = −5.985,00.

### 6.3 Delta 2033 (C7)
- Crédito: 66.500 × 27% = **17.955,00**; custo: 66.500 − 17.955,00 = **48.545,00**.
- ΔCusto: 48.545,00 − 55.693,75 = **−7.148,75**; ΔCusto anual: **−85.785,00**.
- O transportador sob preço travado perde 7.148,75/mês (55.693,75 → 48.545,00): o número é divisão de ganho, não economia de mercado.

### 6.4 Preço-teto (C6/C7)
- 2027: 55.693,75 ÷ (1 − 0,155) = 55.693,75 ÷ 0,845 = **65.909,76**; ÷ 19 = **3.468,93**; (65.909,76 ÷ 66.500 − 1) × 100 = **−0,8876%**.
- 2033: 55.693,75 ÷ 0,73 = **76.292,81**; ÷ 19 = **4.015,41**; **+14,726%**.

### 6.5 Repasse (C8/C9)
- 2027: 66.500 × (1 − 0,1625) ÷ (1 − 0,155) = 66.500 × 0,8375 ÷ 0,845 = **65.909,76**; ΔCaixa = 65.909,76 − 66.500 = **−590,24**; ΔCusto = 0; ΔCrédito = −590,24.
- 2033: 66.500 × 0,8375 ÷ 0,73 = **76.292,81**; ΔCaixa = **+9.792,81**; ΔCusto = 0; ΔCrédito = +9.792,81.

### 6.6 Proporção 50% (C12)
- 2026: 66.500 × 16,25% = 10.806,25; × 50% = **5.403,13**; custo 66.500 − 5.403,13 = **61.096,87**.
- Detalhe por tributo: ICMS 4.655 × 50% = 2.327,50; PIS/COFINS 6.151,25 × 50% = 3.075,63; CBS/IBS 0 (2026); total 5.403,13. Cada parcela ≤ destaque.

### 6.7 CT-e (C13–C16)
- TDE: 5.955 × 1,2% = **71,46**; líquido 5.955 − 71,46 = **5.883,54**.
- TAC: IRRF base 10% = 595,50 → tabela 2025 → **0**; INSS 11% × (20% × 5.955 = 1.191) = **131,01**; SEST/SENAT 2,5% × 1.191 = **29,78**; total **160,79**; líquido **5.794,21**.
- Split 2027 `ATIVO`: 5.955 × (8,4% + 0,1%) = 5.955 × 8,5% = **506,18**; líquido 5.955 − 71,46 − 506,18 = **5.377,36**; caixa do Fisco 577,64.
- Identidade com vale 320: 5.883,54 + 320 = 6.203,54; 6.203,54 + 71,46 = **6.275,00**; desembolso 5.955 + 320 = 6.275,00.

### 6.8 UI de 2027 (AUD-025)
- A UI monta baseline `ano: 2026`, `dias: 20` (novembro/2027): 3.500 × 20 = **70.000,00**; 70.000 × 16,25% = **11.375,00**; custo **58.625,00**.
- 2027: 70.000 × 15,5% = 10.850,00; custo 59.150,00; ΔCusto **+525,00**.
- Teto: 58.625,00 ÷ 0,845 = **69.378,70**; ÷ 20 = **3.468,94**.
- O correto (19 dias): 55.693,75 ÷ 0,845 = **65.909,76**. A UI pede **R$ 3.468,94/mês a mais**.

### 6.9 NEGOCIADO 2027 (AUD-026)
- 3.000 × 19 = **57.000,00**; 57.000 × 15,5% = 8.835,00; custo **48.165,00**; ΔCusto vs baseline = **−7.528,75**.
- A recomendação devolve `R$ 65.909,76` e `−90.345,00/ano` (12 × −7.528,75) com o texto “sobe −R$ 90.345,00/ano”. A ação correta é manter/pagar até o teto, não renegociar para cima a partir de um preço abaixo dele.

### 6.10 Simples/DAS 2033 (AUD-028)
- Com DAS 12% e insumos 60%: piso **73.176,91**, teto **67.857,14**, gap **5.319,77** → `TROCAR_REGIME`.
- Sem insumos: piso/gap nulos → `PAGAR_ATE 67.857,14`; a UI não coleta insumos.

---

## 7. O que passou (para não gerar retrabalho)

1. **Núcleo de retenções:** TDE 1,2%, TAC 10% + tabela, INSS 11% de 20%, SEST/SENAT 2,5% de 20%; Java e Node batem; 6 testes Java e 6 testes Node de retenção.
2. **Split:** 2026 nunca; 2027 `AUTO` 0 e `ATIVO` 506,18; 2028 B2B `AUTO` 506,18; 2028 `INATIVO` 0; o custo não muda, só o caixa; topo × comparativo do CT-e iguais.
3. **Crédito:** 4 regimes de pagadora; B2C 0; Simples/MEI 0; proporção 50% por tributo com `min(potencial × proporção, destaque)`; 2027 Presumido 15,5%.
4. **Delta:** `ΔCusto = ΔCaixa − ΔCrédito` em todas as linhas e em `deltaAnual`; repasse 2027/2033 e travado 2027/2033 conferem.
5. **Série e calendário:** 8 anos × 12 meses; 2026 798.000,00/885.500,00; 2027 798.000,00/892.500,00; a soma dos meses = ano nos dois modos.
6. **Break-even:** 65.909,76/3.468,93/−0,89% (2027) e 76.292,81/4.015,41/+14,73% (2033); o lado do transportador aparece (−7.148,75/mês em 2033).
7. **Proveniência da API:** toda linha de `serie[]` tem `certeza` e `fonte` completa; 2026 `LEI`, 2027–2033 `REFERENCIA`; diária/dias `PREMISSA` no objeto `premissa`; retenções, split e break-even têm selo próprio.
8. **Textos das telas:** `app/public/**` e `legado/**` sem “custo real”, “crédito garantido” ou “split a partir de 2027”; rodapé “CBS/IBS apurados pelo motor oficial; … não substitui a apuração fiscal”; “motor oficial” só qualificado como CBS/IBS.
9. **Testes e CI:** 90 testes Node com `assert`, 6 Java, contrato de 10 asserções; `app.yml` roda `node --test`; o contrato falha com `process.exitCode = 1`.
10. **Cache e normalização:** a baseline da API é intocável por `proporcaoTributada`, `creditoDisponivel`, `incluirRetencoes` e `split` do cenário; a 50% só aparece na série, não no baseline.

---

## 8. O que ficou bloqueado

- **Prova visual da UI:** `browse` está `paired-offline` e não há CDP/Chrome conectado. As telas foram julgadas por leitura de `app/public/index.html` e `app/public/app.js` e pelo payload que a UI monta; **não** houve screenshot nem clique. O P0 AUD-025 foi reproduzido pela API com o payload que a UI envia; a confirmação visual fica pendente.
- **Motor Simples (`8082`):** offline. As checagens de pagadora `SIMPLES`/`MEI` usaram a tabela local e o crédito zero; a apuração do motor do Simples não foi exercida.
- **GitHub Actions:** o `app.yml` foi lido, mas não executado no GitHub; a prova é local (`node --test`).
- **Suíte Java completa:** só `RetencaoCteServiceTest` foi executado (6/6); o restante da suíte não foi rodado.
- **Fonte normativa nova:** não foi necessária; as normas citadas são as do próprio produto (IN RFB 1.234/2012, RIR/2018 art. 686, Lei 8.212/1991 art. 28 §11, Lei 8.706/1993 art. 7º II, LC 214/2025 art. 348).

---

## 9. Matriz norte × produto (resumo)

| Pergunta do norte | Resposta do produto | Situação |
|---|---|---|
| **Baseline — o que pagamos hoje?** | `CALCULADO` (diária × dias) e `INFORMADO` (fatura/CT-e); carga destacada × efetiva; crédito potencial × aproveitável; identidade de caixa | **API sim; UI não** — a UI contamina os dias (AUD-025) |
| **Delta — custo, caixa e crédito?** | `delta.custo/caixa/credito`, `deltaAnual`, `transporte` e `fisco`; identidade fechada | **Sim** |
| **Quanto pagar?** | `precoTeto`, `diariaTeto`, `variacaoPct`, `precoPiso`, `gap`, `recomendacoes[]` com data e `impactoAnual` | **Parcial** — UI 2027 com teto errado (AUD-025); REPASSE/NEGOCIADO errados (AUD-026) |
| **Quando?** | 2026 LEI; 2027–2033 REFERENCIA; split 2027 facultativo/2028 B2B; marcos 2027/2028/2029/2033 | **Sim na API**; textos de 2027 divergentes (AUD-013) |
| **Com que confiança?** | `certeza`/`fonte`/`nota` por linha e por bloco; selos de custo, crédito e retenções | **Parcial** — a premissa de diária/dias não aparece na UI (AUD-027) |

---

## 10. Arquivos gravados

- `docs/auditoria-produto/2026-11-30-relatorio.md` (este arquivo).
- `docs/auditoria-produto/achados.json` (29 achados: 18 resolvidos, 6 reabertos, 5 novos).
- `docs/auditoria-produto/matriz-de-cobertura.md` (atualizado, com a seção D de 2026-11-30).
