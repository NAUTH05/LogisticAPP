-- =============================================
-- MIGRATION: Expand vehicles table — Phase 1 v2
-- Run this on production DB BEFORE deploying backend
-- =============================================

-- Step 1: Add new columns
ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS vehicle_class VARCHAR(50) DEFAULT 'truck_medium' AFTER type_label,
  ADD COLUMN IF NOT EXISTS body_type VARCHAR(50) DEFAULT NULL AFTER vehicle_class,
  ADD COLUMN IF NOT EXISTS is_reefer TINYINT(1) DEFAULT 0 AFTER body_type,
  ADD COLUMN IF NOT EXISTS manufacture_year SMALLINT DEFAULT NULL AFTER max_volume,
  ADD COLUMN IF NOT EXISTS fuel_consumption DECIMAL(5,2) DEFAULT NULL AFTER manufacture_year,
  ADD COLUMN IF NOT EXISTS operating_cost DECIMAL(10,2) DEFAULT NULL AFTER fuel_consumption;

-- Step 2: Backfill vehicle_class from old type field
UPDATE vehicles SET vehicle_class = 'truck_light' WHERE type = 'xe_tai_nho' AND (vehicle_class IS NULL OR vehicle_class = 'truck_medium');
UPDATE vehicles SET vehicle_class = 'truck_heavy' WHERE type = 'xe_tai_lon' AND (vehicle_class IS NULL OR vehicle_class = 'truck_medium');
UPDATE vehicles SET vehicle_class = 'container_head' WHERE type = 'xe_container' AND (vehicle_class IS NULL OR vehicle_class = 'truck_medium');
UPDATE vehicles SET vehicle_class = 'refrigerated', is_reefer = 1 WHERE type = 'xe_dong_lanh' AND (vehicle_class IS NULL OR vehicle_class = 'truck_medium');
