package com.angel.controller;

import com.angel.domain.UserRole;
import com.angel.exception.GlobalExceptionHandler;
import com.angel.modal.User;
import com.angel.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {

    @Mock
    private UserService userService;

    @InjectMocks
    private UserController userController;

    private MockMvc mockMvc;

    private User customer1;
    private User owner2;
    private User admin3;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(userController, "internalServiceToken", "internal-test-secret");
        ReflectionTestUtils.setField(userController, "strictConfig", false);
        mockMvc = MockMvcBuilders.standaloneSetup(userController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        customer1 = new User();
        customer1.setId(1L);
        customer1.setFullName("Alice Customer");
        customer1.setUsername("alice@example.com");
        customer1.setEmail("alice@example.com");
        customer1.setPhone("9999999991");
        customer1.setRole(UserRole.CUSTOMER);
        customer1.setPassword("pbkdf2$secret");

        owner2 = new User();
        owner2.setId(2L);
        owner2.setFullName("Bob Owner");
        owner2.setUsername("bob@example.com");
        owner2.setEmail("bob@example.com");
        owner2.setPhone("9999999992");
        owner2.setRole(UserRole.SALON_OWNER);
        owner2.setPassword("pbkdf2$secret");

        admin3 = new User();
        admin3.setId(3L);
        admin3.setFullName("Admin User");
        admin3.setUsername("admin@example.com");
        admin3.setEmail("admin@example.com");
        admin3.setRole(UserRole.ADMIN);
        admin3.setPassword("pbkdf2$secret");
    }

    @Test
    void customerCanRetrieveOwnProfileAndPasswordIsExcluded() throws Exception {
        when(userService.getUserFromJwt("Bearer cust-jwt")).thenReturn(customer1);
        when(userService.getUserById(1L)).thenReturn(customer1);

        mockMvc.perform(get("/api/user/1").header("Authorization", "Bearer cust-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.email").value("alice@example.com"))
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void customerCannotRetrieveAnotherUsersProfile() throws Exception {
        when(userService.getUserFromJwt("Bearer cust-jwt")).thenReturn(customer1);

        mockMvc.perform(get("/api/user/2").header("Authorization", "Bearer cust-jwt"))
                .andExpect(status().isForbidden());
    }

    @Test
    void salonOwnerCannotRetrieveAnotherUsersProfile() throws Exception {
        when(userService.getUserFromJwt("Bearer owner-jwt")).thenReturn(owner2);

        mockMvc.perform(get("/api/user/1").header("Authorization", "Bearer owner-jwt"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanRetrieveOtherUsersProfile() throws Exception {
        when(userService.getUserFromJwt("Bearer admin-jwt")).thenReturn(admin3);
        when(userService.getUserById(1L)).thenReturn(customer1);

        mockMvc.perform(get("/api/user/1").header("Authorization", "Bearer admin-jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fullName").value("Alice Customer"))
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void internalEndpointRejectsMissingOrInvalidInternalToken() throws Exception {
        mockMvc.perform(get("/api/user/internal/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/user/internal/1").header("X-Internal-Token", "wrong-token"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(userService);
    }

    @Test
    void internalEndpointReturnsMinimalFieldsWithValidToken() throws Exception {
        when(userService.getUserById(1L)).thenReturn(customer1);

        mockMvc.perform(get("/api/user/internal/1")
                        .header("X-Internal-Token", "internal-test-secret"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fullName").value("Alice Customer"))
                .andExpect(jsonPath("$.email").doesNotExist())
                .andExpect(jsonPath("$.phone").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist());

        mockMvc.perform(get("/api/user/internal/1")
                        .param("includeEmail", "true")
                        .header("X-Internal-Token", "internal-test-secret"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fullName").value("Alice Customer"))
                .andExpect(jsonPath("$.email").value("alice@example.com"))
                .andExpect(jsonPath("$.phone").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void strictModeRequiresInternalServiceTokenOnStartup() {
        ReflectionTestUtils.setField(userController, "strictConfig", true);
        ReflectionTestUtils.setField(userController, "internalServiceToken", "");
        assertThrows(IllegalStateException.class, () -> userController.validateInternalTokenConfig());

        ReflectionTestUtils.setField(userController, "internalServiceToken", "configured-secret");
        assertDoesNotThrow(() -> userController.validateInternalTokenConfig());
    }
}
