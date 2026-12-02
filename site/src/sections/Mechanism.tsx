import { useRef } from 'react';
import { COMPOSITION_ROWS, money, percent } from '../data/site';
import { useInView } from '../lib/useInView';

const BASE = 1000;
const SCALE = 0.3;

const STEPS = [
  {
    label: 'Destaque',
    title: 'O documento mostra o tributo',
    text: 'Em 2027, o CT-e destaca CBS 8,40% e IBS 0,10% sobre o frete. O valor vem do motor oficial, não de uma tabela digitada no app.'
  },
  {
    label: 'Teto',
    title: 'O regime define o que volta',
    text: 'O crédito nunca passa do destaque. No Simples híbrido, só CBS/IBS volta; o ICMS fica no DAS. No regime regular, o ICMS de 7% também é creditável.'
  },
  {
    label: 'Abatimento',
    title: 'O líquido é o que sobra',
    text: 'Líquido = frete − crédito. É esse número que decide a compra, não o preço nominal nem a alíquota cheia.'
  }
];

const SEGMENTS = [
  { key: 'icms', label: 'ICMS', className: 'seg--icms' },
  { key: 'cbs', label: 'CBS', className: 'seg--cbs' },
  { key: 'ibs', label: 'IBS', className: 'seg--ibs' }
] as const;

export default function Mechanism() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { threshold: 0.2 });

  const rows = COMPOSITION_ROWS.map(row => {
    const total = row.icms + row.cbs + row.ibs;
    return {
      ...row,
      total,
      width: (total / SCALE) * 100,
      parts: SEGMENTS.map(segment => ({
        ...segment,
        value: row[segment.key] * BASE,
        share: total > 0 ? (row[segment.key] / total) * 100 : 0
      }))
    };
  });

  return (
    <section className="section" id="mecanismo" ref={ref} data-inview={inView ? 'true' : 'false'}>
      <div className="shell">
        <header className="sec-head">
          <h2>O destaque não é o crédito.</h2>
          <p className="sec-note">2027 · R$ 1.000,00 · SP → BA</p>
        </header>

        <p className="sec-lede">
          Todo CT-e destaca CBS/IBS. O que muda é quanto desse destaque o seu regime consegue aproveitar — e o que fica
          no caminho.
        </p>

        <div className="mech">
          <ol className="steps">
            {STEPS.map(step => (
              <li key={step.label}>
                <span className="steps__label">{step.label}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="comp">
            <div className="comp__head">
              <span>Crédito por transportadora</span>
              <span>Escala até 30% do frete</span>
            </div>

            {rows.map(row => (
              <div className="comp__row" key={row.id}>
                <div className="comp__label">
                  <strong>{row.label}</strong>
                  <span>{row.regime}</span>
                </div>
                <div
                  className="comp__track"
                  role="img"
                  aria-label={`Crédito de ${money(row.total * BASE)}: ${row.parts
                    .map(part => `${part.label} ${money(part.value)}`)
                    .join(', ')}`}
                >
                  <span className="comp__fill" style={{ ['--w' as string]: `${row.width}%` }}>
                    {row.parts.map(part => (
                      <span
                        key={part.key}
                        className={`seg ${part.className}`}
                        style={{ width: `${part.share}%` }}
                        title={`${part.label}: ${money(part.value)}`}
                      />
                    ))}
                  </span>
                </div>
                <div className="comp__value">
                  <span className="num">{money(row.total * BASE)}</span>
                  <span>{percent(row.total)}</span>
                </div>
              </div>
            ))}

            <div className="comp__scale" aria-hidden="true">
              <span style={{ left: '0%' }}>0</span>
              <span style={{ left: `${(0.1 / SCALE) * 100}%` }}>10%</span>
              <span style={{ left: `${(0.2 / SCALE) * 100}%` }}>20%</span>
              <span style={{ left: '100%' }}>30%</span>
            </div>

            <div className="comp__legend">
              <span>
                <i className="swatch swatch--icms" /> ICMS
              </span>
              <span>
                <i className="swatch swatch--cbs" /> CBS
              </span>
              <span>
                <i className="swatch swatch--ibs" /> IBS
              </span>
              <span className="comp__legend-note">O IBS de 0,10% é quase um fio.</span>
            </div>
          </div>
        </div>

        <div className="mech__note">
          <span className="mech__note-label">A diferença</span>
          <p>
            No Simples híbrido, <strong>R$ 70,00 de ICMS</strong> por R$ 1.000,00 ficam no DAS do transportador e não
            voltam como crédito. É o que faz a diária mais barata custar mais depois da conta.
          </p>
        </div>
      </div>
    </section>
  );
}
