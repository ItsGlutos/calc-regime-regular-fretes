# 07 — Diagnóstico do produto e projeção do pagamento

**Rodada:** 29/11/2026
**Pergunta do dono do produto:** “A calculadora hoje consegue auxiliar na projeção dos valores a serem apurados no pagamento? Justifique.”
**Escopo lido:** `README.md`, `app/` (incluindo `public/`), `docs/perfis.md`, `docs/frete.md`, `docs/produto.md`, `docs/especialista-fiscal/`, `scripts/`, `src/main/java/.../frete/`, `src/test/`, `desktop/` e os documentos 01 a 06 desta pasta.
**Método:** leitura do código e dos documentos; execução de contas do calendário e do perfil com Node; pesquisa em fontes oficiais e imprensa especializada; validação cruzada do que virou número.

---

## 1. Resposta curta

1. **A calculadora Node é boa para projetar custo e crédito, não para projetar pagamento.** Ela responde “quanto este frete custa depois do crédito” e “quanto crédito eu tenho”, com CBS/IBS apurado pelos motores oficiais. Ela não responde “quanto eu pago ao transportador, o que retenho e quando”.
2. **O único módulo que tenta responder o pagamento é o CT-e do motor Java** (`POST /api/calculadora/frete/cte/pagamento`). Ele monta composição, tributos, retenções, crédito e comparativo. Mas as **bases das retenções estão erradas**: IRRF de TDE a 1,5% (a tabela oficial é 1,2%), INSS de TAC a 11% sobre o frete cheio (a base legal é 20%) e SEST/SENAT a 2,5% sobre o frete cheio (a base é 20%). No exemplo de R$ 5.955,00, o app retém R$ 893,26 de um TAC; o correto é R$ 160,79.
3. **O split payment não é calculado como pagamento.** O Node não tem split. O Java só devolve um campo comparativo `valorSplitPayment` e um `liquidoTransportador` que, no comparativo, desconta o split; o topo da resposta não desconta. Além disso, a data “2027” está desatualizada: a Receita informou em agosto de 2026 que a obrigatoriedade entre empresas deve começar em **2028**, com 2027 facultativo/gradual.
4. **O produto tem uma base fiscal sólida no CBS/IBS e uma base frágil no “resto do pagamento”.** O que é oficial: o destaque de CBS/IBS pelos motores da Receita. O que é premissa: diária, dias, rota, regime, alíquotas de 2027–2033, crédito integral de ICMS/PIS/COFINS, ICMS interno de 18%, ausência de ICMS 4%/FECP, ausência de retenções e de despesas acessórias.
5. **Sem testes do módulo de frete, os erros acima não são detectados.** Não há teste automatizado de `CtePagamentoService`, de `creditosDoPagador`, de `calcularPerfil` nem de `construirHorizonte`. O script `teste-api-frete.mjs` imprime valores, mas não tem asserção: ele não falha quando o número está errado.

---

## 2. O que já estava coberto e o que é novo nesta rodada

### 2.1 Já coberto pelos documentos anteriores

- Faixas de diária por tipo de veículo e sua derivação do piso ANTT de 16/07/2026, com a escala de capacidade `(t/27)^0,55` (`03-diarias-de-mercado.md`, `referencias-diaria.json`).
- Dias faturáveis (22 base, 20 conservador, 24 otimista), calendário de 2026/2027, feriados nacionais, EC 141/2026 e o efeito do 6×1 (`02-dias-e-jornada.md`, `docs/perfis.md`).
- Regra de crédito por regime do transportador e da pagadora, 2026 sem CBS/IBS, B2B/B2C (`04-modelo-de-calculo.md`, `app/domain.js`).
- Limites do produto: não calcula piso ANTT, não corrige inflação, não modela ICMS-ST nem retenções (`docs/perfis.md` §9); diagnóstico de 31 lacunas do produto (`docs/produto.md`).
- A data do split payment já havia sido questionada pelo especialista fiscal: “a LC não fixa data; 2027 é premissa” (`docs/especialista-fiscal/01-validacao.md`, item 6).

### 2.2 Novo nesta rodada

- **Correção das bases de retenção**: IRRF de TDE 1,2%, IRRF de TAC sobre 10% com tabela progressiva, INSS de TAC 11% sobre 20%, SEST/SENAT 2,5% sobre 20%. Nenhum documento anterior tinha essa conta; o documento fiscal até classificou o IRRF de 1,5% como “confere”.
- **Atualização do split**: 2028 obrigatório entre empresas, 2027 facultativo/gradual, conforme a Receita em agosto de 2026.
- **Separação explícita entre “custo líquido” e “valor pago”**: a calculadora mostra o primeiro; o segundo depende de retenções, vale-pedágio, descontos, multas, juros e momento do pagamento.
- **Mapa de cobertura de teste**: o que é testado, o que é apenas “verificado em runtime” e o que não tem teste nenhum.
- **Novas lacunas de produto**: pagadora no Simples, ranking não normalizado por dias/rota, cenário salvo sem ano/regime da pagadora, `UTEIS_SABADO` sem virada de data, um único percentual do PGDAS aceito no perfil.

