package br.com.metralha.service;

import br.com.metralha.config.AppProperties;
import br.com.metralha.domain.entity.Order;
import br.com.metralha.domain.entity.OrderItem;
import br.com.metralha.domain.entity.Payment;
import br.com.metralha.domain.entity.Product;
import br.com.metralha.domain.entity.ProductVariant;
import br.com.metralha.domain.entity.User;
import br.com.metralha.domain.entity.WebhookEventRecord;
import br.com.metralha.domain.enums.OrderItemType;
import br.com.metralha.domain.enums.OrderStatus;
import br.com.metralha.dto.OrderDtos.CreateOrderItemRequest;
import br.com.metralha.dto.OrderDtos.CreateOrderRequest;
import br.com.metralha.dto.OrderDtos.OrderResponse;
import br.com.metralha.exception.InsufficientStockException;
import br.com.metralha.repository.MembershipPlanRepository;
import br.com.metralha.repository.OrderRepository;
import br.com.metralha.repository.PaymentRepository;
import br.com.metralha.repository.ProductVariantRepository;
import br.com.metralha.repository.UserRepository;
import br.com.metralha.repository.WebhookEventRecordRepository;
import br.com.metralha.service.PagBankService.CheckoutResult;
import br.com.metralha.service.PagBankService.WebhookEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private ProductVariantRepository variantRepository;
    @Mock private MembershipPlanRepository planRepository;
    @Mock private UserRepository userRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private WebhookEventRecordRepository webhookEventRecordRepository;
    @Mock private MembershipService membershipService;
    @Mock private PagBankService pagBankService;
    @Mock private CouponService couponService;

    private OrderService orderService;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties(
                "http://localhost:3000",
                List.of("http://localhost:3000"),
                15,
                new AppProperties.Jwt("secret-key-minimum-32-characters-long", 86400000L),
                new AppProperties.PagBank("https://sandbox.api.pagseguro.com", "", "", "", true)
        );
        orderService = new OrderService(
                orderRepository,
                variantRepository,
                planRepository,
                userRepository,
                paymentRepository,
                webhookEventRecordRepository,
                membershipService,
                pagBankService,
                couponService,
                props
        );
    }

    @Test
    void shouldReserveStockAndApplyCouponOnCreateOrder() {
        User user = new User();
        user.setName("Aluno Teste");
        user.setEmail("aluno@ufmt.br");

        Product product = new Product();
        product.setName("Camiseta Oversized");
        product.setActive(true);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setLabel("M");
        variant.setPriceCents(10000);
        variant.setMemberPriceCents(8000);
        variant.setStockTotal(10);
        variant.setStockReserved(0);
        variant.setStockSold(0);
        variant.setActive(true);

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(membershipService.isUserActiveMember(1L)).thenReturn(false);
        when(variantRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(variant));
        when(couponService.applyAndConsume("CALOURO2026", 10000))
                .thenReturn(new CouponService.AppliedCoupon("CALOURO2026", 1000));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(pagBankService.createCheckout(any(Order.class)))
                .thenReturn(new CheckoutResult("CHEC_1", "https://pay.pagbank.com/1", false));

        CreateOrderRequest req = new CreateOrderRequest(
                List.of(new CreateOrderItemRequest(OrderItemType.PRODUCT_VARIANT, 5L, 1, null)),
                "CALOURO2026"
        );

        OrderResponse res = orderService.createOrder(1L, req);

        assertThat(variant.getStockReserved()).isEqualTo(1);
        assertThat(res.couponCode()).isEqualTo("CALOURO2026");
        assertThat(res.discountCents()).isEqualTo(1000);
        assertThat(res.totalCents()).isEqualTo(9000);
    }

    @Test
    void shouldRejectOrderWhenStockIsInsufficient() {
        User user = new User();
        Product product = new Product();
        product.setName("Caneca 2026");
        product.setActive(true);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setLabel("Único");
        variant.setStockTotal(1);
        variant.setStockReserved(1);
        variant.setStockSold(0);
        variant.setActive(true);

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(membershipService.isUserActiveMember(1L)).thenReturn(false);
        when(variantRepository.findByIdForUpdate(9L)).thenReturn(Optional.of(variant));

        CreateOrderRequest req = new CreateOrderRequest(
                List.of(new CreateOrderItemRequest(OrderItemType.PRODUCT_VARIANT, 9L, 1, null)),
                null
        );

        assertThatThrownBy(() -> orderService.createOrder(1L, req))
                .isInstanceOf(InsufficientStockException.class);
    }

    @Test
    void shouldIgnoreDuplicatePagBankWebhookEventIdempotently() {
        when(webhookEventRecordRepository.existsByProviderAndEventKey("PAGBANK", "CHAR_1:PAID"))
                .thenReturn(true);

        orderService.processPagBankWebhook(new WebhookEvent("CHAR_1", "PAID", "MTR-11111111", "{}"));

        verify(orderRepository, never()).findByCodeForUpdate(any());
        verify(webhookEventRecordRepository, never()).save(any());
    }

    @Test
    void shouldConfirmStockAndRecordWebhookEventOnFirstPaidNotification() {
        Product product = new Product();
        product.setName("Moletom");
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setStockTotal(5);
        variant.setStockReserved(2);
        variant.setStockSold(0);

        Order order = new Order();
        order.setCode("MTR-22222222");
        order.setStatus(OrderStatus.PENDING);
        OrderItem item = new OrderItem();
        item.setItemType(OrderItemType.PRODUCT_VARIANT);
        item.setReferenceId(12L);
        item.setQuantity(2);
        order.addItem(item);

        when(webhookEventRecordRepository.existsByProviderAndEventKey("PAGBANK", "CHAR_2:PAID"))
                .thenReturn(false);
        when(orderRepository.findByCodeForUpdate("MTR-22222222")).thenReturn(Optional.of(order));
        when(paymentRepository.findByOrderId(any())).thenReturn(Optional.of(new Payment()));
        when(variantRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(variant));

        orderService.processPagBankWebhook(new WebhookEvent("CHAR_2", "PAID", "MTR-22222222", "{}"));

        assertThat(order.getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(variant.getStockReserved()).isEqualTo(0);
        assertThat(variant.getStockSold()).isEqualTo(2);
        verify(webhookEventRecordRepository).save(any(WebhookEventRecord.class));
    }
}
