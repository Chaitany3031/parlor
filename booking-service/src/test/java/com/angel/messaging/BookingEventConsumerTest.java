package com.angel.messaging;

import com.angel.configuration.RabbitMQConfig;
import com.angel.modal.PaymentOrder;
import com.angel.service.BookingService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookingEventConsumerTest {

    @Mock
    private BookingService bookingService;

    @Mock
    private RabbitTemplate rabbitTemplate;

    @InjectMocks
    private BookingEventConsumer bookingEventConsumer;

    @Test
    void routesUnprocessablePaymentEventToDlqInsteadOfRequeueLoop() throws Exception {
        PaymentOrder cancelledTarget = new PaymentOrder();
        cancelledTarget.setBookingId(88L);
        cancelledTarget.setStatus("SUCCESS");

        when(bookingService.bookingSuccess(cancelledTarget))
                .thenThrow(new IllegalStateException("Cannot confirm a cancelled booking"));

        bookingEventConsumer.bookingUpdateListener(cancelledTarget);

        verify(rabbitTemplate).convertAndSend("booking-queue.dlq", cancelledTarget);
    }

    @Test
    void rabbitConfigDefinesDlqQueue() {
        RabbitMQConfig config = new RabbitMQConfig();
        Queue dlq = config.bookingDlq();
        assertEquals("booking-queue.dlq", dlq.getName());
    }
}
