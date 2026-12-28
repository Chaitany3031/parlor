package com.angel.controller;

import com.angel.dto.CategoryDTO;
import com.angel.dto.SalonDTO;
import com.angel.dto.ServiceDTO;
import com.angel.modal.ServiceOffering;
import com.angel.service.ServiceOfferingService;
import com.angel.service.client.CategoryFeignClient;
import com.angel.service.client.SalonFeignClient;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/service-offering/salon-owner")
public class SalonServiceOfferingController {
    private final ServiceOfferingService serviceOfferingService;
    private final SalonFeignClient salonFeignClient;
    private final CategoryFeignClient categoryFeignClient;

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

    @PostMapping
    public ResponseEntity<ServiceOffering> createService(
            @Valid @RequestBody ServiceDTO serviceDTO,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        Long categoryId = serviceDTO.getCategoryId();
        CategoryDTO categoryDTO;
        try {
            categoryDTO = categoryFeignClient.getCategoriesByIdAndSalon(categoryId, salonDTO.getId()).getBody();
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category does not belong to your salon");
        }
        if (categoryDTO == null || categoryDTO.getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category not found for your salon");
        }

        ServiceOffering serviceOfferings = serviceOfferingService.createService(salonDTO, serviceDTO, categoryDTO);
        return ResponseEntity.ok(serviceOfferings);
    }

    @RequestMapping(value = "/{id}", method = {RequestMethod.POST, RequestMethod.PUT})
    public ResponseEntity<ServiceOffering> updateService(
            @PathVariable("id") Long id,
            @RequestBody ServiceOffering serviceOffering,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        SalonDTO salonDTO = requireOwnerSalon(jwt);
        ServiceOffering existing = serviceOfferingService.getServiceById(id);
        if (!existing.getSalonId().equals(salonDTO.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this service");
        }
        ServiceOffering serviceOfferings = serviceOfferingService.updateService(id, serviceOffering);
        return ResponseEntity.ok(serviceOfferings);
    }

}
