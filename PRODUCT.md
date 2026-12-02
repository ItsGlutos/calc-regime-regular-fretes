# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vitrine: React 19 + Vite + TypeScript, publicada no GitHub Pages a partir de `site/`.
Produto: aplicação Node + SPA em `app/`, dois motores Spring Boot oficiais (regime regular na 8080 e
Simples Nacional na 8082) e app desktop .NET 8 + Avalonia em `desktop/`.

## Users

Empresas que **pagam** frete — contas a pagar, logística e fiscal — decidindo contratação, renegociação
e fechamento de CT-e sob a reforma do consumo. O usuário típico conhece o preço nominal e o regime do
transportador, mas não o crédito que a própria empresa aproveita. Público secundário: desenvolvedores e
avaliadores técnicos que clonam o repositório para conferir a apuração.

## Product Purpose

Calcular o custo líquido do frete depois do crédito de CBS/IBS (e dos tributos antigos), ano a ano de
2025 a 2033, para que a decisão de compra e o preço de equilíbrio sejam tomados sobre o líquido, não
sobre o preço nominal. Sucesso é a empresa conseguir dizer, com memória de cálculo, quanto paga, quanto
recupera e a partir de quando o frete fica mais caro.

## Positioning

O produto **não recalcula alíquota**: CBS/IBS são apurados pelos dois motores oficiais da Receita
Federal, e a aplicação decide apenas quanto do destaque do documento o pagador consegue aproveitar. O
teto do crédito é o destaque; a diferença entre regimes é o que a planilha não mostra.

## Operating Context

- Documentos e rotinas: CT-e, PGDAS, NF-e/NFS-e, fechamento mensal, contas a pagar, retenções na fonte.
- Premissas do domínio: regime do transportador (regular, Simples híbrido, Simples/DAS, MEI), operação
  B2B/B2C, regime da pagadora (não cumulativo/cumulativo), rota e ano da reforma.
- O app completo roda localmente: motores nas portas 8080/8082, interface em `127.0.0.1:5180`, base
  SQLite gerada pelo Flyway; o desktop é instalável para Windows x64.
- Exemplos canônicos do projeto: frete de R$ 1.000,00, SP → BA, 2027; carreta de R$ 3.500,00/dia em
  novembro de 2026.

## Capabilities and Constraints

- Pronto: Norte (delta de custo, caixa, crédito, recomendação e preço-teto), Horizonte (2025–2033),
  Comparador por custo líquido, Memória de cálculo, cenários salvos, perfis de transportador, crédito do
  pagador e app desktop.
- Limite declarado: é **simulação, não apuração fiscal**; não substitui a escrituração.
- Sem persistência de simulações; escuta em `127.0.0.1`, sem autenticação.
- O motor do Simples só tem tabelas a partir de 2027; em 2026 o Simples/DAS não gera crédito de CBS/IBS.
- Sem PGDAS informado, o Simples/DAS usa faixa setorial estimada (0,92%–4,0%) e o app sinaliza.
- B2C: crédito zero, custo é o preço cheio.
- Alíquotas de 2027–2033 são premissa de referência (LC 214/2025); a resolução do Senado pode mudar o
  número. O produto deve nomear a certeza (Lei, Referência, Premissa).
- A vitrine é estática: não há backend hospedado nem cálculo server-side no Pages.

## Brand Commitments

- Nome do produto: **Frete Líquido** (mantido por decisão do responsável em 02/12/2026).
- O repositório será renomeado para `frete-liquido`; o produto, o app e a documentação mantêm o nome.
- Tema escuro estabelecido em `DESIGN.md`: grafite, prata e magma; Sora, IBM Plex Sans e IBM Plex Mono;
  fios de 1 px; dados retangulares; um único acento.
- A vitrine fala português do Brasil, no registro operacional do produto.

## Evidence on Hand

- `app/docs/capturas/` — capturas reais do app (Norte, Horizonte, Comparador, Memória, mobile).
- `app/README.md` — tabela de aceite de 2027: R$ 155,00 / R$ 85,00 / R$ 23,85 de crédito para R$ 1.000,00.
- `ARCHITECTURE.md` e `docs/frete.md` — arquitetura dos dois motores e cronograma.
- Release do desktop no GitHub; licença MIT; motores oficiais públicos da Receita Federal.
- Não há clientes, depoimentos, preços ou SLA confirmados; a vitrine não deve inventá-los.

## Product Principles

1. O número que decide é o líquido, e ele precisa vir com a memória do cálculo.
2. Nenhuma alíquota é recriada no app: o destaque do motor oficial é o teto do crédito.
3. Certeza é parte do dado: Lei, Referência e Premissa não se misturam.
4. O mesmo preço nominal pode esconder custos diferentes; mostrar o regime, não só o total.
5. Falha explícita: sem motor, o app mostra o erro e o comando — não inventa um cálculo de reserva.

## Accessibility & Inclusion

- Piso funcional de 11 px e alvos de toque de 44 px.
- Contraste mínimo 4,5:1 em texto; foco visível em todos os controles.
- `prefers-reduced-motion` respeitado em toda animação.
- Sem rolagem horizontal a 390 px; tabelas largas ganham versão empilhada.
