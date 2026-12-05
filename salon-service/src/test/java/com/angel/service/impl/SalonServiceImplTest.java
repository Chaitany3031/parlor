package com.angel.service.impl;

import com.angel.modal.Salon;
import com.angel.payload.dto.SalonDTO;
import com.angel.payload.dto.UserDTO;
import com.angel.repository.SalonRepository;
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
class SalonServiceImplTest {

    @Mock
    private SalonRepository salonRepository;

    @InjectMocks
    private SalonServiceImpl salonService;

    @Test
    void updateSalonRejectsDifferentOwner() {
        Salon existing = new Salon();
        existing.setId(10L);
        existing.setOwnerId(1L);

        UserDTO attacker = new UserDTO();
        attacker.setId(2L);

        when(salonRepository.findById(10L)).thenReturn(Optional.of(existing));

        assertThrows(ResponseStatusException.class,
                () -> salonService.updateSalon(new SalonDTO(), attacker, 10L));
        verify(salonRepository, never()).save(any());
    }
}
