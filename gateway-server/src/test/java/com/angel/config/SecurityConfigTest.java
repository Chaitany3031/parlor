package com.angel.config;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.WebFilterChainProxy;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.reactive.server.WebTestClient;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.server.WebHandler;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SecurityConfigTest {

    @Test
    void strictProdCorsRejectsBlankOrWildcardOrigins() {
        SecurityConfig blankConfig = new SecurityConfig();
        ReflectionTestUtils.setField(blankConfig, "allowedOriginPatterns", "");
        ReflectionTestUtils.setField(blankConfig, "strictConfig", true);
        assertThrows(IllegalStateException.class, blankConfig::validateCorsConfiguration);

        SecurityConfig wildcardConfig = new SecurityConfig();
        ReflectionTestUtils.setField(wildcardConfig, "allowedOriginPatterns", "*");
        ReflectionTestUtils.setField(wildcardConfig, "strictConfig", true);
        assertThrows(IllegalStateException.class, wildcardConfig::validateCorsConfiguration);

        SecurityConfig subWildcardConfig = new SecurityConfig();
        ReflectionTestUtils.setField(subWildcardConfig, "allowedOriginPatterns", "https://*.vercel.app");
        ReflectionTestUtils.setField(subWildcardConfig, "strictConfig", true);
        assertThrows(IllegalStateException.class, subWildcardConfig::validateCorsConfiguration);
    }

    @Test
    void strictProdCorsAcceptsExplicitTrustedOrigins() {
        SecurityConfig validConfig = new SecurityConfig();
        ReflectionTestUtils.setField(validConfig, "allowedOriginPatterns", "https://parlor.vercel.app, https://studio.example.com");
        ReflectionTestUtils.setField(validConfig, "strictConfig", true);

        assertDoesNotThrow(validConfig::validateCorsConfiguration);
        CorsConfigurationSource source = validConfig.corsConfigurationSource();
        CorsConfiguration cors = source.getCorsConfiguration(
                org.springframework.mock.web.server.MockServerWebExchange.from(
                        org.springframework.mock.http.server.reactive.MockServerHttpRequest.get("/api/salons").build()
                )
        );
        assertNotNull(cors);
        assertEquals(List.of("https://parlor.vercel.app", "https://studio.example.com"), cors.getAllowedOriginPatterns());
    }

    @Test
    void gatewaySecurityEnforcesInternalDenialAndRoleRestrictions() {
        SecurityConfig config = new SecurityConfig();
        ReflectionTestUtils.setField(config, "allowedOriginPatterns", "https://parlor.vercel.app");
        ReflectionTestUtils.setField(config, "strictConfig", true);

        ServerHttpSecurity http = ServerHttpSecurity.http();
        http.oauth2ResourceServer(spec -> spec.jwt(jwtSpec -> jwtSpec.jwtDecoder(token -> {
            String role = switch (token) {
                case "admin-tok" -> "ADMIN";
                case "owner-tok" -> "SALON_OWNER";
                default -> "CUSTOMER";
            };
            Jwt jwt = Jwt.withTokenValue(token)
                    .header("alg", "none")
                    .subject("user-1")
                    .issuedAt(Instant.now())
                    .expiresAt(Instant.now().plusSeconds(300))
                    .claim("resource_access", Map.of("salon-booking-client", Map.of("roles", List.of(role))))
                    .build();
            return Mono.just(jwt);
        })));

        SecurityWebFilterChain filterChain = config.securityWebFilterChain(http);
        WebHandler okHandler = exchange -> {
            exchange.getResponse().setStatusCode(HttpStatus.OK);
            exchange.getResponse().getHeaders().setContentType(MediaType.TEXT_PLAIN);
            return exchange.getResponse().setComplete();
        };

        WebTestClient client = WebTestClient.bindToWebHandler(okHandler)
                .webFilter(new WebFilterChainProxy(filterChain))
                .build();

        // Public salon GET allowed
        client.get().uri("/api/salons").exchange().expectStatus().isOk();

        // Internal endpoints denied even with ADMIN JWT
        client.get().uri("/api/user/internal/1")
                .header("Authorization", "Bearer admin-tok")
                .exchange()
                .expectStatus().isForbidden();
        client.get().uri("/api/bookings/internal/1")
                .header("Authorization", "Bearer admin-tok")
                .exchange()
                .expectStatus().isForbidden();

        // Customer blocked from ADMIN /users and OWNER /api/salons/owner
        client.get().uri("/api/users")
                .header("Authorization", "Bearer cust-tok")
                .exchange()
                .expectStatus().isForbidden();
        client.get().uri("/api/salons/owner")
                .header("Authorization", "Bearer cust-tok")
                .exchange()
                .expectStatus().isForbidden();

        // ADMIN allowed on /api/users
        client.get().uri("/api/users")
                .header("Authorization", "Bearer admin-tok")
                .exchange()
                .expectStatus().isOk();

        // Gateway permits signed payment gateway webhooks without JWT, while protecting user payment endpoints
        client.post().uri("/api/payments/webhook/razorpay").exchange().expectStatus().isOk();
        client.post().uri("/api/payments/webhook/stripe").exchange().expectStatus().isOk();
        client.post().uri("/api/payments/create").exchange().expectStatus().isUnauthorized();
        client.patch().uri("/api/payments/proceed").exchange().expectStatus().isUnauthorized();
    }
}
