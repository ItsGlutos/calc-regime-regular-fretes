# 08 — Norte: diferença do frete e plano de mudanças

**Rodada:** 29/11/2026
**Tese do dono do produto:** o projeto deve projetar **qual será a diferença do frete hoje** com base no que **pagamos atualmente** — uma direção de o que fazer, quanto pagar e quando, perante a reforma tributária.
**Escopo:** `docs/produto.md`, `docs/frete.md`, `docs/perfis.md`, `app/domain.js`, `app/server.js`, `app/perfis.js`, `app/pagador.js`, `app/public/*`, `src/main/java/.../frete/*`, a rodada 07 e as fontes da rodada 07.
**Método:** leitura do código; contas abertas com os parâmetros do próprio app; pesquisa já registrada em `01-fontes.md` (fontes 21 a 29). Esta rodada **não** altera faixas de diária e **não** grava em `app/`, `scripts/` ou `src/`.

---

# 1. Entrega A — O norte em duas páginas

## 1.1 A pergunta que o produto passa a responder

Hoje a calculator responde:

> “Quanto custa o frete neste regime, neste ano?”

O norte muda a pergunta para:

> “**Contra o que pagamos hoje**, quanto este mesmo frete vai custar a mais ou a menos em cada mês e em cada ano da reforma; quanto disso é **crédito que volta**, quanto é **caixa que sai** e **o que eu faço** com esse número?”

A diferença não é cosmética. Ela obriga o produto a:

1. fixar um **baseline** explícito — o contrato/fatura de hoje, com ICMS, PIS/COFINS e o crédito que a pagadora já toma;
2. comparar o **mesmo serviço** (mesma diária, mesmos dias, mesma rota, mesmo regime, mesma operação), para que a variação seja da reforma e não do calendário ou do volume;
3. separar **custo econômico**, **caixa** e **crédito**, porque os três divergem;
4. terminar em **recomendação**: pagar até quanto, renegociar até quando, qual o impacto anual e onde está o ponto de equilíbrio.

## 1.2 Definições precisas

### Baseline (`B`)

O baseline é o **retrato do que se paga hoje**. Pode ser calculado a partir do perfil (diária × dias) ou informado a partir da fatura/CT-e real. Ele contém:

| Campo | Definição | Unidade |
|---|---|---|
| `B.bruto` | Valor da prestação no período: diária × dias ou valor da fatura. É o preço pactuado. | R$ |
| `B.cargaDestacada` | Tributos que aparecem no documento no ano-base: ICMS + PIS + COFINS + CBS/IBS de teste. | R$ |
| `B.cargaEfetiva` | Tributos que efetivamente pesam no ano-base depois das compensações. Em 2026: ICMS + PIS/COFINS; o 1% de CBS/IBS é compensado. | R$ |
| `B.creditoPotencial` | Crédito gerado pelo documento antes de regime, proporção e teto. | R$ |
| `B.creditoAproveitavel` | Crédito que a pagadora realmente pode tomar: regime, proporção de operações tributadas e limite ao destaque. | R$ |
| `B.custoLiq` | `B.bruto − B.creditoAproveitavel`. É o custo econômico do frete. | R$ |
| `B.desembolso` | Caixa que sai: `B.bruto + B.valePedagio + B.taxasForaBase − B.desconto`. Retenções e split estão **dentro** do bruto. | R$ |
| `B.retencoes` | IRRF, INSS e SEST/SENAT retidos na fonte, conforme o tipo de transportador. | R$ |
| `B.das` | DAS total do transportador no período (Simples/MEI), quando informado; 0 no regime regular. | R$ |
| `B.liquidoTransportador` | `B.bruto − B.retencoes − B.split`. É o que a pagadora paga ao transportador (antes do DAS). | R$ |
| `B.caixaTransportador` | `B.liquidoTransportador + B.valePedagio`. | R$ |
| `B.caixaLiquidoTransportador` | `B.caixaTransportador − B.das`. É o caixa do transportador depois do DAS. | R$ |
| `B.caixaFisco` | `B.retencoes + B.split + B.das`. Inclui o que a pagadora retém e o que o transportador recolhe. | R$ |
| `B.caixaFiscoPagadora` | `B.retencoes + B.split`. É o que a pagadora efetivamente recolhe. | R$ |

Identidade do baseline:

```
B.caixaLiquidoTransportador + B.caixaFisco = B.desembolso
```

No regime regular, `B.das = 0` e `B.caixaLiquidoTransportador = B.caixaTransportador`.

Em 2026, para um frete de R$ 1.000,00, SP → BA, regime regular, Lucro Real, B2B:

- `B.bruto` = R$ 1.000,00;
- `B.cargaDestacada` = R$ 172,50 (17,25%, inclui o 1% de teste);
- `B.cargaEfetiva` = R$ 162,50 (16,25%: ICMS 7% + PIS 1,65% + COFINS 7,60%);
- `B.creditoAproveitavel` = R$ 162,50;
- `B.custoLiq` = R$ 837,50;
- `B.retencoes` (TDE, IRRF 1,2%) = R$ 12,00;
- `B.das` = R$ 0,00 (regime regular);
- `B.liquidoTransportador` = R$ 988,00;
- `B.desembolso` = R$ 1.000,00;
- `B.caixaFisco` = R$ 12,00;
- `B.caixaTransportador` = R$ 988,00;
- `B.caixaLiquidoTransportador` = R$ 988,00;
- soma: R$ 988,00 + R$ 12,00 = R$ 1.000,00.

### Cenário (`S`)

O cenário é o **mesmo serviço** em outro ano da reforma. Ele **herda** do baseline: diária, dias, rota, perfil, tipo de transportador, regime da pagadora e tipo de operação. Só variam:

- as regras tributárias do ano (ICMS/PIS/COFINS/CBS/IBS);
- a política de preço (`TRAVADO`, `REPASSE` ou `NEGOCIADO`);
- o split payment (ativo/inativo);
- a proporção de operações tributadas;
- o regime da pagadora, se o usuário quiser comparar uma troca de regime (nesse caso, é outro baseline, não o mesmo cenário).

O cenário tem os mesmos campos do baseline, com `S` no lugar de `B`. A identidade é a mesma:

```
S.caixaTransportador + S.caixaFisco = S.desembolso
```

### Os três deltas

| Delta | Fórmula | O que mede | O que **não** mede |
|---|---|---|---|
| **Delta de custo líquido** | `ΔCusto = S.custoLiq − B.custoLiq` | Quanto o frete pesa a mais/menos no resultado depois do crédito. | Não é o caixa que sai no pagamento. |
| **Delta de caixa** | `ΔCaixa = S.desembolso − B.desembolso` | Quanto sai a mais/menos do caixa da pagadora no pagamento. | Não considera o crédito, que volta depois. |
| **Delta de crédito** | `ΔCrédito = S.creditoAproveitavel − B.creditoAproveitavel` | Quanto crédito a mais/menos a pagadora toma. | Não é dinheiro disponível no ato do pagamento. |

Identidade que o produto deve exibir e testar:

```
ΔCusto = ΔCaixa − ΔCrédito
```

Se o preço fica travado, `ΔCaixa = 0` e `ΔCusto = −ΔCrédito`. Se o preço é repassado integralmente para preservar a receita do transportador, `ΔCusto = 0` e `ΔCaixa = ΔCrédito` (no regime regular). Se o repasse é parcial, os três divergem.

### Por que os três divergem

| Caso | `ΔCaixa` | `ΔCrédito` | `ΔCusto` | Leitura |
|---|---:|---:|---:|---|
| Preço travado, crédito maior | 0 | + | − | O frete nominal não muda; o crédito maior reduz o custo econômico. O ganho só aparece na apuração. |
| Preço travado, crédito menor | 0 | − | + | O frete nominal não muda; a pagadora perde crédito e paga mais no líquido. |
| Repasse integral | + | + | 0 | O transportador embute a carga no preço; a pagadora paga mais no caixa, mas recupera no crédito. |
| Repasse parcial | + | +/− | +/− | A divisão do ganho/perda depende do poder de negociação. |
| Split payment | 0 no total | 0 | 0 | O total pago não muda; parte vai ao Fisco em vez de ir ao transportador. Muda o **caixa de quem recebe**, não o custo. |
| Retenção na fonte | 0 no total | 0 | 0 | O total pago não muda; o transportador recebe menos e o Fisco recebe antes. |
| Simples/DAS | pode cair | pequeno | pode subir | O preço nominal pode ser menor, mas o crédito não acompanha a carga do regime regular. |

### Ponto de equilíbrio

Para a **pagadora**, o preço que mantém o custo líquido de hoje é:

```
precoTeto = B.custoLiq ÷ (1 − S.creditoPct)
```

Para o **transportador**, o preço que preserva a receita líquida é:

```
precoPiso = B.bruto × (1 − B.cargaTransportador) ÷ (1 − S.cargaTransportador)
```

No regime regular, `cargaTransportador = crédito do pagador` e os dois preços coincidem. No Simples/DAS, o `precoPiso` usa o DAS do transportador e o `precoTeto` usa o crédito do pagador; o primeiro pode ficar acima do segundo — é o **gap** que o produto precisa mostrar.

A “diária que pode subir antes de a reforma anular o ganho” é `precoTeto ÷ dias`. Se `precoTeto < B.bruto`, a diária precisa **cair**; se `precoTeto > B.bruto`, pode subir até o teto.

## 1.3 O que é certeza normativa e o que é projeção

| Bloco | Natureza | Fundamento |
|---|---|---|
| ICMS interestadual 7%/12% | **Lei** | Resolução do Senado nº 22/1989. |
| PIS/COFINS até 2026 (1,65% + 7,60%) | **Lei** | Leis 10.637/2002 e 10.833/2003. |
| Fase de teste de 2026 (CBS 0,90% + IBS 0,10%; dispensa/compensação) | **Lei** | LC 214/2025, arts. 343, 346 e 348. |
| Extinção do PIS/COFINS em 2027 e entrada da CBS | **Lei** | LC 214/2025, arts. 347 e 349. |
| Redução do ICMS/ISS em 10/20/30/40% (2029–2032) e extinção em 2033 | **Lei** | ADCT (EC 132/2023), arts. 125 a 129; LC 214/2025. |
| Alíquotas de CBS/IBS de 2027 a 2033 | **Referência** | LC 214/2025 manda o Senado fixar a alíquota de referência a cada ano (arts. 18 e 349). O número usado é a referência, não a alíquota definitiva. |
| 42 h em 16/12/2026 e 40 h em 16/12/2027; dois dias de repouso | **Lei** | EC 141/2026. Afeta dias/jornada, não a alíquota. |
| Diária, dias, rota, regime, proporção de operações tributadas, data do split | **Premissa do usuário** | Contrato, fatura e política da empresa. O produto deve pedir e versionar. |
| Faixas de diária por tipo de veículo | **Derivado** | Piso ANTT de 16/07/2026 + escala de capacidade; não é cotação de mercado. |

O delta é sempre uma **projeção**; a **direção** (quem paga mais, quem recebe menos) é normativa; a **magnitude** depende das premissas. O produto deve mostrar um selo `Lei`, `Referência` ou `Premissa` ao lado de cada bloco.

## 1.4 O que o usuário ganha

- **Um número com sinal**, não dois números soltos: “em 2027 você paga **+R$ 498,75/mês** no líquido, **R$ 0,00** a mais no caixa e perde **R$ 498,75** de crédito”.
- **Uma ação**: “renegocie para até **R$ 65.909,76/mês** (R$ 3.468,93/dia) até **31/12/2026**”; “em 2033, pague até **R$ 76.292,81/mês** (R$ 4.015,41/dia)”.
- **Um impacto anual**: “se nada mudar, este contrato perde **R$ 5.985,00/ano** em 2027; se o preço for repassado, o custo fica neutro e o caixa sobe **R$ 117.513,72/ano** até 2033”.
- **Uma separação clara**: “**R$ 10.307,50** voltam como crédito em 2027; **R$ 66.500,00** saem do caixa; a diferença é o custo econômico”.
- **Um alerta de caixa**: “a partir de 2028, **R$ 5.652,50** do pagamento vão ao Fisco no split; o transportador recebe **R$ 60.847,50**; o total pago continua **R$ 66.500,00**”.

