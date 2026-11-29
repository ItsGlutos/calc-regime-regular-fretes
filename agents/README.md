# Agentes do projeto

Cada pasta é um agente de pesquisa/verificação com prompt autossuficiente. Nenhum deles implementa
código: eles leem o repositório, validam e escrevem em uma pasta de documentos própria.

| Agente | Papel | Escreve em |
|---|---|---|
| [`especialista-custos-transportes`](especialista-custos-transportes/) | Sustenta defaults e faixas de diária (ANTT, jornada, EC 141/2026, pesquisa setorial) | `docs/especialista-custos-transportes/` |
| [`auditor-produto`](auditor-produto/) | Verifica se o produto cumpre o que promete: cálculo, texto, teste, documento e o norte (baseline × delta × quanto pagar) | `docs/auditoria-produto/` |

## Como chamar

1. Abra um subagente com o nome do agente.
2. Cole o `AGENT.md` da pasta como prompt.
3. Acrescente no fim a pergunta ou o escopo da rodada.
4. Ao final, integre o que foi gravado — números e critérios de aceite não entram no app por conta própria.

## Ordem recomendada

`especialista-custos-transportes` decide o número e a fonte → implementação → `auditor-produto` verifica
o que foi implementado e se o texto continua honesto.
