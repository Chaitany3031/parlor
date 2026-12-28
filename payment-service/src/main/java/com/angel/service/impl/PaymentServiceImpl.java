package com.angel.service.impl;

import com.angel.domain.PaymentMethod;
import com.angel.domain.PaymentOrderStatus;
import com.angel.dto.UserDTO;
import com.angel.messaging.BookingEventProducer;
import com.angel.messaging.NotificationEventProducer;
import com.angel.modal.PaymentOrder;
import com.angel.modal.ProcessedWebhookEvent;
import com.angel.payload.dto.BookingDTO;
import com.angel.payload.response.PaymentLinkResponse;
import com.angel.repository.PaymentOrderRepository;
import com.angel.repository.ProcessedWebhookEventRepository;
import com.angel.service.PaymentService;
import com.razorpay.Payment;
import com.razorpay.PaymentLink;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.StripeObject;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.net.Webhook;
import com.stripe.param.checkout.SessionCreateParams;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentServiceImpl implements PaymentService {

    private final PaymentOrderRepository paymentOrderRepository;
    private final ProcessedWebhookEventRepository processedWebhookEventRepository;
    private final BookingEventProducer bookingEventProducer;
    private final NotificationEventProducer notificationEventProducer;

    @Value("${stripe.api.secret:}")
    private String stripeSecretKey;

    @Value("${stripe.api.key:}")
    private String stripeApiKey;

    @Value("${stripe.webhook.secret:}")
    private String stripeWebhookSecret;

    @Value("${razorpay.api.key:}")
    private String razorpayApiKey;

    @Value("${razorpay.api.secret:}")
    private String razorpayApiSecret;

    @Value("${razorpay.webhook.secret:}")
    private String razorpayWebhookSecret;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PaymentLinkResponse createOrder(UserDTO userDTO, BookingDTO bookingDTO, PaymentMethod paymentMethod)
            throws RazorpayException, StripeException {
        if (paymentMethod == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment method is required");
        }
        long amount = bookingDTO.getTotalPrice();
        if (amount <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount must be positive");
        }

        ensureGatewayConfigured(paymentMethod);

        Optional<PaymentOrder> existingPending = paymentOrderRepository
                .findFirstByBookingIdAndStatusOrderByIdDesc(bookingDTO.getId(), PaymentOrderStatus.PENDING);
        if (existingPending.isPresent()) {
            PaymentOrder existing = existingPending.get();
            if (existing.getPaymentMethod() == paymentMethod
                    && Long.valueOf(amount).equals(existing.getAmount())
                    && hasText(existing.getPaymentLinkId())
                    && hasText(existing.getPaymentLinkUrl())) {
                PaymentLinkResponse reused = new PaymentLinkResponse();
                reused.setPayment_link_url(existing.getPaymentLinkUrl());
                reused.setGetPayment_link_id(existing.getPaymentLinkId());
                return reused;
            }
            existing.setStatus(PaymentOrderStatus.FAILED);
            paymentOrderRepository.save(existing);
        }

        PaymentOrder order = new PaymentOrder();
        order.setAmount(amount);
        order.setBookingId(bookingDTO.getId());
        order.setPaymentMethod(paymentMethod);
        order.setSalonId(bookingDTO.getSalonId());
        order.setUserId(userDTO.getId());
        order.setCurrency("INR");
        PaymentOrder savedOrder = paymentOrderRepository.save(order);

        PaymentLinkResponse paymentLinkResponse = new PaymentLinkResponse();
        if (paymentMethod == PaymentMethod.RAZORPAY) {
            PaymentLink paymentLink = createRazorpayPaymentLink(userDTO, savedOrder.getAmount(), savedOrder.getId(), bookingDTO.getId());
            String paymentUrl = paymentLink.get("short_url");
            String paymentUrlId = paymentLink.get("id");
            paymentLinkResponse.setPayment_link_url(paymentUrl);
            paymentLinkResponse.setGetPayment_link_id(paymentUrlId);
            savedOrder.setPaymentLinkId(paymentUrlId);
            savedOrder.setPaymentLinkUrl(paymentUrl);
        } else {
            Session session = createStripeCheckoutSession(userDTO, savedOrder.getAmount(), savedOrder.getId(), bookingDTO.getId());
            paymentLinkResponse.setPayment_link_url(session.getUrl());
            paymentLinkResponse.setGetPayment_link_id(session.getId());
            savedOrder.setPaymentLinkId(session.getId());
            savedOrder.setPaymentLinkUrl(session.getUrl());
        }
        paymentOrderRepository.save(savedOrder);
        return paymentLinkResponse;
    }

    @Override
    public PaymentOrder getPaymentOrderById(Long id) throws Exception {
        return paymentOrderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found"));
    }

    @Override
    public PaymentOrder getPaymentOrderByPayemntId(String paymentId) {
        return paymentOrderRepository.findByPaymentLinkId(paymentId);
    }

    @Override
    public PaymentLink createRazorpayPaymentLink(UserDTO userDTO, Long amount, Long orderId) throws RazorpayException {
        return createRazorpayPaymentLink(userDTO, amount, orderId, null);
    }

    protected PaymentLink createRazorpayPaymentLink(UserDTO userDTO, Long amount, Long orderId, Long bookingId)
            throws RazorpayException {
        long paise = amount * 100L;
        RazorpayClient razorpayClient = new RazorpayClient(razorpayApiKey, razorpayApiSecret);
        JSONObject paymentLinkRequest = new JSONObject();
        paymentLinkRequest.put("amount", paise);
        paymentLinkRequest.put("currency", "INR");
        paymentLinkRequest.put("reference_id", "order_" + orderId);

        JSONObject customer = new JSONObject();
        customer.put("name", userDTO.getFullName());
        customer.put("email", userDTO.getEmail());
        paymentLinkRequest.put("customer", customer);

        JSONObject notes = new JSONObject();
        notes.put("paymentOrderId", String.valueOf(orderId));
        if (bookingId != null) {
            notes.put("bookingId", String.valueOf(bookingId));
        }
        paymentLinkRequest.put("notes", notes);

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
        return createStripeCheckoutSession(userDTO, amount, orderId, null);
    }

    protected Session createStripeCheckoutSession(UserDTO userDTO, Long amount, Long orderId, Long bookingId)
            throws StripeException {
        SessionCreateParams.Builder paramsBuilder = SessionCreateParams.builder()
                .addPaymentMethodType(SessionCreateParams.PaymentMethodType.CARD)
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setClientReferenceId(String.valueOf(orderId))
                .putMetadata("paymentOrderId", String.valueOf(orderId))
                .setSuccessUrl(frontendUrl + "/payment-success/" + orderId + "?session_id={CHECKOUT_SESSION_ID}")
                .setCancelUrl(frontendUrl + "/payment/cancel")
                .addLineItem(SessionCreateParams.LineItem.builder()
                        .setQuantity(1L)
                        .setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                                .setCurrency("inr")
                                .setUnitAmount(amount * 100L)
                                .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                        .setName("Salon appointment booking")
                                        .build())
                                .build())
                        .build());
        if (bookingId != null) {
            paramsBuilder.putMetadata("bookingId", String.valueOf(bookingId));
        }
        return Session.create(paramsBuilder.build(), stripeRequestOptions());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Boolean proceedPayment(
            PaymentOrder paymentOrder,
            String paymentId,
            String paymentLinkId,
            String paymentLinkReferenceId,
            String paymentLinkStatus,
            String razorpaySignature
    ) throws RazorpayException, StripeException {
        if (paymentOrder == null) {
            return false;
        }
        final PaymentOrder currentOrder = paymentOrder.getId() != null
                ? paymentOrderRepository.findByIdForUpdate(paymentOrder.getId())
                        .or(() -> paymentOrderRepository.findById(paymentOrder.getId()))
                        .orElse(paymentOrder)
                : paymentOrder;
        if (currentOrder.getStatus() == PaymentOrderStatus.SUCCESS) {
            return true;
        }
        if (currentOrder.getStatus() != PaymentOrderStatus.PENDING) {
            return false;
        }
        if (!hasText(currentOrder.getPaymentLinkId())) {
            log.warn("Rejecting verification for payment order {} because paymentLinkId is missing", currentOrder.getId());
            return false;
        }

        Optional<String> verifiedGatewayPaymentId;
        if (currentOrder.getPaymentMethod() == PaymentMethod.RAZORPAY) {
            verifiedGatewayPaymentId = verifyRazorpayProceed(
                    currentOrder, paymentId, paymentLinkId, paymentLinkReferenceId, paymentLinkStatus, razorpaySignature);
        } else if (currentOrder.getPaymentMethod() == PaymentMethod.STRIPE) {
            verifiedGatewayPaymentId = verifyStripeProceed(currentOrder, paymentId, paymentLinkId);
        } else {
            return false;
        }

        return verifiedGatewayPaymentId
                .map(gatewayPaymentId -> confirmOrder(currentOrder, gatewayPaymentId))
                .orElse(false);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void handleRazorpayWebhook(String payload, String signature, String eventId) throws RazorpayException {
        if (!hasText(razorpayWebhookSecret)) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Razorpay webhook secret is not configured");
        }
        if (!hasText(payload) || !hasText(signature)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing Razorpay webhook signature");
        }
        if (!verifyRazorpayWebhookSignature(payload, signature, razorpayWebhookSecret)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Razorpay webhook signature");
        }

        JSONObject root;
        try {
            root = new JSONObject(payload);
        } catch (JSONException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Malformed Razorpay webhook payload", e);
        }

        String eventType = root.optString("event", "unknown");
        String dedupId = hasText(eventId) ? eventId.trim() : "rzp_" + sha256Hex(payload);
        if (!claimWebhookEvent(dedupId, "RAZORPAY", eventType)) {
            return;
        }

        JSONObject eventPayload = root.optJSONObject("payload");
        if (eventPayload == null) {
            return;
        }
        JSONObject linkEntity = extractEntity(eventPayload, "payment_link");
        JSONObject paymentEntity = extractEntity(eventPayload, "payment");

        PaymentOrder order = resolveRazorpayWebhookOrder(linkEntity, paymentEntity);
        if (order == null) {
            log.debug("Ignoring Razorpay webhook {} with no matching PaymentOrder", eventType);
            return;
        }

        if ("payment_link.paid".equals(eventType) || "payment.captured".equals(eventType)) {
            if (order.getStatus() == PaymentOrderStatus.SUCCESS || order.getStatus() != PaymentOrderStatus.PENDING) {
                return;
            }
            String paymentId = paymentEntity != null ? paymentEntity.optString("id", null) : null;
            if (!hasText(paymentId) && linkEntity != null) {
                paymentId = extractFirstPaymentIdFromLinkJson(linkEntity);
            }
            if (!hasText(paymentId)) {
                log.warn("Razorpay webhook {} for order {} missing payment entity id", eventType, order.getId());
                return;
            }
            ensureGatewayConfigured(PaymentMethod.RAZORPAY);
            verifyRazorpayProceed(order, paymentId, order.getPaymentLinkId(), null, null, null)
                    .ifPresent(gatewayId -> confirmOrder(order, gatewayId));
        } else if ("payment_link.expired".equals(eventType)
                || "payment_link.cancelled".equals(eventType)
                || "payment.failed".equals(eventType)) {
            failPendingOrder(order);
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void handleStripeWebhook(String payload, String sigHeader) throws StripeException {
        if (!hasText(stripeWebhookSecret)) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Stripe webhook secret is not configured");
        }
        if (!hasText(payload) || !hasText(sigHeader)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing Stripe webhook signature");
        }

        Event event;
        try {
            event = constructStripeWebhookEvent(payload, sigHeader, stripeWebhookSecret);
        } catch (SignatureVerificationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Stripe webhook signature", e);
        }

        String eventType = event.getType();
        if (!claimWebhookEvent(event.getId(), "STRIPE", eventType)) {
            return;
        }

        Session session = extractStripeSession(event);
        if (session == null) {
            return;
        }

        PaymentOrder order = resolveStripeWebhookOrder(session);
        if (order == null) {
            log.debug("Ignoring Stripe webhook {} with no matching PaymentOrder", eventType);
            return;
        }

        if ("checkout.session.completed".equals(eventType)
                || "checkout.session.async_payment_succeeded".equals(eventType)) {
            if (order.getStatus() != PaymentOrderStatus.PENDING) {
                return;
            }
            verifyStripeSessionValues(order, session)
                    .ifPresent(gatewayId -> confirmOrder(order, gatewayId));
        } else if ("checkout.session.expired".equals(eventType)
                || "checkout.session.async_payment_failed".equals(eventType)) {
            failPendingOrder(order);
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public int expireStalePendingOrders(LocalDateTime cutoff) {
        List<PaymentOrder> staleOrders = paymentOrderRepository.findByStatusAndCreatedAtBefore(
                PaymentOrderStatus.PENDING, cutoff);
        int count = 0;
        for (PaymentOrder candidate : staleOrders) {
            PaymentOrder locked = candidate.getId() != null
                    ? paymentOrderRepository.findByIdForUpdate(candidate.getId()).orElse(candidate)
                    : candidate;
            if (locked.getStatus() == PaymentOrderStatus.PENDING
                    && locked.getCreatedAt() != null
                    && locked.getCreatedAt().isBefore(cutoff)) {
                locked.setStatus(PaymentOrderStatus.FAILED);
                paymentOrderRepository.save(locked);
                count++;
            }
        }
        return count;
    }

    private Optional<String> verifyRazorpayProceed(
            PaymentOrder order,
            String paymentId,
            String paymentLinkId,
            String paymentLinkReferenceId,
            String paymentLinkStatus,
            String razorpaySignature
    ) throws RazorpayException {
        ensureGatewayConfigured(PaymentMethod.RAZORPAY);
        if (!hasText(paymentId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "paymentId is required");
        }
        if (hasText(paymentLinkId) && !order.getPaymentLinkId().equals(paymentLinkId)) {
            return Optional.empty();
        }

        boolean signatureVerified = false;
        if (hasText(razorpaySignature)) {
            JSONObject signaturePayload = new JSONObject();
            signaturePayload.put("razorpay_payment_id", paymentId);
            signaturePayload.put("payment_link_id", order.getPaymentLinkId());
            signaturePayload.put("payment_link_reference_id",
                    hasText(paymentLinkReferenceId) ? paymentLinkReferenceId : "order_" + order.getId());
            signaturePayload.put("payment_link_status",
                    hasText(paymentLinkStatus) ? paymentLinkStatus : "paid");
            signaturePayload.put("razorpay_signature", razorpaySignature);
            signatureVerified = verifyRazorpayLinkSignature(signaturePayload, razorpayApiSecret);
            if (!signatureVerified) {
                log.warn("Invalid Razorpay callback signature for order {}", order.getId());
                return Optional.empty();
            }
        }

        long expectedPaise = order.getAmount() * 100L;
        Payment payment = fetchRazorpayPayment(paymentId);
        PaymentLink link = fetchRazorpayPaymentLink(order.getPaymentLinkId());

        Number paidAmount = payment.get("amount");
        String status = payment.get("status");
        String currency = payment.get("currency");
        boolean paymentCaptured = "captured".equalsIgnoreCase(status)
                && "INR".equalsIgnoreCase(currency)
                && paidAmount != null
                && paidAmount.longValue() >= expectedPaise;

        String linkStatus = link.get("status");
        Number linkAmountPaid = link.get("amount_paid");
        String linkCurrency = link.has("currency") ? link.get("currency") : "INR";
        boolean linkPaid = "paid".equalsIgnoreCase(linkStatus)
                && "INR".equalsIgnoreCase(linkCurrency)
                && linkAmountPaid != null
                && linkAmountPaid.longValue() >= expectedPaise;

        boolean paymentBelongsToOrder = isRazorpayPaymentBoundToOrder(
                order.getId(), paymentId, payment, link, signatureVerified);

        if (!paymentCaptured || !linkPaid || !paymentBelongsToOrder) {
            return Optional.empty();
        }
        return Optional.of(paymentId);
    }

    private boolean isRazorpayPaymentBoundToOrder(
            Long orderId,
            String paymentId,
            Payment payment,
            PaymentLink link,
            boolean signatureVerified
    ) {
        if (link.has("payments")) {
            Object rawPayments = link.get("payments");
            if (rawPayments instanceof JSONArray paymentsArray && paymentsArray.length() > 0) {
                for (int i = 0; i < paymentsArray.length(); i++) {
                    JSONObject item = paymentsArray.optJSONObject(i);
                    if (item != null && paymentId.equals(item.optString("payment_id", ""))) {
                        return true;
                    }
                }
                return false;
            }
        }

        if (signatureVerified) {
            return true;
        }

        if (payment.has("order_id") && link.has("order_id")) {
            Object pOrder = payment.get("order_id");
            Object lOrder = link.get("order_id");
            if (pOrder != null && lOrder != null && pOrder.toString().equals(lOrder.toString())) {
                return true;
            }
        }

        if (orderId != null && payment.has("notes")) {
            Object rawNotes = payment.get("notes");
            if (rawNotes instanceof JSONObject notesObj) {
                if (String.valueOf(orderId).equals(notesObj.optString("paymentOrderId", ""))) {
                    return true;
                }
            }
        }

        return false;
    }

    private Optional<String> verifyStripeProceed(
            PaymentOrder order,
            String paymentId,
            String paymentLinkId
    ) throws StripeException {
        ensureGatewayConfigured(PaymentMethod.STRIPE);
        if (hasText(paymentLinkId) && !order.getPaymentLinkId().equals(paymentLinkId)) {
            return Optional.empty();
        }
        if (hasText(paymentId) && !order.getPaymentLinkId().equals(paymentId)) {
            log.warn("Rejecting Stripe verification for order {} due to mismatched session_id", order.getId());
            return Optional.empty();
        }
        Session session = retrieveStripeSession(order.getPaymentLinkId());
        return verifyStripeSessionValues(order, session);
    }

    private Optional<String> verifyStripeSessionValues(PaymentOrder order, Session session) {
        if (session == null || !hasText(order.getPaymentLinkId()) || !order.getPaymentLinkId().equals(session.getId())) {
            return Optional.empty();
        }
        if (hasText(session.getClientReferenceId())
                && order.getId() != null
                && !String.valueOf(order.getId()).equals(session.getClientReferenceId())) {
            return Optional.empty();
        }
        long expectedPaise = order.getAmount() * 100L;
        boolean paid = "paid".equalsIgnoreCase(session.getPaymentStatus())
                && "inr".equalsIgnoreCase(session.getCurrency())
                && session.getAmountTotal() != null
                && session.getAmountTotal() >= expectedPaise;
        if (!paid) {
            return Optional.empty();
        }
        String gatewayId = hasText(session.getPaymentIntent()) ? session.getPaymentIntent() : session.getId();
        return Optional.ofNullable(gatewayId);
    }

    private boolean confirmOrder(PaymentOrder order, String gatewayPaymentId) {
        if (!hasText(gatewayPaymentId)) {
            return false;
        }
        if (order.getId() != null && paymentOrderRepository.existsByGatewayPaymentIdAndIdNot(gatewayPaymentId, order.getId())) {
            log.warn("Rejecting duplicate replay of gatewayPaymentId {} on order {}", gatewayPaymentId, order.getId());
            return false;
        }
        order.setStatus(PaymentOrderStatus.SUCCESS);
        order.setGatewayPaymentId(gatewayPaymentId);
        paymentOrderRepository.save(order);

        runAfterCommit(() -> {
            bookingEventProducer.sentBookingUpdateEvent(order);
            notificationEventProducer.sentNotification(
                    order.getBookingId(),
                    order.getUserId(),
                    order.getSalonId()
            );
        });
        return true;
    }

    private void failPendingOrder(PaymentOrder order) {
        if (order == null || order.getStatus() != PaymentOrderStatus.PENDING) {
            return;
        }
        order.setStatus(PaymentOrderStatus.FAILED);
        paymentOrderRepository.save(order);
        runAfterCommit(() -> bookingEventProducer.sentBookingUpdateEvent(order));
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()
                && TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private boolean claimWebhookEvent(String eventId, String provider, String eventType) {
        if (processedWebhookEventRepository == null || !hasText(eventId)) {
            return true;
        }
        if (processedWebhookEventRepository.existsById(eventId)) {
            return false;
        }
        ProcessedWebhookEvent event = new ProcessedWebhookEvent();
        event.setEventId(eventId);
        event.setProvider(provider);
        event.setEventType(hasText(eventType) ? eventType : "unknown");
        try {
            processedWebhookEventRepository.saveAndFlush(event);
            return true;
        } catch (DataIntegrityViolationException e) {
            return false;
        }
    }

    private PaymentOrder resolveRazorpayWebhookOrder(JSONObject linkEntity, JSONObject paymentEntity) {
        if (linkEntity != null) {
            String linkId = linkEntity.optString("id", null);
            if (hasText(linkId)) {
                PaymentOrder byLink = paymentOrderRepository.findByPaymentLinkIdForUpdate(linkId)
                        .orElseGet(() -> paymentOrderRepository.findByPaymentLinkId(linkId));
                if (byLink != null) {
                    return byLink;
                }
            }
            Long orderId = parseNoteOrderId(linkEntity.optJSONObject("notes"));
            if (orderId != null) {
                return lockOrderById(orderId);
            }
        }
        if (paymentEntity != null) {
            Long orderId = parseNoteOrderId(paymentEntity.optJSONObject("notes"));
            if (orderId != null) {
                return lockOrderById(orderId);
            }
        }
        return null;
    }

    private PaymentOrder resolveStripeWebhookOrder(Session session) {
        if (hasText(session.getId())) {
            PaymentOrder bySession = paymentOrderRepository.findByPaymentLinkIdForUpdate(session.getId())
                    .orElseGet(() -> paymentOrderRepository.findByPaymentLinkId(session.getId()));
            if (bySession != null) {
                return bySession;
            }
        }
        if (hasText(session.getClientReferenceId())) {
            try {
                return lockOrderById(Long.parseLong(session.getClientReferenceId()));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private PaymentOrder lockOrderById(Long orderId) {
        return paymentOrderRepository.findByIdForUpdate(orderId)
                .or(() -> paymentOrderRepository.findById(orderId))
                .orElse(null);
    }

    private Long parseNoteOrderId(JSONObject notes) {
        if (notes == null) {
            return null;
        }
        String raw = notes.optString("paymentOrderId", null);
        if (!hasText(raw)) {
            return null;
        }
        try {
            return Long.parseLong(raw);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private JSONObject extractEntity(JSONObject payload, String section) {
        JSONObject wrapper = payload.optJSONObject(section);
        return wrapper != null ? wrapper.optJSONObject("entity") : null;
    }

    private String extractFirstPaymentIdFromLinkJson(JSONObject linkEntity) {
        JSONArray payments = linkEntity.optJSONArray("payments");
        if (payments != null && payments.length() > 0) {
            JSONObject first = payments.optJSONObject(0);
            if (first != null) {
                return first.optString("payment_id", null);
            }
        }
        return null;
    }

    private Session extractStripeSession(Event event) {
        EventDataObjectDeserializer deserializer = event.getDataObjectDeserializer();
        StripeObject obj = deserializer.getObject().orElse(null);
        if (obj == null) {
            try {
                obj = deserializer.deserializeUnsafe();
            } catch (Exception e) {
                return null;
            }
        }
        return obj instanceof Session session ? session : null;
    }

    private void ensureGatewayConfigured(PaymentMethod paymentMethod) {
        if (paymentMethod == PaymentMethod.RAZORPAY) {
            if (!hasText(razorpayApiKey) || !hasText(razorpayApiSecret)) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Razorpay payment gateway is not configured");
            }
        } else if (paymentMethod == PaymentMethod.STRIPE) {
            if (!hasText(stripeSecretKey)) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Stripe payment gateway is not configured");
            }
        }
    }

    private RequestOptions stripeRequestOptions() {
        return RequestOptions.builder().setApiKey(stripeSecretKey).build();
    }

    protected Payment fetchRazorpayPayment(String paymentId) throws RazorpayException {
        return new RazorpayClient(razorpayApiKey, razorpayApiSecret).payments.fetch(paymentId);
    }

    protected PaymentLink fetchRazorpayPaymentLink(String paymentLinkId) throws RazorpayException {
        return new RazorpayClient(razorpayApiKey, razorpayApiSecret).paymentLink.fetch(paymentLinkId);
    }

    protected boolean verifyRazorpayLinkSignature(JSONObject options, String secret) throws RazorpayException {
        return Utils.verifyPaymentLink(options, secret);
    }

    protected boolean verifyRazorpayWebhookSignature(String payload, String signature, String secret)
            throws RazorpayException {
        return Utils.verifyWebhookSignature(payload, signature, secret);
    }

    protected Session retrieveStripeSession(String sessionId) throws StripeException {
        return Session.retrieve(sessionId, stripeRequestOptions());
    }

    protected Event constructStripeWebhookEvent(String payload, String sigHeader, String secret)
            throws SignatureVerificationException {
        return Webhook.constructEvent(payload, sigHeader, secret);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String sha256Hex(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
