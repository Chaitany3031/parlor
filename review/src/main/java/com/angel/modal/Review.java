package com.angel.modal;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Data
@Entity
public class Review {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;
    @Column(nullable = false, length = 1000)
    private String reviewText;
    @Column(nullable = false)
    private Double rating;
    @Column(nullable = false)
    private Long salonId;
    @Column(nullable = false)
    private Long userId;
    @CreationTimestamp
    private LocalDateTime createdAt;
}
