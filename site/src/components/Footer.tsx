import { LINKS } from '../data/site';

export default function Footer() {
  return (
    <footer className="foot">
      <div className="shell">
        <div className="foot__grid">
          <div className="foot__brand">
            <p className="foot__name">
              Frete Líquido<span className="brand__dot">.</span>
            </p>
            <p className="foot__desc">
              O custo do frete depois do crédito de CBS/IBS. CBS/IBS apurados pelos motores oficiais da Receita
              Federal.
            </p>
            <a className="foot__contact" href={LINKS.linkedin} target="_blank" rel="noreferrer">
              Falar com o time <span aria-hidden="true">↗</span>
            </a>
          </div>

          <nav className="foot__col" aria-label="Projeto">
            <p className="foot__title">Projeto</p>
            <a href={LINKS.repo} target="_blank" rel="noreferrer">
              Repositório
            </a>
            <a href={LINKS.docs} target="_blank" rel="noreferrer">
              Documentação
            </a>
            <a href={LINKS.releases} target="_blank" rel="noreferrer">
              Releases
            </a>
            <a href={LINKS.license} target="_blank" rel="noreferrer">
              Licença MIT
            </a>
          </nav>

          <nav className="foot__col" aria-label="Motores oficiais">
            <p className="foot__title">Motores</p>
            <a href={LINKS.engineRegular} target="_blank" rel="noreferrer">
              Regime regular
            </a>
            <a href={LINKS.engineSimples} target="_blank" rel="noreferrer">
              Simples Nacional
            </a>
          </nav>
        </div>

        <div className="foot__base">
          <span>Vitrine estática · o cálculo completo roda localmente.</span>
          <span>Simulação, não apuração fiscal.</span>
          <span>2026</span>
        </div>
      </div>
    </footer>
  );
}
