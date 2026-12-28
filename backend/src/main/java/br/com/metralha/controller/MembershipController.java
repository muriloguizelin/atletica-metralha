package br.com.metralha.controller;

import br.com.metralha.domain.enums.OrderItemType;
import br.com.metralha.dto.MembershipDtos.MembershipResponse;
import br.com.metralha.dto.MembershipDtos.PlanResponse;
import br.com.metralha.dto.OrderDtos.CreateOrderItemRequest;
import br.com.metralha.dto.OrderDtos.CreateOrderRequest;
import br.com.metralha.dto.OrderDtos.OrderResponse;
import br.com.metralha.security.AuthenticatedUser;
import br.com.metralha.service.IdempotencyService;
import br.com.metralha.service.MembershipService;
import br.com.metralha.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/memberships")
public class MembershipController {

    private final MembershipService membershipService;
    private final OrderService orderService;
    private final IdempotencyService idempotencyService;

    public MembershipController(
            MembershipService membershipService,
            OrderService orderService,
            IdempotencyService idempotencyService
    ) {
        this.membershipService = membershipService;
        this.orderService = orderService;
        this.idempotencyService = idempotencyService;
    }

    @GetMapping("/plans")
    public List<PlanResponse> listPlans() {
        return membershipService.listActivePlans();
    }

    @GetMapping("/me")
    public List<MembershipResponse> myMemberships(@AuthenticationPrincipal AuthenticatedUser current) {
        return membershipService.listUserMemberships(current.id());
    }

    @PostMapping("/subscribe/{planId}")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse subscribe(
            @AuthenticationPrincipal AuthenticatedUser current,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @PathVariable Long planId
    ) {
        CreateOrderItemRequest item = new CreateOrderItemRequest(OrderItemType.MEMBERSHIP_PLAN, planId, 1, null);
        CreateOrderRequest request = new CreateOrderRequest(List.of(item), null);
        return idempotencyService.execute(
                idempotencyKey,
                current.id(),
                "POST:/api/memberships/subscribe/" + planId,
                request,
                OrderResponse.class,
                () -> orderService.createOrder(current.id(), request)
        );
    }
}
