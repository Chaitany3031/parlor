package com.angel.controller;

import com.angel.mapper.NotificationMapper;
import com.angel.modal.Notification;
import com.angel.payload.dto.BookingDTO;
import com.angel.payload.dto.NotificationDTO;
import com.angel.payload.dto.SalonDTO;
import com.angel.payload.dto.UserDTO;
import com.angel.service.NotificationService;
import com.angel.service.client.BookingFeignClient;
import com.angel.service.client.SalonFeignClient;
import com.angel.service.client.UserFeignClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequiredArgsConstructor
@Slf4j
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notificationService;
    private final BookingFeignClient bookingFeignClient;
    private final UserFeignClient userFeignClient;
    private final SalonFeignClient salonFeignClient;

    @Value("${internal.service.token:}")
    private String internalServiceToken;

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

    private BookingDTO safeFetchBooking(Long bookingId) {
        if (bookingId == null) {
            return null;
        }
        try {
            return bookingFeignClient.getBookingsById(bookingId, internalServiceToken).getBody();
        } catch (Exception e) {
            log.warn("Could not fetch booking {}: {}", bookingId, e.getMessage());
            return null;
        }
    }

    @PostMapping
    public ResponseEntity<NotificationDTO> createNotification(
            @RequestBody Notification notification,
            @RequestHeader("Authorization") String jwt
            ) throws Exception {
        UserDTO caller = requireUser(jwt);
        if (notification.getUserId() == null) {
            notification.setUserId(caller.getId());
        } else if (!caller.getId().equals(notification.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cannot create notification for another user");
        }
        return ResponseEntity.ok(notificationService.createNotification(notification));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<NotificationDTO>> getNotificationByUserId(
            @PathVariable Long userId,
            @RequestHeader("Authorization") String jwt
    ){
        UserDTO caller = requireUser(jwt);
        if (!caller.getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cannot view another user's notifications");
        }
        List<Notification> notifications = notificationService.getAllNotificationByUserId(userId);
        List<NotificationDTO> notificationDTOS = notifications.stream()
                .map(notification -> NotificationMapper.toDTO(notification, safeFetchBooking(notification.getBookingId())))
                .collect(Collectors.toList());
        return ResponseEntity.ok(notificationDTOS);
    }

    @PutMapping("/{notificationId}/read")
    public ResponseEntity<NotificationDTO> markNotificationAsRead(
            @PathVariable Long notificationId,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO caller = requireUser(jwt);
        Notification existing = notificationService.getNotificationById(notificationId);
        boolean isOwner = caller.getId().equals(existing.getUserId());
        if (!isOwner && existing.getSalonId() != null) {
            try {
                SalonDTO salon = salonFeignClient.getSalonByOwnerId(jwt).getBody();
                isOwner = salon != null && existing.getSalonId().equals(salon.getId());
            } catch (Exception ignored) {
            }
        }
        if (!isOwner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to update this notification");
        }
        Notification notification = notificationService.markNotificationAsRead(notificationId);
        BookingDTO bookingDTO = safeFetchBooking(notification.getBookingId());
        return ResponseEntity.ok(NotificationMapper.toDTO(notification, bookingDTO));
    }

}
