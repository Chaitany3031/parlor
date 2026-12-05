#!/usr/bin/env bash
set -euo pipefail

# One-time setup script for Ubuntu 22.04 / 24.04 on Oracle Cloud Always Free (ARM64 or AMD64)
REPO_URL="${1:-https://github.com/Chaitany3031/parlor.git}"
BRANCH="${2:-master}"
APP_DIR="/opt/parlor"

echo "=== [1/5] Installing Docker, Docker Compose, Git, and utilities ==="
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg git jq openssl

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

echo "=== [2/5] Opening ports 80 and 443 in OS firewall (iptables/ufw) ==="
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT || true
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT || true
if command -v netfilter-persistent >/dev/null 2>&1; then
  sudo netfilter-persistent save || true
fi
if command -v ufw >/dev/null 2>&1 && sudo ufw status | grep -q "Status: active"; then
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
fi

echo "=== [3/5] Cloning repository into ${APP_DIR} ==="
if [ ! -d "${APP_DIR}/.git" ]; then
  sudo mkdir -p "${APP_DIR}"
  sudo chown -R "$USER":"$USER" "${APP_DIR}"
  git clone -b "${BRANCH}" "${REPO_URL}" "${APP_DIR}"
else
  cd "${APP_DIR}"
  git fetch origin
  git checkout "${BRANCH}"
  git reset --hard "origin/${BRANCH}"
fi

cd "${APP_DIR}"

echo "=== [4/5] Creating production .env if missing ==="
if [ ! -f .env ]; then
  PUBLIC_IP=$(curl -fsS https://api.ipify.org || curl -fsS ifconfig.me || echo "127.0.0.1")
  IP_DASHED="${PUBLIC_IP//./-}"
  MYSQL_PW=$(openssl rand -hex 16)
  RABBIT_PW=$(openssl rand -hex 16)
  KC_ADMIN_PW=$(openssl rand -hex 12)
  INTERNAL_SVC_TOKEN=$(openssl rand -hex 32)

  cp .env.example .env
  sed -i "s|API_DOMAIN=.*|API_DOMAIN=api-${IP_DASHED}.sslip.io|" .env
  sed -i "s|KEYCLOAK_DOMAIN=.*|KEYCLOAK_DOMAIN=auth-${IP_DASHED}.sslip.io|" .env
  sed -i "s|MYSQL_ROOT_PASSWORD=.*|MYSQL_ROOT_PASSWORD=${MYSQL_PW}|" .env
  sed -i "s|RABBITMQ_PASSWORD=.*|RABBITMQ_PASSWORD=${RABBIT_PW}|" .env
  sed -i "s|KEYCLOAK_ADMIN_PASSWORD=.*|KEYCLOAK_ADMIN_PASSWORD=${KC_ADMIN_PW}|" .env
  sed -i "s|KEYCLOAK_SERVICE_PASSWORD=.*|KEYCLOAK_SERVICE_PASSWORD=${KC_ADMIN_PW}|" .env
  sed -i "s|INTERNAL_SERVICE_TOKEN=.*|INTERNAL_SERVICE_TOKEN=${INTERNAL_SVC_TOKEN}|" .env

  echo ""
  echo "Generated .env at ${APP_DIR}/.env"
  echo "  API HTTPS URL: https://api-${IP_DASHED}.sslip.io"
  echo "  Keycloak HTTPS URL: https://auth-${IP_DASHED}.sslip.io"
  echo "  Keycloak Admin User: admin"
  echo "  Keycloak Admin Password: ${KC_ADMIN_PW}"
  echo ""
  echo "IMPORTANT: Update FRONTEND_URL, RAZORPAY_API_KEY, RAZORPAY_API_SECRET in ${APP_DIR}/.env!"
fi

echo "=== [5/5] Starting MySQL, RabbitMQ, and Keycloak first ==="
sudo docker compose -f docker-compose.prod.yml up -d mysql rabbitmq keycloak

echo "Waiting 30s for Keycloak to initialize..."
sleep 30

echo ""
echo "Next steps:"
echo "  1. Run ./scripts/init-keycloak.sh to auto-create the salon-booking-client & roles."
echo "  2. Edit /opt/parlor/.env with your Vercel URL and Razorpay keys."
echo "  3. Start all microservices: docker compose -f docker-compose.prod.yml up -d"
