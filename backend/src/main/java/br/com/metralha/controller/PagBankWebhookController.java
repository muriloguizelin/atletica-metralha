package br.com.metralha.controller;

import br.com.metralha.exception.BusinessException;
import br.com.metralha.service.OrderService;
import br.com.metralha.service.PagBankService;
import br.com.metralha.service.PagBankService.WebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/webhooks/pagbank")
public class PagBankWebhookController {

    private static final Logger log = LoggerFactory.getLogger(PagBankWebhookController.class);

    private final PagBankService pagBankService;
    private final OrderService orderService;

    public PagBankWebhookController(PagBankService pagBankService, OrderService orderService) {
        this.pagBankService = pagBankService;
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<Map<String, String>> receiveNotification(
            @RequestHeader(value = "x-authenticity-token", required = false) String authenticityToken,
            @RequestBody(required = false) String rawBody
    ) {
        if (!pagBankService.isValidWebhookSignature(authenticityToken, rawBody)) {
            throw new BusinessException("Assinatura do webhook PagBank inválida.", HttpStatus.UNAUTHORIZED);
        }

        WebhookEvent event = pagBankService.parseWebhookPayload(rawBody);
        if (event == null) {
            log.info("Webhook PagBank recebido sem reference_id/status acionável.");
            return ResponseEntity.ok(Map.of("received", "true"));
        }

        orderService.processPagBankWebhook(event);
        return ResponseEntity.ok(Map.of("received", "true"));
    }
}