---

## 3. Entrega 1 — Relatório das utilidades do projeto

### 3.1 Mapa tela a tela / módulo a módulo

| # | Utilidade | O que faz | Para quem serve | O que **não** faz (limite declarado) | Cobertura de teste/verificação |
|---|---|---|---|---|---|
| 1 | **Motor do regime regular** (`8080`) | Apura CBS/IBS de um item de CT-e (NBS `105011220`, CST `000`, cClassTrib `000001`), com base, reduções, memória e XML. | Desenvolvedor, contador, auditor. | Um item por operação; não apura créditos de entradas; não substitui a apuração fiscal. | Testes Java do motor oficial (não do frete) e testes de integração do projeto; o módulo de frete não tem teste próprio. |
| 2 | **Motor do Simples Nacional** (`8082`) | Apura o CBS/IBS do CT-e `tpDoc 57`, `CRT 1`, atividade `05` (Anexo III), com as alíquotas efetivas do PGDAS. | Transportador optante e pagador que quer simular o crédito do DAS. | Só tem tabelas a partir de 2027; não calcula o DAS total; não modela o Simples híbrido. | Testes do repositório oficial incorporado; o app só verifica a resposta em runtime. |
| 3 | **Projeção anual do frete** (Java, `POST /api/calculadora/frete/projecao`) | Compõe ICMS, PIS/COFINS, ISS, CBS e IBS de 2025 a 2034; usa a calculadora oficial para CBS/IBS; devolve notas por etapa e memória. | Planejamento tributário e negociação de contrato. | Dias úteis **sem feriados**; não modela créditos de entradas; não modela ICMS 4% para importados, FECP ou benefícios estaduais; 2027–2033 são alíquotas de referência. | `scripts/teste-api-frete.mjs` imprime os resultados; **não há asserção**. |
| 4 | **Pagamento de CT-e** (Java, `POST /api/calculadora/frete/cte/pagamento`) | Monta a composição do documento (frete-peso, frete-valor, GRIS, pedágio, taxas, outros, desconto, vale-pedágio), tributos, retenções, crédito da pagadora e comparativo 2026/2027/2029/2033. | Contas a pagar, conferência de CT-e, negociação. | Não lê XML; não consulta SEFAZ/MDF-e/RNTRC/CIOT; não modela ICMS-ST, ICMS 4%, FECP, seguro, cancelamento, multa, juros; **retenções com bases erradas**; split só como campo comparativo. | **Nenhum teste automatizado** do serviço; o script de contrato só imprime os valores. |
| 5 | **Produto e contrato** (Java, `GET /api/calculadora/frete/produto` e `/anexo`) | Diagnóstico de 31 lacunas em 5 dimensões e 12 cláusulas de anexo tributário em markdown. | Dono do produto, jurídico, compras. | É diagnóstico e minuta; não executa cláusula, não integra ERP, não gera título. | `scripts/teste-api-frete.mjs` imprime totais; sem asserção. |
| 6 | **`POST /api/simular`** (Node) | Calcula um frete: perfil, ano, rota, regime da pagadora, B2B/B2C, alíquotas do PGDAS; devolve crédito, custo líquido, memória, premissas, avisos e resposta bruta do motor. | Usuário que quer o custo de um frete específico. | Não calcula retenções, vale-pedágio, pedágio, seguro, TDE, ICMS-ST, multa, juros, desconto ou momento de pagamento; não lê CT-e. | `scripts/verificar-app.mjs` (runtime, CDP); sem teste unitário. |
| 7 | **`POST /api/reforma`** (Node) | Série 2025–2033 com carga, crédito, custo líquido, composição e benchmark; usa a projeção oficial. | Comparar “antes e depois” da reforma. | Se a projeção não existir, devolve série só de CBS/IBS e **não decompõe ICMS/PIS/COFINS**; o custo líquido fica inflado e só um aviso explica. | `scripts/verificar-app.mjs` cobre a linha do tempo no runtime. |
| 8 | **`POST /api/pagador`** (Node) | Horizonte “hoje → amanhã”: preço travado, preço de equilíbrio, piso do transportador, benchmark, preço-teto e ações. | Negociação de contrato e orçamento. | É aritmética de cenário; não é pagamento; no Simples/DAS o piso é estimado por fórmula e só existe com `dasTotal` e `insumos`. | `scripts/verificar-horizonte.mjs` (runtime, CDP). |
| 9 | **`POST /api/comparar`** (Node) | Compara até 3 transportadoras no mesmo trecho/ano, ordena por custo líquido e calcula preço de equilíbrio. | Decisão de contratação. | Não compara qualidade, prazo, seguro ou nível de serviço; assume o mesmo trecho e a mesma operação. | `scripts/verificar-app.mjs` cobre o comparador no runtime. |
| 10 | **Perfis salvos** (`GET/POST/PUT/DELETE /api/perfis`) | Guarda nome, diária, tipo de veículo, UFs, regime, modo de dias, alíquotas do PGDAS, DAS, B2B/B2C e observação; limite de 30 perfis. | Usuário que quer reutilizar um transportador. | **Não guarda ano, competência nem regime da pagadora**; não é um histórico de simulações. | `scripts/verificar-perfis.mjs` cobre criação, edição, exclusão e ranking no runtime. |
| 11 | **`POST /api/perfis/calcular`** | Transforma diária em bruto, crédito e custo líquido mês a mês e ano a ano (2026–2033), com calendário e diária-teto. | Usuário da tela Calculadora. | Depende da projeção do motor; não corrige a diária por inflação; não modela retenções. | `scripts/verificar-perfis.mjs` cobre novembro/2026, troca de mês, faixa e botão “usar na simulação”. |
| 12 | **`POST /api/perfis/comparar`** | Ranking por tipo de veículo, com diferença anual/mensal e economia entre extremos. | Usuário que compara carretas, tocos etc. | Agrupa **só por tipo**; não normaliza por dias, rota ou tipo de operação; um perfil 6×1 pode parecer mais caro só porque trabalha mais dias. | `scripts/verificar-perfis.mjs` cobre o ranking no runtime. |
| 13 | **Tela Calculadora** | Diária, base de dias, competência, regime, B2B/B2C, cartão de custo líquido, composição do crédito, gráfico mensal e botão salvar. | Pagador do frete. | Não mostra retenções, valor pago ao transportador, vale-pedágio, split ou vencimento; “salvar” grava um perfil, não a simulação. | `scripts/verificar-app.mjs` e `verificar-perfis.mjs`. |
| 14 | **Tela Horizonte** | Quatro marcos (2026, 2027, 2029, 2033), crédito efetivo, líquido por R$ 100 mil e variação contra 2026. | Diretoria, compras e orçamento. | Só quatro marcos; não mostra o fluxo de caixa do split; não mostra retenções. | `scripts/verificar-horizonte.mjs`. |
| 15 | **Tela Comparador** | Três transportadoras no mesmo trecho, barra bruto/líquido e leitura de por que a diária mais barata pode custar mais. | Compras e negociação. | Mesmo trecho/operação; não pondera qualidade, prazo, avaria ou seguro. | `scripts/verificar-app.mjs`. |
| 16 | **Tela Memória** | Recibo do mês, premissas, memória do motor, resposta bruta e exportação JSON. | Auditoria e conferência. | Não versiona a regra por documento; não guarda trilha de auditoria; a exportação é um retrato, não um livro. | `scripts/verificar-app.mjs` e `verificar-ui.mjs` (Java). |
| 17 | **Exportação JSON** | Baixa cenário, comparador e memória em um arquivo. | Compartilhar análise e arquivar. | Não é assinada, não tem hash, não é escrituração. | Verificação de runtime; sem teste de conteúdo. |
| 18 | **App desktop** (Avalonia) | Calculadora, comparador, horizonte e memória em app instalável; dados de demonstração; 32 testes do Core. | Usuário Windows sem ambiente Java/Node. | **Não usa os motores oficiais** nesta fase; o cronograma e as regras são reproduzidos localmente; não tem retenções. | `desktop.yml` roda build e 32 testes do Core; não testa o motor oficial. |
| 19 | **Scripts de verificação** | `verificar-app`, `verificar-horizonte`, `verificar-perfis`, `verificar-ui`, `capturar*`, `teste-api-frete`. | Time de desenvolvimento. | Dependem de app, motores e navegador no ar; `teste-api-frete` não tem asserção; não rodam em CI do Node. | Eles são a verificação; não são testes unitários. |
| 20 | **Testes Java** | Muitos testes de integração/unitários do motor oficial (bases, CST, cClassTrib, XML etc.). | Time do motor. | **Nenhum teste de `FreteProjecaoService`, `CtePagamentoService`, `ProdutoFreteService` ou `TransicaoTributariaService`**; busca por “Frete/Cte” em `src/test/java` não retorna classe. | `publish-jacoco-report.yml` roda `mvn verify`; a cobertura de frete é zero. |

