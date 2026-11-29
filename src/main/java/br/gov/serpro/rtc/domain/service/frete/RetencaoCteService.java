package br.gov.serpro.rtc.domain.service.frete;

import static java.math.BigDecimal.ZERO;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import br.gov.serpro.rtc.api.model.frete.RetencaoCte;
import br.gov.serpro.rtc.domain.model.enumeration.TipoTransportador;

/**
 * Retenções praticadas pela pagadora no pagamento do CT-e.
 *
 * <p>As bases seguem a legislação de cada tributo e não o valor cheio da
 * prestação:</p>
 *
 * <ul>
 *   <li><b>IRRF de TDE</b> (empresa): 1,2% sobre o valor do transporte de cargas
 *       (IN RFB nº 1.234/2012, Anexo I, código 6147);</li>
 *   <li><b>IRRF de TAC</b> (autônomo): tabela progressiva mensal sobre 10% do
 *       frete (Decreto nº 9.580/2018, art. 686, I);</li>
 *   <li><b>INSS de TAC</b>: 11% sobre 20% do frete (Lei nº 8.212/1991, art. 28,
 *       § 11);</li>
 *   <li><b>SEST/SENAT de TAC</b>: 2,5% sobre 20% do frete (Lei nº 8.706/1993,
 *       art. 7º, II).</li>
 * </ul>
 *
 * <p>Empresas — inclusive Simples e MEI — são PJ: sofrem apenas o IRRF de 1,2%.
 * A retenção de IRRF inferior a R$ 10,00 é dispensada.</p>
 */
@Service
public class RetencaoCteService {

    /** IRRF de empresa de transporte (PJ): 1,2% sobre o frete. */
    public static final BigDecimal ALIQUOTA_IRRF_TDE = new BigDecimal("1.20");
    /** Parcela do frete que forma a base do IRRF do autônomo: 10%. */
    public static final BigDecimal BASE_IRRF_TAC = new BigDecimal("10.00");
    /** Parcela do frete que forma o salário de contribuição do autônomo: 20%. */
    public static final BigDecimal BASE_CONTRIBUICAO_TAC = new BigDecimal("20.00");
    /** INSS retido do autônomo: 11% da base de contribuição. */
    public static final BigDecimal ALIQUOTA_INSS = new BigDecimal("11.00");
    /** SEST (1,5%) + SENAT (1,0%) sobre a base de contribuição. */
    public static final BigDecimal ALIQUOTA_SEST_SENAT = new BigDecimal("2.50");
    /** Retenção de IRRF abaixo deste valor é dispensada. */
    public static final BigDecimal LIMITE_DISPENSA_IRRF = new BigDecimal("10.00");
    /** Ano da tabela progressiva mensal usada como referência. */
    public static final int ANO_TABELA_IRRF = 2025;

    private static final BigDecimal CEM = new BigDecimal("100");
    private static final int ESCALA_CALCULO = 6;

    /**
     * Tabela progressiva mensal do IRRF (vigente desde 2015). Mantida em um único
     * ponto para ser versionada quando a tabela do ano mudar.
     */
    private static final List<Faixa> TABELA_PROGRESSIVA = List.of(
        new Faixa(new BigDecimal("2259.20"), ZERO, ZERO),
        new Faixa(new BigDecimal("2826.65"), new BigDecimal("7.50"), new BigDecimal("169.44")),
        new Faixa(new BigDecimal("3751.05"), new BigDecimal("15.00"), new BigDecimal("381.44")),
        new Faixa(new BigDecimal("4664.68"), new BigDecimal("22.50"), new BigDecimal("662.77")),
        new Faixa(null, new BigDecimal("27.50"), new BigDecimal("896.00"))
    );

    /**
     * Calcula as retenções do CT-e conforme o tipo de transportador.
     *
     * @param base valor da prestação (sem o vale-pedágio)
     * @param tipo tipo de transportador contratado
     * @param reterIrrf escolha explícita da pagadora; nula usa o padrão do tipo
     * @param reterInss escolha explícita da pagadora; nula usa o padrão do tipo
     * @param reterSestSenat escolha explícita da pagadora; nula usa o padrão do tipo
     * @param irrfBaseAcumulada base tributável já formada por outros pagamentos ao
     *     mesmo autônomo no mês, para a tabela progressiva; nula equivale a zero
     * @param aliquotaIrrf alíquota informada; só se aplica ao IRRF de empresa
     * @param aliquotaInss alíquota informada; nula usa 11%
     * @param aliquotaSestSenat alíquota informada; nula usa 2,5%
     * @return retenções aplicáveis, na ordem IRRF, INSS e SEST/SENAT
     */
    public List<RetencaoCte> calcular(BigDecimal base, TipoTransportador tipo, Boolean reterIrrf,
            Boolean reterInss, Boolean reterSestSenat, BigDecimal irrfBaseAcumulada, BigDecimal aliquotaIrrf,
            BigDecimal aliquotaInss, BigDecimal aliquotaSestSenat) {

        final BigDecimal valorBase = nz(base);
        final TipoTransportador transportador = tipo != null ? tipo : TipoTransportador.TDE;
        final boolean autônomo = transportador.isRetemInss() || transportador.isRetemSestSenat();

        final List<RetencaoCte> retencoes = new ArrayList<>();

        if (deveReter(reterIrrf, transportador.isRetemIrrf())) {
            retencoes.add(autônomo
                ? irrfAutonomo(valorBase, irrfBaseAcumulada)
                : irrfEmpresa(valorBase, aliquotaIrrf));
        }
        if (deveReter(reterInss, transportador.isRetemInss())) {
            retencoes.add(contribuicao("INSS", "INSS retido (contribuinte individual)",
                valorBase, defaultSeNulo(aliquotaInss, ALIQUOTA_INSS),
                "Lei nº 8.212/1991, art. 28, § 11 — 11% sobre 20% do valor do frete.",
                "Pagadora — DCTFWeb"));
        }
        if (deveReter(reterSestSenat, transportador.isRetemSestSenat())) {
            retencoes.add(contribuicao("SEST_SENAT", "SEST/SENAT",
                valorBase, defaultSeNulo(aliquotaSestSenat, ALIQUOTA_SEST_SENAT),
                "Lei nº 8.706/1993, art. 7º, II — 2,5% (SEST 1,5% + SENAT 1,0%) sobre 20% do frete.",
                "Pagadora — DARF"));
        }

        return retencoes;
    }

