import norte from '../assets/norte.png';
import { LINKS } from '../data/site';

const FEATURES = [
  {
    title: 'Norte',
    text: 'O que muda no seu frete contra hoje, com recomendação com prazo e preço-teto.'
  },
  {
    title: 'Horizonte',
    text: 'O crédito em quatro marcos e a série de 2026 a 2033, ano a ano.'
  },
  {
    title: 'Comparador',
    text: 'Três transportadoras no mesmo trecho, ranqueadas pelo custo líquido.'
  },
  {
    title: 'Memória',
    text: 'Recibo do mês, premissas e a resposta bruta do motor para conferir.'
  },
  {
    title: 'Cenários',
    text: 'Salvar, recarregar e comparar competências sem redigitar o cenário.'
  },
  {
    title: 'Perfis',
    text: 'Diária, dias úteis e o mês inteiro no mesmo cálculo, por tipo de veículo.'
  }
];

export default function Ready() {
  return (
    <section className="section" id="pronto">
      <div className="shell">
        <header className="sec-head">
          <h2>A decisão inteira, não só o total.</h2>
          <p className="sec-note">4 telas · cenários salvos · memória</p>
        </header>

        <p className="sec-lede">
          Do delta contra hoje à resposta bruta do motor. Cada número traz o selo de certeza — Lei, Referência ou
          Premissa — para você saber o que está decidindo.
        </p>

        <figure className="shot">
          <div className="shot__frame">
            <img
              src={norte}
              width="1170"
              height="900"
              decoding="async"
              alt="Tela Norte do Frete Líquido: diferença de custo contra hoje, recomendação para renegociar e gráfico de bruto e líquido mês a mês."
            />
          </div>
          <figcaption>
            <span>Norte · novembro de 2027 · 1440 px</span>
            <a href={LINKS.docs} target="_blank" rel="noreferrer">
              Ver a interface no repositório <span aria-hidden="true">↗</span>
            </a>
          </figcaption>
        </figure>

        <div className="features">
          {FEATURES.map(feature => (
            <article key={feature.title}>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
