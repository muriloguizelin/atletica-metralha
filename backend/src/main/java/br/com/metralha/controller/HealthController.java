package br.com.metralha.controller;

import br.com.metralha.service.PagBankService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final PagBankService pagBankService;

    public HealthController(PagBankService pagBankService) {
        this.pagBankService = pagBankService;
    }

    @GetMapping
    public Map<String, Object> status() {
        return Map.of(
                "status", "UP",
                "service", "metralha-backend",
                "pagbankLive", pagBankService.isLiveConfigured(),
                "timestamp", Instant.now().toString()
        );
    }
}
