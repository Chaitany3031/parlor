package com.angel.controller;

import com.angel.dto.SalonDTO;
import com.angel.modal.Category;
import com.angel.service.CategoryService;
import com.angel.service.client.SalonFeignClient;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RequiredArgsConstructor
@RestController
@RequestMapping("/api/categories/salon-owner")
public class SalonCategoryController {
    private final CategoryService categoryService;
    private final SalonFeignClient salonFeignClient;

    private SalonDTO requireOwnerSalon(String jwt) {
        if (jwt == null || jwt.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authorization header is required");
        }
        try {
            SalonDTO salonDTO = salonFeignClient.getSalonByOwnerId(jwt).getBody();
            if (salonDTO == null || salonDTO.getId() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Salon not found for current owner");
            }
            return salonDTO;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Could not verify salon ownership");
        }
    }

    @PostMapping()
    public ResponseEntity<Category> createCategory(
            @Valid @RequestBody Category category,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        Category savedCategory = categoryService.saveCategory(category, salonDTO);
        return ResponseEntity.ok(savedCategory);
    }

    @GetMapping("/salon/{salonId}/category/{id}")
    public ResponseEntity<Category> getCategoriesByIdAndSalon(
            @PathVariable("id") Long id,
            @PathVariable("salonId") Long salonId
    ) throws Exception {
        Category category = categoryService.findByIdAndSalonId(id, salonId);
        return ResponseEntity.ok(category);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteCategory(
            @PathVariable Long id,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        categoryService.deleteCategoryById(id, salonDTO.getId());
        return ResponseEntity.ok("Category deleted");
    }

}

