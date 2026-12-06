package com.angel.controller;

import com.angel.domain.BookingStatus;
import com.angel.domain.PaymentMethod;
import com.angel.dto.*;
import com.angel.mapper.BookingMapper;
import com.angel.modal.Booking;
import com.angel.modal.SalonReport;
import com.angel.service.BookingService;
import com.angel.service.impl.BookingChartServiceImpl;
import com.angel.service.client.PaymentFeignClient;
import com.angel.service.client.SalonFeignClient;
import com.angel.service.client.ServiceOfferingFeignClient;
import com.angel.service.client.UserFeignClient;
import feign.FeignException;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
@Slf4j
public class BookingController {
    private final BookingService bookingService;
    private final BookingChartServiceImpl bookingChartService;
    private final SalonFeignClient salonFeignClient;
    private final UserFeignClient userFeignClient;
    private final ServiceOfferingFeignClient serviceOfferingFeignClient;
    private final PaymentFeignClient paymentFeignClient;

    @Value("${internal.service.token:}")
    private String internalServiceToken;

    @Value("${app.security.strict-config:false}")
    private boolean strictConfig;

    @PostConstruct
    public void validateInternalTokenConfig() {
        if (strictConfig && (internalServiceToken == null || internalServiceToken.isBlank())) {
            throw new IllegalStateException("INTERNAL_SERVICE_TOKEN must be configured when strict security config is enabled");
        }
    }

