package br.com.metralha.service;

import br.com.metralha.config.AppProperties;
import br.com.metralha.domain.entity.MembershipPlan;
import br.com.metralha.domain.entity.Order;
import br.com.metralha.domain.entity.OrderItem;
import br.com.metralha.domain.entity.Payment;
import br.com.metralha.domain.entity.ProductVariant;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.entity.WebhookEventRecord;
import br.com.metralha.domain.enums.OrderItemType;
import br.com.metralha.domain.enums.OrderStatus;
import br.com.metralha.dto.OrderDtos.CreateOrderItemRequest;
import br.com.metralha.dto.OrderDtos.CreateOrderRequest;
import br.com.metralha.dto.OrderDtos.OrderItemResponse;
import br.com.metralha.dto.OrderDtos.OrderResponse;
import br.com.metralha.exception.BusinessException;
import br.com.metralha.exception.InsufficientStockException;
import br.com.metralha.exception.ResourceNotFoundException;
import br.com.metralha.repository.MembershipPlanRepository;
import br.com.metralha.repository.OrderRepository;
import br.com.metralha.repository.PaymentRepository;
import br.com.metralha.repository.ProductVariantRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.repository.WebhookEventRecordRepository;
import br.com.metralha.service.PagBankService.CheckoutResult;
import br.com.metralha.service.PagBankService.WebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository orderRepository;
    private final ProductVariantRepository variantRepository;
    private final MembershipPlanRepository planRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final WebhookEventRecordRepository webhookEventRecordRepository;
    private final MembershipService membershipService;
    private final PagBankService pagBankService;
    private final CouponService couponService;
    private final AppProperties appProperties;

    public OrderService(
            OrderRepository orderRepository,
            ProductVariantRepository variantRepository,
            MembershipPlanRepository planRepository,
            UserRepository userRepository,
            PaymentRepository paymentRepository,
            WebhookEventRecordRepository webhookEventRecordRepository,
            MembershipService membershipService,
            PagBankService pagBankService,
            CouponService couponService,
            AppProperties appProperties
    ) {
        this.orderRepository = orderRepository;
        this.variantRepository = variantRepository;
        this.planRepository = planRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.webhookEventRecordRepository = webhookEventRecordRepository;
        this.membershipService = membershipService;
        this.pagBankService = pagBankService;
        this.couponService = couponService;
        this.appProperties = appProperties;
    }

    @Transactional
    public OrderResponse createOrder(Long userId, CreateOrderRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

        boolean activeMember = membershipService.isUserActiveMember(userId);

        List<CreateOrderItemRequest> sortedItems = request.items().stream()
                .sorted(Comparator.comparing(CreateOrderItemRequest::itemType)
                        .thenComparing(CreateOrderItemRequest::referenceId))
                .toList();

        Order order = new Order();
        order.setCode(generateOrderCode());
        order.setUser(user);
        order.setStatus(OrderStatus.PENDING);
        order.setMemberDiscountApplied(activeMember);
        order.setExpiresAt(Instant.now().plus(appProperties.orderExpirationMinutes(), ChronoUnit.MINUTES));

        int totalCents = 0;

        for (CreateOrderItemRequest itemReq : sortedItems) {
            if (itemReq.itemType() == OrderItemType.PRODUCT_VARIANT) {
                ProductVariant variant = variantRepository.findByIdForUpdate(itemReq.referenceId())
                        .orElseThrow(() -> new ResourceNotFoundException("Variação de produto não encontrada."));

                if (!variant.isActive() || !variant.getProduct().isActive()) {
                    throw new BusinessException("Este item não está disponível para venda no momento.");
                }

                if (variant.getStockAvailable() < itemReq.quantity()) {
                    throw new InsufficientStockException(
                            "Estoque insuficiente para " + variant.getProduct().getName() + " (" + variant.getLabel() + ")."
                    );
                }

                variant.setStockReserved(variant.getStockReserved() + itemReq.quantity());
                variantRepository.save(variant);

                int unitPrice = activeMember ? variant.getMemberPriceCents() : variant.getPriceCents();
                totalCents += unitPrice * itemReq.quantity();

                OrderItem item = new OrderItem();
                item.setItemType(OrderItemType.PRODUCT_VARIANT);
                item.setReferenceId(variant.getId());
                item.setTitle(variant.getProduct().getName());
                item.setVariantLabel(variant.getLabel());
                item.setQuantity(itemReq.quantity());
                item.setUnitPriceCents(unitPrice);
                item.setMetadataJson(itemReq.metadataJson());
                order.addItem(item);
            } else if (itemReq.itemType() == OrderItemType.MEMBERSHIP_PLAN) {
                if (itemReq.quantity() != 1) {
                    throw new BusinessException("A associação deve ser adquirida com quantidade igual a 1.");
                }
                MembershipPlan plan = planRepository.findById(itemReq.referenceId())
                        .orElseThrow(() -> new ResourceNotFoundException("Plano de associação não encontrado."));
                if (!plan.isActive()) {
                    throw new BusinessException("Este plano de associação não está ativo.");
                }

                totalCents += plan.getPriceCents();

                OrderItem item = new OrderItem();
                item.setItemType(OrderItemType.MEMBERSHIP_PLAN);
                item.setReferenceId(plan.getId());
                item.setTitle(plan.getName());
                item.setVariantLabel(plan.getDurationDays() + " dias");
                item.setQuantity(1);
                item.setUnitPriceCents(plan.getPriceCents());
                item.setMetadataJson(itemReq.metadataJson());
                order.addItem(item);
            }
        }

        int discountCents = 0;
        if (request.couponCode() != null && !request.couponCode().isBlank()) {
            CouponService.AppliedCoupon applied = couponService.applyAndConsume(request.couponCode(), totalCents);
            order.setCouponCode(applied.code());
            discountCents = applied.discountCents();
        }
        order.setDiscountCents(discountCents);
        order.setTotalCents(Math.max(100, totalCents - discountCents));
        Order savedOrder = orderRepository.save(order);

        CheckoutResult checkout = pagBankService.createCheckout(savedOrder);
        savedOrder.setCheckoutUrl(checkout.checkoutUrl());
        orderRepository.save(savedOrder);

        Payment payment = new Payment();
        payment.setOrder(savedOrder);
        payment.setProvider("PAGBANK");
        payment.setPreferenceId(checkout.checkoutId());
        payment.setStatus("WAITING");
        paymentRepository.save(payment);

        return toResponse(savedOrder, checkout.sandboxFallback());
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> listUserOrders(Long userId) {
        boolean sandbox = !pagBankService.isLiveConfigured();
        return orderRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(order -> toResponse(order, sandbox))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getUserOrder(Long userId, Long orderId) {
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado."));
        if (!order.getUser().getId().equals(userId)) {
            throw new BusinessException("Você não tem permissão para visualizar este pedido.", HttpStatus.FORBIDDEN);
        }
        return toResponse(order, !pagBankService.isLiveConfigured());
    }

    @Transactional
    public void processPagBankWebhook(WebhookEvent event) {
        if (event.referenceId() == null || event.referenceId().isBlank()) {
            log.warn("Webhook PagBank ignorado: pagamento {} sem reference_id", event.providerPaymentId());
            return;
        }

        String normalizedStatus = event.status() != null ? event.status().trim().toUpperCase() : "UNKNOWN";
        String eventKey = (event.providerPaymentId() != null ? event.providerPaymentId() : event.referenceId())
                + ":" + normalizedStatus;
        if (webhookEventRecordRepository.existsByProviderAndEventKey("PAGBANK", eventKey)) {
            log.info("Webhook PagBank duplicado ignorado (idempotência): {}", eventKey);
            return;
        }

        Order order = orderRepository.findByCodeForUpdate(event.referenceId())
                .orElseThrow(() -> new ResourceNotFoundException("Pedido referenciado não encontrado: " + event.referenceId()));

        applyPaymentStatus(order, event.providerPaymentId(), normalizedStatus, event.rawPayload());

        WebhookEventRecord record = new WebhookEventRecord();
        record.setProvider("PAGBANK");
        record.setEventKey(eventKey);
        record.setOrderCode(order.getCode());
        record.setStatus(normalizedStatus);
        webhookEventRecordRepository.save(record);
    }

    @Transactional
    public OrderResponse simulatePayment(Long userId, Long orderId, String simulatedStatus) {
        if (pagBankService.isLiveConfigured() || !appProperties.pagbank().sandboxFallback()) {
            throw new BusinessException("Simulação desabilitada quando o PagBank real está ativo.", HttpStatus.FORBIDDEN);
        }
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado."));
        if (!order.getUser().getId().equals(userId)) {
            throw new BusinessException("Você não tem permissão para alterar este pedido.", HttpStatus.FORBIDDEN);
        }

        String normalized = simulatedStatus.trim().toLowerCase();
        String providerPaymentId = "SANDBOX-PAY-" + order.getCode() + "-" + normalized;
        applyPaymentStatus(order, providerPaymentId, normalized, "{\"simulated\":true,\"status\":\"" + normalized + "\"}");
        return toResponse(order, true);
    }

    @Transactional
    public int expirePendingOrders() {
        List<Order> expired = orderRepository.findByStatusAndExpiresAtBefore(OrderStatus.PENDING, Instant.now());
        int count = 0;
        for (Order candidate : expired) {
            Order locked = orderRepository.findByIdForUpdate(candidate.getId()).orElse(null);
            if (locked == null || locked.getStatus() != OrderStatus.PENDING) {
                continue;
            }
            releaseReservedStock(locked);
            couponService.releaseUsage(locked.getCouponCode());
            locked.setStatus(OrderStatus.EXPIRED);
            orderRepository.save(locked);
            count++;
        }
        return count;
    }

    private void applyPaymentStatus(Order order, String providerPaymentId, String providerStatus, String rawPayload) {
        Payment payment = paymentRepository.findByOrderId(order.getId()).orElseGet(() -> {
            Payment created = new Payment();
            created.setOrder(order);
            created.setProvider("PAGBANK");
            return created;
        });

        String normalizedStatus = providerStatus != null ? providerStatus.trim().toUpperCase() : "WAITING";
        payment.setProvider("PAGBANK");
        payment.setProviderPaymentId(providerPaymentId);
        payment.setStatus(normalizedStatus);
        payment.setRawPayload(rawPayload);

        switch (normalizedStatus) {
            case "PAID", "APPROVED" -> {
                if (order.getStatus() == OrderStatus.PAID) {
                    paymentRepository.save(payment);
                    return;
                }
                if (order.getStatus() == OrderStatus.PENDING) {
                    confirmReservedStockAsSold(order);
                } else {
                    log.warn("Pagamento aprovado recebido para pedido {} em status {}", order.getCode(), order.getStatus());
                    reserveAndSellStockDirectly(order);
                }
                order.setStatus(OrderStatus.PAID);
                payment.setPaidAt(Instant.now());
                activateMembershipsIfAny(order);
            }
            case "DECLINED", "REJECTED", "CANCELED", "CANCELLED" -> {
                if (order.getStatus() == OrderStatus.PENDING) {
                    releaseReservedStock(order);
                    couponService.releaseUsage(order.getCouponCode());
                    order.setStatus(OrderStatus.CANCELED);
                } else if (order.getStatus() == OrderStatus.PAID && ("CANCELED".equals(normalizedStatus) || "CANCELLED".equals(normalizedStatus))) {
                    refundSoldStock(order);
                    membershipService.cancelMembershipFromOrder(order.getId());
                    order.setStatus(OrderStatus.REFUNDED);
                }
            }
            case "REFUNDED", "CHARGED_BACK" -> {
                if (order.getStatus() == OrderStatus.PAID) {
                    refundSoldStock(order);
                    membershipService.cancelMembershipFromOrder(order.getId());
                    order.setStatus(OrderStatus.REFUNDED);
                }
            }
            default -> log.info("Status intermediário PagBank '{}' recebido para pedido {}", normalizedStatus, order.getCode());
        }

        orderRepository.save(order);
        paymentRepository.save(payment);
    }

    private void confirmReservedStockAsSold(Order order) {
        for (OrderItem item : order.getItems()) {
            if (item.getItemType() == OrderItemType.PRODUCT_VARIANT) {
                ProductVariant variant = variantRepository.findByIdForUpdate(item.getReferenceId()).orElse(null);
                if (variant != null) {
                    variant.setStockReserved(Math.max(0, variant.getStockReserved() - item.getQuantity()));
                    variant.setStockSold(variant.getStockSold() + item.getQuantity());
                    variantRepository.save(variant);
                }
            }
        }
    }

    private void reserveAndSellStockDirectly(Order order) {
        for (OrderItem item : order.getItems()) {
            if (item.getItemType() == OrderItemType.PRODUCT_VARIANT) {
                ProductVariant variant = variantRepository.findByIdForUpdate(item.getReferenceId()).orElse(null);
                if (variant != null) {
                    variant.setStockSold(variant.getStockSold() + item.getQuantity());
                    variantRepository.save(variant);
                }
            }
        }
    }

    private void releaseReservedStock(Order order) {
        for (OrderItem item : order.getItems()) {
            if (item.getItemType() == OrderItemType.PRODUCT_VARIANT) {
                ProductVariant variant = variantRepository.findByIdForUpdate(item.getReferenceId()).orElse(null);
                if (variant != null) {
                    variant.setStockReserved(Math.max(0, variant.getStockReserved() - item.getQuantity()));
                    variantRepository.save(variant);
                }
            }
        }
    }

    private void refundSoldStock(Order order) {
        for (OrderItem item : order.getItems()) {
            if (item.getItemType() == OrderItemType.PRODUCT_VARIANT) {
                ProductVariant variant = variantRepository.findByIdForUpdate(item.getReferenceId()).orElse(null);
                if (variant != null) {
                    variant.setStockSold(Math.max(0, variant.getStockSold() - item.getQuantity()));
                    variantRepository.save(variant);
                }
            }
        }
    }

    private void activateMembershipsIfAny(Order order) {
        for (OrderItem item : order.getItems()) {
            if (item.getItemType() == OrderItemType.MEMBERSHIP_PLAN) {
                membershipService.activateMembershipFromOrder(order.getUser(), item.getReferenceId(), order);
            }
        }
    }

    private String generateOrderCode() {
        return "MTR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    public OrderResponse toResponse(Order order, boolean sandboxPayment) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(i -> new OrderItemResponse(
                        i.getId(),
                        i.getItemType(),
                        i.getReferenceId(),
                        i.getTitle(),
                        i.getVariantLabel(),
                        i.getQuantity(),
                        i.getUnitPriceCents(),
                        i.getMetadataJson()
                ))
                .toList();

        User buyer = order.getUser();
        return new OrderResponse(
                order.getId(),
                order.getCode(),
                order.getStatus(),
                order.getTotalCents(),
                order.getCouponCode(),
                order.getDiscountCents() != null ? order.getDiscountCents() : 0,
                order.isMemberDiscountApplied(),
                order.isDelivered(),
                order.getDeliveredAt(),
                order.getCheckoutUrl(),
                sandboxPayment,
                order.getExpiresAt(),
                order.getCreatedAt(),
                buyer != null ? buyer.getName() : null,
                buyer != null ? buyer.getEmail() : null,
                buyer != null ? buyer.getCpf() : null,
                buyer != null ? buyer.getRa() : null,
                itemResponses
        );
    }
}