### 3.2 O que está coberto por teste ou verificação

- **Calendário e perfis:** `scripts/verificar-perfis.mjs` confere novembro/2026 com 19 dias úteis, bruto, crédito e líquido, troca de mês, CRUD, preenchimento por tipo de veículo, aviso de faixa, ranking e “usar na simulação”.
- **Calculadora e comparador:** `scripts/verificar-app.mjs` cobre carga, comparador, PGDAS 2027 e troca de ano/perfil.
- **Horizonte:** `scripts/verificar-horizonte.mjs` confere R$ 8.375,00 de líquido em 2026, o preço de equilíbrio e o piso de R$ 11.472,60 em 2033, com líquido invariante.
- **Interface Java do frete:** `scripts/verificar-ui.mjs` testa cliques, periodicidade, UF, memória e erros de JS.
- **Desktop:** 32 testes do Core (cronograma, formatação pt-BR e comparador) no CI `desktop.yml`.
- **Motor oficial:** a suíte Java existente cobre o cálculo de CBS/IBS, CST/cClassTrib, XML e bases; não cobre a camada de frete.

### 3.3 O que **não** está coberto

- **Retenções:** nenhum teste; nenhuma asserção de IRRF/INSS/SEST/SENAT.
- **Split payment:** nenhum teste; nenhum cálculo de segregação, data, PSP ou comprovante.
- **Crédito do pagador:** `creditosDoPagador` não tem teste unitário; os cenários 2026, B2C, Simples híbrido, Lucro Presumido e pagadora Simples não têm regressão.
- **Perfil:** `calcularPerfil`, `diasNoMes`, `diariaTeto`, `montarAlertas` e `normalizarPerfil` não têm teste unitário.
- **Falha da projeção:** o fallback de `/api/reforma` (série só de CBS/IBS) não tem teste de consistência do custo líquido.
- **Persistência:** `perfis-store.js` não tem teste de corrupção, escrita atômica ou concorrência; só a verificação manual.
- **CI do Node:** não há workflow que rode `verificar-*`; os scripts são locais.
- **Pagadora no Simples:** não há caso de teste porque o modelo nem oferece essa opção.

