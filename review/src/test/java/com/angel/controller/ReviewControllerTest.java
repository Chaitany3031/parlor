package com.angel.controller;

import com.angel.modal.Review;
import com.angel.payload.dto.ReviewDTO;
import com.angel.payload.dto.SalonDTO;
import com.angel.payload.dto.UserDTO;
import com.angel.service.ReviewService;
import com.angel.service.client.SalonFeignClient;
import com.angel.service.client.UserFeignClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReviewControllerTest {

    @Mock private ReviewService reviewService;
    @Mock private UserFeignClient userFeignClient;
    @Mock private SalonFeignClient salonFeignClient;

    @InjectMocks
    private ReviewController reviewController;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(reviewController, "internalServiceToken", "shared-internal-secret");
    }

    @Test
    void getReviewsUsesInternalTokenAndOmitsReviewerEmail() throws Exception {
        SalonDTO salon = new SalonDTO();
        salon.setId(3L);
        salon.setName("Glow Studio");

        Review review = new Review();
        review.setId(9L);
        review.setSalonId(3L);
        review.setUserId(11L);
        review.setRating(5.0);
        review.setReviewText("Great!");

        UserDTO summary = new UserDTO();
        summary.setId(11L);
        summary.setFullName("Public Reviewer");

        when(salonFeignClient.getSalonById(3L)).thenReturn(ResponseEntity.ok(salon));
        when(reviewService.getReviewsBySalonId(3L)).thenReturn(List.of(review));
        when(userFeignClient.getUserById(11L, "shared-internal-secret")).thenReturn(ResponseEntity.ok(summary));

        ResponseEntity<List<ReviewDTO>> res = reviewController.getReviews(3L, null);

        assertEquals(200, res.getStatusCode().value());
        assertEquals(1, res.getBody().size());
        assertEquals("Public Reviewer", res.getBody().get(0).getUserDTO().getFullName());
        assertNull(res.getBody().get(0).getUserDTO().getEmail());
        verify(userFeignClient).getUserById(11L, "shared-internal-secret");
    }
}
