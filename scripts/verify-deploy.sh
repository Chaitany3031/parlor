#!/usr/bin/env bash
set -euo pipefail

# Post-deploy health verification across all 10 microservices
APP_DIR="${1:-/opt/parlor}"
cd "${APP_DIR}"

SERVICES=(
  "parlor-eureka-server:8070"
  "parlor-user-service:5001"
  "parlor-salon-service:5002"
  "parlor-category-service:5003"
  "parlor-service-offering:5004"
  "parlor-booking-service:5005"
  "parlor-payment-service:5006"
  "parlor-notifications:5007"
  "parlor-review:5008"
  "parlor-gateway-server:5000"
)

echo "Checking microservice actuator health endpoints..."
for entry in "${SERVICES[@]}"; do
  name="${entry%%:*}"
  port="${entry##*:}"
  ok=false
  for attempt in $(seq 1 12); do
    if docker exec "$name" curl -fsS "http://127.0.0.1:${port}/actuator/health" >/dev/null 2>&1; then
      echo "  [OK] $name (port $port)"
      ok=true
      break
    fi
    sleep 5
  done
  if [ "$ok" = false ]; then
    echo "  [FAIL] $name did not pass /actuator/health in time!"
    docker logs --tail 40 "$name" || true
    exit 1
  fi
done

echo "All 10 microservices passed health verification."
