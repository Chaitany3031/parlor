package com.angel.service.client;

import com.angel.payload.dto.BookingDTO;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient("BOOKING-SERVICE")
public interface BookingFeignClient {
    @GetMapping("/api/bookings/internal/{bookingId}")
    public ResponseEntity<BookingDTO> getBookingsById(
            @PathVariable("bookingId") Long bookingId,
            @RequestHeader("X-Internal-Token") String internalToken
    ) throws Exception;
}
