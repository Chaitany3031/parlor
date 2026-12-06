package com.angel.service.impl;

import com.angel.domain.UserRole;
import com.angel.exception.UserException;
import com.angel.modal.User;
import com.angel.payload.dto.SignupDTO;
import com.angel.payload.response.AuthResponse;
import com.angel.payload.response.TokenRespone;
import com.angel.repository.UserRepository;
import com.angel.service.AuthService;
import com.angel.service.KeyCloakService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

@Service
@Slf4j
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final KeyCloakService keyCloakService;

    @Override
    public AuthResponse login(String username, String password) throws Exception {
        TokenRespone tokenRespone = keyCloakService.getUserAccessToken(username, password, "password", null);
        AuthResponse authResponse = new AuthResponse();
        authResponse.setRefresh_token(tokenRespone.getRefreshToken());
        authResponse.setJwt(tokenRespone.getAccessToken());
        authResponse.setMessage("Login success");

        User user = userRepository.findByEmail(username);
        if (user == null) {
            user = userRepository.findByUsername(username);
        }
        if (user != null) {
            authResponse.setRole(user.getRole());
        }
        return authResponse;
    }

    @Override
    public AuthResponse signup(SignupDTO req) throws Exception {
        if (req.getUsername() == null || req.getUsername().isBlank()) {
            req.setUsername(req.getEmail());
        }
        if (req.getRole() == UserRole.ADMIN) {
            throw new UserException("Self-registration as ADMIN is not allowed");
        }
        if (req.getRole() == null) {
            req.setRole(UserRole.CUSTOMER);
        }
        if (userRepository.findByEmail(req.getEmail()) != null) {
            throw new UserException("Email is already registered");
        }
        if (userRepository.findByUsername(req.getUsername()) != null) {
            throw new UserException("Username is already taken");
        }

        String createdKeycloakUserId = keyCloakService.createUser(req);

        User user = new User();
        user.setUsername(req.getUsername());
        user.setPassword(hashPassword(req.getPassword()));
        user.setRole(req.getRole());
        user.setFullName(req.getFullName());
        user.setEmail(req.getEmail());
        user.setCreatedAt(LocalDateTime.now());
        try {
            userRepository.save(user);
        } catch (Exception dbEx) {
            try {
                keyCloakService.deleteUser(createdKeycloakUserId);
            } catch (Exception cleanupEx) {
                log.warn("Failed to compensate delete Keycloak user {} after database persistence failure", createdKeycloakUserId);
            }
            throw dbEx;
        }

        TokenRespone tokenRespone = keyCloakService.getUserAccessToken(req.getUsername(), req.getPassword(), "password", null);
        AuthResponse authResponse = new AuthResponse();
        authResponse.setRefresh_token(tokenRespone.getRefreshToken());
        authResponse.setJwt(tokenRespone.getAccessToken());
        authResponse.setRole(user.getRole());
        authResponse.setMessage("Register success");
        return authResponse;
    }

    @Override
    public AuthResponse getAccessTokenFromRefreshToken(String refreshToken) throws Exception {
        TokenRespone tokenRespone = keyCloakService.getUserAccessToken(null, null, "refresh_token", refreshToken);
        AuthResponse authResponse = new AuthResponse();
        authResponse.setRefresh_token(tokenRespone.getRefreshToken());
        authResponse.setJwt(tokenRespone.getAccessToken());
        authResponse.setMessage("Token refresh success");
        return authResponse;
    }

    private String hashPassword(String rawPassword) throws Exception {
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        PBEKeySpec spec = new PBEKeySpec(rawPassword.toCharArray(), salt, 65536, 256);
        byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        return "pbkdf2$" + Base64.getEncoder().encodeToString(salt) + "$" + Base64.getEncoder().encodeToString(hash);
    }
}
