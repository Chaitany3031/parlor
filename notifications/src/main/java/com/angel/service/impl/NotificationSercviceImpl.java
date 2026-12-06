package com.angel.service.impl;

import com.angel.mapper.NotificationMapper;
import com.angel.modal.Notification;
import com.angel.payload.dto.BookingDTO;
import com.angel.payload.dto.NotificationDTO;
import com.angel.repository.NotificationRepository;
import com.angel.service.NotificationService;
import com.angel.service.client.BookingFeignClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationSercviceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;
    private final BookingFeignClient bookingFeignClient;

    @Value("${internal.service.token:}")
    private String internalServiceToken;

    @Override
    public NotificationDTO createNotification(Notification notification) throws Exception {
        Notification savedNotification = notificationRepository.save(notification);
        BookingDTO bookingDTO = null;
        if (savedNotification.getBookingId() != null) {
            try {
                bookingDTO = bookingFeignClient.getBookingsById(savedNotification.getBookingId(), internalServiceToken).getBody();
            } catch (Exception e) {
                log.warn("Could not enrich notification {} with booking {}: {}", savedNotification.getId(), savedNotification.getBookingId(), e.getMessage());
            }
        }
        return NotificationMapper.toDTO(savedNotification, bookingDTO);
    }

    @Override
    public List<Notification> getAllNotificationByUserId(Long userId) {
        return notificationRepository.findByUserId(userId);
    }

    @Override
    public List<Notification> getAllNotificationBySalonId(Long salonId) {
        return notificationRepository.findBySalonId(salonId);
    }

    @Override
    public Notification getNotificationById(Long notificationId) throws Exception {
        return notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
    }

    @Override
    public Notification markNotificationAsRead(Long notificationId) throws Exception {
        return notificationRepository.findById(notificationId).map(
                notification -> {
                    notification.setIsRead(true);
                    return notificationRepository.save(notification);
                }
        ).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
    }
}
