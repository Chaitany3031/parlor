package com.angel.controller;

import com.angel.domain.BookingStatus;
import com.angel.domain.PaymentMethod;
import com.angel.dto.BookingDTO;
import com.angel.dto.BookingRequest;
import com.angel.dto.SalonDTO;
import com.angel.dto.ServiceDTO;
import com.angel.dto.UserDTO;
import com.angel.modal.Booking;
import com.angel.service.BookingService;
import com.angel.service.client.PaymentFeignClient;
import com.angel.service.client.SalonFeignClient;
import com.angel.service.client.ServiceOfferingFeignClient;
import com.angel.service.client.UserFeignClient;
import com.angel.service.impl.BookingChartServiceImpl;
import feign.FeignException;
import feign.Request;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class BookingControllerTest {

    @Mock private BookingService bookingService;
    @Mock private BookingChartServiceImpl bookingChartService;
    @Mock private SalonFeignClient salonFeignClient;
    @Mock private UserFeignClient userFeignClient;
    @Mock private ServiceOfferingFeignClient serviceOfferingFeignClient;
    @Mock private PaymentFeignClient paymentFeignClient;

    @InjectMocks
    private BookingController bookingController;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(bookingController, "internalServiceToken", "shared-internal-secret");
    }

    @Test
    void getBookingsBySalonPassesInternalTokenToUserFeignClient() throws Exception {
        SalonDTO salon = new SalonDTO();
        salon.setId(10L);
        salon.setName("Glow Salon");

        Booking booking = new Booking();
        booking.setId(55L);
        booking.setSalonId(10L);
        booking.setCustomerId(7L);
        booking.setServiceIds(Set.of(100L));
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setStartTime(LocalDateTime.now().plusDays(1));
        booking.setEndTime(LocalDateTime.now().plusDays(1).plusMinutes(30));
        booking.setTotalPrice(500);

        UserDTO internalCustomer = new UserDTO();
        internalCustomer.setId(7L);
        internalCustomer.setFullName("Alice Customer");
        internalCustomer.setEmail("alice@example.com");

        when(salonFeignClient.getSalonByOwnerId("Bearer owner-jwt")).thenReturn(ResponseEntity.ok(salon));
        when(bookingService.getBookingsBySalon(10L)).thenReturn(List.of(booking));
        when(serviceOfferingFeignClient.getServicesById(Set.of(100L))).thenReturn(ResponseEntity.ok(Set.of()));
        when(salonFeignClient.getSalonById(10L)).thenReturn(ResponseEntity.ok(salon));
        when(userFeignClient.getUserById(7L, "shared-internal-secret")).thenReturn(ResponseEntity.ok(internalCustomer));

        ResponseEntity<Set<BookingDTO>> res = bookingController.getBookingsBySalon("Bearer owner-jwt");

        assertEquals(200, res.getStatusCode().value());
        assertNotNull(res.getBody());
        assertEquals(1, res.getBody().size());
        BookingDTO dto = res.getBody().iterator().next();
        assertEquals("Alice Customer", dto.getUserDTO().getFullName());
        assertEquals("alice@example.com", dto.getUserDTO().getEmail());
        verify(userFeignClient).getUserById(7L, "shared-internal-secret");
    }

    @Test
    void internalEndpointRejectsMissingOrInvalidInternalToken() throws Exception {
        Booking booking = new Booking();
        booking.setId(55L);
        booking.setSalonId(10L);
        booking.setCustomerId(7L);
        booking.setServiceIds(Set.of(100L));
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setTotalPrice(500);

        ResponseStatusException missingEx = assertThrows(ResponseStatusException.class,
                () -> bookingController.getBookingByIdInternal(55L, null));
        assertEquals(401, missingEx.getStatusCode().value());

        ResponseStatusException wrongEx = assertThrows(ResponseStatusException.class,
                () -> bookingController.getBookingByIdInternal(55L, "wrong-token"));
        assertEquals(401, wrongEx.getStatusCode().value());

        when(bookingService.getBookingById(55L)).thenReturn(booking);
        when(serviceOfferingFeignClient.getServicesById(Set.of(100L))).thenReturn(ResponseEntity.ok(Set.of()));
        when(salonFeignClient.getSalonById(10L)).thenReturn(ResponseEntity.ok(new SalonDTO()));
        when(userFeignClient.getUserById(7L, "shared-internal-secret")).thenReturn(ResponseEntity.ok(new UserDTO()));

        ResponseEntity<BookingDTO> ok = bookingController.getBookingByIdInternal(55L, "shared-internal-secret");
        assertEquals(200, ok.getStatusCode().value());
        assertNotNull(ok.getBody());
        assertEquals(55L, ok.getBody().getId());
    }

    @Test
    void strictModeRejectsBlankInternalTokenOnStartup() {
        ReflectionTestUtils.setField(bookingController, "strictConfig", true);
        ReflectionTestUtils.setField(bookingController, "internalServiceToken", "");
        assertThrows(IllegalStateException.class, () -> bookingController.validateInternalTokenConfig());
    }

    @Test
    void customerAndOwnerStatusAuthorizationEnforcedAndFailedPaymentCancelsBooking() throws Exception {
        UserDTO customer = new UserDTO();
        customer.setId(7L);

        Booking existing = new Booking();
        existing.setId(55L);
        existing.setSalonId(10L);
        existing.setCustomerId(7L);
        existing.setServiceIds(Set.of(100L));
        existing.setStatus(BookingStatus.PENDING);

        when(userFeignClient.getUserProfile("Bearer cust-jwt")).thenReturn(ResponseEntity.ok(customer));
        when(bookingService.getBookingById(55L)).thenReturn(existing);
        when(salonFeignClient.getSalonByOwnerId("Bearer cust-jwt")).thenThrow(new RuntimeException("Not owner"));

        // Customer cannot set CONFIRMED
        ResponseStatusException forbiddenConfirm = assertThrows(ResponseStatusException.class,
                () -> bookingController.updateBookingStatus(55L, BookingStatus.CONFIRMED, "Bearer cust-jwt"));
        assertEquals(403, forbiddenConfirm.getStatusCode().value());

        // Customer CAN cancel own booking
        Booking cancelled = new Booking();
        cancelled.setId(55L);
        cancelled.setSalonId(10L);
        cancelled.setCustomerId(7L);
        cancelled.setServiceIds(Set.of(100L));
        cancelled.setStatus(BookingStatus.CANCELLED);
        when(bookingService.updateBooking(55L, BookingStatus.CANCELLED)).thenReturn(cancelled);
        when(serviceOfferingFeignClient.getServicesById(Set.of(100L))).thenReturn(ResponseEntity.ok(Set.of()));
        when(salonFeignClient.getSalonById(10L)).thenReturn(ResponseEntity.ok(new SalonDTO()));
        when(userFeignClient.getUserById(7L, "shared-internal-secret")).thenReturn(ResponseEntity.ok(customer));

        ResponseEntity<BookingDTO> cancelRes = bookingController.updateBookingStatus(55L, BookingStatus.CANCELLED, "Bearer cust-jwt");
        assertEquals(BookingStatus.CANCELLED, cancelRes.getBody().getStatus());
        verify(bookingService, times(1)).updateBooking(55L, BookingStatus.CANCELLED);

        // Salon owner CAN mark CONFIRMED -> COMPLETED
        UserDTO owner = new UserDTO();
        owner.setId(1L);
        SalonDTO ownerSalon = new SalonDTO();
        ownerSalon.setId(10L);
        Booking completedBooking = new Booking();
        completedBooking.setId(55L);
        completedBooking.setSalonId(10L);
        completedBooking.setCustomerId(7L);
        completedBooking.setServiceIds(Set.of(100L));
        completedBooking.setStatus(BookingStatus.COMPLETED);
        when(userFeignClient.getUserProfile("Bearer owner-jwt")).thenReturn(ResponseEntity.ok(owner));
        when(salonFeignClient.getSalonByOwnerId("Bearer owner-jwt")).thenReturn(ResponseEntity.ok(ownerSalon));
        when(bookingService.updateBooking(55L, BookingStatus.COMPLETED)).thenReturn(completedBooking);
        ResponseEntity<BookingDTO> completeRes = bookingController.updateBookingStatus(55L, BookingStatus.COMPLETED, "Bearer owner-jwt");
        assertEquals(BookingStatus.COMPLETED, completeRes.getBody().getStatus());

        // Payment service failure during createBooking automatically cancels PENDING booking
        Booking newPending = new Booking();
        newPending.setId(56L);
        newPending.setSalonId(10L);
        newPending.setCustomerId(7L);
        newPending.setServiceIds(Set.of(100L));
        newPending.setStatus(BookingStatus.PENDING);

        ServiceDTO svc = new ServiceDTO();
        svc.setId(100L);
        svc.setSalonId(10L);
        svc.setPrice(500);
        svc.setDuration(30);
        BookingRequest req = new BookingRequest();
        req.setServiceIds(Set.of(100L));
        req.setStartTime(LocalDateTime.now().plusDays(1));

        when(salonFeignClient.getSalonById(10L)).thenReturn(ResponseEntity.ok(ownerSalon));
        when(serviceOfferingFeignClient.getServicesById(Set.of(100L))).thenReturn(ResponseEntity.ok(Set.of(svc)));
        when(bookingService.createBooking(eq(req), eq(customer), eq(ownerSalon), any())).thenReturn(newPending);

        Request dummyReq = Request.create(Request.HttpMethod.POST, "/api/payments/create",
                Map.of(), null, StandardCharsets.UTF_8, null);
        when(paymentFeignClient.createPaymentLink(any(), eq(PaymentMethod.RAZORPAY), eq("Bearer cust-jwt")))
                .thenThrow(new FeignException.ServiceUnavailable("Gateway down", dummyReq, null, null));

        ResponseStatusException payEx = assertThrows(ResponseStatusException.class,
                () -> bookingController.createBooking(10L, PaymentMethod.RAZORPAY, req, "Bearer cust-jwt"));
        assertEquals(503, payEx.getStatusCode().value());
        verify(bookingService).updateBooking(56L, BookingStatus.CANCELLED);
    }
}
