package com.angel.controller;

import com.angel.mapper.ReviewMapper;
import com.angel.modal.Review;
import com.angel.payload.dto.*;
import com.angel.service.ReviewService;
import com.angel.service.client.SalonFeignClient;
import com.angel.service.client.UserFeignClient;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
@Slf4j
public class ReviewController {
    private final ReviewService reviewService;
    private final UserFeignClient userFeignClient;
    private final SalonFeignClient salonFeignClient;

    @Value("${internal.service.token:}")
    private String internalServiceToken;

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

    @PostMapping("/salon/{salonId}")
    public ResponseEntity<Review> createReview(
            @PathVariable Long salonId,
            @Valid @RequestBody ReviewRequest req,
            @RequestHeader("Authorization") String jwt) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        SalonDTO salonDTO = salonFeignClient.getSalonById(salonId).getBody();
        if (salonDTO == null || salonDTO.getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Salon not found");
        }
        Review review = reviewService.createReview(req, userDTO, salonDTO);
        return ResponseEntity.ok(review);
    }

    @GetMapping("/salon/{salonId}")
    public ResponseEntity<List<ReviewDTO>> getReviews(
            @PathVariable Long salonId,
            @RequestHeader(value = "Authorization", required = false) String jwt) throws Exception {
        SalonDTO salonDTO = salonFeignClient.getSalonById(salonId).getBody();
        if (salonDTO == null || salonDTO.getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Salon not found");
        }
        List<Review> reviews = reviewService.getReviewsBySalonId(salonDTO.getId());
        List<ReviewDTO> reviewDTOS = reviews.stream().map(review -> {
            UserDTO userDTO = null;
            try {
                userDTO = userFeignClient.getUserById(review.getUserId(), internalServiceToken).getBody();
            } catch (Exception e) {
                log.warn("Could not fetch reviewer {} for review {}: {}", review.getUserId(), review.getId(), e.getMessage());
            }
            return ReviewMapper.toDTO(review, userDTO, salonDTO);
        }).toList();
        return ResponseEntity.ok(reviewDTOS);
    }

    @PutMapping("/{reviewId}")
    public ResponseEntity<Review> updateReview(
            @PathVariable Long reviewId,
            @Valid @RequestBody ReviewRequest req,
            @RequestHeader("Authorization") String jwt) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        Review review = reviewService.updateReview(req, reviewId, userDTO.getId());
        return ResponseEntity.ok(review);
    }

    @DeleteMapping("/{reviewId}")
    public ResponseEntity<ApiResponse> deleteReview(
            @PathVariable Long reviewId,
            @RequestHeader("Authorization") String jwt) throws Exception {
        UserDTO userDTO = requireUser(jwt);
        reviewService.deleteReview(reviewId, userDTO.getId());
        ApiResponse apiResponse = new ApiResponse();
        apiResponse.setMessage("Review deleted");
        return ResponseEntity.ok(apiResponse);
    }
}
