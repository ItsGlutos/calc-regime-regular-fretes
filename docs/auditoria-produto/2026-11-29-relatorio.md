# Auditoria de produto — linha de base (pré-implementação)

**Rodada:** 2026-11-29
**Revisão:** 2026-11-29 — correção do AUD-010 (não procede) e verificação do item 4 (projeção MENSAL). Ver §4.11.
**Commit:** `3c0083e` (árvore suja; `README.md`, `app/public/*`, docs 07/08 e outros arquivos não commitados)
**Escopo desta rodada:** fotografar o estado atual contra o norte, revisar independentemente o plano do documento 08 (N1–N11 e C1–C22) e fixar a linha de base das próximas rodadas. **Nada foi implementado ou corrigido.**
**Ambiente de execução:** app Node (`5180`) **offline**; motor regular (`8080`) **offline**; motor Simples (`8082`) **offline**; Maven e navegador CDP não executados. As contas foram refeitas por fora, importando `app/domain.js` e `app/perfis.js` com Node, e por leitura do código Java/HTML/JS.
**Documentos lidos:** `agents/auditor-produto/AGENT.md`, `agents/auditor-produto/README.md`, docs 07 e 08, `docs/produto.md`, `docs/frete.md`, `docs/perfis.md`, `README.md`, `ARCHITECTURE.md`, além do código citado.

---

## 1. Veredito em três linhas

1. **O plano entrega o norte na direção certa, mas ainda não entrega o norte pronto:** ele decompõe corretamente baseline → delta → recomendação e acerta a maior parte da aritmética (C1–C16 fecham), porém tem um erro de conta no N7 (Presumido 2027) e uma identidade de baseline que não fecha quando há taxas/desconto.
2. **O baseline é confiável como projeção a partir dos parâmetros do app, não como “o que pagamos hoje”:** as alíquotas 16,25% / 15,5% / 27% são as do próprio `TABELA_TRANSICAO` e fecham; mas o crédito é integral por premissa, a pagadora Simples/MEI não existe no Node, e a memória de 2026 ainda diz que “todo o destaque é aproveitado”.
3. **O maior risco não é “ainda não implementado”: é o plano transformar hipótese em promessa** — em especial a “economia” de R$ 7.148,75/mês em 2033, que é o ganho do pagador e a perda do transportador sob preço travado, não uma projeção realista de mercado.

---

## 2. O que foi verificado e como

| Prova | O que fiz | Resultado |
|---|---|---|
| Cálculo | Importei `app/domain.js` e `app/perfis.js` e refiz C1–C16 e as contas de N1–N7 | C1–C16 fecham na tolerância; N7 tem erro; N1 tem identidade condicional; N2 usa `percentualTotal` 16,25% e confere |
| Calendário | Rodei `calendarioDoAno(2026/2027, 'UTEIS')` e `diasNoMes` | 2026 = 253 dias (nov = 19); 2027 = 255 (nov = 20); 885.500 e 892.500 confirmados |
| Código Java | Li `CtePagamentoService`, `CtePagamentoOutput`, `RetencaoCte`, `TipoTransportador`, `RegimePagadora` | Bases de retenção erradas confirmadas; split hardcoded em 2027; `desembolsoTotal` já existe |
| Código Node | Li `domain.js`, `perfis.js`, `pagador.js`, `server.js`, `app.js`, `index.html` | Memória de 2026, dois líquidos, crédito integral, textos de promessa e colisão de `liquidoTransportador` confirmados |
| Testes | Li `scripts/teste-api-frete.mjs`, `app/package.json`, `.github/workflows/` e `src/test/java` | Contrato só imprime; não há `app.yml`; não há teste de Frete/Cte |
| Runtime | Tentei 5180/8080/8082 | Todos offline; C13–C22 de runtime **bloqueadas** |

**Convenção de classificação da planilha C1–C22:** “confirmado” = a conta do plano fecha quando recalculada por fora, com os parâmetros do app (a rota `POST /api/norte` ainda não existe, então a prova de runtime está bloqueada); “divergente” = o estado atual ou a conta do plano não bate; “não verificável ainda” = depende de implementação e não há como provar agora.

---

## 3. Matriz estado atual × norte (N1–N11)

> “Status” é o status **da mudança do plano** no código de hoje. “Parcial” só aparece quando existe código que faz parte do comportamento, com evidência.

| N | Mudança | Status | Evidência | O que falta para o critério de aceite | Alinhado ao norte? |
|---|---|---|---|---|---|
| **N1** | Baseline explícito e normalização | **Parcial** | `app/perfis.js:495-688` calcula bruto/crédito/líquido por perfil; `app/server.js:150-261` normaliza entrada; `app/server.js:1699-1715` detalha perfil | Não há `baseline` com `CALCULADO/INFORMADO`, `cargaDestacada` × `cargaEfetiva`, `creditoPotencial` × `creditoAproveitavel`, `caixaFisco`, `normalizacao`; `calcularPerfil` usa o calendário do ano, não `baseline.dias` | **Parcial** — mede custo, mas não ancora “o que pagamos hoje” |
| **N2** | Motor de deltas (custo, caixa, crédito) | **Parcial** | `app/pagador.js:41-296` já calcula repasse, equilíbrio, piso, benchmark e variações; `app/domain.js:301-385` calcula crédito | Não devolve `delta.custo`, `delta.caixa`, `delta.credito` com a identidade `ΔCusto = ΔCaixa − ΔCrédito`; `construirHorizonte` não é um motor de delta de baseline | **Parcial** — tem os insumos, não a saída única |
| **N3** | Série mensal/anual normalizada | **Parcial** | `app/perfis.js:572-601` devolve série 2026–2033; `app/perfis.js:386-424` tem `diasNoMes`/`calendarioDoAno` | A série usa `calendarioDoAno(ano)` (19 vs 20 dias), não `dias` fixo do baseline; não há `diasCalendario` separado, `totalAnoNormalizado` nem `totalAnoCalendario` | **Parcial** — compara ano a ano, mas mistura calendário com tributo |
| **N4** | Recomendação acionável e ponto de equilíbrio | **Parcial** | `app/pagador.js:298-489` (`montarDeveria`, `montarAjustes`) e `app/perfis.js:691-775` geram ações com valor, economia e diária-teto | Não há `breakEven` com `precoTeto`/`diariaTeto`/`variacaoPct`/`precoPiso`/`gap` no contrato do norte, nem `recomendacoes[]` com `data`, `impactoAnual` e `condicao`; o piso/equilíbrio já usam a carga efetiva de 16,25% | **Parcial** — recomenda troca de regime, não “quanto pagar contra hoje” |
| **N5** | Retenções do CT-e e caixa único | **Ausente (o existente está errado)** | `CtePagamentoService.java:58-60` (1,5% / 11% / 2,5%), `229-246` (bases cheias), `251` (líquido sem split), `500-524` (split só no comparativo) | Corrigir bases (1,2%; 10% progressivo; 20% INSS/SEST); um único `liquidoTransportador`; `desembolsoPagadora`, `caixaTransportador`, `caixaFisco`; `RetencaoCte.baseLegal`/`dispensa`; testes | **Não** — o valor pago hoje está errado (AUD-001) |
| **N6** | Split como parâmetro de caixa | **Ausente** | `CtePagamentoService.java:500` fixa `splitPayment = ano >= 2027`; `648-651` trata 2027 como fato; `docs/frete.md:352` e `docs/produto.md:45` repetem | `splitPayment AUTO/ATIVO/INATIVO`, `splitDataInicio`, `splitAbrangencia`, `valorSegregado` por CBS/IBS do ano, efeitos separados; default 2028 B2B | **Não** — projeta caixa de 2027 como se o split fosse obrigatório |
| **N7** | Pagadora Simples/MEI e proporção | **Ausente no Node; parcial no Java** | `app/domain.js:253-270` só tem `NAO_CUMULATIVO`/`CUMULATIVO`; `316-320` credita ICMS/PIS integral; `RegimePagadora.java:11-12` já tem `SIMPLES` (sem MEI) | Adicionar `SIMPLES`/`MEI` no Node, alinhar com o enum Java, aplicar `proporcaoTributada` e devolver `creditoPotencial`/`creditoAproveitavel`/`creditoNaoAproveitado` | **Não** — o custo de pagadora Simples está subestimado |
| **N8** | Interface do norte | **Ausente** | `app/public/index.html:102` (“Custo líquido do mês”), `114` (hero “Custo líquido”); `app/public/app.js:633` monta o hero absoluto | Hero de “Diferença vs. hoje” com sinal, `#deltaCusto`, `#deltaCaixa`, `#deltaCredito`, `#recomendacao`, `#serieChart` de 8 pontos e aviso de calendário | **Não** — a tela continua absoluta |
| **N9** | Proveniência e rótulos de certeza | **Parcial** | `app/domain.js:154-164` tem a tabela, mas sem `natureza`; há notas e fontes em `montarNotas`/`montarPremissas` | `certeza`/`fonte` por linha e por bloco; selos `LEI`/`REFERENCIA`/`PREMISSA`; `naturezaNumero` para diária | **Parcial** — há texto de fonte, não rastro por número |
| **N10** | Testes com asserção e CI | **Ausente** | `scripts/teste-api-frete.mjs` só `console.log`, sem `assert`/`process.exitCode`; `app/package.json` só tem `start`; não há `app/*.test.js`; não há `.github/workflows/app.yml`; não há teste de Frete/Cte em `src/test` | Testes unitários (`norte`, `domain`, `perfis`), `CtePagamentoServiceTest`, asserções no contrato e CI Node | **Não** — os erros de retenção/split passam invisíveis |
| **N11** | Persistência do cenário e textos | **Parcial** | `app/perfis.js:244-372` valida o perfil; `app/perfis-store.js` persiste com `versao: 1`; `app/public/app.js:1168-1181` envia só nome, diária, UFs, perfil, veículo, dias, PGDAS, DAS e B2B/B2C | Salvar `anoReferencia`, `regimePagadora`, `tipoTransportador`, `proporcaoTributada`, `politicaPreco`, `diariaNegociada`, `splitPayment`; migrar `versao: 2`; trocar “custo real”/rodapé e remover “split a partir de 2027” | **Não** — o cenário reabre diferente e o texto promete mais |

