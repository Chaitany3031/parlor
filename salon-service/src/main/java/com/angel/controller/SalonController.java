package com.angel.controller;

import com.angel.mapper.SalonMapper;
import com.angel.modal.Salon;
import com.angel.payload.dto.SalonDTO;
import com.angel.payload.dto.UserDTO;
import com.angel.service.SalonService;
import com.angel.service.client.UserFeignClient;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/salons")
@RequiredArgsConstructor
@Slf4j
public class SalonController {
    private final SalonService salonService;
    private final UserFeignClient userFeignClient;

    private UserDTO requireAuthenticatedUser(String jwt) {
        if (jwt == null || jwt.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authorization header is required");
        }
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

    @PostMapping
    public ResponseEntity<SalonDTO> createSalon(
            @Valid @RequestBody SalonDTO salonDTO,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO userDTO = requireAuthenticatedUser(jwt);
        if (salonDTO.getEmail() == null || salonDTO.getEmail().isBlank()) {
            salonDTO.setEmail(userDTO.getEmail());
        }
        Salon salon = salonService.createSalon(salonDTO, userDTO);
        return ResponseEntity.ok(SalonMapper.mapToDTO(salon));
    }

    @PutMapping("/{salonId}")
    public ResponseEntity<SalonDTO> updateSalon(
            @PathVariable Long salonId,
            @Valid @RequestBody SalonDTO salonDTO,
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO userDTO = requireAuthenticatedUser(jwt);
        log.debug("Updating salon {} for owner {}", salonId, userDTO.getId());
        Salon salon = salonService.updateSalon(salonDTO, userDTO, salonId);
        return ResponseEntity.ok(SalonMapper.mapToDTO(salon));
    }

    @GetMapping()
    public ResponseEntity<List<SalonDTO>> getSalons() throws Exception {
        List<Salon> salons = salonService.getAllSalons();
        List<SalonDTO> salonDTOs = salons.stream().map(SalonMapper::mapToDTO).toList();
        return ResponseEntity.ok(salonDTOs);
    }

    @GetMapping("/{salonId}")
    public ResponseEntity<SalonDTO> getSalonById(
            @PathVariable Long salonId
    ) throws Exception {
        Salon salon = salonService.getSalonById(salonId);
        return ResponseEntity.ok(SalonMapper.mapToDTO(salon));
    }

    @GetMapping("/search")
    public ResponseEntity<List<SalonDTO>> searchSalons(
            @RequestParam("city") String city
    ) throws Exception {
        List<Salon> salons = salonService.searchSalonByCity(city);
        List<SalonDTO> salonDTOs = salons.stream().map(SalonMapper::mapToDTO).toList();
        return ResponseEntity.ok(salonDTOs);
    }

    @GetMapping("/owner")
    public ResponseEntity<SalonDTO> getSalonByOwnerId(
            @RequestHeader("Authorization") String jwt
    ) throws Exception {
        UserDTO userDTO = requireAuthenticatedUser(jwt);
        Salon salon = salonService.getSalonByOwnerId(userDTO.getId());
        if (salon == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Salon not found for current owner");
        }
        return ResponseEntity.ok(SalonMapper.mapToDTO(salon));
    }

}
