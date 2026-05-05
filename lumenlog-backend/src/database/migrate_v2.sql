-- Migration: Add driver_delivery_request to orders
-- Chạy lệnh này trên VPS nếu database đã có dữ liệu:
-- mysql -u nauthlogistic -p'123123aA@' logisticlumenlog < src/database/migrate_v2.sql

ALTER TABLE orders 
  ADD COLUMN IF NOT EXISTS driver_delivery_request TINYINT(1) DEFAULT 0 AFTER timeline;