O usuário não precisa entender a reforma inteira; precisa saber **se o contrato atual continua bom, quanto pode pagar e quando renegociar**.

## 1.5 Como o norte se conecta ao que já existe

O projeto já tem as peças:

- `calcularPerfil` (`app/perfis.js:495-688`) calcula o mês e a série anual por perfil;
- `creditosDoPagador` (`app/domain.js:301-385`) aplica a regra de crédito por regime;
- `construirHorizonte` (`app/pagador.js:41-296`) já calcula preço travado, equilíbrio, piso, benchmark e preço-teto;
- `CtePagamentoService` já monta composição, tributos e retenções (com os erros da rodada 07).

O que falta é **amarrar** essas peças em uma saída única: baseline + série de deltas + recomendação. O norte não exige um motor tributário novo; exige um **motor de decisão** em cima do que já existe.

---

# 2. Entrega B — Plano detalhado de mudanças

## 2.0 Visão geral e fases

| ID | Mudança | Fase | Depende de | Risco se não fizer |
|---|---|---|---|---|
| **N1** | Baseline explícito e normalização do mesmo serviço | F1 (econômico) / F3 (caixa) | N5 para o bloco de retenções/caixa; a parte econômica não depende | O produto continua comparando números soltos e mistura calendário com tributo. |
| **N2** | Motor de deltas (custo, caixa, crédito) com identidade | F1 | N1 | Não há “diferença”; há dois retratos. |
| **N3** | Série mensal e anual, com dias normalizados e calendário separado | F1 | N1, N2 | O delta de 2027 inclui um dia a mais e parece efeito tributário. |
| **N4** | Recomendação acionável e ponto de equilíbrio | F2 | N2, N3 | O usuário vê o número, mas não sabe o que fazer. |
| **N5** | Correção das retenções do CT-e e caixa único | F1 (paralelo) | - | O "valor pago" continua errado; risco financeiro e legal. |
| **N6** | Split payment como parâmetro de caixa | F4 | N2, N5 | O caixa de 2027/2028 é projetado como se o split fosse fato. |
| **N7** | Pagadora no Simples/MEI e proporção de operações tributadas | F5 | N2 | O crédito é superestimado para pagadoras Simples e operações mistas. |
| **N8** | Interface do norte (delta no hero, série, recomendação) | F6 | N4, N9 | O produto continua com foco no custo absoluto. |
| **N9** | Proveniência e rótulos de certeza | F6 | N1–N7 | Número mágico sem fonte; o usuário não sabe o que é lei e o que é premissa. |
| **N10** | Testes com asserção e CI | F0/F7 | N1–N9 | Os erros da rodada 07 continuam invisíveis. |
| **N11** | Persistência do cenário e textos de promessa | F7 | N1, N8 | “Cenário salvo” não guarda ano/regime; o texto promete mais do que o cálculo. |

**F0 (contrato e teste):** congelar os nomes dos campos e os valores de aceite; criar os arquivos de teste vazios com `node:test` e o teste Java de retenções. **F1:** N1–N3 (parte econômica) e N5 em paralelo (retenções/caixa). **F2:** N4. **F3:** fechar o bloco de caixa do N1 com o N5. **F4:** N6. **F5:** N7. **F6:** N8–N9. **F7:** N10–N11 e a rodada do auditor.

## N1 — Baseline explícito e normalização

**(1) ID:** N1.

**(2) O que muda no produto.** A tela passa a pedir/confirmar o **baseline**: “o que você paga hoje”. O baseline pode ser calculado do perfil (diária × dias) ou informado da fatura (valor, ICMS, PIS, COFINS, crédito tomado, retenções e vale-pedágio). O cenário herda os campos operacionais e só varia o ano, a política de preço, o split e a proporção tributada. A comparação é sempre “mesma diária, mesmos dias, mesma rota, mesmo regime, mesma operação”.

**(3) Por que é essencial.** Sem baseline, “diferença” é diferença entre dois cenários arbitrários. O dono quer “com base no que pagamos atualmente”; o baseline é a âncora.

**(4) Onde implementar.**
- `app/perfis.js:495-688` (`calcularPerfil`): extrair um bloco `baseline` reutilizável; não recalcular a partir do calendário do ano. Atenção: o campo atual `liquidoTransportador` (`app/perfis.js:549`) já desconta o DAS; no novo contrato, `liquidoTransportador` é **antes** do DAS e `caixaLiquidoTransportador` é depois. Renomear ou documentar para não duplicar.
- `app/server.js:150-261` (`normalizarEntrada`) e `1699-1715` (`detalharPerfil`): aceitar o baseline `CALCULADO`/`INFORMADO`.
- Novo `app/norte.js`: `normalizarBaseline(entrada)`, `calcularBaseline({ baseline, taxas, regimePagadora })`.
- `app/public/index.html:172-321` (formulário) e `app/public/app.js:368-414` (`lerFormulario`, `validarEntrada`): campos do baseline.

**(5) Contrato de dados.**

Entrada `baseline`:

| Campo | Tipo | Unidade | Default | Obrigatório | Observação |
|---|---|---|---|---|---|
| `modo` | `CALCULADO` \| `INFORMADO` | — | `CALCULADO` | não | `INFORMADO` usa os valores da fatura. |
| `ano` | inteiro | ano | 2026 | sim | 2025–2033. “Hoje” = 2026 nesta rodada. |
| `mes` | inteiro | mês | mês corrente | sim | 1–12. |
| `dias` | inteiro | dias/mês | 22 | sim | 1–31; **é o mesmo em todos os anos**. |
| `diaria` | número | R$/dia | 3.500 (carreta) | sim se `CALCULADO` | > 0; ≤ 100.000. |
| `valorFrete` | número | R$/mês | `diaria × dias` | sim se `INFORMADO` | > 0; ≤ 50.000.000. |
| `ufOrigem` | string | UF | `SP` | sim | 27 UFs. |
| `ufDestino` | string | UF | `BA` | sim | 27 UFs. |
| `perfil` | enum | — | `REGIME_REGULAR` | sim | `REGIME_REGULAR`, `SIMPLES_HIBRIDO`, `SIMPLES_DAS`, `AUTONOMO_MEI`. |
| `tipoTransportador` | enum | — | derivado | sim | `TDE`, `TAC`, `SIMPLES`, `MEI`. Ver N5. |
| `regimePagadora` | enum | — | `NAO_CUMULATIVO` | sim | `NAO_CUMULATIVO`, `CUMULATIVO`, `SIMPLES`, `MEI`. Ver N7. |
| `tipoOperacao` | enum | — | `B2B` | sim | `B2B`, `B2C`. |
| `aliquotaCbs` | número | % | `null` | não | PGDAS; só Simples/DAS. |
| `aliquotaIbs` | número | % | `null` | não | PGDAS; só Simples/DAS. |
| `dasTotal` | número | % | `null` | não | DAS total do transportador; usado no piso. |
| `insumos` | número | % | `null` | não | Parcela de insumos; usada no piso do Simples. |
| `icms` | número | R$ | `null` | não | Só `INFORMADO`; se ausente, calcula. |
| `pis` | número | R$ | `null` | não | Só `INFORMADO`. |
| `cofins` | número | R$ | `null` | não | Só `INFORMADO`. |
| `creditoTomado` | número | R$ | `null` | não | Só `INFORMADO`; crédito efetivo da fatura. |
| `retencoes` | objeto | R$ | `null` | não | `{irrf, inss, sestSenat, total}`; só `INFORMADO`. |
| `valePedagio` | número | R$ | 0 | não | Fora da base; entra no caixa. |
| `taxasForaBase` | número | R$ | 0 | não | Despesas não tributadas; entram no caixa. |
| `desconto` | número | R$ | 0 | não | Reduz o bruto. |

Saída `baseline`:

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `bruto` | número | R$ | `diaria × dias` ou `valorFrete`. |
| `cargaDestacada` | número | R$ | ICMS + PIS + COFINS + CBS/IBS do ano. |
| `cargaEfetiva` | número | R$ | Carga após compensações; 2026 = 16,25%. |
| `icms`, `pis`, `cofins`, `cbs`, `ibs` | número | R$ | Composição. |
| `creditoPotencial` | número | R$ | Antes de proporção/teto. |
| `creditoAproveitavel` | número | R$ | Depois de regime, proporção e teto. |
| `creditoPct` | número | % | `creditoAproveitavel / bruto × 100`. |
| `custoLiq` | número | R$ | `bruto − creditoAproveitavel`. |
| `desembolso` | número | R$ | `bruto + valePedagio + taxasForaBase − desconto`. |
| `retencoes` | objeto | R$ | `{irrf, inss, sestSenat, total}`. |
| `das` | número | R$ | DAS total do transportador (Simples/MEI); 0 no regular. |
| `liquidoTransportador` | número | R$ | `bruto − retencoes.total − split.valorSegregado` (antes do DAS). |
| `caixaTransportador` | número | R$ | `liquidoTransportador + valePedagio`. |
| `caixaLiquidoTransportador` | número | R$ | `caixaTransportador − das`. |
| `caixaFisco` | número | R$ | `retencoes.total + split.valorSegregado + das`. |
| `caixaFiscoPagadora` | número | R$ | `retencoes.total + split.valorSegregado`. |
| `normalizacao` | objeto | — | `{dias, diaria, rota, perfil, tipoTransportador, regimePagadora, tipoOperacao}`. |

**(6) Regra de cálculo e norma.**
- `bruto = diaria × dias` (ou `valorFrete` informado).
- `cargaDestacada` e `cargaEfetiva` seguem `TABELA_TRANSICAO` (`app/domain.js:154-164`) e a projeção do motor; em 2026, `cargaEfetiva = ICMS + PIS/COFINS` (LC 214/2025, art. 348, I).
- `creditoPotencial` = ICMS + PIS/COFINS + CBS/IBS do ano, conforme `creditosDoPagador` (`app/domain.js:301-385`).
- `creditoAproveitavel` = soma, por tributo, de `min(creditoPotencial_t × proporcaoTributada/100, destaque_t)`; zerado em B2C e nos regimes sem crédito (N7).
- `custoLiq = bruto − creditoAproveitavel` (custo do **frete** após crédito; o vale-pedágio e as taxas fora da base entram no `desembolso`, não no custo do frete).
- `desembolso = bruto + valePedagio + taxasForaBase − desconto`.
- `liquidoTransportador = bruto − retencoes.total − split.valorSegregado` (antes do DAS).
- `das = (perfil === 'SIMPLES_DAS' || perfil === 'AUTONOMO_MEI') && dasTotal != null ? bruto × dasTotal/100 : 0`.
- `caixaTransportador = liquidoTransportador + valePedagio`; `caixaLiquidoTransportador = caixaTransportador − das`.
- `caixaFisco = retencoes.total + split.valorSegregado + das`; `caixaFiscoPagadora = retencoes.total + split.valorSegregado`.
- Identidade: `caixaLiquidoTransportador + caixaFisco = desembolso`.
- Normas: LC 214/2025, arts. 47 e 348; Resolução do Senado nº 22/1989; Leis 10.637/2002 e 10.833/2003; EC 141/2026 para a jornada.