---

## 4. Entrega 2 — Observações e pontos a adicionar/corrigir

### 4.1 Prioridade alta

| ID | Ponto | Gravidade | Evidência (arquivo/trecho) | Correção proposta |
|---|---|---|---|---|
| **A1** | **IRRF de TDE a 1,5%** | **Alta** | `src/main/java/.../CtePagamentoService.java:58` (`ALIQUOTA_IRRF = 1.50`); `docs/frete.md:322`; `docs/especialista-fiscal/01-validacao.md:120` diz “confere”. | Trocar para **1,2%** (IN RFB 1.234/2012, Anexo I, código 6147) e criar teste de regressão. No exemplo de R$ 5.955,00: R$ 71,46, não R$ 89,33. |
| **A2** | **INSS de TAC sobre o frete cheio** | **Alta** | `CtePagamentoService.java:59` e `235-236` aplicam 11% sobre `base`. | Aplicar **11% sobre 20% do frete** (Lei 8.212/1991, art. 28, § 11) = 2,2%. No exemplo: R$ 131,01, não R$ 655,05. |
| **A3** | **SEST/SENAT de TAC sobre o frete cheio** | **Alta** | `CtePagamentoService.java:60` e `241-242` aplicam 2,5% sobre `base`. | Aplicar **2,5% sobre 20% do frete** (Lei 8.706/1993, art. 7º, II) = 0,5%. No exemplo: R$ 29,78, não R$ 148,88. |
| **A4** | **IRRF de TAC a 1,5% flat** | **Alta** | `CtePagamentoService.java:229-230` aplica 1,5% sobre a base cheia. | Aplicar a **tabela progressiva mensal sobre 10% do frete** (Decreto 9.580/2018, art. 686, I). No exemplo de R$ 5.955,00, a base é R$ 595,50 e o IRRF é zero. |
| **A5** | **Total de retenções de TAC** | **Alta** | Soma de A1–A4: `docs/frete.md:335` mostra R$ 893,26 e líquido R$ 5.061,74. | Recalcular: **R$ 160,79** de retenções e **R$ 5.794,21** de líquido. A diferença de R$ 732,47 por CT-e é o erro mais caro do produto. |
| **A6** | **Split payment tratado como fato em 2027** | **Alta** (caixa/contrato) | `docs/frete.md:352`; `docs/produto.md:45` e `125`; `CtePagamentoService.java:500` e `650`. | Tratar como **parâmetro**: `splitPayment` ligado/desligado e data; default **2028** para B2B, com 2027 facultativo/gradual. Não descontar o split do líquido do transportador sem essa premissa. |
| **A7** | **Memória diz que todo o destaque é aproveitado em 2026** | **Alta** (texto enganoso) | `app/domain.js:491` zera `creditoPerdido` em 2026; `app/server.js:589-598` então mostra “Todo o destaque do documento é aproveitado pelo pagador”. | Em 2026, mostrar “o destaque de 1% é compensado pelo transportador e **não** é crédito do adquirente”; não usar a frase “todo o destaque”. Separar “crédito do ano” de “destaque do documento”. |
| **A8** | **Nenhum teste do módulo de frete** | **Alta** | `src/test/java` não tem classe com “Frete”/“Cte”; `app/package.json` não tem script de teste; `scripts/teste-api-frete.mjs` só imprime. | Criar testes unitários para `CtePagamentoService`, `creditosDoPagador`, `calcularPerfil`, `construirHorizonte` e `diasNoMes`; transformar o script de contrato em teste com asserções. |
| **A9** | **Pagadora no Simples não existe** | **Alta** (público-alvo) | `app/domain.js:253-270` só tem `NAO_CUMULATIVO` e `CUMULATIVO`; `creditosDoPagador` credita ICMS/PIS para os dois. | Incluir “pagadora Simples/MEI” com crédito zero (ou o crédito que a lei permitir) e avisar que o ICMS/PIS/COFINS não é creditável por quem não é contribuinte. |
| **A10** | **Crédito integral de ICMS/PIS/COFINS sem proporção** | **Alta** (premissa) | `domain.js:316-320`: ICMS = 100% do destaque; PIS/COFINS = 100% se não cumulativo. | Perguntar se o frete é insumo/despesa da operação tributada e se a pagadora é contribuinte; aplicar a proporção de operações tributadas. Sem isso, o custo líquido pode estar subestimado. |

