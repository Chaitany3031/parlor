package com.angel.service;

import com.angel.exception.UserException;
import com.angel.payload.dto.*;
import com.angel.payload.response.TokenRespone;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class KeyCloakService {
    @Value("${keycloak.base-url:http://localhost:8080}")
    private String keycloakBaseUrl;

    @Value("${keycloak.realm:master}")
    private String keycloakRealm;

    @Value("${keycloak.client-id:salon-booking-client}")
    private String clientId;

    @Value("${keycloak.client-secret:}")
    private String clientSecret;

    @Value("${keycloak.client-uuid:}")
    private String clientUuid;

    @Value("${keycloak.service-username:}")
    private String serviceUsername;

    @Value("${keycloak.service-password:}")
    private String servicePassword;

    @Value("${keycloak.admin.client-id:admin-cli}")
    private String adminClientId;

    @Value("${keycloak.admin.username:}")
    private String adminUsername;

    @Value("${keycloak.admin.password:}")
    private String adminPassword;

    @Value("${app.security.strict-config:false}")
    private boolean strictConfig;

    private static final String GRANT_TYPE = "password";
    private static final String scope = "openid profile email";

    private final RestTemplate restTemplate;

    @PostConstruct
    public void validateConfiguration() {
        if (!strictConfig) {
            return;
        }
        if (isBlank(keycloakBaseUrl) || isBlank(keycloakRealm) || isBlank(clientId)) {
            throw new IllegalStateException("Keycloak base-url, realm, and client-id must be configured in production");
        }
        if (isBlank(clientSecret) || isBlank(clientUuid)) {
            throw new IllegalStateException("KEYCLOAK_CLIENT_SECRET and KEYCLOAK_CLIENT_UUID must be configured in production");
        }
        boolean hasServiceCreds = !isBlank(serviceUsername) && !isBlank(servicePassword);
        boolean hasAdminCreds = !isBlank(adminUsername) && !isBlank(adminPassword);
        if (!hasServiceCreds && !hasAdminCreds) {
            throw new IllegalStateException("Keycloak admin/service credentials must be configured in production");
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private String keycloakAdminApi() {
        return keycloakBaseUrl + "/admin/realms/" + keycloakRealm + "/users";
    }

    private String tokenUrl() {
        return keycloakBaseUrl + "/realms/" + keycloakRealm + "/protocol/openid-connect/token";
    }

    public String createUser(SignupDTO signupDTO) throws Exception {
        String tokenUsername = !isBlank(serviceUsername) ? serviceUsername : adminUsername;
        String tokenPassword = !isBlank(servicePassword) ? servicePassword : adminPassword;
        String ACCESS_TOKEN = getAdminAccessToken(
                tokenUsername,
                tokenPassword,
                GRANT_TYPE, null
        ).getAccessToken();

        Credential credential = new Credential();
        credential.setTemporary(false);
        credential.setType("password");
        credential.setValue(signupDTO.getPassword());

        UserRequest userRequest = new UserRequest();
        userRequest.setUsername(signupDTO.getUsername());
        userRequest.setEmail(signupDTO.getEmail());
        userRequest.setEnabled(true);
        userRequest.setLastName(signupDTO.getFullName());
        userRequest.getCredentials().add(credential);

        HttpHeaders httpHeaders = new HttpHeaders();
        httpHeaders.setContentType(MediaType.APPLICATION_JSON);
        httpHeaders.setBearerAuth(ACCESS_TOKEN);

        HttpEntity<UserRequest> requestHttpEntity = new HttpEntity<>(userRequest, httpHeaders);

        ResponseEntity<String> responseEntity = restTemplate.exchange(
                keycloakAdminApi(),
                HttpMethod.POST,
                requestHttpEntity,
                String.class
        );

        if (responseEntity.getStatusCode() == HttpStatus.CREATED) {
            log.info("Keycloak user created successfully: {}", signupDTO.getUsername());

            String createdUserId = extractCreatedUserId(responseEntity.getHeaders().getLocation());
            if (isBlank(createdUserId)) {
                KeycloakUserDTO user = fetchFirstUserByUsername(signupDTO.getUsername(), ACCESS_TOKEN);
                createdUserId = user.getId();
            }

            try {
                KeycloakRole role = getRoleByName(clientUuid, ACCESS_TOKEN, signupDTO.getRole().toString());
                List<KeycloakRole> roles = new ArrayList<>();
                roles.add(role);
                assignRoleToUser(createdUserId, clientUuid, roles, ACCESS_TOKEN);
            } catch (Exception roleEx) {
                try {
                    deleteUser(createdUserId, ACCESS_TOKEN);
                } catch (Exception cleanupEx) {
                    log.warn("Failed to compensate delete Keycloak user {} after role assignment failure", createdUserId);
                }
                throw roleEx;
            }
            return createdUserId;
        } else {
            log.error("Keycloak user creation failed with status {}", responseEntity.getStatusCode());
            throw new Exception(responseEntity.getBody());
        }
    }

    public void deleteUser(String userId) throws Exception {
        if (isBlank(userId)) {
            return;
        }
        String tokenUsername = !isBlank(serviceUsername) ? serviceUsername : adminUsername;
        String tokenPassword = !isBlank(servicePassword) ? servicePassword : adminPassword;
        String accessToken = getAdminAccessToken(tokenUsername, tokenPassword, GRANT_TYPE, null).getAccessToken();
        deleteUser(userId, accessToken);
    }

    private void deleteUser(String userId, String adminToken) {
        if (isBlank(userId) || isBlank(adminToken)) {
            return;
        }
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(adminToken);
        restTemplate.exchange(
                keycloakAdminApi() + "/" + userId,
                HttpMethod.DELETE,
                new HttpEntity<>(headers),
                Void.class
        );
    }

    private String extractCreatedUserId(URI location) {
        if (location == null || location.getPath() == null) {
            return null;
        }
        String path = location.getPath();
        int idx = path.lastIndexOf('/');
        if (idx >= 0 && idx < path.length() - 1) {
            return path.substring(idx + 1);
        }
        return null;
    }

    public TokenRespone getAdminAccessToken(String username,
                                            String password,
                                            String grantType,
                                            String refreshToken) throws Exception {
        HttpHeaders httpHeaders = new HttpHeaders();
        httpHeaders.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> requestBody = new LinkedMultiValueMap<>();
        requestBody.add("client_id", adminClientId);
        requestBody.add("grant_type", grantType);

        if ("password".equalsIgnoreCase(grantType)) {
            String resolvedUser = username != null ? username : adminUsername;
            String resolvedPassword = password != null ? password : adminPassword;
            if (isBlank(resolvedUser) || isBlank(resolvedPassword)) {
                throw new IllegalStateException("Keycloak admin/service credentials are not configured");
            }
            requestBody.add("username", resolvedUser);
            requestBody.add("password", resolvedPassword);
        } else if ("refresh_token".equalsIgnoreCase(grantType)) {
            requestBody.add("refresh_token", refreshToken);
        }

        HttpEntity<MultiValueMap<String, String>> requestHttpEntity = new HttpEntity<>(requestBody, httpHeaders);

        ResponseEntity<TokenRespone> responseEntity = restTemplate.exchange(
                tokenUrl(),
                HttpMethod.POST,
                requestHttpEntity,
                TokenRespone.class
        );

        if (responseEntity.getStatusCode() == HttpStatus.OK && responseEntity.getBody() != null) {
            return responseEntity.getBody();
        }

        throw new Exception("Failed to obtain admin token from Keycloak");
    }

    public TokenRespone getUserAccessToken(String username,
                                           String password,
                                           String grantType,
                                           String refreshToken) throws Exception {
        HttpHeaders httpHeaders = new HttpHeaders();
        httpHeaders.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> requestBody = new LinkedMultiValueMap<>();
        requestBody.add("client_id", clientId);
        if (clientSecret != null && !clientSecret.isBlank()) {
            requestBody.add("client_secret", clientSecret);
        }
        requestBody.add("grant_type", grantType);
        requestBody.add("scope", scope);

        if ("password".equalsIgnoreCase(grantType)) {
            requestBody.add("username", username);
            requestBody.add("password", password);
        } else if ("refresh_token".equalsIgnoreCase(grantType)) {
            requestBody.add("refresh_token", refreshToken);
        }

        HttpEntity<MultiValueMap<String, String>> requestHttpEntity = new HttpEntity<>(requestBody, httpHeaders);

        ResponseEntity<TokenRespone> responseEntity = restTemplate.exchange(
                tokenUrl(),
                HttpMethod.POST,
                requestHttpEntity,
                TokenRespone.class
        );

        if (responseEntity.getStatusCode() == HttpStatus.OK && responseEntity.getBody() != null) {
            return responseEntity.getBody();
        }

        throw new Exception("Failed to obtain access token from Keycloak");
    }

    public KeycloakRole getRoleByName(String roleName, String token) throws Exception {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Admin token is null or empty");
        }

        String roleUrl = keycloakBaseUrl + "/admin/realms/" + keycloakRealm + "/clients/" + clientUuid + "/roles/" + roleName;

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);

        HttpEntity<?> entity = new HttpEntity<>(headers);

        ResponseEntity<KeycloakRole> response = restTemplate.exchange(
                roleUrl,
                HttpMethod.GET,
                entity,
                KeycloakRole.class
        );

        return response.getBody();
    }

    public KeycloakRole getRoleByName(String clientId, String token, String role) throws Exception {
        return getRoleByName(role, token);
    }

    public KeycloakUserDTO fetchFirstUserByUsername(String username, String token) throws Exception {
        URI url = UriComponentsBuilder.fromUriString(keycloakAdminApi())
                .queryParam("username", username)
                .queryParam("exact", true)
                .build()
                .encode()
                .toUri();

        HttpHeaders httpHeaders = new HttpHeaders();
        httpHeaders.setBearerAuth(token);
        httpHeaders.setContentType(MediaType.APPLICATION_JSON);

        HttpEntity<String> requestHttpEntity = new HttpEntity<>(httpHeaders);

        ResponseEntity<KeycloakUserDTO[]> responseEntity = restTemplate.exchange(
                url,
                HttpMethod.GET,
                requestHttpEntity,
                KeycloakUserDTO[].class
        );
        KeycloakUserDTO[] userDTOS = responseEntity.getBody();
        if (userDTOS != null && userDTOS.length > 0) {
            return userDTOS[0];
        }

        throw new Exception("user not found with username " + username);
    }

    public void assignRoleToUser(String userId,
                                 String targetClientUuid,
                                 List<KeycloakRole> roles,
                                 String token
    ) throws Exception {
        String url = keycloakBaseUrl + "/admin/realms/" + keycloakRealm + "/users/" + userId + "/role-mappings/clients/" + targetClientUuid;

        HttpHeaders httpHeaders = new HttpHeaders();
        httpHeaders.setBearerAuth(token);
        httpHeaders.setContentType(MediaType.APPLICATION_JSON);

        HttpEntity<List<KeycloakRole>> requestHttpEntity = new HttpEntity<>(roles, httpHeaders);

        try {
            ResponseEntity<String> responseEntity = restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    requestHttpEntity,
                    String.class
            );

        } catch (Exception e) {
            throw new Exception("failed to assign new role " + e.getMessage());
        }
    }

    public KeycloakUserDTO fetchUserProfileByJwt(String token) throws Exception {
        String cleanToken = token;
        if (cleanToken != null) {
            while (cleanToken.regionMatches(true, 0, "Bearer ", 0, 7)) {
                cleanToken = cleanToken.substring(7).trim();
            }
        }
        if (cleanToken == null || cleanToken.isBlank()) {
            throw new UserException("Missing authentication token");
        }

        try {
            String url = keycloakBaseUrl + "/realms/" + keycloakRealm + "/protocol/openid-connect/userinfo";

            HttpHeaders httpHeaders = new HttpHeaders();
            httpHeaders.setBearerAuth(cleanToken);
            httpHeaders.setContentType(MediaType.APPLICATION_JSON);

            HttpEntity<String> requestHttpEntity = new HttpEntity<>(httpHeaders);

            ResponseEntity<KeycloakUserDTO> responseEntity = restTemplate.exchange(
                    url,
                    HttpMethod.GET,
                    requestHttpEntity,
                    KeycloakUserDTO.class
            );
            KeycloakUserDTO body = responseEntity.getBody();
            if (body == null) {
                throw new UserException("Empty user profile from Keycloak");
            }
            return body;
        } catch (UserException e) {
            throw e;
        } catch (Exception e) {
            throw new UserException("Invalid or expired authentication token");
        }
    }
}
