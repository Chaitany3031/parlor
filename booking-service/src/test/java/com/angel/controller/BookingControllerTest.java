package com.angel.controller;

import com.angel.domain.BookingStatus;
import com.angel.dto.BookingDTO;
import com.angel.dto.SalonDTO;
import com.angel.dto.UserDTO;
import com.angel.modal.Booking;
import com.angel.service.BookingService;
import com.angel.service.client.PaymentFeignClient;
import com.angel.service.client.SalonFeignClient;
import com.angel.service.client.ServiceOfferingFeignClient;
import com.angel.service.client.UserFeignClient;
import com.angel.service.impl.BookingChartServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
}