**(7) Casos de borda e mensagens.**
- `dias` diferente do calendário do ano: aviso “Comparação normalizada: {dias} dias/mês. O calendário real de {ano} tem {diasCalendario} dias úteis; use a visão Calendário para ver o efeito dos feriados.”
- `INFORMADO` sem `creditoTomado`: “Informe o crédito que você já toma hoje ou use o modo calculado. Sem isso, o baseline não representa o que você paga.”
- `INFORMADO` sem `retencoes`: “Informe as retenções da fatura ou use o modo calculado; sem elas, o caixa do transportador não fecha.”
- `INFORMADO` com `icms + pis + cofins > bruto`: “A soma dos tributos informados é maior que o valor do frete. Confira a fatura.”
- `ano` > 2033 ou < 2025: “O horizonte coberto é 2025 a 2033.”
- `tipoTransportador` incompatível com `perfil`: “Perfil {perfil} com tipo {tipo} não é uma combinação válida. Escolha TDE, TAC, Simples ou MEI.”
- `B2C` com `creditoTomado > 0`: “B2C não gera crédito; o crédito informado será ignorado.”

**(8) Critério de aceite.**
- Baseline 2026, 3.500/dia, 19 dias, SP→BA, `REGIME_REGULAR`, `TDE`, `NAO_CUMULATIVO`, B2B (após N5, para o bloco de caixa): `bruto = 66.500,00`; `cargaEfetiva = 10.806,25` (16,25%); `creditoAproveitavel = 10.806,25`; `custoLiq = 55.693,75`; `desembolso = 66.500,00`; `retencoes.irrf = 798,00`; `liquidoTransportador = 65.702,00`; `caixaFisco = 798,00`; `caixaLiquidoTransportador + caixaFisco = 66.500,00` (tolerância R$ 0,02).
- Baseline 2026 com 19 dias: `diasCalendario` de novembro/2026 = 19; com 22 dias fixos, o calendário de novembro/2026 continua 19 e o aviso aparece.
- `INFORMADO` com fatura de 5.955,00, ICMS 416,85, PIS 98,26, COFINS 452,58, crédito 967,69: baseline reproduz esses valores e `custoLiq = 4.987,31` (5.955 − 967,69).

**(9) Risco se não fizer.** O produto continua sem âncora; qualquer comparação pode ser manipulada por dias, volume ou regime, e o usuário não sabe o que é “hoje”.

## N2 — Motor de deltas (custo, caixa, crédito)

**(1) ID:** N2.

**(2) O que muda.** O produto passa a devolver, para cada mês/ano, um bloco `delta` com `custo`, `caixa` e `credito`, além dos absolutos. O hero da tela mostra o delta; os absolutos ficam no detalhe.

**(3) Por que é essencial.** É a tradução literal do norte: “diferença do frete hoje”. Sem os três deltas, o usuário vê dois retratos e não sabe qual é o efeito no bolso, no caixa e no crédito.

**(4) Onde implementar.**
- Novo `app/norte.js`: `construirNorte({ baseline, taxas, regimePagadora, politicaPreco, split, proporcaoTributada })`, `montarDelta(baseline, cenario)`.
- `app/pagador.js:41-296` (`construirHorizonte`): reutilizar `fatorRepasse` (`30-35`), `precoEquilibrio` (`104-116`), `piso` (`118-161`).
- `app/domain.js:301-385` (`creditosDoPagador`): devolver `creditoPotencial`, `creditoAproveitavel`, `creditoNaoAproveitado` e `fonte`.
- `app/server.js`: nova rota `POST /api/norte` (ver N8/N10); manter `POST /api/pagador` como alias compatível.

**(5) Contrato de dados.**

Entrada `cenario`:

| Campo | Tipo | Unidade | Default | Obrigatório | Observação |
|---|---|---|---|---|---|
| `politicaPreco` | `TRAVADO` \| `REPASSE` \| `NEGOCIADO` | — | `TRAVADO` | não | `TRAVADO` mantém o bruto; `REPASSE` preserva a receita do transportador; `NEGOCIADO` usa `diariaNegociada`. |
| `diariaNegociada` | número | R$/dia | `null` | se `NEGOCIADO` | > 0. |
| `splitPayment` | `AUTO` \| `ATIVO` \| `INATIVO` | — | `AUTO` | não | Ver N6. |
| `splitDataInicio` | data | ISO | `null` | não | `AUTO` usa 2028-01-01 para B2B; 2027 fica inativo. |
| `proporcaoTributada` | número | % | 100 | não | 0–100; aplica-se a ICMS/PIS/COFINS/CBS/IBS. |
| `creditoDisponivel` | booleano | — | `true` | não | Se `false`, o crédito não é aproveitável e vira custo. |
| `incluirRetencoes` | booleano | — | `true` | não | Se `false`, mostra o cenário sem retenções (para comparar). |

Saída `serie[]` (uma linha por mês/ano):

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `ano`, `mes` | inteiro | — | 2026–2033; mês 1–12. |
| `dias` | inteiro | dias | `baseline.dias` (normalizado). |
| `diasCalendario` | inteiro | dias | Dias úteis do mês no calendário real. |
| `bruto` | número | R$ | `diaria × dias` ou preço negociado. |
| `cargaDestacada`, `cargaEfetiva` | número | R$ | Ver N1. |
| `creditoPotencial`, `creditoAproveitavel`, `creditoNaoAproveitado` | número | R$ | Ver N1/N7. |
| `creditoPct` | número | % | `creditoAproveitavel / bruto × 100`. |
| `custoLiq` | número | R$ | `bruto − creditoAproveitavel`. |
| `desembolso` | número | R$ | `bruto + valePedagio + taxasForaBase − desconto`. |
| `retencoes` | objeto | R$ | Ver N5. |
| `das` | número | R$ | DAS do transportador (Simples/MEI); 0 no regular. |
| `liquidoTransportador`, `caixaTransportador`, `caixaLiquidoTransportador`, `caixaFisco`, `caixaFiscoPagadora` | número | R$ | Ver N1/N5. |
| `split` | objeto | — | `{ativo, dataInicio, valorSegregado, efeitoCusto, efeitoCaixaPagadora, efeitoCaixaTransportador, efeitoCaixaFisco}`. |
| `delta.custo` | número | R$ | `custoLiq − baseline.custoLiq`. |
| `delta.caixa` | número | R$ | `desembolso − baseline.desembolso`. |
| `delta.credito` | número | R$ | `creditoAproveitavel − baseline.creditoAproveitavel`. |
| `delta.custoPct` | número | % | Sobre `baseline.custoLiq`; se zero, `null`. |
| `delta.creditoPct` | número | % | Sobre `baseline.creditoAproveitavel`; se zero, `null`. |
| `delta.caixaPct` | número | % | Sobre `baseline.desembolso`; se zero, `null`. |
| `delta.transportador` | número | R$ | `caixaLiquidoTransportador − baseline.caixaLiquidoTransportador`. |
| `delta.fisco` | número | R$ | `caixaFisco − baseline.caixaFisco`. |
| `certeza` | enum | — | `LEI` \| `REFERENCIA` \| `PREMISSA` (N9). |
| `fonte` | objeto | — | `{titulo, url, acesso}` (N9). |

**(6) Regra de cálculo e norma.**

```
ΔCusto   = S.custoLiq − B.custoLiq
ΔCaixa   = S.desembolso − B.desembolso
ΔCrédito = S.creditoAproveitavel − B.creditoAproveitavel
ΔCusto   = ΔCaixa − ΔCrédito
```

- `S.custoLiq = S.bruto − S.creditoAproveitavel` (LC 214/2025, art. 47; regime da pagadora).
- `S.desembolso = S.bruto + S.valePedagio + S.taxasForaBase − S.desconto` (Lei 10.209/2001 para o vale-pedágio fora da base).
- `S.creditoAproveitavel` = soma, por tributo, de `min(S.creditoPotencial_t × proporcaoTributada/100, S.destaque_t)`; zero em B2C; zero nos regimes sem crédito (N7).
- `politicaPreco = REPASSE`: `S.bruto = B.bruto × (1 − B.cargaTransportador) ÷ (1 − S.cargaTransportador)`. A `cargaTransportador` é a carga do **transportador** (ICMS/PIS/COFINS/CBS/IBS, ou DAS no Simples), não o crédito do pagador.
- `politicaPreco = NEGOCIADO`: `S.bruto = diariaNegociada × S.dias`.
- `politicaPreco = TRAVADO`: `S.bruto = B.bruto`.
- A identidade `ΔCusto = ΔCaixa − ΔCrédito` é a regra de ouro; qualquer diferença de arredondamento deve ser ≤ R$ 0,02.
- A identidade vale quando `valePedagio`, `taxasForaBase` e `desconto` são iguais no baseline e no cenário. Se eles variarem, o delta de caixa inclui a variação e o delta do custo do frete passa a ser `ΔCustoFrete = ΔCaixa − ΔCrédito − ΔPassThrough`; o produto deve mostrar os dois deltas separados.

**(7) Casos de borda e mensagens.**
- `ΔCusto` positivo e `ΔCaixa = 0`: “O preço não muda, mas o crédito cai R$ {valor}; seu custo líquido sobe R$ {valor} por mês.”
- `ΔCusto` negativo e `ΔCaixa = 0`: “O preço não muda, mas o crédito sobe R$ {valor}; o ganho só aparece na apuração.”
- `ΔCaixa` positivo e `ΔCusto = 0`: “O caixa sai R$ {valor} a mais, mas o crédito compensa; provisione o caixa, não a despesa.”
- `ΔCusto` e `ΔCaixa` com sinais opostos: “O caixa e o custo andam em direções diferentes; veja a memória antes de decidir.”
- `baseline.creditoAproveitavel = 0`: `delta.creditoPct = null`; não dividir por zero.
- `baseline.custoLiq = 0`: `delta.custoPct = null`.
- `S.bruto = 0`: “O preço negociado não pode ser zero.”

**(8) Critério de aceite.**
- Baseline 2026, 3.500/dia, 19 dias, regular, TDE, Lucro Real, B2B: `ΔCusto = 0`, `ΔCaixa = 0`, `ΔCrédito = 0` em 2026.
- 2027, `TRAVADO`: `S.bruto = 66.500,00`; `S.creditoAproveitavel = 10.307,50`; `S.custoLiq = 56.192,50`; `ΔCusto = +498,75`; `ΔCaixa = 0`; `ΔCrédito = −498,75`; identidade fecha.
- 2033, `TRAVADO`: `S.creditoAproveitavel = 17.955,00`; `S.custoLiq = 48.545,00`; `ΔCusto = −7.148,75`; `ΔCrédito = +7.148,75`; `ΔCaixa = 0`.
- 2027, `REPASSE`: `S.bruto = 65.909,76`; `S.custoLiq = 55.693,75`; `ΔCusto = 0`; `ΔCaixa = −590,24`; `ΔCrédito = −590,24` (a diferença de R$ 0,01 é arredondamento; tolerância R$ 0,02).
- 2033, `REPASSE`: `S.bruto = 76.292,81`; `S.custoLiq = 55.693,75`; `ΔCusto = 0`; `ΔCaixa = +9.792,81`; `ΔCrédito = +9.792,81`.
- Em todas as linhas: `|ΔCusto − (ΔCaixa − ΔCrédito)| ≤ 0,02`.

**(9) Risco se não fizer.** O produto não entrega o norte; continua sendo um simulador de custo absoluto, e o usuário não vê o efeito no caixa nem no crédito.

## N3 — Série mensal e anual com normalização

**(1) ID:** N3.

**(2) O que muda.** O produto passa a devolver a série de 2026 a 2033 **ano a ano** e os **12 meses** do ano selecionado, com `dias` normalizado (o mesmo do baseline) e `diasCalendario` separado. O delta headline usa os dias normalizados; a visão “calendário real” mostra o efeito dos feriados.

**(3) Por que é essencial.** O app atual usa `calendarioDoAno(ano)` (`app/perfis.js:524-528`) e, portanto, compara 19 dias em novembro/2026 com 20 em novembro/2027. Isso mistura **um dia a mais de trabalho** com **mudança tributária**. O norte exige isolar a reforma.