---

## 4. Revisão independente das contas do documento 08

### 4.1 Coerência do baseline (item 1 do pedido)

As alíquotas do plano são **as mesmas** do `app/domain.js` (`TABELA_TRANSICAO`):

| Ano | Conta | Total | Confere? |
|---|---|---:|---|
| 2026 | ICMS 7,00 + PIS 1,65 + COFINS 7,60 | **16,25%** | Sim |
| 2026 (destacada) | 16,25 + CBS 0,90 + IBS 0,10 | **17,25%** | Sim |
| 2027 | ICMS 7,00 + CBS 8,40 + IBS 0,10 | **15,50%** | Sim |
| 2033 | CBS 8,50 + IBS 16,00 + IBS municipal 2,50 | **27,00%** | Sim |

Contas abertas com o bruto de 66.500,00:

- 66.500,00 × 16,25% = **10.806,25**; custo = 66.500,00 − 10.806,25 = **55.693,75**.
- 66.500,00 × 15,50% = **10.307,50**; custo = **56.192,50**; ΔCusto = 56.192,50 − 55.693,75 = **+498,75**.
- 66.500,00 × 27,00% = **17.955,00**; custo = **48.545,00**; ΔCusto = 48.545,00 − 55.693,75 = **−7.148,75**.
- Identidade 2027: ΔCusto +498,75 = ΔCaixa 0 − ΔCrédito (−498,75) = +498,75. **Fecha.**
- Identidade 2033: −7.148,75 = 0 − (+7.148,75). **Fecha.**

**Conclusão:** o baseline econômico do plano é aritmeticamente coerente e usa as alíquotas do app. O que ele **não** é: o baseline “real” da fatura; é uma projeção `CALCULADO` a partir de diária × dias, com crédito integral por premissa.

### 4.2 Preço-teto (item 2)

- 2027: 55.693,75 ÷ (1 − 0,155) = 55.693,75 ÷ 0,845 = **65.909,7633** → **65.909,76**. Diária: 65.909,7633 ÷ 19 = **3.468,9349** → **3.468,93**. Variação: (65.909,76 ÷ 66.500,00 − 1) × 100 = **−0,8876%** → **−0,89%**.
- 2033: 55.693,75 ÷ 0,73 = **76.292,8082** → **76.292,81**. Diária: 76.292,8082 ÷ 19 = **4.015,4110** → **4.015,41**. Variação: **+14,7260%** → **+14,73%**.

**Confere** na tolerância de R$ 0,02 e 0,01 p.p.

### 4.3 Cenário REPASSE (item 3) — confirmado com 16,25%

A fórmula do plano é `S.bruto = B.bruto × (1 − B.cargaTransportador) ÷ (1 − S.cargaTransportador)`. Com a carga **efetiva** do transportador regular (16,25% em 2026, não 17,25%):

- 2027: 66.500,00 × 0,8375 ÷ 0,845 = **65.909,7633** → **65.909,76**; ΔCaixa = −590,24; ΔCusto = 0; ΔCrédito = −590,24. **Confere.**
- 2033: 66.500,00 × 0,8375 ÷ 0,73 = **76.292,8082** → **76.292,81**; ΔCaixa = +9.792,81; ΔCusto = 0; ΔCrédito = +9.792,81. **Confere.**

O código atual já faz isso: `app/pagador.js:55` lê `linhaBase.carga`, que vem de `ano.percentualTotal` (`app/server.js:1503`). Em 2026 o `FreteProjecaoService` devolve `percentualTotal = 16,25` porque `totalEfetivo = totalDestacado − CBS − IBS` na fase `TESTE` (`FreteProjecaoService.java:232-235`) e `percentualTotal = percentualDeTotal(totalEfetivo, valorPeriodo)` (`:260`); o schema confirma “carga efetiva” (`AnoProjecao.java:87-91`). Rodando `construirHorizonte` com 16,25% → 15,5% e 16,25% → 27%, o repasse é **65.909,76** e **76.292,81**; `piso = equilíbrio` e `conflito = 0`.

**Correção de 29/11/2026 (AUD-010):** na primeira versão desta rodada eu afirmei que o código usava 17,25% e dava 65.122,78 / 75.381,85. **Isso não procede.** Eu montei a série de teste com `carga: 17,25`, tirada de `docs/frete.md:307` — que é a **carga destacada** do exemplo de CT-e, não o campo `percentualTotal` —, em vez de usar `ano.percentualTotal` (16,25%). O 17,25% não é o que o `fatorRepasse` recebe. O achado foi reclassificado como **resolvido**; C8 e C9 voltam a **confirmado**. A conta aberta é a acima.

### 4.4 Série normalizada e calendário real (item 4)

Rodei `calendarioDoAno` do próprio app:

| Ano | Total de dias úteis | Novembro | Valor a R$ 3.500/dia |
|---|---:|---:|---:|
| 2026 | **253** | **19** | **885.500,00** |
| 2027 | **255** | **20** | **892.500,00** |

Meses de 2026: 21, 20, 22, 21, 20, 22, 23, 21, 21, 21, **19**, 22. Meses de 2027: 20, 20, 23, 21, 21, 22, 22, 22, 21, 20, **20**, 23.

- 228 dias × 3.500,00 = **798.000,00** (normalizado 19 × 12).
- 253 × 3.500,00 = **885.500,00** (calendário 2026).
- 255 × 3.500,00 = **892.500,00** (calendário 2027).
- A soma dos 12 meses normalizados = 798.000,00; a soma dos 12 meses do calendário = 885.500,00/892.500,00. **Confere.**

**Achado colateral:** `docs/perfis.md:41-42` diz “mínimo de 19 em fevereiro e novembro” em 2026. O código dá **fevereiro = 20** e **novembro = 19** no modo `UTEIS` (Carnaval só entra em `UTEIS_EFETIVOS`). O total de 253 está certo; a frase do mínimo está errada (AUD-019).

### 4.5 Retenções e IRRF de TAC (item 5)

- TDE: 5.955,00 × 1,2% = **71,46**. Líquido = 5.955,00 − 71,46 = **5.883,54**. Confere.
- TAC IRRF: base = 10% × 5.955,00 = **595,50**. A primeira faixa de isenção da tabela progressiva mensal está acima de R$ 2.200 (a tabela histórica usa R$ 2.259,20; há desconto simplificado que eleva a isenção efetiva). 595,50 é isento em qualquer versão recente → **0,00**. Confere.
- TAC INSS: 5.955,00 × 20% × 11% = 1.191,00 × 11% = **131,01**. Confere.
- TAC SEST/SENAT: 5.955,00 × 20% × 2,5% = 1.191,00 × 2,5% = **29,775** → **29,78**. Confere.
- Total: 0 + 131,01 + 29,78 = **160,79**. Líquido = 5.955,00 − 160,79 = **5.794,21**. Confere.

