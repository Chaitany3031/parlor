package com.angel.repository;

import com.angel.domain.PaymentOrderStatus;
import com.angel.modal.PaymentOrder;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PaymentOrderRepository extends JpaRepository<PaymentOrder,Long> {
    PaymentOrder findByPaymentLinkId(String paymentLinkId);
    Optional<PaymentOrder> findFirstByBookingIdAndStatusOrderByIdDesc(Long bookingId, PaymentOrderStatus status);
    boolean existsByGatewayPaymentIdAndIdNot(String gatewayPaymentId, Long id);
    List<PaymentOrder> findByStatusAndCreatedAtBefore(PaymentOrderStatus status, LocalDateTime cutoff);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PaymentOrder p WHERE p.id = :id")
    Optional<PaymentOrder> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PaymentOrder p WHERE p.paymentLinkId = :paymentLinkId")
    Optional<PaymentOrder> findByPaymentLinkIdForUpdate(@Param("paymentLinkId") String paymentLinkId);
}