**(4) Onde implementar.**
- `app/perfis.js:386-424` (`diasNoMes`, `calendarioDoAno`): reutilizar para `diasCalendario`.
- `app/perfis.js:572-601` (série anual): separar `dias` (normalizado) de `diasCalendario`.
- Novo `app/norte.js`: `serieAnual({ baseline, anos, taxas, ... })`, `serieMensal({ baseline, ano, taxas, ... })`.
- `app/server.js`: `POST /api/norte` devolve `anos[]` e `meses[]`.
- `app/public/app.js:658-678` (gráfico mensal) e `711-800` (horizonte): novos gráficos.

**(5) Contrato de dados.**
- `anos[]`: 8 linhas (2026–2033); cada linha tem os campos de N2, mais `dias`, `diasCalendario`, `totalAnoNormalizado`, `totalAnoCalendario`, `mesRepresentativo` (mês do baseline, ex.: 11).
- `meses[]`: 12 linhas do ano selecionado; cada linha tem os campos de N2, mais `totalMesNormalizado` e `totalMesCalendario`.
- `normalizacao.dias` = `baseline.dias`; `normalizacao.diasCalendario` = `calendarioDoAno(ano).totalDias`.
- `totalAnoNormalizado = diaria × baseline.dias × 12`; `totalAnoCalendario = Σ calendarioDoAno(ano).meses[].dias × diaria`.
- O delta headline usa `totalAnoNormalizado`; a visão calendário usa `totalAnoCalendario`.

**(6) Regra de cálculo.**
- Para cada ano: `dias = baseline.dias`; `diasCalendario = calendarioDoAno(ano).totalDias`.
- Para cada mês: `dias = baseline.dias`; `diasCalendario = diasNoMes(ano, mes, modoDias)`.
- `bruto = diaria × dias`; `custoLiq`, `desembolso`, `credito` seguem N1/N2.
- `totalAnoNormalizado = Σ_{mes=1..12} bruto_mes` (cada mês com `baseline.dias`).
- `totalAnoCalendario = Σ_{mes=1..12} diaria × diasCalendario_mes`.
- Norma: feriados nacionais (Leis 662/1949, 6.802/1980, 14.759/2023; Páscoa) e EC 141/2026 para a semana útil.

**(7) Casos de borda e mensagens.**
- `baseline.dias` > 26 e `tipoTransportador` PJ: “Com dois dias de repouso (EC 141/2026), a semana útil do motorista empregado tem 5 dias. 26 dias só é possível para autônomo/MEI; confirme.”
- A partir de 16/12/2026, `modoDias = UTEIS_SABADO` e `tipoTransportador` PJ: “A escala 6×1 deixa de ser defensável para motorista empregado em 16/12/2026. Use dias úteis ou confirme autônomo/MEI.”
- `dias` fixo e `diasCalendario` diferente: aviso “A diferença entre {dias} e {diasCalendario} é calendário, não tributo; o delta headline usa {dias}.”
- `ano` sem calendário (fora de 2025–2033): “O calendário cobre 2025 a 2033.”

**(8) Critério de aceite.**
- 2026, 19 dias, 3.500/dia: 12 meses × 19 dias = 228 dias; `totalAnoNormalizado = 798.000,00`; `totalAnoCalendario = 885.500,00` (253 dias); a diferença de 87.500,00 é calendário, não tributo.
- 2027, 19 dias: `diasCalendario` de novembro/2027 = 20; `totalAnoNormalizado = 798.000,00`; `totalAnoCalendario = 892.500,00` (255 dias); o delta headline usa 798.000,00.
- A soma dos 12 `meses[]` de 2026 = `anos[2026]` (tolerância R$ 0,02).
- A soma dos 12 `meses[]` de 2027 = `anos[2027]` (tolerância R$ 0,02).

**(9) Risco se não fizer.** O delta de 2027 fica contaminado por um dia a mais; o usuário conclui que a reforma aumentou o custo quando parte do aumento é calendário.

## N4 — Recomendação acionável e ponto de equilíbrio

**(1) ID:** N4.

**(2) O que muda.** O produto deixa de terminar em números e passa a terminar em **ações**: “pague até X”, “renegocie Y até Z”, “provisione W de caixa”, “troque de regime se o gap for maior que G”. Cada ação tem valor, unidade, data e impacto anual.

**(3) Por que é essencial.** O dono pediu “uma direção de o que fazer, quanto pagar”. Sem recomendação, o delta é apenas um relatório.

**(4) Onde implementar.**
- Novo `app/norte.js`: `recomendar({ baseline, serie, breakEven, split })`.
- `app/pagador.js:30-35` (`fatorRepasse`), `104-161` (equilíbrio/piso), `298-340` (`montarDeveria`) e `342-489` (`montarAjustes`): reutilizar a lógica.
- `app/perfis.js:691-775` (`montarDeveria`): diária-teto e economia.
- `app/public/app.js`: novo bloco de recomendação no hero e na página Horizonte.

**(5) Contrato de dados.**

Saída `breakEven`:

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `precoTeto` | número | R$/mês | `baseline.custoLiq ÷ (1 − cenario.creditoPct)`. |
| `diariaTeto` | número | R$/dia | `precoTeto ÷ baseline.dias`. |
| `variacaoPct` | número | % | `(precoTeto / baseline.bruto − 1) × 100`. |
| `precoPiso` | número | R$/mês | `baseline.bruto × (1 − baseline.cargaTransportador) ÷ (1 − cenario.cargaTransportador)`. |
| `gap` | número | R$/mês | `precoPiso − precoTeto`; positivo = conflito. |
| `data` | data | ISO | Próximo marco relevante. |

Saída `recomendacoes[]`:

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `id` | string | — | `R1`, `R2`… |
| `acao` | enum | — | `PAGAR_ATE`, `RENEGOCIAR`, `PROVISIONAR_CAIXA`, `TROCAR_REGIME`, `MANTER`, `CONFERIR_DOCUMENTO`. |
| `valor` | número | R$ | Valor da ação. |
| `unidade` | enum | — | `MES`, `DIA`, `ANO`. |
| `data` | data | ISO | “até quando”. |
| `texto` | string | — | Frase pronta em pt-BR. |
| `impactoAnual` | número | R$ | `delta.custo × 12` ou `delta.caixa × 12`. |
| `condicao` | string | — | Ex.: “se o preço não mudar”. |

**(6) Regra de cálculo.**
- `precoTeto = B.custoLiq / (1 − S.creditoPct)`; se `S.creditoPct ≥ 100`, `null` e aviso.
- `diariaTeto = precoTeto / B.dias`.
- `precoPiso` conforme N2; no regular, `precoPiso = precoTeto`; no Simples, `precoPiso` usa o DAS.
- `gap = precoPiso − precoTeto`; se `gap > 0`, “não há faixa de acordo”.
- Ações:
  - `precoTeto < B.bruto`: `RENEGOCIAR` para `precoTeto` até a data do próximo marco; impacto anual = `ΔCusto × 12`.
  - `precoTeto > B.bruto`: `PAGAR_ATE` `precoTeto`; “você pode pagar até X sem aumentar seu custo”.
  - `ΔCusto ≈ 0` e `ΔCaixa > 0`: `PROVISIONAR_CAIXA` `ΔCaixa`; “o custo não muda, o caixa sai”.
  - `gap > 0`: `TROCAR_REGIME` ou `RENEGOCIAR`; “o piso do transportador é X, seu teto é Y; gap Z”.
  - `split` ativo: `CONFERIR_DOCUMENTO`; “exija o comprovante do split de R$ S”.
  - Sem ação: `MANTER`; “o contrato está neutro; reavalie no próximo marco”.
- Norma: LC 214/2025, arts. 47 e 348; EC 141/2026 para as datas de jornada; RFB para a data do split (N6).

**(7) Casos de borda e mensagens.**
- `precoTeto` negativo: “O crédito do cenário é maior que o custo; o preço-teto não é aplicável. Verifique a proporção tributada.”
- `S.creditoPct = 0`: “Sem crédito no cenário, o preço-teto é o custo líquido de hoje.”
- `B.custoLiq = 0`: “Baseline sem custo; não há ponto de equilíbrio.”
- `gap > 0`: “O transportador precisa de R$ {piso} para manter a receita; você pode pagar até R$ {teto}. Gap de R$ {gap}; renegocie escopo, regime ou prazo.”
- `data` vazia: usar o próximo marco (`2027-01-01`, `2028-01-01`, `2029-01-01`, `2033-01-01`).
- `split` em 2026: “Não há split em 2026; o destaque de 1% é compensado.”

**(8) Critério de aceite.**
- 2026 baseline, 2027 `TRAVADO`: `precoTeto = 65.909,76`; `diariaTeto = 3.468,93`; `variacaoPct = −0,89%`; recomendação contém “renegocie para até R$ 65.909,76” e “31/12/2026”.
- 2033 `TRAVADO`: `precoTeto = 76.292,81`; `diariaTeto = 4.015,41`; `variacaoPct = +14,73%`; recomendação contém “pague até R$ 76.292,81” e “2033-01-01”.
- Simples/DAS 2033 com `dasTotal=12`, `insumos=60`: `precoPiso > precoTeto`, `gap > 0`; recomendação contém “não há faixa de acordo” e o gap.
- `ΔCusto = 0` e `ΔCaixa > 0`: recomendação `PROVISIONAR_CAIXA` com o valor do caixa.
- Nenhuma recomendação sem `data` e `impactoAnual` (exceto `MANTER`).

**(9) Risco se não fizer.** O usuário entende o número, mas não age; o produto não cumpre “o que fazer, quanto pagar”.

## N5 — Correção das retenções do CT-e e caixa único

**(1) ID:** N5.

**(2) O que muda.** O CT-e passa a calcular as retenções com as bases corretas: IRRF de TDE 1,2%; IRRF de TAC sobre 10% com tabela progressiva; INSS de TAC 11% sobre 20%; SEST/SENAT 2,5% sobre 20%. O resultado passa a ter **um único** `liquidoTransportador` e um `desembolsoPagadora` que fecha com as retenções e o vale-pedágio.

**(3) Por que é essencial.** O norte é “quanto pagar”. Se a retenção está errada, o valor pago está errado. No exemplo de R$ 5.955,00, o app retém R$ 893,26 de um TAC; o correto é R$ 160,79.

**(4) Onde implementar.**
- `src/main/java/br/gov/serpro/rtc/domain/service/frete/CtePagamentoService.java:58-60` (constantes), `229-246` (bloco de retenções), `500-524` (split/comparativo), `648-651` (premissas).
- `src/main/java/br/gov/serpro/rtc/api/model/frete/CtePagamentoInput.java`: `tipoTransportador`, `reterIrrf`, `reterInss`, `reterSestSenat`, `irrfBaseAcumulada` (opcional).
- `src/main/java/br/gov/serpro/rtc/api/model/frete/CtePagamentoOutput.java`: `retencoes`, `totalRetencoes`, `liquidoTransportador`, `desembolsoPagadora`, `caixaTransportador`, `caixaFisco`.
- `src/main/java/br/gov/serpro/rtc/api/model/frete/RetencaoCte.java`: `baseCalculo`, `baseLegal`, `aliquota`, `valor`, `dispensa`.
- `src/main/java/br/gov/serpro/rtc/domain/model/enumeration/TipoTransportador.java`: `TDE`, `TAC`, `SIMPLES`, `MEI` (e, se confirmado, `COOPERATIVA`).
- Novo `src/main/java/br/gov/serpro/rtc/domain/service/frete/IrrfRetencaoService.java`: tabela progressiva mensal versionada por ano.

**(5) Contrato de dados.**

Entrada `CtePagamentoInput` (novos/campos ajustados):

Derivação default do tipo de transportador:

| `perfil` | `tipoTransportador` default | Observação |
|---|---|---|
| `REGIME_REGULAR` | `TDE` | Empresa; IRRF 1,2%; sem INSS/SEST. |
| `SIMPLES_HIBRIDO` | `TDE` | Empresa; IRRF 1,2%; sem INSS/SEST. |
| `SIMPLES_DAS` | `SIMPLES` | PJ; IRRF 1,2%; sem INSS/SEST. |
| `AUTONOMO_MEI` | `TAC` | Aviso: MEI é PJ; se o contratado for MEI, escolha `MEI`. |

