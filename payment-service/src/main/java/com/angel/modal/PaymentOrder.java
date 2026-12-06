package com.angel.modal;

import com.angel.domain.PaymentMethod;
import com.angel.domain.PaymentOrderStatus;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "payment_order", indexes = {
        @Index(name = "idx_payment_order_booking_status", columnList = "booking_id, status"),
        @Index(name = "idx_payment_order_status_created_at", columnList = "status, created_at")
})
@Data
public class PaymentOrder {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;
    @Version
    private Long version;
    @Column(nullable = false)
    private Long amount;
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 32)
    private PaymentOrderStatus status=PaymentOrderStatus.PENDING;
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 32)
    private PaymentMethod paymentMethod;
    @Column(unique = true)
    private String paymentLinkId;
    @Column(length = 1024)
    private String paymentLinkUrl;
    @Column(unique = true)
    private String gatewayPaymentId;
    @Column(length = 10)
    private String currency = "INR";
    private LocalDateTime createdAt;
    @Column(nullable = false)
    private Long userId;
    @Column(nullable = false)
    private Long bookingId;
    @Column(nullable=false)
    private Long salonId;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (currency == null || currency.isBlank()) {
            currency = "INR";
        }
    }
}
