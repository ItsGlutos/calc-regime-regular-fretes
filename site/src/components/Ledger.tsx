import { useId, useMemo, useState } from 'react';
import Counter from './reactbits/Counter';
import { PRESETS, TRANSPORTERS, decimals, money } from '../data/site';

const MAX = 10_000_000;

function clampBase(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX, Math.max(1, Math.round(value * 100) / 100));
}

function parseDraft(value: string) {
  const normalized = value.replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
  const number = Number(normalized);
  return Number.isFinite(number) ? number : NaN;
}

export default function Ledger() {
  const [base, setBase] = useState(1000);
  const [draft, setDraft] = useState(() => decimals(1000));
  const [editing, setEditing] = useState(false);
  const hintId = useId();

  const rows = useMemo(
    () =>
      TRANSPORTERS.map(transporter => {
        const credit = Math.round(base * transporter.rate * 100) / 100;
        return { ...transporter, credit, net: Math.round((base - credit) * 100) / 100 };
      }),
    [base]
  );

  const nets = rows.map(row => row.net);
  const spread = Math.round((Math.max(...nets) - Math.min(...nets)) * 100) / 100;
  const best = rows.reduce((a, b) => (b.net < a.net ? b : a));
  const worst = rows.reduce((a, b) => (b.net > a.net ? b : a));

  const commit = (value: number) => {
    const next = clampBase(value);
    setBase(next);
    setDraft(decimals(next));
    return next;
  };

  const applyPreset = (value: number) => {
    setEditing(false);
    commit(value);
  };

  return (
    <section className="sheet" id="conta" aria-labelledby="sheet-title">
      <h2 className="sr-only" id="sheet-title">
        Conferência de frete: três transportadoras, mesmo preço nominal
      </h2>

      <div className="sheet__top">
        <div className="sheet__base">
          <label className="field-label" htmlFor="base-frete">
            Base do frete
          </label>
          <div className="sheet__base-row">
            <div className={`field${editing ? ' field--editing' : ''}`}>
              <span className="field__unit" aria-hidden="true">
                R$
              </span>
              <input
                id="base-frete"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                aria-describedby={hintId}
                onFocus={event => {
                  setEditing(true);
                  setDraft(decimals(base));
                  requestAnimationFrame(() => event.target.select());
                }}
                onChange={event => {
                  setDraft(event.target.value);
                  const parsed = parseDraft(event.target.value);
                  if (Number.isFinite(parsed) && parsed > 0) setBase(clampBase(parsed));
                }}
                onBlur={() => {
                  setEditing(false);
                  commit(parseDraft(draft) || base);
                }}
                onKeyDown={event => {
                  if (event.key === 'Enter') {
                    event.currentTarget.blur();
                  }
                }}
              />
            </div>
            <div className="presets" role="group" aria-label="Bases do exemplo">
              {PRESETS.map(value => (
                <button
                  key={value}
                  type="button"
                  className={`preset${base === value ? ' preset--active' : ''}`}
                  aria-pressed={base === value}
                  aria-label={`Base de ${money(value)}`}
                  onClick={() => applyPreset(value)}
                >
                  {value === 1000 ? '1 mil' : value === 10000 ? '10 mil' : '66,5 mil'}
                </button>
              ))}
            </div>
          </div>
          <p className="field-hint" id={hintId}>
            Digite outro valor: os líquidos rolam como um registrador.
          </p>
        </div>

        <dl className="sheet__meta">
          <div>
            <dt>Rota</dt>
            <dd>SP → BA</dd>
          </div>
          <div>
            <dt>Competência</dt>
            <dd>2027</dd>
          </div>
          <div>
            <dt>Operação</dt>
            <dd>B2B</dd>
          </div>
        </dl>

        <p className="sheet__source">
          CBS/IBS apurados
          <br />
          pelos motores oficiais
        </p>
      </div>

      <table className="ledger">
        <caption className="sr-only">
          Mesmo preço nominal, regimes diferentes: crédito e custo líquido de 2027 para cada transportadora.
        </caption>
        <thead>
          <tr>
            <th scope="col">Transportadora</th>
            <th scope="col">Regime</th>
            <th scope="col">Crédito</th>
            <th scope="col" className="ledger__num">
              Custo líquido
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id} className={row.alert ? 'ledger__row ledger__row--alert' : 'ledger__row'}>
              <th scope="row" className="ledger__who">
                <span className="ledger__name">
                  {row.name}
                  {row.best ? <span className="stamp">[ menor líquido ]</span> : null}
                </span>
                <span className="ledger__detail">{row.detail}</span>
              </th>
              <td data-label="Regime" className="ledger__regime">
                {row.regime}
              </td>
              <td data-label="Crédito" className="ledger__credit">
                <span className="ledger__credit-line">
                  <span className="num">{money(row.credit)}</span>
                  <span className="ledger__pct">{row.rateLabel}</span>
                </span>
                <span className="credit-bar" aria-hidden="true">
                  <span className="credit-bar__fill" style={{ width: `${(row.rate / 0.27) * 100}%` }} />
                </span>
                {row.alert ? <span className="ledger__alert">crédito efetivo abaixo de 4%</span> : null}
              </td>
              <td data-label="Custo líquido" className="ledger__net">
                <Counter
                  value={row.net}
                  locale="pt-BR"
                  format={{ style: 'currency', currency: 'BRL' }}
                  fontSize="1em"
                  duration={0.55}
                  bounce={0.12}
                  stagger={0.025}
                  intro={false}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="sheet__foot">
        <p className="spread">
          <span className="spread__value num">{money(spread)}</span>
          <span>
            separam <strong>{best.name.replace(' Logística', '').replace(' Transportes', '')}</strong> de{' '}
            <strong>{worst.name.replace(' Logística', '').replace(' Transportes', '')}</strong> — no mesmo preço
            nominal.
          </span>
        </p>
        <p className="fine">
          Exemplo do aceite do projeto · {money(base).replace(/\s/g, ' ')} · SP → BA · 2027 · B2B · Simples/DAS com as
          alíquotas efetivas do PGDAS (CBS 2,3591% + IBS 0,0260%) · simulação, não apuração fiscal.
        </p>
      </div>
    </section>
  );
}