**Ressalva de documentação:** o documento 08 diz “tabela progressiva mensal versionada por ano”, mas **não fixa a tabela de 2026 nem o limite da primeira faixa**. O resultado zero é robusto para 595,50, mas o aceite não é reproduzível sem declarar o ano/tabela. Isso deve ser fechado com o especialista fiscal (não é erro de conta; é lacuna de fonte).

### 4.6 Split payment (item 6)

- 5.955,00 × 8,5% = **506,175** → **506,18**. O 8,5% é CBS 8,4% + IBS 0,1% do ano; **não** inclui o ICMS de 7% que continua existindo em 2027/2028. Isso está coerente: o split da LC 214/2025 segrega CBS/IBS, não o ICMS.
- Líquido com TDE: 5.955,00 − 71,46 − 506,18 = **5.377,36**. `caixaFisco` = 71,46 + 506,18 = **577,64**. Desembolso = **5.955,00**. Identidade fecha.
- O plano acerta ao dizer que split não muda custo nem desembolso total; muda o caixa de quem recebe.
- **Ponto de atenção:** a frase de §1.4 (“em 2028, R$ 5.652,50 vão ao Fisco; o transportador recebe R$ 60.847,50”) ignora o IRRF de R$ 798,00. Pelo contrato do N1, o transportador recebe 66.500,00 − 798,00 − 5.652,50 = **60.049,50**, não 60.847,50. É texto, não conta de aceite, mas induz a leitura errada do caixa (AUD-003/AUD-013).

### 4.7 Referências de arquivo/linha (item 7)

Verifiquei uma a uma. **Todas as referências centrais existem e apontam para o trecho descrito**, com duas ressalvas:

- `app/perfis.js:495-688` → `calcularPerfil`; `549` → `liquidoTransportador` (desconta DAS); `524-528` → `calendarioDoAno`; `572-601` → série anual; `691-775` → `montarDeveria`; `244-372` → `normalizarPerfil`; `437-455` → `creditoDoAno`. **Corretas.**
- `app/domain.js:154-164` → `TABELA_TRANSICAO`; `301-385` → `creditosDoPagador`; `253-270` → `REGIMES_PAGADORA`. **Corretas.**
- `app/server.js:150-261` → `normalizarEntrada`; `1699-1715` → `detalharPerfil`; `1664-1697` → `contextoDoPerfil`; `1503` → `carga: ano.percentualTotal`. **Corretas.**
- `app/pagador.js:30-35` → `fatorRepasse`; `41-296` → `construirHorizonte`; `104-116` → `precoEquilibrio`; `118-161` → piso; `298-340` → `montarDeveria`; `342-489` → `montarAjustes`. **Corretas.**
- `CtePagamentoService.java:58-60` → constantes; `229-246` → retenções; `251` → líquido; `500-524` → split/comparativo; `648-651` → premissas. **Corretas.**
- `app/public/index.html:100-133` → hero; `264-270` → select de regime; `329-400` → Horizonte. **Corretas.**
- `app/public/app.js:622-705` → `renderizarCalculadora`; `711-800` → `renderizarHorizonte`; `1168-1181` → corpo do `salvarCenario` (a função começa em 1153, mas o trecho citado é o corpo); `275-313` → `carregarPerfilSalvo`; `658-678` → gráfico mensal. **Corretas.**

**Ressalva (P2):** o N11 manda trocar o rodapé em `app/public/index.html`, mas o texto é **reescrito em tempo de execução** por `app/public/app.js:697` (`#footerCalc`) e `691`/`701`. Alterar só o HTML não muda a tela. O plano não cita `app.js` no N11.

### 4.8 Conflitos com o código atual (item 8)

| Nome/semântica do plano | O que já existe | Risco |
|---|---|---|
| `liquidoTransportador` = bruto − retenções − split (antes do DAS) | `app/perfis.js:549` já usa `liquidoTransportador` = bruto − DAS (depois do DAS) | **Colisão de nome com semântica oposta**; a UI e a API atuais passam a mostrar outro número sem aviso (AUD-014) |
| `construirHorizonte` reutilizado | `app/pagador.js:41-296` já tem repasse/piso/equilíbrio; `app/server.js:1503` passa `percentualTotal` (16,25% em 2026) | Reutilização correta; o risco é confundir a carga destacada de `docs/frete.md:307` (17,25%) com `percentualTotal` (AUD-010 resolvido) |
| `creditosDoPagador` estendido | `app/domain.js:301-385` recebe **percentuais**, não bruto; devolve `total` em % | Adicionar `creditoPotencial`/`creditoAproveitavel` em R$ exige novo parâmetro `bruto`; o plano não fixa a assinatura |
| `desembolsoPagadora` | `CtePagamentoOutput.java:99-103` já tem `desembolsoTotal` = base + vale | Duplicidade; dois campos podem divergir (AUD-020) |
| `RetencaoCte.baseLegal` | `RetencaoCte.java:37-41` já tem `fundamento` | Duplicidade de texto legal; renomear ou mapear (AUD-023) |
| `RegimePagadora` com `SIMPLES`/`MEI` | `RegimePagadora.java:11-12` já tem `SIMPLES` (sem MEI); o Node não tem nenhum dos dois | Alinhar os dois modelos; não criar enums divergentes (AUD-005) |
| `TipoTransportador` com `SIMPLES`/`MEI` | `TipoTransportador.java:16-17` só tem `TDE`/`TAC` | A tabela de derivação do N5 precisa de decisão para `AUTONOMO_MEI` (AUD-012) |
| `das` em `AUTONOMO_MEI` | `app/perfis.js:533-536` aplica `dasTotal` a qualquer perfil, inclusive regular | Restringir a `SIMPLES_DAS`/`MEI`; autônomo PF não paga DAS (AUD-025) |
| Série normalizada | `app/perfis.js:572-601` usa o calendário real; o total anual 2026 é 885.500 | Trocar o headline para 798.000 sem versionar muda a leitura do contrato (AUD-021) |

### 4.9 Lacunas do plano (item 9)

O plano não cobre, e o norte exige para “quanto pagar” de verdade:

- **ICMS 4% para importados e FECP:** o próprio `CtePagamentoService.java:648-649` declara “não modelados”; `docs/produto.md:64` lista como lacuna. O plano N5 não os inclui.
- **Feriados estaduais/municipais:** `docs/perfis.md:39` e `:165` dizem que não entram; o N3 só trata nacionais. Para uma pagadora com operação local, o calendário normalizado pode ficar otimista.
- **Cancelamento, reentrega e devolução:** `docs/produto.md:78` lista como lacuna; não há N item.
- **Multa, juros e data de pagamento:** o `CtePagamentoService` tem `dataPagamento`, mas o norte não modela vencimento, mora ou fluxo de caixa por documento; `docs/produto.md:97` lista “fluxo de caixa do split” como lacuna.
- **Conciliação com XML/CT-e e SEFAZ:** `docs/produto.md:75-77` e `docs/frete.md:461-462` listam; o N1 só tem `INFORMADO` manual. O norte pode ser servido manualmente, mas não automaticamente.
- **Apropriação do crédito (extinção do débito):** o plano cita o art. 47 da LC 214/2025, mas modela `creditoAproveitavel` como disponível por padrão. O art. 47 condiciona o crédito à extinção do débito; o `creditoDisponivel` do N2 é um interruptor, não a regra. O custo líquido pode estar otimista.
- **ICMS monofásico/benefícios estaduais:** não há evidência no repositório; cito apenas como fora de escopo declarado (`docs/produto.md:64`), não como defeito.
- **ICMS-ST da mercadoria:** corretamente fora do CT-e (a ST é da mercadoria, `07 §5.4`); não é lacuna do frete, mas impede conferir NF-e. O plano deve dizer isso explicitamente para não prometer “conferência fiscal”.

### 4.10 Risco de o número virar promessa (item 10)

