package com.angel.modal;

import com.angel.domain.BookingStatus;
import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.Set;

@Entity
@Data
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;
    private Long salonId;
    private Long customerId;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    @ElementCollection
    private Set<Long> serviceIds;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private BookingStatus status=BookingStatus.PENDING;
    private int totalPrice;
}
