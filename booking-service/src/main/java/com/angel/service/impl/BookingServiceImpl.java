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
import com.angel.service.BookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BookingServiceImpl implements BookingService {

    private final BookingRepository bookingRepository;

    @Override
    @Transactional
    public Booking createBooking(BookingRequest booking, UserDTO userDTO, SalonDTO salonDTO, Set<ServiceDTO> serviceDTOSet) throws Exception {
        int totalDuration = serviceDTOSet.stream()
                .mapToInt(ServiceDTO::getDuration)
                .sum();
        if (totalDuration <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Total service duration must be positive");
        }
        LocalDateTime bookingStartTime = booking.getStartTime();
        if (bookingStartTime == null || bookingStartTime.isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking start time must be in the future");
        }
        LocalDateTime bookingEndtime = bookingStartTime.plusMinutes(totalDuration);

        isTimeSlotAvailable(salonDTO, bookingStartTime, bookingEndtime);

        int totalPrice = serviceDTOSet.stream().mapToInt(ServiceDTO::getPrice).sum();
        Set<Long> idList = serviceDTOSet.stream().map(ServiceDTO::getId).collect(Collectors.toSet());

        Booking newBooking = new Booking();
        newBooking.setCustomerId(userDTO.getId());
        newBooking.setSalonId(salonDTO.getId());
        newBooking.setServiceIds(idList);
        newBooking.setStatus(BookingStatus.PENDING);
        newBooking.setStartTime(bookingStartTime);
        newBooking.setEndTime(bookingEndtime);
        newBooking.setTotalPrice(totalPrice);

        return bookingRepository.save(newBooking);
    }

    public Boolean isTimeSlotAvailable(SalonDTO salonDTO, LocalDateTime bookingStartTime, LocalDateTime bookingEndtime) throws Exception {
        List<Booking> existingBookings = getBookingsBySalon(salonDTO.getId());
        if (salonDTO.getOpenTime() != null && salonDTO.getCloseTime() != null) {
            LocalDateTime salonOpenTime = salonDTO.getOpenTime().atDate(bookingStartTime.toLocalDate());
            LocalDateTime salonCloseTime = salonDTO.getCloseTime().atDate(bookingStartTime.toLocalDate());
            if (!salonCloseTime.isAfter(salonOpenTime)) {
                salonCloseTime = salonCloseTime.plusDays(1);
            }
            if (bookingStartTime.isBefore(salonOpenTime) || bookingEndtime.isAfter(salonCloseTime)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected time is outside salon operating hours");
            }
        }

        for (Booking existingBooking : existingBookings) {
            if (existingBooking.getStatus() == BookingStatus.CANCELLED) {
                continue;
            }
            LocalDateTime existingBookingStartTime = existingBooking.getStartTime();
            LocalDateTime existingBookingEndTime = existingBooking.getEndTime();
            if (existingBookingStartTime == null || existingBookingEndTime == null) {
                continue;
            }

            if (bookingStartTime.isBefore(existingBookingEndTime)
                    && bookingEndtime.isAfter(existingBookingStartTime)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Selected time slot is already booked");
            }
        }

        return true;
    }

    @Override
    public List<Booking> getBookingsByCustomer(Long customerId) {
        return bookingRepository.findByCustomerId(customerId);
    }

    @Override
    public List<Booking> getBookingsBySalon(Long salonId) {
        return bookingRepository.findBySalonId(salonId);
    }

    @Override
    public Booking getBookingById(Long id) throws Exception {
        Booking booking = bookingRepository.findById(id).orElse(null);
        if (booking == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        return booking;
    }

    @Override
    public Booking updateBooking(Long bookingId, BookingStatus status) throws Exception {
        Booking booking = getBookingById(bookingId);
        booking.setStatus(status);
        return bookingRepository.save(booking);
    }

    @Override
    public List<Booking> getBookingsByDate(LocalDate date, Long salonId) {
        List<Booking> allBookings = getBookingsBySalon(salonId);
        if (date == null) {
            return allBookings;
        }
        return allBookings.stream()
                .filter(booking -> (booking.getStartTime() != null && isSameDate(booking.getStartTime(), date))
                        || (booking.getEndTime() != null && isSameDate(booking.getEndTime(), date)))
                .collect(Collectors.toList());
    }

    private boolean isSameDate(LocalDateTime dateTime, LocalDate date) {
        return dateTime.toLocalDate().isEqual(date);
    }

    @Override
    public SalonReport getSalonReport(Long salonId) {
        List<Booking> bookings = getBookingsBySalon(salonId);
        int totalEarnings = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                .mapToInt(Booking::getTotalPrice)
                .sum();
        Integer totalBookings = bookings.size();
        List<Booking> cancelledBookings = bookings.stream()
                .filter(booking -> booking.getStatus() == BookingStatus.CANCELLED)
                .collect(Collectors.toList());
        Double totalRefund = cancelledBookings.stream().mapToDouble(Booking::getTotalPrice).sum();

        SalonReport report = new SalonReport();
        report.setSalonId(salonId);
        report.setCancelledBookings(cancelledBookings.size());
        report.setTotalEarnings(totalEarnings);
        report.setTotalBookings(totalBookings);
        report.setTotalRefund(totalRefund);
        return report;
    }

    @Override
    @Transactional
    public Booking bookingSuccess(PaymentOrder order) throws Exception {
        Booking existingBooking = getBookingById(order.getBookingId());
        if (existingBooking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalStateException("Cannot confirm a cancelled booking");
        }
        if (order.getSalonId() != null && !existingBooking.getSalonId().equals(order.getSalonId())) {
            throw new IllegalStateException("Payment order salon mismatch");
        }
        existingBooking.setStatus(BookingStatus.CONFIRMED);
        return bookingRepository.save(existingBooking);
    }
}
