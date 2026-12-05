package com.angel.service;

import com.angel.domain.UserRole;
import com.angel.payload.dto.KeycloakRole;
import com.angel.payload.dto.SignupDTO;
import com.angel.payload.response.TokenRespone;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class KeyCloakServiceTest {

    @Mock
    private RestTemplate restTemplate;

    private KeyCloakService keyCloakService;

    @BeforeEach
    void setUp() {
        keyCloakService = new KeyCloakService(restTemplate);
        ReflectionTestUtils.setField(keyCloakService, "keycloakBaseUrl", "http://localhost:8080");
        ReflectionTestUtils.setField(keyCloakService, "keycloakRealm", "master");
        ReflectionTestUtils.setField(keyCloakService, "clientId", "salon-booking-client");
        ReflectionTestUtils.setField(keyCloakService, "clientSecret", "secret-val");
        ReflectionTestUtils.setField(keyCloakService, "clientUuid", "client-uuid-123");
        ReflectionTestUtils.setField(keyCloakService, "adminClientId", "admin-cli");
        ReflectionTestUtils.setField(keyCloakService, "adminUsername", "admin");
        ReflectionTestUtils.setField(keyCloakService, "adminPassword", "strong-admin-pass");
        ReflectionTestUtils.setField(keyCloakService, "strictConfig", true);
    }

    @Test
    void validateConfigurationFailsInStrictModeWhenCredentialsOrClientMissing() {
        assertDoesNotThrow(() -> keyCloakService.validateConfiguration());

        ReflectionTestUtils.setField(keyCloakService, "adminPassword", "");
        ReflectionTestUtils.setField(keyCloakService, "servicePassword", "");
        IllegalStateException credEx = assertThrows(IllegalStateException.class,
                () -> keyCloakService.validateConfiguration());
        assertFalse(credEx.getMessage().contains("strong-admin-pass"));

        ReflectionTestUtils.setField(keyCloakService, "adminPassword", "strong-admin-pass");
        ReflectionTestUtils.setField(keyCloakService, "clientSecret", "");
        assertThrows(IllegalStateException.class, () -> keyCloakService.validateConfiguration());
    }

    @Test
    void createUserCompensatesByDeletingCreatedAccountWhenRoleAssignmentFails() throws Exception {
        SignupDTO dto = new SignupDTO();
        dto.setFullName("Fail Role");
        dto.setEmail("failrole@example.com");
        dto.setUsername("failrole@example.com");
        dto.setPassword("test-input-" + UUID.randomUUID());
        dto.setRole(UserRole.CUSTOMER);

        TokenRespone adminToken = new TokenRespone();
        adminToken.setAccessToken("admin-token");
        when(restTemplate.exchange(
                eq("http://localhost:8080/realms/master/protocol/openid-connect/token"),
                eq(HttpMethod.POST),
                any(HttpEntity.class),
                eq(TokenRespone.class)))
                .thenReturn(ResponseEntity.ok(adminToken));

        HttpHeaders createdHeaders = new HttpHeaders();
        createdHeaders.setLocation(URI.create("http://localhost:8080/admin/realms/master/users/kc-uuid-99"));
        when(restTemplate.exchange(
                eq("http://localhost:8080/admin/realms/master/users"),
                eq(HttpMethod.POST),
                any(HttpEntity.class),
                eq(String.class)))
                .thenReturn(new ResponseEntity<>("", createdHeaders, HttpStatus.CREATED));

        when(restTemplate.exchange(
                eq("http://localhost:8080/admin/realms/master/clients/client-uuid-123/roles/CUSTOMER"),
                eq(HttpMethod.GET),
                any(HttpEntity.class),
                eq(KeycloakRole.class)))
                .thenThrow(new RuntimeException("Keycloak role lookup failed"));

        RuntimeException thrown = assertThrows(RuntimeException.class, () -> keyCloakService.createUser(dto));
        assertTrue(thrown.getMessage().contains("Keycloak role lookup failed"));

        verify(restTemplate).exchange(
                eq("http://localhost:8080/admin/realms/master/users/kc-uuid-99"),
                eq(HttpMethod.DELETE),
                any(HttpEntity.class),
                eq(Void.class));
    }

    @Test
    void createUserDoesNotDeleteWhenInitialKeycloakCreationFails() {
        SignupDTO dto = new SignupDTO();
        dto.setFullName("Existing");
        dto.setEmail("existing@example.com");
        dto.setUsername("existing@example.com");
        dto.setPassword("test-input-" + UUID.randomUUID());
        dto.setRole(UserRole.CUSTOMER);

        TokenRespone adminToken = new TokenRespone();
        adminToken.setAccessToken("admin-token");
        when(restTemplate.exchange(
                eq("http://localhost:8080/realms/master/protocol/openid-connect/token"),
                eq(HttpMethod.POST),
                any(HttpEntity.class),
                eq(TokenRespone.class)))
                .thenReturn(ResponseEntity.ok(adminToken));

        when(restTemplate.exchange(
                eq("http://localhost:8080/admin/realms/master/users"),
                eq(HttpMethod.POST),
                any(HttpEntity.class),
                eq(String.class)))
                .thenReturn(new ResponseEntity<>("Conflict", HttpStatus.CONFLICT));

        assertThrows(Exception.class, () -> keyCloakService.createUser(dto));
        verify(restTemplate, never()).exchange(
                contains("/admin/realms/master/users/"),
                eq(HttpMethod.DELETE),
                any(HttpEntity.class),
                eq(Void.class));
    }
}
