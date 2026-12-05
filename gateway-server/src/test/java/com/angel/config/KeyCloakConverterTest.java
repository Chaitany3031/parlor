package com.angel.config;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class KeyCloakConverterTest {

    private final KeyCloakConverter converter = new KeyCloakConverter();

    @Test
    void extractsRealmAndClientRolesSafely() {
        Jwt jwt = new Jwt(
                "token",
                Instant.now(),
                Instant.now().plusSeconds(300),
                Map.of("alg", "RS256"),
                Map.of(
                        "realm_access", Map.of("roles", List.of("customer")),
                        "resource_access", Map.of("salon-booking-client", Map.of("roles", List.of("SALON_OWNER")))
                )
        );

        Collection<GrantedAuthority> authorities = converter.convert(jwt);
        assertTrue(authorities.stream().anyMatch(a -> a.getAuthority().equals("ROLE_CUSTOMER")));
        assertTrue(authorities.stream().anyMatch(a -> a.getAuthority().equals("ROLE_SALON_OWNER")));
    }

    @Test
    void handlesMissingOrNullClaimsWithoutThrowing() {
        Jwt jwt = new Jwt(
                "token",
                Instant.now(),
                Instant.now().plusSeconds(300),
                Map.of("alg", "RS256"),
                Map.of("sub", "123")
        );

        Collection<GrantedAuthority> authorities = converter.convert(jwt);
        assertNotNull(authorities);
        assertTrue(authorities.isEmpty());
    }
}
