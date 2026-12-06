# Parlor Full-Stack Project Audit

**Repository:** `Chaitany3031/parlor`  
**Branch:** `changes-with-ai-antigravity-5-35-25`  
**Stack:** React 19 + Vite 8 + Redux + MUI/Tailwind (`frontend/`) + 10 Spring Boot 4.1.1 / Spring Cloud 2025.1.3 microservices (`Java 17`) + MySQL 8 + RabbitMQ + Keycloak + Caddy + Docker Compose + GitHub Actions + Vercel.

---

## Executive Summary

While `frontend/` builds with `vite build` and all 10 microservices compile incrementally in place, a deep end-to-end audit uncovered **critical security vulnerabilities, DTO contract mismatches between frontend and backend, broken clean builds (`payment-service`), broken RabbitMQ consumer deserialization (`notifications`), missing ownership/price validation, and incomplete frontend flows**. Resolving these is mandatory before using the platform daily in a real parlor.

---

## 1. Critical Findings

### Backend & Security
1. **Gateway Auth Bypass via Missing `.anyExchange()` and Enabled Discovery Locator**
   - `gateway-server/.../SecurityConfig.java` (`securityWebFilterChain`) omits `.anyExchange().authenticated()`, leaving `/api/user/**`, `/api/admin/**`, and `/users/**` publicly exposed.
   - `gateway-server/src/main/resources/application.yml` sets `discovery.locator.enabled: true`, exposing `/<SERVICE-NAME>/**` routes that bypass `/api/**` security rules.
2. **Unsigned JWT Base64 Fallback Allows Authentication Forgery**
   - `user-service/.../KeyCloakService.java` (`fetchUserProfileByJwt`, `extractUserFromJwtPayload`) and `salon-service/.../UserServiceImpl.java` (`getUserProfile`) parse unverified JWT payloads whenever Keycloak `/userinfo` fails (including expired or forged tokens).
3. **Plaintext Passwords Stored & Exposed + Arbitrary Role Self-Assignment**
   - `user-service/.../AuthServiceImpl.java` (`signup`) stores plaintext passwords in MySQL `User.password` (`User.java`), has no `@JsonProperty(access = WRITE_ONLY)`/`@JsonIgnore`, and trusts client-supplied `SignupDTO.role` (allowing unauthenticated signup as `ADMIN` or `SALON_OWNER`).
   - `user-service/.../UserController.java` exposes `GET /api/users`, `POST /api/users`, `PUT /api/user/{id}`, `DELETE /api/user/{id}` without ownership or admin checks.
4. **Salon Ownership Hijacking & Hardcoded `userId = 1L` Fallback**
   - `salon-service/.../SalonController.java` (`getSalonByOwnerId`) falls back to `getAllSalons().stream().findFirst()` and overwrites `ownerId`, allowing any user without a salon to hijack Salon #1. `createSalon` and `updateSalon` fall back to `userId = 1L` when JWT resolution fails, and `getSalonById` overwrites `salonDTO.ownerId` and `email` with the caller's profile.
5. **Cross-Salon Ownership Bypass & Customer Price Tampering**
   - `service-offering/.../ServiceOfferingController.java` (`PUT /api/service-offering/{id}`) sits outside `/salon-owner/**`, allowing `CUSTOMER` tokens to alter service prices/durations. `SalonServiceOfferingController.updateService` performs zero ownership checks, and `createService` falls back to untrusted `serviceDTO.getSalonId()`.
   - `category-service/.../CategoryServiceImpl.java` (`findByIdAndSalonId`) falls back to `findById(id)`, bypassing salon isolation.
6. **Booking Price/Service Integrity & Unauthenticated Status Override**
   - `booking-service/.../BookingController.java` & `BookingServiceImpl.java`: `createBooking` does not verify that selected `serviceIds` belong to `salonId` or that all requested services exist. `GET /api/bookings/{bookingId}` and `PUT /api/bookings/{bookingId}/status` lack JWT/ownership checks—any customer can mark any booking `CONFIRMED` without paying or `CANCELLED`.
7. **Payment Bypass, Unverified Razorpay/Stripe Captures, & Untrusted Client Prices**
   - `payment-service/.../PaymentController.java` (`createPaymentLink`) accepts `BookingDTO` (`totalPrice`, `id`, `salonId`) directly from the client instead of fetching authoritative booking totals from `booking-service`.
   - `PaymentServiceImpl.java` (`proceedPayment`):
     - Razorpay capture checks `status.equals("captured")` without verifying `razorpay_signature`, `amount`, `currency`, or `order_id`/`paymentLinkId`.
     - Stripe `createOrder` never stores session ID in `paymentLinkId`, and `proceedPayment` unconditionally returns `true` without calling Stripe APIs or publishing RabbitMQ confirmation/notification events.
     - Blank-key test fallback unconditionally succeeds without publishing events.
     - `GET /api/payments/{paymentOrderId}` and `PATCH /api/payments/proceed` lack caller authorization and idempotency/locking.
