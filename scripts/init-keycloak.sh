#!/usr/bin/env bash
set -euo pipefail

# Bootstraps Keycloak master realm client (salon-booking-client) and roles (CUSTOMER, SALON_OWNER, ADMIN)
APP_DIR="${1:-/opt/parlor}"
cd "${APP_DIR}"

if [ ! -f .env ]; then
  echo "Error: ${APP_DIR}/.env not found."
  exit 1
fi

set -a
source .env
set +a

KC_URL="http://127.0.0.1:8080"
CLIENT_ID="${KEYCLOAK_CLIENT_ID:-salon-booking-client}"

echo "Waiting for Keycloak container..."
until docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh config credentials \
  --server http://localhost:8080 \
  --realm master \
  --user "${KEYCLOAK_ADMIN_USERNAME:-admin}" \
  --password "${KEYCLOAK_ADMIN_PASSWORD}" >/dev/null 2>&1; do
  sleep 5
done

echo "Authenticated with Keycloak Admin CLI."

docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh update realms/master -s accessTokenLifespan=28800 >/dev/null 2>&1 || true

EXISTING_UUID=$(docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh get clients -r master -q "clientId=${CLIENT_ID}" --fields id --format csv --noquotes | tr -d '\r' | head -n 1 || true)

if [ -z "$EXISTING_UUID" ]; then
  echo "Creating client ${CLIENT_ID}..."
  docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh create clients -r master \
    -s "clientId=${CLIENT_ID}" \
    -s enabled=true \
    -s publicClient=false \
    -s directAccessGrantsEnabled=true \
    -s serviceAccountsEnabled=true \
    -s standardFlowEnabled=true \
    -s 'redirectUris=["*"]' \
    -s 'webOrigins=["*"]'

  EXISTING_UUID=$(docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh get clients -r master -q "clientId=${CLIENT_ID}" --fields id --format csv --noquotes | tr -d '\r' | head -n 1)
fi

CLIENT_SECRET=$(docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh get "clients/${EXISTING_UUID}/client-secret" -r master --fields value --format csv --noquotes | tr -d '\r')

for ROLE in CUSTOMER SALON_OWNER ADMIN; do
  docker exec parlor-keycloak /opt/keycloak/bin/kcadm.sh create "clients/${EXISTING_UUID}/roles" -r master -s "name=${ROLE}" 2>/dev/null || true
done

sed -i "s|KEYCLOAK_CLIENT_UUID=.*|KEYCLOAK_CLIENT_UUID=${EXISTING_UUID}|" .env
sed -i "s|KEYCLOAK_CLIENT_SECRET=.*|KEYCLOAK_CLIENT_SECRET=${CLIENT_SECRET}|" .env

echo ""
echo "Keycloak configured successfully and .env updated!"
echo "  KEYCLOAK_CLIENT_UUID=${EXISTING_UUID}"
echo "  KEYCLOAK_CLIENT_SECRET=${CLIENT_SECRET}"
