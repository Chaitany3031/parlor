package com.angel.service.impl;

import com.angel.domain.PaymentMethod;
import com.angel.domain.PaymentOrderStatus;
import com.angel.dto.UserDTO;
import com.angel.messaging.BookingEventProducer;
import com.angel.messaging.NotificationEventProducer;
import com.angel.modal.PaymentOrder;
import com.angel.payload.dto.BookingDTO;
import com.angel.repository.PaymentOrderRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {

    @Mock
    private PaymentOrderRepository paymentOrderRepository;

    @Mock
    private BookingEventProducer bookingEventProducer;

    @Mock
    private NotificationEventProducer notificationEventProducer;

    @InjectMocks
    private PaymentServiceImpl paymentService;

    @Test
    void proceedPaymentIsIdempotentWhenAlreadySuccess() throws Exception {
        PaymentOrder order = new PaymentOrder();
        order.setId(1L);
        order.setStatus(PaymentOrderStatus.SUCCESS);

        Boolean result = paymentService.proceedPayment(order, "pay_123", "plink_123");
        assertTrue(result);
        verifyNoInteractions(bookingEventProducer, notificationEventProducer, paymentOrderRepository);
    }

    @Test
    void createOrderFailsWhenGatewayKeysAreUnconfigured() {
        ReflectionTestUtils.setField(paymentService, "razorpayApiKey", "");
        ReflectionTestUtils.setField(paymentService, "razorpayApiSecret", "");

        BookingDTO booking = new BookingDTO();
        booking.setId(10L);
        booking.setSalonId(1L);
        booking.setTotalPrice(500);

        UserDTO user = new UserDTO();
        user.setId(2L);

        when(paymentOrderRepository.save(any(PaymentOrder.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(ResponseStatusException.class,
                () -> paymentService.createOrder(user, booking, PaymentMethod.RAZORPAY));
    }
}