O plano transforma “custo líquido” em “quanto pagar” e, em 2033, apresenta **R$ 7.148,75/mês** como “economia” sob preço travado. A conta é aritmeticamente verdadeira: 66.500,00 × (27% − 16,25%) = 7.148,75. Mas ela é **o ganho do pagador e a perda do transportador**: com o preço nominal congelado em 66.500,00 e a carga do transportador indo a 27%, o líquido do transportador cai de 55.693,75 para 48.545,00. Isso não é uma projeção realista de mercado; é uma **hipótese de negociação** (o transportador aceitar absorver 27% sem repassar). O plano precisa:

- rotular 2033 como `REFERENCIA`/`PREMISSA` (o N9 já prevê, mas o §1.4 e o N10 não aplicam);
- mostrar os dois lados (pagador e transportador) no mesmo cartão;
- não chamar de “economia” sem a condição “se o preço não for repassado”;
- não usar o teste de 7.148,75 como prova de realidade — ele prova apenas a aritmética.

O mesmo vale para “pague até R$ 76.292,81” em 2033: é um teto de custo-neutro, não um preço de mercado. A recomendação deve dizer “se o transportador aceitar; caso contrário, o piso dele é X”.

### 4.11 Correções desta rodada de auditoria (revisão de 29/11/2026)

| Item | O que foi afirmado na primeira versão | Evidência contrária | O que mudou |
|---|---|---|---|
| **AUD-010** | O código usaria `cargaHoje = 17,25%` e C8/C9 dariam 65.122,78 / 75.381,85 | `FreteProjecaoService.java:232-235` e `:260` provam que `percentualTotal` é a carga **efetiva** (16,25% em 2026); `app/server.js:1503` passa `ano.percentualTotal`; rodando `construirHorizonte` com 16,25% → 15,5% e 16,25% → 27%, os valores são 65.909,76 e 76.292,81; `piso = equilíbrio`; `conflito = 0` | AUD-010 reclassificado como **resolvido**; C8 e C9 voltam a **confirmado**; a série de teste com 17,25% foi descartada por usar a carga destacada de `docs/frete.md:307`, não o campo `percentualTotal` |
| **Item 4 (projeção MENSAL)** | — (não havia achado) | `FreteProjecaoService.java:38-40`, `DiasUteisService.java:10-17` e `docs/frete.md:50-68, 212-237` documentam a conversão: 66.500 / 20 dias úteis de 2025 = 3.325/dia; 3.325 × 21 dias de 2026 = 69.825. O consumidor Node `/api/reforma` chama a projeção com `periodicidade: 'DIARIO'` (`app/engine.js:216-219`), então não há rescaling nesse caminho | Nenhum achado novo: o comportamento é intencional e documentado; a divergência só existiria se um consumidor usasse `valorFretePeriodo` contra o `valorFrete` informado, o que o `/api/reforma` não faz |

---

## 5. Planilha C1–C22

| # | Checagem | Classificação | Conta/evidência | Observação |
|---|---|---|---|---|
| C1 | Baseline 2026 | **Confirmado** | 66.500 × 16,25% = 10.806,25; custo 55.693,75; IRRF 66.500 × 1,2% = 798,00 | Rota `/api/norte` ausente; prova de runtime bloqueada |
| C2 | Identidade do delta 2027 | **Confirmado** | ΔCusto 498,75 = 0 − (−498,75) | Fecha |
| C3 | Normalização 2027 | **Confirmado** | `diasNoMes(2027,11,'UTEIS')` = 20; `dias` = 19 | Fecha |
| C4 | Série 2026 | **Confirmado** | 228 × 3.500 = 798.000; 253 × 3.500 = 885.500 | Fecha |
| C5 | Série 2027 | **Confirmado** | 255 × 3.500 = 892.500 | Fecha |
| C6 | Preço-teto 2027 | **Confirmado** | 55.693,75 ÷ 0,845 = 65.909,76; ÷19 = 3.468,93; −0,89% | Fecha |
| C7 | Preço-teto 2033 | **Confirmado** | 55.693,75 ÷ 0,73 = 76.292,81; ÷19 = 4.015,41; +14,73% | Fecha |
| C8 | Repasse 2027 | **Confirmado** | 66.500 × 0,8375/0,845 = 65.909,76; ΔCaixa −590,24; `piso = equilíbrio` | Código atual usa `percentualTotal` 16,25%; AUD-010 resolvido |
| C9 | Repasse 2033 | **Confirmado** | 66.500 × 0,8375/0,73 = 76.292,81; ΔCaixa +9.792,81; `piso = equilíbrio` | Código atual usa `percentualTotal` 16,25%; AUD-010 resolvido |
| C10 | B2C 2026 | **Confirmado** | Crédito 0; custo = bruto | Regra do app |
| C11 | Simples pagadora 2026 | **Confirmado na regra; não implementado** | Crédito 0; custo = 66.500 | Node não tem `SIMPLES`; Java tem |
| C12 | Proporção 50% | **Confirmado** | 10.806,25 × 50% = 5.403,13; custo 61.096,87 | Tolerância 0,02; arredondamento do crédito explica 0,01 |
| C13 | TDE CT-e | **Confirmado** | 5.955 × 1,2% = 71,46; líquido 5.883,54; desembolso 5.955,00 | Fecha |
| C14 | TAC CT-e | **Confirmado** | IRRF 0; INSS 131,01; SEST 29,78; total 160,79; líquido 5.794,21 | Fecha |
| C15 | Split 2027 ativo | **Confirmado** | 5.955 × 8,5% = 506,18; líquido 5.377,36; desembolso 5.955,00 | Fecha; split só CBS/IBS |
| C16 | Identidade CT-e | **Confirmado** | 5.883,54 + 71,46 = 5.955,00; com vale 6.203,54 + 71,46 = 6.275,00 | Fecha nos casos do plano; ver AUD-009 para taxas/desconto |
| C17 | Memória fecha | **Confirmado por leitura; runtime bloqueado** | `calcularPerfil` soma os mesmos `meses` em `totais` (`perfis.js:554-565`) | Não rodei a rota |
| C18 | Teste com asserção | **Divergente** | `scripts/teste-api-frete.mjs` não tem `assert` nem `process.exitCode` | Só imprime; P2 (AUD-015) |
| C19 | CI Node | **Divergente** | Não existe `.github/workflows/app.yml`; `app/package.json` não tem `test` | P2 (AUD-015) |
| C20 | Cenário salvo | **Não verificável ainda** | `app/public/app.js:1168-1181` não envia ano/regime/tipo/proporção/política | Depende do N11; P2 (AUD-016) |
| C21 | Texto proibido | **Divergente** | “Compare o custo real” (`index.html:404`), “motor oficial” (`index.html:324`, `app.js:697`), “a partir de 2027” (`legado/index.html:202`, `docs/frete.md:352`, `docs/produto.md:45`) | P1 (AUD-013) |
| C22 | EC 141 em `UTEIS_SABADO` | **Divergente** | `perfis.js:807-814` só alerta `FIXO > 26`; não há alerta para `UTEIS_SABADO` nem virada em 16/12/2026 | P2 (AUD-018) |

**Contagem:** **17 confirmadas** (C1–C17, com C17 por leitura; C8/C9 confirmados com `percentualTotal` 16,25% — AUD-010 resolvido), **4 divergentes** (C18, C19, C21, C22), **1 não verificável ainda** (C20). As divergências C18/C19/C21/C22 são do estado atual, já apontadas no 07 (A8, B1, B12/B13, B2); a rodada 08 as reconhece no plano, mas o N11 não cobre `app.js`, `legado/`, `docs/frete.md` e `docs/produto.md`.

---

## 6. Achados por gravidade

> **Contagem ativa:** 23 achados (P0 1, P1 12, P2 9, P3 1) + **1 resolvido** (AUD-010, na seção “Achados resolvidos nesta revisão”). Os 3 bloqueios são frentes de verificação, não achados.

### P0

