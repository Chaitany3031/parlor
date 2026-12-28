# Security Audit — Parlor Salon Booking Platform

## 1. Authentication & JWT Validation
- **Keycloak Integration**: Tokens are issued by Keycloak (`user-service/src/main/java/com/angel/service/KeyCloakService.java`) and validated at `gateway-server` via OAuth2 Resource Server JWKS (`KEYCLOAK_JWK_SET_URI`).
- **Fixed Vulnerability (Unsigned JWT Fallback)**: Removed the unverified Base64 JWT payload parsers from `KeyCloakService.fetchUserProfileByJwt` and `salon-service/.../UserServiceImpl.getUserProfile`. Expired or forged tokens are now rejected with `401 Unauthorized`.
- **Fixed Vulnerability (Gateway Auth Bypass)**:
  - Disabled `spring.cloud.gateway.server.webflux.discovery.locator.enabled` so `/<SERVICE-NAME>/**` raw routes cannot bypass `/api/**` security rules.
  - Added `.pathMatchers("/api/*/internal/**").denyAll()` and `.anyExchange().authenticated()` in `gateway-server/.../SecurityConfig.java`.
  - Restricted owner mutations (`/api/salons/owner`, `POST/PUT /api/salons/**`, `PUT /api/service-offering/**`, `/api/categories/salon-owner/**`, `/api/service-offering/salon-owner/**`, `/api/notifications/salon-owner/**`, `/api/bookings/salon`, `/api/bookings/report`) to `SALON_OWNER`/`ADMIN`, and admin user management (`/api/users`, `DELETE /api/user/**`) to `ADMIN`.

## 2. Password & Account Security
- **Fixed Vulnerability (Plaintext Password Storage & Exposure)**:
  - Added `@JsonProperty(access = JsonProperty.Access.WRITE_ONLY)` on `User.password` (`user-service/.../User.java`) so passwords are never serialized in JSON responses.
  - Updated `AuthServiceImpl.signup` to hash passwords with `PBKDF2WithHmacSHA256` + 16-byte random salt before persisting to MySQL.
- **Fixed Vulnerability (Role Escalation)**: `AuthServiceImpl.signup` now rejects `UserRole.ADMIN` self-registration (`UserException`) and defaults null roles to `CUSTOMER`. `UserController.updateUser` enforces caller ownership or `ADMIN` role and strips role changes for non-admins.
- **Database Constraints**: Added unique constraints on `User.email` and `User.username`.

## 3. Authorization & Multi-Tenant Salon Isolation
- **`salon-service`**: Removed `userId = 1L` fallback and `getAllSalons().findFirst()` hijacking from `SalonController`. `getSalonById` no longer overwrites `ownerId`/`email` with the caller's identity.
- **`category-service`**: Removed cross-salon `findById` fallback in `CategoryServiceImpl.findByIdAndSalonId`. `SalonCategoryController` enforces owner salon lookup.
- **`service-offering`**: `ServiceOfferingController.updateService` and `SalonServiceOfferingController` now require valid owner JWT and verify `existing.getSalonId().equals(ownerSalon.getId())` before creating or updating services.
- **`booking-service`**: `createBooking` verifies all requested `serviceIds` exist and belong to `salonId`. `getBookingsById` and `updateBookingStatus` enforce caller ownership (`customerId` can only set `CANCELLED`; only salon owner can confirm/complete).
- **`notifications` & `review`**: Added caller verification to notification read/list endpoints; prevented salon owners from reviewing their own salon and enforced author ownership on review updates/deletes.

## 4. Payment Security (Razorpay & Stripe)
- **Authoritative Server-Side Pricing**: `PaymentController.createPaymentLink` now fetches the booking internally from `booking-service` (`/api/bookings/internal/{bookingId}`), verifies ownership (`customerId == userId`), rejects already `CONFIRMED`/`CANCELLED` bookings, and ignores client-supplied prices.
- **Payment Verification & Idempotency**:
  - `PaymentServiceImpl.proceedPayment` is `@Transactional` and idempotent (`SUCCESS` returns `true` without re-emitting RabbitMQ events), backed by `@Version` optimistic locking and `@Column(unique = true)` on `paymentLinkId`.
  - Razorpay verification checks `"captured"` status, `"INR"` currency, `amount >= orderAmount * 100`, AND verifies the `PaymentLink` status (`"paid"`) and `amount_paid`.
  - Stripe verification retrieves the Checkout `Session` via Stripe API (`"paid"`, `amountTotal >= orderAmount * 100`) and emits RabbitMQ events before marking `SUCCESS`.
  - Removed the blank-key fake `SUCCESS` fallback (`503 Service Unavailable` when unconfigured).
- **CRITICAL ACTION REQUIRED**: Live Razorpay keys were present in `payment-service/src/main/resources/application.yml` in earlier Git commits. Even though they have been removed from the working files, **you MUST rotate your Razorpay API key and secret in the Razorpay Dashboard** before going live.

## 5. Infrastructure, CORS & Secrets Hygiene
- CORS origin patterns are configurable via `CORS_ALLOWED_ORIGIN_PATTERNS` on `gateway-server` (set to your Vercel production domain in `.env`).
- All production secrets (MySQL, RabbitMQ, Keycloak, Razorpay, Stripe) are externalized to `.env` (excluded via `.gitignore`) and GitHub Repository Secrets.
- Docker containers expose only Caddy ports `80` and `443` publicly; MySQL (`3306`), RabbitMQ (`5672`), Keycloak (`8080`), Eureka (`8070`), and all microservices communicate strictly over the private `parlor-net` Docker bridge network.
