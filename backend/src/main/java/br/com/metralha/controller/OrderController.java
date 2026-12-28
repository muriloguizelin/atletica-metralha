package br.com.metralha.controller;

import br.com.metralha.dto.OrderDtos.CreateOrderRequest;
import br.com.metralha.dto.OrderDtos.OrderResponse;
import br.com.metralha.dto.OrderDtos.SimulatePaymentRequest;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.IdempotencyService;
import br.com.metralha.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final IdempotencyService idempotencyService;

    public OrderController(OrderService orderService, IdempotencyService idempotencyService) {
        this.orderService = orderService;
        this.idempotencyService = idempotencyService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse createOrder(
            @AuthenticationPrincipal AuthenticatedUser current,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreateOrderRequest request
    ) {
        return idempotencyService.execute(
                idempotencyKey,
                current.id(),
                "POST:/api/orders",
                request,
                OrderResponse.class,
                () -> orderService.createOrder(current.id(), request)
        );
    }

    @GetMapping("/me")
    public List<OrderResponse> myOrders(@AuthenticationPrincipal AuthenticatedUser current) {
        return orderService.listUserOrders(current.id());
    }

    @GetMapping("/{orderId}")
    public OrderResponse getOrder(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long orderId
    ) {
        return orderService.getUserOrder(current.id(), orderId);
    }

    @PostMapping("/{orderId}/simulate-payment")
    public OrderResponse simulatePayment(
            @AuthenticationPrincipal AuthenticatedUser current,
            @PathVariable Long orderId,
            @Valid @RequestBody SimulatePaymentRequest request
    ) {
        return orderService.simulatePayment(current.id(), orderId, request.status());
    }
}