| Campo | Tipo | Unidade | Default | Obrigatório | Observação |
|---|---|---|---|---|---|
| `tipoTransportador` | enum | — | `TDE` | sim | `TDE`, `TAC`, `SIMPLES`, `MEI`. |
| `reterIrrf` | booleano | — | conforme tipo | não | `TDE`/`SIMPLES`/`MEI`: true; `TAC`: true. |
| `reterInss` | booleano | — | conforme tipo | não | Só `TAC`: true. |
| `reterSestSenat` | booleano | — | conforme tipo | não | Só `TAC`: true. |
| `irrfBaseAcumulada` | número | R$ | 0 | não | Soma de outros pagamentos ao mesmo TAC no mês; para a tabela progressiva. |
| `splitPayment` | booleano | — | false | não | Ver N6. |

Saída `RetencaoCte`:

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `codigo` | string | — | `IRRF`, `INSS`, `SEST_SENAT`. |
| `nome` | string | — | “IRRF sobre o frete”, etc. |
| `baseCalculo` | número | R$ | **Base correta**: bruto (TDE), 10% (TAC IRRF), 20% (TAC INSS/SEST). |
| `baseLegal` | string | — | Ex.: “10% do frete (Decreto 9.580/2018, art. 686, I)”. |
| `aliquota` | número | % | 1,2; 11; 2,5; ou a alíquota efetiva da tabela. |
| `valor` | número | R$ | `baseCalculo × aliquota/100` ou tabela. |
| `dispensa` | booleano | — | IRRF < R$ 10,00. |

Saída `CtePagamentoOutput` (novos/campos ajustados):

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `totalRetencoes` | número | R$ | Soma das retenções. |
| `liquidoTransportador` | número | R$ | `base − totalRetencoes − split.valorSegregado`. **Único** no topo e no comparativo. |
| `desembolsoPagadora` | número | R$ | `base + valePedagio`. |
| `caixaTransportador` | número | R$ | `liquidoTransportador + valePedagio`. |
| `caixaFisco` | número | R$ | `totalRetencoes + split.valorSegregado`. |
| `split` | objeto | — | Ver N6. |

**(6) Regra de cálculo e norma.**

| Retenção | Tipo | Base | Alíquota | Fórmula | Norma |
|---|---|---|---:|---|---|
| IRRF | TDE, SIMPLES, MEI (PJ) | `bruto` | 1,2% | `irrf = bruto × 0,012` | IN RFB 1.234/2012, Anexo I, código 6147 |
| IRRF | TAC (PF) | `bruto × 10%` | tabela progressiva | `irrf = tabela(bruto × 0,10 + irrfBaseAcumulada)` | Decreto 9.580/2018, art. 686, I |
| INSS | TAC (PF) | `bruto × 20%` | 11% | `inss = bruto × 0,20 × 0,11` | Lei 8.212/1991, art. 28, § 11 |
| SEST/SENAT | TAC (PF) | `bruto × 20%` | 2,5% | `sest = bruto × 0,20 × 0,025` | Lei 8.706/1993, art. 7º, II |
| IRRF | TAC, se `irrfBaseAcumulada` > 0 | `bruto × 10% + acumulada` | tabela | `irrf = tabela(base)`; o valor do CT-e é a diferença | Decreto 9.580/2018, art. 686, I |

- `totalRetencoes = irrf + inss + sestSenat`.
- `liquidoTransportador = bruto − totalRetencoes − split.valorSegregado`.
- `desembolsoPagadora = bruto + valePedagio`.
- `caixaTransportador = liquidoTransportador + valePedagio`.
- `caixaFisco = totalRetencoes + split.valorSegregado`.
- Identidade: `caixaTransportador + caixaFisco = desembolsoPagadora`.
- No CT-e, `liquidoTransportador` é **antes do DAS**; o DAS do Simples/MEI é calculado no perfil/N1. Não incluir DAS no `caixaFisco` do CT-e para não duplicar; o `caixaFisco` do CT-e é só retenções + split.
- Se `valor < R$ 10,00` para IRRF: `dispensa = true`, `valor = 0`.
- Se `split` inativo: `valorSegregado = 0`.

**(7) Casos de borda e mensagens.**
- TDE com IRRF < R$ 10,00: “Retenção de IRRF dispensada: R$ {valor} é inferior a R$ 10,00.”
- TAC com base de IRRF abaixo da primeira faixa: “Base de IRRF de R$ {base} (10% do frete); imposto zero pela tabela progressiva.”
- TAC com `irrfBaseAcumulada`: “IRRF calculado sobre a soma dos pagamentos do mês (R$ {base}); o CT-e retém a diferença.”
- `tipoTransportador = MEI` ou `SIMPLES`: “PJ: IRRF 1,2%; INSS e SEST/SENAT não são retidos. Se o contratado for PF, troque para TAC.”
- `tipoTransportador = COOPERATIVA` (se habilitado): “Retenção de cooperativa não modelada; confirme a regra com o contador.”
- Pagador público: “A tabela 6147 tem total de 5,85% (IR 1,2% + CSLL 1,0% + COFINS 3,0% + PIS 0,65%). Este fluxo é para pagadora privada, que retém o IRRF; para órgão público, habilite a tabela completa.”
- Split ativo e retenção: “O split não é retenção; ele sai do bruto e vai ao Fisco, junto com as retenções.”
- `liquidoTransportador < 0`: “As retenções e o split superam o valor da prestação; confira a base e o tipo de transportador.”

**(8) Critério de aceite.**
- CT-e 5.955,00, TDE, sem vale: `irrf = 71,46`; `totalRetencoes = 71,46`; `liquidoTransportador = 5.883,54`; `desembolsoPagadora = 5.955,00`; `caixaFisco = 71,46`.
- CT-e 5.955,00, TDE, vale 320: `liquidoTransportador = 5.883,54`; `caixaTransportador = 6.203,54`; `caixaFisco = 71,46`; `desembolsoPagadora = 6.275,00`; soma = 6.275,00.
- CT-e 5.955,00, TAC, sem vale: `irrf = 0`; `inss = 131,01`; `sestSenat = 29,78`; `totalRetencoes = 160,79`; `liquidoTransportador = 5.794,21`; `desembolsoPagadora = 5.955,00`.
- CT-e 5.955,00, TAC, vale 320: `caixaTransportador = 6.114,21`; `caixaFisco = 160,79`; soma = 6.275,00.
- Nenhum campo `liquidoTransportador` divergente entre topo e comparativo (tolerância R$ 0,00).
- `totalRetencoes` do TAC não pode ser R$ 893,26; deve ser R$ 160,79.

**(9) Risco se não fizer.** O produto paga a menos o transportador e recolhe a mais INSS/SEST; risco de glosa, passivo e perda de credibilidade com o público tributário.

## N6 — Split payment como parâmetro de caixa

**(1) ID:** N6.

**(2) O que muda.** O split deixa de ser “a partir de 2027” e vira um **parâmetro**: `AUTO` (2026 inativo; 2027 inativo/facultativo; 2028 ativo para B2B), `ATIVO` ou `INATIVO`. Ele afeta o **caixa de quem recebe**, não o custo econômico nem o total pago.

**(3) Por que é essencial.** O norte precisa mostrar “crédito que volta versus caixa que sai”. O split é a principal mudança de caixa; tratar 2027 como fato distorce o primeiro ano.

**(4) Onde implementar.**
- `CtePagamentoService.java:500-524` (bloco `splitPayment` do comparativo) e `648-651` (premissa).
- `CtePagamentoInput.java`: `splitPayment` (booleano) e `dataPagamento` (já existe).
- `CtePagamentoOutput.java`: `split` objeto.
- `AnoComparativoCte.java`: `splitPayment`, `valorSplitPayment`, `liquidoTransportador`.
- `app/norte.js`: `split` no cenário e na série; `app/domain.js` não calcula split (é caixa, não tributo).

**(5) Contrato de dados.**

Entrada:

| Campo | Tipo | Unidade | Default | Obrigatório | Observação |
|---|---|---|---|---|---|
| `splitPayment` | `AUTO` \| `ATIVO` \| `INATIVO` | — | `AUTO` | não | `AUTO`: 2026 off; 2027 off; 2028+ on para B2B. |
| `splitDataInicio` | data | ISO | `null` | não | Sobrescreve o `AUTO`. |
| `splitAbrangencia` | `B2B` \| `TODOS` | — | `B2B` | não | `B2B` é o default conservador. |

Saída `split`:

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| `ativo` | booleano | — | Se o split incide no ano/operação. |
| `dataInicio` | data | ISO | Data efetiva usada. |
| `valorSegregado` | número | R$ | CBS/IBS do ano, se ativo; 0 se inativo. |
| `efeitoCusto` | número | R$ | Sempre 0; o tributo já está no bruto. |
| `efeitoCaixaPagadora` | número | R$ | Sempre 0 no total; o dinheiro muda de destinatário. |
| `efeitoCaixaTransportador` | número | R$ | `−valorSegregado`. |
| `efeitoCaixaFisco` | número | R$ | `+valorSegregado`. |
| `comprovante` | string | — | “Exigir comprovante do PSP” (texto). |

**(6) Regra de cálculo e norma.**
- `AUTO`: `ativo = (ano >= 2028 && (splitAbrangencia === 'TODOS' || tipoOperacao === 'B2B'))`; 2027 = false; 2026 = false. Se `splitDataInicio` for informado, `ativo = dataPagamento >= splitDataInicio`.
- `ATIVO`: `ativo = true` se `ano >= 2027` (ou `splitDataInicio`); 2026 = false.
- `INATIVO`: `ativo = false`.
- `valorSegregado = ativo ? (S.cbs + S.ibs) : 0`; o CBS/IBS do ano vem da projeção/motor.
- `S.liquidoTransportador = S.bruto − S.retencoes.total − valorSegregado`.
- `S.caixaFisco = S.retencoes.total + valorSegregado`.
- `S.desembolso` não muda; `S.custoLiq` não muda.
- Norma: LC 214/2025, arts. 31 a 35, especialmente art. 35, §§ 1º e 2º (implantação gradual por ato conjunto); RFB (ago/2026) para 2028 B2B; 2027 facultativo.

**(7) Casos de borda e mensagens.**
- 2026 com `splitPayment = ATIVO`: “Não há split em 2026; o destaque de 1% é compensado pelo transportador.”
- 2027 com `AUTO`: “Em 2027 o split é facultativo; o padrão é não segregar. Ligue `ATIVO` para simular a adesão.”
- 2027 com `ATIVO`: “Cenário de adesão facultativa ao split; o total pago não muda, mas o transportador recebe menos.”
- 2028 B2B com `AUTO`: “Split obrigatório entre empresas a partir de 2028 (RFB); o valor segregado é R$ {valor}.”
- B2C com `AUTO`: “Para B2C, a data do split não está fixada; o padrão é não segregar. Confirme a regulamentação.”
- `valorSegregado > bruto`: “O valor segregado supera o frete; confira as alíquotas e a base.”

**(8) Critério de aceite.**
- 2026, TDE, 5.955: `split.ativo = false`; `valorSegregado = 0`; `liquidoTransportador = 5.883,54`; `desembolso = 5.955,00` (sem vale).
- 2027, `AUTO`: `split.ativo = false`; `valorSegregado = 0`; `liquidoTransportador = 5.883,54`.
- 2027, `ATIVO`, 5.955: `valorSegregado = 506,18` (8,5%); `liquidoTransportador = 5.377,36`; `caixaFisco = 577,64` (71,46 + 506,18); `desembolso = 5.955,00`; identidade.
- 2028, `AUTO`, B2B, 5.955: `split.ativo = true`; `valorSegregado = 506,18`; `liquidoTransportador = 5.377,36`; `desembolso = 5.955,00`.
- 2028, `AUTO`, B2C: `split.ativo = false` (até confirmação); `valorSegregado = 0`.
- `desembolso` é idêntico com split on/off (tolerância R$ 0,00); `liquidoTransportador` cai exatamente `valorSegregado`.

