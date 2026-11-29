package br.gov.serpro.rtc.domain.service.frete;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import br.gov.serpro.rtc.api.model.frete.RetencaoCte;
import br.gov.serpro.rtc.domain.model.enumeration.TipoTransportador;

/**
 * Trava as bases legais das retenções do CT-e. Cada teste corresponde a um
 * critério de aceite do plano N5; se um número mudar sem a norma mudar, o teste
 * falha.
 */
class RetencaoCteServiceTest {

    private static final BigDecimal FREIGHT_EXEMPLO = new BigDecimal("5955.00");

    private final RetencaoCteService service = new RetencaoCteService();

    private List<RetencaoCte> calcular(BigDecimal base, TipoTransportador tipo) {
        return service.calcular(base, tipo, null, null, null, null, null, null, null);
    }

    private RetencaoCte porCodigo(List<RetencaoCte> retencoes, String codigo) {
        return retencoes.stream()
                .filter(r -> codigo.equals(r.getCodigo()))
                .findFirst()
                .orElse(null);
    }

    private BigDecimal total(List<RetencaoCte> retencoes) {
        return retencoes.stream()
                .map(RetencaoCte::getValor)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Test
    @DisplayName("TDE: IRRF de 1,2% sobre o frete e nenhuma contribuição")
    void tdeRetemApenasIrrf() {
        final List<RetencaoCte> retencoes = calcular(FREIGHT_EXEMPLO, TipoTransportador.TDE);

        assertEquals(1, retencoes.size());
        final RetencaoCte irrf = porCodigo(retencoes, "IRRF");
        assertEquals(new BigDecimal("5955.00"), irrf.getBaseCalculo());
        assertEquals(new BigDecimal("1.20"), irrf.getAliquota());
        assertEquals(new BigDecimal("71.46"), irrf.getValor());
        assertFalse(irrf.getDispensa());
        assertEquals(new BigDecimal("71.46"), total(retencoes));
        assertEquals(new BigDecimal("5883.54"), FREIGHT_EXEMPLO.subtract(total(retencoes)));
        assertNull(porCodigo(retencoes, "INSS"));
        assertNull(porCodigo(retencoes, "SEST_SENAT"));
    }

    @Test
    @DisplayName("TAC: IRRF isento, INSS de 11% e SEST/SENAT de 2,5% sobre 20% do frete")
    void tacRetemSobreVintePorCento() {
        final List<RetencaoCte> retencoes = calcular(FREIGHT_EXEMPLO, TipoTransportador.TAC);

        final RetencaoCte irrf = porCodigo(retencoes, "IRRF");
        assertEquals(new BigDecimal("595.50"), irrf.getBaseCalculo());
        assertEquals(new BigDecimal("0.00"), irrf.getValor());
        assertTrue(irrf.getDispensa());

        final RetencaoCte inss = porCodigo(retencoes, "INSS");
        assertEquals(new BigDecimal("1191.00"), inss.getBaseCalculo());
        assertEquals(new BigDecimal("11.00"), inss.getAliquota());
        assertEquals(new BigDecimal("131.01"), inss.getValor());

        final RetencaoCte sest = porCodigo(retencoes, "SEST_SENAT");
        assertEquals(new BigDecimal("1191.00"), sest.getBaseCalculo());
        assertEquals(new BigDecimal("2.50"), sest.getAliquota());
        assertEquals(new BigDecimal("29.78"), sest.getValor());

        assertEquals(new BigDecimal("160.79"), total(retencoes));
        assertEquals(new BigDecimal("5794.21"), FREIGHT_EXEMPLO.subtract(total(retencoes)));
    }

    @Test
    @DisplayName("TAC: IRRF pela tabela progressiva sobre 10% do frete")
    void tacIrrfUsaTabelaProgressiva() {
        final List<RetencaoCte> retencoes = calcular(new BigDecimal("50000.00"), TipoTransportador.TAC);

        final RetencaoCte irrf = porCodigo(retencoes, "IRRF");
        assertEquals(new BigDecimal("5000.00"), irrf.getBaseCalculo());
        assertEquals(new BigDecimal("479.00"), irrf.getValor());
    }

    @Test
    @DisplayName("TAC: a base acumulada do mês entra na tabela e o CT-e retém a diferença")
    void tacIrrfConsideraBaseAcumulada() {
        final List<RetencaoCte> retencoes = service.calcular(new BigDecimal("20000.00"),
            TipoTransportador.TAC, null, null, null, new BigDecimal("3000.00"), null, null, null);

        final RetencaoCte irrf = porCodigo(retencoes, "IRRF");
        assertEquals(new BigDecimal("5000.00"), irrf.getBaseCalculo());
        assertEquals(new BigDecimal("410.44"), irrf.getValor());
    }

    @Test
    @DisplayName("IRRF de empresa abaixo de R$ 10,00 é dispensado")
    void irrfAbaixoDoMinimoEDispensado() {
        final List<RetencaoCte> retencoes = calcular(new BigDecimal("500.00"), TipoTransportador.TDE);

        final RetencaoCte irrf = porCodigo(retencoes, "IRRF");
        assertTrue(irrf.getDispensa());
        assertEquals(new BigDecimal("0.00"), irrf.getValor());
        assertEquals(new BigDecimal("0.00"), total(retencoes));
    }

    @Test
    @DisplayName("MEI e Simples são PJ: só IRRF de 1,2%, sem INSS nem SEST/SENAT")
    void meiESimplesSofremApenasIrrf() {
        for (TipoTransportador tipo : List.of(TipoTransportador.MEI, TipoTransportador.SIMPLES)) {
            final List<RetencaoCte> retencoes = calcular(FREIGHT_EXEMPLO, tipo);
            assertEquals(1, retencoes.size(), tipo.name());
            assertEquals(new BigDecimal("71.46"), porCodigo(retencoes, "IRRF").getValor(), tipo.name());
        }
    }
}
