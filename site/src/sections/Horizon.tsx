import { useRef } from 'react';
import { HORIZON, money, percent } from '../data/site';
import { useInView } from '../lib/useInView';

const MAX_DELTA = 110;

export default function Horizon() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { threshold: 0.2 });

  return (
    <section className="section" id="horizonte" ref={ref} data-inview={inView ? 'true' : 'false'}>
      <div className="shell">
        <header className="sec-head">
          <h2>O líquido cai — mas não em linha reta.</h2>
          <p className="sec-note">Regime regular · preço travado · R$ 1.000,00</p>
        </header>

        <p className="sec-lede">
          Com o preço parado, o custo líquido sobe em 2027 antes de cair até 2033. A primeira alta é de R$ 7,50; o
          regime pleno devolve R$ 107,50. O ano importa tanto quanto o preço.
        </p>

        <table className="horizon">
          <caption className="sr-only">
            Custo líquido do frete de R$ 1.000,00 no regime regular, por ano da reforma, com a variação contra 2026.
          </caption>
          <thead>
            <tr>
              <th scope="col">Ano</th>
              <th scope="col">Carga</th>
              <th scope="col">Crédito</th>
              <th scope="col" className="horizon__num">
                Líquido
              </th>
              <th scope="col" className="horizon__num">
                Δ vs 2026
              </th>
            </tr>
          </thead>
          <tbody>
            {HORIZON.map(point => {
              const width = (Math.abs(point.delta) / MAX_DELTA) * 50;
              const positive = point.delta >= 0;
              return (
                <tr key={point.year}>
                  <th scope="row">
                    <span className="horizon__year num">{point.year}</span>
                    <span className="horizon__note">{point.note}</span>
                  </th>
                  <td data-label="Carga" className="horizon__small num">
                    {percent(point.load)}
                  </td>
                  <td data-label="Crédito" className="horizon__small num">
                    {percent(point.credit)}
                  </td>
                  <td data-label="Líquido" className="horizon__net num">
                    {money(point.net)}
                  </td>
                  <td data-label="Δ vs 2026" className="horizon__delta">
                    <span className={`delta__value num${point.delta > 0 ? ' is-pos' : ''}`}>
                      {point.delta > 0 ? '+' : ''}
                      {money(point.delta)}
                    </span>
                    <span className="delta-bar" aria-hidden="true">
                      <span
                        className={`delta-bar__fill${positive ? ' delta-bar__fill--pos' : ' delta-bar__fill--neg'}`}
                        style={{ ['--w' as string]: `${width}%` }}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="horizon__read">
          <p>
            2027 é o primeiro ano acima de hoje: <strong>+R$ 7,50</strong> por R$ 1.000,00. Em 2033, o regime pleno
            devolve <strong>R$ 107,50</strong>.
          </p>
          <p className="fine">
            Valores do aceite do projeto · SP → BA · carga e crédito do regime regular. 2027–2033: alíquotas de
            referência da LC 214/2025, sujeitas à resolução do Senado.
          </p>
        </div>
      </div>
    </section>
  );
}
