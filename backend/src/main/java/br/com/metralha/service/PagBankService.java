package br.com.metralha.service;

import br.com.metralha.config.AppProperties;
import br.com.metralha.domain.entity.Order;
import br.com.metralha.domain.entity.OrderItem;
import br.com.metralha.domain.entity.User;
import br.com.metralha.exception.BusinessException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class PagBankService {

    private static final Logger log = LoggerFactory.getLogger(PagBankService.class);
    private static final DateTimeFormatter PAGBANK_DATE_FORMAT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX").withZone(ZoneOffset.ofHours(-3));

    private final RestClient restClient;
    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;

    public PagBankService(RestClient pagBankRestClient, AppProperties appProperties, ObjectMapper objectMapper) {
        this.restClient = pagBankRestClient;
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
    }

    public record CheckoutResult(
            String checkoutId,
            String checkoutUrl,
            boolean sandboxFallback
    ) {
    }

    public record WebhookEvent(
            String providerPaymentId,
            String status,
            String referenceId,
            String rawPayload
    ) {
    }

    public boolean isLiveConfigured() {
        String token = appProperties.pagbank().token();
        return token != null && !token.isBlank();
    }

    public CheckoutResult createCheckout(Order order) {
        if (!isLiveConfigured()) {
            if (!appProperties.pagbank().sandboxFallback()) {
                throw new BusinessException("PagBank não configurado no servidor.", HttpStatus.SERVICE_UNAVAILABLE);
            }
            String fallbackUrl = appProperties.frontendUrl() + "/pedidos?sandboxOrder=" + order.getId();
            return new CheckoutResult("SANDBOX-PB-" + order.getCode(), fallbackUrl, true);
        }

        List<Map<String, Object>> items = buildPagBankItems(order);

        Map<String, Object> body = new HashMap<>();
        body.put("reference_id", order.getCode());
        body.put("expiration_date", PAGBANK_DATE_FORMAT.format(order.getExpiresAt()));
        body.put("customer_modifiable", true);
        body.put("items", items);
        body.put("payment_methods", List.of(
                Map.of("type", "PIX"),
                Map.of("type", "CREDIT_CARD"),
                Map.of("type", "DEBIT_CARD"),
                Map.of("type", "BOLETO")
        ));
        body.put("redirect_url", appProperties.frontendUrl() + "/pedidos?status=return&order=" + order.getCode());
        body.put("return_url", appProperties.frontendUrl() + "/pedidos?order=" + order.getCode());

        Map<String, Object> customer = buildCustomer(order.getUser());
        if (!customer.isEmpty()) {
            body.put("customer", customer);
        }

        String webhookUrl = appProperties.pagbank().webhookUrl();
        if (webhookUrl != null && !webhookUrl.isBlank()) {
            body.put("notification_urls", List.of(webhookUrl));
            body.put("payment_notification_urls", List.of(webhookUrl));
        }

        try {
            Map<String, Object> response = restClient.post()
                    .uri("/checkouts")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + appProperties.pagbank().token())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            String payUrl = extractPayLink(response);
            if (response == null || payUrl == null) {
                throw new BusinessException("Não foi possível gerar o link de pagamento no PagBank.", HttpStatus.BAD_GATEWAY);
            }

            String checkoutId = String.valueOf(response.get("id"));
            return new CheckoutResult(checkoutId, payUrl, false);
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Falha ao criar checkout no PagBank para pedido {}", order.getCode(), ex);
            throw new BusinessException("Erro ao comunicar com o PagBank. Tente novamente.", HttpStatus.BAD_GATEWAY);
        }
    }

    public boolean isValidWebhookSignature(String authenticityToken, String rawBody) {
        String secret = appProperties.pagbank().webhookSecret();
        if (secret == null || secret.isBlank()) {
            secret = appProperties.pagbank().token();
        }
        if (secret == null || secret.isBlank()) {
            return true;
        }
        if (authenticityToken == null || authenticityToken.isBlank()) {
            return false;
        }

        String expected = sha256Hex(secret + "-" + (rawBody != null ? rawBody : ""));
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                authenticityToken.trim().toLowerCase().getBytes(StandardCharsets.UTF_8)
        );
    }

    /**
     * Valida a autenticidade do webhook:
     * 1) Se x-authenticity-token conferir com SHA-256(secret + "-" + rawBody), aceita direto.
     * 2) Caso contrário (ex.: notificações de Checkout PagBank sem x-authenticity-token ou diferença de assinatura),
     *    consulta a própria API do PagBank (GET /orders/{id} ou GET /checkouts/{id}) com o Bearer token
     *    e usa o estado autoritativo retornado pelo servidor do PagBank.
     */
    public WebhookEvent verifyAndParseWebhook(String authenticityToken, String rawBody) {
        if (isValidWebhookSignature(authenticityToken, rawBody)) {
            return parseWebhookPayload(rawBody);
        }

        if (!isLiveConfigured()) {
            throw new BusinessException("Assinatura do webhook PagBank inválida.", HttpStatus.UNAUTHORIZED);
        }

        WebhookEvent unverified = parseWebhookPayload(rawBody);
        String resourceId = extractTopLevelId(rawBody);
        if (resourceId == null || resourceId.isBlank()) {
            log.warn("Webhook PagBank sem assinatura válida e sem id consultável (header presente: {})",
                    authenticityToken != null && !authenticityToken.isBlank());
            throw new BusinessException("Assinatura do webhook PagBank inválida.", HttpStatus.UNAUTHORIZED);
        }

        try {
            String path;
            if (resourceId.startsWith("ORDE_")) {
                path = "/orders/" + resourceId;
            } else if (resourceId.startsWith("CHEC_")) {
                path = "/checkouts/" + resourceId;
            } else if (resourceId.startsWith("CHAR_")) {
                path = "/charges/" + resourceId;
            } else {
                log.warn("Webhook PagBank com id não suportado para verificação ativa: {}", resourceId);
                throw new BusinessException("Assinatura do webhook PagBank inválida.", HttpStatus.UNAUTHORIZED);
            }

            String verifiedJson = restClient.get()
                    .uri(path)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + appProperties.pagbank().token())
                    .retrieve()
                    .body(String.class);

            if (verifiedJson == null || verifiedJson.isBlank()) {
                throw new BusinessException("Não foi possível confirmar a transação no PagBank.", HttpStatus.UNAUTHORIZED);
            }

            // Se for CHECKOUT e contiver orders[0].id, consulta o pedido para obter o status da cobrança (PAID)
            if (resourceId.startsWith("CHEC_")) {
                String linkedOrderId = extractFirstOrderIdFromCheckout(verifiedJson);
                if (linkedOrderId != null && linkedOrderId.startsWith("ORDE_")) {
                    String orderJson = restClient.get()
                            .uri("/orders/" + linkedOrderId)
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + appProperties.pagbank().token())
                            .retrieve()
                            .body(String.class);
                    if (orderJson != null && !orderJson.isBlank()) {
                        verifiedJson = orderJson;
                    }
                }
            }

            WebhookEvent verified = parseWebhookPayload(verifiedJson);
            log.info("Webhook PagBank verificado via consulta ativa em {} -> ref={}, status={}",
                    path,
                    verified != null ? verified.referenceId() : (unverified != null ? unverified.referenceId() : null),
                    verified != null ? verified.status() : null);
            return verified;
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Falha ao verificar webhook PagBank ({}) via API: {}", resourceId, ex.getMessage());
            throw new BusinessException("Assinatura do webhook PagBank inválida.", HttpStatus.UNAUTHORIZED);
        }
    }

    private String extractTopLevelId(String rawBody) {
        if (rawBody == null || rawBody.isBlank()) return null;
        try {
            Map<String, Object> payload = objectMapper.readValue(rawBody, new TypeReference<>() {});
            return asString(payload.get("id"));
        } catch (Exception ex) {
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    private String extractFirstOrderIdFromCheckout(String checkoutJson) {
        try {
            Map<String, Object> payload = objectMapper.readValue(checkoutJson, new TypeReference<>() {});
            Object ordersObj = payload.get("orders");
            if (ordersObj instanceof List<?> orders && !orders.isEmpty() && orders.get(0) instanceof Map<?, ?> first) {
                return asString(first.get("id"));
            }
            return null;
        } catch (Exception ex) {
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    public WebhookEvent parseWebhookPayload(String rawBody) {
        if (rawBody == null || rawBody.isBlank()) {
            return null;
        }
        try {
            Map<String, Object> payload = objectMapper.readValue(rawBody, new TypeReference<>() {});
            String referenceId = asString(payload.get("reference_id"));
            String paymentId = asString(payload.get("id"));
            String status = asString(payload.get("status"));

            Object chargesObj = payload.get("charges");
            if (chargesObj instanceof List<?> charges && !charges.isEmpty()) {
                Object firstCharge = charges.get(0);
                if (firstCharge instanceof Map<?, ?> chargeMap) {
                    String chargeId = asString(chargeMap.get("id"));
                    String chargeStatus = asString(chargeMap.get("status"));
                    String chargeRef = asString(chargeMap.get("reference_id"));
                    if (chargeId != null) {
                        paymentId = chargeId;
                    }
                    if (chargeStatus != null) {
                        status = chargeStatus;
                    }
                    if (referenceId == null && chargeRef != null) {
                        referenceId = chargeRef;
                    }
                }
            }

            if (referenceId == null || status == null) {
                return null;
            }
            return new WebhookEvent(paymentId, status, referenceId, rawBody);
        } catch (Exception ex) {
            log.error("Falha ao interpretar payload do webhook PagBank", ex);
            throw new BusinessException("Payload de webhook PagBank inválido.", HttpStatus.BAD_REQUEST);
        }
    }

    private Map<String, Object> buildCustomer(User user) {
        Map<String, Object> customer = new HashMap<>();
        if (user == null) {
            return customer;
        }
        if (user.getName() != null && !user.getName().isBlank()) {
            customer.put("name", user.getName().trim());
        }
        if (user.getEmail() != null && !user.getEmail().isBlank()) {
            customer.put("email", user.getEmail().trim());
        }
        if (user.getCpf() != null) {
            String digits = user.getCpf().replaceAll("\\D", "");
            if (digits.length() == 11) {
                customer.put("tax_id", digits);
            }
        }
        return customer;
    }

    private List<Map<String, Object>> buildPagBankItems(Order order) {
        int discountCents = order.getDiscountCents() != null ? order.getDiscountCents() : 0;
        if (discountCents <= 0) {
            return order.getItems().stream().map(this::toPagBankItem).toList();
        }

        // Flatten or apply coupon proportionally so the sum of PagBank line items equals order.totalCents exactly
        int subtotal = order.getItems().stream()
                .mapToInt(i -> i.getUnitPriceCents() * i.getQuantity())
                .sum();
        if (subtotal <= 0) {
            return order.getItems().stream().map(this::toPagBankItem).toList();
        }

        int targetTotal = Math.max(100, order.getTotalCents());
        List<Map<String, Object>> result = new ArrayList<>();
        int remainingTarget = targetTotal;
        List<OrderItem> orderItems = order.getItems();

        for (int idx = 0; idx < orderItems.size(); idx++) {
            OrderItem item = orderItems.get(idx);
            String name = item.getVariantLabel() != null && !item.getVariantLabel().isBlank()
                    ? item.getTitle() + " (" + item.getVariantLabel() + ")"
                    : item.getTitle();
            if (order.getCouponCode() != null && !order.getCouponCode().isBlank()) {
                name = name + " [Cupom " + order.getCouponCode() + "]";
            }
            if (name.length() > 64) {
                name = name.substring(0, 64);
            }

            int lineSubtotal = item.getUnitPriceCents() * item.getQuantity();
            int lineTarget;
            if (idx == orderItems.size() - 1) {
                lineTarget = Math.max(1, remainingTarget);
            } else {
                lineTarget = Math.max(1, (int) Math.round((double) lineSubtotal * targetTotal / subtotal));
                remainingTarget = Math.max(1, remainingTarget - lineTarget);
            }

            // Send quantity=1 with the discounted line total when quantity > 1 to avoid rounding drift
            if (item.getQuantity() > 1) {
                String qtyName = item.getQuantity() + "x " + name;
                if (qtyName.length() > 64) {
                    qtyName = qtyName.substring(0, 64);
                }
                result.add(Map.of(
                        "reference_id", String.valueOf(item.getReferenceId()),
                        "name", qtyName,
                        "quantity", 1,
                        "unit_amount", lineTarget
                ));
            } else {
                result.add(Map.of(
                        "reference_id", String.valueOf(item.getReferenceId()),
                        "name", name,
                        "quantity", 1,
                        "unit_amount", lineTarget
                ));
            }
        }
        return result;
    }

    private Map<String, Object> toPagBankItem(OrderItem item) {
        String name = item.getVariantLabel() != null && !item.getVariantLabel().isBlank()
                ? item.getTitle() + " (" + item.getVariantLabel() + ")"
                : item.getTitle();
        if (name.length() > 64) {
            name = name.substring(0, 64);
        }
        return Map.of(
                "reference_id", String.valueOf(item.getReferenceId()),
                "name", name,
                "quantity", item.getQuantity(),
                "unit_amount", item.getUnitPriceCents()
        );
    }

    @SuppressWarnings("unchecked")
    private String extractPayLink(Map<String, Object> response) {
        if (response == null) {
            return null;
        }
        Object linksObj = response.get("links");
        if (linksObj instanceof List<?> links) {
            List<Map<?, ?>> linkMaps = new ArrayList<>();
            for (Object l : links) {
                if (l instanceof Map<?, ?> map) {
                    linkMaps.add(map);
                }
            }
            for (Map<?, ?> map : linkMaps) {
                if ("PAY".equalsIgnoreCase(asString(map.get("rel")))) {
                    return asString(map.get("href"));
                }
            }
        }
        return null;
    }

    private String asString(Object value) {
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value).trim();
        return text.isEmpty() ? null : text;
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao calcular SHA-256", ex);
        }
    }
}
