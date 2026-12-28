# Production Launch Checklist

## Pre-Launch (Security & Code)
- [ ] **Rotate Razorpay API keys** in Razorpay Dashboard (previous keys appeared in Git history).
- [ ] Review `git status` and `git diff`, commit verified changes, and merge into `master` (never force-push).
- [ ] Confirm GitHub Actions **Frontend CI** (`npm run lint` + `npm run build`) and **Backend Build & Auto-Deploy** (`ghcr.io` image pushes) pass green on `master`.

## Infrastructure Provisioning (Free Tier)
- [ ] Create Oracle Cloud Always Free `VM.Standard.A1.Flex` Ubuntu VM (recommend 2–4 OCPUs, 8–24 GB RAM).
- [ ] Open TCP ports `80` and `443` in Oracle Cloud VCN Security List (`0.0.0.0/0`).
- [ ] SSH into VM and run `scripts/setup-oci-vm.sh https://github.com/Chaitany3031/parlor.git master`.
- [ ] Run `/opt/parlor/scripts/init-keycloak.sh` to create `salon-booking-client` and roles (`CUSTOMER`, `SALON_OWNER`, `ADMIN`).
- [ ] Update `/opt/parlor/.env` with `FRONTEND_URL`, `CORS_ALLOWED_ORIGIN_PATTERNS`, and newly rotated `RAZORPAY_API_KEY` / `RAZORPAY_API_SECRET`.
- [ ] Start full stack (`docker compose -f docker-compose.prod.yml up -d`) and run `/opt/parlor/scripts/verify-deploy.sh`.
- [ ] Schedule daily MySQL backup cron: `0 3 * * * /opt/parlor/scripts/backup-mysql.sh >> /var/log/parlor-backup.log 2>&1`.

## Frontend & CI/CD Hookup
- [ ] Connect `Chaitany3031/parlor` (`frontend/` root directory, `master` branch) in Vercel.
- [ ] Set Vercel env var `VITE_API_GATEWAY_URL=https://<your-API_DOMAIN>` and deploy.
- [ ] Add GitHub Repository Secrets `OCI_HOST`, `OCI_USER`, `OCI_SSH_KEY` so every future push to `master` auto-deploys changed backend services.

## Live Smoke Tests (Verify Before Opening Parlor Daily Use)
- [ ] `GET https://<API_DOMAIN>/actuator/health` returns `{"status":"UP"}`.
- [ ] Signup & login as a Customer; verify JWT persists across page refresh.
- [ ] Signup via `/become-partner` as Salon Owner; create salon, category, and service with real images.
- [ ] Browse salon as unauthenticated visitor (services, categories, reviews load without 401).
- [ ] Book a service, complete Razorpay/Stripe checkout, verify redirect to `/payment-success/...` marks booking `CONFIRMED` and triggers notification.
- [ ] Verify Salon Dashboard reports, earnings chart, bookings table, transactions table, and Logout all work cleanly.
