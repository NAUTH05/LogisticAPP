-- =============================================
-- MIGRATION: Multi-Enterprise Order Split + Vehicle Sharing
-- Run BEFORE deploying new backend
-- =============================================

-- 1. Orders: thêm parent_order_id + order_type
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS parent_order_id VARCHAR(36) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS order_type VARCHAR(20) DEFAULT 'normal';

-- 2. Vehicles: thêm shared + allowed_enterprises + share_mode
ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS shared TINYINT(1) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS allowed_enterprises JSON DEFAULT ('[]'),
  ADD COLUMN IF NOT EXISTS share_mode VARCHAR(30) DEFAULT 'vehicle_only'
    COMMENT 'vehicle_only | vehicle_with_driver';

-- Verify
SELECT 'orders' AS tbl, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME IN ('parent_order_id','order_type')
UNION ALL
SELECT 'vehicles', COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles' AND COLUMN_NAME IN ('shared','allowed_enterprises','share_mode');