#### AUD-001 — Retenções do CT-e com bases erradas
- **Gravidade:** P0   **Tipo:** fiscal/calculo
- **Estado:** confirmado
- **Evidência:** `src/main/java/br/gov/serpro/rtc/domain/service/frete/CtePagamentoService.java:58-60` (`ALIQUOTA_IRRF = 1.50`, `ALIQUOTA_INSS = 11.00`, `ALIQUOTA_SEST_SENAT = 2.50`), `:229-246` (todas sobre `base`), `:251` (líquido); `docs/frete.md:322-335`.
- **Esperado:** TDE IRRF 1,2%; TAC IRRF pela tabela progressiva sobre 10% do frete; INSS 11% sobre 20%; SEST/SENAT 2,5% sobre 20%.
- **Obtido:** TDE IRRF 1,5% = 89,33; TAC IRRF 1,5% = 89,33 + INSS 11% = 655,05 + SEST 2,5% = 148,88 = **893,26**; líquido 5.061,74.
- **Impacto no norte:** quanto pagar (o valor pago ao transportador está errado em R$ 732,47 por CT-e TAC e R$ 17,87 por CT-e TDE).
- **Correção sugerida:** implementar o N5; trocar as constantes, criar a tabela progressiva versionada, separar `baseCalculo` da base cheia e travar com teste.
- **Critério de aceite:** CT-e 5.955,00 TAC → IRRF 0,00, INSS 131,01, SEST 29,78, total 160,79, líquido 5.794,21 (tolerância R$ 0,01); TDE → IRRF 71,46, líquido 5.883,54.

### P1

#### AUD-002 — Dois `liquidoTransportador` no CT-e (topo × comparativo)
- **Gravidade:** P1   **Tipo:** calculo/ux
- **Estado:** confirmado
- **Evidência:** `CtePagamentoService.java:251` (topo = base − retenções, sem split) vs `:500-524` (comparativo = base − split − retenções).
- **Esperado:** um único líquido, com split e retenções explícitos; um `desembolsoPagadora` separado.
- **Obtido:** em 2027/2028, o topo mostra 5.883,54 e o comparativo 5.377,36 para o mesmo CT-e; o usuário vê dois “líquidos”.
- **Impacto no norte:** quanto pagar/caixa.
- **Correção sugerida:** N5/N6; um campo único; `caixaFisco` e `desembolsoPagadora` derivados.
- **Critério de aceite:** nenhum campo `liquidoTransportador` divergente entre topo e comparativo (tolerância R$ 0,00).

#### AUD-003 — Split tratado como fato em 2027
- **Gravidade:** P1   **Tipo:** fiscal/texto/calculo
- **Estado:** confirmado
- **Evidência:** `CtePagamentoService.java:500` (`splitPayment = ano >= 2027`), `:648-651`; `docs/frete.md:352`; `docs/produto.md:45`.
- **Esperado:** parâmetro `AUTO` (2026 off; 2027 off/facultativo; 2028+ B2B), com data e abrangência explícitas.
- **Obtido:** 2027 sempre com split; texto “a partir de 2027” em docs e legado.
- **Impacto no norte:** delta de caixa de 2027/2028; projeção de contrato no ano errado.
- **Correção sugerida:** N6; parametrizar e não descontar do líquido sem premissa.
- **Critério de aceite:** 2027 `AUTO` → `split.ativo = false`, `valorSegregado = 0`; 2028 B2B `AUTO` → `true`, 506,18 em 5.955,00.

#### AUD-004 — Memória de 2026 diz “todo o destaque é aproveitado”
- **Gravidade:** P1   **Tipo:** texto/calculo
- **Estado:** confirmado
- **Evidência:** `app/domain.js:480-491` zera `creditoPerdido` em 2026; `app/server.js:589-598` imprime “Todo o destaque do documento é aproveitado pelo pagador.”
- **Esperado:** “Em 2026 o destaque de 1% de CBS/IBS é compensado pelo transportador e não é crédito do adquirente; o crédito do ano é ICMS + PIS/COFINS.”
- **Obtido:** a memória afirma que todo o destaque é aproveitado, embora 1% (R$ 665,00 em 66.500) não seja creditado.
- **Impacto no norte:** delta/crédito; memória enganosa.
- **Correção sugerida:** separar “destaque do documento” de “crédito do ano”; mostrar `creditoNaoAproveitado` de 1% em 2026; corrigir o texto em `server.js`; o plano N1/N9 deve incluir essa tela.
- **Critério de aceite:** em 2026, a memória mostra 665,00 de crédito não aproveitado (1% de 66.500) e não usa a frase “todo o destaque”.

#### AUD-005 — Pagadora Simples/MEI ausente no Node
- **Gravidade:** P1   **Tipo:** fiscal/calculo
- **Estado:** confirmado (reconfirmado do 07 A9)
- **Evidência:** `app/domain.js:253-270` só tem `NAO_CUMULATIVO`/`CUMULATIVO`; `:316-320` credita ICMS/PIS para os dois; `RegimePagadora.java:11-12` já tem `SIMPLES` (sem MEI).
- **Esperado:** `SIMPLES`/`MEI` no Node, com crédito zero (ou o que a lei permitir) e aviso; alinhar com o enum Java.
- **Obtido:** a pagadora Simples não existe na interface/Node; o crédito de 16,25% é aplicado como se fosse Lucro Real.
- **Impacto no norte:** custo líquido e preço-teto superestimados em R$ 10.806,25 por 66.500 (16,25%).
- **Correção sugerida:** N7; incluir os regimes, alinhar Node × Java, testar B2B/B2C.
- **Critério de aceite:** 2026, `SIMPLES` → crédito 0, custo = 66.500; `MEI` → 0; B2C → 0.

#### AUD-006 — Crédito integral de ICMS/PIS/COFINS sem proporção
- **Gravidade:** P1   **Tipo:** fiscal/calculo
- **Estado:** confirmado (reconfirmado do 07 A10)
- **Evidência:** `app/domain.js:316-320` (`icms = 100% do destaque`, `pisCofins = 100% se não cumulativo`); nenhum campo `proporcaoTributada` em `normalizarEntrada` (`server.js:150-261`).
- **Esperado:** `creditoAproveitavel = Σ min(creditoPotencial_t × proporção/100, destaque_t)`; 0 em B2C.
- **Obtido:** 100% do destaque para qualquer B2B, inclusive operações mistas.
- **Impacto no norte:** custo líquido e preço-teto otimistas; em 50% de proporção, o crédito cai de 10.806,25 para 5.403,13.
- **Correção sugerida:** N7; pedir a proporção e aplicar por tributo; aviso quando < 100%.
- **Critério de aceite:** Lucro Real 2026, 50% → 5.403,13; custo 61.096,87 (tolerância R$ 0,02).

#### AUD-007 — “Economia” de R$ 7.148,75/mês em 2033 é hipótese, não projeção
- **Gravidade:** P1   **Tipo:** texto/calculo
- **Estado:** confirmado
- **Evidência:** documento 08 §1.4 (economia de R$ 7.148,75/mês), N2 (8) e N10 (teste “Delta 2033 travado”); `app/pagador.js` não mostra a perda do transportador.
- **Esperado:** rotular como `PREMISSA`/hipótese de negociação; mostrar que, sob preço travado, o líquido do transportador cai de 55.693,75 para 48.545,00; não chamar de “economia” sem a condição.
- **Obtido:** o plano apresenta o número como se fosse ganho realista, e o teste o cristaliza.
- **Impacto no norte:** quanto pagar; credibilidade do produto.
- **Correção sugerida:** N4/N9; dois lados no cartão; texto “se o transportador aceitar o preço travado”; teste separa “aritmética” de “cenário”.
- **Critério de aceite:** nenhuma saída usa “economia” para 2033 sem “hipótese/preço travado”; o cartão mostra o efeito no transportador (−7.148,75).

#### AUD-008 — N7: Presumido 2027 a 7,0% está errado; o correto é 15,5%
- **Gravidade:** P1   **Tipo:** calculo/doc
- **Estado:** confirmado
- **Evidência:** documento 08 N7 (8), linha “2027, Lucro Real: 15,5%; Presumido: 7,0%”; confrontar com a própria tabela do N7 (`creditaIcms = true`, `creditaCbsIbs = true`) e `app/domain.js:316-320`; recálculo com `creditosDoPagador`: 2027 CUMULATIVO = **15,5%**.
- **Esperado:** 2027 Presumido = ICMS 7% + CBS/IBS 8,5% = 15,5% (PIS/COFINS extinto); 2026 Presumido = 7,0% (só ICMS).
- **Obtido:** o aceite do N7 diz 7,0% em 2027, o que subestima o crédito em 8,5 p.p. (R$ 5.652,50 em 66.500) e superestima o custo.
- **Impacto no norte:** custo líquido/preço-teto do Lucro Presumido em 2027; se implementado como 7%, a recomendação “pague até” fica errada.
- **Correção sugerida:** corrigir a linha de aceite para 15,5% (10.307,50; custo 56.192,50) e adicionar teste 2027 CUMULATIVO; se a intenção fosse 7%, mudar `creditaCbsIbs` para false, mas isso contraria a reforma.
- **Critério de aceite:** 2027, CUMULATIVO, 66.500 → crédito 10.307,50 (15,5%); custo 56.192,50.

