package com.angel.service.impl;

import com.angel.modal.Category;
import com.angel.repository.CategoryRepository;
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
class CategoryServiceImplTest {

    @Mock
    private CategoryRepository categoryRepository;

    @InjectMocks
    private CategoryServiceImpl categoryService;

    @Test
    void findByIdAndSalonIdDoesNotLeakAcrossSalons() {
        when(categoryRepository.findByIdAndSalonId(5L, 2L)).thenReturn(null);

        assertThrows(ResponseStatusException.class, () -> categoryService.findByIdAndSalonId(5L, 2L));
        verify(categoryRepository, never()).findById(5L);
    }

    @Test
    void deleteCategoryRejectsOtherSalon() {
        Category cat = new Category();
        cat.setId(5L);
        cat.setSalonId(1L);

        when(categoryRepository.findById(5L)).thenReturn(Optional.of(cat));

        assertThrows(ResponseStatusException.class, () -> categoryService.deleteCategoryById(5L, 2L));
        verify(categoryRepository, never()).deleteById(any());
    }
}