**(9) Risco se não fizer.** O produto projeta caixa errado em 2027 e não prepara o usuário para 2028; o contrato pode prever repasse ou provisão no ano errado.

## N7 — Pagadora no Simples/MEI e proporção de operações tributadas

**(1) ID:** N7.

**(2) O que muda.** O regime da pagadora passa a incluir `SIMPLES` e `MEI`, e o crédito passa a ser limitado pela **proporção de operações tributadas**. O produto deixa de assumir 100% de crédito para qualquer B2B.

**(3) Por que é essencial.** Muitas pagadoras são Simples/MEI; elas não creditam ICMS/PIS/COFINS como uma empresa do Lucro Real. Sem isso, o custo líquido é subestimado e a recomendação “pague até X” é errada.

**(4) Onde implementar.**
- `app/domain.js:253-270` (`REGIMES_PAGADORA`): adicionar `SIMPLES` e `MEI`, com `creditaIcms`, `creditaPisCofins`, `creditaCbsIbs`.
- `app/domain.js:301-385` (`creditosDoPagador`): aplicar os booleanos e a proporção; devolver `creditoPotencial`, `creditoAproveitavel`, `creditoNaoAproveitado`.
- `app/server.js:166-172` (`normalizarEntrada`) e `app/perfis.js:437-455` (`creditoDoAno`): aceitar `proporcaoTributada`.
- `app/public/index.html:264-270` (select de regime) e `app/public/app.js:244` (preencher select): novas opções e campo de proporção.

**(5) Contrato de dados.**

`REGIMES_PAGADORA` (novos campos):

| Regime | `creditaIcms` | `creditaPisCofins` | `creditaCbsIbs` | Observação |
|---|---:|---:|---:|---|
| `NAO_CUMULATIVO` (Lucro Real) | true | true | true | Crédito integral, sujeito à proporção. |
| `CUMULATIVO` (Lucro Presumido) | true | false | true | PIS/COFINS cumulativo não credita. |
| `SIMPLES` | false | false | false (default) | Pagadora no DAS; sem crédito de ICMS/PIS/COFINS; CBS/IBS só se apurar fora do DAS. |
| `MEI` | false | false | false | Sem crédito. |

Entrada:

| Campo | Tipo | Unidade | Default | Obrigatório | Observação |
|---|---|---|---|---|---|
| `regimePagadora` | enum | — | `NAO_CUMULATIVO` | sim | Inclui `SIMPLES` e `MEI`. |
| `proporcaoTributada` | número | % | 100 | não | 0–100; aplica-se a ICMS/PIS/COFINS/CBS/IBS. |
| `creditaCbsIbsSimples` | booleano | — | false | não | Só para `SIMPLES`; se true, credita o destaque de CBS/IBS. |

**(6) Regra de cálculo e norma.**
- `creditoPotencial = icms×creditaIcms + pisCofins×creditaPisCofins + cbsIbs×creditaCbsIbs`.
- `creditoAproveitavel = Σ_t min(creditoPotencial_t × proporcaoTributada/100, destaque_t)`.
- `creditoNaoAproveitado = creditoPotencial − creditoAproveitavel`.
- B2C: `creditoAproveitavel = 0`.
- `SIMPLES`/`MEI`: `creditoAproveitavel = 0`, salvo `creditaCbsIbsSimples = true` no Simples; ainda assim, limitado ao destaque.
- Norma: LC 214/2025, art. 47 (crédito integral do adquirente no regime regular) e art. 348 (2026); LC 123/2006 (Simples/MEI); princípio da não cumulatividade (CF, art. 155, § 2º, I; art. 195, § 12).

**(7) Casos de borda e mensagens.**
- `SIMPLES` com `creditaCbsIbsSimples = false`: “Pagadora no Simples não credita ICMS/PIS/COFINS; o crédito de CBS/IBS só existe se ela apurar fora do DAS. O resultado é conservador.”
- `MEI`: “Pagadora MEI não credita ICMS/PIS/COFINS nem CBS/IBS; o custo é o preço cheio.”
- `proporcaoTributada < 100`: “Você informou {p}% de operações tributadas; o crédito foi reduzido na mesma proporção. Confirme com o contador.”
- `proporcaoTributada = 0`: “Sem operações tributadas, não há crédito; o custo é o preço cheio.”
- `creditoPotencial_t > destaque_t`: “O crédito potencial de {tributo} excede o destaque do ano; foi limitado a R$ {destaque}.”
- `creditaCbsIbsSimples = true` em 2026: “Em 2026 não há crédito de CBS/IBS para optante do Simples (art. 348, III, 'c').”

**(8) Critério de aceite.**
- 2026, 66.500, SP→BA, B2B:
  - Lucro Real: `creditoAproveitavel = 10.806,25` (16,25%).
  - Lucro Presumido: `creditoAproveitavel = 4.655,00` (7,00%).
  - Simples: `creditoAproveitavel = 0`; `custoLiq = 66.500,00`.
  - MEI: `0`; `custoLiq = 66.500,00`.
  - B2C: `0`.
- Lucro Real com `proporcaoTributada = 50`: `creditoAproveitavel = 5.403,13` (8,125%); `custoLiq = 61.096,87`.
- Lucro Presumido com 50%: `creditoAproveitavel = 2.327,50` (3,5%).
- 2027, Lucro Real: `15,5%`; Presumido: `15,5%` (ICMS 7% + CBS/IBS 8,5%) — AUD-008; Simples: `0` (ou o destaque se `creditaCbsIbsSimples=true`).
- Nenhum cenário B2C com crédito > 0.

**(9) Risco se não fizer.** O produto recomenda um preço-teto alto demais para pagadoras Simples/MEI e para operações mistas; o usuário paga mais do que deveria e não recupera o crédito.

## N8 — Interface do norte

**(1) ID:** N8.

**(2) O que muda.** A página inicial deixa de ser “Custo líquido do mês” e passa a ser “**Diferença vs. hoje**”. O hero mostra o delta com sinal, a série anual de deltas e a recomendação. O custo absoluto, o crédito e o caixa ficam em cartões secundários. A página “Horizonte” passa a mostrar a série de `ΔCusto`, `ΔCaixa` e `ΔCrédito` (não só o crédito efetivo).

**(3) Por que é essencial.** O norte é a diferença; se o hero continua absoluto, o usuário lê “custo” e não “diferença”.

**(4) Onde implementar.**
- `app/public/index.html:100-133` (hero da Calculadora): renomear para “Diferença vs. hoje”; novos IDs `#deltaCusto`, `#deltaCaixa`, `#deltaCredito`, `#recomendacao`.
- `app/public/index.html:329-400` (Horizonte): novo gráfico de série; manter o crédito efetivo como leitura secundária.
- `app/public/app.js:622-705` (`renderizarCalculadora`): trocar o hero para delta; preencher os cartões.
- `app/public/app.js:711-800` (`renderizarHorizonte`): trocar o eixo de “crédito efetivo” por “delta”; manter o crédito como detalhe.
- `app/public/styles.css`: barras positivas/negativas, cores de alerta; sem novo framework.

**(5) Contrato de dados (UI).**

| Elemento | Conteúdo | Fonte |
|---|---|---|
| `#heroLabel` | “Diferença vs. hoje · {mês} de {ano}” | API `serie[].delta` |
| `#heroValue` | `+R$ 498,75` ou `−R$ 7.148,75` | `delta.custo` |
| `#heroMeta` | “Hoje: R$ 55.693,75 · Cenário: R$ 56.192,50 · {dias} dias” | baseline/serie |
| `#deltaCusto` | “Custo: +R$ 498,75/mês” | `delta.custo` |
| `#deltaCaixa` | “Caixa: R$ 0,00” | `delta.caixa` |
| `#deltaCredito` | “Crédito: −R$ 498,75” | `delta.credito` |
| `#recomendacao` | “Renegocie para até R$ 65.909,76 até 31/12/2026” | `recomendacoes[]` |
| `#serieChart` | 8 pontos (2026–2033) com `ΔCusto` | `anos[]` |
| `#serieTable` | Ano, delta custo, delta caixa, delta crédito, preço-teto | `anos[]` |
| `#calendarioAviso` | “Comparação normalizada: 19 dias/mês; calendário real: 20” | `normalizacao` |

**(6) Regra de apresentação.**
- O hero sempre mostra o delta **com sinal** e a unidade (mês ou ano).
- O delta positivo é “custa mais” (cor de alerta); negativo é “custa menos” (cor de ganho).
- O absoluto nunca aparece sozinho: ao lado do delta, mostrar “hoje” e “cenário”.
- A recomendação aparece abaixo do hero, com valor e data; se não houver ação, “Manter e reavaliar em {data}”.
- O crédito e o caixa têm cartões próprios; não somar crédito com caixa.
- O split tem um cartão “Caixa do transportador / Fisco” quando ativo.
- O rodapé inclui “Não substitui a apuração fiscal”.

**(7) Casos de borda e mensagens.**
- Delta zero: “Sem diferença contra hoje neste ano.”
- Delta positivo: “Você paga R$ {valor} a mais por mês; veja a recomendação.”
- Delta negativo: “Você paga R$ {valor} a menos por mês; veja se o ganho é seu ou do transportador.”
- Sem recomendação: “Mantenha o contrato e reavalie em {data}.”
- Erro da API: “Não foi possível calcular a diferença; o motor oficial não respondeu.”
- Mobile: manter 4 abas; “Calculadora” vira “Norte” (não criar 5ª aba).

**(8) Critério de aceite.**
- `#heroLabel` contém “Diferença vs. hoje”.
- `#heroValue` começa com `+` ou `−` e o valor bate com `delta.custo` (tolerância R$ 0,02).
- `#deltaCaixa` e `#deltaCredito` batem com a API.
- `#recomendacao` contém “até” e uma data.
- `#serieChart` tem 8 pontos; o ano selecionado está destacado.
- Nenhuma tela mostra “custo real”, “crédito garantido” ou “split a partir de 2027”.
- O rodapé contém “não substitui a apuração fiscal”.

**(9) Risco se não fizer.** O produto continua com a leitura antiga; o norte não chega ao usuário.

## N9 — Proveniência e rótulos de certeza

**(1) ID:** N9.

**(2) O que muda.** Cada bloco da resposta passa a ter `certeza` (`LEI`, `REFERENCIA`, `PREMISSA`) e `fonte` (`titulo`, `url`, `acesso`). A UI mostra um selo ao lado do número. O usuário sabe o que é norma, o que é referência e o que é premissa.

**(3) Por que é essencial.** O produto tem público tributário; misturar alíquota de referência com alíquota definitiva e diária de mercado com piso ANTT destrói a confiança.

**(4) Onde implementar.**
- `app/norte.js`: cada linha de `serie[]` e cada bloco de `baseline`/`breakEven` recebe `certeza` e `fonte`.
- `app/domain.js:154-164` (`TABELA_TRANSICAO`): adicionar `natureza` por ano (`LEI` em 2026; `REFERENCIA` em 2027–2033).
- `app/public/app.js`: renderizar o selo; `app/public/styles.css`: classes `.selo-lei`, `.selo-referencia`, `.selo-premissa`.
- `docs/especialista-custos-transportes/01-fontes.md`: já tem as fontes 1–29; o código deve referenciar os IDs.

**(5) Contrato de dados.**

| Campo | Tipo | Valores | Observação |
|---|---|---|---|
| `certeza` | enum | `LEI`, `REFERENCIA`, `PREMISSA` | Por bloco/linha. |
| `fonte` | objeto | `{titulo, url, acesso}` | URL completa e data. |
| `naturezaNumero` | enum | `OFICIAL`, `DERIVADO`, `ESTIMATIVA` | Para diária/faixas. |
| `nota` | string | — | Ex.: “alíquota de referência; o Senado fixa a definitiva”. |