#### AUD-009 — Identidade do baseline não fecha com `taxasForaBase`/`desconto`
- **Gravidade:** P1   **Tipo:** calculo/doc
- **Estado:** confirmado
- **Evidência:** documento 08 §1.2 (definições de `desembolso`, `liquidoTransportador`, `caixaFisco`) e a identidade “B.caixaLiquidoTransportador + B.caixaFisco = B.desembolso”; N1 (6), linhas 270-275.
- **Esperado:** com `bruto = 66.500`, `vale = 0`, `taxasForaBase = 100`, `desconto = 50`, o desembolso é 66.550; a soma `caixaLiquidoTransportador + caixaFisco` é 66.500 (a identidade erra R$ 50).
- **Obtido:** a identidade só vale quando `taxasForaBase = desconto = 0` (ou quando as taxas entram no caixa do transportador e o desconto reduz o bruto).
- **Impacto no norte:** teste de identidade e memória do caixa; pode gerar um teste que “passa” só no caso trivial e falha no CT-e com taxas.
- **Correção sugerida:** definir `desembolsoBase = bruto + vale` para a identidade e tratar `taxasForaBase`/`desconto` como linhas separadas; ou incluir as taxas no `caixaTransportador` e o desconto como redução do bruto; testar com valores não nulos.
- **Critério de aceite:** identidade `caixaLiquidoTransportador + caixaFisco = bruto + vale` (tolerância R$ 0,02) para `taxasForaBase = 100`, `desconto = 50`, com a diferença de R$ 50 explicitada.

#### AUD-011 — `cargaTransportador`: o plano diz duas coisas incompatíveis
- **Gravidade:** P1   **Tipo:** doc/calculo
- **Estado:** confirmado
- **Evidência:** documento 08 §1.2, linha 134 (“No regime regular, `cargaTransportador = crédito do pagador` e os dois preços coincidem”) vs N2 (6), linha 362 (“A `cargaTransportador` é a carga do transportador..., não o crédito do pagador”).
- **Esperado:** uma definição única: a carga do transportador (ICMS/PIS/COFINS/CBS/IBS ou DAS), independente do regime da pagadora.
- **Obtido:** para Lucro Presumido 2026, a carga do transportador é 16,25% e o crédito do pagador é 7,00%; logo `precoPiso ≠ precoTeto`, contrariando §1.2.
- **Impacto no norte:** piso/teto e “quanto pagar” para Presumido e operações mistas.
- **Correção sugerida:** remover a igualdade de §1.2; definir `cargaTransportador` como campo do baseline e explicar que só coincide com o crédito do pagador no Lucro Real B2B.
- **Critério de aceite:** Presumido 2026 → `precoPiso` calculado com 16,25% e `precoTeto` com 7,00%; os dois não coincidem, com valores abertos no teste.

#### AUD-012 — `AUTONOMO_MEI` deriva para `TAC` e retém INSS/SEST de MEI
- **Gravidade:** P1   **Tipo:** fiscal/calculo
- **Estado:** confirmado
- **Evidência:** documento 08 N5 (5), linha 529 (`AUTONOMO_MEI` → `TAC`, com aviso “MEI é PJ”); o perfil atual `AUTONOMO_MEI` (`app/domain.js:117-134`) mistura autônomo PF e MEI PJ.
- **Esperado:** MEI é PJ: IRRF 1,2%, sem INSS/SEST; autônomo PF (TAC): IRRF progressivo + INSS + SEST.
- **Obtido:** o default TAC aplica INSS/SEST a um MEI; no exemplo de 5.955,00, isso retém 160,79 a mais (INSS 131,01 + SEST 29,78).
- **Impacto no norte:** quanto pagar; risco de glosa/passivo.
- **Correção sugerida:** separar `AUTONOMO` e `MEI` no perfil ou tornar `tipoTransportador` obrigatório; não derivar TAC do perfil combinado; teste.
- **Critério de aceite:** `AUTONOMO_MEI` + `MEI` → IRRF 1,2%, sem INSS/SEST; `AUTONOMO_MEI` + `TAC` → INSS/SEST; mensagem de escolha.

#### AUD-013 — Textos de promessa persistem e o N11 não cobre `app.js`/legado/docs
- **Gravidade:** P1   **Tipo:** texto/doc
- **Estado:** confirmado
- **Evidência:** `app/public/index.html:404` (“Compare o custo real”); `app/public/index.html:324` e `app/public/app.js:697` (“valores calculados pelo motor oficial”); `app/public/legado/index.html:202` (“a partir de 2027”); `docs/frete.md:352`; `docs/produto.md:45`.
- **Esperado:** “custo estimado depois do crédito”; rodapé “CBS/IBS apurados pelo motor oficial; ICMS/PIS/COFINS, crédito, retenções e split conforme premissas; não substitui a apuração fiscal”; remover “a partir de 2027”.
- **Obtido:** os textos continuam; o N11 cita só `app/public/index.html` e `app/README.md`, e o rodapé é reescrito em `app.js:697` (mudar o HTML não basta).
- **Impacto no norte:** confiança/leitura; promessa maior que o cálculo.
- **Correção sugerida:** N11 deve incluir `app/public/app.js:691/697/701`, `app/public/legado/index.html`, `docs/frete.md:352` e `docs/produto.md:45`; teste de UI que busca os termos proibidos.
- **Critério de aceite:** busca em `app/public/**` e docs de produto sem “custo real”, “crédito garantido”, “split a partir de 2027”; rodapé contém “não substitui a apuração fiscal”.

#### AUD-014 — `liquidoTransportador` já significa “depois do DAS” em `app/perfis.js`
- **Gravidade:** P1   **Tipo:** doc/ux/regressão
- **Estado:** confirmado
- **Evidência:** `app/perfis.js:549` (`liquidoTransportador: das === null ? null : bruto - das`); documento 08 N1 (4), linha 206, e saída N1, linha 257 (novo `liquidoTransportador` = bruto − retenções − split, antes do DAS).
- **Esperado:** um nome por conceito; migração explícita da UI/API.
- **Obtido:** o mesmo nome passa a significar “antes do DAS” no novo contrato; a tela atual pode mostrar o valor antigo ou o novo sem aviso.
- **Impacto no norte:** quanto pagar/caixa do transportador; regressão silenciosa.
- **Correção sugerida:** renomear o campo atual para `liquidoAposDas` ou versionar o contrato; manter `liquidoTransportador` = antes do DAS e `caixaLiquidoTransportador` = depois; teste de compatibilidade.
- **Critério de aceite:** nenhum payload tem `liquidoTransportador` com duas semânticas; teste compara o campo antigo e o novo em um perfil Simples.

### P2

#### AUD-015 — Cobertura de teste do frete é zero; o contrato só imprime
- **Gravidade:** P2   **Tipo:** teste
- **Estado:** confirmado
- **Evidência:** `scripts/teste-api-frete.mjs` (só `console.log`, sem `assert`/`process.exitCode`); `app/package.json` só tem `start`; não há `app/*.test.js`; não há `.github/workflows/app.yml`; não há classe de `Frete`/`Cte` em `src/test/java`.
- **Esperado:** N10; asserções, `node --test`, `CtePagamentoServiceTest`, CI.
- **Obtido:** nenhuma asserção; os erros de retenção/split não falham.
- **Impacto no norte:** todos os P0/P1 ficam invisíveis.
- **Correção sugerida:** N10; começar pelos testes de C1/C2/C8/C9/C13/C14/C15.
- **Critério de aceite:** `node --test` com ≥ 15 testes; `teste-api-frete.mjs` sai 1 com valor alterado; CI `app.yml` roda em push/PR.