8. **Clean Build Failure in `payment-service` Masked by Stale `.class` Files**
   - Six DTO files inside `payment-service/src/main/java/com/angel/payload/dto/` declare `package com.angel.dto;`, breaking clean Maven/Docker builds (`SalonFeignClient.java` imports `com.angel.payload.dto.SalonDTO`).
9. **RabbitMQ `notification-queue` Deserialization Failure**
   - `payment-service/.../NotificationEventProducer.java` sends `com.angel.payload.dto.NotificationDTO` (`__TypeId__`), while `notifications/.../NotificationEventConsumer.java` expects `com.angel.modal.Notification`, causing deserialization errors and infinite requeues.

### Frontend
10. **DTO Field Name Mismatches Hide Real Booking, Review, and Report Data**
    - `BookingDTO` returns `serviceDTOS`, `userDTO`, `salonDTO`, while `BookinCard.jsx`, `BookingTable.jsx`, `TransactionTable.jsx`, and `Salon/Home/HomePage.jsx` read `services`, `customer`/`user`, `salon`.
    - `ReviewDTO` returns `userDTO`, while `ReviewCard.jsx` reads `user` (showing `"Anonymous"` and hiding author delete buttons).
    - `SalonReport` returns `cancelledBookings`, while `Salon/Payment/Payment.jsx` reads `totalCancelledBookings`.
11. **`BecomePartner` Always Sends Invalid `closeTime` & Leaves Orphaned Owner Accounts**
    - `SalonDetailsForm.jsx` stores `closeTime` via `value.toString()`, causing `SellerAccountForm.jsx` (`getLocalTime`) to send `"undefined:undefined:undefined"`. Because `Redux/Salon/action.js` (`createSalon`) creates the user first, the user is left logged in with no salon and no error UI. Also falls back to submitting `blob:` URLs when Cloudinary fails.
12. **Salon Dashboard Logout & Role Protection Missing**
    - `Admin Salon/DrawerList.jsx` never dispatches `logout()` or clears `jwt` on clicking Logout; `/salon-dashboard/*` has no route guard for unauthenticated or `CUSTOMER` users.
13. **`PaymentSuccess.jsx` Fails on Stripe/Test Mode & Shows False Success on Errors**
    - Only calls `paymentSuccessAction` when `razorpay_payment_id` query param exists; ignores route `:id` and `payment.error`, and `/payment/cancel` has no route.
14. **Salon Dashboard Home Metrics Hardcoded**
    - `Salon/Salon Dashboard/HomePage.jsx` hardcodes `'$' + 2130` for all 4 report cards instead of fetching real `getSalonReport` / `fetchSalonBookings`.
15. **Disconnected Duplicate Client Tree (`api/apiClient.js` + `api/mockData.js`)**
    - Unmounted from `App.jsx`, but contains unguarded silent fallbacks returning fake `mock_jwt_token_*` and `SALON_OWNER` roles on any API failure.

---

## 2. High Findings