**(6) Regra de classificação.**
- `LEI`: ICMS interestadual, PIS/COFINS até 2026, 2026 teste, 2027 CBS, cronograma ICMS/ISS, EC 141, retenções.
- `REFERENCIA`: CBS/IBS de 2027–2033; “referência, não definitiva”.
- `PREMISSA`: diária, dias, rota, regime, proporção, split, faixa de mercado, fator regional, custo fixo.
- `DERIVADO`: faixas de diária (piso ANTT + escala), diária-teto, preço-teto.
- Nenhum número de saída sem `certeza` e `fonte` (ou `derivado` com a fórmula).

**(7) Casos de borda e mensagens.**
- 2027: “Alíquota de referência; o Senado fixa a alíquota definitiva. O delta pode mudar.”
- Diária: “Faixa derivada do piso ANTT; não é cotação de mercado.”
- Split: “Data/premissa; 2027 facultativo, 2028 B2B conforme RFB.”
- Crédito: “Premissa de proporção; confirme com o contador.”
- `fonte` ausente: “Número sem fonte; não publicar.”

**(8) Critério de aceite.**
- Toda linha de `serie[]` tem `certeza` e `fonte.titulo`, `fonte.url`, `fonte.acesso`.
- 2026 = `LEI`; 2027/2029/2033 = `REFERENCIA`; diária/dias = `PREMISSA`.
- A UI mostra o selo em pelo menos 3 blocos (custo, crédito, retenções).
- Nenhum número de 2027–2033 é rotulado como “definitivo”.

**(9) Risco se não fizer.** O usuário trata referência como lei e premissa como fato; o produto perde autoridade.

## N10 — Testes com asserção e CI

**(1) ID:** N10.

**(2) O que muda.** Cada número crítico ganha um teste que falha se mudar. O script de contrato deixa de só imprimir e passa a ter `assert`. O Node e o Java rodam em CI.

**(3) Por que é essencial.** Os erros da rodada 07 (IRRF 1,5%, INSS/SEST sobre o frete cheio, split 2027) passaram porque nenhum teste tinha asserção. Sem isso, o norte não é confiável.

**(4) Onde implementar.**
- Novo `app/norte.test.js` (`node:test`): baseline, deltas, série, recomendação, split, B2C, Simples.
- Novo `app/domain.test.js`: `creditosDoPagador`, regimes, proporção, cap.
- Novo `app/perfis.test.js`: calendário, dias, diária-teto, arredondamento.
- `app/package.json`: `"test": "node --test"`; `"test:watch": "node --test --watch"`.
- `scripts/teste-api-frete.mjs`: importar `node:assert/strict`; cada bloco vira `assert.equal`/`assert.ok`; `process.exitCode = 1` em falha.
- `src/test/java/.../frete/CtePagamentoServiceTest.java`: TDE/TAC, bases, split, identidade.
- `.github/workflows/app.yml`: `node --test`; `publish-jacoco-report.yml` já roda Java.

**(5) Contrato de dados (testes).**

| Teste | Entrada | Saída esperada | Tolerância |
|---|---|---|---|
| Baseline 2026 | 3.500/dia, 19 dias, SP→BA, regular, TDE, Lucro Real, B2B | `bruto 66.500,00`, `credito 10.806,25`, `custo 55.693,75`, `irrf 798,00` | R$ 0,02 |
| Delta 2027 travado | mesmo baseline, 2027 | `ΔCusto +498,75`, `ΔCaixa 0`, `ΔCrédito −498,75` | R$ 0,02 |
| Delta 2033 travado | mesmo baseline, 2033 | `ΔCusto −7.148,75`, `ΔCaixa 0`, `ΔCrédito +7.148,75` | R$ 0,02 |
| Repasse 2027 | 2027, `REPASSE` | `bruto 65.909,76`, `ΔCusto 0`, `ΔCaixa −590,24` | R$ 0,02 |
| Repasse 2033 | 2033, `REPASSE` | `bruto 76.292,81`, `ΔCusto 0`, `ΔCaixa +9.792,81` | R$ 0,02 |
| Série 2026 | 12 meses, 19 dias | soma = `798.000,00`; calendário = `885.500,00` | R$ 0,02 |
| Série 2027 | 12 meses, 19 dias | soma = `798.000,00`; calendário = `892.500,00` | R$ 0,02 |
| B2C | 2026, B2C | crédito 0; custo = bruto | R$ 0,00 |
| Simples pagadora | 2026, `SIMPLES` | crédito 0; custo = bruto | R$ 0,00 |
| Proporção 50% | Lucro Real, 2026, 50% | crédito `5.403,13`; custo `61.096,87` | R$ 0,02 |
| TDE CT-e | 5.955, TDE | IRRF `71,46`; líquido `5.883,54`; desembolso `5.955,00` | R$ 0,01 |
| TAC CT-e | 5.955, TAC | IRRF `0`; INSS `131,01`; SEST `29,78`; líquido `5.794,21` | R$ 0,01 |
| Split 2027 ativo | 5.955, TDE, split | `506,18`; líquido `5.377,36`; desembolso `5.955,00` | R$ 0,01 |
| Identidade | qualquer linha | `ΔCusto = ΔCaixa − ΔCrédito` | R$ 0,02 |
| Identidade CT-e | qualquer CT-e | `caixaTransportador + caixaFisco = desembolso` | R$ 0,01 |

**(6) Regra de teste.**
- Testes unitários puros, sem motor, para as contas; testes de integração com motor para o destaque de CBS/IBS.
- Cada teste tem um `nome` que descreve a regra e a norma.
- O teste do CT-e usa o exemplo de 5.955,00 do `docs/frete.md` para comparar com a documentação.
- O script de contrato deve falhar com `process.exitCode = 1`; não basta imprimir.
- Tolerância padrão R$ 0,02 para arredondamento mensal; R$ 0,01 para CT-e.

**(7) Casos de borda e mensagens.**
- Teste sem asserção: “Teste sem asserção não protege nada; adicione `assert`.”
- Teste que passa com número errado: “O valor esperado deve vir da norma/planilha, não do output atual.”
- Teste dependente de motor offline: “Marque como integração e pule se o motor não estiver no ar; o unitário deve rodar offline.”
- Teste de data: “Use UTC; 1º de março de 2026 é domingo em qualquer fuso.”

**(8) Critério de aceite.**
- `node --test app/*.test.js` passa com pelo menos 15 testes e 0 falhas.
- `mvnw.cmd test` passa; `CtePagamentoServiceTest` tem pelo menos 4 testes.
- `node scripts/teste-api-frete.mjs` sai com código 0 no cenário correto e 1 se um valor esperado for alterado.
- CI `app.yml` roda em push/PR; o job falha se um teste falhar.
- Nenhum teste apenas imprime; todos têm `assert`.

**(9) Risco se não fizer.** O produto repete os erros da rodada 07 e o auditor não tem como travar os números.

## N11 — Persistência do cenário e textos de promessa

**(1) ID:** N11.

**(2) O que muda.** O “cenário salvo” passa a guardar **ano, regime da pagadora, tipo de transportador, proporção tributada e política de preço**, além da diária/rota/regime. Os textos que prometem mais do que o cálculo são corrigidos.

**(3) Por que é essencial.** O usuário salva um cenário de 2027 com Lucro Presumido e, ao reabrir, vê 2026 com Lucro Real; a recomendação muda. Isso destrói a confiança no norte.

**(4) Onde implementar.**
- `app/perfis.js:244-372` (`normalizarPerfil`): novos campos.
- `app/perfis-store.js`: persistir e versionar; migrar perfis antigos com defaults.
- `app/server.js:1664-1697` (`contextoDoPerfil`): usar os campos salvos.
- `app/public/app.js:1168-1181` (`salvarCenario`) e `275-313` (`carregarPerfilSalvo`): enviar/carregar.
- `app/public/index.html` (rodapé e textos) e `app/README.md` (documentação) — este último só na implementação, não nesta rodada.

**(5) Contrato de dados.**

| Campo | Tipo | Unidade | Default | Obrigatório | Observação |
|---|---|---|---|---|---|
| `anoReferencia` | inteiro | ano | 2026 | não | 2025–2033. |
| `regimePagadora` | enum | — | `NAO_CUMULATIVO` | não | Inclui `SIMPLES`/`MEI` (N7). |
| `tipoTransportador` | enum | — | derivado | não | `TDE`, `TAC`, `SIMPLES`, `MEI`. |
| `proporcaoTributada` | número | % | 100 | não | 0–100. |
| `politicaPreco` | enum | — | `TRAVADO` | não | `TRAVADO`, `REPASSE`, `NEGOCIADO`. |
| `diariaNegociada` | número | R$/dia | `null` | não | Se `NEGOCIADO`. |
| `splitPayment` | enum | — | `AUTO` | não | `AUTO`, `ATIVO`, `INATIVO`. |

**(6) Regra de persistência.**
- Migrar perfis antigos: `anoReferencia = 2026`, `regimePagadora = NAO_CUMULATIVO`, `tipoTransportador` derivado do `perfil`, `proporcaoTributada = 100`, `politicaPreco = TRAVADO`, `splitPayment = AUTO`.
- `GET /api/perfis` devolve os novos campos no resumo; `GET /api/perfis/:id` devolve no detalhe.
- `PUT` parcial preserva os campos não enviados.
- O arquivo `app/data/perfis.json` sobe para `versao: 2`; leitura aceita `versao: 1`.
- Textos:
  - “Cenário salvo” -> “Perfil do transportador” ou “Cenário do contrato”; explicar que o ano/regime da pagadora também são salvos.
  - “Compare o custo real” -> “Compare o custo estimado depois do crédito”.
  - Rodapé: “CBS/IBS apurados pelo motor oficial; ICMS/PIS/COFINS, crédito, retenções e split conforme premissas. Não substitui a apuração fiscal.”
  - Remover “a partir de 2027” do split; usar “2027 facultativo; 2028 B2B, conforme RFB”.

**(7) Casos de borda e mensagens.**
- Perfil antigo sem `anoReferencia`: “Perfil migrado para 2026; ajuste o ano se necessário.”
- `PUT` com `anoReferencia` inválido: “Ano do perfil inválido. Use 2025 a 2033.”
- `regimePagadora` inválido: “Regime da pagadora inválido. Use NAO_CUMULATIVO, CUMULATIVO, SIMPLES ou MEI.”
- `proporcaoTributada` fora de 0–100: “Informe a proporção entre 0% e 100%.”
- `politicaPreco = NEGOCIADO` sem `diariaNegociada`: “Informe a diária negociada.”
- Texto “real” encontrado: “Troque ‘real’ por ‘estimado depois do crédito’.”

**(8) Critério de aceite.**
- Salvar perfil 2027, `CUMULATIVO`, `TAC`, `50%`, `REPASSE`; reabrir e ver os cinco campos iguais.
- `GET /api/perfis` mostra os campos no cartão; `GET /api/perfis/:id` no detalhe.
- Perfil antigo (`versao:1`) abre com defaults e sem erro.
- Nenhum texto da UI contém “custo real”, “crédito garantido” ou “split a partir de 2027”.
- Rodapé contém “não substitui a apuração fiscal”.

**(9) Risco se não fizer.** O usuário toma decisão com um cenário que não é o que salvou; o texto promete mais do que o cálculo entrega.

## 2.12 Ordem de implementação e dependências

