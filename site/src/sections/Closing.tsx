import { LINKS } from '../data/site';

export default function Closing() {
  return (
    <section className="section closing" id="falar">
      <div className="shell">
        <div className="closing__grid">
          <h2>Traga o seu frete. A conta a gente confere.</h2>
          <div className="closing__copy">
            <p>
              Se você paga frete e quer entender o que a reforma faz com o seu custo — ou quer rodar a calculadora com
              os seus números —, fale com o time.
            </p>
            <div className="closing__actions">
              <a className="btn btn--primary" href={LINKS.linkedin} target="_blank" rel="noreferrer">
                Falar com o time
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  <path
                    d="M3 13 13 3M6 3h7v7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="square"
                  />
                </svg>
              </a>
              <a className="text-link" href={LINKS.releases} target="_blank" rel="noreferrer">
                Baixar o desktop
              </a>
            </div>
            <p className="fine">
              Simulação, não apuração fiscal. Os números do exemplo são do aceite do projeto, com CBS/IBS apurados
              pelos motores oficiais.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
