package com.angel.modal;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Data
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;
    private String type;
    private String description;
    private Boolean isRead = false;
    private Long userId;
    private Long bookingId;
    private Long salonId;
    @CreationTimestamp
    private LocalDateTime createdAt;
}
