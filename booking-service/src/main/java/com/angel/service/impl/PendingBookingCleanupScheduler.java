package com.angel.service.impl;

import com.angel.service.BookingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class PendingBookingCleanupScheduler {

    private final BookingService bookingService;

    @Value("${booking.pending-expiration-minutes:15}")
    private long pendingExpirationMinutes;

    @Scheduled(fixedDelayString = "${booking.pending-cleanup-interval-ms:60000}")
    public void releaseAbandonedPendingBookings() {
        long minutes = Math.max(1L, pendingExpirationMinutes);
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(minutes);
        int cancelledCount = bookingService.expirePendingBookings(cutoff);
        if (cancelledCount > 0) {
            log.info("Auto-cancelled {} abandoned PENDING bookings older than {} minutes", cancelledCount, minutes);
        }
    }
}
