package com.angel.service.impl;

import com.angel.domain.PaymentMethod;
import com.angel.domain.PaymentOrderStatus;
import com.angel.messaging.BookingEventProducer;
import com.angel.messaging.NotificationEventProducer;
import com.angel.payload.dto.BookingDTO;
import com.angel.dto.UserDTO;
import com.angel.modal.PaymentOrder;
import com.angel.payload.response.PaymentLinkResponse;
import com.angel.repository.PaymentOrderRepository;
import com.angel.service.PaymentService;
import com.razorpay.Payment;
import com.razorpay.PaymentLink;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.stripe.Stripe;
import com.stripe.exception.StripeException;
import com.stripe.model.checkout.Session;
import com.stripe.param.checkout.SessionCreateParams;
import lombok.RequiredArgsConstructor;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {

    private final PaymentOrderRepository paymentOrderRepository;
    private final BookingEventProducer bookingEventProducer;
    private final NotificationEventProducer notificationEventProducer;

    @Value("${stripe.api.secret}")
    private String stripeSecretKey;

    @Value("${stripe.api.key}")
    private String stripeApiKey;

    @Value("${razorpay.api.key}")
    private String razorpayApiKey;

    @Value("${razorpay.api.secret}")
    private String razorpayApiSecret;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    @Override
    @Transactional
    public PaymentLinkResponse createOrder(UserDTO userDTO, BookingDTO bookingDTO, PaymentMethod paymentMethod) throws RazorpayException, StripeException {
        Long amount = (long) bookingDTO.getTotalPrice();
        if (amount <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount must be positive");
        }

        PaymentOrder order = new PaymentOrder();
        order.setAmount(amount);
        order.setBookingId(bookingDTO.getId());
        order.setPaymentMethod(paymentMethod);
        order.setSalonId(bookingDTO.getSalonId());
        order.setUserId(userDTO.getId());
        PaymentOrder savedOrder = paymentOrderRepository.save(order);

        PaymentLinkResponse paymentLinkResponse = new PaymentLinkResponse();

        if (paymentMethod.equals(PaymentMethod.RAZORPAY)) {
            if (razorpayApiKey == null || razorpayApiKey.isBlank() || razorpayApiSecret == null || razorpayApiSecret.isBlank()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Razorpay payment gateway is not configured");
            }
            PaymentLink paymentLink = createRazorpayPaymentLink(userDTO, savedOrder.getAmount(), savedOrder.getId());
            String paymentUrl = paymentLink.get("short_url");
            String paymentUrlId = paymentLink.get("id");
            paymentLinkResponse.setPayment_link_url(paymentUrl);
            paymentLinkResponse.setGetPayment_link_id(paymentUrlId);

            savedOrder.setPaymentLinkId(paymentUrlId);
            paymentOrderRepository.save(savedOrder);
        } else {
            if (stripeSecretKey == null || stripeSecretKey.isBlank()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Stripe payment gateway is not configured");
            }
            Session session = createStripeCheckoutSession(userDTO, savedOrder.getAmount(), savedOrder.getId());
            paymentLinkResponse.setPayment_link_url(session.getUrl());
            paymentLinkResponse.setGetPayment_link_id(session.getId());
            savedOrder.setPaymentLinkId(session.getId());
            paymentOrderRepository.save(savedOrder);
        }
        return paymentLinkResponse;
    }

    @Override
    public PaymentOrder getPaymentOrderById(Long id) throws Exception {
        PaymentOrder paymentOrder = paymentOrderRepository.findById(id).orElse(null);
        if (paymentOrder == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found");
        }
        return paymentOrder;
    }

    @Override
    public PaymentOrder getPaymentOrderByPayemntId(String paymentId) {
        return paymentOrderRepository.findByPaymentLinkId(paymentId);
    }

    @Override
    public PaymentLink createRazorpayPaymentLink(UserDTO userDTO, Long Amount, Long orderId) throws RazorpayException {
        Long amount = Amount * 100;
        RazorpayClient razorpayClient = new RazorpayClient(razorpayApiKey, razorpayApiSecret);
        JSONObject paymentLinkRequest = new JSONObject();
        paymentLinkRequest.put("amount", amount);
        paymentLinkRequest.put("currency", "INR");

        JSONObject customer = new JSONObject();
        customer.put("name", userDTO.getFullName());
        customer.put("email", userDTO.getEmail());
        paymentLinkRequest.put("customer", customer);

        JSONObject notify = new JSONObject();
        notify.put("email", true);
        paymentLinkRequest.put("notify", notify);

        paymentLinkRequest.put("reminder_enable", true);
        paymentLinkRequest.put("callback_url", frontendUrl + "/payment-success/" + orderId);
        paymentLinkRequest.put("callback_method", "get");

        return razorpayClient.paymentLink.create(paymentLinkRequest);
    }

    @Override
    public Session createStripeCheckoutSession(UserDTO userDTO, Long amount, Long orderId) throws StripeException {
        Stripe.apiKey = stripeSecretKey;
        SessionCreateParams params = SessionCreateParams.builder()
                .addPaymentMethodType(SessionCreateParams.PaymentMethodType.CARD)
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setSuccessUrl(frontendUrl + "/payment-success/" + orderId + "?session_id={CHECKOUT_SESSION_ID}")
                .setCancelUrl(frontendUrl + "/payment/cancel")
                .addLineItem(SessionCreateParams.LineItem.builder()
                        .setQuantity(1L)
                        .setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                                .setCurrency("inr")
                                .setUnitAmount(amount * 100)
                                .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                        .setName("Salon appointment booking")
                                        .build())
                                .build())
                        .build())
                .build();
        return Session.create(params);
    }

    @Override
    @Transactional
    public Boolean proceedPayment(PaymentOrder paymentOrder, String paymentId, String paymentLinkId) throws RazorpayException, StripeException {
        if (paymentOrder == null) {
            return false;
        }
        if (paymentOrder.getStatus() == PaymentOrderStatus.SUCCESS) {
            return true; // Idempotent: already confirmed
        }
        if (paymentOrder.getStatus() != PaymentOrderStatus.PENDING) {
            return false;
        }

        boolean verified = false;
        long expectedPaise = paymentOrder.getAmount() * 100L;

        if (paymentOrder.getPaymentMethod() == PaymentMethod.RAZORPAY) {
            if (razorpayApiKey == null || razorpayApiKey.isBlank() || razorpayApiSecret == null || razorpayApiSecret.isBlank()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Razorpay payment gateway is not configured");
            }
            if (paymentId == null || paymentId.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "paymentId is required");
            }
            RazorpayClient razorpayClient = new RazorpayClient(razorpayApiKey, razorpayApiSecret);
            Payment payment = razorpayClient.payments.fetch(paymentId);
            Number paidAmount = payment.get("amount");
            String status = payment.get("status");
            String currency = payment.get("currency");

            boolean paymentCaptured = "captured".equalsIgnoreCase(status)
                    && "INR".equalsIgnoreCase(currency)
                    && paidAmount != null
                    && paidAmount.longValue() >= expectedPaise;

            boolean linkMatches = true;
            if (paymentOrder.getPaymentLinkId() != null && !paymentOrder.getPaymentLinkId().isBlank()) {
                PaymentLink link = razorpayClient.paymentLink.fetch(paymentOrder.getPaymentLinkId());
                String linkStatus = link.get("status");
                Number linkAmountPaid = link.get("amount_paid");
                linkMatches = "paid".equalsIgnoreCase(linkStatus)
                        && linkAmountPaid != null
                        && linkAmountPaid.longValue() >= expectedPaise
                        && (paymentLinkId == null || paymentOrder.getPaymentLinkId().equals(paymentLinkId));
            }
            verified = paymentCaptured && linkMatches;
        } else if (paymentOrder.getPaymentMethod() == PaymentMethod.STRIPE) {
            if (stripeSecretKey == null || stripeSecretKey.isBlank()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Stripe payment gateway is not configured");
            }
            String sessionId = (paymentId != null && !paymentId.isBlank()) ? paymentId : paymentOrder.getPaymentLinkId();
            if (sessionId == null || sessionId.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stripe session_id is required");
            }
            Stripe.apiKey = stripeSecretKey;
            Session session = Session.retrieve(sessionId);
            verified = "paid".equalsIgnoreCase(session.getPaymentStatus())
                    && session.getAmountTotal() != null
                    && session.getAmountTotal() >= expectedPaise;
        }

        if (!verified) {
            return false;
        }

        paymentOrder.setStatus(PaymentOrderStatus.SUCCESS);
        paymentOrderRepository.save(paymentOrder);

        bookingEventProducer.sentBookingUpdateEvent(paymentOrder);
        notificationEventProducer.sentNotification(
                paymentOrder.getBookingId(),
                paymentOrder.getUserId(),
                paymentOrder.getSalonId()
        );
        return true;
    }
}