    private UserDTO requireUser(String jwt) {
        try {
            UserDTO user = userFeignClient.getUserProfile(jwt).getBody();
            if (user == null || user.getId() == null) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated user not found");
            }
            return user;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired token");
        }
    }

    private SalonDTO requireOwnerSalon(String jwt) {
        try {
            SalonDTO salonDTO = salonFeignClient.getSalonByOwnerId(jwt).getBody();
            if (salonDTO == null || salonDTO.getId() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Salon not found for current owner");
            }
            return salonDTO;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Could not verify salon ownership");
        }
    }

    @PostMapping
    public ResponseEntity<PaymentLinkResponse> createBooking(
            @RequestParam Long salonId,
            @RequestParam PaymentMethod paymentMethod,
            @RequestBody BookingRequest bookingRequest,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO user = requireUser(jwt);
        if (bookingRequest.getServiceIds() == null || bookingRequest.getServiceIds().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one service must be selected");
        }
        if (bookingRequest.getStartTime() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking startTime is required");
        }

        SalonDTO salonDTO = salonFeignClient.getSalonById(salonId).getBody();
        if (salonDTO == null || salonDTO.getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Salon not found");
        }

        Set<ServiceDTO> serviceDTOSet = serviceOfferingFeignClient.getServicesById(bookingRequest.getServiceIds()).getBody();
        if (serviceDTOSet == null || serviceDTOSet.isEmpty() || serviceDTOSet.size() != bookingRequest.getServiceIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "One or more selected services were not found");
        }
        boolean allBelongToSalon = serviceDTOSet.stream().allMatch(s -> salonId.equals(s.getSalonId()));
        if (!allBelongToSalon) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected services do not belong to this salon");
        }

        Booking booking = bookingService.createBooking(bookingRequest, user, salonDTO, serviceDTOSet);
        BookingDTO bookingDTO = BookingMapper.toDTO(booking, serviceDTOSet, salonDTO, user);

        try {
            PaymentLinkResponse paymentLinkResponse = paymentFeignClient.createPaymentLink(bookingDTO, paymentMethod, jwt).getBody();
            return ResponseEntity.ok(paymentLinkResponse);
        } catch (FeignException e) {
            try {
                bookingService.updateBooking(booking.getId(), BookingStatus.CANCELLED);
            } catch (Exception cancelEx) {
                log.warn("Could not cancel unpaid booking {} after payment link error: {}", booking.getId(), cancelEx.getMessage());
            }
            HttpStatus status = HttpStatus.resolve(e.status());
            if (status == null) {
                status = HttpStatus.BAD_GATEWAY;
            }
            log.warn("Payment link creation failed for booking {} with status {}: {}", booking.getId(), status.value(), e.getMessage());
            throw new ResponseStatusException(status, "Could not initialize payment checkout", e);
        }
    }

    @GetMapping("/customer")
    public ResponseEntity<Set<BookingDTO>> getBookingsByCustomer(
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        List<Booking> bookings = bookingService.getBookingsByCustomer(userDTO.getId());
        return ResponseEntity.ok(getBookingDTOs(bookings));
    }

    @GetMapping("/salon")
    public ResponseEntity<Set<BookingDTO>> getBookingsBySalon(
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        List<Booking> bookings = bookingService.getBookingsBySalon(salonDTO.getId());
        return ResponseEntity.ok(getBookingDTOs(bookings));
    }

    private Set<BookingDTO> getBookingDTOs(List<Booking> bookings) {
        return bookings.stream().map(booking -> {
            Set<ServiceDTO> serviceDTOS = Set.of();
            SalonDTO salon = null;
            UserDTO user = null;
            try {
                Set<ServiceDTO> fetchedServices = serviceOfferingFeignClient.getServicesById(booking.getServiceIds()).getBody();
                if (fetchedServices != null) {
                    serviceDTOS = fetchedServices;
                }
            } catch (Exception e) {
                log.warn("Failed to load services for booking {}: {}", booking.getId(), e.getMessage());
            }
            try {
                salon = salonFeignClient.getSalonById(booking.getSalonId()).getBody();
            } catch (Exception e) {
                log.warn("Failed to load salon {} for booking {}: {}", booking.getSalonId(), booking.getId(), e.getMessage());
            }
            try {
                user = userFeignClient.getUserById(booking.getCustomerId(), internalServiceToken).getBody();
            } catch (Exception e) {
                log.warn("Failed to load user {} for booking {}: {}", booking.getCustomerId(), booking.getId(), e.getMessage());
            }
            return BookingMapper.toDTO(booking, serviceDTOS, salon, user);
        }).collect(Collectors.toSet());
    }

    @GetMapping("/internal/{bookingId}")
    public ResponseEntity<BookingDTO> getBookingByIdInternal(
            @PathVariable Long bookingId,
            @RequestHeader(value = "X-Internal-Token", required = false) String internalToken
    ) throws Exception {
        if (internalServiceToken == null || internalServiceToken.isBlank()
                || internalToken == null || internalToken.isBlank()
                || !MessageDigest.isEqual(
                        internalServiceToken.getBytes(StandardCharsets.UTF_8),
                        internalToken.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid internal service token");
        }
        Booking booking = bookingService.getBookingById(bookingId);
        return ResponseEntity.ok(getBookingDTOs(List.of(booking)).iterator().next());
    }

    @GetMapping("/{bookingId}")
    public ResponseEntity<BookingDTO> getBookingsById(
            @PathVariable Long bookingId,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO caller = requireUser(jwt);
        Booking booking = bookingService.getBookingById(bookingId);
        boolean isCustomer = caller.getId().equals(booking.getCustomerId());
        boolean isOwner = false;
        if (!isCustomer) {
            try {
                SalonDTO ownerSalon = salonFeignClient.getSalonByOwnerId(jwt).getBody();
                isOwner = ownerSalon != null && booking.getSalonId().equals(ownerSalon.getId());
            } catch (Exception ignored) {
            }
        }
        if (!isCustomer && !isOwner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to view this booking");
        }
        return ResponseEntity.ok(getBookingDTOs(List.of(booking)).iterator().next());
    }

    @PutMapping("/{bookingId}/status")
    public ResponseEntity<BookingDTO> updateBookingStatus(
            @PathVariable Long bookingId,
            @RequestParam BookingStatus status,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO caller = requireUser(jwt);
        Booking existing = bookingService.getBookingById(bookingId);
        boolean isOwner = false;
        try {
            SalonDTO ownerSalon = salonFeignClient.getSalonByOwnerId(jwt).getBody();
            isOwner = ownerSalon != null && existing.getSalonId().equals(ownerSalon.getId());
        } catch (Exception ignored) {
        }

        if (!isOwner) {
            boolean isCustomer = caller.getId().equals(existing.getCustomerId());
            if (!isCustomer || status != BookingStatus.CANCELLED) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the salon owner can update booking status");
            }
        }

        Booking booking = bookingService.updateBooking(bookingId, status);
        return ResponseEntity.ok(getBookingDTOs(List.of(booking)).iterator().next());
    }

    @GetMapping("/slots/salon/{salonId}/date/{date}")
    public ResponseEntity<List<BookingSlotDTO>> getBookedSlot(
            @PathVariable Long salonId,
            @PathVariable("date") LocalDate date
    ) throws Exception {
        List<Booking> bookings = bookingService.getBookingsByDate(date, salonId);
        List<BookingSlotDTO> slotDTOs = bookings.stream()
                .filter(b -> b.getStatus() != BookingStatus.CANCELLED)
                .map(booking -> {
                    BookingSlotDTO slotDTO = new BookingSlotDTO();
                    slotDTO.setStartTime(booking.getStartTime());
                    slotDTO.setEndTime(booking.getEndTime());
                    return slotDTO;
                }).collect(Collectors.toList());
        return ResponseEntity.ok(slotDTOs);
    }

    @GetMapping("/report")
    public ResponseEntity<SalonReport> getSalonReport(
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        SalonReport salonReport = bookingService.getSalonReport(salonDTO.getId());
        salonReport.setSalonName(salonDTO.getName());
        return ResponseEntity.ok(salonReport);
    }

    @GetMapping("/chart/earnings")
    public ResponseEntity<List<Map<String, Object>>> getEarningsChart(
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        List<Booking> bookings = bookingService.getBookingsBySalon(salonDTO.getId());
        return ResponseEntity.ok(bookingChartService.generateEarningsChartData(bookings));
    }

    @GetMapping("/chart/bookings")
    public ResponseEntity<List<Map<String, Object>>> getBookingsChart(
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        List<Booking> bookings = bookingService.getBookingsBySalon(salonDTO.getId());
        return ResponseEntity.ok(bookingChartService.generateBookingCountChartData(bookings));
    }
}
