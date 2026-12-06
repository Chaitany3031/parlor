-- ============================================================================
-- Parlor Production Schema Upgrade Script (MySQL 8.0)
-- Safe, non-destructive, idempotent migration for bookingdb and paymentdb.
--
-- WHY THIS SCRIPT IS REQUIRED BEFORE DEPLOYING:
--   1. Existing databases created before @JdbcTypeCode(SqlTypes.VARCHAR) have
--      ENUM('CANCELLED','CONFIRMED','PENDING') and legacy ordinal CHECK
--      constraints (e.g. booking_chk_1 CHECK (status BETWEEN 0 AND 2)).
--      Hibernate ddl-auto=update does NOT expand MySQL ENUM columns or drop old
--      ordinal CHECK constraints automatically, which would cause 'COMPLETED'
--      updates to fail at runtime with SQL Error 1265 / 3819.
--   2. Adds composite indexes needed by schedulers and idempotency lookups.
--
-- USAGE:
--   Take a backup first, then run against production MySQL manually before
--   starting the updated booking-service and payment-service containers.
-- ============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS parlor_safe_exec $$
CREATE PROCEDURE parlor_safe_exec(IN ddl_stmt TEXT)
BEGIN
    SET @sql_to_run = ddl_stmt;
    PREPARE stmt FROM @sql_to_run;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
END $$

-- ----------------------------------------------------------------------------
-- 1. bookingdb.booking upgrades
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS migrate_bookingdb $$
CREATE PROCEDURE migrate_bookingdb()
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = 'bookingdb'
          AND TABLE_NAME = 'booking'
          AND CONSTRAINT_NAME = 'booking_chk_1'
          AND CONSTRAINT_TYPE = 'CHECK'
    ) THEN
        CALL parlor_safe_exec('ALTER TABLE bookingdb.booking DROP CHECK booking_chk_1');
    END IF;

    -- Preserve all existing status strings while allowing BookingStatus.COMPLETED
    ALTER TABLE bookingdb.booking
        MODIFY COLUMN status VARCHAR(32) NOT NULL;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = 'bookingdb'
          AND TABLE_NAME = 'booking'
          AND COLUMN_NAME = 'created_at'
    ) THEN
        ALTER TABLE bookingdb.booking
            ADD COLUMN created_at DATETIME(6) NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'bookingdb'
          AND TABLE_NAME = 'booking'
          AND INDEX_NAME = 'idx_booking_status_created_at'
    ) THEN
        CREATE INDEX idx_booking_status_created_at
            ON bookingdb.booking (status, created_at);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'bookingdb'
          AND TABLE_NAME = 'booking'
          AND INDEX_NAME = 'idx_booking_salon_start'
    ) THEN
        CREATE INDEX idx_booking_salon_start
            ON bookingdb.booking (salon_id, start_time);
    END IF;
END $$

-- ----------------------------------------------------------------------------
-- 2. paymentdb.payment_order & processed_webhook_event upgrades
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS migrate_paymentdb $$
CREATE PROCEDURE migrate_paymentdb()
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND CONSTRAINT_NAME = 'payment_order_chk_1'
          AND CONSTRAINT_TYPE = 'CHECK'
    ) THEN
        CALL parlor_safe_exec('ALTER TABLE paymentdb.payment_order DROP CHECK payment_order_chk_1');
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND CONSTRAINT_NAME = 'payment_order_chk_2'
          AND CONSTRAINT_TYPE = 'CHECK'
    ) THEN
        CALL parlor_safe_exec('ALTER TABLE paymentdb.payment_order DROP CHECK payment_order_chk_2');
    END IF;

    ALTER TABLE paymentdb.payment_order
        MODIFY COLUMN payment_method VARCHAR(32) NOT NULL,
        MODIFY COLUMN status VARCHAR(32) NOT NULL;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND COLUMN_NAME = 'payment_link_url'
    ) THEN
        ALTER TABLE paymentdb.payment_order
            ADD COLUMN payment_link_url VARCHAR(1024) NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND COLUMN_NAME = 'gateway_payment_id'
    ) THEN
        ALTER TABLE paymentdb.payment_order
            ADD COLUMN gateway_payment_id VARCHAR(255) NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND COLUMN_NAME = 'currency'
    ) THEN
        ALTER TABLE paymentdb.payment_order
            ADD COLUMN currency VARCHAR(10) NULL DEFAULT 'INR';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND COLUMN_NAME = 'created_at'
    ) THEN
        ALTER TABLE paymentdb.payment_order
            ADD COLUMN created_at DATETIME(6) NULL;
    END IF;

    UPDATE paymentdb.payment_order
        SET currency = 'INR'
        WHERE currency IS NULL;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND COLUMN_NAME = 'gateway_payment_id'
          AND NON_UNIQUE = 0
    ) THEN
        CREATE UNIQUE INDEX uk_payment_order_gateway_payment_id
            ON paymentdb.payment_order (gateway_payment_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND COLUMN_NAME = 'payment_link_id'
          AND NON_UNIQUE = 0
    ) THEN
        CREATE UNIQUE INDEX uk_payment_order_payment_link_id
            ON paymentdb.payment_order (payment_link_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND INDEX_NAME = 'idx_payment_order_booking_status'
    ) THEN
        CREATE INDEX idx_payment_order_booking_status
            ON paymentdb.payment_order (booking_id, status);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'paymentdb'
          AND TABLE_NAME = 'payment_order'
          AND INDEX_NAME = 'idx_payment_order_status_created_at'
    ) THEN
        CREATE INDEX idx_payment_order_status_created_at
            ON paymentdb.payment_order (status, created_at);
    END IF;

    CREATE TABLE IF NOT EXISTS paymentdb.processed_webhook_event (
        event_id VARCHAR(128) NOT NULL,
        provider VARCHAR(32) NOT NULL,
        event_type VARCHAR(64) NOT NULL,
        processed_at DATETIME(6) NOT NULL,
        PRIMARY KEY (event_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
END $$

DELIMITER ;

CALL migrate_bookingdb();
CALL migrate_paymentdb();

DROP PROCEDURE IF EXISTS migrate_bookingdb;
DROP PROCEDURE IF EXISTS migrate_paymentdb;
DROP PROCEDURE IF EXISTS parlor_safe_exec;
