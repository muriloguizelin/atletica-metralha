package br.com.metralha.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class OrderExpirationScheduler {

    private static final Logger log = LoggerFactory.getLogger(OrderExpirationScheduler.class);

    private final OrderService orderService;

    public OrderExpirationScheduler(OrderService orderService) {
        this.orderService = orderService;
    }

    @Scheduled(fixedDelay = 60000)
    public void releaseExpiredReservations() {
        int expiredCount = orderService.expirePendingOrders();
        if (expiredCount > 0) {
            log.info("Pedidos pendentes expirados e estoque liberado: {}", expiredCount);
        }
    }
}
