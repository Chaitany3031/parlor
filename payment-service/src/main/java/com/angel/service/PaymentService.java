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

public interface PaymentService {
    PaymentLinkResponse createOrder(UserDTO userDTO, BookingDTO bookingDTO, PaymentMethod paymentMethod) throws RazorpayException, StripeException;
    PaymentOrder getPaymentOrderById(Long id) throws Exception;
    PaymentOrder getPaymentOrderByPayemntId(String paymentId);
    PaymentLink createRazorpayPaymentLink(UserDTO userDTO, Long amount,Long orderId) throws RazorpayException;
    Session createStripeCheckoutSession(UserDTO userDTO, Long amount, Long orderId) throws StripeException;

    Boolean proceedPayment(PaymentOrder paymentOrder , String paymentId, String paymentLinkId) throws RazorpayException, StripeException;
}