#### AUD-016 — Perfil salvo não guarda ano, regime da pagadora nem política de preço
- **Gravidade:** P2   **Tipo:** dados/ux
- **Estado:** confirmado (reconfirmado do 07 B1)
- **Evidência:** `app/public/app.js:1168-1181` (corpo do `salvarCenario`); `app/perfis.js:244-372` (`normalizarPerfil`).
- **Esperado:** N11; salvar `anoReferencia`, `regimePagadora`, `tipoTransportador`, `proporcaoTributada`, `politicaPreco`, `diariaNegociada`, `splitPayment`.
- **Obtido:** salva só nome, diária, UFs, perfil, veículo, modo de dias, PGDAS, DAS e B2B/B2C.
- **Impacto no norte:** reabrir um cenário de 2027 com Presumido mostra 2026/Lucro Real.
- **Correção sugerida:** N11; versão 2 do `perfis.json` com migração.
- **Critério de aceite:** salvar 2027/CUMULATIVO/TAC/50%/REPASSE e reabrir com os cinco campos iguais.

#### AUD-017 — Node × Java divergem na carga de 2026 (16,25% × 17,25%)
- **Gravidade:** P2   **Tipo:** doc/coerência
- **Estado:** confirmado (reconfirmado do 07 B5)
- **Evidência:** `app/server.js:1135` (`carga = proj.totalEfetivo`, 16,25%); `CtePagamentoService.java:199` (`totalTributos`, 17,25%); `docs/frete.md:307` (17,25%).
- **Esperado:** rotular “carga efetiva” (16,25%) e “carga destacada” (17,25%) em toda a interface; usar a mesma base no “valor pago”.
- **Obtido:** duas “cargas” sem adjetivo em telas diferentes.
- **Impacto no norte:** leitura do baseline; o usuário compara números que não são a mesma coisa.
- **Correção sugerida:** N9; adjetivar e testar a correspondência.
- **Critério de aceite:** todo campo de carga tem “efetiva” ou “destacada”; teste mapeia 16,25/17,25.

#### AUD-018 — `UTEIS_SABADO` não alerta a EC 141/2026
- **Gravidade:** P2   **Tipo:** ux/fiscal
- **Estado:** confirmado (reconfirmado do 07 B2)
- **Evidência:** `app/perfis.js:42-47` (descrição do 6×1) e `:807-814` (só `FIXO > 26`); não há alerta para `UTEIS_SABADO` nem virada em 16/12/2026.
- **Esperado:** a partir de 16/12/2026, alertar/bloquear o modo para motorista empregado; manter livre para autônomo/MEI com confirmação.
- **Obtido:** o modo 6×1 é aceito sem alerta.
- **Impacto no norte:** dias/jornada e custo; risco trabalhista.
- **Correção sugerida:** N3; incluir o alerta em `montarAlertas` e testar a data.
- **Critério de aceite:** `UTEIS_SABADO` + PJ + data ≥ 16/12/2026 → alerta; autônomo/MEI → confirmação.

#### AUD-019 — `docs/perfis.md` erra o mínimo de dias de fevereiro/2026
- **Gravidade:** P2   **Tipo:** doc
- **Estado:** confirmado
- **Evidência:** `docs/perfis.md:41-42` (“mínimo de 19 em fevereiro e novembro”); `calendarioDoAno(2026,'UTEIS')` dá fevereiro = **20**, novembro = **19**; total 253.
- **Esperado:** “mínimo de 19 em novembro; fevereiro tem 20 no modo `UTEIS` (19 no `UTEIS_EFETIVOS`, por causa do Carnaval).”
- **Obtido:** a frase atribui 19 a fevereiro no modo padrão.
- **Impacto no norte:** nenhum no cálculo; documentação divergente.
- **Correção sugerida:** corrigir a frase e citar o modo.
- **Critério de aceite:** a frase bate com `diasNoMes(2026,2,'UTEIS') = 20`.

#### AUD-020 — `desembolsoTotal` já existe e o plano cria `desembolsoPagadora`
- **Gravidade:** P2   **Tipo:** doc/ux
- **Estado:** confirmado
- **Evidência:** `CtePagamentoOutput.java:99-103` (`desembolsoTotal = base + vale`); documento 08 N5 (5), linha 558 (`desembolsoPagadora = base + vale`).
- **Esperado:** um único campo ou renomeação explícita.
- **Obtido:** dois nomes para o mesmo valor.
- **Impacto no norte:** risco de dois totais divergirem (o mesmo problema dos dois líquidos).
- **Correção sugerida:** reutilizar `desembolsoTotal` ou renomear com migração; documentar no N5.
- **Critério de aceite:** um único campo de desembolso no payload; teste de igualdade.

#### AUD-021 — A série normalizada troca 885.500 por 798.000 sem versionar
- **Gravidade:** P2   **Tipo:** ux/regressão
- **Estado:** confirmado
- **Evidência:** `app/perfis.js:572-601` usa o calendário real (2026 = 885.500); documento 08 N3 (5)-(6) manda `totalAnoNormalizado = diaria × dias × 12` = 798.000 e `totalAnoCalendario` separado.
- **Esperado:** duas visões explícitas (“normalizada” e “calendário real”), com o headline no normalizado e o calendário à vista; sem substituir o número antigo em silêncio.
- **Obtido:** o plano não define versionamento de rota/UI; um usuário que compara com a tela atual vê uma queda de 87.500 que é calendário, não tributo.
- **Impacto no norte:** leitura do delta; risco de conclusão errada.
- **Correção sugerida:** N3; manter `calendario` e `normalizado` no payload, rotular e testar a soma; não trocar o campo `bruto` atual sem aviso.
- **Critério de aceite:** 2026 tem 798.000 normalizado e 885.500 calendário, ambos visíveis; a diferença de 87.500 é rotulada “calendário”.

#### AUD-022 — N4 (Simples 2033) não é verificável e depende de 2% × 0%
- **Gravidade:** P2   **Tipo:** doc/teste
- **Estado:** suspeito
- **Evidência:** documento 08 N4 (8) (“Simples/DAS 2033 com `dasTotal=12`, `insumos=60`: `precoPiso > precoTeto`, `gap > 0`”); `app/perfis.js:442-445` usa `perfil.ref` = 2% para Simples/DAS sem PGDAS; N7 diz crédito 0 para Simples.
- **Esperado:** números abertos para `precoPiso`, `precoTeto` e `gap`, com a regra de crédito fixada.
- **Obtido:** o plano só diz “> 0”; com crédito 0 e DAS 12%, o piso pode ficar acima do teto; com 2% de crédito, o teto sobe e o sinal pode inverter.
- **Impacto no norte:** recomendação “não há faixa de acordo” pode ser falsa.
- **Correção sugerida:** fixar a alíquota do Simples no teste e publicar os três valores; alinhar `creditoDoAno` ao N7.
- **Critério de aceite:** teste com `dasTotal=12`, `insumos=60`, crédito 0 → `piso`, `teto`, `gap` numéricos e `gap > 0`; repetir com 2% e mostrar o efeito.

#### AUD-023 — `RetencaoCte.fundamento` vs `baseLegal`: duplicidade de texto legal
- **Gravidade:** P2   **Tipo:** doc/ux
- **Estado:** confirmado
- **Evidência:** `RetencaoCte.java:37-41` (`fundamento`); documento 08 N5 (5), linha 547 (`baseLegal`).
- **Esperado:** um campo legal único, com a norma e o artigo.
- **Obtido:** o plano adiciona `baseLegal` sem dizer o que fazer com `fundamento`.
- **Impacto no norte:** nenhum no número; risco de a UI mostrar dois fundamentos divergentes.
- **Correção sugerida:** mapear `baseLegal` para `fundamento` ou renomear com migração.
- **Critério de aceite:** um único campo legal no payload; teste de conteúdo.

### P3

#### AUD-024 — `docs/produto.md` ainda fala em 31 itens fixos
- **Gravidade:** P3   **Tipo:** doc
- **Estado:** confirmado (reconfirmado do 07 C5)
- **Evidência:** `docs/produto.md:54` (“31 itens: 9 prontos, 6 parciais, 16 ausentes”); o serviço calcula dinamicamente.
- **Esperado:** atualizar os números ou dizer que são calculados.
- **Obtido:** o documento pode divergir do endpoint.
- **Impacto no norte:** nenhum; documentação.
- **Correção sugerida:** rodar o endpoint e atualizar; ou remover o número fixo.
- **Critério de aceite:** o número do documento = `GET /api/calculadora/frete/produto` (total/prontos/parciais/faltantes).

