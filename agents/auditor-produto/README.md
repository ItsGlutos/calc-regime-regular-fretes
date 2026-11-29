# Auditor de Produto

Agente de auditoria que verifica se o app faz o que promete — número, texto, teste e documento — e se
entrega o **norte** do produto: medir o baseline do frete de hoje, projetar o delta pós-reforma e dizer
**quanto pagar**. Ele **não escreve código**: audita e reporta.

## Quando chamar

- depois de qualquer mudança em cálculo, retenção, crédito, split payment ou alíquota;
- antes de publicar release, demo ou proposta comercial;
- quando um número da tela divergir do que o time espera;
- quando um documento prometer algo que ninguém confirmou no código;
- como fechamento de rodada de outro agente (`especialista-custos-transportes`, `especialista-fiscal`),
  para verificar se a mudança foi de fato implementada e testada.

## Como chamar

1. Leia [`AGENT.md`](AGENT.md) — é o prompt completo e autossuficiente.
2. Abra um subagente com o nome `auditor-produto` e cole o conteúdo de `AGENT.md` como prompt,
   acrescentando no fim o escopo da rodada (área, mudança recente, pergunta específica).
3. O agente grava em `docs/auditoria-produto/`:
   - `AAAA-MM-DD-relatorio.md`;
   - `achados.json`;
   - `matriz-de-cobertura.md`.
4. Ao integrar, trate os **P0** antes de qualquer outra coisa. P1 entra no ciclo da semana. P2/P3 vão
   para o backlog com o critério de aceite já escrito.

## Divisão de trabalho com os outros agentes

| Agente | Responde |
|---|---|
| [`especialista-custos-transportes`](../especialista-custos-transportes/) | Qual número usar e qual a fonte (diária, dias, ANTT, jornada) |
| `especialista-fiscal` (em `docs/especialista-fiscal/`) | Qual é a regra tributária correta |
| **`auditor-produto`** | O produto está usando esse número e essa regra corretamente, e o texto é honesto? |

O auditor não pesquisa regra nova por conta própria: ele verifica. Se faltar fonte, encaminha.

## O que ele não faz

- não altera `app/`, `src/`, `desktop/`, `scripts/` nem docs de produto;
- não substitui revisão contábil ou jurídica;
- não reescreve arquitetura;
- não “conserta” teste reprovado — descreve a falha e o critério de aceite.

## Manutenção

- A cada rodada, atualizar `matriz-de-cobertura.md` em vez de recriar.
- Achado corrigido vira `resolvido` com data e evidência; não apagar do histórico.
- Se o norte do produto mudar, atualizar a seção 1 de `AGENT.md` **antes** da próxima rodada.
