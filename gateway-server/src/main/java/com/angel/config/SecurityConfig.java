package com.angel.config;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.ReactiveJwtAuthenticationConverterAdapter;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import reactor.core.publisher.Mono;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    @Value("${app.cors.allowed-origin-patterns:http://localhost:5173,http://127.0.0.1:5173}")
    private String allowedOriginPatterns;

    @Value("${app.security.strict-config:false}")
    private boolean strictConfig;

    @PostConstruct
    public void validateCorsConfiguration() {
        parseAndValidateOriginPatterns();
    }

    @Bean
    public SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity httpSecurity){
        httpSecurity.authorizeExchange(
                exchanges -> exchanges
                        .pathMatchers(HttpMethod.OPTIONS).permitAll()
                        .pathMatchers("/api/*/internal/**").denyAll()
                        .pathMatchers("/auth/**", "/actuator/health/**").permitAll()
                        .pathMatchers(HttpMethod.POST, "/api/payments/webhook/**").permitAll()
                        .pathMatchers("/api/salons/owner",
                                "/api/categories/salon-owner/**",
                                "/api/notifications/salon-owner/**",
                                "/api/service-offering/salon-owner/**",
                                "/api/bookings/salon",
                                "/api/bookings/report",
                                "/api/bookings/chart/**")
                        .hasAnyRole("SALON_OWNER", "ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/salons/**")
                        .hasAnyRole("SALON_OWNER", "ADMIN")
                        .pathMatchers(HttpMethod.PUT, "/api/salons/**", "/api/service-offering/**")
                        .hasAnyRole("SALON_OWNER", "ADMIN")
                        .pathMatchers("/api/admin/**", "/api/users", "/api/admin/salons/**")
                        .hasRole("ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/user/**")
                        .hasRole("ADMIN")
                        .pathMatchers(HttpMethod.GET,
                                "/api/salons/**",
                                "/salons/**",
                                "/api/categories/salon/**",
                                "/api/service-offering/salon/**",
                                "/api/service-offering/list/**",
                                "/api/service-offering/*",
                                "/api/reviews/salon/**",
                                "/api/bookings/slots/**")
                        .permitAll()
                        .pathMatchers("/api/salons/**",
                                "/salons/**",
                                "/api/categories/**",
                                "/api/notifications/**",
                                "/api/bookings/**",
                                "/api/payments/**",
                                "/api/service-offering/**",
                                "/api/users/**",
                                "/api/user/**",
                                "/users/**",
                                "/api/reviews/**")
                        .hasAnyRole("CUSTOMER", "SALON_OWNER", "ADMIN")
                        .anyExchange().authenticated()

        ).oauth2ResourceServer(oAuth2ResourceServerSpec -> oAuth2ResourceServerSpec
                .jwt(jwtSpec -> jwtSpec.jwtAuthenticationConverter(grantAuthoritiesExtractor())));
        httpSecurity.csrf(ServerHttpSecurity.CsrfSpec::disable).cors(corsSpec -> corsSpec.configurationSource(corsConfigurationSource()));
        return httpSecurity.build();
    }

    private List<String> parseAndValidateOriginPatterns() {
        List<String> patterns = Arrays.stream((allowedOriginPatterns != null ? allowedOriginPatterns : "").split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        if (strictConfig) {
            if (patterns.isEmpty()) {
                throw new IllegalStateException("CORS_ALLOWED_ORIGIN_PATTERNS must be explicitly configured in production");
            }
            boolean hasWildcard = patterns.stream().anyMatch(p -> p.contains("*"));
            if (hasWildcard) {
                throw new IllegalStateException("CORS_ALLOWED_ORIGIN_PATTERNS cannot contain wildcard '*' in production");
            }
        }
        return patterns.isEmpty() ? List.of("http://localhost:5173", "http://127.0.0.1:5173") : patterns;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration corsConfiguration = new CorsConfiguration();
        corsConfiguration.setAllowedOriginPatterns(parseAndValidateOriginPatterns());
        corsConfiguration.setAllowedMethods(Arrays.asList("GET","POST","PUT","DELETE","OPTIONS","PATCH"));
        corsConfiguration.setAllowedHeaders(Collections.singletonList("*"));
        corsConfiguration.setExposedHeaders(Collections.singletonList("Authorization"));
        corsConfiguration.setAllowCredentials(true);
        corsConfiguration.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**",corsConfiguration);
        return source;
    }

    private Converter<Jwt,? extends Mono<? extends AbstractAuthenticationToken>> grantAuthoritiesExtractor(){
        JwtAuthenticationConverter jwtAuthenticationConverter = new JwtAuthenticationConverter();
        jwtAuthenticationConverter.setJwtGrantedAuthoritiesConverter(
                new KeyCloakConverter()
        );
        return new ReactiveJwtAuthenticationConverterAdapter(jwtAuthenticationConverter);
    }
}