### 4.2 Prioridade média

| ID | Ponto | Gravidade | Evidência | Correção |
|---|---|---|---|---|
| **B1** | **Cenário salvo não guarda ano, competência nem regime da pagadora** | Média | `app/public/app.js:1168-1181`: o corpo do “Salvar” só envia nome, diária, UFs, perfil, veículo, modo de dias, PGDAS, DAS e B2B/B2C. | Salvar `ano`, `mes` e `regimePagadora` no perfil ou criar “simulação salva” separada do “perfil do transportador”. |
| **B2** | **`UTEIS_SABADO` não tem virada de data** | Média | `app/perfis.js:42-47` descreve a extinção do 6×1; `app/perfis.js:807-814` só alerta `FIXO > 26`. `UTEIS_SABADO` não gera alerta. | A partir de 16/12/2026, bloquear ou alertar o modo para motorista empregado; manter livre para autônomo/MEI com confirmação explícita. |
| **B3** | **Perfil aceita só uma alíquota do PGDAS** | Média | `app/perfis.js:335-341` valida CBS e IBS independentes; `creditoDoSimples` soma o que existir. `/api/simular` exige as duas (`server.js:197-199`). | Exigir as duas no perfil, como na simulação, ou tratar uma ausente como estimativa e avisar. |
| **B4** | **Crédito zero de 2026 é afirmado como texto de lei** | Média | `domain.js:480-488`; `docs/frete.md:495`; o art. 348 não diz literalmente “não gera crédito”. | Manter 0% como premissa conservadora e trocar o texto por “premissa: não apropriar em 2026; o art. 348 disciplina a compensação e a dispensa de recolhimento”. |
| **B5** | **Carga de 2026 divergente entre Node e Java** | Média | Node: `server.js:1135` usa `totalEfetivo` (16,25%); Java: `CtePagamentoService` soma `totalTributos` (17,25%). | Rotular “carga efetiva” e “carga destacada” em toda a interface; não usar “carga” sem adjetivo. |
| **B6** | **Tabela do pagamento não fecha** | Média | `docs/frete.md:321-325`: 5.955,00 − 89,33 = 5.865,67; + 320,00 = 6.185,67, mas a tabela diz 6.275,00. | Mostrar três linhas: líquido ao transportador, retenção recolhida pela pagadora, desembolso total; ou rotular 6.275,00 como “bruto + vale-pedágio”. |
| **B7** | **Dois líquidos no CT-e** | Média | `CtePagamentoService.java:524` desconta o split no comparativo; o topo (`liquidoTransportador`) não desconta. O documento fiscal já registrou. | Um único campo `liquidoTransportador`, com o split e as retenções explícitos; um `desembolsoTotal` separado. |
| **B8** | **Fallback de `/api/reforma` infla o custo líquido** | Média | `server.js:1141-1149`: sem projeção, `carga = cbsIbs` e `credito = cbsIbs`; o ICMS/PIS/COFINS não entra. | Se a projeção falhar, não publicar “custo líquido” como se fosse comparável; publicar só “CBS/IBS” e marcar o ano como indisponível para o total. |
| **B9** | **ICMS interno padrão de 18%** | Média | `docs/frete.md:218`; `domain.js:737-738` avisa que o ICMS interno varia por UF. | Pedir a alíquota interna da UF ou usar tabela por UF; o default de 18% é premissa, não regra. |
| **B10** | **Ranking não normaliza por dias/rota/operação** | Média | `server.js:1786-1812` agrupa só por `tipoVeiculo`; `calcularPerfil` devolve líquido **anual**. | Normalizar por dia ou por mês; agrupar por tipo **e** rota **e** B2B/B2C; ou avisar que o ranking é “custo anual do serviço”, não eficiência. |
| **B11** | **Simples com PGDAS usa o destaque do motor regular como “teto”** | Média | `server.js:301-343` chama o motor regular para o Simples/DAS sem PGDAS; `avaliarCredito` limita a estimativa ao destaque. | Deixar claro que o “teto” é uma referência do regime regular, não o destaque do DAS; no perfil, usar a alíquota do PGDAS ou a faixa setorial, sem exibir 8,5%/27% como se fosse o documento do Simples. |
| **B12** | **Texto “Compare o custo real”** | Média (promessa) | `app/public/index.html:404-405`. | Trocar por “Compare o custo estimado depois do crédito”; “real” sugere apuração definitiva. |
| **B13** | **Rodapé “valores calculados pelo motor oficial”** | Média (promessa) | `app/public/index.html:324`; `app/public/app.js:697`. | Dizer “CBS/IBS apurados pelo motor oficial; ICMS/PIS/COFINS e crédito conforme premissas”. Incluir “não substitui a apuração fiscal” no rodapé, não só na memória. |

