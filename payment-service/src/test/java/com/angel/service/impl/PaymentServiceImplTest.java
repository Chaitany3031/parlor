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
import com.razorpay.Payment;
import com.razorpay.PaymentLink;
import com.razorpay.RazorpayException;
import com.stripe.exception.ApiConnectionException;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.checkout.Session;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {

    @Mock
    private PaymentOrderRepository paymentOrderRepository;

    @Mock
    private ProcessedWebhookEventRepository processedWebhookEventRepository;

    @Mock
    private BookingEventProducer bookingEventProducer;

    @Mock
    private NotificationEventProducer notificationEventProducer;

    @InjectMocks
    private PaymentServiceImpl paymentService;

    private static String synthCred(String prefix) {
        return prefix + UUID.randomUUID();
    }

    @Test
    void proceedPaymentIsIdempotentWhenAlreadySuccess() throws Exception {
        PaymentOrder order = new PaymentOrder();
        order.setId(1L);
        order.setStatus(PaymentOrderStatus.SUCCESS);
        when(paymentOrderRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(order));

        Boolean result = paymentService.proceedPayment(order, "pay_123", "plink_123");
        assertTrue(result);
        verifyNoInteractions(bookingEventProducer, notificationEventProducer);
    }

    @Test
    void createOrderFailsWhenGatewayKeysAreUnconfiguredWithoutPersisting() {
        ReflectionTestUtils.setField(paymentService, "razorpayApiKey", "");
        ReflectionTestUtils.setField(paymentService, "razorpayApiSecret", "");

        BookingDTO booking = new BookingDTO();
        booking.setId(10L);
        booking.setSalonId(1L);
        booking.setTotalPrice(500);

        UserDTO user = new UserDTO();
        user.setId(2L);

        assertThrows(ResponseStatusException.class,
                () -> paymentService.createOrder(user, booking, PaymentMethod.RAZORPAY));
        verifyNoInteractions(paymentOrderRepository);
    }

    @Test
    void createOrderReusesExistingPendingPaymentLinkIdempotently() throws Exception {
        ReflectionTestUtils.setField(paymentService, "razorpayApiKey", "test-rzp-id");
        ReflectionTestUtils.setField(paymentService, "razorpayApiSecret", synthCred("test-rzp-"));

        PaymentOrder existing = new PaymentOrder();
        existing.setId(42L);
        existing.setBookingId(10L);
        existing.setAmount(500L);
        existing.setPaymentMethod(PaymentMethod.RAZORPAY);
        existing.setStatus(PaymentOrderStatus.PENDING);
        existing.setPaymentLinkId("plink_existing");
        existing.setPaymentLinkUrl("https://rzp.io/i/existing");

        when(paymentOrderRepository.findFirstByBookingIdAndStatusOrderByIdDesc(10L, PaymentOrderStatus.PENDING))
                .thenReturn(Optional.of(existing));

        BookingDTO booking = new BookingDTO();
        booking.setId(10L);
        booking.setSalonId(1L);
        booking.setTotalPrice(500);
        UserDTO user = new UserDTO();
        user.setId(2L);

        PaymentLinkResponse res = paymentService.createOrder(user, booking, PaymentMethod.RAZORPAY);
        assertEquals("plink_existing", res.getGetPayment_link_id());
        assertEquals("https://rzp.io/i/existing", res.getPayment_link_url());
        verify(paymentOrderRepository, never()).save(any());
    }

    @Test
    void razorpayValidAndInvalidSignatureAmountCurrencyAndOrderBinding() throws Exception {
        PaymentServiceImpl spyService = Mockito.spy(paymentService);
        String rzpCred = synthCred("test-rzp-");
        ReflectionTestUtils.setField(spyService, "razorpayApiKey", "test-rzp-id");
        ReflectionTestUtils.setField(spyService, "razorpayApiSecret", rzpCred);

        PaymentOrder order = new PaymentOrder();
        order.setId(30L);
        order.setBookingId(200L);
        order.setUserId(4L);
        order.setSalonId(5L);
        order.setAmount(800L);
        order.setPaymentMethod(PaymentMethod.RAZORPAY);
        order.setStatus(PaymentOrderStatus.PENDING);
        order.setPaymentLinkId("plink_30");
        when(paymentOrderRepository.findByIdForUpdate(30L)).thenReturn(Optional.of(order));

        // 1. Blank paymentLinkId rejected
        PaymentOrder noLink = new PaymentOrder();
        noLink.setId(5L);
        noLink.setAmount(500L);
        noLink.setPaymentMethod(PaymentMethod.RAZORPAY);
        noLink.setStatus(PaymentOrderStatus.PENDING);
        noLink.setPaymentLinkId("");
        when(paymentOrderRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(noLink));
        assertFalse(spyService.proceedPayment(noLink, "pay_any", null));

        // 2. Invalid callback signature rejected before gateway API fetch
        doReturn(false).when(spyService).verifyRazorpayLinkSignature(any(JSONObject.class), eq(rzpCred));
        assertFalse(spyService.proceedPayment(order, "pay_actual", "plink_30", "order_30", "paid", "bad_sig"));
        verify(spyService, never()).fetchRazorpayPayment(any());

        // 3. Payment belonging to another PaymentOrder rejected
        Payment actualCaptured = new Payment(new JSONObject()
                .put("id", "pay_actual")
                .put("status", "captured")
                .put("currency", "INR")
                .put("amount", 80000));
        Payment unrelatedCaptured = new Payment(new JSONObject()
                .put("id", "pay_unrelated")
                .put("status", "captured")
                .put("currency", "INR")
                .put("amount", 80000));
        PaymentLink paidLink = new PaymentLink(new JSONObject()
                .put("id", "plink_30")
                .put("status", "paid")
                .put("currency", "INR")
                .put("amount_paid", 80000)
                .put("payments", new JSONArray().put(new JSONObject().put("payment_id", "pay_actual"))));
        doReturn(unrelatedCaptured).when(spyService).fetchRazorpayPayment("pay_unrelated");
        doReturn(paidLink).when(spyService).fetchRazorpayPaymentLink("plink_30");
        assertFalse(spyService.proceedPayment(order, "pay_unrelated", "plink_30"));

        // 4. Underpaid Razorpay amount rejected
        Payment underpaidPayment = new Payment(new JSONObject()
                .put("id", "pay_actual")
                .put("status", "captured")
                .put("currency", "INR")
                .put("amount", 50000));
        doReturn(underpaidPayment).when(spyService).fetchRazorpayPayment("pay_actual");
        assertFalse(spyService.proceedPayment(order, "pay_actual", "plink_30"));

        // 5. Wrong currency (USD) rejected
        Payment usdPayment = new Payment(new JSONObject()
                .put("id", "pay_actual")
                .put("status", "captured")
                .put("currency", "USD")
                .put("amount", 80000));
        doReturn(usdPayment).when(spyService).fetchRazorpayPayment("pay_actual");
        assertFalse(spyService.proceedPayment(order, "pay_actual", "plink_30"));

        // 6. Duplicate gatewayPaymentId replay rejected
        doReturn(actualCaptured).when(spyService).fetchRazorpayPayment("pay_actual");
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pay_actual", 30L)).thenReturn(true);
        assertFalse(spyService.proceedPayment(order, "pay_actual", "plink_30"));

        // 7. Correct Razorpay payment and valid signature confirms order
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pay_actual", 30L)).thenReturn(false);
        doReturn(true).when(spyService).verifyRazorpayLinkSignature(any(JSONObject.class), eq(rzpCred));
        assertTrue(spyService.proceedPayment(order, "pay_actual", "plink_30", "order_30", "paid", "valid_sig"));
        assertEquals(PaymentOrderStatus.SUCCESS, order.getStatus());
        assertEquals("pay_actual", order.getGatewayPaymentId());
        verify(bookingEventProducer).sentBookingUpdateEvent(order);
        verify(notificationEventProducer).sentNotification(200L, 4L, 5L);
    }

    @Test
    void stripeSessionValidationRejectsSubstitutionWrongCurrencyUnpaidAndUnderpaid() throws Exception {
        PaymentServiceImpl spyService = Mockito.spy(paymentService);
        ReflectionTestUtils.setField(spyService, "stripeSecretKey", synthCred("test-stripe-"));

        PaymentOrder order = new PaymentOrder();
        order.setId(20L);
        order.setBookingId(100L);
        order.setUserId(2L);
        order.setSalonId(3L);
        order.setAmount(500L);
        order.setPaymentMethod(PaymentMethod.STRIPE);
        order.setStatus(PaymentOrderStatus.PENDING);
        order.setPaymentLinkId("cs_expected");
        when(paymentOrderRepository.findByIdForUpdate(20L)).thenReturn(Optional.of(order));

        // 1. Session ID belonging to another order rejected
        assertFalse(spyService.proceedPayment(order, "cs_other_order", "cs_expected"));
        verify(spyService, never()).retrieveStripeSession(any());

        // 2. Wrong clientReferenceId on session rejected
        Session wrongRef = mock(Session.class);
        when(wrongRef.getId()).thenReturn("cs_expected");
        when(wrongRef.getClientReferenceId()).thenReturn("999");
        doReturn(wrongRef).when(spyService).retrieveStripeSession("cs_expected");
        assertFalse(spyService.proceedPayment(order, "cs_expected", "cs_expected"));

        // 3. Unpaid Stripe status rejected
        Session unpaid = mock(Session.class);
        when(unpaid.getId()).thenReturn("cs_expected");
        when(unpaid.getClientReferenceId()).thenReturn("20");
        when(unpaid.getPaymentStatus()).thenReturn("unpaid");
        doReturn(unpaid).when(spyService).retrieveStripeSession("cs_expected");
        assertFalse(spyService.proceedPayment(order, "cs_expected", "cs_expected"));

        // 4. Wrong currency (USD) rejected
        Session usd = mock(Session.class);
        when(usd.getId()).thenReturn("cs_expected");
        when(usd.getClientReferenceId()).thenReturn("20");
        when(usd.getPaymentStatus()).thenReturn("paid");
        when(usd.getCurrency()).thenReturn("usd");
        doReturn(usd).when(spyService).retrieveStripeSession("cs_expected");
        assertFalse(spyService.proceedPayment(order, "cs_expected", "cs_expected"));

        // 5. Underpaid Stripe amount rejected
        Session underpaid = mock(Session.class);
        when(underpaid.getId()).thenReturn("cs_expected");
        when(underpaid.getClientReferenceId()).thenReturn("20");
        when(underpaid.getPaymentStatus()).thenReturn("paid");
        when(underpaid.getCurrency()).thenReturn("inr");
        when(underpaid.getAmountTotal()).thenReturn(10000L);
        doReturn(underpaid).when(spyService).retrieveStripeSession("cs_expected");
        assertFalse(spyService.proceedPayment(order, "cs_expected", "cs_expected"));
        verifyNoInteractions(bookingEventProducer);

        // 6. Valid paid INR session confirms order
        Session valid = mock(Session.class);
        when(valid.getId()).thenReturn("cs_expected");
        when(valid.getClientReferenceId()).thenReturn("20");
        when(valid.getPaymentStatus()).thenReturn("paid");
        when(valid.getCurrency()).thenReturn("inr");
        when(valid.getAmountTotal()).thenReturn(50000L);
        when(valid.getPaymentIntent()).thenReturn("pi_valid_123");
        doReturn(valid).when(spyService).retrieveStripeSession("cs_expected");
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pi_valid_123", 20L)).thenReturn(false);

        assertTrue(spyService.proceedPayment(order, "cs_expected", "cs_expected"));
        assertEquals(PaymentOrderStatus.SUCCESS, order.getStatus());
        assertEquals("pi_valid_123", order.getGatewayPaymentId());
        verify(bookingEventProducer).sentBookingUpdateEvent(order);
    }

    @Test
    void razorpayWebhookBeforeRedirectAndDuplicateWebhookDeduplication() throws Exception {
        PaymentServiceImpl spyService = Mockito.spy(paymentService);
        String rzpWh = synthCred("test-rzp-wh-");
        ReflectionTestUtils.setField(spyService, "razorpayWebhookSecret", rzpWh);
        ReflectionTestUtils.setField(spyService, "razorpayApiKey", "test-rzp-id");
        ReflectionTestUtils.setField(spyService, "razorpayApiSecret", synthCred("test-rzp-"));

        // Invalid signature rejected with 401
        doReturn(false).when(spyService).verifyRazorpayWebhookSignature("{}", "bad_sig", rzpWh);
        ResponseStatusException rzpEx = assertThrows(ResponseStatusException.class,
                () -> spyService.handleRazorpayWebhook("{}", "bad_sig", "evt_bad"));
        assertEquals(401, rzpEx.getStatusCode().value());

        // Valid webhook arrives BEFORE browser redirect
        PaymentOrder order = new PaymentOrder();
        order.setId(77L);
        order.setBookingId(700L);
        order.setUserId(8L);
        order.setSalonId(9L);
        order.setAmount(500L);
        order.setPaymentMethod(PaymentMethod.RAZORPAY);
        order.setStatus(PaymentOrderStatus.PENDING);
        order.setPaymentLinkId("plink_77");

        String webhookPayload = new JSONObject()
                .put("event", "payment_link.paid")
                .put("payload", new JSONObject()
                        .put("payment_link", new JSONObject().put("entity", new JSONObject()
                                .put("id", "plink_77")))
                        .put("payment", new JSONObject().put("entity", new JSONObject()
                                .put("id", "pay_77"))))
                .toString();

        Payment payment = new Payment(new JSONObject()
                .put("id", "pay_77")
                .put("status", "captured")
                .put("currency", "INR")
                .put("amount", 50000));
        PaymentLink link = new PaymentLink(new JSONObject()
                .put("id", "plink_77")
                .put("status", "paid")
                .put("currency", "INR")
                .put("amount_paid", 50000)
                .put("payments", new JSONArray().put(new JSONObject().put("payment_id", "pay_77"))));

        doReturn(true).when(spyService).verifyRazorpayWebhookSignature(webhookPayload, "good_sig", rzpWh);
        when(processedWebhookEventRepository.existsById("evt_rzp_1")).thenReturn(false).thenReturn(true);
        when(processedWebhookEventRepository.saveAndFlush(any(ProcessedWebhookEvent.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(paymentOrderRepository.findByPaymentLinkIdForUpdate("plink_77")).thenReturn(Optional.of(order));
        when(paymentOrderRepository.findByIdForUpdate(77L)).thenReturn(Optional.of(order));
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pay_77", 77L)).thenReturn(false);
        doReturn(payment).when(spyService).fetchRazorpayPayment("pay_77");
        doReturn(link).when(spyService).fetchRazorpayPaymentLink("plink_77");

        spyService.handleRazorpayWebhook(webhookPayload, "good_sig", "evt_rzp_1");
        assertEquals(PaymentOrderStatus.SUCCESS, order.getStatus());
        verify(bookingEventProducer, times(1)).sentBookingUpdateEvent(order);
        verify(notificationEventProducer, times(1)).sentNotification(700L, 8L, 9L);

        // Duplicate Razorpay webhook is skipped
        spyService.handleRazorpayWebhook(webhookPayload, "good_sig", "evt_rzp_1");
        verify(bookingEventProducer, times(1)).sentBookingUpdateEvent(order);

        // Browser redirect arriving AFTER webhook sees SUCCESS and does not re-emit events
        assertTrue(spyService.proceedPayment(order, "pay_77", "plink_77"));
        verify(bookingEventProducer, times(1)).sentBookingUpdateEvent(order);
    }

    @Test
    void stripeWebhookAfterRedirectInvalidSignatureAndDuplicateWebhook() throws Exception {
        PaymentServiceImpl spyService = Mockito.spy(paymentService);
        String stripeWh = synthCred("test-stripe-wh-");
        ReflectionTestUtils.setField(spyService, "stripeWebhookSecret", stripeWh);
        ReflectionTestUtils.setField(spyService, "stripeSecretKey", synthCred("test-stripe-"));

        doThrow(new SignatureVerificationException("bad", "sig"))
                .when(spyService).constructStripeWebhookEvent("{}", "bad_sig", stripeWh);
        ResponseStatusException stripeEx = assertThrows(ResponseStatusException.class,
                () -> spyService.handleStripeWebhook("{}", "bad_sig"));
        assertEquals(401, stripeEx.getStatusCode().value());

        PaymentOrder order = new PaymentOrder();
        order.setId(88L);
        order.setBookingId(800L);
        order.setUserId(11L);
        order.setSalonId(12L);
        order.setAmount(600L);
        order.setPaymentMethod(PaymentMethod.STRIPE);
        order.setStatus(PaymentOrderStatus.PENDING);
        order.setPaymentLinkId("cs_88");

        Session paidSession = mock(Session.class);
        when(paidSession.getId()).thenReturn("cs_88");
        when(paidSession.getClientReferenceId()).thenReturn("88");
        when(paidSession.getPaymentStatus()).thenReturn("paid");
        when(paidSession.getCurrency()).thenReturn("inr");
        when(paidSession.getAmountTotal()).thenReturn(60000L);
        when(paidSession.getPaymentIntent()).thenReturn("pi_88");

        when(paymentOrderRepository.findByIdForUpdate(88L)).thenReturn(Optional.of(order));
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pi_88", 88L)).thenReturn(false);
        doReturn(paidSession).when(spyService).retrieveStripeSession("cs_88");

        // Browser redirect confirms FIRST
        assertTrue(spyService.proceedPayment(order, "cs_88", "cs_88"));
        verify(bookingEventProducer, times(1)).sentBookingUpdateEvent(order);

        // Stripe webhook arrives AFTER redirect + duplicate delivery
        EventDataObjectDeserializer deser = mock(EventDataObjectDeserializer.class);
        when(deser.getObject()).thenReturn(Optional.of(paidSession));
        Event stripeEvent = mock(Event.class);
        when(stripeEvent.getId()).thenReturn("evt_stripe_88");
        when(stripeEvent.getType()).thenReturn("checkout.session.completed");
        when(stripeEvent.getDataObjectDeserializer()).thenReturn(deser);

        doReturn(stripeEvent).when(spyService).constructStripeWebhookEvent("{\"id\":\"evt_stripe_88\"}", "sig_ok", stripeWh);
        when(processedWebhookEventRepository.existsById("evt_stripe_88")).thenReturn(false).thenReturn(true);
        when(processedWebhookEventRepository.saveAndFlush(any(ProcessedWebhookEvent.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        when(paymentOrderRepository.findByPaymentLinkIdForUpdate("cs_88")).thenReturn(Optional.of(order));

        spyService.handleStripeWebhook("{\"id\":\"evt_stripe_88\"}", "sig_ok");
        spyService.handleStripeWebhook("{\"id\":\"evt_stripe_88\"}", "sig_ok");
        verify(bookingEventProducer, times(1)).sentBookingUpdateEvent(order);
    }

    @Test
    void concurrentVerificationRequestsConfirmStrictlyOnce() throws Exception {
        PaymentServiceImpl spyService = Mockito.spy(paymentService);
        ReflectionTestUtils.setField(spyService, "stripeSecretKey", synthCred("test-stripe-"));

        PaymentOrder sharedOrder = new PaymentOrder();
        sharedOrder.setId(90L);
        sharedOrder.setBookingId(900L);
        sharedOrder.setUserId(15L);
        sharedOrder.setSalonId(16L);
        sharedOrder.setAmount(400L);
        sharedOrder.setPaymentMethod(PaymentMethod.STRIPE);
        sharedOrder.setStatus(PaymentOrderStatus.PENDING);
        sharedOrder.setPaymentLinkId("cs_conc_90");

        Session session = mock(Session.class);
        when(session.getId()).thenReturn("cs_conc_90");
        when(session.getClientReferenceId()).thenReturn("90");
        when(session.getPaymentStatus()).thenReturn("paid");
        when(session.getCurrency()).thenReturn("inr");
        when(session.getAmountTotal()).thenReturn(40000L);
        when(session.getPaymentIntent()).thenReturn("pi_conc_90");

        Object rowLock = new Object();
        when(paymentOrderRepository.findByIdForUpdate(90L)).thenAnswer(inv -> {
            synchronized (rowLock) {
                return Optional.of(sharedOrder);
            }
        });
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pi_conc_90", 90L)).thenReturn(false);
        doReturn(session).when(spyService).retrieveStripeSession("cs_conc_90");

        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch ready = new CountDownLatch(4);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Boolean>> futures = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                synchronized (rowLock) {
                    return spyService.proceedPayment(sharedOrder, "cs_conc_90", "cs_conc_90");
                }
            }));
        }
        ready.await();
        go.countDown();
        for (Future<Boolean> f : futures) {
            assertTrue(f.get());
        }
        pool.shutdown();

        verify(bookingEventProducer, times(1)).sentBookingUpdateEvent(sharedOrder);
        verify(notificationEventProducer, times(1)).sentNotification(900L, 15L, 16L);
    }

    @Test
    void gatewayTimeoutAndDatabaseFailureDoNotConfirmBooking() throws Exception {
        PaymentServiceImpl spyService = Mockito.spy(paymentService);
        ReflectionTestUtils.setField(spyService, "razorpayApiKey", "test-rzp-id");
        ReflectionTestUtils.setField(spyService, "razorpayApiSecret", synthCred("test-rzp-"));
        ReflectionTestUtils.setField(spyService, "stripeSecretKey", synthCred("test-stripe-"));

        // 1. Razorpay / Stripe gateway timeout leaves order PENDING and emits zero events
        PaymentOrder rzpOrder = new PaymentOrder();
        rzpOrder.setId(91L);
        rzpOrder.setAmount(500L);
        rzpOrder.setPaymentMethod(PaymentMethod.RAZORPAY);
        rzpOrder.setStatus(PaymentOrderStatus.PENDING);
        rzpOrder.setPaymentLinkId("plink_timeout");
        when(paymentOrderRepository.findByIdForUpdate(91L)).thenReturn(Optional.of(rzpOrder));
        doThrow(new RazorpayException("Read timed out")).when(spyService).fetchRazorpayPayment("pay_timeout");

        assertThrows(RazorpayException.class,
                () -> spyService.proceedPayment(rzpOrder, "pay_timeout", "plink_timeout"));
        assertEquals(PaymentOrderStatus.PENDING, rzpOrder.getStatus());

        PaymentOrder stripeOrder = new PaymentOrder();
        stripeOrder.setId(92L);
        stripeOrder.setAmount(500L);
        stripeOrder.setPaymentMethod(PaymentMethod.STRIPE);
        stripeOrder.setStatus(PaymentOrderStatus.PENDING);
        stripeOrder.setPaymentLinkId("cs_timeout");
        when(paymentOrderRepository.findByIdForUpdate(92L)).thenReturn(Optional.of(stripeOrder));
        doThrow(new ApiConnectionException("Gateway timeout")).when(spyService).retrieveStripeSession("cs_timeout");

        assertThrows(ApiConnectionException.class,
                () -> spyService.proceedPayment(stripeOrder, "cs_timeout", "cs_timeout"));
        verifyNoInteractions(bookingEventProducer, notificationEventProducer);

        // 2. Database failure during confirmation prevents RabbitMQ publish (even when TX sync is active)
        Session okSession = mock(Session.class);
        when(okSession.getId()).thenReturn("cs_timeout");
        when(okSession.getClientReferenceId()).thenReturn("92");
        when(okSession.getPaymentStatus()).thenReturn("paid");
        when(okSession.getCurrency()).thenReturn("inr");
        when(okSession.getAmountTotal()).thenReturn(50000L);
        when(okSession.getPaymentIntent()).thenReturn("pi_db_fail");
        doReturn(okSession).when(spyService).retrieveStripeSession("cs_timeout");
        when(paymentOrderRepository.existsByGatewayPaymentIdAndIdNot("pi_db_fail", 92L)).thenReturn(false);
        when(paymentOrderRepository.save(any(PaymentOrder.class)))
                .thenThrow(new DataAccessResourceFailureException("MySQL connection lost"));

        TransactionSynchronizationManager.initSynchronization();
        TransactionSynchronizationManager.setActualTransactionActive(true);
        try {
            assertThrows(DataAccessResourceFailureException.class,
                    () -> spyService.proceedPayment(stripeOrder, "cs_timeout", "cs_timeout"));
            for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
                sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
            }
            verifyNoInteractions(bookingEventProducer, notificationEventProducer);
        } finally {
            TransactionSynchronizationManager.clear();
        }
    }

    @Test
    void expireStalePendingOrdersSkipsConfirmedOrders() {
        PaymentOrder stalePending = new PaymentOrder();
        stalePending.setId(101L);
        stalePending.setStatus(PaymentOrderStatus.PENDING);
        stalePending.setCreatedAt(LocalDateTime.now().minusMinutes(20));

        PaymentOrder concurrentlyConfirmed = new PaymentOrder();
        concurrentlyConfirmed.setId(102L);
        concurrentlyConfirmed.setStatus(PaymentOrderStatus.SUCCESS);
        concurrentlyConfirmed.setCreatedAt(LocalDateTime.now().minusMinutes(20));

        when(paymentOrderRepository.findByStatusAndCreatedAtBefore(eq(PaymentOrderStatus.PENDING), any(LocalDateTime.class)))
                .thenReturn(List.of(stalePending, concurrentlyConfirmed));
        when(paymentOrderRepository.findByIdForUpdate(101L)).thenReturn(Optional.of(stalePending));
        when(paymentOrderRepository.findByIdForUpdate(102L)).thenReturn(Optional.of(concurrentlyConfirmed));

        int expired = paymentService.expireStalePendingOrders(LocalDateTime.now().minusMinutes(15));
        assertEquals(1, expired);
        assertEquals(PaymentOrderStatus.FAILED, stalePending.getStatus());
        assertEquals(PaymentOrderStatus.SUCCESS, concurrentlyConfirmed.getStatus());
    }
}
