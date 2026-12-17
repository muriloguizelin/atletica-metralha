package br.com.metralha.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class RestClientConfig {

    @Bean
    public RestClient pagBankRestClient(AppProperties appProperties) {
        String baseUrl = appProperties.pagbank().apiUrl();
        if (baseUrl == null || baseUrl.isBlank()) {
            baseUrl = "https://api.pagseguro.com";
        }
        return RestClient.builder()
                .baseUrl(baseUrl)
                .build();
    }
}