| Ordem | ID | Entrega | Depende | Tempo estimado |
|---|---|---|---|---|
| 0 | N10 (esqueleto) | Testes vazios, `node --test`, `assert` no script | — | 0,5 dia |
| 1 | N1 | Baseline + normalização | — | 2 dias |
| 2 | N2 | Deltas + identidade | N1 | 2 dias |
| 3 | N3 | Série mensal/anual + calendário | N1, N2 | 1,5 dia |
| 4 | N4 | Recomendação + break-even | N2, N3 | 2 dias |
| 1 (paralelo) | N5 | Retenções + caixa único (Java) | — | 2 dias |
| 6 | N6 | Split como parâmetro | N2, N5 | 1,5 dia |
| 7 | N7 | Pagadora Simples/MEI + proporção | N2 | 1,5 dia |
| 8 | N8 | UI do norte | N4, N9 | 3 dias |
| 9 | N9 | Proveniência/selos | N1–N7 | 1 dia |
| 10 | N11 | Persistência + textos | N1, N8 | 1,5 dia |
| 11 | N10 (final) | Testes completos + CI | N1–N11 | 2 dias |

**Caminho crítico:** N1 → N2 → N3 → N4 → N8. **Paralelo:** N5 (Java) pode começar no dia 1; N6/N7 depois de N2. **Não inverter:** N8 antes de N4 produz uma tela bonita sem recommendation; N5 depois de N8 deixa o “valor pago” errado no centro do produto.

---

# 3. Entrega C — Roteiro de conferência para o `auditor-produto`

## 3.1 Checagens objetivas

| # | Checagem | Arquivo/rota | Entrada | Saída esperada | Tolerância |
|---|---|---|---|---|---|
| C1 | Baseline 2026 | `POST /api/norte` | 3.500/dia, 19 dias, SP→BA, regular, TDE, Lucro Real, B2B | bruto 66.500,00; crédito 10.806,25; custo 55.693,75; IRRF 798,00 | R$ 0,02 |
| C2 | Identidade do delta | `POST /api/norte` | 2027 travado | `ΔCusto +498,75`; `ΔCaixa 0`; `ΔCrédito −498,75`; identidade | R$ 0,02 |
| C3 | Normalização | `POST /api/norte` | 2027, 19 dias | `dias=19`; `diasCalendario=20`; delta usa 19 | 0 dia |
| C4 | Série 2026 | `POST /api/norte` | 12 meses, 19 dias | soma 798.000,00; calendário 885.500,00 | R$ 0,02 |
| C5 | Série 2027 | `POST /api/norte` | 12 meses, 19 dias | soma 798.000,00; calendário 892.500,00 | R$ 0,02 |
| C6 | Preço-teto 2027 | `POST /api/norte` | 2027 travado | 65.909,76/mês; 3.468,93/dia; −0,89% | R$ 0,02 |
| C7 | Preço-teto 2033 | `POST /api/norte` | 2033 travado | 76.292,81/mês; 4.015,41/dia; +14,73% | R$ 0,02 |
| C8 | Repasse 2027 | `POST /api/norte` | `REPASSE` | bruto 65.909,76; ΔCusto 0; ΔCaixa −590,24 | R$ 0,02 |
| C9 | Repasse 2033 | `POST /api/norte` | `REPASSE` | bruto 76.292,81; ΔCusto 0; ΔCaixa +9.792,81 | R$ 0,02 |
| C10 | B2C | `POST /api/norte` | 2026, B2C | crédito 0; custo = bruto | R$ 0,00 |
| C11 | Simples pagadora | `POST /api/norte` | 2026, `SIMPLES` | crédito 0; custo = bruto | R$ 0,00 |
| C12 | Proporção 50% | `POST /api/norte` | Lucro Real, 50% | crédito 5.403,13; custo 61.096,87 | R$ 0,02 |
| C13 | TDE CT-e | `POST /api/calculadora/frete/cte/pagamento` | 5.955, TDE | IRRF 71,46; líquido 5.883,54; desembolso 5.955,00 | R$ 0,01 |
| C14 | TAC CT-e | idem | 5.955, TAC | IRRF 0; INSS 131,01; SEST 29,78; líquido 5.794,21 | R$ 0,01 |
| C15 | Split 2027 ativo | idem | 5.955, TDE, split | 506,18; líquido 5.377,36; desembolso 5.955,00 | R$ 0,01 |
| C16 | Identidade CT-e | idem | qualquer | `caixaTransportador + caixaFisco = desembolso` | R$ 0,01 |
| C17 | Memória fecha | `GET /api/perfis/:id` / UI Memória | baseline | soma das linhas = total | R$ 0,02 |
| C18 | Teste com asserção | `scripts/teste-api-frete.mjs` | rodar | sai 0; se alterar valor esperado, sai 1 | — |
| C19 | CI Node | `.github/workflows/app.yml` | push | `node --test` verde | — |
| C20 | Cenário salvo | `POST/PUT/GET /api/perfis` | 2027/CUMULATIVO/TAC/50% | reabre igual | — |
| C21 | Texto proibido | UI e docs | busca | sem “custo real”, “crédito garantido”, “split a partir de 2027” | — |
| C22 | EC 141 | UI | `UTEIS_SABADO`, PJ, após 16/12/2026 | alerta/bloqueio | — |

## 3.2 Armadilhas que o auditor deve procurar

1. **Texto que promete mais do que o cálculo.** Buscar “real”, “garantido”, “oficial”, “definitivo”, “piso ANTT”, “split a partir de 2027”, “custo real”, “valor exato”. Cada ocorrência deve ser justificada ou trocada.
2. **Memória que não fecha.** Somar as linhas do recibo e comparar com o total; comparar `liquidoTransportador + totalRetencoes + valorSplit + valePedagio` com `desembolsoPagadora`. Tolerância R$ 0,01.
3. **Número mágico sem fonte.** `grep` por `1.5`, `11.00`, `2.50`, `18`, `0.55`, `8.4`, `27`, `2027`. Cada constante deve ter nome, fonte e teste. O `1.5` do IRRF deve ter desaparecido; o `11` e o `2.5` devem aparecer com base 20%.
4. **Divergência Node × Java.** Comparar 2026: Node 16,25% (efetiva) e Java 17,25% (destacada); TAC: Java 893,26 vs 160,79; split: Java 2027 vs 2028. O produto deve explicar as duas cargas e usar a mesma base no “valor pago”.
5. **Teste que só imprime.** `teste-api-frete.mjs` sem `assert`/`process.exitCode` não é teste; o auditor deve rodar com um valor errado e ver se falha.
6. **Delta contaminado por dias.** Se 2027 usa 20 dias e o baseline 19, o delta inclui calendário. Verificar `dias` vs `diasCalendario` e o aviso.
7. **Split mudando custo.** O `custoLiq` não pode mudar quando o split é ligado/desligado; só `liquidoTransportador` e `caixaFisco` mudam.
8. **Crédito tratado como caixa.** O hero não pode somar crédito com caixa; o crédito é recuperado na apuração, não no pagamento.
9. **Retenção sobre base cheia.** TDE 1,2%; TAC 10%/20%/20%. O campo `baseCalculo` deve mostrar a base, não o bruto.
10. **2026 como “lei” do crédito zero.** O art. 348 não diz literalmente “não gera crédito”; o produto deve rotular “premissa conservadora”.
11. **B2C com crédito.** Qualquer `creditoAproveitavel > 0` em B2C é falha.
12. **Simples pagadora com ICMS/PIS.** Qualquer crédito > 0 para `SIMPLES`/`MEI` (salvo CBS/IBS híbrido explicitamente habilitado) é falha.
13. **Crédito acima do destaque.** `creditoAproveitavel` não pode exceder o destaque de cada tributo.
14. **Arredondamento.** Cada mês no centavo; o total anual é a soma dos meses, não a alíquota sobre o anual.
15. **Ano fora da cobertura.** Node 2026–2033; Java 2026–2034; não aceitar 2035.

## 3.3 Comandos sugeridos

```powershell
# Node
node --test app/*.test.js
node scripts/teste-api-frete.mjs

# Java
.\mvnw.cmd test
.\mvnw.cmd -f simples-nacional\pom.xml test

# Runtime
node scripts/verificar-perfis.mjs
node scripts/verificar-horizonte.mjs
node scripts/verificar-app.mjs
```

O auditor deve comparar os números com a planilha de aceite (C1–C20) e registrar a diferença. Se um número divergir, o teste deve apontar o campo e a norma, não apenas “falhou”.

---

# 4. Entrega D — Gravação e fontes

## 4.1 Arquivo gravado

- `docs/especialista-custos-transportes/08-norte-diferenca-do-frete-e-plano-de-mudancas.md` (este arquivo).

## 4.2 O que não foi alterado

- `app/`, `scripts/`, `src/`, `docs/perfis.md`, `docs/frete.md`, `docs/produto.md`: não alterados nesta rodada.
- `01-fontes.md` e `06-validacao-cruzada.md`: **não atualizados** nesta rodada. As fontes novas (21–29) e as divergências de retenção/split já foram registradas na rodada 07; esta rodada reaplica esses números, não descobre fonte nova.
- `referencias-diaria.json`: não alterado; nenhuma faixa de diária mudou.

## 4.3 Fontes usadas (já registradas)

- **LC 214/2025, arts. 31 a 35, 47, 343, 346, 347, 348 e 349** — https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm — acesso 29/11/2026.
- **EC 132/2023 (ADCT, arts. 125 a 129)** — https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm — acesso 29/11/2026.
- **EC 141/2026** — https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc141.htm — acesso 29/11/2026.
- **Resolução do Senado nº 22/1989** — tabela de ICMS interestadual; fonte já citada em `docs/frete.md`.
- **IN RFB 1.234/2012, Anexo I** — IRRF 1,2% (código 6147) — http://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=38946 — acesso 29/11/2026.
- **Decreto 9.580/2018, art. 686, I** — IRRF de TAC sobre 10% — https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9580.htm — acesso 29/11/2026.
- **Lei 8.212/1991, art. 28, § 11** — base de 20% do TAC — https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm — acesso 29/11/2026.
- **Lei 8.706/1993, art. 7º, II** — SEST/SENAT sobre o salário de contribuição — https://www2.camara.leg.br/legin/fed/lei/1993/lei-8706-14-setembro-1993-374228-publicacaooriginal-1-pl.html — acesso 29/11/2026.
- **RFB (ago/2026)** — split 2028 B2B; 2027 facultativo/gradual — G1/Reuters: https://g1.globo.com/economia/noticia/2026/08/30/reforma-tributaria-receita-federal-diz-que-split-payment-obrigatorio-deve-comecar-so-em-2028-entenda.ghtml — acesso 29/11/2026.
- **Ministério da Fazenda/Receita** — Plataforma Pública do Split Payment — https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/junho/receita-federal-e-comite-gestor-do-ibs-publicam-documentacao-tecnica-da-plataforma-publica-do-split-payment — acesso 29/11/2026.

## 4.4 Três maiores incertezas

1. **Baseline real.** O produto pode calcular o baseline, mas o “o que pagamos hoje” verdadeiro depende da fatura/CT-e, do crédito efetivamente tomado e da proporção de operações tributadas. Se o usuário não informar, o baseline é uma premissa. **Mitigação:** modo `INFORMADO` e aviso claro.
2. **Data/alcance do split.** 2028 B2B é a sinalização da RFB; 2027 é facultativo/gradual; B2C não tem data fixa. **Mitigação:** `splitPayment` como parâmetro e cenário, nunca como fato.
3. **Alíquotas de 2027–2033.** São de referência; o Senado fixa a alíquota definitiva. **Mitigação:** selo `REFERENCIA` e `fonte` por linha; o delta pode mudar.

## 4.5 O que não deve ser prometido

- “O valor exato que você vai pagar.”
- “Retenção correta” enquanto N5 não estiver implementado e testado.
- “Split a partir de 2027” como fato.
- “ICMS-ST do frete” — a ST é da mercadoria.
- “Crédito garantido” — depende do regime, da proporção e da extinção do débito.
- “Apuração fiscal”, “guia”, “escrituração” ou “substitui o contador”.
- “Diária de mercado” ou “conformidade com o piso ANTT”.
- “Compare o custo real” — é custo estimado depois do crédito.
- “Atualizado automaticamente” — as alíquotas e faixas são versionadas.