    private RetencaoCte irrfEmpresa(BigDecimal base, BigDecimal aliquotaInformada) {
        final BigDecimal aliquota = defaultSeNulo(aliquotaInformada, ALIQUOTA_IRRF_TDE);
        final BigDecimal valor = escala2(percentualDe(base, aliquota));
        final boolean dispensa = valor.compareTo(LIMITE_DISPENSA_IRRF) < 0;

        return RetencaoCte.builder()
                .codigo("IRRF")
                .nome("IRRF sobre o frete")
                .baseCalculo(base)
                .aliquota(aliquota)
                .valor(dispensa ? escala2(ZERO) : valor)
                .dispensa(dispensa)
                .fundamento("IN RFB nº 1.234/2012, Anexo I, código 6147 — 1,2% sobre o valor do transporte"
                    + " de cargas. Retenção dispensada abaixo de R$ 10,00.")
                .recolhimento("Pagadora — DARF")
                .build();
    }

    private RetencaoCte irrfAutonomo(BigDecimal base, BigDecimal baseAcumulada) {
        final BigDecimal acumulada = nz(baseAcumulada);
        final BigDecimal baseTributavel = escala2(percentualDe(base, BASE_IRRF_TAC).add(acumulada));
        final BigDecimal impostoTotal = tabelaProgressiva(baseTributavel);
        final BigDecimal impostoAcumulado = tabelaProgressiva(acumulada);
        final BigDecimal valor = escala2(impostoTotal.subtract(impostoAcumulado).max(ZERO));
        final boolean dispensa = valor.compareTo(LIMITE_DISPENSA_IRRF) < 0;
        final BigDecimal aliquotaEfetiva = base.signum() == 0
            ? ZERO
            : escala4(valor.multiply(CEM).divide(base, ESCALA_CALCULO, RoundingMode.HALF_UP));

        return RetencaoCte.builder()
                .codigo("IRRF")
                .nome("IRRF sobre o frete")
                .baseCalculo(baseTributavel)
                .aliquota(aliquotaEfetiva)
                .valor(dispensa ? escala2(ZERO) : valor)
                .dispensa(dispensa)
                .fundamento("Decreto nº 9.580/2018, art. 686, I — tabela progressiva mensal sobre 10% do"
                    + " frete (tabela de referência de " + ANO_TABELA_IRRF + ").")
                .recolhimento("Pagadora — DARF")
                .build();
    }

    private RetencaoCte contribuicao(String codigo, String nome, BigDecimal frete, BigDecimal aliquota,
            String fundamento, String recolhimento) {

        final BigDecimal baseContribuicao = escala2(percentualDe(frete, BASE_CONTRIBUICAO_TAC));
        return RetencaoCte.builder()
                .codigo(codigo)
                .nome(nome)
                .baseCalculo(baseContribuicao)
                .aliquota(aliquota)
                .valor(escala2(percentualDe(baseContribuicao, aliquota)))
                .dispensa(false)
                .fundamento(fundamento)
                .recolhimento(recolhimento)
                .build();
    }

    /** Aplica a tabela progressiva mensal à base tributável informada. */
    public BigDecimal tabelaProgressiva(BigDecimal baseTributavel) {
        final BigDecimal base = nz(baseTributavel);
        if (base.signum() <= 0) {
            return escala2(ZERO);
        }
        for (Faixa faixa : TABELA_PROGRESSIVA) {
            if (faixa.ate() == null || base.compareTo(faixa.ate()) <= 0) {
                final BigDecimal imposto = percentualDe(base, faixa.aliquota()).subtract(faixa.deducao());
                return escala2(imposto.max(ZERO));
            }
        }
        return escala2(ZERO);
    }

    private boolean deveReter(Boolean escolha, boolean padrao) {
        return escolha != null ? Boolean.TRUE.equals(escolha) : padrao;
    }

    private BigDecimal percentualDe(BigDecimal base, BigDecimal percentual) {
        return base.multiply(percentual).divide(CEM, ESCALA_CALCULO, RoundingMode.HALF_UP);
    }

    private BigDecimal defaultSeNulo(BigDecimal valor, BigDecimal padrao) {
        return valor != null ? valor : padrao;
    }

    private BigDecimal nz(BigDecimal valor) {
        return valor != null ? valor : ZERO;
    }

    private BigDecimal escala2(BigDecimal valor) {
        return valor.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal escala4(BigDecimal valor) {
        return valor.setScale(4, RoundingMode.HALF_UP);
    }

    /** Faixa da tabela progressiva; {@code ate} nulo representa "acima de". */
    private record Faixa(BigDecimal ate, BigDecimal aliquota, BigDecimal deducao) {
    }

}