### 4.3 Prioridade baixa

| ID | Ponto | Gravidade | Evidência | Correção |
|---|---|---|---|---|
| **C1** | Caminho estático usa `startsWith(PUBLICO)` sem separador | Baixa | `server.js:1887-1888`. | Usar `path.relative` ou `startsWith(PUBLICO + path.sep)`. App local, risco baixo. |
| **C2** | `restaurarExemplos` devolve a lista antiga | Baixa | `perfis-store.js:181-186`. | Retornar `perfisDeExemplo()` ou reler após gravar; o servidor já relê, então o impacto é nulo hoje. |
| **C3** | `totais.das` é 0, não `null`, quando não há DAS | Baixa | `perfis.js:554-562`. | Usar `null` para “não informado” e 0 para “informado e zero”. |
| **C4** | Não há bloqueio de diária acima de 20× a base | Baixa | `perfis.js:784-804` só alerta acima do máximo; `LIMITES.diaria.max` é R$ 100.000. | Adicionar bloqueio de plausibilidade (ex.: 20× a base) para evitar erro de digitação. |
| **C5** | Diagnóstico de produto pode estar desatualizado | Baixa | `docs/produto.md:54` fala em 31 itens (9/6/16); o serviço calcula dinamicamente. | Rodar `GET /api/calculadora/frete/produto` e atualizar os números do documento. |
| **C6** | Perfil não tem ano de referência | Baixa/Média | `docs/perfis.md` §1 não lista ano; `docs/especialista-custos-transportes/06` §3.3 recomendava ano. | Incluir `anoReferencia` no perfil ou deixar claro que o ano é escolhido a cada cálculo. |

---

## 5. Entrega 3 — A pergunta central

### 5.1 Tese

**Sim, para projetar custo e crédito. Não, para projetar o valor a ser pago.** A calculadora acerta o que se propõe a fazer — apurar CBS/IBS pelos motores oficiais e aplicar a regra de crédito do regime —, mas o “pagamento” é um conceito maior: valor pactuado, parcelas do CT-e, retenções, vale-pedágio, descontos, multas, juros, split e momento de caixa. Nada disso está fechado no Node; o Java tenta, mas erra as bases de retenção.

### 5.2 O que ela projeta com base normativa sólida

| Item | Base | Qualidade |
|---|---|---|
| Destaque de CBS/IBS de um item de CT-e | Motor oficial da Receita (regime regular) e motor do Simples; NBS `105011220`, CST `000`, cClassTrib `000001` | **Alta** — é a própria calculadora oficial. |
| Alíquota de ICMS interestadual | Resolução do Senado nº 22/1989 (7% ou 12%) | **Alta** para a alíquota; o crédito é premissa. |
| PIS/COFINS até 2026 | 1,65% + 7,60% (não cumulativo) ou 0% (cumulativo) | **Alta** para a alíquota; o crédito depende do regime e do uso. |
| Crédito do Simples/DAS | Destaque apurado pelo motor do Simples com as alíquotas do PGDAS | **Alta** quando as alíquotas são informadas; estimativa quando não. |
| Limite do MEI caminhoneiro | LC 123/2006, art. 18-F (R$ 251.600,00/ano) | **Alta**. |
| Feriados nacionais e dias úteis | Leis 662/1949, 6.802/1980, 14.759/2023; cálculo da Páscoa | **Alta** para feriados nacionais; não cobre estaduais/municipais. |

### 5.3 O que ela projeta por premissa do usuário

- Diária, dias faturáveis, rota, regime do transportador, regime da pagadora, B2B/B2C, alíquotas do PGDAS, DAS total e parcela de insumos.
- ICMS interno de 18% quando a operação é interna (varia por UF).
- Alíquotas de 2027–2033 (referência sujeita à fixação pelo Senado).
- Crédito integral de ICMS/PIS/COFINS/CBS/IBS, sem proporção por operação tributada.
- Faixas de diária derivadas do piso ANTT, não cotações de mercado.
- Ausência de ICMS 4% para importados, FECP, benefícios estaduais, feriados locais e reajuste de contrato.

### 5.4 O que ela **não** projeta

