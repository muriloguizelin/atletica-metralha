package br.com.metralha.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String frontendUrl,
        List<String> corsAllowedOrigins,
        int orderExpirationMinutes,
        Jwt jwt,
        PagBank pagbank
) {
    public record Jwt(
            String secret,
            long expirationMs
    ) {
    }

    public record PagBank(
            String apiUrl,
            String token,
            String webhookSecret,
            String webhookUrl,
            boolean sandboxFallback
    ) {
    }
}
