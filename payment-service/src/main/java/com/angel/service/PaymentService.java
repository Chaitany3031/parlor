package com.angel.service;

import com.angel.domain.PaymentMethod;
import com.angel.payload.dto.BookingDTO;
import com.angel.dto.UserDTO;
import com.angel.modal.PaymentOrder;
import com.angel.payload.response.PaymentLinkResponse;
import com.razorpay.PaymentLink;
import com.razorpay.RazorpayException;
import com.stripe.exception.StripeException;
import com.stripe.model.checkout.Session;

import java.time.LocalDateTime;

public interface PaymentService {
    PaymentLinkResponse createOrder(UserDTO userDTO, BookingDTO bookingDTO, PaymentMethod paymentMethod) throws RazorpayException, StripeException;
    PaymentOrder getPaymentOrderById(Long id) throws Exception;
    PaymentOrder getPaymentOrderByPayemntId(String paymentId);
    PaymentLink createRazorpayPaymentLink(UserDTO userDTO, Long amount, Long orderId) throws RazorpayException;
    Session createStripeCheckoutSession(UserDTO userDTO, Long amount, Long orderId) throws StripeException;

    default Boolean proceedPayment(PaymentOrder paymentOrder, String paymentId, String paymentLinkId) throws RazorpayException, StripeException {
        return proceedPayment(paymentOrder, paymentId, paymentLinkId, null, null, null);
    }

    Boolean proceedPayment(
            PaymentOrder paymentOrder,
            String paymentId,
            String paymentLinkId,
            String paymentLinkReferenceId,
            String paymentLinkStatus,
            String razorpaySignature
    ) throws RazorpayException, StripeException;

    void handleRazorpayWebhook(String payload, String signature, String eventId) throws RazorpayException;

    void handleStripeWebhook(String payload, String sigHeader) throws StripeException;

    int expireStalePendingOrders(LocalDateTime cutoff);
}
