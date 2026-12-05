package com.angel.controller;

import com.angel.domain.UserRole;
import com.angel.exception.UserException;
import com.angel.modal.User;
import com.angel.payload.dto.InternalUserDTO;
import com.angel.service.UserService;
import jakarta.annotation.PostConstruct;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @Value("${internal.service.token:}")
    private String internalServiceToken;

    @Value("${app.security.strict-config:false}")
    private boolean strictConfig;

    @PostConstruct
    public void validateInternalTokenConfig() {
        if (strictConfig && (internalServiceToken == null || internalServiceToken.isBlank())) {
            throw new IllegalStateException("INTERNAL_SERVICE_TOKEN must be configured when strict security config is enabled");
        }
    }

    @PostMapping("/api/users")
    public ResponseEntity<User> createUser(
            @RequestBody @Valid User user,
            @RequestHeader("Authorization") String jwt) throws Exception {
        User caller = userService.getUserFromJwt(jwt);
        if (caller.getRole() != UserRole.ADMIN) {
            throw new UserException("Only ADMIN can create users directly");
        }
        User createdUser = userService.createUser(user);
        return new ResponseEntity<>(createdUser, HttpStatus.CREATED);
    }

    @GetMapping("/api/users/profile")
    public ResponseEntity<User> getUserProfile(@RequestHeader("Authorization") String jwt) throws Exception {
        User user = userService.getUserFromJwt(jwt);
        return new ResponseEntity<>(user, HttpStatus.OK);
    }

    @GetMapping("/api/users")
    public ResponseEntity<List<User>> getUsers(@RequestHeader("Authorization") String jwt) throws Exception {
        User caller = userService.getUserFromJwt(jwt);
        if (caller.getRole() != UserRole.ADMIN) {
            throw new UserException("Only ADMIN can list all users");
        }
        List<User> users = userService.getAllUsers();
        return new ResponseEntity<>(users, HttpStatus.OK);
    }

    @GetMapping("/api/user/{userId}")
    public ResponseEntity<User> getUserById(
            @PathVariable("userId") Long id,
            @RequestHeader("Authorization") String jwt) throws Exception {
        User caller = userService.getUserFromJwt(jwt);
        if (!caller.getId().equals(id) && caller.getRole() != UserRole.ADMIN) {
            throw new UserException("You do not have permission to view this user profile");
        }
        User user = userService.getUserById(id);
        return new ResponseEntity<>(user, HttpStatus.OK);
    }

    @GetMapping("/api/user/internal/{userId}")
    public ResponseEntity<InternalUserDTO> getInternalUserById(
            @PathVariable("userId") Long id,
            @RequestParam(name = "includeEmail", defaultValue = "false") boolean includeEmail,
            @RequestHeader(value = "X-Internal-Token", required = false) String internalToken) throws Exception {
        if (internalServiceToken == null || internalServiceToken.isBlank()
                || internalToken == null || internalToken.isBlank()
                || !MessageDigest.isEqual(
                        internalServiceToken.getBytes(StandardCharsets.UTF_8),
                        internalToken.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid internal service token");
        }
        User user = userService.getUserById(id);
        return ResponseEntity.ok(new InternalUserDTO(
                user.getId(),
                user.getFullName(),
                includeEmail ? user.getEmail() : null
        ));
    }

    @PutMapping("/api/user/{id}")
    public ResponseEntity<User> updateUser(
            @RequestBody User user,
            @PathVariable Long id,
            @RequestHeader("Authorization") String jwt) throws Exception {
        User caller = userService.getUserFromJwt(jwt);
        if (!caller.getId().equals(id) && caller.getRole() != UserRole.ADMIN) {
            throw new UserException("You do not have permission to update this user");
        }
        if (caller.getRole() != UserRole.ADMIN) {
            user.setRole(null); // Prevent privilege escalation
        }
        User updatedUser = userService.updateUser(user, id);
        return new ResponseEntity<>(updatedUser, HttpStatus.OK);
    }

    @DeleteMapping("/api/user/{id}")
    public ResponseEntity<String> deleteUser(
            @PathVariable Long id,
            @RequestHeader("Authorization") String jwt) throws Exception {
        User caller = userService.getUserFromJwt(jwt);
        if (caller.getRole() != UserRole.ADMIN) {
            throw new UserException("Only ADMIN can delete users");
        }
        userService.deleteUser(id);
        return new ResponseEntity<>("User deleted", HttpStatus.ACCEPTED);
    }
}
