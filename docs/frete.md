# Simulador de frete — carga tributária da reforma ao longo do tempo

Módulo construído sobre a calculadora do regime regular para responder a uma pergunta
específica: **quanto de tributo incide sobre uma operação de transporte de cargas em cada ano da
transição da reforma tributária do consumo (LC 214/2025)**.

A interface fica em `http://localhost:8080/api/frete` e usa a própria calculadora oficial
para apurar CBS e IBS — não há tabela de alíquotas paralela para o IBS/CBS.

![Interface do simulador de frete](frete-interface.png)

---

## 1. Como executar

Pré-requisitos: **Java 25** e o banco SQLite gerado (passos do `README.md` principal).

```powershell
# 1) gerar o banco (só na primeira vez)
mkdir calculadora\db
.\mvnw.cmd flyway:migrate "-Dflyway.configFiles=flyway\flyway-pro.conf" --batch-mode

# 2) compilar e executar
.\mvnw.cmd clean package -DskipTests
java "-Dspring.profiles.active=offline" -jar target\api-regime-geral.jar
```

Atalhos:

| O quê | Endereço |
|---|---|
| Interface visual | `http://localhost:8080/api/frete` |
| Swagger (com o grupo Frete) | `http://localhost:8080/api/swagger-ui.html` |
| Parâmetros de referência | `GET http://localhost:8080/api/calculadora/frete/parametros` |
| Projeção | `POST http://localhost:8080/api/calculadora/frete/projecao` |

Scripts de apoio:

| Script | Para que serve |
|---|---|
| `scripts/servir.ps1 [-Screenshot]` | recompila, reinicia a aplicação e captura a tela |
| `scripts/teste-api-frete.mjs` | testes de contrato da API contra a aplicação em execução |
| `scripts/verificar-ui.mjs` | testa cliques, periodicidade, UF, memória de cálculo e erros de JS (CDP) |
| `scripts/capturar.mjs` | captura uma seção da página por seletor CSS |
| `scripts/verificar-app.mjs` | testa a interface Frete Líquido (carga, comparator, PGDAS 2027, troca de ano/perfil) via CDP |
| `scripts/capturar-app.mjs` | captura uma seção do Frete Líquido por seletor, com viewport configurável |

---

## 2. Premissa do valor do frete: dia útil, quinzena e mês

O valor informado pode ser **diário, quinzenal ou mensal**, e a projeção conta **apenas dias úteis
(segunda a sexta)**:

| Periodicidade | Dias úteis do período |
|---|---|
| Diário | 1 |
| Quinzenal | metade dos dias úteis do mês (arredondada para cima) |
| Mensal | todos os dias úteis do mês |

Regras aplicadas:

1. **Feriados não são considerados.** A premissa é a quantidade de dias úteis da semana, não a
   posição deles no calendário (vale tanto para seg–sex quanto para ter–sáb).
2. O valor informado é **do período** escolhido. A projeção calcula o **preço por dia útil**
   (valor ÷ dias úteis de 2025) e, para cada ano, reconstrói o valor do período com os dias úteis
   **daquele ano** — por isso o valor do período muda de um ano para o outro mesmo com o preço por
   dia útil constante.
3. O mês de referência (padrão: mês corrente) define quantos dias úteis entram na conta. Exemplo
   com novembro: 20 dias úteis em 2025, 21 em 2026, 22 em 2027.

Exemplo (mensal de R$ 10.000 em novembro, ICMS interestadual SP → BA):

| Ano | Dias úteis | Valor do período | Carga efetiva | % do frete |
|---|---|---|---|---|
| 2025 | 20 | R$ 10.000,00 | R$ 1.625,00 | 16,25% |
| 2026 | 21 | R$ 10.500,00 | R$ 1.706,25 | 16,25% |
| 2027 | 22 | R$ 11.000,00 | R$ 1.705,00 | 15,50% |
| 2033 | 22 | R$ 11.000,00 | R$ 2.970,00 | 27,00% |

---

## 3. O que o simulador calcula

Para cada ano de 2025 a 2034 a projeção compõe:

| Bloco | Origem | Como é calculado |
|---|---|---|
| CBS, IBS UF, IBS município | Calculadora oficial do regime regular | `POST /calculadora/regime-geral` interno, item de CT-e (modelo 57), CST `000`, cClassTrib `000001`, NBS do serviço escolhido |
| ICMS / ISS | Regime anterior | alíquota (da tabela interestadual ou informada) × valor do período, reduzida pelo cronograma de extinção |
| PIS / COFINS | Regime anterior | alíquota do regime escolhido (não cumulativo ou cumulativo), vigente até 2026 |

O transporte de cargas **não tem redução de alíquota** no IBS/CBS: a classificação aplicável é a
`000001` (tributação integral). Não há, portanto, `gRed` na resposta e a alíquota efetiva é igual
à nominal. Isso foi verificado na própria base: os serviços NBS `105…` (transporte de cargas) não
constam da tabela `NBS_APLICAVEL` nem da `PERCENTUAL_REDUCAO`.

### Cronograma usado

| Ano | CBS | IBS UF | IBS município | Redução de ICMS/ISS | Fase |
|---|---|---|---|---|---|
| 2025 | — | — | — | — | Referência (antes da reforma) |
| 2026 | 0,90% | 0,10% | 0,00% | 0% | Fase de teste |
| 2027 | 8,40% | 0,05% | 0,05% | 0% | CBS plena, IBS em teste |
| 2028 | 8,40% | 0,05% | 0,05% | 0% | CBS plena, IBS em teste |
| 2029 | 8,50% | 1,60% | 0,25% | 10% | Transição do IBS |
| 2030 | 8,50% | 3,20% | 0,50% | 20% | Transição do IBS |
| 2031 | 8,50% | 4,80% | 0,75% | 30% | Transição do IBS |
| 2032 | 8,50% | 6,40% | 1,00% | 40% | Transição do IBS |
| 2033 | 8,50% | 16,00% | 2,50% | 100% | Regime pleno |
| 2034 | 8,50% | 16,00% | 2,50% | 100% | Regime pleno (estável) |

**Procedência dos valores.** As alíquotas de 2026 são as únicas vigentes na base oficial
(`ALIQUOTA_REFERENCIA` — CBS 0,90%, IBS UF 0,10%, IBS município 0,00%). As alíquotas de 2027 em
diante estavam cadastradas na carga original (`B0001__sistema_tributario_completo.sql`) e foram
removidas pela migração `V0053__ajustes_aliquotas.sql`, porque a lei prevê que a alíquota de
referência seja fixada anualmente. Por isso a projeção usa essa tabela como *referência* e
permite sobrescrevê-la ano a ano, tanto na interface quanto na requisição.

A redução de ICMS e ISS acompanha a entrada do IBS: 10% em 2029, 20% em 2030, 30% em 2031,
40% em 2032 e extinção em 2033.

### Carga destacada × carga efetiva

- **Destacada**: soma de todos os tributos que aparecem no documento fiscal no ano.
- **Efetiva**: igual à destacada, exceto em 2026, quando CBS (0,90%) e IBS (0,10%) são
  compensáveis com PIS/COFINS e ICMS. A carga econômica de 2026 equivale, assim, à do regime
  anterior — o que aparece no gráfico e nos indicadores.

---

## 4. Tabela oficial de ICMS interestadual

A alíquota do ICMS é definida pela **Resolução do Senado Federal nº 22/1989** e depende da UF de
origem e de destino:

| Origem · Destino → | Norte | Nordeste | C.-Oeste | Sudeste* | ES | Sul |
|---|---|---|---|---|---|---|
| Norte | 12% | 12% | 12% | 12% | 12% | 12% |
| Nordeste | 12% | 12% | 12% | 12% | 12% | 12% |
| C.-Oeste | 12% | 12% | 12% | 12% | 12% | 12% |
| Sudeste* | 7% | 7% | 7% | 12% | 7% | 12% |
| ES | 12% | 12% | 12% | 12% | 12% | 12% |
| Sul | 7% | 7% | 7% | 12% | 7% | 12% |

