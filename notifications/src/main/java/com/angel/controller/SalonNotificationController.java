package com.angel.controller;

import com.angel.mapper.NotificationMapper;
import com.angel.modal.Notification;
import com.angel.payload.dto.BookingDTO;
import com.angel.payload.dto.NotificationDTO;
import com.angel.payload.dto.SalonDTO;
import com.angel.service.NotificationService;
import com.angel.service.client.BookingFeignClient;
import com.angel.service.client.SalonFeignClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequiredArgsConstructor
@Slf4j
@RequestMapping("/api/notifications/salon-owner")
public class SalonNotificationController {

    private final NotificationService notificationService;
    private final BookingFeignClient bookingFeignClient;
    private final SalonFeignClient salonFeignClient;

    @Value("${internal.service.token:}")
    private String internalServiceToken;

    @GetMapping("/salon/{salonId}")
    public ResponseEntity<List<NotificationDTO>> getNotificationBySalonId(
            @PathVariable Long salonId,
            @RequestHeader("Authorization") String jwt
    ){
        try {
            SalonDTO ownerSalon = salonFeignClient.getSalonByOwnerId(jwt).getBody();
            if (ownerSalon == null || !salonId.equals(ownerSalon.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this salon");
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Could not verify salon ownership");
        }

        List<Notification> notifications = notificationService.getAllNotificationBySalonId(salonId);

        List<NotificationDTO> notificationDTOS = notifications.stream().map(notification -> {
            BookingDTO bookingDTO = null;
            if (notification.getBookingId() != null) {
                try {
                    bookingDTO = bookingFeignClient.getBookingsById(notification.getBookingId(), internalServiceToken).getBody();
                } catch (Exception e) {
                    log.warn("Could not fetch booking {}: {}", notification.getBookingId(), e.getMessage());
                }
            }
            return NotificationMapper.toDTO(notification, bookingDTO);
        }).collect(Collectors.toList());
        return ResponseEntity.ok(notificationDTOS);
    }
}