- **Valor do frete pactuado** além de `diária × dias`: não há tabela de frete, R$/km, peso, cubagem, ad valorem, GRIS, taxas de coleta e entrega, seguro, pedágio, estadia, reentrega, cancelamento, multa, juros ou desconto.
- **Retenções na fonte**: o Node não calcula IRRF, INSS, SEST/SENAT, CSLL/COFINS/PIS, ISS ou contribuições; o Java calcula, mas com bases erradas e sem MEI/Simples/cooperativas.
- **ICMS-ST**: não há ICMS-ST no CT-e de transporte; a ST da mercadoria é apurada na NF-e pelo vendedor/remetente. O app não modela a ST da mercadoria — o que é correto para o CT-e, mas não serve para conferir a NF-e.
- **Split payment**: não há segregação, PSP, comprovante, data de repasse ou conciliação; o Java só devolve um campo comparativo.
- **Momento de pagamento**: não há data de vencimento, prazo, fluxo de caixa, juros, multa ou crédito condicionado à extinção do débito.
- **Documento real**: não lê XML, não valida chave/SEFAZ, não consulta MDF-e/RNTRC/CIOT, não concilia com a tabela de frete.
- **Apuração fiscal**: não gera guia, não escritura crédito, não substitui o contador.

### 5.5 Exemplo 1 — do bruto ao crédito (e por que R$ 845 não é “o pagamento”)

Cenário do próprio app: frete de **R$ 1.000,00**, SP → BA, 2027, transportador do regime regular, B2B, Lucro Real.

| Passo | Valor | Leitura |
|---|---:|---|
| Frete bruto (preço pactuado) | R$ 1.000,00 | O que o contrato diz. |
| ICMS 7% | R$ 70,00 | Destacado no CT-e; creditável pelo tomador. |
| CBS 8,40% | R$ 84,00 | Apurada pelo motor oficial. |
| IBS 0,10% | R$ 1,00 | Apurada pelo motor oficial. |
| **Crédito total** | **R$ 155,00 (15,50%)** | ICMS + CBS + IBS. |
| **Custo líquido** | **R$ 845,00** | 1.000 − 155. É o número que o app mostra. |
| IRRF de TDE (1,2%) | R$ 12,00 | Retido pela pagadora; não é custo, é antecipação. |
| **Líquido ao transportador** | **R$ 988,00** | 1.000 − 12. O app **não** mostra este número no fluxo Node. |
| **Desembolso da pagadora** | **R$ 1.000,00** | 988 ao transportador + 12 de IRRF; o crédito de 155 é recuperado na apuração, não no pagamento. |

**Leitura:** o “custo líquido” de R$ 845,00 é econômico, não caixa. Se o pagador olhar só esse número, pode achar que paga R$ 845,00 ao transportador; paga R$ 988,00 (TDE), e o crédito de R$ 155,00 só se realiza se o regime, o uso e o documento permitirem. O app precisa dizer isso em toda tela.

### 5.6 Exemplo 2 — o erro de retenção do CT-e de R$ 5.955,00

Documento de exemplo do próprio app (`docs/frete.md` §7): base de R$ 5.955,00, SP → BA, TAC, 2026, sem outras rendas no mês.

| Retenção | App hoje | Base correta | Valor correto | Erro |
|---|---:|---|---:|---:|
| IRRF | R$ 89,33 (1,5% de 5.955) | 10% de 5.955 = R$ 595,50; tabela progressiva | **R$ 0,00** (abaixo da 1ª faixa) | +R$ 89,33 |
| INSS | R$ 655,05 (11% de 5.955) | 20% de 5.955 = R$ 1.191,00; 11% | **R$ 131,01** | +R$ 524,04 |
| SEST/SENAT | R$ 148,88 (2,5% de 5.955) | 20% de 5.955 = R$ 1.191,00; 2,5% | **R$ 29,78** | +R$ 119,10 |
| **Total** | **R$ 893,26 (15,0%)** | — | **R$ 160,79 (2,7%)** | **+R$ 732,47** |
| **Líquido ao transportador** | **R$ 5.061,74** | 5.955,00 − 160,79 | **R$ 5.794,21** | **−R$ 732,47** |

**Leitura:** o app paga a menos ao transportador e recolhe a mais de INSS/SEST; o erro é de 12,3% do valor do CT-e. Para TDE, o erro é menor, mas ainda existe: 1,5% em vez de 1,2% (R$ 89,33 em vez de R$ 71,46). Nenhum teste pega isso porque não há asserção.

### 5.7 Resposta em 3–5 linhas

**A calculadora auxilia a projeção do custo líquido e do crédito, com base normativa sólida no CBS/IBS; não auxilia, hoje, a projeção confiável do valor a ser pago.** O que ela chama de “custo líquido” é o frete menos o crédito, não o desembolso: faltam retenções, vale-pedágio, descontos, multas, juros, ICMS-ST (quando aplicável à mercadoria), split e momento de pagamento. O módulo de CT-e do Java tenta fechar essa conta, mas erra as bases de IRRF/INSS/SEST/SENAT e trata 2027 como data certa do split. **Conclusão: serve para orçar, negociar e comparar regimes; não serve, ainda, para contas a pagar, conferência de CT-e ou apuração fiscal.**