\* Sudeste exceto Espírito Santo.

A interface traz a mesma matriz com a combinação selecionada destacada. O simulador aplica
automaticamente a alíquota quando o tipo de operação é **interestadual** e as UFs são informadas;
nos tipos **interna** e **municipal** a alíquota é editável (o ICMS interno varia por estado e o
ISS varia por município).

Não estão modelados:

- ICMS de **4%** para mercadorias importadas (Resolução do Senado nº 13/2012);
- adicional do **FECP**, que varia por estado.

---

## 5. Notas por etapa (o que muda em relação ao método anterior)

Para cada ano da transição a API devolve um bloco de notação com:

| Campo | Conteúdo |
|---|---|
| `resumo` | efeito do ano em reais e em pontos percentuais |
| `mudancas` | lista tributo a tributo: o que entra, o que sai, o que muda de alíquota e a variação de base por dias úteis |
| `comparacaoMetodoAnterior` | como o frete era tributado antes da reforma e o que muda no ano |
| `efeitoAbsoluto` / `efeitoPontosPercentuais` / `efeitoRelativo` | efeito comparado ao ano anterior |
| `fundamento` | base normativa da etapa |

Exemplo (2027, trecho real da resposta):

> De R$ 1.706,25 em 2026 para R$ 1.705,00 em 2027: redução de -R$ 1,25 (0,75 p.p.).
> - Valor do frete no período: R$ 10.500,00 em 2026 para R$ 11.000,00 em 2027 (22 dias úteis contra 21), mantendo o preço por dia útil em R$ 500,00.
> - CBS passa de 0,90% (R$ 94,50) para 8,40% (R$ 924,00).
> - Sai PIS de 1,65%: deixa de ser cobrado R$ 173,25.
> - Sai COFINS de 7,60%: deixa de ser cobrado R$ 798,00.
>
> **Comparação com o método anterior:** no método anterior (2025) o frete pagava ICMS de 7,00% +
> PIS/COFINS de 9,25%… Em 2027 o PIS/COFINS sai e a CBS entra integral (8,40%), mas o ICMS continua
> sendo cobrado: o frete paga CBS e ICMS ao mesmo tempo até 2028.

---

## 6. API

### `GET /api/calculadora/frete/parametros`

Devolve o horizonte, o catálogo de 24 serviços de transporte (por modal), periodicidades, regimes
de PIS/COFINS, as 27 UFs com região e capital, a **tabela de ICMS interestadual** (36 combinações),
o cronograma de alíquotas e as notas metodológicas.

### `POST /api/calculadora/frete/projecao`

```json
{
  "valorFrete": 10000.00,
  "periodicidade": "MENSAL",
  "mesReferencia": 11,
  "nbs": "105011220",
  "tipoOperacao": "INTERESTADUAL",
  "ufOrigem": "SP",
  "ufDestino": "BA",
  "regimePisCofins": "NAO_CUMULATIVO",
  "incluirMemoriaCalculo": true
}
```

| Campo | Obrigatório | Observação |
|---|---|---|
| `valorFrete` | sim | valor do período escolhido; maior que zero |
| `periodicidade` | não | `DIARIO`, `QUINZENAL` ou `MENSAL` (padrão) |
| `mesReferencia` | não | 1 a 12; padrão é o mês corrente |
| `nbs` | não | padrão `105011220`; precisa existir na base |
| `tipoOperacao` | não | `INTERESTADUAL` (padrão), `INTERNA`, `MUNICIPAL` |
| `ufOrigem` / `ufDestino` | não | obrigatórias na prática para `INTERESTADUAL`; a alíquota vem da tabela oficial |
| `aliquotaIcms` / `aliquotaIss` | não | usadas em `INTERNA` e `MUNICIPAL` (padrões 18% e 5%) |
| `regimePisCofins` | não | `NAO_CUMULATIVO` (padrão) ou `CUMULATIVO` |
| `municipio` / `uf` | não | local da operação enviado à calculadora oficial (padrão: capital da UF de destino) |
| `incluirMemoriaCalculo` | não | devolve a memória de cálculo de cada ano |
| `parametrosTransicao` | não | sobrescreve o cronograma nos anos de 2027 a 2034 |

Resposta (resumida):

```json
{
  "valorFrete": 10000.00,
  "periodicidade": "MENSAL",
  "mesReferencia": 11,
  "diasUteisReferencia": 20,
  "valorFreteDiario": 500.00,
  "aliquotaIcms": 7.00,
  "anos": [
    { "ano": 2025, "diasUteis": 20, "valorFretePeriodo": 10000.00, "valorIcms": 700.00,
      "valorPis": 165.00, "valorCofins": 760.00, "totalEfetivo": 1625.00, "percentualTotal": 16.25 },
    { "ano": 2027, "diasUteis": 22, "valorFretePeriodo": 11000.00, "valorCbs": 924.00,
      "valorIbsUf": 5.50, "valorIbsMun": 5.50, "valorIcms": 770.00,
      "totalEfetivo": 1705.00, "percentualTotal": 15.50,
      "variacaoAnoAnteriorAbsoluta": -1.25, "variacaoAnoAnteriorPontosPercentuais": -0.75 }
  ],
  "resumo": {
    "anoReferencia": 2025, "percentualReferencia": 16.25,
    "anoRegimePleno": 2033, "percentualRegimePleno": 27.00,
    "diferencaAbsoluta": 1345.00, "diferencaPontosPercentuais": 10.75,
    "variacaoRelativa": 82.77, "anoPrimeiroAumento": 2029
  },
  "notasEtapa": [ { "ano": 2027, "resumo": "…", "mudancas": ["…"], "comparacaoMetodoAnterior": "…" } ],
  "avisos": ["…"],
  "versaoBaseDados": "V0073"
}
```

Sobrescrita de cenário:

```json
{
  "valorFrete": 1000,
  "parametrosTransicao": [
    { "ano": 2033, "cbs": 10, "ibsUf": 18, "ibsMun": 3, "reducaoIcmsIss": 100 }
  ]
}
```

Anos fora de 2027–2034 são recusados (2026 está definido em lei), com HTTP 400 e mensagem
explicando o motivo.

---

## 7. A aba do CT-e de hoje (novembro de 2026)

A segunda aba troca a pergunta: em vez de "quanto o frete paga de tributo ao longo do tempo", ela
mostra **a conta de um CT-e que a empresa pagadora recebe hoje**. O documento de exemplo é emitido em
5/11/2026 e pago em 20/11/2026 — data de referência do simulador.

![Aba do CT-e de hoje](frete-cte.png)

### O documento de exemplo

| Campo | Valor |
|---|---|
| CT-e | nº 458, série 1, chave de acesso calculada a partir dos dados |
| Emitente | Transportes Vale do Rio Ltda. — CNPJ 12.345.678/0001-90 — RNTRC 12345678 |
| Pagadora | Indústria Alimentos Bom Sabor S.A. |
| Rota | SP → BA (interestadual, ICMS 7%) |
| Serviço | NBS 105011220 — transporte rodoviário de carga unitizada |
| Mercadoria | R$ 350.000,00 |

| Parcela | Valor | Na base? |
|---|---|---|
| Frete-peso | 4.200,00 | sim |
| Frete-valor (ad valorem) | 1.050,00 | sim |
| GRIS | 525,00 | sim |
| Taxas de coleta e entrega | 180,00 | sim |
| Vale-pedágio (antecipado) | 320,00 | **não** |
| **Valor da prestação** | **5.955,00** | — |

### O que está embutido no valor

