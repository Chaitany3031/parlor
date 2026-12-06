package com.angel.service.impl;

import com.angel.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class PaymentCleanupScheduler {

    private final PaymentService paymentService;

    @Value("${payment.pending-expiration-minutes:15}")
    private long pendingExpirationMinutes;

    @Scheduled(fixedDelayString = "${payment.pending-cleanup-interval-ms:60000}")
    public void cleanupExpiredPendingPayments() {
        long minutes = Math.max(1L, pendingExpirationMinutes);
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(minutes);
        int expiredCount = paymentService.expireStalePendingOrders(cutoff);
        if (expiredCount > 0) {
            log.info("Marked {} stale pending payment orders as FAILED", expiredCount);
        }
    }
}
