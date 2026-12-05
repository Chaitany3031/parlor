package com.angel.controller;

import com.angel.domain.PaymentMethod;
import com.angel.dto.UserDTO;
import com.angel.modal.PaymentOrder;
import com.angel.payload.dto.BookingDTO;
import com.angel.payload.response.PaymentLinkResponse;
import com.angel.service.PaymentService;
import com.angel.service.client.BookingFeignClient;
import com.angel.service.client.UserFeignClient;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {
    private final PaymentService paymentService;
    private final UserFeignClient userFeignClient;
    private final BookingFeignClient bookingFeignClient;

    private UserDTO requireUser(String jwt) {
        try {
            UserDTO userDTO = userFeignClient.getUserProfile(jwt).getBody();
            if (userDTO == null || userDTO.getId() == null) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated user not found");
            }
            return userDTO;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired token");
        }
    }

    @PostMapping("/create")
    public ResponseEntity<PaymentLinkResponse> createPaymentLink(
            @RequestBody BookingDTO bookingDTO,
            @RequestParam PaymentMethod paymentMethod,
            @RequestHeader("Authorization") String jwt
            ) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        if (bookingDTO == null || bookingDTO.getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking ID is required");
        }

        BookingDTO authoritativeBooking = bookingFeignClient.getBookingByIdInternal(bookingDTO.getId()).getBody();
        if (authoritativeBooking == null || authoritativeBooking.getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        if (!userDTO.getId().equals(authoritativeBooking.getCustomerId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this booking");
        }
        if ("CONFIRMED".equalsIgnoreCase(authoritativeBooking.getStatus())
                || "CANCELLED".equalsIgnoreCase(authoritativeBooking.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking cannot be paid in status: " + authoritativeBooking.getStatus());
        }

        PaymentLinkResponse res = paymentService.createOrder(userDTO, authoritativeBooking, paymentMethod);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/{paymentOrderId}")
    public ResponseEntity<PaymentOrder> getPaymentOrderById(
            @PathVariable Long paymentOrderId,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        PaymentOrder res = paymentService.getPaymentOrderById(paymentOrderId);
        if (!userDTO.getId().equals(res.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to view this payment");
        }
        return ResponseEntity.ok(res);
    }

    @PatchMapping("/proceed")
    public ResponseEntity<Boolean> proceedPayment(
            @RequestParam(required = false) String paymentId,
            @RequestParam(required = false) String paymentLinkId,
            @RequestParam(required = false) Long paymentOrderId,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        PaymentOrder paymentOrder = null;
        if (paymentLinkId != null && !paymentLinkId.isBlank()) {
            paymentOrder = paymentService.getPaymentOrderByPayemntId(paymentLinkId);
        }
        if (paymentOrder == null && paymentOrderId != null) {
            paymentOrder = paymentService.getPaymentOrderById(paymentOrderId);
        }
        if (paymentOrder == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found");
        }
        if (!userDTO.getId().equals(paymentOrder.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this payment order");
        }
        Boolean res = paymentService.proceedPayment(paymentOrder, paymentId, paymentLinkId);
        return ResponseEntity.ok(res);
    }

}
