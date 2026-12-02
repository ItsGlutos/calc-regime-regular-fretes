# Site do Frete Líquido

Vitrine estática em **React 19 + Vite + TypeScript**, publicada no GitHub Pages. A página apresenta o
produto e demonstra o mecanismo de crédito com os números do aceite do projeto (R$ 1.000,00, SP → BA,
2027).

## Rodar

```bash
cd site
npm ci
npm run dev      # http://127.0.0.1:5173
npm run build    # gera dist/
```

Para conferir o build com a base `/frete-liquido/`, sirva `dist/` a partir de um diretório
`frete-liquido/` (o preview do Vite 8 não aplica a base). O workflow do Pages é a verificação final.

## Base e URL

O build usa `base` configurável:

- `VITE_BASE` — caminho público. Padrão: `/frete-liquido/`. No CI, é derivado do nome do repositório.
- `VITE_SITE_URL` — URL absoluta usada em canonical e Open Graph. Padrão:
  `https://itsglutos.github.io/frete-liquido/`.

O workflow `.github/workflows/pages.yml` instala, builda e publica `site/dist`. Como a base vem de
`github.event.repository.name`, o site continua funcionando se o repositório for renomeado.

## Dados

A folha de conferência calcula no cliente, com as alíquotas publicadas do exemplo:

| Transportadora | Regime | Crédito | Líquido |
|---|---|---:|---:|
| Serra Azul Logística | Regime regular | R$ 155,00 (15,50%) | R$ 845,00 |
| Via Brasil Transportes | Simples híbrido | R$ 85,00 (8,50%) | R$ 915,00 |
| Rota Sul Logística | Simples/DAS · PGDAS | R$ 23,85 (2,39%) | R$ 976,15 |

Fonte: `app/README.md` (aceite) e `ARCHITECTURE.md`. A vitrine **não** é apuração fiscal e não substitui
os motores; o cálculo completo roda localmente.

## React Bits

Componentes copiados do registry e adaptados ao sistema visual (`src/components/reactbits/`):

- `SplitText` — entrada do `h1`, com GSAP SplitText.
- `Counter` — odômetro dos valores em reais, com `Intl.NumberFormat('pt-BR')`.
- `Magnet` — atração sutil do CTA primário.

Os tokens de cor, tipografia e espaçamento vêm de `DESIGN.md`; a página não introduz segundo acento,
sombra, gradiente ou glow.

## Verificação

- `impeccable detect --json site` — 0 achados.
- Capturas em `.impeccable/review/` (não versionadas) em 1440 px e 390 px; sem rolagem horizontal.
- `prefers-reduced-motion` respeitado por SplitText, Counter e Magnet; transições CSS desligadas.

## Assets

Ver [ASSETS.md](ASSETS.md).
