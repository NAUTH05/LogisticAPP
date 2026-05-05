-- Migration v4: Shipment Consolidation
-- Chạy trên VPS:
-- mysql -u nauthlogistic -p'...' logisticlumenlog < src/database/migration_v4_consolidation.sql

-- 1. transport_batch_id — gộp nhiều đơn vào 1 chuyến
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS transport_batch_id VARCHAR(36) DEFAULT NULL;

-- 2. INDEX cho batch lookup (performance critical)
CREATE INDEX idx_orders_batch ON orders(transport_batch_id);

-- Verify
SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'transport_batch_id';
