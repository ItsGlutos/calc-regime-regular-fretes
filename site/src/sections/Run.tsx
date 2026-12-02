import { LINKS } from '../data/site';

const TERMINAL = `PS> .\\run.ps1

  Frete Liquido - simulador do pagador de frete
  ---------------------------------------------
  Motor oficial (regime regular): http://127.0.0.1:8080
  Motor do Simples Nacional:      http://127.0.0.1:8082
  Interface:                      http://127.0.0.1:5180

  Ctrl+C encerra a aplicacao (os motores continuam no ar).`;

export default function Run() {
  return (
    <section className="section section--ink" id="rodar">
      <div className="shell">
        <div className="run">
          <div className="run__copy">
            <h2>Roda local, com os motores oficiais.</h2>
            <p>
              A vitrine é estática; a conta não. Um comando sobe os dois motores, espera as portas e abre a interface.
              Se os JARs ainda não existem, o script mostra o build que falta.
            </p>
            <ul className="req" aria-label="Requisitos">
              <li>Java 25</li>
              <li>Node 20+</li>
              <li>PowerShell</li>
            </ul>
            <div className="run__actions">
              <a className="btn btn--ghost" href={LINKS.releases} target="_blank" rel="noreferrer">
                Baixar o desktop
                <span aria-hidden="true">↗</span>
              </a>
              <a className="text-link" href={LINKS.repo} target="_blank" rel="noreferrer">
                Ver o repositório
              </a>
            </div>
            <p className="fine run__fine">
              Desktop para Windows x64, autocontido: não exige .NET instalado. A interface web completa roda junto com
              os motores.
            </p>
          </div>

          <div className="terminal">
            <div className="terminal__bar">
              <span>PowerShell</span>
              <span>run.ps1</span>
            </div>
            <pre>
              <code>{TERMINAL}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
