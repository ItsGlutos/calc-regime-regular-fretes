import { LINKS } from '../data/site';

const FACTS = [
  { label: 'Motor do regime regular', value: 'Spring Boot · :8080', href: LINKS.engineRegular },
  { label: 'Motor do Simples Nacional', value: 'Spring Boot · :8082', href: LINKS.engineSimples },
  { label: 'CBS/IBS', value: 'apurados pelo motor' },
  { label: 'Base de dados', value: 'SQLite · Flyway' },
  { label: 'Licença', value: 'MIT', href: LINKS.license }
];

const REQUEST = `POST /api/calculadora/regime-geral
{
  "dhFatoGerador": "2027-06-15T10:00:00-03:00",
  "uf": "BA",
  "itens": [{
    "nbs": "105011220",
    "cst": "000",
    "cClassTrib": "000001",
    "baseCalculo": 1000.00
  }]
}`;

const RESPONSE = `{
  "tribCalc": { "IBSCBS": {
    "gIBSCBS": {
      "vIBS": "1.00",
      "gCBS": { "vCBS": "84.00" }
    },
    "memoriaCalculo": { "…" }
  } }
}`;

export default function Proof() {
  return (
    <section className="section" id="prova">
      <div className="shell">
        <header className="sec-head">
          <h2>Nenhuma alíquota é inventada.</h2>
          <p className="sec-note">Dois motores oficiais · LC 214/2025</p>
        </header>

        <p className="sec-lede">
          O app não recria o cronograma da reforma. Ele chama o motor do regime regular ou o do Simples Nacional e usa
          o destaque do documento como teto do crédito.
        </p>

        <div className="proof">
          <div className="proof__facts">
            <dl className="facts">
              {FACTS.map(fact => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>
                    {fact.href ? (
                      <a href={fact.href} target="_blank" rel="noreferrer">
                        {fact.value}
                        <span aria-hidden="true"> ↗</span>
                      </a>
                    ) : (
                      fact.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="proof__note">
              O motor devolve CBS/IBS e a memória. O ICMS e o PIS/COFINS entram pelo cronograma da LC 214/2025; na
              conta do crédito, o destaque é o limite. Quando o motor não responde, o app mostra o erro e o comando
              para subir — não inventa um cálculo de reserva.
            </p>
          </div>

          <div className="contract">
            <div className="contract__block">
              <p className="contract__title">Requisição</p>
              <pre>
                <code>{REQUEST}</code>
              </pre>
            </div>
            <div className="contract__block">
              <p className="contract__title">Resposta · recorte</p>
              <pre>
                <code>{RESPONSE}</code>
              </pre>
            </div>
            <p className="contract__caption">
              Recorte da API · 2027 · R$ 1.000,00 · CBS R$ 84,00 + IBS R$ 1,00. O ICMS de R$ 70,00 é composto pelo
              cronograma e entra na conta do crédito do regime regular.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
