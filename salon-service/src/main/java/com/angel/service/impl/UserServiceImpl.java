package com.angel.service.impl;

import com.angel.payload.dto.UserDTO;
import com.angel.service.UserService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${user-service.url:http://localhost:5001}")
    private String userServiceUrl;

    @Override
    public UserDTO getUserProfile(String jwt) {
        if (jwt == null || jwt.isBlank()) {
            return null;
        }

        String authHeader = jwt.trim().startsWith("Bearer ") ? jwt.trim() : "Bearer " + jwt.trim();

        // 1. First attempt: call user-service /api/users/profile
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", authHeader);
            HttpEntity<Void> entity = new HttpEntity<>(headers);

            ResponseEntity<UserDTO> response = restTemplate.exchange(
                    userServiceUrl + "/api/users/profile",
                    HttpMethod.GET,
                    entity,
                    UserDTO.class
            );

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                return response.getBody();
            }
        } catch (Exception e) {
            return null;
        }

        return null;
    }
}
