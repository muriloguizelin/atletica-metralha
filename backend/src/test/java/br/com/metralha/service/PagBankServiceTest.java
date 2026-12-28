package br.com.metralha.service;

import br.com.metralha.config.AppProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PagBankServiceTest {

    private PagBankService createService(String token, String webhookSecret) {
        AppProperties props = new AppProperties(
                "https://www.atleticametralha.com.br",
                List.of("https://www.atleticametralha.com.br"),
                15,
                new AppProperties.Jwt("test-secret-key-32-chars-minimum-length", 86400000L),
                new AppProperties.PagBank("https://sandbox.api.pagseguro.com", token, webhookSecret, "", true)
        );
        return new PagBankService(RestClient.builder().build(), props, new ObjectMapper());
    }

    @Test
    void shouldValidateCorrectSha256AuthenticityToken() throws Exception {
        PagBankService service = createService("pb_token_123", "");
        String rawBody = "{\"id\":\"ORDE_1\",\"reference_id\":\"MTR-12345678\",\"charges\":[{\"id\":\"CHAR_1\",\"status\":\"PAID\"}]}";
        String expectedSig = sha256Hex("pb_token_123-" + rawBody);

        assertThat(service.isValidWebhookSignature(expectedSig, rawBody)).isTrue();
        assertThat(service.isValidWebhookSignature("tampered-signature", rawBody)).isFalse();
        assertThat(service.isValidWebhookSignature(null, rawBody)).isFalse();
    }

    @Test
    void shouldParseWebhookPayloadWithChargesArray() {
        PagBankService service = createService("pb_token_123", "");
        String rawBody = """
                {
                  "id": "ORDE_999",
                  "reference_id": "MTR-ABCD1234",
                  "charges": [
                    { "id": "CHAR_777", "status": "PAID" }
                  ]
                }
                """;

        PagBankService.WebhookEvent event = service.parseWebhookPayload(rawBody);
        assertThat(event).isNotNull();
        assertThat(event.providerPaymentId()).isEqualTo("CHAR_777");
        assertThat(event.referenceId()).isEqualTo("MTR-ABCD1234");
        assertThat(event.status()).isEqualTo("PAID");
    }

    private String sha256Hex(String value) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
        StringBuilder hex = new StringBuilder(hash.length * 2);
        for (byte b : hash) {
            hex.append(String.format("%02x", b));
        }
        return hex.toString();
    }
}