### Achados resolvidos nesta revisão

#### AUD-010 — [RESOLVIDO] Reuso de `fatorRepasse`: o código usa 16,25%, não 17,25%
- **Gravidade original:** P1   **Tipo:** calculo
- **Estado:** **resolvido em 29/11/2026** (não procede)
- **O que eu afirmei:** que o `construirHorizonte` passava `cargaHoje = 17,25%` (carga destacada de 2026) e que C8/C9 dariam 65.122,78 / 75.381,85.
- **Evidência contrária:** `FreteProjecaoService.java:232-235` calcula `totalEfetivo = totalDestacado − CBS − IBS` na fase `TESTE`; `:260` devolve `percentualTotal` sobre `totalEfetivo`; `AnoProjecao.java:87-91` descreve “carga efetiva”. `app/server.js:1503` passa `carga: ano.percentualTotal` = **16,25** em 2026. Rodando `construirHorizonte` com 16,25% → 15,5% e 16,25% → 27%, os valores são **65.909,76** e **76.292,81**; `piso = equilíbrio`; `conflito = 0`.
- **Causa do erro:** eu montei a série de teste com `carga: 17,25` a partir de `docs/frete.md:307` (carga **destacada** do exemplo de CT-e), em vez de usar `ano.percentualTotal` (carga **efetiva**). O 17,25% é documentação do exemplo, não o valor que o `fatorRepasse` recebe.
- **O que mudou:** C8 e C9 voltam a **confirmado**; o achado sai da contagem ativa de P1 e fica registrado aqui e no `achados.json` como `resolvido`. Nenhum código foi alterado.

---

## 7. O que o plano acerta (para não gerar retrabalho)

1. **A decomposição do norte está correta:** baseline → três deltas → recomendação; a identidade `ΔCusto = ΔCaixa − ΔCrédito` é a régua certa.
2. **O baseline usa as alíquotas do app** (16,25% / 15,5% / 27%) e as contas C1–C9, C12–C16 fecham na tolerância.
3. **O preço-teto está certo:** 65.909,76 (2027), 76.292,81 (2033), −0,89% e +14,73%; a fórmula reutiliza corretamente o `precoEquilibrio` existente.
4. **As bases de retenção estão certas:** 1,2% TDE; 10% + tabela para TAC; 20% para INSS/SEST; os exemplos 71,46 / 0 / 131,01 / 29,78 / 160,79 / 5.794,21 fecham.
5. **O split está conceitualmente certo:** 8,5% em 2027 é CBS/IBS, não ICMS; split muda caixa, não custo; 506,18 e 5.377,36 fecham.
6. **O calendário foi bem atacado:** 253/255 dias e 19/20 em novembro estão corretos; a crítica de que a série atual mistura calendário e tributo é procedente.
7. **A crítica de teste é procedente:** sem asserção e sem CI, os erros de retenção/split passam.
8. **O N9 acerta ao separar `LEI`/`REFERENCIA`/`PREMISSA`** — é a mitigação certa para o risco de promessa, desde que aplicada também ao 2033.

## 8. O que o plano erra ou omite (resumo)

| Ponto | Onde | Consequência |
|---|---|---|
| Presumido 2027 a 7,0% | N7 (8) | Subestima o crédito em 8,5 p.p. (R$ 5.652,50 em 66.500) |
| `cargaTransportador` com duas definições | §1.2 × N2 (6) | Piso ≠ teto no Presumido; fórmula ambígua |
| Identidade com `taxasForaBase`/`desconto` | §1.2 / N1 (6) | Identidade erra R$ 50 no exemplo taxas 100/desconto 50 |
| “Economia” de 7.148,75 em 2033 | §1.4 / N2 / N10 | Hipótese vira promessa; perda do transportador não aparece |
| `AUTONOMO_MEI` → TAC | N5 (5) | MEI sofre INSS/SEST por default |
| `das` em `AUTONOMO_MEI` | N1 (6) | Autônomo PF recebe DAS que não paga |
| Memória de 2026 | N1/N9 não cobrem `server.js` | “Todo o destaque” continua |
| `liquidoTransportador` com duas semânticas | N1 × `perfis.js:549` | Regressão silenciosa no perfil |
| `desembolsoPagadora` × `desembolsoTotal` | N5 × `CtePagamentoOutput` | Duplicidade de total |
| Textos em `app.js`/legado/docs | N11 | C21 continua falhando |
| Simples 2033 sem números | N4 (8) | “gap > 0” não verificável |
| ICMS 4%/FECP/feriados locais/XML/cancelamento/multa/juros/art. 47 | N1–N11 | O norte automático ainda não fecha; manualmente, sim |

## 9. Riscos de implementação

1. **Confundir carga destacada com carga efetiva** → o `fatorRepasse` já recebe `percentualTotal` (16,25% em 2026); usar 17,25% de `docs/frete.md:307` levaria a 65.122,78/75.381,85. É erro de leitura, não do código (AUD-010 resolvido).
2. **Mudar `liquidoTransportador` no `calcularPerfil`** sem migrar a UI → o número “líquido” do perfil muda de significado (AUD-014).
3. **Substituir a série anual** de 885.500 por 798.000 sem manter a visão calendário → o usuário lê “queda de 87.500” como tributo (AUD-021).
4. **Criar `/api/norte` ao lado de `/api/perfis/calcular`** sem uma fonte única → duas contas que divergem; o plano não define qual manda.
5. **Adicionar `SIMPLES`/`MEI` no Node sem alinhar o enum Java** → dois modelos de pagadora; o Java já tem `SIMPLES`.
6. **Derivar `tipoTransportador` do perfil `AUTONOMO_MEI`** → MEI com retenção de TAC (AUD-012).
7. **Tratar o crédito de 2033 como disponível** sem a condição do art. 47 → custo otimista; o N2 tem `creditoDisponivel`, mas o default `true` não é a regra.
8. **Publicar “pague até 76.292,81” sem o piso do transportador** → o número vira promessa; o N4 prevê `gap`, mas o §1.4 não o mostra.

## 10. O que ficou bloqueado

- **Runtime Node/Java:** 5180, 8080 e 8082 offline; `scripts/teste-api-frete.mjs`, `verificar-app`, `verificar-horizonte`, `verificar-perfis`, `verificar-ui` não rodaram.
- **Java/Maven:** `mvnw.cmd test` não rodou; a suíte de frete não existe, então não haveria o que rodar.
- **Motor oficial:** não subi os motores; a apuração CBS/IBS de 2026/2027/2033 foi conferida pela `TABELA_TRANSICAO` e pela regra de crédito, não pela resposta do motor. Os números do plano coincidem com a tabela local; a execução oficial fica para a próxima rodada.
- **Navegador/CDP:** não houve prova de tela; C13–C22 de UI ficaram por leitura.

## 11. Veredito sobre o norte

**O plano entrega o norte como direção, não como produto pronto.** Ele acerta o desenho (baseline → delta → recomendação), a maior parte da aritmética e a crítica ao estado atual. Mas ainda não pode ser executado sem corrigir três coisas: (a) o erro do Presumido 2027 (AUD-008), (b) a definição de `cargaTransportador` (AUD-011) e (c) a identidade do baseline com taxas/desconto (AUD-009). Além disso, o 2033 precisa ser apresentado como hipótese, não como economia (AUD-007), e a memória de 2026 precisa ser corrigida na tela antiga (AUD-004).

**O baseline é confiável como projeção `CALCULADO`**, com as alíquotas do app e a regra de crédito atual; **não é confiável como “o que pagamos hoje”** enquanto não houver `INFORMADO` com a fatura/CT-e, crédito efetivo e proporção tributada. O modo `INFORMADO` do N1 é a ponte; sem ele, o baseline é uma premissa.

**Recomendação ao dono do produto:** implementar N1–N4 e N5 em paralelo, mas **não** liberar a tela “Norte” antes de N5, N6 e N10; e **não** publicar o número de 2033 como “economia” sem o cartão do transportador. O norte é alcançável; o plano precisa de uma revisão de contas antes do primeiro commit.

## 12. Arquivos gravados

- `docs/auditoria-produto/2026-11-29-relatorio.md` (este arquivo).
- `docs/auditoria-produto/achados.json`.
- `docs/auditoria-produto/matriz-de-cobertura.md`.