| Tributo | Alíquota | Valor | Crédito da pagadora |
|---|---|---|---|
| ICMS | 7,00% | 416,85 | sim |
| PIS | 1,65% | 98,26 | sim |
| COFINS | 7,60% | 452,58 | sim |
| IBS estadual | 0,10% | 5,96 | não (compensado pelo transportador) |
| CBS | 0,90% | 53,60 | não (compensada pelo transportador) |
| **Total** | **17,25%** | **1.027,25** | **967,69** |

Os tributos são cobrados **"por dentro"**: não são acrescidos ao valor do CT-e, já estão no preço.
Por isso o simulador separa três coisas que costumam ser confundidas:

1. **carga embutida** — R$ 1.027,25 (17,25%), que o transportador apura;
2. **crédito da pagadora** — R$ 967,69 (ICMS + PIS/COFINS), que reduz custo, não desembolso;
3. **custo não recuperável** — R$ 0,00 no regime regular em 2026, porque o destaque de IBS/CBS é
   compensado pelo transportador na apuração.

### Do valor ao pagamento

| Linha | Valor |
|---|---|
| Valor da prestação | 5.955,00 |
| (−) IRRF 1,2% | −71,46 |
| **(=) Líquido ao transportador** | **5.883,54** |
| (+) Vale-pedágio antecipado | 320,00 |
| **(=) Caixa do transportador** | **6.203,54** |
| (+) Retenção recolhida pela pagadora | 71,46 |
| **(=) Desembolso da pagadora** | **6.275,00** |

### Retenções por tipo de transportador

| Retenção | TDE / Simples / MEI (PJ) | TAC (autônomo) | Base |
|---|---|---|---|
| IRRF | 1,2% sobre o frete | tabela progressiva sobre 10% do frete | IN RFB nº 1.234/2012; Decreto nº 9.580/2018, art. 686, I |
| INSS 11% | não (recolhe sobre a folha) | sim, sobre 20% do frete | Lei 8.212/1991, art. 28, § 11 |
| SEST/SENAT 2,5% | não (recolhe como empresa) | sim, sobre 20% do frete | Lei 8.706/1993, art. 7º, II |

Com TAC, o líquido do exemplo cai para R$ 5.794,21 (retenções de R$ 160,79: INSS de R$ 131,01 e
SEST/SENAT de R$ 29,78; o IRRF é dispensado porque a base de R$ 595,50 está abaixo da primeira faixa).
Retenção de IRRF inferior a R$ 10,00 também é dispensada.

### O mesmo CT-e nos próximos anos

O comparativo congela o valor do documento para isolar o efeito das alíquotas e do split payment:

| Ano | ICMS | PIS/COFINS | CBS | IBS | Total | % | Split payment (cenário `ATIVO`) |
|---|---|---|---|---|---|---|---|
| 2026 | 416,85 | 550,84 | 53,60 | 5,96 | 1.027,25 | 17,25% | — |
| 2027 | 416,85 | 0,00 | 500,22 | 5,96 | 923,03 | 15,50% | 506,18 |
| 2029 | 375,17 | 0,00 | 506,18 | 110,17 | 991,52 | 16,65% | 616,35 |
| 2033 | 0,00 | 0,00 | 506,18 | 1.101,68 | 1.607,86 | 27,00% | 1.607,86 |

Duas leituras importantes:

- **2027 é ano de queda** na carga embutida (17,25% → 15,50%), porque o PIS/COFINS de 9,25% sai e a
  CBS entra em 8,40%, enquanto o ICMS segue cheio;
- em 2027 o **split payment** é facultativo/gradual; a obrigatoriedade entre empresas deve começar em
  2028 (RFB). Quando ativo, segrega o IBS/CBS no pagamento: o valor sai do líquido do transportador e
  é recolhido pela pagadora, o que muda o caixa das duas pontas mesmo quando a carga total não muda.
  Por isso a coluna de 2027 acima é o cenário `ATIVO`, não o padrão `AUTO` (que deixa 2027 sem split).

### Conferência do documento

Cada CT-e exibe dez conferências, separadas por origem:

| Origem | O que é | Situação no exemplo |
|---|---|---|
| Cálculo | chave de acesso e DV, base de cálculo, destaque de IBS/CBS, ICMS interestadual, vale-pedágio | 5 OK |
| Contrato | retenções conferidas com a cláusula do contrato | manual |
| Integração | MDF-e/autorização, RNTRC/CIOT, split payment, conciliação com a tabela de frete | 3 pendentes, 1 não aplicável |

Essa separação é intencional: mostra o que o simulador já resolve sozinho e o que depende de
integração — é o mesmo diagnóstico da aba 3, aplicado a um documento real.

### Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/calculadora/frete/cte/parametros` | Tipos de transportador, regimes da pagadora e anos cobertos |
| GET | `/api/calculadora/frete/cte/exemplo` | Entrada e resultado do CT-e de exemplo |
| POST | `/api/calculadora/frete/cte/pagamento` | Calcula o pagamento de um CT-e |

Exemplo de requisição mínima aceita:

```json
{
  "fretePeso": 4200,
  "freteValor": 1050,
  "gris": 525,
  "taxas": 180,
  "valePedagio": 320,
  "ufOrigem": "SP",
  "ufDestino": "BA",
  "tipoTransportador": "TAC",
  "dataPagamento": "2027-06-15"
}
```

Datas fora de 2026–2034 e base de cálculo menor ou igual a zero são recusadas com HTTP 400.

---

## 8. Produto e contrato

A terceira aba responde "o que falta para isto virar produto". O diagnóstico é servido pela própria
API (`GET /api/calculadora/frete/produto`) e organiza 31 itens em cinco dimensões, com situação
(pronto, parcial, falta), impacto, próximo passo, onda e esforço.

![Aba de produto e contrato](frete-produto.png)

O mesmo endpoint que alimenta a tela gera o **anexo tributário** do contrato de transporte em
markdown (`GET /api/calculadora/frete/produto/anexo`), com 12 cláusulas, o cronograma de alíquotas e
os campos a preencher. O documento completo da análise está em [produto.md](produto.md).

---

## 9. Premissas e limitações

1. A carga é calculada sobre o valor do frete, **sem créditos de entradas** (combustível, pedágio,
   manutenção, aquisição de bens) nem retenções. O simulador mede a carga destacada/efetiva da
   operação, não o resultado da apuração trimestral.
2. Dias úteis **sem feriados**; a quinzena é metade dos dias úteis do mês.
3. Não são modelados benefícios fiscais estaduais nem regimes específicos.
4. ICMS de 4% para mercadorias importadas e adicional de FECP não estão incluídos.
5. O Imposto Seletivo não incide sobre o transporte de cargas, então não é composto.
6. 2027–2028: o IBS de 0,10% aparece como destacado; a eventual compensação com o ICMS prevista
   na transição não está modelada e pode ser ajustada no cronograma (`reducaoIcmsIss`).
7. A projeção assume um único serviço por operação; operações com composição de cargas diferentes
   exigem simulações separadas.
8. Os valores são estimativas para planejamento e não substituem a apuração fiscal.

---

## 10. Estrutura do código

