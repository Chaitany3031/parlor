package com.angel.service.impl;

import com.angel.domain.UserRole;
import com.angel.exception.UserException;
import com.angel.modal.User;
import com.angel.payload.dto.SignupDTO;
import com.angel.payload.response.AuthResponse;
import com.angel.payload.response.TokenRespone;
import com.angel.repository.UserRepository;
import com.angel.service.KeyCloakService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceImplTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private KeyCloakService keyCloakService;

    @InjectMocks
    private AuthServiceImpl authService;

    @Test
    void rejectsAdminSelfRegistration() {
        SignupDTO req = new SignupDTO();
        req.setEmail("attacker@example.com");
        req.setFullName("Attacker");
        req.setPassword("secret123");
        req.setRole(UserRole.ADMIN);

        assertThrows(UserException.class, () -> authService.signup(req));
        verifyNoInteractions(keyCloakService);
    }

    @Test
    void signupHashesPasswordAndDefaultsNullRoleToCustomer() throws Exception {
        SignupDTO req = new SignupDTO();
        req.setEmail("alice@example.com");
        req.setFullName("Alice");
        req.setPassword("PlainPass123");
        req.setRole(null);

        TokenRespone tokenRespone = new TokenRespone();
        tokenRespone.setAccessToken("jwt-token");
        tokenRespone.setRefreshToken("refresh-token");

        when(userRepository.findByEmail("alice@example.com")).thenReturn(null);
        when(userRepository.findByUsername("alice@example.com")).thenReturn(null);
        when(keyCloakService.getUserAccessToken(eq("alice@example.com"), eq("PlainPass123"), eq("password"), isNull()))
                .thenReturn(tokenRespone);

        AuthResponse res = authService.signup(req);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User saved = userCaptor.getValue();

        assertEquals(UserRole.CUSTOMER, saved.getRole());
        assertNotEquals("PlainPass123", saved.getPassword());
        assertTrue(saved.getPassword().startsWith("pbkdf2$"));
        assertEquals("jwt-token", res.getJwt());
    }

    @Test
    void signupCompensatesByDeletingCreatedKeycloakUserWhenDatabaseSaveFails() throws Exception {
        SignupDTO req = new SignupDTO();
        req.setEmail("dbfail@example.com");
        req.setFullName("DB Fail");
        req.setPassword("PlainPass123");
        req.setRole(UserRole.CUSTOMER);

        when(userRepository.findByEmail("dbfail@example.com")).thenReturn(null);
        when(userRepository.findByUsername("dbfail@example.com")).thenReturn(null);
        when(keyCloakService.createUser(req)).thenReturn("kc-user-42");
        when(userRepository.save(any(User.class))).thenThrow(new RuntimeException("MySQL write timeout"));

        RuntimeException ex = assertThrows(RuntimeException.class, () -> authService.signup(req));
        assertEquals("MySQL write timeout", ex.getMessage());
        verify(keyCloakService).deleteUser("kc-user-42");
    }

    @Test
    void signupRejectsDuplicateEmailWithoutTouchingKeycloak() {
        SignupDTO req = new SignupDTO();
        req.setEmail("dup@example.com");
        req.setFullName("Duplicate");
        req.setPassword("PlainPass123");
        req.setRole(UserRole.CUSTOMER);

        when(userRepository.findByEmail("dup@example.com")).thenReturn(new User());

        assertThrows(UserException.class, () -> authService.signup(req));
        verifyNoInteractions(keyCloakService);
    }
}
