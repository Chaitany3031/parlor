#!/usr/bin/env bash
set -euo pipefail

# Daily automated MySQL backup for all Parlor databases
# Recommended cron: 0 3 * * * /opt/parlor/scripts/backup-mysql.sh >> /var/log/parlor-backup.log 2>&1

APP_DIR="${1:-/opt/parlor}"
BACKUP_DIR="${APP_DIR}/backups"
RETENTION_DAYS=14
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

cd "${APP_DIR}"
set -a
source .env
set +a

mkdir -p "${BACKUP_DIR}"
BACKUP_FILE="${BACKUP_DIR}/parlor_all_dbs_${TIMESTAMP}.sql.gz"

echo "[$(date -Iseconds)] Starting MySQL backup to ${BACKUP_FILE}"
docker exec parlor-mysql mysqldump -uroot -p"${MYSQL_ROOT_PASSWORD}" \
  --all-databases --single-transaction --quick --lock-tables=false \
  | gzip > "${BACKUP_FILE}"

find "${BACKUP_DIR}" -type f -name "parlor_all_dbs_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] Backup complete: $(du -h "${BACKUP_FILE}" | cut -f1)"
