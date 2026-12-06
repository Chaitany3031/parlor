package com.angel.messaging;

import com.angel.modal.PaymentOrder;
import com.angel.service.BookingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class BookingEventConsumer {
    private final BookingService bookingService;
    private final RabbitTemplate rabbitTemplate;

    @RabbitListener(queues = "booking-queue")
    public void bookingUpdateListener(PaymentOrder paymentOrder) throws Exception {
        try {
            bookingService.bookingSuccess(paymentOrder);
        } catch (IllegalStateException | IllegalArgumentException ex) {
            log.warn("Moving rejected booking payment event (bookingId={}) to DLQ: {}",
                    paymentOrder != null ? paymentOrder.getBookingId() : null, ex.getMessage());
            rabbitTemplate.convertAndSend("booking-queue.dlq", paymentOrder);
        }
    }
}
