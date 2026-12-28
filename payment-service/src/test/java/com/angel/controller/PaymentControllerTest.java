package com.angel.controller;

import com.angel.domain.PaymentMethod;
import com.angel.dto.UserDTO;
import com.angel.modal.PaymentOrder;
import com.angel.payload.dto.BookingDTO;
import com.angel.payload.response.PaymentLinkResponse;
import com.angel.service.PaymentService;
import com.angel.service.client.BookingFeignClient;
import com.angel.service.client.UserFeignClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentControllerTest {

    @Mock
    private PaymentService paymentService;

    @Mock
    private UserFeignClient userFeignClient;

    @Mock
    private BookingFeignClient bookingFeignClient;

    @InjectMocks
    private PaymentController paymentController;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(paymentController, "internalServiceToken", "shared-internal-secret");
    }

    @Test
    void createPaymentLinkPassesInternalTokenAndUsesAuthoritativeBooking() throws Exception {
        UserDTO caller = new UserDTO();
        caller.setId(7L);

        BookingDTO clientTampered = new BookingDTO();
        clientTampered.setId(55L);
        clientTampered.setTotalPrice(1);

        BookingDTO authoritative = new BookingDTO();
        authoritative.setId(55L);
        authoritative.setCustomerId(7L);
        authoritative.setSalonId(10L);
        authoritative.setTotalPrice(900);
        authoritative.setStatus("PENDING");

        PaymentLinkResponse expectedResponse = new PaymentLinkResponse();
        expectedResponse.setGetPayment_link_id("plink_55");
        expectedResponse.setPayment_link_url("https://rzp.io/i/55");

        when(userFeignClient.getUserProfile("Bearer user-jwt")).thenReturn(ResponseEntity.ok(caller));
        when(bookingFeignClient.getBookingByIdInternal(55L, "shared-internal-secret"))
                .thenReturn(ResponseEntity.ok(authoritative));
        when(paymentService.createOrder(caller, authoritative, PaymentMethod.RAZORPAY))
                .thenReturn(expectedResponse);

        ResponseEntity<PaymentLinkResponse> res = paymentController.createPaymentLink(
                clientTampered, PaymentMethod.RAZORPAY, "Bearer user-jwt");

        assertEquals(200, res.getStatusCode().value());
        assertEquals("plink_55", res.getBody().getGetPayment_link_id());
        verify(bookingFeignClient).getBookingByIdInternal(55L, "shared-internal-secret");
    }

    @Test
    void proceedPaymentForwardsSignatureParametersAndEnforcesOwnership() throws Exception {
        UserDTO caller = new UserDTO();
        caller.setId(7L);

        PaymentOrder foreignOrder = new PaymentOrder();
        foreignOrder.setId(12L);
        foreignOrder.setUserId(99L);

        when(userFeignClient.getUserProfile("Bearer user-jwt")).thenReturn(ResponseEntity.ok(caller));
        when(paymentService.getPaymentOrderByPayemntId("plink_foreign")).thenReturn(foreignOrder);

        ResponseStatusException forbidden = assertThrows(ResponseStatusException.class,
                () -> paymentController.proceedPayment(
                        "pay_1", "plink_foreign", 12L, "order_12", "paid", "sig_1", "Bearer user-jwt"));
        assertEquals(403, forbidden.getStatusCode().value());

        PaymentOrder ownOrder = new PaymentOrder();
        ownOrder.setId(13L);
        ownOrder.setUserId(7L);
        when(paymentService.getPaymentOrderByPayemntId("plink_own")).thenReturn(ownOrder);
        when(paymentService.proceedPayment(ownOrder, "pay_1", "plink_own", "order_13", "paid", "sig_ok"))
                .thenReturn(true);

        ResponseEntity<Boolean> ok = paymentController.proceedPayment(
                "pay_1", "plink_own", 13L, "order_13", "paid", "sig_ok", "Bearer user-jwt");
        assertEquals(Boolean.TRUE, ok.getBody());
        verify(paymentService).proceedPayment(ownOrder, "pay_1", "plink_own", "order_13", "paid", "sig_ok");
    }
}
