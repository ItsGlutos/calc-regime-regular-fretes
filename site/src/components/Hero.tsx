import Ledger from './Ledger';
import Magnet from './reactbits/Magnet';
import SplitText from './reactbits/SplitText';
import { LINKS } from '../data/site';

export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="shell">
        <SplitText
          tag="h1"
          className="hero__title"
          text="O frete mais barato nem sempre é o mais barato."
          splitType="words"
          effect="rise"
          mask
          duration={0.95}
          delay={42}
          trigger="load"
          onLetterAnimationComplete={() => undefined}
        />

        <div className="hero__intro">
          <p className="lede">
            O crédito de CBS/IBS não é o mesmo para todo transportador. O Frete Líquido apura o destaque nos dois
            motores oficiais da Receita e mostra o que sobra para pagar — com a memória de cada número.
          </p>

          <div className="hero__actions">
            <Magnet padding={70} magnetStrength={4.5} maxOffset={7} wrapperClassName="cta-magnet">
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
            </Magnet>
            <a className="text-link" href="#mecanismo">
              Ver como o número é apurado
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>

        <Ledger />
      </div>
    </section>
  );
}
