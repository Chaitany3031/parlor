package com.angel.messaging;

import com.angel.modal.Notification;
import com.angel.payload.dto.NotificationDTO;
import com.angel.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.context.annotation.Configuration;

@Configuration
@RequiredArgsConstructor
public class NotificationEventConsumer {
    private final NotificationService notificationService;

    @RabbitListener(queues = "notification-queue")
    public void sentNotificationEventConsumer(NotificationDTO dto) throws Exception {
        Notification notification = new Notification();
        notification.setBookingId(dto.getBookingId());
        notification.setUserId(dto.getUserId());
        notification.setSalonId(dto.getSalonId());
        notification.setDescription(dto.getDescription());
        notification.setType(dto.getType());
        notification.setIsRead(Boolean.TRUE.equals(dto.getIsRead()));
        notificationService.createNotification(notification);
    }
}