1. **Hardcoded `1L` in `BookingController.getSalonReport`** (`booking-service`): ignores resolved `salonDTO.getId()`.
2. **`@PathVariable` vs `@RequestParam` Mismatch on `/slots/salon/{salonId}/date/{date}`** (`booking-service` + `SalonServiceDetails.jsx`): `date` is always `null`; frontend also hardcodes `"Time Slot Not Available"` and never calls `fetchBookedSlots`.
3. **Booking Conflict & Revenue Logic Bugs** (`BookingServiceImpl.java`, `BookingChartServiceImpl.java`): `isTimeSlotAvailable` blocks `CANCELLED`/abandoned `PENDING` slots, allows past bookings, lacks concurrency locking; revenue/chart totals sum `CANCELLED` and `PENDING` bookings.
4. **`SalonDTO.phoneNo` vs `@JsonProperty("phoneNumber")`** (`salon-service` vs 6 downstream services): `phoneNo` deserializes as `null` across Feign calls.
5. **`user-service` Exception Handlers Return HTTP 200 OK** (`GlobalException.java`, `GlobalExceptionHandler.java`): breaks Feign error propagation; other 8 services lack global `@RestControllerAdvice`.
6. **`review` Service Missing Validation, Ownership/Booking Rules, & Auditing**: allows reviewing without a `CONFIRMED` booking, unlimited duplicate reviews, self-reviews, invalid ratings, and leaves `createdAt` null (`@CreatedDate` without `@EnableJpaAuditing`).
7. **`notifications` IDOR & `NotificationMapper` Bugs**: no caller authorization on user/salon notification endpoints; `NotificationMapper.toDTO` omits `setBookingDTO(bookingDTO)` and crashes on null booking; `createdAt` never populated.
8. **`service-offering` Category Filter Uses `Long == Long`** (`ServiceOfferingServiceImpl.java:62`): fails for `categoryId >= 128`; duplicate `ServiceOfferingImpl` bean exists.
9. **Frontend Booking State & Infinite Loop Bugs**: `Redux/Booking/reducer.js` shares `state.bookings` between customer and salon views and pushes `PaymentLinkResponse` on `CREATE_BOOKING_SUCCESS`; `ServiceTable.jsx`/`CreateServiceForm.jsx` loop `fetchSalonByOwner` when owner has no salon.
10. **MUI Dark Theme vs Light Surfaces**: `greenTheme.jsx` (`mode: 'dark'`) clashes with `bg-white` / `#dfdff0` surfaces, making inputs hard to read.
11. **Auth Refresh Token Discarded & Admin Route Missing**: `refresh_token` is ignored, expired tokens are never cleared or refreshed, `/admin` has no route, and `getAllCustomers` hits nonexistent `/api/admin/users`.
12. **Customer vs Salon Notifications Route Mix-up & Image Error Loop**: `/salon-dashboard/notifications` mounts customer `Notifications.jsx` and overwrites salon notifications; `ServiceTable.jsx` loops `via.placeholder.com` on error.
13. **ESLint Fails (`npm run lint`)**: 8 errors across `Salon Dashboard` and unused `context/*` files.

---

## 3. Medium Findings

1. Missing `@Enumerated(EnumType.STRING)` on enum columns (`User.role`, `Booking.status`, `PaymentOrder.status/paymentMethod`).
2. Missing DB unique constraints (`User.email`, `User.username`, `PaymentOrder.paymentLinkId`) and short `VARCHAR(255)` lengths for descriptions/image URLs.
3. Missing `@Valid` / Jakarta Validation annotations on controllers and request DTOs across 9 backend services.
4. `KeyCloakService.fetchFirstUserByUsername` lacks `exact=true`; `AuthServiceImpl.signup` lacks compensating rollback if DB save fails; refresh token passed in URL path.
5. `notifications/pom.xml` sets `<source>8</source><target>8</target>` despite Java 17 / Spring Boot 4.
6. N+1 Feign calls inside `.stream().map(...)` throw `RuntimeException` and crash whole lists if one referenced user/booking/salon is missing.
7. Frontend forms (`LoginForm`, `SignupForm`, `BecomePartner`, `CategoryForm`, `CreateServiceForm`, `CreateReviewForm`) lack validation, loading indicators, and API error display.
8. Dead/placeholder UI controls: homepage `ImageBanner` search bar, `HomeServiceCard` clicks, `RatingCard` hardcoded numbers, `Salon/Profile` duplicate `"Kaveri"` card, category/service Edit icon buttons, missing `"All"` category filter reset, missing `*` fallback in `SalonRoutes.jsx`.

---

## 4. Low Findings

1. Duplicate/unused files (`notifications/payload/dto/dto/*`, unused Feign clients, unused `BookingStatus` in `review`, `booking-service` unused `PaymentOrder` entity, duplicate `Redux/Salon Services/` slice, unused `api/apiClient.js`/`context/*`, empty `salon service/` & `user service/` folders).
2. Typos in class/file/method names (`BookinCard.jsx`, `uploadToCloudnary.js`, `getPayment_link_id`, `TokenRespone`, `NotificationSercviceImpl`, `ReviewServiceImp`).
3. `System.out.println` debug logging instead of SLF4J, `frontend/index.html` title `"Kaveri"`, and `.github/workflows/frontend-ci.yml` missing `npm run lint`.

---

## 5. Infrastructure & Deployment Findings

1. **Docker & Memory Fit**: 10 Spring Boot JVMs + MySQL 8 + RabbitMQ + Keycloak + Caddy requires ~3.0–3.6 GB RAM minimum (exceeding 1 GB micro VMs, fitting comfortably in Oracle Cloud Always Free Ampere A1 up to 24 GB RAM).
2. **Previously Committed Secrets**: Razorpay live keys existed in prior Git commits on `payment-service/src/main/resources/application.yml` and MUST be rotated in Razorpay Dashboard.
3. **Database Backups**: `docker-compose.prod.yml` has persistent volumes (`mysql_data`), and needs an automated backup script/cron (`mysqldump`) + log rotation configuration.
