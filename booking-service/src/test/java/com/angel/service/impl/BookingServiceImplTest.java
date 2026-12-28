package com.angel.service.impl;

import com.angel.domain.BookingStatus;
import com.angel.dto.BookingRequest;
import com.angel.dto.SalonDTO;
import com.angel.dto.ServiceDTO;
import com.angel.dto.UserDTO;
import com.angel.modal.Booking;
import com.angel.modal.PaymentOrder;
import com.angel.modal.SalonReport;
import com.angel.repository.BookingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookingServiceImplTest {

    @Mock
    private BookingRepository bookingRepository;

    @InjectMocks
    private BookingServiceImpl bookingService;

    @Test
    void allowsRebookingOverCancelledSlotAndSumsConfirmedEarningsOnly() throws Exception {
        LocalDateTime tomorrowNoon = LocalDateTime.now().plusDays(1).withHour(12).withMinute(0).withSecond(0).withNano(0);

        Booking cancelled = new Booking();
        cancelled.setId(1L);
        cancelled.setSalonId(5L);
        cancelled.setStatus(BookingStatus.CANCELLED);
        cancelled.setStartTime(tomorrowNoon);
        cancelled.setEndTime(tomorrowNoon.plusMinutes(45));
        cancelled.setTotalPrice(500);

        Booking confirmed = new Booking();
        confirmed.setId(2L);
        confirmed.setSalonId(5L);
        confirmed.setStatus(BookingStatus.CONFIRMED);
        confirmed.setStartTime(tomorrowNoon.plusHours(3));
        confirmed.setEndTime(tomorrowNoon.plusHours(4));
        confirmed.setTotalPrice(1200);

        when(bookingRepository.findBySalonId(5L)).thenReturn(List.of(cancelled, confirmed));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));

        SalonDTO salon = new SalonDTO();
        salon.setId(5L);
        salon.setOpenTime(LocalTime.of(9, 0));
        salon.setCloseTime(LocalTime.of(21, 0));

        UserDTO user = new UserDTO();
        user.setId(7L);

        ServiceDTO svc = new ServiceDTO();
        svc.setId(3L);
        svc.setPrice(800);
        svc.setDuration(45);

        BookingRequest req = new BookingRequest();
        req.setStartTime(tomorrowNoon);
        req.setServiceIds(Set.of(3L));

        Booking created = bookingService.createBooking(req, user, salon, Set.of(svc));
        assertEquals(800, created.getTotalPrice());
        assertEquals(BookingStatus.PENDING, created.getStatus());

        SalonReport report = bookingService.getSalonReport(5L);
        assertEquals(1200, report.getTotalEarnings());
        assertEquals(1, report.getCancelledBookings());
    }

    @Test
    void rejectsPastBookingTime() {
        BookingRequest req = new BookingRequest();
        req.setStartTime(LocalDateTime.now().minusHours(2));

        ServiceDTO svc = new ServiceDTO();
        svc.setDuration(30);

        assertThrows(ResponseStatusException.class,
                () -> bookingService.createBooking(req, new UserDTO(), new SalonDTO(), Set.of(svc)));
    }

    @Test
    void bookingSuccessHandlesConfirmationFailureMismatchesAndIdempotency() throws Exception {
        Booking pending = new Booking();
        pending.setId(11L);
        pending.setSalonId(5L);
        pending.setCustomerId(7L);
        pending.setTotalPrice(600);
        pending.setStatus(BookingStatus.PENDING);

        when(bookingRepository.findByIdForUpdate(11L)).thenReturn(Optional.of(pending));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));

        PaymentOrder underpaid = new PaymentOrder();
        underpaid.setBookingId(11L);
        underpaid.setSalonId(5L);
        underpaid.setUserId(7L);
        underpaid.setAmount(100L);
        underpaid.setStatus("SUCCESS");
        assertThrows(IllegalStateException.class, () -> bookingService.bookingSuccess(underpaid));

        PaymentOrder validSuccess = new PaymentOrder();
        validSuccess.setBookingId(11L);
        validSuccess.setSalonId(5L);
        validSuccess.setUserId(7L);
        validSuccess.setAmount(600L);
        validSuccess.setStatus("SUCCESS");
        Booking confirmedNow = bookingService.bookingSuccess(validSuccess);
        assertEquals(BookingStatus.CONFIRMED, confirmedNow.getStatus());

        // Duplicate booking success event is idempotent
        Booking duplicateConfirmed = bookingService.bookingSuccess(validSuccess);
        assertEquals(BookingStatus.CONFIRMED, duplicateConfirmed.getStatus());

        // FAILED payment cancels PENDING booking, but NEVER cancels an already CONFIRMED booking
        Booking pending2 = new Booking();
        pending2.setId(12L);
        pending2.setStatus(BookingStatus.PENDING);
        when(bookingRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(pending2));

        PaymentOrder failedOrder = new PaymentOrder();
        failedOrder.setBookingId(12L);
        failedOrder.setStatus("FAILED");
        assertEquals(BookingStatus.CANCELLED, bookingService.bookingSuccess(failedOrder).getStatus());

        PaymentOrder lateFailedAfterConfirmed = new PaymentOrder();
        lateFailedAfterConfirmed.setBookingId(11L);
        lateFailedAfterConfirmed.setStatus("FAILED");
        assertEquals(BookingStatus.CONFIRMED, bookingService.bookingSuccess(lateFailedAfterConfirmed).getStatus());
    }

    @Test
    void expirePendingBookingsReleasesSlotAndStatusTransitionsAreGuarded() throws Exception {
        LocalDateTime tomorrowSlot = LocalDateTime.now().plusDays(1).withHour(14).withMinute(0).withSecond(0).withNano(0);

        Booking stalePending = new Booking();
        stalePending.setId(21L);
        stalePending.setSalonId(5L);
        stalePending.setStartTime(tomorrowSlot);
        stalePending.setEndTime(tomorrowSlot.plusMinutes(45));
        stalePending.setStatus(BookingStatus.PENDING);
        stalePending.setCreatedAt(LocalDateTime.now().minusMinutes(16));

        Booking concurrentlyConfirmed = new Booking();
        concurrentlyConfirmed.setId(23L);
        concurrentlyConfirmed.setSalonId(5L);
        concurrentlyConfirmed.setStatus(BookingStatus.CONFIRMED);
        concurrentlyConfirmed.setCreatedAt(LocalDateTime.now().minusMinutes(20));

        when(bookingRepository.findByStatusAndCreatedAtBefore(eq(BookingStatus.PENDING), any(LocalDateTime.class)))
                .thenReturn(List.of(stalePending, concurrentlyConfirmed));
        when(bookingRepository.findByIdForUpdate(21L)).thenReturn(Optional.of(stalePending));
        when(bookingRepository.findByIdForUpdate(23L)).thenReturn(Optional.of(concurrentlyConfirmed));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));

        int expired = bookingService.expirePendingBookings(LocalDateTime.now().minusMinutes(15));
        assertEquals(1, expired);
        assertEquals(BookingStatus.CANCELLED, stalePending.getStatus());
        assertEquals(BookingStatus.CONFIRMED, concurrentlyConfirmed.getStatus());

        // Slot becomes available again once stale PENDING booking is expired -> CANCELLED
        when(bookingRepository.findBySalonId(5L)).thenReturn(List.of(stalePending));
        SalonDTO salon = new SalonDTO();
        salon.setId(5L);
        salon.setOpenTime(LocalTime.of(9, 0));
        salon.setCloseTime(LocalTime.of(21, 0));
        assertTrue(bookingService.isTimeSlotAvailable(salon, tomorrowSlot, tomorrowSlot.plusMinutes(45)));

        // Invalid state transitions rejected
        when(bookingRepository.findById(21L)).thenReturn(Optional.of(stalePending));
        assertThrows(ResponseStatusException.class,
                () -> bookingService.updateBooking(21L, BookingStatus.CONFIRMED));

        Booking confirmed = new Booking();
        confirmed.setId(22L);
        confirmed.setStatus(BookingStatus.CONFIRMED);
        when(bookingRepository.findById(22L)).thenReturn(Optional.of(confirmed));
        assertThrows(ResponseStatusException.class,
                () -> bookingService.updateBooking(22L, BookingStatus.PENDING));

        assertEquals(BookingStatus.COMPLETED, bookingService.updateBooking(22L, BookingStatus.COMPLETED).getStatus());
        assertThrows(ResponseStatusException.class,
                () -> bookingService.updateBooking(22L, BookingStatus.CANCELLED));
    }
}
