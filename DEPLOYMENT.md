# Production Deployment & Auto-Deploy Pipeline Guide

This project is configured for **100% free, 24/7 production hosting** with automatic CI/CD deployments whenever you push updates to `master`:

- **Frontend (`frontend/`)**: Hosted free on **Vercel** (auto-deploys on every push to `master`).
- **Backend (10 Spring Boot microservices + MySQL + RabbitMQ + Keycloak + Caddy HTTPS)**: Hosted free forever on an **Oracle Cloud Always Free** ARM64 VM (up to 4 OCPUs / 24 GB RAM / 200 GB storage), updated automatically by **GitHub Actions** (`.github/workflows/deploy-backend.yml`) whenever backend code changes.

---

## Security Notice (Do This First)

Before going live with real customer payments, **rotate your Razorpay API keys** in the Razorpay Dashboard because a previous commit in `payment-service` contained hardcoded keys. Put the newly generated keys only into `/opt/parlor/.env` on your server (never commit `.env` to Git).

---

## Part 1: Deploy Frontend on Vercel (Free, 2 Minutes)

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New → Project** and import `Chaitany3031/parlor`.
3. Configure:
   - **Production Branch**: `master`
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite` (Build Command: `npm run build`, Output Directory: `dist`)
4. Under **Environment Variables**, add:
   - `VITE_API_GATEWAY_URL` = *(leave blank for demo/offline mode first, or set to your HTTPS backend URL `https://api-xx-xx-xx-xx.sslip.io` once Part 2 is complete, then redeploy)*.
5. Click **Deploy**. Every future push to `master` touching `frontend/` will automatically redeploy in ~30 seconds.

---

## Part 2: Provision Oracle Cloud Always Free VM (24 GB RAM, $0/mo Forever)

1. Create/sign in to an **Oracle Cloud Free Tier** account at [cloud.oracle.com](https://www.oracle.com/cloud/free/).
2. Create a Compute Instance (**Compute → Instances → Create Instance**):
   - **Image**: Ubuntu 22.04 or 24.04 Minimal/Standard
   - **Shape**: `VM.Standard.A1.Flex` (Ampere ARM64 — select up to **4 OCPUs** and **24 GB RAM**, Always Free eligible)
   - **Boot Volume**: 50–100 GB (up to 200 GB total is Always Free)
   - **SSH Keys**: Download/save your private key (`oci_parlor.key`)
3. Open HTTP & HTTPS in the OCI Cloud Firewall:
   - Go to **Networking → Virtual Cloud Networks → Your VCN → Public Subnet → Default Security List → Add Ingress Rules**:
     - Source CIDR: `0.0.0.0/0`, Protocol: `TCP`, Destination Port Range: `80`
     - Source CIDR: `0.0.0.0/0`, Protocol: `TCP`, Destination Port Range: `443`

---

## Part 3: Bootstrap the Backend Server (One-Time Command)

SSH into your Oracle Cloud VM (`ssh -i oci_parlor.key ubuntu@<VM_PUBLIC_IP>`) and run:

```bash
curl -fsSL https://raw.githubusercontent.com/Chaitany3031/parlor/master/scripts/setup-oci-vm.sh -o setup-oci-vm.sh
chmod +x setup-oci-vm.sh
./setup-oci-vm.sh https://github.com/Chaitany3031/parlor.git master
```

Then log out and log back in (so Docker group permissions apply), and run:

```bash
cd /opt/parlor
./scripts/init-keycloak.sh
```

Edit `/opt/parlor/.env` (`nano /opt/parlor/.env`) to set:
- `FRONTEND_URL=https://<your-vercel-app>.vercel.app`
- `RAZORPAY_API_KEY=...` and `RAZORPAY_API_SECRET=...`

Then start all 10 microservices + Caddy HTTPS proxy:

```bash
docker compose -f docker-compose.prod.yml up -d --build
./scripts/verify-deploy.sh /opt/parlor
```

*(Note: After GitHub Actions runs once, GHCR images are built automatically so future updates only `pull` prebuilt images in seconds!)*

### Set Up Automated Daily Database Backups

```bash
chmod +x /opt/parlor/scripts/backup-mysql.sh
(crontab -l 2>/dev/null; echo "0 3 * * * /opt/parlor/scripts/backup-mysql.sh /opt/parlor >> /var/log/parlor-backup.log 2>&1") | crontab -
```

### Resource Allocation & Free-Tier Limits

- **Memory budget**: All 14 containers (`mysql` + `rabbitmq` + `keycloak` + 10 Spring Boot JVMs tuned with `-XX:+UseSerialGC -Xmx224m..256m` + `caddy`) require roughly **3.2–3.8 GB RAM** under normal load, with `mem_limit` caps configured in [docker-compose.prod.yml](docker-compose.prod.yml).
- **Oracle Cloud Always Free eligibility**: `VM.Standard.A1.Flex` offers up to 4 ARM OCPUs / 24 GB RAM / 200 GB block storage free, subject to Oracle Cloud regional capacity and account verification. A 1 GB micro VM will not fit all 14 containers.
- **Vercel Free Tier**: Free Hobby tier covers personal/non-commercial previews or small projects (check Vercel's commercial usage terms if scaling commercially; Cloudflare Pages is an alternative free static host).

### Rollback Procedure

If a bad backend commit breaks production:

```bash
cd /opt/parlor
git log -n 5 --oneline
git checkout <previous_good_commit>
docker compose -f docker-compose.prod.yml up -d --build
./scripts/verify-deploy.sh /opt/parlor
```

Finally, set `VITE_API_GATEWAY_URL=https://<your-API_DOMAIN>` (printed by `setup-oci-vm.sh`, e.g. `https://api-123-45-67-89.sslip.io`) in **Vercel → Settings → Environment Variables** and trigger one Redeploy.

---

## Part 4: Enable Automatic Backend Deploys on `git push`

In your GitHub repository (**Settings → Secrets and variables → Actions → New repository secret**), add:

| Secret Name | Value |
|---|---|
| `OCI_HOST` | Your Oracle Cloud VM public IP address |
| `OCI_USER` | `ubuntu` |
| `OCI_SSH_KEY` | Full contents of your `oci_parlor.key` private key |

And under **Settings → Packages** (or GitHub Actions workflow permissions), ensure **Read and write permissions** are enabled if needed (already declared in `.github/workflows/deploy-backend.yml`).

### How Your Daily Workflow Works Going Forward
1. Write/finish any remaining components locally on your branch or `master`.
2. Push to `master`:
   - Changes in `frontend/**` → **Vercel** automatically builds & deploys your live site, and `.github/workflows/frontend-ci.yml` verifies the build.
   - Changes in any backend service (e.g. `booking-service/**`) → `.github/workflows/deploy-backend.yml` rebuilds **only the changed service(s)** for ARM64/AMD64, pushes to GHCR, SSHes into your Oracle Cloud VM, and rolls out the update with persistent MySQL data intact.
