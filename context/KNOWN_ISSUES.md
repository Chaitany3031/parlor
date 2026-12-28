# Known Issues & Architectural Limitations

1. **Oracle Cloud Always Free Capacity & RAM Fit**
   - Running all 10 Spring Boot microservices + MySQL 8 + RabbitMQ + Keycloak + Caddy requires ~3.2–3.8 GB RAM even with `-XX:+UseSerialGC` and tuned heap caps.
   - An Oracle Cloud Always Free Ampere A1 instance (`VM.Standard.A1.Flex`, up to 4 OCPUs / 24 GB RAM) easily accommodates this stack. A 1 GB micro VM (e.g., `VM.Standard.E2.1.Micro` or free PaaS 512 MB containers) **cannot** run all 14 containers simultaneously without swapping/OOMing.
   - Oracle Cloud Always Free ARM64 availability varies by home region; if Ampere capacity is temporarily out of stock in your region, retry provisioning or use a 4 GB+ VPS (~$4–$6/month).

2. **Database Schema Management (`ddl-auto: update`)**
   - All 8 JPA microservices currently use `spring.jpa.hibernate.ddl-auto: update`. For long-term schema evolution (column drops/renames), introduce Flyway or Liquibase migrations.

3. **Razorpay Key Rotation Required**
   - Prior Git commits on `payment-service/src/main/resources/application.yml` contained live Razorpay credentials. Keys were removed from current files, **but Git history still contains them**. Rotate keys in the Razorpay Dashboard immediately.

4. **Frontend Legacy Files (`api/apiClient.js`, `context/*`)**
   - Unused draft context/mock-client files remain in `frontend/src/api/` and `frontend/src/context/` (not mounted by `App.jsx`). `apiClient.js` has been guarded with `import.meta.env.DEV` so mock tokens cannot be generated in production builds.

5. **Live Payment Checkout Verification Pending Key Rotation**
   - `PaymentServiceImpl` and `BookingController` are verified end-to-end up to the payment-gateway configuration guard (`503 Service Unavailable` + automatic release of unpaid slots when keys are absent). Live Razorpay/Stripe payment link redirect and `/payment-success/...` verification require freshly rotated test or live gateway keys in `.env`.

6. **Legacy Postman Collection Credentials**
   - `postman/collections/parlour/keycloak/get access token.request.yaml` in the repo still holds old development Keycloak values (`kiyo` / old client secret). It is unused at runtime and local/prod Keycloak generates a fresh secret, but it should be scrubbed or removed before making the repository public.

7. **Review Eligible-Booking Enforcement**
   - `ReviewServiceImp` blocks salon owners from reviewing their own salons, enforces rating bounds `1.0–5.0`, and enforces author ownership on edit/delete, but does not yet verify via `booking-service` whether the customer had a `CONFIRMED`/`COMPLETED` booking at that salon.
