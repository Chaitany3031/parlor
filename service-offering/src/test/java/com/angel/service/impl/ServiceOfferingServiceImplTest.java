package com.angel.service.impl;

import com.angel.dto.CategoryDTO;
import com.angel.dto.SalonDTO;
import com.angel.dto.ServiceDTO;
import com.angel.modal.ServiceOffering;
import com.angel.repository.ServiceOfferingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServiceOfferingServiceImplTest {

    @Mock
    private ServiceOfferingRepository repository;

    @InjectMocks
    private ServiceOfferingServiceImpl service;

    @Test
    void filterByCategoryWorksBeyondLongCacheLimit() {
        ServiceOffering s1 = new ServiceOffering();
        s1.setId(1L);
        s1.setSalonId(10L);
        s1.setCategoryId(500L);

        ServiceOffering s2 = new ServiceOffering();
        s2.setId(2L);
        s2.setSalonId(10L);
        s2.setCategoryId(501L);

        when(repository.findBySalonId(10L)).thenReturn(Set.of(s1, s2));

        Set<ServiceOffering> result = service.getAllServiceBySalonId(10L, 500L);
        assertEquals(1, result.size());
        assertEquals(1L, result.iterator().next().getId());
    }

    @Test
    void createServiceRejectsInvalidDurationOrPrice() {
        SalonDTO salon = new SalonDTO();
        salon.setId(1L);
        CategoryDTO cat = new CategoryDTO();
        cat.setId(2L);
        ServiceDTO dto = new ServiceDTO();
        dto.setPrice(-10);
        dto.setDuration(0);

        assertThrows(ResponseStatusException.class, () -> service.createService(salon, dto, cat));
    }
}