| Caminho | Papel |
|---|---|
| `api/controller/FreteController.java` | Endpoints de parâmetros, projeção, produto e anexo contratual |
| `api/controller/CteController.java` | Endpoints de parâmetros, exemplo e pagamento de CT-e |
| `api/controller/FreteUiController.java` | Atalho `/api/frete` para a interface |
| `api/model/frete/*` | Contratos de entrada/saída (projeção, CT-e, notas, produto, tabela de ICMS) |
| `domain/service/frete/FreteProjecaoService.java` | Orquestra o cálculo ano a ano, compõe os tributos do regime anterior e monta as notas |
| `domain/service/frete/CtePagamentoService.java` | Pagamento de um CT-e: composição, tributos, retenções, créditos e comparativo |
| `domain/service/frete/IbsCbsFreteService.java` | Cálculo de IBS/CBS pela calculadora oficial, compartilhado pela projeção e pelo CT-e |
| `domain/service/frete/ProdutoFreteService.java` | Lacunas do produto, ondas e anexo contratual |
| `domain/service/frete/TransicaoTributariaService.java` | Cronograma de alíquotas e sobrescritas |
| `domain/service/frete/DiasUteisService.java` | Dias úteis do mês, do período e do ano |
| `domain/service/frete/IcmsInterestadualService.java` | Tabela do ICMS interestadual, regiões e capitais das UFs |
| `domain/service/frete/FreteCatalogoService.java` | Catálogo de NBS de transporte e opções de tributação |
| `domain/model/enumeration/{FaseTransicao,PeriodicidadeFrete,RegimePisCofins,TipoOperacaoFrete,RegiaoIcms,TipoTransportador,RegimePagadora}.java` | Enumerações do domínio |
| `resources/static/frete/{index.html,styles.css,app.js,tabs.js,cte.js,produto.js}` | Interface visual (HTML/CSS/JS sem etapa de build) |

A interface é intencionalmente simples: HTML, CSS e JS sem dependências, servidos pelo próprio Spring
Boot, divididos em três abas que carregam seus dados sob demanda. O objetivo é validar o fluxo e o
modelo de cálculo antes de investir na interface definitiva.

---

## 11. Próximos passos sugeridos

- Interface definitiva (componentes, estados de carregamento, comparação entre cenários).
- Tema escuro e revisão de contraste nos dois temas.
- Cálculo de carga líquida com créditos de entradas e efeito de PIS/COFINS não cumulativo.
- Comparação de dois cenários lado a lado e sensibilidade a variações de alíquota.
- Simulação por unidade de carga (R$/tonelada, R$/km) e por contrato anual.
- Filtro de feriados por UF e município.
- Importação do XML do CT-e e conciliação com a tabela de frete do contrato.
- Integração com MDF-e, RNTRC, CIOT e com o split payment na liquidação.
- Exportação para PDF e assinatura do anexo contratual.

---

## 12. Frete Líquido: o motor do Simples Nacional

