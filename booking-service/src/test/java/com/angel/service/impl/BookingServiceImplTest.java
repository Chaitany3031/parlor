package com.angel.service.impl;

import com.angel.domain.BookingStatus;
import com.angel.dto.BookingRequest;
import com.angel.dto.SalonDTO;
import com.angel.dto.ServiceDTO;
import com.angel.dto.UserDTO;
import com.angel.modal.Booking;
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
}