---

## 6. Entrega 4 — Gravação e fontes

### 6.1 Arquivos gravados nesta rodada

- `docs/especialista-custos-transportes/07-diagnostico-produto-e-projecao-pagamento.md` (este arquivo).
- `docs/especialista-custos-transportes/01-fontes.md` — acrescentadas as fontes 21 a 29, com URL e data de acesso (29/11/2026).
- `docs/especialista-custos-transportes/06-validacao-cruzada.md` — acrescentada a seção 7, com as divergências de retenção e split.

**Não alterados:** `app/`, `scripts/`, `docs/perfis.md`, `docs/frete.md`, `docs/produto.md` e `referencias-diaria.json`. Nenhuma faixa de diária mudou; o JSON continua válido e com `fonte`/`data` por número.

### 6.2 Fontes novas (URL completa e acesso)

1. **IN RFB nº 1.234/2012, Anexo I** — IRRF de transporte de cargas: 1,2% (código 6147).
   http://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=38946 — acesso 29/11/2026.
2. **Decreto nº 9.580/2018, art. 686, I** — IRRF de TAC sobre 10% do frete, tabela progressiva.
   https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9580.htm — acesso 29/11/2026.
3. **Lei nº 8.212/1991, art. 28, § 11** — base de 20% do frete para o condutor autônomo.
   https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm — acesso 29/11/2026.
4. **Lei nº 8.706/1993, art. 7º, II** — SEST 1,5% + SENAT 1,0% sobre o salário de contribuição (20% do frete).
   https://www2.camara.leg.br/legin/fed/lei/1993/lei-8706-14-setembro-1993-374228-publicacaooriginal-1-pl.html — acesso 29/11/2026.
5. **SEST/SENAT — como funciona a contribuição** — confirma alíquota e base do autônomo.
   https://www.sestsenat.org.br/sobre-nos/saiba-como-funciona-a-contribuicao-paga-ao-sest-senat — acesso 29/11/2026.
6. **G1/Reuters — split payment obrigatório só em 2028** — 2027 facultativo/gradual.
   https://g1.globo.com/economia/noticia/2026/08/30/reforma-tributaria-receita-federal-diz-que-split-payment-obrigatorio-deve-comecar-so-em-2028-entenda.ghtml — acesso 29/11/2026.
7. **Ministério da Fazenda/Receita — documentação técnica da Plataforma Pública do Split Payment** — mecanismo e PSPs.
   https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/junho/receita-federal-e-comite-gestor-do-ibs-publicam-documentacao-tecnica-da-plataforma-publica-do-split-payment — acesso 29/11/2026.
8. **LC 214/2025, art. 348** — fase de teste de 2026, dispensa e compensação.
   https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm — acesso 29/11/2026.
9. **Receita Federal — Entenda a Reforma Tributária do Consumo** — visão oficial do cronograma.
   https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda — acesso 29/11/2026.

### 6.3 Três maiores incertezas

1. **Crédito de CBS/IBS em 2026.** O app adota 0%; o art. 348 não diz literalmente “não gera crédito” e o art. 47 condiciona o crédito à extinção do débito. Se a interpretação contrária prevalecer, o custo de 2026 cai 1 p.p. (R$ 10 por R$ 1.000). **Mitigação:** manter 0% como premissa e rotular; não vender como “lei”.
2. **Data e alcance do split payment.** 2028 é a sinalização da Receita para B2B; 2027 é facultativo/gradual. O produto não deve fixar 2027 nem descontar o split do líquido do transportador por default. **Mitigação:** parâmetro explícito e cenário.
3. **Crédito real do pagador.** O app assume ICMS/PIS/COFINS/CBS/IBS integrais. O crédito depende de a pagadora ser contribuinte, de o frete ser insumo/despesa da operação tributada, da proporção de operações tributadas e da extinção do débito. **Mitigação:** perguntar o regime da pagadora (incluindo Simples) e a proporção; nunca prometer “crédito garantido”.

### 6.4 O que não deve ser prometido ao usuário

- “O valor exato que você vai pagar ao transportador.”
- “Retenções corretas de IRRF/INSS/SEST/SENAT.”
- “Split payment a partir de 2027” como fato.
- “ICMS-ST do frete” — não existe ST no CT-e; a ST é da mercadoria.
- “Apuração fiscal”, “guia”, “escrituração” ou “substitui o contador”.
- “Crédito garantido de X%.”
- “Diária de mercado” ou “conformidade com o piso ANTT.”
- “Conformidade com o CT-e real/SEFAZ” — o app não lê XML.
- “Atualizado automaticamente” — as alíquotas e faixas são versionadas manualmente.
- “Compare o custo real” — é custo estimado depois do crédito.
