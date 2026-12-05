package com.angel.service.impl;

import com.angel.modal.Review;
import com.angel.payload.dto.ReviewRequest;
import com.angel.payload.dto.SalonDTO;
import com.angel.payload.dto.UserDTO;
import com.angel.repository.ReviewRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReviewServiceImpTest {

    @Mock
    private ReviewRepository reviewRepository;

    @InjectMocks
    private ReviewServiceImp reviewService;

    @Test
    void preventsSalonOwnerFromReviewingOwnSalon() {
        UserDTO owner = new UserDTO();
        owner.setId(9L);
        SalonDTO salon = new SalonDTO();
        salon.setId(3L);
        salon.setOwnerId(9L);

        ReviewRequest req = new ReviewRequest();
        req.setReviewText("Great!");
        req.setRating(5.0);

        assertThrows(ResponseStatusException.class, () -> reviewService.createReview(req, owner, salon));
    }

    @Test
    void preventsNonAuthorFromDeletingReview() {
        Review review = new Review();
        review.setId(1L);
        review.setUserId(10L);

        when(reviewRepository.findById(1L)).thenReturn(Optional.of(review));

        assertThrows(ResponseStatusException.class, () -> reviewService.deleteReview(1L, 99L));
        verify(reviewRepository, never()).delete(any());
    }
}