O fork também incorpora o repositório oficial
[`calculadora-rtc-simples-nacional`](https://github.com/ReceitaFederal/calculadora-rtc-simples-nacional)
em `simples-nacional/`, como subtree. Ele é o segundo motor do app **Frete Líquido**: enquanto o motor do
regime regular apura CBS/IBS de um CT-e no regime regular, o motor do Simples apura o destaque de um
transportador optante, com a linha de alíquotas efetivas do PGDAS.

| Peça | Porta | Papel |
|---|---|---|
| Motor do regime regular | 8080 | CT-e do regime regular e do Simples híbrido |
| Motor do Simples | 8082 | CT-e `tpDoc 57`, `CRT 1`, atividade `05` |
| App Frete Líquido | 5180 | escolhe o motor, aplica a regra de crédito e monta a memória |

Os dois motores leem o mesmo `calculadora/db/calculadora-pro.db`; o schema já contém as tabelas do
Simples a partir da migração `V0071`.

### Perfis e crédito

| Perfil | Motor | Crédito |
|---|---|---|
| Regime regular | 8080 | ICMS + PIS/COFINS (até 2026) + CBS/IBS (2027 em diante) |
| Simples híbrido (CBS/IBS no regime regular) | 8080 | CBS/IBS destacado (2027 em diante); ICMS/PIS/COFINS ficam no DAS |
| Simples/DAS com PGDAS | 8082 | destaque do Simples (CBS/IBS do DAS) |
| Simples/DAS sem PGDAS | 8080 (teto) | 0,92% a 4% do frete — estimativa |
| Autônomo/MEI | 8080 (teto) | 1,8% a 4% do frete — estimativa (crédito presumido do art. 169 da LC 214/2025, a definir em ato conjunto) |

O crédito do pagador é o **conjunto dos tributos destacados no CT-e e ainda vigentes no ano**: até 2026, ICMS
+ PIS/COFINS no regime regular; de 2027 em diante, ICMS + CBS/IBS (e só CBS/IBS em 2033). Em 2026 não há
crédito de CBS/IBS para o adquirente: o destaque de 1,00% é compensado pelo próprio transportador
(LC 214/2025, art. 348, I; no Simples, art. 348, III, "c"). Por isso o custo líquido de 2025 e 2026 é
**83,75%** do preço, e não o preço cheio.

O Simples híbrido **não** é o DAS: o optante escolheu recolher CBS/IBS no regime regular, então o CT-e
destaca o tributo cheio e o crédito é integral. O DAS integral usa o motor do Simples e as alíquotas do
PGDAS; sem elas, o app usa a faixa setorial e sinaliza a estimativa.

### Contrato usado

`POST /api/calculadora/observabilidade/simples-nacional/nao-assistido`:

```json
{
  "id": "frete-sn-...",
  "versao": "1.0.0",
  "data": "2027-06-15",
  "tpDoc": "57",
  "CRT": "1",
  "aliquotasEfetivas": {
    "anexoIII": {
      "pCBSSN": "2.3591",
      "pIBSSN": "0.0260",
      "semRedistribuicaoISS": { "pCBSSN": "2.3591", "pIBSSN": "0.0260" }
    }
  },
  "itens": [{
    "numero": 1,
    "cAtivSN": "05",
    "cClassTrib": "000001",
    "nbs": "105011220",
    "baseCalculo": "1000.00",
    "valorImpostoSeletivo": "0.00"
  }]
}
```

O motor devolve `objetos[0].tribCalc.vCBSSN`/`vIBSSN`, `memoriaCalculo` e `total`; o app usa o destaque
como teto e, no perfil com PGDAS, credita 100% dele.

### Rodar

```powershell
.\mvnw.cmd -DskipTests package
.\mvnw.cmd -f simples-nacional\pom.xml -DskipTests package
.\run.ps1
```

Aceite: frete de R$ 1.000,00, SP → BA, 2027, CBS 2,3591% + IBS 0,0260% no PGDAS → crédito de R$ 23,85 e
custo líquido de R$ 976,15; o híbrido (só CBS/IBS destacado) fica em R$ 915,00; o regime regular, com
ICMS + CBS/IBS, fica em R$ 845,00.

### Modalidade Simples Nacional na interface

O formulário do Frete Líquido começa pelo **regime tributário**, e não pelo perfil: **Simples Nacional**
ou **regime regular**. Dentro do Simples há duas modalidades — o CBS/IBS **dentro do DAS** (com as
alíquotas efetivas do PGDAS) e o **híbrido** (CBS/IBS no regime regular) —, e no regime regular há o
Lucro Real/Presumido e o autônomo/MEI. O painel do Simples exibe CBS e IBS informados, a **alíquota efetiva
total** e a atividade (Anexo III); sem as alíquotas, a faixa setorial de 0,92% a 4% é sinalizada como
estimativa.

![Regime e modalidade no Frete Líquido](../app/docs/web-desktop.png)

### Antes e depois da reforma, ano a ano

Abaixo do resultado, a seção **Antes e depois da reforma** mostra o mesmo frete nominal de 2025 a 2033
com três leituras alternáveis: **custo líquido total**, **crédito total** e **carga tributária**. Cada ano
traz a composição (tributos antigos + CBS/IBS), o crédito, o custo líquido e a variação contra 2025; o
gráfico marca o período "antes" (2025), a transição e o regime pleno (2033), e o regime regular aparece
como benchmark quando a leitura é de outro regime.

A **carga** vem da projeção do motor do regime regular
(`POST /api/calculadora/frete/projecao`), que apura o CBS/IBS pela mesma calculadora do regime geral e
compõe ICMS, PIS/COFINS (não cumulativo) e ISS com o cronograma da LC 214/2025. O app não calcula CBS/IBS
nem recria a tabela: se o motor em execução não expuser a projeção, a linha do tempo devolve a série só de
CBS/IBS, marca 2025 como indisponível e explica o motivo.

O recorte é explícito: a **carga** inclui todos os tributos do documento; **crédito e custo líquido** somam
CBS/IBS + ICMS + PIS/COFINS (quando destacados). Em B2C o crédito é zero.

Para R$ 1.000,00, SP → BA:

| Ano | Carga no regime regular | Crédito total do regime regular | Custo líquido do regime regular | Crédito Simples/DAS (PGDAS 2027) |
|---|---|---|---|---|
| 2025 (antes) | R$ 162,50 (16,25%) | R$ 162,50 (16,25%) | R$ 837,50 | R$ 0,00 |
| 2026 (teste) | R$ 162,50 (16,25%) | R$ 162,50 (16,25%) | R$ 837,50 | R$ 0,00 |
| 2027 | R$ 155,00 (15,50%) | R$ 155,00 (15,50%) | **R$ 845,00** | R$ 23,85 (2,39%) |
| 2029 | R$ 166,50 (16,65%) | R$ 166,50 (16,65%) | R$ 833,50 | R$ 23,85 (2,39%) |
| 2033 | R$ 270,00 (27,00%) | R$ 270,00 (27,00%) | R$ 730,00 | R$ 23,85 (2,39%) |

O primeiro ano com **custo líquido acima de hoje** é **2027** (R$ 837,50 → R$ 845,00): o PIS/COFINS de 9,25%
sai e a CBS entra em 8,40%, reduzindo o crédito em 0,75 p.p. antes de voltar a subir. O primeiro ano com
**carga** acima de 2025 é 2029. No Simples/DAS o crédito transferível é o CBS/IBS do DAS (2,39% no exemplo),
não os 27,00% do regime regular — a linha do tempo mostra essa diferença contra o benchmark.

![Antes e depois da reforma](../app/docs/web-reforma.png)

O endpoint `POST /api/reforma` recebe a mesma entrada de `/api/simular` e devolve `anos[]` (2025–2033) com
`antigos`, `cbsIbs`, `carga`, `credito`, `custoLiquido` e percentuais, mais `resumo`, `benchmark`, `notas`,
`premissas`, `avisos` e a procedência (`fonte`). A interface alterna as leituras sem nova chamada; a
verificação de runtime (`scripts/verificar-app.mjs`) cobre a linha do tempo, a troca de métrica e a troca
de regime.

---

## 13. Hoje → amanhã: o horizonte do pagador

`POST /api/pagador` responde à pergunta central de quem paga: **hoje pago X bruto e Y líquido; quanto sobra
em cada ano se o preço não mudar; e quanto o preço precisa mudar para o líquido ficar no nível de hoje?**

A entrada é a mesma de `/api/simular` (`valorFrete`, `perfil`, `regimePagadora`, `tipoOperacao`,
`ufOrigem`, `ufDestino`, `aliquotaCbs?`, `aliquotaIbs?`, `dasTotal?`, `insumos?`). A saída tem cinco blocos:

| Bloco | Conteúdo |
|---|---|
| `hoje` | bruto, crédito total decomposto (ICMS, PIS/COFINS, CBS/IBS), custo líquido e carga do ano corrente |
| `anos[]` | de hoje a 2033: bruto, crédito, líquido com o **preço travado**; `equilibrio` com o preço/líquido que mantém o custo de hoje; `piso` com o preço que preserva a margem do transportador (quando calculável); `conflito`; `benchmark` do regime regular; `equivalente` (preço-teto); e a variação contra hoje |
| `resumo` | hoje, próximo marco, regime pleno, primeiro ano com carga acima de hoje, equilíbrio e variações |
| `deveria` | o benchmark do regime regular no mesmo valor e o **preço-teto** do regime atual, com o veredito |
| `ajustes[]` | ações com número: renegociar até o teto, caixa do piso, cláusula de reajuste, troca de regime e calendário |

### As contas

- `crédito total = CBS/IBS creditável + ICMS + PIS/COFINS` (cada parcela limitada ao tributo destacado);
- `custo líquido = bruto − crédito total`;
- **preço travado**: o bruto não muda; o líquido varia com a alíquota e o crédito;
- **preço de equilíbrio do pagador**: `líquido_de_hoje ÷ (1 − crédito_do_ano)`, que mantém o seu custo
  líquido no nível de hoje;
- **piso do transportador**: `preço_hoje × (1 − carga_hoje) ÷ (1 − carga_ano)` no regime regular; no
  Simples/DAS, `base × (1 − DAS + insumos × (fator − 1)) ÷ (1 − DAS)`, com `dasTotal` e `insumos`
  informados. Sem eles, o piso não é publicado;
- **preço-teto**: `custo líquido do regime regular ÷ (1 − crédito % do regime atual)` — o valor máximo que o
  transportador atual pode cobrar para empatar com o regime regular no mesmo frete.

### Exemplo (R$ 10.000,00/mês, SP → BA, Lucro Real, regime regular)

| Ano | Preço travado | Líquido com preço travado | Preço de equilíbrio | Líquido mantido | Piso do transportador |
|---|---|---|---|---|---|
| 2026 | R$ 10.000,00 | R$ 8.375,00 | R$ 10.000,00 | R$ 8.375,00 | R$ 10.000,00 |
| 2027 | R$ 10.000,00 | R$ 8.450,00 | R$ 9.911,24 | R$ 8.375,00 | R$ 9.911,24 |
| 2029 | R$ 10.000,00 | R$ 8.335,00 | R$ 10.047,99 | R$ 8.375,00 | R$ 10.047,99 |
| 2033 | R$ 10.000,00 | R$ 7.300,00 | R$ 11.472,60 | R$ 8.375,00 | R$ 11.472,60 |

A leitura que muda a decisão: **com crédito integral, o preço de equilíbrio e o piso do transportador
coincidem; o bruto sobe 14,73% até 2033 e o líquido fica em R$ 8.375,00**. No Simples/DAS, os dois se
separam: o crédito não acompanha os 27,00%, o piso do transportador fica acima do equilíbrio do pagador e o
app mostra o conflito.

Para o mesmo frete contratado de um **Simples/DAS** (PGDAS 2,3591% + 0,0260%, DAS 12%, insumos 60%), o
preço de equilíbrio do pagador em 2033 é **R$ 10.244,33** (o crédito de 2,39% mantém o líquido em
R$ 10.000,00), enquanto o piso do transportador é **R$ 11.004,05** (+10,04%): há um conflito de
**R$ 759,72** por período.

### Interface

A seção **Seu frete ao longo da reforma** (abaixo do resultado) mostra os **três caminhos** (Preço travado,
Preço de equilíbrio e Piso do transportador), um gráfico de duas ou três linhas, a tabela **Os dois caminhos,
ano a ano**, os três KPIs (hoje, próximo marco e regime pleno), o bloco **Quanto vale a pena pagar**
(benchmark, preço-teto e veredito), a lista **Como se ajustar** e as notas oficiais de cada etapa. O detalhe
de crédito e carga fica em um `<details>` para não competir com a leitura principal.

A verificação de runtime está em `scripts/verificar-horizonte.mjs` (CDP): aplica o cenário do regime regular,
confere R$ 8.375,00 na coluna de hoje, o preço de equilíbrio e o piso de R$ 11.472,60 em 2033 com líquido
invariante e a ausência de erros de console.

## 14. Perfis de transportadores (diária → mês)

A seção **Perfis de transportadores** cadastra o transportador pelo que o pagador sabe antes de contratar:
nome, tipo de veículo, rota, regime e **diária (R$/dia)**. O app transforma a diária em faturamento bruto e
custo líquido **mês a mês** — porque o mês tem 28 a 31 dias corridos e **19 a 23 dias úteis**, já descontados
os feriados nacionais (253 em 2026) — e projeta a mesma diária até 2033.

- **diária-teto**: `custo líquido do regime regular ÷ (1 − crédito %) ÷ dias`, com a economia mensal e anual;
- **ranking dentro do mesmo tipo de veículo**: duas carretas no mesmo trecho, uma no regular e uma no Simples,
  mostram por que o desconto nominal pode custar mais caro depois do crédito;
- **faixas de referência** derivadas do piso mínimo da ANTT (tabela de 16/07/2026) e da escala de capacidade;
- API em `app/server.js` (`/api/perfis`, `/api/perfis/:id`, `/api/perfis/calcular`, `/api/perfis/comparar`),
  modelo e fórmulas em [perfis.md](perfis.md) e pesquisa em
  [especialista-custos-transportes/](especialista-custos-transportes/).

A verificação de runtime está em `scripts/verificar-perfis.mjs` (CDP): confere o calendário de novembro/2026
(19 dias úteis), bruto, crédito e líquido do mês, troca de mês, criação/edição/exclusão de perfil, preenchimento
da diária pelo tipo de veículo, aviso de faixa e o botão "Usar na simulação".

## 15. O norte: baseline explícito (N1)

O app Node expõe `POST http://localhost:5180/api/norte`. Ele fixa **o que se paga hoje** — a âncora de
qualquer comparação com a reforma. A entrada pode vir como `{ "baseline": { ... } }` ou com os campos soltos.

### Dois modos

| Modo | Quando usar | O que entra |
|---|---|---|
| `CALCULADO` | o contrato é por diária | `diaria` × `dias`; os tributos vêm da projeção do ano |
| `INFORMADO` | existe fatura/CT-e | `valorFrete`, `icms`, `pis`, `cofins`, `creditoTomado`, `retencoes`, `valePedagio` |

Campos operacionais (herdados pelo cenário): `ano` (2025–2033), `mes`, `dias` (1–31, **fixo em todos os
anos**), `ufOrigem`, `ufDestino`, `perfil`, `tipoTransportador`, `regimePagadora`, `tipoOperacao`,
`aliquotaCbs`/`aliquotaIbs` (PGDAS), `dasTotal`, `insumos`, `taxasForaBase` e `desconto`.

`dias` é a normalização: o calendário real do mês fica em `diasCalendario`, e a diferença vira aviso. Sem
isso, o delta de 2027 compararia 19 dias com 20 e chamaria de tributo o que é feriado.

### O que a saída separa

| Bloco | Campos | Leitura |
|---|---|---|
| Carga | `cargaDestacada`, `cargaEfetiva` | 2026: 17,25% no documento, mas 16,25% de carga efetiva (o 1% de teste é compensado) |
| Crédito | `creditoPotencial`, `creditoAproveitavel`, `creditoNaoAproveitado`, `creditoPct` | o potencial do documento × o que o regime da pagadora realmente toma |
| Custo | `custoLiq = bruto − creditoAproveitavel` | o frete no resultado, depois do crédito |
| Caixa | `desembolso`, `liquidoTransportador`, `caixaTransportador`, `caixaLiquidoTransportador`, `caixaFisco`, `caixaFiscoPagadora` | quem recebe o quê, antes e depois do DAS |
| Terceiros | `terceiros = taxasForaBase − desconto` | o que sai do caixa e não vai nem ao transportador nem ao Fisco |

A identidade completa é:

```
caixaLiquidoTransportador + caixaFisco + terceiros = desembolso
```

Sem `taxasForaBase` e `desconto`, ela se reduz à forma de dois baldes
(`caixaLiquidoTransportador + caixaFisco = desembolso`). O terceiro balde existe para o caso geral (AUD-009);
o campo `identidade` devolve `soma`, `desembolso`, `diferenca` e `fecha` (tolerância de R$ 0,02).

`retencoes` usa as mesmas regras do CT-e Java (`app/retencoes.js` espelha `RetencaoCteService.java`):
IRRF de 1,2% para PJ; tabela progressiva sobre 10% para TAC; INSS de 11% e SEST/SENAT de 2,5% sobre 20%;
dispensa de IRRF abaixo de R$ 10,00. A tabela progressiva é a de referência de 2025 (premissa visível).

O `liquidoTransportador` do norte é **antes** do DAS. O campo antigo de `app/perfis.js`, que já descontava o
DAS, passou a se chamar `liquidoAposDas` para não haver duas semânticas no mesmo nome (AUD-014).

### Aceite verificado

Baseline 2026, 3.500,00/dia, 19 dias, SP → BA, regime regular, TDE, Lucro Real, B2B:

| Linha | Valor |
|---|---|
| Bruto | 66.500,00 |
| Carga destacada (17,25%) | 11.471,25 |
| Carga efetiva (16,25%) | 10.806,25 |
| Crédito potencial = aproveitável | 10.806,25 |
| Custo líquido | 55.693,75 |
| IRRF 1,2% | 798,00 |
| Líquido ao transportador | 65.702,00 |
| Caixa do Fisco | 798,00 |
| Soma (65.702,00 + 798,00) | 66.500,00 |

Em 2026 o `creditoNaoAproveitado` é **665,00**: é o CBS/IBS de 1% da fase de teste, que aparece no
CT-e e é compensado pelo transportador, mas não vira crédito do adquirente (AUD-004). O crédito do ano
continua 10.806,25 (ICMS + PIS/COFINS) e o custo líquido, 55.693,75.

No modo `INFORMADO`, a fatura de 5.955,00 (ICMS 416,85 + PIS 98,26 + COFINS 452,58; crédito 967,69; IRRF
71,46) reproduz o custo líquido de **4.987,31**, o líquido de **5.883,54** e o desembolso de **5.955,00**.

As contas estão travadas em `app/norte.test.js`, `app/retencoes.test.js`, `app/domain.test.js` e
`app/perfis.test.js` (95 testes Node no total).

### A série de deltas (N2)

A mesma rota devolve `serie[]` de 2026 a 2033. O cenário é o **mesmo serviço**; só o preço muda:

| Política | `S.bruto` |
|---|---|
| `TRAVADO` (padrão) | `B.bruto` |
| `REPASSE` | `B.bruto × (1 − carga_hoje) ÷ (1 − carga_ano)` — carga do transportador, efetiva |
| `NEGOCIADO` | `diariaNegociada × dias` |

Parâmetros do cenário: `politicaPreco`, `diariaNegociada`, `proporcaoTributada` (0–100, padrão 100),
`creditoDisponivel` (padrão `true`), `incluirRetencoes` (padrão `true`) e `splitPayment` (`AUTO`,
`ATIVO` ou `INATIVO`; o `ATIVO` simula a adesão facultativa em 2027).

Cada linha traz `delta.custo`, `delta.caixa`, `delta.credito`, os percentuais sobre o baseline,
`delta.transportador` e `delta.fisco`. A identidade é testada linha a linha:

```
ΔCusto = ΔCaixa − ΔCrédito
```

Aceite (3.500/dia, 19 dias, SP → BA, regular, TDE, Lucro Real, B2B):

| Ano | Política | Bruto | ΔCusto | ΔCaixa | ΔCrédito |
|---|---|---:|---:|---:|---:|
| 2027 | travado | 66.500,00 | +498,75 | 0,00 | −498,75 |
| 2033 | travado | 66.500,00 | −7.148,75 | 0,00 | +7.148,75 |
| 2027 | repasse | 65.909,76 | 0,00 | −590,24 | −590,24 |
| 2033 | repasse | 76.292,81 | 0,00 | +9.792,81 | +9.792,81 |

A série é sempre de 2026 a 2033, com `ehBaseline: true` na linha do ano-base. O `baseline` continua
voltando junto na resposta; o split payment é parâmetro de cada linha (N6).

### Série mensal e anual normalizada (N3)

A resposta separa **ano normalizado** de **calendário real**:

| Campo anual | Significado |
|---|---|
| `diasNormalizadosAno` | `dias × 12` — o volume que o delta usa |
| `diasCalendario` | dias úteis reais do ano (253 em 2026, 255 em 2027) |
| `totalAnoNormalizado` | `bruto × 12` |
| `totalAnoCalendario` | `diária × dias úteis reais do ano` |
| `mesRepresentativo` | mês do baseline (ex.: 11) |
| `deltaAnual` | o delta do ano normalizado; o `delta` da linha continua sendo o do mês representativo |

`meses[]` traz os **12 meses** do ano escolhido (`anoMensal`, padrão o ano-base), cada um com `dias`
normalizado, `diasCalendario` do mês, `totalMesNormalizado` e `totalMesCalendario`.

A soma dos 12 meses é **igual** ao ano, no normalizado e no calendário. Aceite (19 dias/mês, 3.500/dia):

| Ano | Dias normalizados | Total normalizado | Dias de calendário | Total calendário |
|---|---:|---:|---:|---:|
| 2026 | 228 | 798.000,00 | 253 | 885.500,00 |
| 2027 | 228 | 798.000,00 | 255 | 892.500,00 |

A diferença de 87.500,00 em 2026 é calendário (um dia a mais por mês útil), não tributo. Por isso a
headline usa `deltaAnual`; a visão calendário serve para ver feriados e escala, não para comparar a reforma.

### Ponto de equilíbrio e recomendação (N4)

Cada ano ganha um `breakEven` e a resposta traz `breakEven` + `recomendacoes[]` do `anoAlvo` (padrão: o
próximo marco — 2027 para um baseline de 2026). O ponto de equilíbrio separa os dois lados:

| Campo | Fórmula | Leitura |
|---|---|---|
| `precoTeto` | `baseline.custoLiq ÷ (1 − creditoPct do ano)` | o preço máximo que mantém o custo líquido de hoje |
| `diariaTeto` | `precoTeto ÷ baseline.dias` | o mesmo teto em R$/dia |
| `variacaoPct` | `(precoTeto ÷ baseline.bruto − 1) × 100` | quanto a diária pode subir (ou precisa cair) |
| `precoPiso` | carga: `bruto × (1 − carga base) ÷ (1 − carga do ano)`; Simples: `bruto × (1 − DAS + insumos × (fator − 1)) ÷ (1 − DAS)` | o preço que preserva a receita do transportador |
| `gap` | `precoPiso − precoTeto` | positivo = não há faixa de acordo |
| `data` | `AAAA-01-01` | o marco que dispara o novo crédito |
| `transportador` | `bruto − carga` (ou `bruto − DAS`) hoje e no ano | o outro lado do “ganho” do preço travado |

As ações são `PAGAR_ATE`, `RENEGOCIAR`, `PROVISIONAR_CAIXA`, `TROCAR_REGIME`, `MANTER` e
`CONFERIR_DOCUMENTO`, todas com `valor`, `unidade`, `data`, `texto`, `impactoAnual` e `condicao`.
`TROCAR_REGIME` aparece quando o piso do transportador fica acima do teto da pagadora: aí o texto diz
“não há faixa de acordo” e abre o gap.

A ação de preço compara o teto com o preço que o cenário **efetivamente paga** (`cenario.bruto`), não
com o preço do baseline (AUD-026). Por isso: `NEGOCIADO` abaixo do teto recebe `PAGAR_ATE` (há espaço
até o teto sem passar do custo de hoje); `REPASSE` já no teto recebe `MANTER`; `TRAVADO` acima do teto
recebe `RENEGOCIAR`. O `impactoAnual` é sempre contra o custo de hoje, e o texto não diz “sobe” quando
o custo cai.

Aceite (19 dias, 3.500/dia, regular, Lucro Real, B2B, preço travado):

| Ano | `precoTeto` | `diariaTeto` | `variacaoPct` | Ação |
|---|---:|---:|---:|---|
| 2027 | 65.909,76 | 3.468,93 | −0,89% | `RENEGOCIAR` até 31/12/2026 |
| 2033 | 76.292,81 | 4.015,41 | +14,73% | `PAGAR_ATE` a partir de 2033-01-01 |

No Simples/DAS com `dasTotal = 12` e `insumos = 60`, 2033: `precoPiso = 73.176,91` acima do
`precoTeto = 67.857,14`; `gap = 5.319,77` e a recomendação é `TROCAR_REGIME` com “não há faixa de
acordo”. No repasse de 2033, `ΔCusto = 0` e `ΔCaixa = +9.792,81/mês`: a ação é `PROVISIONAR_CAIXA`.

**AUD-007.** O ganho de 2033 com preço travado é **hipótese de negociação**, não economia garantida. A
recomendação mostra os dois lados: o custo da pagadora cai R$ 85.785,00/ano, mas a receita do
transportador depois do tributo cai R$ 7.148,75/mês. O campo `condicao` diz “se o transportador aceitar
o preço travado” e o texto nunca chama o número de economia.

### Split payment como parâmetro de caixa (N6)

O split deixou de ser “a partir de 2027” e virou parâmetro do cenário:

| Campo | Valores | Regra |
|---|---|---|
| `splitPayment` | `AUTO` (padrão), `ATIVO`, `INATIVO` | `AUTO`: 2026/2027 inativos, 2028+ ativos para B2B; `ATIVO`: adesão facultativa em 2027+; `INATIVO`: sempre fora |
| `splitDataInicio` | `AAAA-MM-DD` | sobrescreve o modo: o ano/mês só entra se a data de pagamento for igual ou posterior |
| `splitAbrangencia` | `B2B` (padrão), `TODOS` | `TODOS` liga o `AUTO` também fora do B2B |

Cada linha traz o objeto `split`:

| Campo | Valor |
|---|---|
| `ativo` | se o split incide no ano/operação |
| `dataInicio` | data efetiva usada (`2027-01-01` no `ATIVO`, `2028-01-01` no `AUTO`) |
| `valorSegregado` | `CBS + IBS` do ano quando ativo; 0 quando inativo |
| `efeitoCusto` | sempre 0 — o tributo já está no bruto |
| `efeitoCaixaPagadora` | sempre 0 no total; o dinheiro muda de destinatário |
| `efeitoCaixaTransportador` | `−valorSegregado` |
| `efeitoCaixaFisco` | `+valorSegregado` |
| `comprovante` | “Exigir comprovante do PSP” |

O split **não muda** `desembolso`, `custoLiq` nem `creditoAproveitavel`; muda o caixa do
transportador e do Fisco. A identidade de caixa continua fechando:

```
caixaLiquidoTransportador + caixaFisco + terceiros = desembolso
```

Aceite (CT-e de 5.955,00, TDE, IRRF de 71,46):

| Ano | Modo | `split.ativo` | `valorSegregado` | `liquidoTransportador` | `caixaFisco` |
|---|---|---:|---:|---:|---:|
| 2026 | `ATIVO` | false | 0,00 | 5.883,54 | 71,46 |
| 2027 | `AUTO` | false | 0,00 | 5.883,54 | 71,46 |
| 2027 | `ATIVO` | true | 506,18 | 5.377,36 | 577,64 |
| 2028 | `AUTO` B2B | true | 506,18 | 5.377,36 | 577,64 |
| 2028 | `AUTO` B2C | false | 0,00 | 5.883,54 | 71,46 |

O `desembolso` é idêntico com o split ligado ou desligado; o líquido cai exatamente o valor
segregado. O motor Java passou a receber `splitPayment`, `splitDataInicio` e `splitAbrangencia` no
CT-e: o topo e o comparativo usam a mesma regra, e o `liquidoTransportador` do topo agora desconta o
split (AUD-002/AUD-003). A recomendação `CONFERIR_DOCUMENTO` passa a disparar com o split ativo.

### Pagadora no Simples/MEI e proporção por tributo (N7)

O regime da pagadora ganhou `SIMPLES` e `MEI`, e o crédito passou a ser aplicado **por tributo**:

| Regime | `creditaIcms` | `creditaPisCofins` | `creditaCbsIbs` |
|---|---:|---:|---:|
| `NAO_CUMULATIVO` (Lucro Real) | sim | sim | sim |
| `CUMULATIVO` (Lucro Presumido) | sim | não | sim |
| `SIMPLES` | não | não | não (padrão) |
| `MEI` | não | não | não |

`proporcaoTributada` (0–100, padrão 100) entra em cada tributo separadamente:

```
creditoAproveitavel_t = min(creditoPotencial_t × proporcaoTributada/100, destaque_t)
creditoAproveitavel   = Σ_t creditoAproveitavel_t
```

O baseline traz `detalheCredito` com `potencial`, `destaque`, `aproveitavel` e `limitado` por tributo.
`creditaCbsIbsSimples` (só para `SIMPLES`) libera o crédito do CBS/IBS destacado — nunca em 2026
(art. 348, III, “c”). B2C zera o crédito em qualquer regime.

Aceite (66.500,00, 19 dias, SP → BA, B2B):

| Cenário | 2026 | 2027 |
|---|---:|---:|
| Lucro Real | 10.806,25 (16,25%) | 10.307,50 (15,5%) |
| Lucro Presumido | 4.655,00 (7,0%) | 10.307,50 (15,5%) |
| Simples | 0,00 | 0,00 |
| MEI | 0,00 | 0,00 |
| Lucro Real com 50% | 5.403,13 (8,125%) | — |
| Lucro Presumido com 50% | 2.327,50 (3,5%) | — |

O custo do Lucro Real com 50% é 61.096,87. O Presumido de 2027 credita **15,5%** (ICMS 7% +
CBS/IBS 8,5%), não 7,0% — correção do AUD-008. O Simples com `creditaCbsIbsSimples` credita
5.652,50 em 2027.

### Interface do norte (N8)

A página inicial passou a ser **Diferença vs. hoje**, não o custo absoluto:

| Elemento | Conteúdo | Fonte |
|---|---|---|
| `#heroLabel` | “Diferença vs. hoje · {mês} de {ano}” | `anos[].delta` |
| `#heroValue` | `+R$ 498,75` ou `−R$ 7.148,75` | `delta.custo` |
| `#heroMeta` | “Hoje R$ … · Cenário R$ … · {dias} úteis” | baseline + linha |
| `#deltaCusto` / `#deltaCaixa` / `#deltaCredito` | os três deltas, com sinal | `delta.*` |
| `#recomendacao` | ação com valor e data | `recomendacoes[]` |
| `#serieChart` / `#serieTable` | 8 anos, ΔCusto/ΔCaixa/ΔCrédito/preço-teto | `anos[]` |

O hero mostra o delta **com sinal**; positivo é custo maior (laranja), negativo é custo menor
(verde). O absoluto aparece ao lado, em “Hoje” e “Cenário”. O crédito e o caixa ficam em cartões
próprios. A recomendação usa o primeiro item de `recomendacoes[]`; se o texto não tiver prazo, a UI
prefixa “Até {data}”.

A navegação “Calculadora” virou “Norte” (as 4 abas continuam). O formulário ganhou
`tipoTransportador` (TDE/TAC/Simples/MEI, filtrado pelo perfil; o MEI deixa de ser obrigado a reter
como TAC), `regimePagadora` com os quatro regimes e o campo “Operações tributadas (%)”, que também
alimenta o cálculo antigo (`/api/perfis/calcular`). O rodapé passou a dizer “não substitui a apuração
fiscal” e o Comparador deixou de tratar o valor como definitivo.

Aceite (novembro/2027, 3.500/dia, Lucro Real, baseline de 2026 com 19 dias): hero `+R$ 498,75`;
caixa `R$ 0,00`; crédito `−R$ 498,75`; recomendação com “até” e `31/12/2026`. O cenário usa 19 dias
para comparar o mesmo serviço; os 20 dias úteis de novembro/2027 aparecem no aviso. Em 2033:
hero `−R$ 7.148,75` e recomendação `PAGAR_ATE` com “2033-01-01”. Nenhuma tela promete resultado
definitivo, crédito assegurado nem split obrigatório em 2027.

### Proveniência e selos de certeza (N9)

Cada linha de `serie[]` e cada bloco da resposta passa a declarar `certeza`, `naturezaNumero`,
`fonte` e `nota`:

| Campo | Valores | Onde |
|---|---|---|
| `certeza` | `LEI`, `REFERENCIA`, `PREMISSA` | linha da série, baseline, blocos |
| `naturezaNumero` | `OFICIAL`, `DERIVADO`, `ESTIMATIVA` | linha, retenções, split, break-even |
| `fonte` | `{id, titulo, url, acesso}` | todo bloco publicado |
| `nota` | texto curto | explica a ressalva |

Classificação:

- **2026 = `LEI`** (`OFICIAL`): ICMS interestadual (Resolução do Senado 22/1989), PIS/COFINS
  (Leis 10.637/2002 e 10.833/2003) e fase de teste da CBS/IBS (LC 214/2025, art. 348).
- **2027–2033 = `REFERENCIA`** (`ESTIMATIVA`): alíquota de referência; o Senado fixa a definitiva e o
  delta pode mudar.
- **Diária, dias, rota, regime, proporção e data do split = `PREMISSA`**: vêm do contrato e da
  política da empresa (`fonte: CONTRATO`, sem URL).
- **Retenções = `LEI`**: IRRF de 1,2% (IN RFB 1.234/2012) para TDE/Simples/MEI e, no TAC, IRRF pela
  tabela progressiva sobre 10% (RIR/2018), INSS de 11% sobre 20% (Lei 8.212/1991) e SEST/SENAT de
  2,5% sobre 20% (Lei 8.706/1993).
- **Split = `PREMISSA`**: 2027 facultativo e obrigatório para B2B em 2028 (RFB); a data é premissa.
- **Break-even e recomendações = `PREMISSA`/`DERIVADO`**: preço-teto é hipótese de negociação, não
  cotação de mercado nem ganho garantido.

`FONTES` em `app/norte.js` referencia os IDs de `docs/especialista-custos-transportes/01-fontes.md`.
`TABELA_TRANSICAO` em `app/domain.js` ganhou `natureza` por ano (`LEI` em 2026, `REFERENCIA` de
2027 a 2033).

Na UI, o selo aparece no hero, nos três cartões de delta, na recomendação, na coluna “Certeza” da
série e no bloco “O que é lei, referência e premissa”, que lista custo, crédito, retenções, split e
preço-teto com a fonte. A classe é `selo-lei`, `selo-referencia` ou `selo-premissa`; o `title` traz
a fonte e a nota.

### Textos e promessas (N11)

A varredura de `app/public/**`, `app/public/legado/**`, `docs/frete.md`, `docs/produto.md` e `README`
removeu as promessas que a apuração não sustenta:

- o título do legado deixou de prometer custo definitivo; agora é “custo do frete pós-crédito”;
- “cálculo real” no Simples virou “cálculo pelo PGDAS” (é o cálculo com as alíquotas informadas, não
  uma apuração definitiva);
- “motor oficial” passou a “motor de CBS/IBS” ou “CBS/IBS pelo motor” onde o texto podia sugerir que
  ICMS/PIS/COFINS e crédito também vinham do motor;
- “projeção oficial do frete” virou “projeção do motor do regime regular”;
- o rodapé mantém: “CBS/IBS apurados pelo motor oficial; ICMS/PIS/COFINS, crédito, retenções e split
  conforme premissas; não substitui a apuração fiscal”.

O critério C21 da auditoria (texto proibido) passa a ter zero ocorrências nas telas e na documentação
do produto. Os relatórios de pesquisa em `docs/especialista-*` continuam citando os termos entre
aspas porque analisam os erros que o produto corrigiu.
